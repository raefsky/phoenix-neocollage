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

const cielo = { costellazioni: [], foto: [], scelte: new Set(), nomeCartella: '' };

const annuncia = (testo) => { annuncio.textContent = ''; setTimeout(() => { annuncio.textContent = testo; }, 30); };
const foto1 = (n, una, tante) => (n === 1 ? una : tante.replace('#', n));

async function apriCartella() {
  let scelta;
  try {
    scelta = await scegliCartella();
  } catch (e) {
    mostraSoglia('');
    sogliaNota.textContent = e.name === 'NotAllowedError'
      ? 'Il browser non mi ha dato il permesso di leggere la cartella. Riprova e scegli «Visualizza file».'
      : 'Non sono riuscito ad aprire la cartella. Riprova, oppure scegline un\'altra.';
    return;
  }
  if (!scelta) return;
  if (!scelta.file.length) {
    mostraSoglia(`Nella cartella «${scelta.nome}» non ho trovato foto. Prova con un'altra.`);
    return;
  }
  mostraSoglia(`Sto guardando le foto: 0 di ${scelta.file.length}.`);
  const tasto = document.getElementById('cmd-apri');
  tasto.disabled = true;
  const { foto, scartati } = await guardaTutte(scelta.file, (fatte, tutte) => {
    sogliaNota.textContent = `Sto guardando le foto: ${fatte} di ${tutte}.`;
  });
  tasto.disabled = false;
  if (!foto.length) {
    mostraSoglia(`Le foto della cartella «${scelta.nome}» non si aprono. Prova con un'altra.`);
    return;
  }
  for (const f of cielo.foto) URL.revokeObjectURL(f.miniatura);
  cielo.foto = foto;
  cielo.nomeCartella = scelta.nome;
  cielo.costellazioni = raccogliCostellazioni(foto);
  cielo.scelte = new Set();
  mostraCielo(scartati);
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
  let conto = `${foto1(n, 'Una foto', '# foto')} della cartella «${cielo.nomeCartella}», ${foto1(c, 'in una costellazione', 'in # costellazioni')}.`;
  if (scartati.length) conto += ` ${foto1(scartati.length, 'Un file non si apre e resta fuori', '# file non si aprono e restano fuori')}.`;
  testataConto.textContent = conto;
  disponiFirmamento();
  aggiornaScelta(false);
  annuncia(`Ho trovato ${foto1(n, 'una foto', '# foto')} ${foto1(c, 'in una costellazione', 'in # costellazioni')}.`);
  document.getElementById('titolo-volta').focus({ preventScroll: true });
}

// ---- Disporre le costellazioni nel cielo
function disponiFirmamento() {
  nascondiAnteprima();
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
    firmamento.append(disegnaCostellazione(c, x, y, lato, righe[riga], raggi[i]));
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
  // Le stelle a girasole: ognuna ha il suo posto, nessuna sopra l'altra
  let seme = 1 + c.id * 7919 + c.foto.length;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const n = c.foto.length;
  const posti = c.foto.map((f, k) => {
    const a = k * 2.39996 + caso() * 0.5;
    const d = raggio * Math.sqrt((k + 0.6) / (n + 0.6)) * (0.85 + caso() * 0.15);
    return { f, x: cx + Math.cos(a) * d * 1.15, y: cy + Math.sin(a) * d * 0.88 };
  });
  // Le linee: ogni stella si lega alla più vicina già legata
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'costellazione-linee');
  svg.setAttribute('width', lato); svg.setAttribute('height', altezza);
  svg.setAttribute('aria-hidden', 'true');
  const legate = [posti[0]];
  for (const p of posti.slice(1)) {
    let vicina = legate[0], dv = Infinity;
    for (const q of legate) { const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < dv) { dv = d; vicina = q; } }
    const linea = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    linea.setAttribute('x1', vicina.x); linea.setAttribute('y1', vicina.y);
    linea.setAttribute('x2', p.x); linea.setAttribute('y2', p.y);
    svg.append(linea);
    legate.push(p);
  }
  gruppo.append(svg);

  const stelle = document.createElement('div');
  stelle.className = 'stelle';
  posti.forEach((p, k) => {
    const s = document.createElement('button');
    s.type = 'button';
    s.className = 'stella';
    s.dataset.foto = p.f.id;
    s.tabIndex = k === 0 ? 0 : -1;
    s.setAttribute('aria-pressed', cielo.scelte.has(p.f.id) ? 'true' : 'false');
    s.setAttribute('aria-label', `${p.f.nome}, ${dataInParole(p.f.data)}`);
    const [r, v, b] = p.f.colore;
    s.style.setProperty('--luce', `rgb(${Math.round(r * 0.45 + 255 * 0.55)}, ${Math.round(v * 0.45 + 236 * 0.55)}, ${Math.round(b * 0.45 + 200 * 0.55)})`);
    s.style.setProperty('--fase', `${(k * 0.37) % 3}s`);
    s.style.left = `${p.x}px`; s.style.top = `${p.y}px`;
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

function aggiornaScelta(annunciare = true) {
  for (const s of firmamento.querySelectorAll('.stella')) s.setAttribute('aria-pressed', cielo.scelte.has(Number(s.dataset.foto)) ? 'true' : 'false');
  for (const g of firmamento.querySelectorAll('.costellazione')) {
    const c = cielo.costellazioni.find((k) => String(k.id) === g.dataset.id);
    const prese = c.foto.filter((f) => cielo.scelte.has(f.id)).length;
    g.querySelector('.nome-costellazione').setAttribute('aria-pressed', prese === c.foto.length ? 'true' : 'false');
    g.classList.toggle('in-parte', prese > 0 && prese < c.foto.length);
  }
  const n = cielo.scelte.size;
  sceltaTesto.textContent = n ? `Hai scelto ${foto1(n, 'una foto', '# foto')}.` : 'Scegli una costellazione, oppure le stelle una per una.';
  togliScelta.hidden = n === 0;
  if (annunciare) annuncia(sceltaTesto.textContent);
}

firmamento.addEventListener('click', (e) => {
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
