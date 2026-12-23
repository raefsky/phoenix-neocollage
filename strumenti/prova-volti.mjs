// Prova della decisione N8: occhi aperti, sorrisi e bellezza, con misure del codice e senza modelli nuovi.
//   node strumenti/prova-volti.mjs
// Prima i giudizi da soli, con misure inventate. Poi il motore sui visi disegnati dal codice, in quattro
// varianti: occhi aperti o chiusi, bocca che sorride o seria. Infine nell'app: chi ha gli occhi chiusi
// non diventa protagonista, e il perché dice i sorrisi.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFoto } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// ---------- I giudizi da soli ----------
const leggi = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const M = new Function(`${leggi('45-occhio.js')}\n${leggi('85-gerarchia.js')}; return { occhiChiusi, sorride, composizione, valutaFoto };`)();
const volto = (misure, extra = {}) => ({ x: 0.3, y: 0.2, w: 0.3, h: 0.35, misure, ...extra });
const mis = (o) => ({ distanza: 80, occhi: [0.2, 0.2], larga: 0.8, riga: 0, denti: 0, ...o });
controlla(M.occhiChiusi(volto(mis({ occhi: [0.06, 0.07] }))) === true, 'due occhi con la sola riga delle ciglia: occhi chiusi');
controlla(M.occhiChiusi(volto(mis({ occhi: [0.06, 0.15] }))) === false, 'basta un occhio aperto: non sono chiusi (chi strizza un occhio non si punisce)');
controlla(M.occhiChiusi(volto(mis({ occhi: [0.05, 0.05], distanza: 20 }))) === null, 'un volto troppo piccolo: non si dice niente');
controlla(M.occhiChiusi(volto(null)) === null && M.sorride(volto(null)) === null, 'senza misure (di profilo, o da un progetto vecchio): non si dice niente');
controlla(M.sorride(volto(mis({ riga: 0.08 }))) === true, 'la riga delle labbra scende al centro: sorride');
controlla(M.sorride(volto(mis({ riga: 0.01, denti: 0.2, larga: 0.9 }))) === true, 'bocca larga con i denti: sorride');
controlla(M.sorride(volto(mis({ riga: 0.01, denti: 0.2, larga: 0.7 }))) === false, 'denti con la bocca stretta: non basta');
controlla(M.sorride(volto(mis({}))) === false, 'bocca dritta: non sorride');
controlla(M.composizione({ parte: { x: 0.25, y: 0.25, w: 0.18, h: 0.18 }, volti: [] }).buona, 'la parte importante su un punto dei terzi: ben composta');
controlla(!M.composizione({ parte: { x: 0, y: 0.8, w: 0.15, h: 0.15 }, volti: [] }).buona, 'la parte importante in un angolo: non è ben composta');
controlla(M.composizione({ parte: { x: 0.85, y: 0.3, w: 0.15, h: 0.3 }, volti: [{ x: 0.85, y: 0.3, w: 0.15, h: 0.3 }] }).tagliato, 'un volto che tocca il bordo è tagliato');
const base = { volti: [], chi: [], cosa: [], nitidezza: 20, luce: { media: 120, scure: 0, bruciate: 0 }, colori: null, parte: { x: 0.4, y: 0.3, w: 0.2, h: 0.25, da: 'persone' } };
const ride = M.valutaFoto({ ...base, volti: [volto(mis({ riga: 0.08 })), volto(mis({ riga: 0.07 })), volto(mis({ riga: 0.09 }))] }, null, 20, String);
const dorme = M.valutaFoto({ ...base, volti: [volto(mis({ occhi: [0.05, 0.06] }))] }, null, 20, String);
const seria = M.valutaFoto({ ...base, volti: [volto(mis({}))] }, null, 20, String);
controlla(ride.pregi.includes('tre sorrisi'), 'il perché conta i sorrisi', ride.pregi.join(', '));
controlla(dorme.difetti.includes('ha gli occhi chiusi') && dorme.punti < seria.punti, 'gli occhi chiusi tolgono punti e si dicono', `${dorme.punti} contro ${seria.punti}`);
controlla(ride.punti > seria.punti, 'i sorrisi danno punti', `${ride.punti} contro ${seria.punti}`);

// ---------- Il motore sui visi disegnati ----------
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1366, height: 768 } });
const fuori = [];
contesto.on('request', (r) => { if (!r.url().startsWith(url) && !r.url().startsWith('blob:') && !r.url().startsWith('data:')) fuori.push(r.url()); });
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Volti');
});
await app.goto(url);

