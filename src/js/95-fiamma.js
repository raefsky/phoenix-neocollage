// La fiamma (tappa 6): le braci accese diventano un collage sul foglio.
// Lo stile è quello morbido (tappa 7): le foto si fondono lungo cuciture che seguono le loro forme.
// Il vortice e la fenice arrivano con le prossime tappe.
// Passando sopra a una foto (o con la tastiera) si legge perché sta lì.
const sezioneFiamma = document.getElementById('fiamma');
const banco = document.getElementById('banco');
const foglio = document.getElementById('foglio');
const foglioTela = document.getElementById('foglio-tela');
const elencoTessere = document.getElementById('tessere');
const nuvola = document.getElementById('nuvola');
const fiammaStato = document.getElementById('fiamma-stato');
const PROPORZIONE_FOGLIO = 3 / 2;

const fiamma = { collage: null, elementi: [], braci: [], immagini: new Map(), giro: 0, inAttesa: false, accordo: false, cuciture: [] };

const occhioFinito = () => cenere.occhioAssente || cenere.braci.every((b) => sguardoDi(b.foto) !== undefined || b.sguardoFallito);

// Da una brace accesa, ciò che serve alla disposizione
function elementoDi(b, mediana, protagonista) {
  const f = b.foto, r = sguardoDi(f);
  const persone = r ? personeIn(r) : 0;
  const forte = !!r && (r.volti.length > 0 || r.chi.some((c) => VIVI_B[c.cosa] && c.quanto >= 0.5));
  let sguardo = null;
  if (r?.volti.length) {
    const v = [...r.volti].sort((a, c) => c.w * c.h - a.w * a.h)[0];
    if (Math.abs(v.sguardo) >= 0.15) sguardo = { verso: Math.sign(v.sguardo), x: v.x + v.w / 2 };
  }
  const dettaglio = r ? Math.min(1, Math.max(0, 0.5 + 0.35 * Math.log2(Math.max(r.nitidezza, 0.01) / (mediana || 1)))) : 0.5;
  const ricchezza = r ? Math.min(1, 0.55 * dettaglio + (persone ? 0.3 : 0) + Math.min(0.15, vivacita(r.colori) / 400)) : 0.5;
  return {
    id: f.id, w: f.w, h: f.h,
    ruolo: b === protagonista ? 'protagonista' : b.ruolo === 'comprimaria' ? 'comprimaria' : 'coro',
    parte: r?.parte || null, parteForte: forte, sguardo,
    giorno: chiaveGiorno(f.data), colore: f.colore, ricchezza,
  };
}

