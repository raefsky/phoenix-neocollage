// Il cielo delle foto: ogni foto è una stella, ogni gruppo una costellazione.
// Passando su una stella si vede la sua foto. Un clic sul nome prende tutta la costellazione,
// un clic su una stella la prende o la lascia. Il nome di una costellazione si cambia con un clic.
const soglia = document.getElementById('soglia');
const sogliaNota = document.getElementById('soglia-nota');
const volta = document.getElementById('volta');
const firmamento = document.getElementById('firmamento');
const testataConto = document.getElementById('testata-conto');
const sceltaTesto = document.getElementById('scelta-testo');
const togliScelta = document.getElementById('cmd-togli-scelta');
const anteprima = document.getElementById('anteprima');
const anteprimaFoto = document.getElementById('anteprima-foto');
const anteprimaNome = document.getElementById('anteprima-nome');
const annuncio = document.getElementById('annuncio');

const cielo = { costellazioni: [], foto: [], scelte: new Set(), nomeCartella: '', cartella: null };

const annuncia = (testo) => { annuncio.textContent = ''; setTimeout(() => { annuncio.textContent = testo; }, 30); };
const foto1 = (n, una, tante) => (n === 1 ? una : tante.replace('#', n));

const tastoFotoSciolte = document.getElementById('cmd-scegli-foto');
const tastoApriAltro = document.getElementById('cmd-apri-altro');
// Le altre strade, quando la cartella non si apre: la stessa cartella in un altro modo, o le foto una per una
function altreStrade(si) { tastoFotoSciolte.hidden = !si; tastoApriAltro.hidden = !si || !window.showDirectoryPicker; }
tastoApriAltro.addEventListener('click', async () => {
  const scelta = await scegliCartellaAltroModo();
  if (scelta) await caricaCartellaSenzaSilenzi(scelta);
});
tastoFotoSciolte.addEventListener('click', async () => {
  const scelta = await scegliFotoSciolte();
  if (scelta) await caricaCartellaSenzaSilenzi(scelta);
});

async function apriCartella() {
  let scelta;
  try {
    scelta = await scegliCartella();
  } catch (e) {
    mostraSoglia(e.name === 'NotAllowedError'
      ? 'Il browser non mi ha dato il permesso di leggere la cartella. Riprova e scegli «Visualizza file».'
      : `Non sono riuscito ad aprire la cartella. Riprova, oppure scegline un'altra. ${dettaglioErrore(e)}`);
    altreStrade(true);
    return;
  }
  // Nessuna cartella: chiusa la finestra, o il browser non l'ha voluta aprire. Mai il silenzio: si dice che cosa fare.
  // (dal cielo già aperto, chi annulla resta dov'era)
  if (!scelta) {
    if (!volta.hidden) return;
    mostraSoglia('Nessuna cartella aperta. A volte Edge e Chrome non vogliono aprire una cartella, per esempio dentro Download. Prova con «Apri la cartella in un altro modo», qui sotto: scegli la stessa cartella, e il browser chiede se caricare i file. Le foto restano comunque sul tuo computer. Oppure usa «Scegli le foto».');
    altreStrade(true);
    return;
  }
  await caricaCartellaSenzaSilenzi(scelta);
}

// Se qualcosa si rompe mentre si guardano le foto, lo si dice: con la versione e il nome dell'errore, per capire che cosa è successo
const dettaglioErrore = (e) => `(Phoenix NeoCollage ${VERSIONE_APP}, ${e?.name || 'errore'}: ${String(e?.message || e).slice(0, 120)})`;
async function caricaCartellaSenzaSilenzi(scelta) {
  try { return await caricaCartella(scelta); } catch (e) {
    document.getElementById('cmd-apri').disabled = false;
    mostraSoglia(`Qualcosa si è rotto mentre guardavo le foto. Riprova, oppure usa «Scegli le foto», qui sotto. ${dettaglioErrore(e)}`);
    altreStrade(true);
    return false;
  }
}

