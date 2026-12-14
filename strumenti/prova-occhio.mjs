// Prova della tappa 4a: la pagina che confronta i due modelli dell'occhio.
//   node strumenti/prova-occhio.mjs [cartella-immagini]
// Apre prototipi/occhio.html con le foto di prova, aspetta che i due modelli le guardino
// e controlla che tutto avvenga sul computer, senza richieste verso l'esterno.
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva, FOTO_PROVA } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const immagini = process.argv[2];

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1 });
const fuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  fuori.push(route.request().url());
  return route.abort();
});
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
const richieste = [];
pagina.on('request', (r) => richieste.push(r.url()));
await pagina.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await pagina.goto(url + 'prototipi/occhio.html');
await scriviFotoProva(pagina, 'Prova');
await pagina.evaluate(() => document.fonts.ready);

const inizio = Date.now();
await pagina.click('#apri');
await pagina.waitForFunction(() => document.getElementById('stato').textContent.startsWith('Fatto'), null, { timeout: 300000 });
const secondi = (Date.now() - inizio) / 1000;
controlla(true, 'i due modelli hanno guardato tutte le foto', `${secondi.toFixed(1)} s`);

const schede = await pagina.$$eval('.foto', (el) => el.map((s) => ({
  nome: s.querySelector('h3').textContent,
  a: [...s.querySelectorAll('h4.a + ul li')].map((l) => l.textContent),
  b: [...s.querySelectorAll('h4.b + ul li')].map((l) => l.textContent),
  riquadri: s.querySelectorAll('.riquadro').length,
})));
controlla(schede.length === FOTO_PROVA.length, 'una scheda per ogni foto', `${schede.length}`);
controlla(schede.every((s) => s.a.length === 3), 'il modello A dà tre risposte per ogni foto');
controlla(schede.every((s) => s.riquadri === s.b.length), 'ogni cosa trovata dal modello B ha il suo riquadro');
for (const s of schede) console.log(`     ${s.nome}: A ${s.a.join(' · ')} | B ${s.b.join(' · ') || '–'}`);
// Le foto di prova sono disegni: i modelli, fatti per le foto vere, qui non riconoscono quasi niente.
// Si controlla che rispondano, non che cosa rispondono.
const riassunto = await pagina.locator('#riassunto').textContent();
controlla(/Fatto: 15 foto/.test(riassunto), 'il riassunto dice quante foto e quanto tempo', riassunto.trim());

// Tutto dal computer: modelli e motore arrivano solo da Phoenix
controlla(fuori.length === 0, 'nessuna richiesta verso l\'esterno', fuori.join(', '));
controlla(richieste.some((r) => r.endsWith('/modelli/efficientnet-lite0.bin')) && richieste.some((r) => r.endsWith('/modelli/efficientdet-lite0.bin')), 'i modelli arrivano dalla cartella di Phoenix');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));

// Senza modelli la pagina lo dice, non resta ferma
const pagina2 = await contesto.newPage();
await pagina2.route('**/modelli/*.bin', (r) => r.abort());
await pagina2.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await pagina2.goto(url + 'prototipi/occhio.html');
await pagina2.click('#apri');
await pagina2.waitForFunction(() => /Non riesco/.test(document.getElementById('stato').textContent), null, { timeout: 30000 }).catch(() => {});
controlla(/Non riesco a caricare i modelli/.test(await pagina2.locator('#stato').textContent()), 'se i modelli non arrivano, la pagina lo dice');

if (immagini) {
  await pagina.screenshot({ path: `${immagini}/t4a-occhio.png`, fullPage: false });
  await pagina.locator('#foto').screenshot({ path: `${immagini}/t4a-risultati.png` });
}

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non sono riusciti.` : '\nTutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
