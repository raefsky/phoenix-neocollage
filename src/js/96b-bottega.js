// La bottega (B1): i ritocchi a mano su una foto del collage.
// Un clic (o Invio) su una foto apre il menu: «Ferma qui» la tiene ferma con il fermaglio mentre
// «Un'altra fiamma» rifà il resto; «Togli dal collage» la toglie, e il suo posto va alle vicine.
// «Rimetti una foto» riporta una foto tolta, nel posto più grande. Tutto si fa anche con la tastiera.
// B2: si trascina una foto sopra un'altra per scambiarle; si trascina il confine fra due foto per cambiarne la misura.
// Con la tastiera: «Sposta» e poi una freccia; «Ingrandisci» e «Rimpicciolisci».
const ritocco = document.getElementById('ritocco');
const ritoccoTitolo = document.getElementById('ritocco-titolo');
const ritoccoNota = document.getElementById('ritocco-nota');
const tastoFerma = document.getElementById('cmd-ferma');
const tastoTogli = document.getElementById('cmd-togli');
const tastoRimetti = document.getElementById('cmd-rimetti');
const pannelloRimetti = document.getElementById('pannello-rimetti');
const elencoRimetti = document.getElementById('rimetti-elenco');
const tastoSposta = document.getElementById('cmd-sposta');
const tastoIngrandisci = document.getElementById('cmd-ingrandisci');
const tastoRimpicciolisci = document.getElementById('cmd-rimpicciolisci');
const maniglie = document.getElementById('maniglie');
let fotoInRitocco = null;
let appenaTrascinato = false;

const nomeInCollage = (id) => nomeSenzaEstensione(cenere.braci.find((b) => b.foto.id === id).foto);

function apriRitocco(li) {
  if (foglio.classList.contains('in-volo')) return;
  const id = Number(li.dataset.foto);
  fotoInRitocco = id;
  nascondiNuvola();
  chiudiRimetti();
  ritoccoTitolo.textContent = li.getAttribute('aria-label');
  aggiornaRitocco();
  ritocco.hidden = false;
  // accanto alla foto, dentro la finestra
  const r = li.getBoundingClientRect(), s = sezioneFiamma.getBoundingClientRect();
  const largo = ritocco.offsetWidth, alto = ritocco.offsetHeight;
  let x = r.left + r.width / 2 - largo / 2, y = r.top + r.height / 2 - alto / 2;
  x = Math.max(8, Math.min(s.width - largo - 8, x));
  y = Math.max(8, Math.min(s.height - alto - 8, y));
  ritocco.style.left = `${x}px`; ritocco.style.top = `${y}px`;
  tastoFerma.focus();
}

function aggiornaRitocco() {
  const id = fotoInRitocco;
  const ferma = fiamma.bottega.fermi.has(id);
  tastoFerma.textContent = ferma ? 'Togli il fermaglio' : 'Ferma qui';
  const e = fiamma.elementi.find((x) => x.id === id);
  let nota = '';
  if (e?.ruolo === 'protagonista') nota = 'La protagonista resta nel collage. Per cambiarla, torna alla cenere.';
  else if (fiamma.elementi.length <= 2) nota = 'Nel collage restano almeno due foto.';
  tastoTogli.disabled = !!nota;
  const fermaNota = ferma ? 'È ferma: per spostarla o cambiarne la misura, togli il fermaglio.' : '';
  for (const b of [tastoSposta, tastoIngrandisci, tastoRimpicciolisci]) b.disabled = ferma;
  delete ritocco.dataset.sposta;
  diNota([fermaNota, nota].filter(Boolean).join(' '));
}
function diNota(testo) {
  ritoccoNota.textContent = testo;
  ritoccoNota.hidden = !testo;
}

function chiudiRitocco(tornaAllaFoto = true) {
  if (ritocco.hidden) return;
  ritocco.hidden = true;
  const li = elencoTessere.querySelector(`[data-foto="${fotoInRitocco}"]`);
  fotoInRitocco = null;
  if (tornaAllaFoto && li) { for (const k of elencoTessere.children) k.tabIndex = k === li ? 0 : -1; li.focus(); }
}