// Guarda le foto di una cartella scelta (o di un progetto portatile) e mostra il cielo.
// Torna true se il cielo c'è.
async function caricaCartella(scelta) {
  altreStrade(false);
  if (!scelta.file.length) {
    mostraSoglia(fraseSenzaFoto(scelta));
    altreStrade(true);
    return false;
  }
  mostraSoglia(`Sto guardando le foto: 0 di ${scelta.file.length}.`);
  const tasto = document.getElementById('cmd-apri');
  tasto.disabled = true;
  const { foto, scartati } = await guardaTutte(scelta.file, (fatte, tutte) => {
    sogliaNota.textContent = `Sto guardando le foto: ${fatte} di ${tutte}.`;
  });
  tasto.disabled = false;
  if (!foto.length) {
    mostraSoglia(scelta.sciolte ? 'Le foto che hai scelto non si aprono. Prova con altre.' : `Le foto della cartella «${scelta.nome}» non si aprono. Prova con un'altra, oppure con «Scegli le foto».`);
    altreStrade(true);
    return false;
  }
  for (const f of cielo.foto) URL.revokeObjectURL(f.miniatura);
  cielo.foto = foto;
  cielo.nomeCartella = scelta.nome;
  cielo.sciolte = !!scelta.sciolte;
  cielo.cartella = scelta.cartella;
  cielo.costellazioni = raccogliCostellazioni(foto);
  cielo.scelte = new Set();
  nuovaCartellaPerIlProgetto();
  mostraCielo(scartati);
  // Un progetto scelto prima della cartella si riapre subito (tappa 11b);
  // altrimenti, se nella cartella c'è un progetto, l'app chiede se riaprirlo (tappa 11)
  if (progetto.inAttesa) { const p = progetto.inAttesa; progetto.inAttesa = null; riapriProgetto(p); }
  else if (scelta.progetti?.length) offriProgetti(scelta.progetti);
  return true;
}

function mostraSoglia(nota) {
  volta.hidden = true;
  soglia.hidden = false;
  sogliaNota.textContent = nota;
}

function mostraCielo(scartati) {
  soglia.hidden = true;
  volta.hidden = false;
  const n = cielo.foto.length, c = cielo.costellazioni.length;
  let conto = cielo.sciolte
    ? `${foto1(n, 'Una foto scelta', '# foto scelte')}, ${foto1(c, 'in una costellazione', 'in # costellazioni')}.`
    : `${foto1(n, 'Una foto', '# foto')} della cartella «${cielo.nomeCartella}», ${foto1(c, 'in una costellazione', 'in # costellazioni')}.`;
  if (scartati.length) conto += ` ${foto1(scartati.length, 'Un file non si apre e resta fuori', '# file non si aprono e restano fuori')}.`;
  testataConto.textContent = conto;
  disponiFirmamento();
  aggiornaScelta(false);
  annuncia(`Ho trovato ${foto1(n, 'una foto', '# foto')} ${foto1(c, 'in una costellazione', 'in # costellazioni')}.`);
  document.getElementById('titolo-volta').focus({ preventScroll: true });
  battezzaCielo();
}

