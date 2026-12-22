// La bottega (B3): ridisegnare la parte importante di una foto con un cerchio.
// Dal menu della foto, «Parte importante» apre la foto intera con un cerchio sopra.
// Col mouse si disegna un cerchio nuovo, si sposta quello che c'è o se ne tira il bordo;
// con la tastiera le frecce lo spostano e + e − ne cambiano la misura. La foto resta al suo posto:
// cambia solo la parte che si vede, e nella sfumatura quella parte resta nitida.
const finestraCerchio = document.getElementById('cerchio-finestra');
const titoloCerchio = document.getElementById('cerchio-titolo');
const palco = document.getElementById('cerchio-palco');
const telaCerchio = document.getElementById('cerchio-foto');
const anello = document.getElementById('cerchio');
const doveCerchio = document.getElementById('cerchio-dove');
const tastoOcchio = document.getElementById('cmd-cerchio-occhio');
const cerchio = { id: null, W: 1, H: 1, cx: 0.5, cy: 0.5, r: 0.3, prima: null }; // r: in frazioni del lato corto della foto

const RAGGIO_MINIMO = 0.06;
// Il cerchio come riquadro, in frazioni della foto (com'è la parte importante dell'occhio)
function riquadroDelCerchio() {
  const m = Math.min(cerchio.W, cerchio.H), rw = (cerchio.r * m) / cerchio.W, rh = (cerchio.r * m) / cerchio.H;
  const x0 = Math.max(0, cerchio.cx - rw), y0 = Math.max(0, cerchio.cy - rh);
  const x1 = Math.min(1, cerchio.cx + rw), y1 = Math.min(1, cerchio.cy + rh);
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
// Un riquadro diventa il cerchio che lo contiene
function cerchioDa(p) {
  const m = Math.min(cerchio.W, cerchio.H);
  if (!p) return { cx: 0.5, cy: 0.5, r: 0.3 };
  return { cx: p.x + p.w / 2, cy: p.y + p.h / 2, r: Math.max(RAGGIO_MINIMO, Math.max(p.w * cerchio.W, p.h * cerchio.H) / 2 / m) };
}
function limitaCerchio() {
  cerchio.cx = Math.min(1, Math.max(0, cerchio.cx));
  cerchio.cy = Math.min(1, Math.max(0, cerchio.cy));
  cerchio.r = Math.min(Math.max(cerchio.W, cerchio.H) / Math.min(cerchio.W, cerchio.H) * 0.75, Math.max(RAGGIO_MINIMO, cerchio.r));
}
function mostraCerchio() {
  limitaCerchio();
  const lato = palco.clientWidth, alto = palco.clientHeight, m = Math.min(lato, alto);
  const r = cerchio.r * m;
  anello.style.left = `${cerchio.cx * lato - r}px`; anello.style.top = `${cerchio.cy * alto - r}px`;
  anello.style.width = `${2 * r}px`; anello.style.height = `${2 * r}px`;
  // a parole, per chi non vede
  const col = cerchio.cx < 0.36 ? 'a sinistra' : cerchio.cx > 0.64 ? 'a destra' : 'al centro';
  const riga = cerchio.cy < 0.36 ? 'in alto' : cerchio.cy > 0.64 ? 'in basso' : '';
  const q = riquadroDelCerchio(), parte = q.w * q.h;
  const quanto = parte > 0.6 ? 'quasi tutta la foto' : parte > 0.3 ? 'circa metà della foto' : parte > 0.12 ? 'circa un quarto della foto' : 'una parte piccola della foto';
  doveCerchio.textContent = `Il cerchio è ${riga ? `${riga} ${col}` : col}, e prende ${quanto}.`;
}

async function apriCerchio(id) {
  const brace = cenere.braci.find((b) => b.foto.id === id);
  if (!brace) return;
  chiudiRitocco(false);
  const foto = brace.foto;
  Object.assign(cerchio, { id, W: foto.w, H: foto.h });
  const e = fiamma.elementi.find((x) => x.id === id);
  Object.assign(cerchio, cerchioDa(e?.parte));
  cerchio.prima = document.activeElement;
  titoloCerchio.textContent = `La parte importante di «${nomeInCollage(id)}»`;
  tastoOcchio.disabled = !fiamma.bottega.parti.has(id);
  finestraCerchio.hidden = false;
  document.body.classList.add('con-cerchio');
  for (const el of fuoriDalCerchio()) el.inert = true;
  // la foto intera, grande quanto sta nella finestra
  const spazioW = Math.min(window.innerWidth * 0.86, 1100), spazioH = window.innerHeight * 0.94 - finestraCerchio.querySelector('.cerchio-riquadro').offsetHeight + palco.offsetHeight;
  const s = Math.min(spazioW / foto.w, Math.max(160, spazioH) / foto.h);
  const w = Math.round(foto.w * s), h = Math.round(foto.h * s);
  palco.style.width = `${w}px`; palco.style.height = `${h}px`;
  const dpr = window.devicePixelRatio || 1;
  telaCerchio.width = Math.round(w * dpr); telaCerchio.height = Math.round(h * dpr);
  mostraCerchio();
  palco.focus();
  const img = (await immagineDi(foto, telaCerchio.width)) || (await miniaturaDi(foto));
  if (img && cerchio.id === id) telaCerchio.getContext('2d').drawImage(img, 0, 0, telaCerchio.width, telaCerchio.height);
}

// Mentre la finestra è aperta, il resto della pagina non si tocca
const fuoriDalCerchio = () => [...sezioneFiamma.children, ...document.querySelectorAll('.piede')].filter((el) => el !== finestraCerchio && el.id !== 'annuncio');
function chiudiCerchio() {
  if (finestraCerchio.hidden) return;
  finestraCerchio.hidden = true;
  document.body.classList.remove('con-cerchio');
  for (const el of fuoriDalCerchio()) el.inert = false;
  const id = cerchio.id;
  cerchio.id = null;
  const li = elencoTessere.querySelector(`[data-foto="${id}"]`);
  if (li) { for (const k of elencoTessere.children) k.tabIndex = k === li ? 0 : -1; li.focus({ preventScroll: true }); }
}

// La parte nuova entra nel collage: le foto restano al loro posto, cambia solo ciò che si vede
function usaParte(id, parte, frase) {
  if (parte) fiamma.bottega.parti.set(id, parte); else fiamma.bottega.parti.delete(id);
  const brace = cenere.braci.find((b) => b.foto.id === id);
  const occhio = sguardoDi(brace.foto)?.parte || null;
  fiamma.elementi = fiamma.elementi.map((e) => (e.id === id ? { ...e, parte: parte || occhio } : e));
  const albero = alberoOra();
  chiudiCerchio();
  if (!albero) { componiFiamma({ nuova: false }); return; }
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(albero, fiamma.elementi, proporzioneFoglio()) };
  dopoRitocco(frase, id);
}