// Dopo un ritocco: le tessere nuove, il disegno, e la frase che lo dice
function dopoRitocco(frase, fuoco = null, conFuoco = true) {
  preparaTessere();
  aggiornaRimetti();
  fraseAllaFine(frase, frase);
  disegnaFoglio();
  if (!conFuoco) return;
  const li = fuoco !== null ? elencoTessere.querySelector(`[data-foto="${fuoco}"]`) : elencoTessere.firstElementChild;
  if (li) { for (const k of elencoTessere.children) k.tabIndex = k === li ? 0 : -1; li.focus({ preventScroll: true }); }
}

tastoFerma.addEventListener('click', () => {
  const id = fotoInRitocco, nome = nomeInCollage(id), { fermi } = fiamma.bottega;
  if (fermi.has(id)) fermi.delete(id); else fermi.add(id);
  const ferma = fermi.has(id);
  const li = elencoTessere.querySelector(`[data-foto="${id}"]`);
  li?.classList.toggle('ferma', ferma);
  const t = fiamma.collage.tessere.find((x) => x.id === id), detto = li?.querySelector('span');
  if (t && detto) detto.textContent = perchePosto(t) + (ferma ? ' È ferma con il fermaglio: «Un\'altra fiamma» la lascia qui.' : '');
  aggiornaRitocco();
  annuncia(ferma ? `«${nome}» è ferma: «Un'altra fiamma» la lascia dov'è.` : `«${nome}» non è più ferma.`);
});

tastoTogli.addEventListener('click', () => {
  const id = fotoInRitocco, nome = nomeInCollage(id);
  const { fermi, tolte } = fiamma.bottega;
  chiudiRitocco(false);
  fermi.delete(id); tolte.add(id);
  const albero = alberoDaTessere(fiamma.collage.tessere);
  if (!albero) { componiFiamma({ nuova: false }); return; }
  fiamma.elementi = fiamma.elementi.filter((e) => e.id !== id);
  fiamma.braci = fiamma.braci.filter((b) => b.foto.id !== id);
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(senzaFoglia(albero, id), fiamma.elementi, proporzioneFoglio()) };
  fiamma.bottega.ritoccato = true;
  dopoRitocco(`Ho tolto «${nome}» dal collage: il suo posto è andato alle vicine. «Rimetti una foto» la riporta.`);
});

document.getElementById('cmd-chiudi-ritocco').addEventListener('click', () => chiudiRitocco());
ritocco.addEventListener('keydown', (e) => {
  if (ritocco.dataset.sposta) {
    const verso = { ArrowLeft: 'sinistra', ArrowRight: 'destra', ArrowUp: 'su', ArrowDown: 'giu' }[e.key];
    if (verso) { e.preventDefault(); spostaVerso(fotoInRitocco, verso); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); aggiornaRitocco(); annuncia('Non la sposto.'); tastoSposta.focus(); return; }
  }
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiRitocco(); }
});
// un clic fuori dal menu lo chiude
document.addEventListener('pointerdown', (e) => { if (!ritocco.hidden && !ritocco.contains(e.target) && !tesseraDi(e.target)) chiudiRitocco(false); });
elencoTessere.addEventListener('click', (e) => {
  if (appenaTrascinato) { appenaTrascinato = false; return; }
  const li = tesseraDi(e.target);
  if (li) apriRitocco(li);
});
elencoTessere.addEventListener('keydown', (e) => {
  const li = tesseraDi(e.target);
  if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apriRitocco(li); }
});

// ---- Rimettere una foto tolta
function aggiornaRimetti() {
  const tolte = [...fiamma.bottega.tolte].filter((id) => cenere.braci.some((b) => b.foto.id === id && b.accesa));
  tastoRimetti.hidden = !tolte.length;
  if (!tolte.length) chiudiRimetti();
}
function chiudiRimetti() {
  if (pannelloRimetti.hidden) return;
  pannelloRimetti.hidden = true;
  tastoRimetti.setAttribute('aria-expanded', 'false');
}
tastoRimetti.addEventListener('click', () => {
  if (!pannelloRimetti.hidden) { chiudiRimetti(); return; }
  chiudiRitocco(false);
  elencoRimetti.replaceChildren(...[...fiamma.bottega.tolte].map((id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tasto'; b.dataset.foto = id;
    b.textContent = nomeInCollage(id);
    return b;
  }));
  pannelloRimetti.hidden = false;
  tastoRimetti.setAttribute('aria-expanded', 'true');
  elencoRimetti.firstElementChild?.focus();
});
document.getElementById('cmd-rimetti-no').addEventListener('click', () => { chiudiRimetti(); tastoRimetti.focus(); });
pannelloRimetti.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); chiudiRimetti(); tastoRimetti.focus(); } });
elencoRimetti.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const id = Number(b.dataset.foto), brace = cenere.braci.find((k) => k.foto.id === id);
  chiudiRimetti();
  fiamma.bottega.tolte.delete(id);
  const albero = alberoDaTessere(fiamma.collage.tessere);
  if (!albero || !brace) { componiFiamma({ nuova: false }); return; }
  const elemento = elementoDi(brace, fiamma.mediana, fiamma.protagonistaBrace);
  if (elemento.ruolo === 'protagonista') elemento.ruolo = 'coro';
  fiamma.elementi = [...fiamma.elementi, elemento];
  fiamma.braci = [...fiamma.braci, brace];
  const A = proporzioneFoglio();
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(conFoglia(albero, id, fiamma.bottega.fermi, A), fiamma.elementi, A) };
  fiamma.bottega.ritoccato = true;
  dopoRitocco(`Ho rimesso «${nomeInCollage(id)}» nel collage, nel posto più grande.`, id);
});