// ---- Disporre le costellazioni nel cielo
// Le costellazioni lontane dalla vista non scintillano: con centinaia di stelle che pulsano tutte insieme
// il cielo scorrerebbe a scatti. Quelle che si vedono (e un poco attorno) scintillano come sempre.
const vistaCielo = new IntersectionObserver((voci) => {
  for (const v of voci) v.target.classList.toggle('lontana', !v.isIntersecting);
}, { root: firmamento, rootMargin: '200px 0px' });
function disponiFirmamento() {
  nascondiAnteprima();
  vistaCielo.disconnect();
  firmamento.replaceChildren();
  const larghezza = firmamento.clientWidth || window.innerWidth;
  const quante = cielo.costellazioni.length;
  const colonne = Math.max(1, Math.min(5, quante, Math.floor(larghezza / 280)));
  // Poche costellazioni stanno al centro, più grandi; tante riempiono il cielo riga per riga
  const lato = Math.min(larghezza / colonne, 440);
  const margine = (larghezza - lato * colonne) / 2;
  const raggi = cielo.costellazioni.map((c) => Math.max(56, Math.min(lato * 0.33, 30 * Math.sqrt(c.foto.length) + 40)));
  const righe = [];
  for (let i = 0; i < quante; i += colonne) righe.push(Math.max(...raggi.slice(i, i + colonne)) * 2 + 92);
  const totale = righe.reduce((a, b) => a + b, 0);
  let y = Math.max(0, (firmamento.clientHeight - totale) / 2);
  cielo.costellazioni.forEach((c, i) => {
    const riga = Math.floor(i / colonne), colonna = i % colonne;
    if (colonna === 0 && riga > 0) y += righe[riga - 1];
    // l'ultima riga, se non è piena, sta al centro
    const inRiga = Math.min(colonne, quante - riga * colonne);
    const x = margine + (colonne - inRiga) * lato / 2 + colonna * lato;
    const g = disegnaCostellazione(c, x, y, lato, righe[riga], raggi[i]);
    firmamento.append(g);
    vistaCielo.observe(g);
  });
  y += righe[righe.length - 1] || 0;
  const fondo = document.createElement('div');
  fondo.className = 'firmamento-fondo';
  fondo.style.top = `${y}px`;
  firmamento.append(fondo);
}

