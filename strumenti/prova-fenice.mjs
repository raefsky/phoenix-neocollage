// Prova della tappa 9: la fenice che accompagna la nascita del collage.
//   node strumenti/prova-fenice.mjs [cartella-immagini]
// Il volo dura poco più di quattro secondi, poi resta il collage vero. Si salta con un clic o con Esc.
// Non parte quando si cambia stile, accordo o misura della finestra. Chi chiede meno movimento
// non lo vede, e l'interruttore «Effetti» lo spegne e se lo ricorda.
// Per misurare il tempo senza dipendere dalla macchina, l'orologio della pagina va a comando.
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

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1 });
const richiesteFuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  richiesteFuori.push(route.request().url());
  return route.abort();
});
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
app.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await app.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);

const fenice = () => app.evaluate(() => document.getElementById('foglio').dataset.fenice || '');
const annuncio = () => app.locator('#annuncio').textContent();
const tessereNascoste = () => app.$eval('.tessere', (u) => getComputedStyle(u).visibility === 'hidden');
const telaVisibile = () => app.$eval('#foglio-fuoco', (t) => !t.hidden);
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
};
const altraFiamma = async () => {
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto || '');
  await app.click('#cmd-altra-fiamma');
  await disegnato();
};

controlla(await app.getAttribute('#cmd-effetti', 'aria-pressed') === 'true', 'all\'inizio gli effetti sono accesi');

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.waitForFunction(() => /tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 300000 });

// ---------- Il volo, a orologio fermo ----------
{
  const T = Date.now();
  await app.clock.install({ time: T });
  await app.clock.pauseAt(T + 1000);
}
await app.click('#cmd-fiamma');
for (let k = 0; k < 600 && (await fenice()) !== 'in volo'; k++) { await app.clock.runFor(20); await app.waitForTimeout(20); }
controlla(await fenice() === 'in volo', 'con «Accendi la fiamma» parte la fenice');
ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto || '');
controlla(await telaVisibile() && await tessereNascoste(), 'durante il volo si vede il fuoco, e le tessere non si toccano');
controlla(!/fenice|fuoco|volo/i.test(await annuncio()), 'il volo non si annuncia al lettore di schermo', await annuncio());
let fatto = 0;
for (const ms of [300, 1300, 2300, 3300]) {
  await app.clock.runFor(ms - fatto); fatto = ms;
  if (immagini) await app.locator('#foglio').screenshot({ path: `${immagini}/t9-volo-${ms}.png` });
}
// le braci girano, poi sale la fenice, poi il fuoco svela il collage: si guardano i pixel della tela
const luce = () => app.evaluate(() => {
  const t = document.getElementById('foglio-fuoco'), d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  let s = 0; for (let i = 0; i < d.length; i += 16) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 16) / 3;
});
controlla((await luce()) > 40, 'a metà volo il collage è già scoperto sotto il fuoco');
await app.clock.runFor(4100 - fatto);
controlla(await fenice() === 'in volo', 'a 4,1 secondi la fenice vola ancora');
await app.clock.runFor(300);
controlla(await fenice() === 'finita', 'entro 4,4 secondi il volo è finito');
controlla(!(await telaVisibile()) && !(await tessereNascoste()), 'finito il volo, resta il collage vero e le tessere tornano');
controlla(/^Il collage è pronto/.test(await annuncio()), 'alla fine il lettore di schermo sente solo che il collage è pronto', await annuncio());
await app.clock.resume();
if (immagini) { await app.mouse.move(5, 5); await app.locator('#foglio').screenshot({ path: `${immagini}/t9-fine.png` }); }

// ---------- Cambiare stile, accordo o finestra non fa ripartire la fenice ----------
await app.locator('input[name="stile"][value="carta"]').check();
await disegnato();
controlla(await fenice() === 'finita', 'cambiando stile il collage si ridisegna senza la fenice');
await app.click('#cmd-accordo');
await disegnato();
controlla(await fenice() === 'finita', 'cambiando l\'accordo dei colori non parte la fenice');
await app.setViewportSize({ width: 1000, height: 800 });
await disegnato();
controlla(await fenice() === 'finita', 'cambiando la misura della finestra non parte la fenice');
await app.setViewportSize({ width: 1280, height: 900 });
await disegnato();

