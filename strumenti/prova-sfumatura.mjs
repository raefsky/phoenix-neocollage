// Prova della versione 1.1: la sfumatura larga dello stile morbido; e i bordi della versione 1.2.
//   node strumenti/prova-sfumatura.mjs [cartella-immagini]
// Prima la sfumatura da sola, su immagini fatte apposta: le foto si sciolgono in una fascia larga,
// senza gradini; il confine è mosso; la parte importante resta com'è; la protagonista si allarga sopra le altre.
// Poi nell'app: la scelta «Sfumatura» nelle opzioni, larga all'inizio, e le altre due.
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

// ---------- La sfumatura da sola ----------
const sorgente = readFileSync(new URL('../src/js/92-fusione.js', import.meta.url), 'utf8');
const { sfumaMorbido, rumoreMorbido, misureSfumatura } = new Function(`${sorgente}; return { sfumaMorbido, rumoreMorbido, misureSfumatura };`)();

// Due foto piatte affiancate su un foglio W×H, tagliate a x = c. colore(x, y, quale) dà il colore di «a» o «b».
function coppia({ W = 400, H = 200, c = 200, colore, ruoli = ['coro', 'coro'], parti = [null, null], seme = 7, bordi = 'mossi' }) {
  const celle = [{ x0: 0, y0: 0, x1: c, y1: H }, { x0: c, y0: 0, x1: W, y1: H }];
  const tessere = celle.map((cella, k) => {
    const mis = misureSfumatura(cella, W, H, 'larga', ruoli[k], bordi, k ? 0.8 : 0.3);
    const E = { x0: k ? c - mis.margine : 0, y0: 0, x1: k ? W : c + mis.margine, y1: H };
    const w = E.x1 - E.x0, data = new Uint8ClampedArray(w * H * 4);
    for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) data.set([...colore(E.x0 + x, y, k), 255], (y * w + x) * 4);
    return { cella, E, img: { data, width: w, height: H }, parte: parti[k], ...mis, rumore: rumoreMorbido(seme + k, mis.banda * mis.passo), respiro: mis.varia ? rumoreMorbido(seme + k + 50, mis.banda * 3) : null };
  });
  const r = sfumaMorbido({ W, H, tessere });
  return { ...r, W, H, c, tessere, px: (x, y) => r.data[(y * W + x) * 4] };
}
// Dove, lungo la riga y, il grigio passa a metà fra 60 e 200
const meta = (r, y) => { for (let x = 0; x < r.W - 1; x++) if (r.px(x, y) <= 130 && r.px(x + 1, y) > 130) return x; return -1; };