function disegnaCostellazione(c, x, y, lato, altezza, raggio) {
  const gruppo = document.createElement('div');
  gruppo.className = 'costellazione';
  gruppo.setAttribute('role', 'group');
  gruppo.dataset.id = c.id;
  Object.assign(gruppo.style, { left: `${x}px`, top: `${y}px`, width: `${lato}px`, height: `${altezza}px` });
  const cx = lato / 2, cy = (altezza - 92) / 2 + 24;
  // Le stelle si dispongono come in una costellazione vera: una catena di passi diversi,
  // che ogni tanto si dirama da una stella già messa. I passi del disegno sono le linee.
  let seme = 1 + c.id * 7919 + c.foto.length * 104729;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const n = c.foto.length;
  const punti = [{ x: 0, y: 0, dir: caso() * Math.PI * 2 }];
  const linee = [];
  for (let k = 1; k < n; k++) {
    let messo = null;
    for (let tentativo = 0; tentativo < 40 && !messo; tentativo++) {
      // di solito si prosegue dall'ultima stella; a volte si riparte da una qualsiasi
      const da = caso() < 0.72 || k < 3 ? k - 1 : Math.floor(caso() * k);
      const base = punti[da];
      const svolta = (caso() - 0.5) * (tentativo < 20 ? 2.4 : 6.2);
      const dir = base.dir + svolta;
      const passo = 0.7 + caso() * 0.9;
      const q = { x: base.x + Math.cos(dir) * passo, y: base.y + Math.sin(dir) * passo, dir };
      if (punti.every((p) => Math.hypot(p.x - q.x, p.y - q.y) > 0.62)) { messo = q; linee.push([da, k]); }
    }
    if (!messo) {
      // nessun posto libero vicino: la stella va un po' più in là, legata alla più vicina
      const ang = caso() * Math.PI * 2, d = 1.5 + Math.sqrt(k);
      messo = { x: Math.cos(ang) * d, y: Math.sin(ang) * d, dir: ang };
      let vicina = 0, dv = Infinity;
      punti.forEach((p, i) => { const dd = Math.hypot(p.x - messo.x, p.y - messo.y); if (dd < dv) { dv = dd; vicina = i; } });
      linee.push([vicina, k]);
    }
    punti.push(messo);
  }
  // Come in certe costellazioni vere, a volte la figura si chiude su sé stessa
  if (n >= 5 && caso() < 0.5) {
    const legate = new Set(linee.map(([i, j]) => `${Math.min(i, j)}-${Math.max(i, j)}`));
    let migliore = null, dm = Infinity;
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      const d = Math.hypot(punti[i].x - punti[j].x, punti[i].y - punti[j].y);
      if (!legate.has(`${i}-${j}`) && d < dm && d < 1.8) { dm = d; migliore = [i, j]; }
    }
    if (migliore) linee.push(migliore);
  }
  // La figura entra nel suo posto del cielo, senza ingrandirsi troppo
  const xs = punti.map((p) => p.x), ys = punti.map((p) => p.y);
  const largaF = Math.max(...xs) - Math.min(...xs) || 1, altaF = Math.max(...ys) - Math.min(...ys) || 1;
  const scala = Math.min(raggio * 2.3 / largaF, raggio * 1.75 / altaF, 64);
  const mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2;
  // Ogni stella ha la sua luce: poche molto chiare, tante deboli, come nel cielo vero
  const COLORI_STELLE = [[202, 215, 255], [240, 242, 255], [255, 246, 234], [255, 231, 180], [255, 206, 160]];
  const posti = c.foto.map((f, k) => {
    const luce = 0.4 + 0.6 * caso() ** 1.8;
    return { f, luce, x: cx + (punti[k].x - mx) * scala, y: cy + (punti[k].y - my) * scala, tinta: COLORI_STELLE[Math.floor(caso() * 5)] };
  });
  const piuChiare = new Set([...posti].sort((p, q) => q.luce - p.luce).slice(0, n >= 6 ? 2 : 1).map((p) => p.f.id));

  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'costellazione-linee');
  svg.setAttribute('width', lato); svg.setAttribute('height', altezza);
  svg.setAttribute('aria-hidden', 'true');
  // Stelline lontane, che non sono foto: danno profondità al pezzo di cielo
  for (let i = 0; i < 14 + n; i++) {
    const x = cx + (caso() - 0.5) * raggio * 3, y = cy + (caso() - 0.5) * raggio * 2.2;
    if (posti.some((p) => Math.hypot(p.x - x, p.y - y) < 14)) continue;
    const puntino = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    puntino.setAttribute('cx', x); puntino.setAttribute('cy', y);
    puntino.setAttribute('r', (0.35 + caso() * 0.6).toFixed(2));
    puntino.setAttribute('class', 'stellina');
    puntino.setAttribute('opacity', (0.2 + caso() * 0.4).toFixed(2));
    svg.append(puntino);
  }
  // Le linee si fermano un poco prima delle stelle, come nelle carte del cielo
  const nucleo = (p) => 2 + p.luce * 4;
  for (const [i, j] of linee) {
    const p = posti[i], q = posti[j];
    const d = Math.hypot(q.x - p.x, q.y - p.y);
    const ux = (q.x - p.x) / d, uy = (q.y - p.y) / d;
    const gp = nucleo(p) + 5, gq = nucleo(q) + 5;
    if (d <= gp + gq) continue;
    const linea = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    linea.setAttribute('x1', p.x + ux * gp); linea.setAttribute('y1', p.y + uy * gp);
    linea.setAttribute('x2', q.x - ux * gq); linea.setAttribute('y2', q.y - uy * gq);
    svg.append(linea);
  }
  gruppo.append(svg);

  const stelle = document.createElement('div');
  stelle.className = 'stelle';
  posti.forEach((p, k) => {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = piuChiare.has(p.f.id) ? 'stella chiara' : 'stella';
    s.dataset.foto = p.f.id;
    s.tabIndex = k === 0 ? 0 : -1;
    s.setAttribute('aria-pressed', cielo.scelte.has(p.f.id) ? 'true' : 'false');
    s.setAttribute('aria-label', `${p.f.nome}, ${dataInParole(p.f.data)}`);
    // Il colore: quello di una stella vera, con un velo del colore della foto
    const [r, v, b] = p.f.colore, [sr, sv, sb] = p.tinta;
    s.style.setProperty('--luce', `rgb(${Math.round(sr * 0.7 + r * 0.3)}, ${Math.round(sv * 0.7 + v * 0.3)}, ${Math.round(sb * 0.7 + b * 0.3)})`);
    s.style.setProperty('--nucleo', `${(nucleo(p) * 1.15).toFixed(1)}px`);
    s.style.setProperty('--alone', `${(4 + p.luce * 14).toFixed(1)}px`);
    s.style.setProperty('--forza', (0.35 + p.luce * 0.55).toFixed(2));
    s.style.setProperty('--fase', `${(caso() * 4).toFixed(2)}s`);
    s.style.setProperty('--ritmo', `${(2.4 + caso() * 3).toFixed(2)}s`);
    s.style.left = `${p.x}px`; s.style.top = `${p.y}px`;
    if (piuChiare.has(p.f.id)) {
      const raggi = document.createElement('span');
      raggi.className = 'raggi';
      raggi.setAttribute('aria-hidden', 'true');
      s.append(raggi);
    }
    stelle.append(s);
  });
  gruppo.append(stelle);

  const etichetta = document.createElement('div');
  etichetta.className = 'etichetta';
  etichetta.style.top = `${altezza - 50}px`;
  const nome = document.createElement('button');
  nome.type = 'button';
  nome.className = 'nome-costellazione';
  nome.id = `nome-costellazione-${c.id}`;
  nome.innerHTML = '<span class="nome-testo"></span> <span class="nome-conto"></span>';
  nome.querySelector('.nome-testo').textContent = c.nome;
  nome.querySelector('.nome-conto').textContent = `· ${foto1(c.foto.length, 'una foto', '# foto')}`;
  const matita = document.createElement('button');
  matita.type = 'button';
  matita.className = 'cambia-nome';
  matita.setAttribute('aria-label', `Cambia il nome di «${c.nome}»`);
  matita.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg>';
  etichetta.append(nome, matita);
  gruppo.append(etichetta);
  gruppo.setAttribute('aria-labelledby', nome.id);
  return gruppo;
}

