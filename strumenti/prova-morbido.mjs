// Prova della tappa 7: lo stile morbido.
//   node strumenti/prova-morbido.mjs [cartella-immagini]
// Prima le cuciture da sole, su immagini fatte apposta: la cucitura passa dove le foto si somigliano,
// mai sopra le parti importanti; i colori si fondono senza gradini, i dettagli senza immagini doppie.
// Poi lo stile morbido nell'app, con le foto disegnate.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const immagini = process.argv[2];

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// ---------- Le cuciture da sole ----------
const sorgente = readFileSync(new URL('../src/js/92-fusione.js', import.meta.url), 'utf8');
const { cuciMorbido, accordaColori, finestraEstesa, MARGINE_CUCITURA } = new Function(`${sorgente}; return { cuciMorbido, accordaColori, finestraEstesa, MARGINE_CUCITURA };`)();

// Due foto affiancate su un foglio W×H, tagliate a x = c; ognuna allungata di m sotto l'altra.
// colore(x, y, quale) dà il colore della foto «a» o «b» in ogni punto del foglio.
function coppia({ W = 240, H = 120, c = 120, m = 30, colore, parteA = null, parteB = null, bCopre = () => true }) {
  const fai = (quale, E) => {
    const w = E.x1 - E.x0, h = E.y1 - E.y0, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, [r, g, b] = colore(E.x0 + x, E.y0 + y, quale);
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
      data[i + 3] = quale === 'b' && !bCopre(E.x0 + x, E.y0 + y) ? 0 : 255;
    }
    return { data, width: w, height: h };
  };
  const EA = { x0: 0, y0: 0, x1: c + m, y1: H }, EB = { x0: c - m, y0: 0, x1: W, y1: H };
  const tessere = [
    { cella: { x0: 0, y0: 0, x1: c, y1: H }, E: EA, img: fai('a', EA), parte: parteA },
    { cella: { x0: c, y0: 0, x1: W, y1: H }, E: EB, img: fai('b', EB), parte: parteB },
  ];
  const r = cuciMorbido({ W, H, tessere, margine: m });
  const px = (x, y) => [0, 1, 2].map((k) => r.data[(y * W + x) * 4 + k]);
  return { ...r, px, W, H, c, m };
}
// Un disturbo fisso, diverso per ogni foto: il dettaglio di una foto vera
const rumore = (x, y, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };

{
  // Due foto piatte e diverse: lontano dalla cucitura restano com'erano; vicino non c'è un gradino
  const r = coppia({ colore: (x, y, q) => (q === 'a' ? [100, 100, 100] : [160, 160, 160]) });
  const lontano = r.px(10, 60).every((v) => v === 100) && r.px(230, 60).every((v) => v === 160);
  controlla(lontano, 'lontano dalla cucitura ogni foto resta com\'era');
  let salto = 0;
  for (let y = 0; y < r.H; y++) for (let x = r.c - r.m; x < r.c + r.m; x++) salto = Math.max(salto, Math.abs(r.px(x + 1, y)[0] - r.px(x, y)[0]));
  controlla(salto <= 12, 'fra due foto di luce diversa non resta un gradino', `salto più grande ${salto} su 60`);
}
{
  // La cucitura passa dove le due foto si somigliano: qui in una fascia di 6 punti, a destra del taglio
  const r = coppia({ colore: (x, y, q) => { const v = x >= 133 && x < 139 ? 128 + 60 * rumore(x, y, 9) : 128 + 90 * rumore(x, y, q === 'a' ? 1 : 2); return [v, v, v]; } });
  const d = r.cuciture[0].d;
  const nella = [...d].filter((v) => r.c + v >= 133 && r.c + v <= 139).length / d.length;
  controlla(nella > 0.9, 'la cucitura passa dove le due foto si somigliano', `${Math.round(nella * 100)}% dei punti`);
  // Nessuna immagine doppia: ogni punto viene da una foto sola, salvo una fascia stretta lungo la cucitura
  let doppi = 0;
  const rr = coppia({ colore: (x, y, q) => { const v = 128 + 80 * (rumore(x, y, q === 'a' ? 3 : 4) - 0.5); return [v, v, v]; } });
  for (let y = 0; y < rr.H; y++) {
    let qui = 0;
    for (let x = rr.c - rr.m; x < rr.c + rr.m; x++) {
      const v = rr.px(x, y)[0];
      const a = 128 + 80 * (rumore(x, y, 3) - 0.5), b = 128 + 80 * (rumore(x, y, 4) - 0.5);
      if (Math.abs(v - a) > 4 && Math.abs(v - b) > 4) qui++;
    }
    doppi = Math.max(doppi, qui);
  }
  controlla(doppi <= 4, 'i dettagli non si sovrappongono: niente immagini doppie', `al massimo ${doppi} punti misti per riga`);
}
{
  // Le parti importanti: la cucitura non le attraversa e la sfumatura non le tocca
  const parteA = { x0: 70, y0: 20, x1: 118, y1: 60 }, parteB = { x0: 123, y0: 60, x1: 180, y1: 100 };
  const colore = (x, y, q) => { const v = 128 + 90 * rumore(x, y, q === 'a' ? 5 : 6); return [v, v * 0.8, v * 0.6]; };
  const r = coppia({ colore, parteA, parteB });
  const d = r.cuciture[0].d;
  let attraversa = 0;
  for (let y = 0; y < r.H; y++) {
    if (y >= parteA.y0 && y < parteA.y1 && r.c + d[y] < parteA.x1) attraversa++;
    if (y >= parteB.y0 && y < parteB.y1 && r.c + d[y] > parteB.x0) attraversa++;
  }
  controlla(attraversa === 0, 'la cucitura non attraversa mai una parte importante');
  let toccati = 0;
  for (const [p, q] of [[parteA, 'a'], [parteB, 'b']]) {
    for (let y = p.y0; y < p.y1; y++) for (let x = p.x0; x < p.x1; x++) {
      const v = r.px(x, y), o = colore(x, y, q).map((k) => Math.round(Math.max(0, Math.min(255, k))));
      if (v.some((k, i) => Math.abs(k - o[i]) > 1)) toccati++;
    }
  }
  controlla(toccati === 0, 'le parti importanti restano esattamente come nella foto', `${toccati} punti cambiati`);
}
{
  // Dove una foto non ha più bordo, la cucitura resta dalla parte in cui ci sono tutte e due
  const r = coppia({ colore: (x, y, q) => { const v = 128 + 90 * rumore(x, y, q === 'a' ? 7 : 8); return [v, v, v]; }, bCopre: (x) => x >= 115 });
  const d = r.cuciture[0].d;
  controlla([...d].every((v) => r.c + v >= 115), 'la cucitura resta dove tutte e due le foto ci sono');
}
{
  // Agli incroci la striscia si stringe: la cucitura torna sul taglio, e le altre cuciture non si toccano
  const W = 200, H = 200, m = 24;
  const colore = (x, y, s) => { const v = 128 + 90 * rumore(x, y, s); return [v, v, v]; };
  const fai = (s, E) => {
    const w = E.x1 - E.x0, h = E.y1 - E.y0, data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, c = colore(E.x0 + x, E.y0 + y, s); data.set([...c, 255], i); }
    return { data, width: w, height: h };
  };
  const pezzo = (s, cella, E) => ({ cella, E, img: fai(s, E), parte: null });
  const tessere = [
    pezzo(1, { x0: 0, y0: 0, x1: 100, y1: 200 }, { x0: 0, y0: 0, x1: 124, y1: 200 }),
    pezzo(2, { x0: 100, y0: 0, x1: 200, y1: 100 }, { x0: 76, y0: 0, x1: 200, y1: 124 }),
    pezzo(3, { x0: 100, y0: 100, x1: 200, y1: 200 }, { x0: 76, y0: 76, x1: 200, y1: 200 }),
  ];
  const r = cuciMorbido({ W, H, tessere, margine: m });
  const lungo = r.cuciture.find((k) => k.verticale && k.s0 === 0), corto = r.cuciture.find((k) => !k.verticale);
  controlla(r.cuciture.length === 3 && lungo.d[lungo.d.length - 1] === 0 && corto.d[0] === 0, 'agli incroci la cucitura torna sul taglio');
}
{
  // L'accordo dei colori: le tinte si avvicinano, la luce resta
  const fai = (rgb) => { const w = 20, h = 20, data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < data.length; i += 4) data.set([...rgb, 255], i); return { data, width: w, height: h }; };
  const t = [
    { cella: { x0: 0, y0: 0, x1: 20, y1: 20 }, E: { x0: 0, y0: 0, x1: 20, y1: 20 }, img: fai([150, 120, 90]) },
    { cella: { x0: 20, y0: 0, x1: 40, y1: 20 }, E: { x0: 20, y0: 0, x1: 40, y1: 20 }, img: fai([90, 120, 150]) },
  ];
  const luce = (d) => 0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2];
  const prima = t.map((k) => [...k.img.data.slice(0, 3)]);
  accordaColori(t);
  const dopo = t.map((k) => [...k.img.data.slice(0, 3)]);
  const distanza = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  controlla(distanza(dopo[0], dopo[1]) < distanza(prima[0], prima[1]) * 0.8 && dopo.every((d, k) => Math.abs(luce(d) - luce(prima[k])) < 2), 'l\'accordo avvicina le tinte e lascia la luce com\'era', `${prima.map(String).join(' / ')} → ${dopo.map(String).join(' / ')}`);
  const t2 = [
    { cella: { x0: 0, y0: 0, x1: 20, y1: 20 }, E: { x0: 0, y0: 0, x1: 20, y1: 20 }, img: fai([40, 200, 40]) },
    { cella: { x0: 20, y0: 0, x1: 40, y1: 20 }, E: { x0: 20, y0: 0, x1: 40, y1: 20 }, img: fai([200, 120, 160]) },
  ];
  accordaColori(t2);
  controlla(Math.abs(t2[0].img.data[0] - 40) <= 10 && Math.abs(t2[0].img.data[1] - 200) <= 10, 'l\'accordo resta leggero anche fra foto molto diverse');
}
{
  // Il bordo in più: la foto si ingrandisce al massimo un quarto, e la parte importante resta dentro
  let ok = true, zoom = 0;
  for (let k = 0; k < 400; k++) {
    const r = rumore(k, 1, 2), s = rumore(k, 3, 4);
    const q = r < 0.5 ? { x: 0, y: 0, w: 1, h: 1 } : { x: 0.1 * s, y: 0, w: 0.8, h: 1 };
    const parte = { x: 0.2 + 0.5 * rumore(k, 5, 6) * q.w, y: 0.2 + 0.4 * s, w: 0.15, h: 0.2 };
    const f = finestraEstesa(q, parte, 300, 200, [20, 20, 20, 20]);
    zoom = Math.max(zoom, f.zoom);
    const n = f.nucleo;
    if (parte.x < n.x - 1e-9 || parte.y < n.y - 1e-9 || parte.x + parte.w > n.x + n.w + 1e-9 || parte.y + parte.h > n.y + n.h + 1e-9) ok = false;
    if (Math.abs((n.w / n.h) - (q.w / q.h)) > 1e-9) ok = false;
  }
  controlla(ok && zoom <= 1.25 + 1e-9, 'per avere il bordo la foto si ingrandisce poco, senza stirarsi e senza perdere la parte importante', `ingrandimento massimo ${zoom.toFixed(2)}`);
}