// ---- B2: spostare e ingrandire
const fermaAncora = (id) => fiamma.bottega.fermi.has(id);
function alberoOra() { return fiamma.collage ? alberoDaTessere(fiamma.collage.tessere) : null; }
function metti(albero) {
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(albero, fiamma.elementi, proporzioneFoglio()) };
  fiamma.bottega.ritoccato = true;
}
function diciOra(frase) { fiammaStato.textContent = frase; annuncia(frase); }

// Scambiare due foto
function scambia(a, b, conFuoco = true) {
  if (a === b) return;
  if (fermaAncora(a) || fermaAncora(b)) {
    const ferma = fermaAncora(a) ? a : b;
    diciOra(`«${nomeInCollage(ferma)}» è ferma con il fermaglio: per spostarla, togli prima il fermaglio.`);
    return;
  }
  const albero = alberoOra();
  if (!albero) return;
  chiudiRitocco(false);
  metti(scambiaFoglie(albero, a, b));
  dopoRitocco(`Ho scambiato «${nomeInCollage(a)}» e «${nomeInCollage(b)}».`, a, conFuoco);
}

// La foto vicina da una parte: quella che tocca di più il lato
function vicinaVerso(id, verso) {
  const ts = fiamma.collage.tessere, t = ts.find((x) => x.id === id), eps = 1e-6;
  let meglio = null, tocco = 0;
  for (const u of ts) {
    if (u.id === id) continue;
    let l = 0;
    if (verso === 'destra' && Math.abs(u.x - (t.x + t.w)) < eps) l = Math.min(t.y + t.h, u.y + u.h) - Math.max(t.y, u.y);
    if (verso === 'sinistra' && Math.abs(u.x + u.w - t.x) < eps) l = Math.min(t.y + t.h, u.y + u.h) - Math.max(t.y, u.y);
    if (verso === 'giu' && Math.abs(u.y - (t.y + t.h)) < eps) l = Math.min(t.x + t.w, u.x + u.w) - Math.max(t.x, u.x);
    if (verso === 'su' && Math.abs(u.y + u.h - t.y) < eps) l = Math.min(t.x + t.w, u.x + u.w) - Math.max(t.x, u.x);
    if (l > tocco + eps) { tocco = l; meglio = u.id; }
  }
  return meglio;
}
const PAROLE_VERSO = { sinistra: 'a sinistra', destra: 'a destra', su: 'sopra', giu: 'sotto' };
function spostaVerso(id, verso) {
  const altra = vicinaVerso(id, verso);
  if (altra === null) { diNota(`Non c'è nessuna foto ${PAROLE_VERSO[verso]}. Prova un'altra freccia, oppure Esc.`); annuncia(ritoccoNota.textContent); return; }
  scambia(id, altra);
}
tastoSposta.addEventListener('click', () => {
  ritocco.dataset.sposta = 'si';
  diNota('Premi una freccia: la scambio con la foto vicina da quella parte. Esc annulla.');
  annuncia(ritoccoNota.textContent);
});