// ---- Scegliere
function costellazioneDi(elemento) {
  const g = elemento.closest('.costellazione');
  return g ? cielo.costellazioni.find((c) => String(c.id) === g.dataset.id) : null;
}

// Si cambia solo ciò che è cambiato: con centinaia di stelle, riscrivere tutto a ogni clic rallenta il cielo
const premi = (el, si) => { const v = si ? 'true' : 'false'; if (el.getAttribute('aria-pressed') !== v) el.setAttribute('aria-pressed', v); };
function aggiornaScelta(annunciare = true) {
  for (const s of firmamento.querySelectorAll('.stella')) premi(s, cielo.scelte.has(Number(s.dataset.foto)));
  const perId = new Map(cielo.costellazioni.map((k) => [String(k.id), k]));
  for (const g of firmamento.querySelectorAll('.costellazione')) {
    const c = perId.get(g.dataset.id);
    const prese = c.foto.filter((f) => cielo.scelte.has(f.id)).length;
    premi(g.querySelector('.nome-costellazione'), prese === c.foto.length);
    const inParte = prese > 0 && prese < c.foto.length;
    if (g.classList.contains('in-parte') !== inParte) g.classList.toggle('in-parte', inParte);
  }
  const n = cielo.scelte.size;
  sceltaTesto.textContent = n === 0 ? 'Scegli una costellazione, oppure le stelle una per una. Col mouse puoi anche trascinare un riquadro sopra più stelle.'
    : n === 1 ? 'Hai scelto una foto. Per un collage ne servono almeno due.'
    : `Hai scelto ${n} foto.`;
  togliScelta.hidden = n === 0;
  document.getElementById('cmd-cadere').hidden = n < 2;
  if (annunciare) annuncia(sceltaTesto.textContent);
}