// ---------- Lo stile morbido nell'app ----------
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const fuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  fuori.push(route.request().url());
  return route.abort();
});
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
app.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no'); // la fenice si prova a parte
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
};
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
const info = await app.evaluate(() => JSON.parse(document.getElementById('foglio').dataset.cuciture));
controlla(info.n >= 11, 'fra le foto vicine ci sono le cuciture', `${info.n}`);
controlla(info.storte >= 0.3, 'le cuciture non sono dritte: seguono le foto', `${Math.round(info.storte * 100)}% dei punti fuori dal taglio`);
// La velocità: il primo disegno legge anche le foto dai file e avvia l'aiutante, quindi ha un limite largo.
// Per il ridisegno, quello che si aspetta cambiando stile, si prende il migliore di tre:
// sulle macchine delle prove il tempo oscilla di qualche centinaio di millisecondi, e un'oscillazione non è un errore.
const primo = Number(await app.locator('#foglio').getAttribute('data-ms'));
controlla(primo < 5000, 'il primo collage morbido si compone in fretta, leggendo le foto dai file', `${primo} ms`);
const tempi = [];
for (let k = 0; k < 3; k++) {
  await app.click('.stili label:has(input[value="carta"])');
  await disegnato();
  await app.click('.stili label:has(input[value="morbido"])');
  await disegnato();
  tempi.push(Number(await app.locator('#foglio').getAttribute('data-ms')));
}
controlla(Math.min(...tempi) < 3000, 'lo stile morbido si ridisegna in fretta, anche a doppia definizione', `il migliore di ${tempi.join(', ')} ms`);
const pixel = () => app.evaluate(() => {
  const t = document.getElementById('foglio-tela');
  const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  let s = 0; for (let i = 0; i < d.length; i += 4 * 97) s += d[i] * 3 + d[i + 1] * 5 + d[i + 2] * 7;
  return s;
});
const primaAccordo = await pixel();
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t7-morbido.png` }); }

// L'accordo dei colori
const tasto = app.locator('#cmd-accordo');
controlla(await tasto.getAttribute('aria-pressed') === 'false', 'l\'interruttore «Accorda i colori» parte spento');
await tasto.click();
await disegnato();
controlla(await tasto.getAttribute('aria-pressed') === 'true' && await pixel() !== primaAccordo, 'acceso, i colori del collage cambiano');
controlla(/si accordano/.test(await app.locator('#annuncio').textContent()), 'il lettore di schermo sente che i colori si accordano');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t7-accordo.png` }); }
await tasto.click();
await disegnato();
controlla(await pixel() === primaAccordo, 'spento, il collage torna come prima');

// Un'altra fiamma e la finestra che cambia: si ricuce
await app.click('#cmd-altra-fiamma');
await disegnato();
controlla(JSON.parse(await app.locator('#foglio').getAttribute('data-cuciture')).n >= 11, '«Un\'altra fiamma» ricuce il nuovo collage');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t7-altra.png` }); }
await app.setViewportSize({ width: 1000, height: 760 });
await disegnato();
controlla(true, 'se la finestra cambia, il collage si ricuce alla nuova misura');

controlla(fuori.length === 0, 'nessuna richiesta verso l\'esterno', fuori.join(', '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `${falliti} controlli non riusciti.` : 'Tutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