{
  const r = coppia({ colore: (x, y, k) => (k ? [200, 200, 200] : [60, 60, 60]) });
  const banda = r.tessere[0].banda;
  controlla(r.px(5, 100) === 60 && r.px(395, 100) === 200, 'lontano dal confine ogni foto resta com\'era');
  // la fascia di passaggio è larga: molti punti a metà strada fra le due foto
  let larghezza = 0;
  for (let y = 0; y < r.H; y += 10) { let n = 0; for (let x = 0; x < r.W; x++) if (r.px(x, y) > 75 && r.px(x, y) < 185) n++; larghezza += n; }
  larghezza /= r.H / 10;
  controlla(larghezza >= banda, 'le foto si sciolgono in una fascia larga', `${larghezza.toFixed(0)} punti di passaggio per riga, banda ${banda.toFixed(0)}`);
  let salto = 0;
  for (let y = 0; y < r.H; y++) for (let x = 0; x < r.W - 1; x++) salto = Math.max(salto, Math.abs(r.px(x + 1, y) - r.px(x, y)));
  controlla(salto <= 14, 'nella fascia non c\'è nessun gradino', `salto più grande ${salto} su 140`);
  const punti = Array.from({ length: 20 }, (_, k) => meta(r, k * 10));
  const mosso = Math.max(...punti) - Math.min(...punti);
  controlla(mosso >= banda * 0.3, 'il confine è mosso come una nuvola, non dritto', `si sposta di ${mosso} punti`);
  controlla(r.cuciture.length === 1 && r.cuciture[0].d.some((v) => v !== 0), 'la matita della fenice segue il confine mosso');
  const altro = coppia({ colore: (x, y, k) => (k ? [200, 200, 200] : [60, 60, 60]), seme: 99 });
  controlla(Array.from({ length: 20 }, (_, k) => meta(altro, k * 10)).some((v, k) => v !== punti[k]), 'un altro collage ha un confine diverso');
}
{
  // La protagonista si allarga sopra la vicina: il passaggio si sposta dalla parte dell'altra
  const colore = (x, y, k) => (k ? [200, 200, 200] : [60, 60, 60]);
  const media = (r) => Array.from({ length: 20 }, (_, k) => meta(r, k * 10)).reduce((a, v) => a + v, 0) / 20;
  const pari = media(coppia({ colore })), prima = media(coppia({ colore, ruoli: ['protagonista', 'coro'] }));
  controlla(prima > pari + 0.2 * misureSfumatura({ x0: 0, y0: 0, x1: 200, y1: 200 }, 400, 200, 'larga', 'coro').banda, 'la protagonista si allarga sopra le altre', `passaggio a ${pari.toFixed(0)} → ${prima.toFixed(0)}`);
}
{
  // La parte importante resta com'è, anche vicino al confine
  const rumore = (x, y, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };
  const colore = (x, y, k) => { const v = Math.round(60 + 140 * rumore(x, y, k)); return [v, v, v]; };
  const parte = { x0: 150, y0: 60, x1: 196, y1: 140 };
  const r = coppia({ colore, parti: [parte, null] });
  let cambiati = 0, tot = 0;
  for (let y = parte.y0; y < parte.y1; y++) for (let x = parte.x0; x < parte.x1; x++) { tot++; if (Math.abs(r.px(x, y) - colore(x, y, 0)[0]) > 3) cambiati++; }
  controlla(cambiati / tot < 0.02, 'la parte importante resta com\'era, anche vicino al confine', `${cambiati} punti su ${tot}`);
  // e nessun riquadro attorno: sopra e sotto la parte, scendendo, il passaggio è dolce
  const piano = coppia({ colore: (x, yy, k) => (k ? [200, 200, 200] : [60, 60, 60]), parti: [parte, null] });
  let salto = 0;
  for (let y = 10; y < 190; y++) for (let x = 100; x < 300; x++) salto = Math.max(salto, Math.abs(piano.px(x, y + 1) - piano.px(x, y)));
  controlla(salto <= 20, 'attorno alla parte importante non si vede un riquadro', `salto più grande ${salto} su 140`);
}
{
  // I bordi: calmi quasi dritti, capricciosi con curve grandi; e la parte importante resta anche con quelli
  const colore = (x, y, k) => (k ? [200, 200, 200] : [60, 60, 60]);
  const spostamento = (bordi) => {
    let somma = 0;
    for (const seme of [3, 11, 19, 27]) {
      const r = coppia({ colore, bordi, seme, H: 400 });
      const p = Array.from({ length: 40 }, (_, k) => meta(r, k * 10));
      somma += Math.max(...p) - Math.min(...p);
    }
    return somma / 4;
  };
  const calmi = spostamento('calmi'), mossi = spostamento('mossi'), capricciosi = spostamento('capricciosi');
  controlla(calmi <= 2, 'con i bordi calmi il confine è quasi dritto', `si sposta di ${calmi.toFixed(0)} punti`);
  controlla(capricciosi >= 2.5 * mossi && capricciosi >= 25, 'con i bordi capricciosi il confine fa curve grandi', `mossi ${mossi.toFixed(0)}, capricciosi ${capricciosi.toFixed(0)} punti`);
  const larghe = ['calmi', 'capricciosi'].map((b) => misureSfumatura({ x0: 0, y0: 0, x1: 300, y1: 300 }, 600, 600, 'larga', 'coro', b, 0.9).banda);
  controlla(larghe[1] > larghe[0] * 1.2, 'con i bordi capricciosi ogni foto ha la sua larghezza di sfumatura', larghe.map((v) => v.toFixed(0)).join(' → '));
  const rumore = (x, y, s) => { const v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };
  const fine = (x, y, k) => { const v = Math.round(60 + 140 * rumore(x, y, k)); return [v, v, v]; };
  const parte = { x0: 150, y0: 60, x1: 196, y1: 140 };
  let peggio = 0;
  for (const seme of [3, 11, 19, 27, 35]) {
    const r = coppia({ colore: fine, parti: [parte, null], bordi: 'capricciosi', seme });
    let cambiati = 0, tot = 0;
    for (let y = parte.y0; y < parte.y1; y++) for (let x = parte.x0; x < parte.x1; x++) { tot++; if (Math.abs(r.px(x, y) - fine(x, y, 0)[0]) > 3) cambiati++; }
    peggio = Math.max(peggio, cambiati / tot);
  }
  controlla(peggio < 0.02, 'anche con i bordi capricciosi la parte importante resta com\'era', `al massimo ${(peggio * 100).toFixed(1)}% dei punti`);
}
{
  // Dove la foto non ha bordo vero, la vicina prende il posto; ai limiti dell'immagine allungata il peso arriva a zero
  const W = 400, H = 200, c = 200;
  const mis = misureSfumatura({ x0: 0, y0: 0, x1: c, y1: H }, W, H, 'larga', 'coro');
  const fai = (E, v) => { const w = E.x1 - E.x0, data = new Uint8ClampedArray(w * H * 4); for (let i = 0; i < data.length; i += 4) data.set([v, v, v, 255], i); return { data, width: w, height: H }; };
  const EA = { x0: 0, y0: 0, x1: c + mis.margine, y1: H }, EB = { x0: c - mis.margine, y0: 0, x1: W, y1: H };
  const tessere = [
    { cella: { x0: 0, y0: 0, x1: c, y1: H }, E: EA, img: fai(EA, 60), parte: null, vera: { x0: 0, y0: 0, x1: c, y1: H }, ...mis, rumore: () => 0 },
    { cella: { x0: c, y0: 0, x1: W, y1: H }, E: EB, img: fai(EB, 200), parte: null, ...mis, rumore: () => 0 },
  ];
  const r = sfumaMorbido({ W, H, tessere });
  const dentroB = r.data[(100 * W + c + 4) * 4];
  controlla(dentroB > 150, 'dove una foto non ha più bordo vero, la vicina prende il posto', `${dentroB}`);
  const fine = r.data[(100 * W + EA.x1 - 1) * 4];
  controlla(fine >= 198, 'al limite dell\'immagine allungata la foto non lascia un gradino', `${fine}`);
}
{
  // Il passaggio dolce: i dettagli passano in una fascia stretta (niente immagini doppie), la luce in una larga
  const W = 400, H = 200, c = 200;
  const a = (x, y) => (((x >> 2) & 1) ? 60 : 200), b = (x, y) => (((y >> 2) & 1) ? 60 : 200);
  const r = coppia({ colore: (x, y, k) => { const v = k ? b(x, y) : a(x, y); return [v, v, v]; }, bordi: 'calmi' });
  const banda = r.tessere[0].banda;
  let doppi = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a(x, y) !== b(x, y) && Math.abs(r.px(x, y) - 130) < 35) doppi++;
  controlla(doppi / H < 0.25 * banda, 'nel passaggio le due foto non si vedono una sopra l\'altra', `${(doppi / H).toFixed(1)} punti doppi per riga, banda ${banda.toFixed(0)}`);
  const luce = coppia({ colore: (x, y, k) => (k ? [200, 200, 200] : [60, 60, 60]), bordi: 'calmi' });
  let larghi = 0;
  for (let x = 0; x < W; x++) if (luce.px(x, 100) > 75 && luce.px(x, 100) < 185) larghi++;
  controlla(larghi >= banda, 'la luce invece passa piano, in una fascia larga', `${larghi} punti, banda ${banda.toFixed(0)}`);
}
{
  // Dove una foto finisce davvero (poco oltre il suo posto), nessun taglio: i suoi dettagli svaniscono piano
  const W = 400, H = 200, c = 200;
  const mis = misureSfumatura({ x0: 0, y0: 0, x1: c, y1: H }, W, H, 'larga', 'coro', 'calmi');
  const rumore = (x, y) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
  const EA = { x0: 0, y0: 0, x1: c + mis.margine, y1: H }, EB = { x0: c - mis.margine, y0: 0, x1: W, y1: H }, veraA = { x0: 0, y0: 0, x1: c + 6, y1: H };
  const fai = (E, pixel) => { const w = E.x1 - E.x0, data = new Uint8ClampedArray(w * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) data.set(pixel(E.x0 + x, y), (y * w + x) * 4); return { data, width: w, height: H }; };
  const tessere = [
    { cella: { x0: 0, y0: 0, x1: c, y1: H }, E: EA, img: fai(EA, (x, y) => (x < veraA.x1 ? [Math.round(40 + 120 * rumore(x, y)), 80, 80, 255] : [0, 0, 0, 0])), parte: null, vera: veraA, ...mis, rumore: () => 0 },
    { cella: { x0: c, y0: 0, x1: W, y1: H }, E: EB, img: fai(EB, () => [200, 200, 200, 255]), parte: null, vera: { x0: 0, y0: 0, x1: W, y1: H }, ...mis, rumore: () => 0 },
  ];
  const r = sfumaMorbido({ W, H, tessere });
  // per ogni colonna: quanto varia la foto (i dettagli) e la sua luce media; fra colonne vicine, nessun salto
  const col = (x) => { let s = 0, q = 0; for (let y = 0; y < H; y++) { const v = r.data[(y * W + x) * 4]; s += v; q += v * v; } const m = s / H; return { m, d: Math.sqrt(Math.max(0, q / H - m * m)) }; };
  // (la luce si guarda a gruppi di 8 colonne: la foto stessa è granulosa; un taglio vero toglierebbe tutti i 35 punti di dettaglio in un passo)
  const luce = (x) => { let s = 0; for (let k = 0; k < 8; k++) s += col(x + k).m; return s / 8; };
  let saltoLuce = 0, saltoDettagli = 0;
  for (let x = 100; x < 300; x++) { saltoLuce = Math.max(saltoLuce, Math.abs(luce(x + 1) - luce(x))); saltoDettagli = Math.max(saltoDettagli, Math.abs(col(x + 1).d - col(x).d)); }
  controlla(saltoLuce <= 5 && saltoDettagli <= 12, 'dove una foto finisce davvero non c\'è un taglio', `salto della luce ${saltoLuce.toFixed(1)}, dei dettagli ${saltoDettagli.toFixed(1)} su 35`);
}