// ---- Col mouse, un riquadro trascinato sul cielo sceglie tutte le stelle che stanno dentro.
// Se erano già tutte scelte, le toglie. Col dito il cielo scorre come sempre.
const trascina = { inizio: null, riquadro: null, appena: false };
firmamento.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || e.pointerType === 'touch' || e.target.closest('.stella, button, input, a')) return;
  trascina.inizio = { x: e.clientX, y: e.clientY, id: e.pointerId };
});
function stelleNelRiquadro(a, b) {
  const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
  return [...firmamento.querySelectorAll('.stella')].filter((s) => {
    const r = s.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1;
  });
}
firmamento.addEventListener('pointermove', (e) => {
  const a = trascina.inizio;
  if (!a || e.pointerId !== a.id) return;
  if (!trascina.riquadro) {
    if (Math.hypot(e.clientX - a.x, e.clientY - a.y) < 6) return;
    firmamento.setPointerCapture(e.pointerId);
    trascina.riquadro = document.createElement('div');
    trascina.riquadro.className = 'riquadro-scelta';
    trascina.riquadro.setAttribute('aria-hidden', 'true');
    firmamento.append(trascina.riquadro);
  }
  const f = firmamento.getBoundingClientRect();
  const x0 = Math.min(a.x, e.clientX), y0 = Math.min(a.y, e.clientY);
  Object.assign(trascina.riquadro.style, {
    left: `${x0 - f.left + firmamento.scrollLeft}px`, top: `${y0 - f.top + firmamento.scrollTop}px`,
    width: `${Math.abs(e.clientX - a.x)}px`, height: `${Math.abs(e.clientY - a.y)}px`,
  });
  const dentro = new Set(stelleNelRiquadro(a, { x: e.clientX, y: e.clientY }));
  for (const s of firmamento.querySelectorAll('.stella')) s.classList.toggle('nel-riquadro', dentro.has(s));
});
function fineRiquadro(e, valido) {
  const a = trascina.inizio;
  if (!a || e.pointerId !== a.id) return;
  trascina.inizio = null;
  if (!trascina.riquadro) return;
  trascina.riquadro.remove();
  trascina.riquadro = null;
  for (const s of firmamento.querySelectorAll('.nel-riquadro')) s.classList.remove('nel-riquadro');
  trascina.appena = true; // il clic che segue il trascinamento non conta
  setTimeout(() => { trascina.appena = false; }, 0);
  if (!valido) return;
  const ids = stelleNelRiquadro(a, { x: e.clientX, y: e.clientY }).map((s) => Number(s.dataset.foto));
  if (!ids.length) return;
  const tutte = ids.every((id) => cielo.scelte.has(id));
  for (const id of ids) { if (tutte) cielo.scelte.delete(id); else cielo.scelte.add(id); }
  aggiornaScelta(false);
  const n = cielo.scelte.size;
  annuncia(`${tutte ? 'Tolte' : 'Scelte'} ${ids.length === 1 ? 'una stella' : `${ids.length} stelle`}. ${n === 1 ? 'Hai scelto una foto.' : `Hai scelto ${n} foto.`}`);
}
firmamento.addEventListener('pointerup', (e) => fineRiquadro(e, true));
firmamento.addEventListener('pointercancel', (e) => fineRiquadro(e, false));

firmamento.addEventListener('click', (e) => {
  if (trascina.appena) return;
  const stella = e.target.closest('.stella');
  if (stella) {
    const id = Number(stella.dataset.foto);
    if (cielo.scelte.has(id)) cielo.scelte.delete(id); else cielo.scelte.add(id);
    aggiornaScelta();
    return;
  }
  const nome = e.target.closest('.nome-costellazione');
  if (nome) {
    const c = costellazioneDi(nome);
    const tutte = c.foto.every((f) => cielo.scelte.has(f.id));
    for (const f of c.foto) { if (tutte) cielo.scelte.delete(f.id); else cielo.scelte.add(f.id); }
    aggiornaScelta();
    return;
  }
  const matita = e.target.closest('.cambia-nome');
  if (matita) cominciaNome(matita);
});

togliScelta.addEventListener('click', () => {
  cielo.scelte.clear();
  aggiornaScelta();
  const primo = firmamento.querySelector('.nome-costellazione');
  if (primo) primo.focus();
});