document.getElementById('cmd-parte').addEventListener('click', () => apriCerchio(fotoInRitocco));
document.getElementById('cmd-cerchio-si').addEventListener('click', () => {
  const id = cerchio.id;
  usaParte(id, riquadroDelCerchio(), `Ho cambiato la parte importante di «${nomeInCollage(id)}»: la foto resta al suo posto, e quella parte si vede intera finché c'è spazio.`);
});
document.getElementById('cmd-cerchio-no').addEventListener('click', () => { chiudiCerchio(); annuncia('Non ho cambiato niente.'); });
tastoOcchio.addEventListener('click', () => {
  const id = cerchio.id;
  usaParte(id, null, `Ho rimesso la parte importante che aveva scelto l'occhio per «${nomeInCollage(id)}».`);
});

// ---- La tastiera
finestraCerchio.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiCerchio(); annuncia('Non ho cambiato niente.'); return; }
  if (e.key === 'Tab') { // il fuoco resta nella finestra
    const giri = [palco, ...finestraCerchio.querySelectorAll('button:not(:disabled)')];
    const i = giri.indexOf(document.activeElement);
    const j = e.shiftKey ? (i <= 0 ? giri.length - 1 : i - 1) : (i === giri.length - 1 ? 0 : i + 1);
    e.preventDefault(); giri[j].focus();
    return;
  }
  if (document.activeElement !== palco) return;
  const passo = e.shiftKey ? 0.1 : 0.02;
  const mosse = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
  if (mosse[e.key]) {
    const m = Math.min(cerchio.W, cerchio.H);
    cerchio.cx += (mosse[e.key][0] * m) / cerchio.W; cerchio.cy += (mosse[e.key][1] * m) / cerchio.H;
  } else if (e.key === '+' || e.key === '=') cerchio.r *= 1.12;
  else if (e.key === '-' || e.key === '−' || e.key === '_') cerchio.r /= 1.12;
  else if (e.key === 'Enter') { e.preventDefault(); document.getElementById('cmd-cerchio-si').click(); return; }
  else return;
  e.preventDefault();
  mostraCerchio();
  clearTimeout(cerchio.attesa);
  cerchio.attesa = setTimeout(() => annuncia(doveCerchio.textContent), 400);
});