// ---------- Nell'app ----------
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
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
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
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
const disegno = () => app.evaluate(() => {
  const t = document.getElementById('foglio-tela'), d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  let h = 0;
  for (let i = 0; i < d.length; i += 4 * 97) h = (h * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0;
  return h;
});
await app.click('#cmd-opzioni');
controlla(await app.isChecked('input[name="op-sfumatura"][value="larga"]'), 'all\'inizio la sfumatura è larga');
const ms = Number(await app.locator('#foglio').getAttribute('data-ms'));
controlla(ms < 8000, 'la sfumatura larga si fa in fretta', `${ms} ms`);
const info = JSON.parse(await app.locator('#foglio').getAttribute('data-cuciture'));
controlla(info.n >= 11 && info.storte >= 0.3, 'fra le foto vicine il confine è mosso', `${info.n} confini, ${Math.round(info.storte * 100)}% dei punti fuori dal taglio`);
const larga = await disegno();
const viste = new Set([larga]);
for (const [valore, frase] of [['media', /^Sfumatura media\.$/], ['stretta', /^Sfumatura stretta/]]) {
  await app.click(`input[name="op-sfumatura"][value="${valore}"]`);
  await disegnato();
  const h = await disegno();
  controlla(!viste.has(h), `con la sfumatura ${valore} il collage cambia`);
  viste.add(h);
  controlla(frase.test(await app.textContent('#annuncio').catch(() => '')) || frase.test(await app.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((n) => n.textContent).join(' | '))), `il lettore di schermo sente la sfumatura ${valore}`);
}
controlla(await app.isDisabled('input[name="op-bordi"][value="mossi"]') && await app.isVisible('#op-bordi-nota'), 'con la sfumatura stretta i bordi non si scelgono, e l\'app dice perché');
await app.click('input[name="op-sfumatura"][value="larga"]');
await disegnato();
controlla(await disegno() === larga, 'tornando a larga, il collage è lo stesso di prima');
controlla(await app.isChecked('input[name="op-bordi"][value="mossi"]') && !(await app.isDisabled('input[name="op-bordi"][value="mossi"]')), 'all\'inizio i bordi sono mossi, e con la sfumatura larga si scelgono');
for (const valore of ['calmi', 'capricciosi']) {
  await app.click(`input[name="op-bordi"][value="${valore}"]`);
  await disegnato();
  const h = await disegno();
  controlla(!viste.has(h), `con i bordi ${valore} il collage cambia`);
  viste.add(h);
}
await app.click('input[name="op-bordi"][value="mossi"]');
await disegnato();
controlla(await disegno() === larga, 'tornando ai bordi mossi, il collage è lo stesso di prima');
await app.click('label:has(input[name="stile"][value="carta"])');
await disegnato();
controlla(await app.isDisabled('input[name="op-sfumatura"][value="larga"]') && await app.isVisible('#op-sfumatura-nota'), 'con carta e istantanee la sfumatura non si sceglie, e l\'app dice perché');
await app.click('label:has(input[name="stile"][value="morbido"])');
await disegnato();
controlla(!(await app.isDisabled('input[name="op-sfumatura"][value="larga"]')) && !(await app.isVisible('#op-sfumatura-nota')), 'tornando al morbido, la sfumatura si sceglie di nuovo');
if (immagini) await app.locator('#foglio').screenshot({ path: `${immagini}/sfumatura-larga.png` });

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non riusciti.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