// ---- Con la tastiera, le frecce si muovono tra le stelle di una costellazione
firmamento.addEventListener('keydown', (e) => {
  const stella = e.target.closest('.stella');
  if (!stella) return;
  const tutte = [...stella.parentElement.children];
  const i = tutte.indexOf(stella);
  const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  let j = null;
  if (passo) j = (i + passo + tutte.length) % tutte.length;
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = tutte.length - 1;
  else if (e.key === 'Escape') { nascondiAnteprima(); return; }
  if (j === null) return;
  e.preventDefault();
  stella.tabIndex = -1;
  tutte[j].tabIndex = 0;
  tutte[j].focus();
});

// ---- L'anteprima: la foto di una stella, sopra o sotto la stella
function mostraAnteprima(stella) {
  const f = cielo.foto.find((k) => k.id === Number(stella.dataset.foto));
  if (!f) return;
  const lato = 200;
  const w = f.w >= f.h ? lato : Math.round(lato * f.w / f.h);
  const h = f.w >= f.h ? Math.round(lato * f.h / f.w) : lato;
  anteprimaFoto.src = f.miniatura;
  anteprimaFoto.width = w; anteprimaFoto.height = h;
  anteprimaNome.textContent = f.nome;
  anteprima.hidden = false;
  const r = stella.getBoundingClientRect();
  const alta = anteprima.offsetHeight, larga = anteprima.offsetWidth;
  const sx = r.left + r.width / 2;
  let top = r.top - alta - 10;
  if (top < 8) top = r.bottom + 10;
  top = Math.min(top, window.innerHeight - alta - 8);
  anteprima.style.left = `${Math.max(8, Math.min(window.innerWidth - larga - 8, sx - larga / 2))}px`;
  anteprima.style.top = `${Math.max(8, top)}px`;
}
function nascondiAnteprima() { anteprima.hidden = true; }

firmamento.addEventListener('pointerover', (e) => { const s = e.target.closest('.stella'); if (s) mostraAnteprima(s); });
firmamento.addEventListener('pointerout', (e) => { if (e.target.closest('.stella')) nascondiAnteprima(); });
firmamento.addEventListener('focusin', (e) => { const s = e.target.closest('.stella'); if (s && s.matches(':focus-visible')) mostraAnteprima(s); });
firmamento.addEventListener('focusout', (e) => { if (e.target.closest('.stella')) nascondiAnteprima(); });
firmamento.addEventListener('scroll', nascondiAnteprima);

// ---- Cambiare il nome di una costellazione
function cominciaNome(matita) {
  const c = costellazioneDi(matita);
  const etichetta = matita.parentElement;
  const campo = document.createElement('input');
  campo.type = 'text';
  campo.className = 'campo-nome';
  campo.value = c.nome;
  campo.maxLength = 60;
  campo.setAttribute('aria-label', 'Nuovo nome della costellazione. Invio per tenerlo, Esc per lasciare stare.');
  etichetta.hidden = true;
  etichetta.after(campo);
  campo.style.top = etichetta.style.top;
  campo.focus();
  campo.select();
  let finito = false;
  const fine = (tenere) => {
    if (finito) return;
    finito = true;
    const nuovo = campo.value.trim().replace(/\s+/g, ' ');
    if (tenere && nuovo && nuovo !== c.nome) {
      c.nome = nuovo;
      c.fisso = true; // un nome scelto a mano non lo cambia più nessuno
      etichetta.querySelector('.nome-testo').textContent = nuovo;
      matita.setAttribute('aria-label', `Cambia il nome di «${nuovo}»`);
      annuncia(`Il nome ora è «${nuovo}».`);
    }
    campo.remove();
    etichetta.hidden = false;
    matita.focus();
  };
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); fine(true); }
    if (e.key === 'Escape') { e.preventDefault(); fine(false); }
  });
  campo.addEventListener('blur', () => fine(true));
}

// ---- Avvio
document.getElementById('cmd-apri').addEventListener('click', apriCartella);
document.getElementById('cmd-altra-cartella').addEventListener('click', apriCartella);
let attesaRidisegno = 0;
window.addEventListener('resize', () => {
  if (volta.hidden) return;
  clearTimeout(attesaRidisegno);
  attesaRidisegno = setTimeout(() => { disponiFirmamento(); aggiornaScelta(false); }, 150);
});