// ---------- Saltare il volo ----------
await app.click('#cmd-altra-fiamma');
await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice === 'in volo', null, { timeout: 300000 });
controlla(true, 'con «Un\'altra fiamma» la fenice riparte');
await app.click('#foglio-fuoco');
controlla(await fenice() === 'finita' && !(await telaVisibile()), 'un clic sul foglio salta il volo');
await app.click('#cmd-altra-fiamma');
await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice === 'in volo', null, { timeout: 300000 });
await app.keyboard.press('Escape');
controlla(await fenice() === 'finita' && !(await telaVisibile()), 'il tasto Esc salta il volo');
await app.waitForTimeout(150);
controlla(/Ecco il collage/.test(await annuncio()), 'saltando con Esc il lettore di schermo sente «Ecco il collage»', await annuncio());
controlla(await app.isVisible('#fiamma'), 'Esc non chiude il collage: si salta solo il volo');

// ---------- Mentre le foto si fondono, la fenice vola ----------
{
  await app.locator('input[name="stile"][value="morbido"]').check();
  await disegnato();
  const aiutanti = [];
  app.on('worker', (w) => aiutanti.push(w.url()));
  await app.evaluate(() => {
    window.__volo = { fotogrammi: 0, mentre: 0, visto: false };
    const giro = () => {
      const f = document.getElementById('foglio');
      if (f.dataset.fenice === 'in volo') { __volo.visto = true; __volo.fotogrammi++; if (f.dataset.lavora) __volo.mentre++; }
      if (!__volo.visto || f.dataset.fenice === 'in volo') requestAnimationFrame(giro);
    };
    requestAnimationFrame(giro);
  });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto || '');
  await app.click('#cmd-altra-fiamma');
  await disegnato();
  await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice === 'finita', null, { timeout: 300000 });
  const volo = await app.evaluate(() => window.__volo);
  controlla(aiutanti.some((u) => u.startsWith('blob:')), 'le foto si fondono a parte, senza fermare la pagina');
  controlla(volo.mentre >= 5, 'mentre le foto si fondono, la fenice vola', `${volo.mentre} fotogrammi durante la fusione`);
  controlla(volo.fotogrammi >= 40, 'il volo si vede tutto, senza salti', `${volo.fotogrammi} fotogrammi`);
}

// ---------- L'interruttore «Effetti» ----------
await app.click('#cmd-effetti');
await app.waitForTimeout(150);
controlla(await app.getAttribute('#cmd-effetti', 'aria-pressed') === 'false', 'l\'interruttore spegne gli effetti');
controlla(/Effetti spenti/.test(await annuncio()), 'il lettore di schermo sente che gli effetti sono spenti');
await altraFiamma();
controlla(await fenice() === 'saltata' && !(await telaVisibile()), 'con gli effetti spenti il collage compare subito');

// ---------- Meno movimento ----------
await app.click('#cmd-effetti');
controlla(await app.getAttribute('#cmd-effetti', 'aria-pressed') === 'true', 'l\'interruttore riaccende gli effetti');
await app.emulateMedia({ reducedMotion: 'reduce' });
await altraFiamma();
controlla(await fenice() === 'saltata' && !(await telaVisibile()), 'chi chiede meno movimento non vede la fenice');
await app.emulateMedia({ reducedMotion: 'no-preference' });

// l'app si ricorda la scelta dopo una nuova apertura
await app.click('#cmd-effetti');
await app.reload();
controlla(await app.getAttribute('#cmd-effetti', 'aria-pressed') === 'false', 'riaprendo l\'app gli effetti restano spenti');
await app.$eval('#cmd-effetti', (b) => b.click()); // dopo la riapertura il foglio non c'è: il tasto si preme da qui
await app.reload();
controlla(await app.getAttribute('#cmd-effetti', 'aria-pressed') === 'true', 'e riaccesi restano accesi');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