const varianti = [];
for (const scena of ['ritratto', 'gruppo']) for (const [w, h] of [[800, 1000], [1600, 1000]]) for (const occhi of ['aperti', 'chiusi']) for (const bocca of ['sorride', 'seria']) {
  varianti.push({ nome: `${scena} ${w} ${occhi} ${bocca}.jpg`, scena, w, h, occhi: occhi === 'chiusi' ? 'chiusi' : undefined, bocca: bocca === 'seria' ? 'seria' : undefined });
}
await scriviFoto(app, 'Misure', varianti);
const misure = await app.evaluate(async (nomi) => {
  const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('Misure');
  const l = new Worker('motore/motore.js');
  const modelli = { volti: 'modelli/yunet-2023mar', cosa: 'modelli/efficientnet-lite0', chi: 'modelli/efficientdet-lite0' };
  for (const [nome, p] of Object.entries(modelli)) {
    const [j, d] = await Promise.all([fetch(`${p}.json`).then((r) => r.json()), fetch(`${p}.bin`).then((r) => r.arrayBuffer())]);
    l.postMessage({ tipo: 'modello', nome, modello: j, dati: d });
  }
  const fuori = {};
  for (const n of nomi) {
    const file = await (await dir.getFileHandle(n)).getFile();
    fuori[n] = await new Promise((ok) => { l.onmessage = (e) => { if (e.data.tipo === 'sguardo') ok(e.data.r || null); }; l.postMessage({ tipo: 'guarda', id: 1, file }); });
  }
  l.terminate();
  return fuori;
}, varianti.map((v) => v.nome));
const conta = (filtro, giudizio) => {
  let si = 0, tutti = 0;
  for (const [nome, r] of Object.entries(misure)) if (filtro(nome)) for (const v of r?.volti || []) { tutti++; if (giudizio(v)) si++; }
  return [si, tutti];
};
const quota = ([si, tutti]) => (tutti ? si / tutti : 0);
const sorridono = conta((n) => / sorride/.test(n), M.sorride), serie = conta((n) => / seria/.test(n), M.sorride);
const chiusi = conta((n) => / chiusi/.test(n), (v) => M.occhiChiusi(v) === true), aperti = conta((n) => / aperti/.test(n), (v) => M.occhiChiusi(v) === true);
controlla(quota(sorridono) >= 0.6, 'la maggior parte dei visi che sorridono è riconosciuta', `${sorridono[0]} su ${sorridono[1]}`);
controlla(serie[0] === 0, 'nessun viso serio passa per sorridente', `${serie[0]} su ${serie[1]}`);
controlla(quota(chiusi) >= 0.6, 'la maggior parte degli occhi chiusi è riconosciuta', `${chiusi[0]} su ${chiusi[1]}`);
controlla(aperti[0] === 0, 'nessun viso con gli occhi aperti passa per uno che dorme', `${aperti[0]} su ${aperti[1]}`);
const misurati = Object.values(misure).flatMap((r) => r?.volti || []);
controlla(misurati.length >= 24 && misurati.every((v) => !('segni' in v)), 'i volti arrivano con le misure, senza i punti grezzi', `${misurati.length} volti`);

// ---------- Nell'app ----------
const foto = [
  { nome: 'sorride.jpg', scena: 'ritratto', w: 1600, h: 1000, data: '2026:07:12 10:00:00' },
  { nome: 'dorme.jpg', scena: 'gruppo', w: 1600, h: 1000, data: '2026:07:12 10:20:00', occhi: 'chiusi', bocca: 'seria' },
  { nome: 'il mare.jpg', scena: 'mare', w: 1500, h: 1000, data: '2026:07:12 11:00:00' },
];
await scriviFoto(app, 'Volti', foto);
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const t of await app.$$('.nome-costellazione')) await t.click();
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
await app.waitForFunction(() => /L'occhio ha guardato tutte/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 180000 }).catch(() => {});
const ruoli = await app.$$eval('.brace', (el) => el.map((b) => ({
  nome: b.getAttribute('aria-label'),
  protagonista: b.classList.contains('protagonista'),
  detto: document.getElementById(b.getAttribute('aria-describedby'))?.textContent || '',
})));
const di = (n) => ruoli.find((r) => r.nome === n) || {};
controlla(!di('dorme.jpg').protagonista, 'chi ha gli occhi chiusi non diventa protagonista', ruoli.filter((r) => r.protagonista).map((r) => r.nome).join(', '));
controlla(di('sorride.jpg').protagonista, 'la protagonista è il viso che sorride', ruoli.filter((r) => r.protagonista).map((r) => r.nome).join(', '));
controlla(/un sorriso/.test(di('sorride.jpg').detto), 'il perché della protagonista dice il sorriso', di('sorride.jpg').detto);
controlla(/occhi chiusi/.test(di('dorme.jpg').detto), 'il perché di chi dorme dice gli occhi chiusi', di('dorme.jpg').detto);

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