// Ingrandire e rimpicciolire, un passo alla volta: il menu resta aperto
let attesaRitocco = 0;
function cresci(verso) {
  const id = fotoInRitocco, albero = alberoOra();
  if (!albero) return;
  const nuovo = cresciFoto(albero, id, verso, fiamma.elementi, proporzioneFoglio(), fiamma.bottega.fermi);
  const nome = nomeInCollage(id);
  if (!nuovo) {
    diNota(verso > 0
      ? `«${nome}» non può crescere di più: le vicine diventerebbero troppo piccole, o perderebbero la loro parte importante.`
      : `«${nome}» non può diventare più piccola senza perdere la sua parte importante.`);
    annuncia(ritoccoNota.textContent);
    return;
  }
  metti(nuovo);
  delete ritocco.dataset.sposta;
  diNota('');
  aggiornaTessereSulPosto();
  anteprimaFoglio();
  clearTimeout(attesaRitocco);
  const frase = verso > 0 ? `«${nome}» è più grande.` : `«${nome}» è più piccola.`;
  annuncia(frase);
  attesaRitocco = setTimeout(() => { fraseAllaFine(frase); disegnaFoglio(); }, 350);
}
tastoIngrandisci.addEventListener('click', () => cresci(1));
tastoRimpicciolisci.addEventListener('click', () => cresci(-1));

// Le tessere al nuovo posto, con il loro perché, senza rifarle (il fuoco e il menu restano)
function aggiornaTessereSulPosto() {
  posizionaTessere();
  for (const li of elencoTessere.children) {
    const t = fiamma.collage.tessere.find((x) => x.id === Number(li.dataset.foto));
    li.querySelector('span').textContent = perchePosto(t) + (fermaAncora(t.id) ? ' È ferma con il fermaglio: «Un\'altra fiamma» la lascia qui.' : '');
  }
}