function accendiFiamma() {
  if (braciAccese() < 2) {
    misuraAvviso.textContent = 'Per un collage servono almeno due braci accese.';
    annuncia(misuraAvviso.textContent);
    return;
  }
  if (!occhioFinito()) {
    fiamma.inAttesa = true;
    misuraAvviso.textContent = 'Aspetto che l\'occhio finisca di guardare le braci, poi accendo la fiamma.';
    annuncia(misuraAvviso.textContent);
    return;
  }
  fiamma.inAttesa = false;
  if (/^Aspetto che l'occhio|^Per un collage/.test(misuraAvviso.textContent)) misuraAvviso.textContent = '';
  nascondiSguardo();
  sezioneCenere.hidden = true;
  sezioneFiamma.hidden = false;
  componiFiamma();
  document.getElementById('titolo-fiamma').focus({ preventScroll: true });
}

function componiFiamma() {
  const accese = cenere.braci.filter((b) => b.accesa);
  const nitide = accese.map((b) => sguardoDi(b.foto)?.nitidezza).filter((v) => v !== undefined).sort((a, b) => a - b);
  const mediana = nitide.length ? nitide[Math.floor(nitide.length / 2)] : 1;
  const protagonista = accese.find((b) => b.ruolo === 'protagonista') || accese.find((b) => b.foto.id === cenere.protagonista) || accese[0];
  fiamma.braci = accese;
  fiamma.elementi = accese.map((b) => elementoDi(b, mediana, protagonista));
  // «Un'altra fiamma» deve dare davvero un altro collage: se un seme ridà lo stesso, se ne prova un altro
  const impronta = (c) => c && JSON.stringify(c.tessere.map((t) => [t.id, t.x.toFixed(3), t.y.toFixed(3)]));
  const prima = impronta(fiamma.collage);
  for (let prova = 0; prova < 6; prova++) {
    const seme = (Math.random() * 4294967296) >>> 0;
    fiamma.collage = componiCollage(fiamma.elementi, { proporzione: PROPORZIONE_FOGLIO, seme });
    if (impronta(fiamma.collage) !== prima) break;
  }
  preparaTessere();
  disegnaFoglio();
  const nome = nomeSenzaEstensione(protagonista.foto);
  fiammaStato.textContent = `Il collage è pronto: ${accese.length} foto, la protagonista è «${nome}». Ogni fiamma è diversa: «Un'altra fiamma» ne prova un'altra.`;
  annuncia(`Il collage è pronto: ${accese.length} foto. La protagonista è «${nome}».`);
}

// ---- Le tessere: una per foto, sopra al disegno, per il mouse, la tastiera e i lettori di schermo
function preparaTessere() {
  nascondiNuvola();
  elencoTessere.replaceChildren();
  const ordine = [...fiamma.collage.tessere].sort((a, b) => (a.y - b.y > 0.02 ? 1 : b.y - a.y > 0.02 ? -1 : a.x - b.x));
  ordine.forEach((t, k) => {
    const b = fiamma.braci.find((x) => x.foto.id === t.id);
    const li = document.createElement('li');
    li.className = 'tessera';
    li.dataset.foto = t.id;
    li.tabIndex = k === 0 ? 0 : -1;
    li.setAttribute('aria-label', nomeSenzaEstensione(b.foto));
    const detto = document.createElement('span');
    detto.id = `posto-${t.id}`; detto.hidden = true;
    detto.textContent = perchePosto(t);
    li.setAttribute('aria-describedby', detto.id);
    li.append(detto);
    li.style.left = `${t.x * 100}%`; li.style.top = `${t.y * 100}%`;
    li.style.width = `${t.w * 100}%`; li.style.height = `${t.h * 100}%`;
    elencoTessere.append(li);
  });
}

// Il perché di un posto, in parole semplici
function perchePosto(t) {
  const e = fiamma.elementi.find((x) => x.id === t.id), m = t.motivi;
  const nomeDi = (id) => nomeSenzaEstensione(fiamma.braci.find((b) => b.foto.id === id).foto);
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
  const col = cx < 0.36 ? 'a sinistra' : cx > 0.64 ? 'a destra' : 'al centro';
  const riga = cy < 0.36 ? 'in alto' : cy > 0.64 ? 'in basso' : '';
  const dove = riga ? `${riga} ${col}` : col;
  const frasi = [];
  if (e.ruolo === 'protagonista') frasi.push(m.puntoForte ? `La protagonista, sul punto forte ${dove}.` : `La protagonista, ${dove}.`);
  else if (e.ruolo === 'comprimaria') frasi.push(`Una comprimaria, ${dove}.`);
  else frasi.push(`Fa parte del coro, ${dove}.`);
  const motivi = [];
  if (e.sguardo && m.sguardoDentro) motivi.push(`Guarda verso ${e.sguardo.verso > 0 ? 'destra' : 'sinistra'}, dentro il collage.`);
  if (e.ricchezza < 0.35 && m.vicine.filter((v) => v.ricchezza > 0.5).length >= 2) motivi.push('È una foto calma: dà respiro a quelle vicine.');
  const simile = [...m.vicine].sort((a, b) => a.colori - b.colori)[0];
  if (simile && simile.colori < 0.1) motivi.push(`I suoi colori somigliano a quelli di «${nomeDi(simile.id)}», che le sta accanto.`);
  const giorni = new Set(fiamma.elementi.map((x) => x.giorno)).size;
  if (giorni > 1 && m.vicine.some((v) => v.stessoGiorno)) motivi.push('Sta vicino alle foto dello stesso giorno.');
  frasi.push(...motivi.slice(0, 2));
  if (m.tenuto < 0.85) {
    if (e.parte && m.parteIntera) frasi.push(e.parteForte ? 'Ho tagliato i bordi, non le persone.' : 'Ho tagliato i bordi, non la parte importante.');
    else frasi.push('Ho tagliato un poco i bordi.');
  }
  return frasi.join(' ');
}

// ---- Il disegno del foglio
function misuraFoglio() {
  const W = banco.clientWidth - 32, H = banco.clientHeight - 32;
  const w = Math.max(120, Math.min(W, H * PROPORZIONE_FOGLIO));
  return { w: Math.round(w), h: Math.round(w / PROPORZIONE_FOGLIO) };
}

// Una foto alla misura che serve: prima la miniatura, poi dal file, ridotta quanto basta
async function immagineDi(foto, larghezza) {
  const ce = fiamma.immagini.get(foto.id);
  if (ce && ce.w >= Math.min(larghezza, foto.w) * 0.9) return ce.bitmap;
  try {
    const file = await foto.voce.getFile();
    const w = Math.max(1, Math.round(Math.min(foto.w, larghezza)));
    const bitmap = await createImageBitmap(file, { resizeWidth: w, resizeHeight: Math.max(1, Math.round(w * foto.h / foto.w)), resizeQuality: 'high' });
    ce?.bitmap.close?.();
    fiamma.immagini.set(foto.id, { bitmap, w });
    return bitmap;
  } catch { return ce?.bitmap || null; }
}
async function miniaturaDi(foto) {
  const ce = fiamma.immagini.get(foto.id);
  if (ce) return ce.bitmap;
  try {
    const bitmap = await createImageBitmap(await (await fetch(foto.miniatura)).blob());
    if (!fiamma.immagini.has(foto.id)) fiamma.immagini.set(foto.id, { bitmap, w: bitmap.width });
    return bitmap;
  } catch { return null; }
}

async function disegnaFoglio() {
  const giro = ++fiamma.giro;
  const { w: W, h: H } = misuraFoglio();
  const dpr = window.devicePixelRatio || 1;
  const Wp = Math.round(W * dpr), Hp = Math.round(H * dpr);
  foglio.style.width = `${W}px`; foglio.style.height = `${H}px`;
  foglioTela.width = Wp; foglioTela.height = Hp;
  const g = foglioTela.getContext('2d');
  const tessere = fiamma.collage.tessere;
  const celle = tessere.map((t) => ({ x0: Math.round(t.x * Wp), y0: Math.round(t.y * Hp), x1: Math.round((t.x + t.w) * Wp), y1: Math.round((t.y + t.h) * Hp) }));
  const fotoDi = (t) => fiamma.braci.find((b) => b.foto.id === t.id).foto;
  // Subito le miniature, con i tagli dritti
  const miniature = await Promise.all(tessere.map((t) => miniaturaDi(fotoDi(t))));
  if (giro !== fiamma.giro) return;
  tessere.forEach((t, i) => {
    const img = miniature[i], c = celle[i], q = t.taglio;
    if (img) g.drawImage(img, q.x * img.width, q.y * img.height, q.w * img.width, q.h * img.height, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
  });
  // Poi lo stile morbido, con le foto lette dal file
  const inizio = performance.now();
  const margine = Math.round(MARGINE_CUCITURA * Math.min(Wp, Hp));
  const pezzi = [];
  for (let i = 0; i < tessere.length; i++) {
    const t = tessere[i], c = celle[i], foto = fotoDi(t);
    const e = fiamma.elementi.find((x) => x.id === t.id);
    const mg = [c.x0 > 0 ? margine : 0, c.x1 < Wp ? margine : 0, c.y0 > 0 ? margine : 0, c.y1 < Hp ? margine : 0];
    const cw = c.x1 - c.x0, ch = c.y1 - c.y0;
    const f = finestraEstesa(t.taglio, e.parte, cw, ch, mg);
    const img = await immagineDi(foto, cw / f.nucleo.w);
    if (giro !== fiamma.giro) return;
    if (!img) return;
    const E = { x0: c.x0 - mg[0], y0: c.y0 - mg[2], x1: c.x1 + mg[1], y1: c.y1 + mg[3] };
    const ew = E.x1 - E.x0, eh = E.y1 - E.y0, es = f.estesa;
    const tela = new OffscreenCanvas(ew, eh);
    const gg = tela.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, es.x), x1 = Math.min(1, es.x + es.w), y0 = Math.max(0, es.y), y1 = Math.min(1, es.y + es.h);
    gg.drawImage(img, x0 * img.width, y0 * img.height, (x1 - x0) * img.width, (y1 - y0) * img.height,
      ((x0 - es.x) / es.w) * ew, ((y0 - es.y) / es.h) * eh, ((x1 - x0) / es.w) * ew, ((y1 - y0) / es.h) * eh);
    const n = f.nucleo, p = e.parte;
    pezzi.push({
      cella: c, E, img: gg.getImageData(0, 0, ew, eh),
      parte: p ? {
        x0: Math.floor(c.x0 + ((p.x - n.x) / n.w) * cw), x1: Math.ceil(c.x0 + ((p.x + p.w - n.x) / n.w) * cw),
        y0: Math.floor(c.y0 + ((p.y - n.y) / n.h) * ch), y1: Math.ceil(c.y0 + ((p.y + p.h - n.y) / n.h) * ch),
      } : null,
    });
  }
  if (fiamma.accordo) accordaColori(pezzi);
  const { data, cuciture } = cuciMorbido({ W: Wp, H: Hp, tessere: pezzi, margine });
  if (giro !== fiamma.giro) return;
  g.putImageData(new ImageData(data, Wp, Hp), 0, 0);
  fiamma.cuciture = cuciture;
  const punti = cuciture.reduce((a, k) => a + k.d.length, 0), storti = cuciture.reduce((a, k) => a + k.d.filter((v) => v !== 0).length, 0);
  foglio.dataset.cuciture = JSON.stringify({ n: cuciture.length, storte: punti ? +(storti / punti).toFixed(3) : 0 });
  foglio.dataset.ms = Math.round(performance.now() - inizio);
  foglio.dataset.pronto = giro;
}

// ---- La nuvoletta col perché
function mostraNuvola(li) {
  const nome = document.createElement('strong');
  nome.textContent = li.getAttribute('aria-label');
  nuvola.replaceChildren(nome, document.createElement('br'), li.querySelector('span').textContent);
  nuvola.dataset.foto = li.dataset.foto;
  nuvola.hidden = false;
  const r = li.getBoundingClientRect(), s = sezioneFiamma.getBoundingClientRect();
  const largo = nuvola.offsetWidth, alto = nuvola.offsetHeight;
  let x = r.left + r.width / 2 - largo / 2, y = r.top + r.height / 2 + 12;
  if (y + alto > s.height - 8) y = r.top + r.height / 2 - alto - 12;
  x = Math.max(8, Math.min(s.width - largo - 8, x));
  nuvola.style.left = `${x}px`; nuvola.style.top = `${Math.max(8, y)}px`;
}
function nascondiNuvola() { nuvola.hidden = true; delete nuvola.dataset.foto; }
const tesseraDi = (el) => el?.closest?.('.tessera');
elencoTessere.addEventListener('pointerover', (e) => { const li = tesseraDi(e.target); if (li) mostraNuvola(li); });
elencoTessere.addEventListener('pointerout', (e) => { if (!tesseraDi(e.relatedTarget) && document.activeElement !== tesseraDi(e.target)) nascondiNuvola(); });
elencoTessere.addEventListener('focusin', (e) => { const li = tesseraDi(e.target); if (li) mostraNuvola(li); });
elencoTessere.addEventListener('focusout', nascondiNuvola);
elencoTessere.addEventListener('keydown', (e) => {
  const tutte = [...elencoTessere.children];
  const i = tutte.indexOf(tesseraDi(e.target));
  if (i < 0) return;
  let j = i;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(tutte.length - 1, i + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1);
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = tutte.length - 1;
  else return;
  e.preventDefault();
  tutte.forEach((li, k) => { li.tabIndex = k === j ? 0 : -1; });
  tutte[j].focus();
});

function tornaAllaCenere() {
  fiamma.giro++;
  nascondiNuvola();
  sezioneFiamma.hidden = true;
  sezioneCenere.hidden = false;
  document.getElementById('cmd-fiamma').focus();
}

document.getElementById('cmd-fiamma').addEventListener('click', accendiFiamma);
document.getElementById('cmd-altra-fiamma').addEventListener('click', () => { componiFiamma(); });
document.getElementById('cmd-torna-cenere').addEventListener('click', tornaAllaCenere);
const tastoAccordo = document.getElementById('cmd-accordo');
tastoAccordo.addEventListener('click', () => {
  fiamma.accordo = !fiamma.accordo;
  tastoAccordo.setAttribute('aria-pressed', String(fiamma.accordo));
  annuncia(fiamma.accordo ? 'I colori delle foto ora si accordano un poco fra loro.' : 'Ogni foto ora tiene i suoi colori.');
  disegnaFoglio();
});
let attesaFoglio = 0;
new ResizeObserver(() => {
  if (sezioneFiamma.hidden || !fiamma.collage) return;
  clearTimeout(attesaFoglio);
  attesaFoglio = setTimeout(() => { nascondiNuvola(); disegnaFoglio(); }, 120);
}).observe(banco);
