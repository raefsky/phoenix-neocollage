// Prova della tappa 4c: il battesimo delle costellazioni.
//   node strumenti/prova-battesimo.mjs
// Prima il calcolo da solo, con sguardi inventati: quando due foto su tre mostrano la stessa cosa,
// il nome la dice; altrimenti resta la data. Poi nell'app, con le foto di prova disegnate dal codice:
// i nomi cambiano da soli, un nome cambiato a mano resta, e tornando dalla cenere non cambia niente.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// ---------- Il calcolo da solo ----------
const leggi = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const M = new Function(`${leggi('45-occhio.js')}\n${leggi('85-gerarchia.js')}\n${leggi('72-battesimo.js')}; return { temaComune, nomeConTema };`)();
const sguardo = ({ volti = 0, persone = 0, mare = 0, cani = 0, torta = false } = {}) => ({
  volti: Array.from({ length: volti }, () => ({})),
  chi: [
    ...Array.from({ length: persone }, () => ({ cosa: 'person', quanto: 0.8 })),
    ...Array.from({ length: cani }, () => ({ cosa: 'dog', quanto: 0.8 })),
    ...(torta ? [{ cosa: 'cake', quanto: 0.8 }] : []),
  ],
  cosa: mare ? [{ i: 976, quanto: mare }] : [],
});
controlla(M.temaComune([sguardo({ mare: 0.6 }), sguardo({ mare: 0.5, volti: 1 }), sguardo()]) === 'il mare', 'due foto su tre al mare: «Il mare»');
controlla(M.temaComune([sguardo({ mare: 0.6 }), sguardo(), sguardo({ torta: true })]) === null, 'tre foto diverse: resta la data');
controlla(M.temaComune([sguardo({ volti: 1 }), sguardo({ volti: 2 }), sguardo()]) === 'persone', 'persone in due foto: «Le persone care»');
controlla(M.temaComune([sguardo({ volti: 4 }), sguardo({ persone: 3 }), sguardo()]) === 'compagnia', 'gruppi in due foto: «In compagnia»');
controlla(M.temaComune([sguardo({ volti: 1, cani: 1 }), sguardo({ cani: 3 }), sguardo({ volti: 2 })]) === 'un cane', 'un tema preciso vince sulle persone, anche al plurale: «Il cane»');
controlla(M.temaComune([sguardo({ mare: 0.6 })]) === 'il mare', 'una costellazione di una foto sola prende il nome da quella');
controlla(M.temaComune([null, null]) === null, 'senza sguardi resta la data');
controlla(M.nomeConTema('il mare', 'Sabato 12 luglio') === 'Il mare, sabato 12 luglio', 'il nome unisce tema e data', M.nomeConTema('il mare', 'Sabato 12 luglio'));

// ---------- Nell'app ----------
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
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app);
await app.reload();
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
const nomi = () => app.$$eval('.nome-costellazione .nome-testo', (l) => l.map((x) => x.textContent));
const prima = await nomi();
controlla(prima.length === 3 && prima.every((n) => /^[A-Z][a-zì]+ \d+ \w+$/.test(n)), 'appena aperto il cielo, i nomi vengono dalla data', prima.join(' | '));

// Mentre l'occhio guarda, cambio a mano il nome della terza costellazione
await app.click('.costellazione[data-id="2"] .cambia-nome');
await app.fill('.campo-nome', 'La festa di Anna');
await app.keyboard.press('Enter');

const t0 = Date.now();
await app.waitForFunction(() => [...document.querySelectorAll('.nome-testo')].filter((n) => /, /.test(n.textContent)).length >= 2, null, { timeout: 120000 }).catch(() => {});
const dopo = await nomi();
controlla(dopo.slice(0, 2).every((n, i) => n.endsWith(`, ${prima[i].charAt(0).toLowerCase()}${prima[i].slice(1)}`)), 'l\'occhio aggiunge alla data ciò che vede', dopo.join(' | '));
controlla(Date.now() - t0 < 90000, 'i nomi arrivano in meno di un minuto e mezzo', `${Math.round((Date.now() - t0) / 1000)} s`);
controlla(dopo[2] === 'La festa di Anna', 'il nome cambiato a mano resta com\'è', dopo[2]);
const etichetta = await app.getAttribute('.costellazione[data-id="0"] .cambia-nome', 'aria-label');
controlla(etichetta === `Cambia il nome di «${dopo[0]}»`, 'la matita dice il nome nuovo', etichetta);

// Nella cenere e di nuovo al cielo: i nomi restano, e non si rifà niente
for (const t of await app.$$('.nome-costellazione')) await t.click();
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
await app.waitForFunction(() => /L'occhio ha guardato tutte/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 180000 }).catch(() => {});
controlla(/L'occhio ha guardato tutte/.test(await app.textContent('#occhio-stato')), 'nella cenere l\'occhio guarda le braci come prima');
await app.click('#cmd-torna-cielo');
await app.waitForSelector('#volta:not([hidden])');
await app.waitForTimeout(1500);
controlla(JSON.stringify(await nomi()) === JSON.stringify(dopo), 'tornando al cielo i nomi sono gli stessi', (await nomi()).join(' | '));

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