// Un'anteprima veloce, con le miniature e i tagli dritti, mentre si trascina; poi il disegno vero
function anteprimaFoglio() {
  if (fiamma.stile !== 'morbido') return;
  fiamma.giro++;
  const Wp = foglioTela.width, Hp = foglioTela.height, g = foglioTela.getContext('2d');
  const tessere = fiamma.collage.tessere, celle = celleDi(tessere, Wp, Hp);
  tessere.forEach((t, i) => {
    const img = fiamma.immagini.get(t.id)?.bitmap, c = celle[i], q = t.taglio;
    if (img) g.drawImage(img, q.x * img.width, q.y * img.height, q.w * img.width, q.h * img.height, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
  });
  tingiTela(g, Wp, Hp);
}

// ---- Trascinare una foto sopra un'altra
let presa = null;
elencoTessere.addEventListener('pointerdown', (e) => {
  const li = tesseraDi(e.target);
  // col dito il foglio scorre: si sposta dal menu
  if (!li || e.button !== 0 || e.pointerType === 'touch' || foglio.classList.contains('in-volo')) return;
  presa = { li, x: e.clientX, y: e.clientY, va: false, bersaglio: null, pointerId: e.pointerId };
});
elencoTessere.addEventListener('pointermove', (e) => {
  if (!presa || e.pointerId !== presa.pointerId) return;
  if (!presa.va) {
    if (Math.hypot(e.clientX - presa.x, e.clientY - presa.y) < 6) return;
    presa.va = true;
    presa.li.setPointerCapture(e.pointerId);
    presa.li.classList.add('trascinata');
    foglio.classList.add('in-bottega');
    nascondiNuvola();
    chiudiRitocco(false);
  }
  const sotto = document.elementsFromPoint(e.clientX, e.clientY).map(tesseraDi).find((x) => x && x !== presa.li) || null;
  if (sotto !== presa.bersaglio) {
    presa.bersaglio?.classList.remove('bersaglio');
    sotto?.classList.add('bersaglio');
    presa.bersaglio = sotto;
  }
});
function lasciaPresa(e, annulla = false) {
  if (!presa || e.pointerId !== presa.pointerId) return;
  const { li, va, bersaglio } = presa;
  presa = null;
  if (!va) return;
  appenaTrascinato = true;
  setTimeout(() => { appenaTrascinato = false; }, 0);
  li.classList.remove('trascinata');
  bersaglio?.classList.remove('bersaglio');
  foglio.classList.remove('in-bottega');
  if (!annulla && bersaglio) scambia(Number(li.dataset.foto), Number(bersaglio.dataset.foto), false);
}
elencoTessere.addEventListener('pointerup', (e) => lasciaPresa(e));
elencoTessere.addEventListener('pointercancel', (e) => lasciaPresa(e, true));

// ---- Le maniglie sui confini: si trascinano col mouse, e una foto cresce mentre la vicina si stringe
let tagliOra = [];
function preparaManiglie(visibili) {
  if (manigliaPresa) return;
  maniglie.replaceChildren();
  tagliOra = [];
  if (!visibili || !fiamma.collage) return;
  const albero = alberoOra();
  if (!albero) return;
  tagliOra = tagliDi(albero);
  tagliOra.forEach(({ nodo, box }, k) => {
    if (fotoSotto(nodo).some((id) => fermaAncora(id))) return; // un confine che muoverebbe una foto ferma non si tocca
    const m = document.createElement('div');
    m.className = `maniglia maniglia-${nodo.taglio}`;
    m.dataset.taglio = k;
    posizionaManiglia(m, nodo, box);
    maniglie.append(m);
  });
  maniglie.albero = albero;
}
function posizionaManiglia(m, nodo, box) {
  if (nodo.taglio === 'v') {
    m.style.left = `${(box.x + box.w * nodo.f) * 100}%`; m.style.top = `${box.y * 100}%`; m.style.height = `${box.h * 100}%`; m.style.width = '';
  } else {
    m.style.top = `${(box.y + box.h * nodo.f) * 100}%`; m.style.left = `${box.x * 100}%`; m.style.width = `${box.w * 100}%`; m.style.height = '';
  }
}
let manigliaPresa = null;
maniglie.addEventListener('pointerdown', (e) => {
  const m = e.target.closest('.maniglia');
  if (!m || e.button !== 0) return;
  e.preventDefault();
  const albero = maniglie.albero, { nodo, box } = tagliOra[Number(m.dataset.taglio)];
  const [lo, hi] = limitiTaglio(albero, nodo, fiamma.elementi, proporzioneFoglio());
  manigliaPresa = { m, albero, nodo, box, lo, hi, f0: nodo.f, pointerId: e.pointerId, quadro: 0 };
  m.setPointerCapture(e.pointerId);
  m.classList.add('presa');
  foglio.classList.add('in-bottega');
  nascondiNuvola();
  chiudiRitocco(false);
});
maniglie.addEventListener('pointermove', (e) => {
  const p = manigliaPresa;
  if (!p || e.pointerId !== p.pointerId) return;
  const r = foglio.getBoundingClientRect();
  const f = p.nodo.taglio === 'v'
    ? ((e.clientX - r.left) / r.width - p.box.x) / p.box.w
    : ((e.clientY - r.top) / r.height - p.box.y) / p.box.h;
  p.nodo.f = Math.min(p.hi, Math.max(p.lo, f));
  if (p.quadro) return;
  p.quadro = requestAnimationFrame(() => {
    p.quadro = 0;
    if (manigliaPresa !== p) return;
    fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(p.albero, fiamma.elementi, proporzioneFoglio()) };
    posizionaTessere();
    // i confini dentro le due parti si spostano con loro
    const nuovi = tagliDi(p.albero);
    tagliOra.forEach((vecchio, k) => {
      const ora = nuovi.find((x) => x.nodo === vecchio.nodo), mm = maniglie.querySelector(`[data-taglio="${k}"]`);
      if (ora) { vecchio.box = ora.box; if (mm) posizionaManiglia(mm, ora.nodo, ora.box); }
    });
    anteprimaFoglio();
  });
});
function lasciaManiglia(e) {
  const p = manigliaPresa;
  if (!p || e.pointerId !== p.pointerId) return;
  cancelAnimationFrame(p.quadro);
  manigliaPresa = null;
  p.m.classList.remove('presa');
  foglio.classList.remove('in-bottega');
  if (Math.abs(p.nodo.f - p.f0) < 0.002) { p.nodo.f = p.f0; preparaManiglie(fiamma.stile === 'morbido'); return; }
  metti(p.albero);
  const ai = (n) => fotoSotto(n).map((id) => `«${nomeInCollage(id)}»`);
  const da = ai(p.nodo.a), db = ai(p.nodo.b);
  const frase = da.length === 1 && db.length === 1
    ? `Ho cambiato la misura di ${da[0]} e ${db[0]}.`
    : 'Ho cambiato la misura delle foto ai due lati del confine.';
  dopoRitocco(frase, null, false);
}
maniglie.addEventListener('pointerup', lasciaManiglia);
maniglie.addEventListener('pointercancel', lasciaManiglia);