// ---- Il mouse: dentro il cerchio lo sposta, sul bordo ne cambia la misura, fuori ne disegna uno nuovo
let tiro = null;
palco.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  palco.focus();
  const r = palco.getBoundingClientRect(), m = Math.min(r.width, r.height);
  const px = e.clientX - r.left, py = e.clientY - r.top;
  const d = Math.hypot(px - cerchio.cx * r.width, py - cerchio.cy * r.height), raggio = cerchio.r * m;
  if (Math.abs(d - raggio) < 14) tiro = { modo: 'bordo' };
  else if (d < raggio) tiro = { modo: 'sposta', dx: cerchio.cx * r.width - px, dy: cerchio.cy * r.height - py };
  else { tiro = { modo: 'nuovo', x: px, y: py }; Object.assign(cerchio, { cx: px / r.width, cy: py / r.height, r: RAGGIO_MINIMO }); }
  tiro.pointerId = e.pointerId;
  palco.setPointerCapture(e.pointerId);
  mostraCerchio();
});
palco.addEventListener('pointermove', (e) => {
  const r = palco.getBoundingClientRect(), m = Math.min(r.width, r.height);
  const px = e.clientX - r.left, py = e.clientY - r.top;
  if (!tiro || e.pointerId !== tiro.pointerId) {
    // il puntatore dice che cosa farà un clic
    const d = Math.hypot(px - cerchio.cx * r.width, py - cerchio.cy * r.height), raggio = cerchio.r * m;
    palco.style.cursor = Math.abs(d - raggio) < 14 ? 'nwse-resize' : d < raggio ? 'move' : 'crosshair';
    return;
  }
  if (tiro.modo === 'sposta') { cerchio.cx = (px + tiro.dx) / r.width; cerchio.cy = (py + tiro.dy) / r.height; }
  else if (tiro.modo === 'bordo') cerchio.r = Math.hypot(px - cerchio.cx * r.width, py - cerchio.cy * r.height) / m;
  else {
    // il cerchio nuovo sta nel riquadro fra il punto di partenza e il puntatore
    cerchio.cx = (tiro.x + px) / 2 / r.width; cerchio.cy = (tiro.y + py) / 2 / r.height;
    cerchio.r = Math.max(Math.abs(px - tiro.x), Math.abs(py - tiro.y)) / 2 / m;
  }
  mostraCerchio();
});
const lasciaTiro = (e) => { if (tiro && e.pointerId === tiro.pointerId) { tiro = null; annuncia(doveCerchio.textContent); } };
palco.addEventListener('pointerup', lasciaTiro);
palco.addEventListener('pointercancel', lasciaTiro);
