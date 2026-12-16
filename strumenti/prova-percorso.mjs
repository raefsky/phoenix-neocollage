// Prova della tappa 13: tutto il percorso, con la sola tastiera e senza internet.
//   node strumenti/prova-percorso.mjs [cartella-immagini]
// Dalla prima schermata fino all'esportazione, al salvataggio e alla riapertura del progetto,
// premendo solo i tasti. Si controlla che il fuoco si veda sempre, che non ci siano problemi
// di accessibilità su nessuna schermata (con axe-core, se c'è) e che, chiedendo meno movimento,
// la fenice non voli. La rete si spegne dopo la prima visita: l'app deve bastare a se stessa.
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva } from './foto-prova.mjs';

const richiedi = createRequire(import.meta.url);
const { chromium } = richiedi('playwright');
const immagini = process.argv[2];

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// axe-core controlla l'accessibilità; se non è installato, quei controlli si saltano e lo si dice
let percorsoAxe = process.env.AXE_CORE || '';
if (!percorsoAxe) { try { percorsoAxe = richiedi.resolve('axe-core/axe.min.js'); } catch { percorsoAxe = ''; } }
if (percorsoAxe && !existsSync(percorsoAxe)) percorsoAxe = '';

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1, reducedMotion: 'reduce' });
const richiesteFuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  richiesteFuori.push(route.request().url());
  return route.abort();
});
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
app.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errori.push(m.text()); });
await app.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});

// ---- La prima visita, con la rete; poi la rete si spegne
await app.goto(url);
await app.evaluate(() => navigator.serviceWorker.ready);
await app.reload();
await app.waitForFunction(() => navigator.serviceWorker.controller);
await contesto.setOffline(true);
await app.reload();
await app.evaluate(() => document.fonts.ready);
controlla(await app.isVisible('#cmd-apri'), 'senza internet, l\'app si apre lo stesso');
await scriviFotoProva(app, 'Prova');

// ---- Gli attrezzi: arrivare a un elemento con Tab, controllare che il fuoco si veda, axe
const senzaFuocoVisibile = new Set();
const fuocoVisibile = () => app.evaluate(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return ''; // in fondo alla pagina il fuoco passa un attimo al browser
  const segno = (x) => { const s = getComputedStyle(x); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none'; };
  const chi = el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}.${el.className}`;
  // le scelte dello stile disegnano il fuoco sulla scritta accanto
  const visibile = segno(el) || (el.matches('.stili input') && segno(el.nextElementSibling));
  return visibile ? '' : chi;
});
async function tabFino(prova, massimo = 120) {
  for (let k = 0; k < massimo; k++) {
    await app.keyboard.press('Tab');
    const manca = await fuocoVisibile();
    if (manca) senzaFuocoVisibile.add(manca);
    if (await app.evaluate((p) => document.activeElement?.matches(p), prova)) return true;
  }
  return false;
}
const vai = async (prova, descrizione) => {
  const trovato = await tabFino(prova);
  if (!trovato) controlla(false, `con Tab si arriva a ${descrizione}`);
  return trovato;
};
const problemi = {};
async function axe(dove) {
  if (!percorsoAxe) return;
  if (!await app.evaluate(() => !!window.axe)) await app.addScriptTag({ path: percorsoAxe });
  const r = await app.evaluate(() => axe.run());
  problemi[dove] = r.violations.map((v) => `${v.id}: ${v.nodes.length}`);
}
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await app.waitForTimeout(300);
};

// ---------- La prima schermata ----------
await axe('la prima schermata');
await vai('#cmd-apri', '«Apri una cartella»');
await app.keyboard.press('Enter');
await app.waitForSelector('#volta:not([hidden])');
controlla(true, 'con Invio si apre la cartella');
await app.waitForTimeout(600);
await axe('il cielo');
if (immagini) await app.screenshot({ path: `${immagini}/t13-cielo.png` });

// ---------- Il cielo: tutte le costellazioni, poi una stella in meno ----------
const quante = await app.$$eval('.costellazione', (l) => l.length);
for (let i = 0; i < quante; i++) {
  await vai('.nome-costellazione[aria-pressed="false"]', 'una costellazione da scegliere');
  await app.keyboard.press('Enter');
}
controlla(await app.$$eval('.nome-costellazione', (l) => l.every((x) => x.getAttribute('aria-pressed') === 'true')), 'con Tab e Invio si scelgono tutte le costellazioni');
await app.keyboard.press('Shift+Tab');
await vai('.stella', 'una stella');
const primaStella = await app.evaluate(() => document.activeElement.dataset.foto);
await app.keyboard.press('ArrowRight');
const secondaStella = await app.evaluate(() => document.activeElement.dataset.foto);
await app.keyboard.press('Enter');
controlla(primaStella !== secondaStella && await app.evaluate(() => document.activeElement.getAttribute('aria-pressed')) === 'false', 'le frecce passano da una stella all\'altra, e Invio la toglie');
await vai('#cmd-cadere', '«Fai cadere le braci»');
await app.keyboard.press('Enter');
await app.waitForSelector('#cenere:not([hidden])');
await app.waitForTimeout(800);

// ---------- La cenere: una protagonista con P, una brace spenta ----------
await axe('la cenere');
await vai('.brace', 'una brace');
await app.keyboard.press('ArrowRight');
const protagonista = await app.evaluate(() => document.activeElement.getAttribute('aria-label'));
await app.keyboard.press('p');
await app.keyboard.press('ArrowRight');
await app.keyboard.press('Enter');
controlla(await app.evaluate(() => document.activeElement.getAttribute('aria-pressed')) === 'false', 'con le frecce si va tra le braci, e Invio ne spegne una');
if (immagini) await app.screenshot({ path: `${immagini}/t13-cenere.png` });
await vai('#cmd-fiamma', '«Accendi la fiamma»');
await app.keyboard.press('Enter');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();

// ---------- La fiamma ----------
controlla(await app.getAttribute('#foglio', 'data-fenice') === 'saltata', 'chiedendo meno movimento, la fenice non vola');
controlla((await app.textContent('#fiamma-stato')).includes(`la protagonista è «${protagonista.replace(/\.[^.]+$/, '')}»`), 'la brace scelta con P è la protagonista', await app.textContent('#fiamma-stato'));
await axe('la fiamma');
await vai('.tessera', 'le foto del collage');
await app.keyboard.press('ArrowRight');
controlla(await app.isVisible('#nuvola') && (await app.textContent('#nuvola')).length > 10, 'sulle foto del collage, la nuvoletta dice il perché');
await vai('.stili input:checked', 'lo stile');
await app.keyboard.press('ArrowRight');
await disegnato();
controlla(await app.isChecked('input[name="stile"][value="carta"]'), 'con le frecce si cambia stile');
await vai('#cmd-opzioni', '«Opzioni»');
await app.keyboard.press('Enter');
await app.waitForSelector('#opzioni:not([hidden])');
await axe('le opzioni');
await vai('#op-formato', 'il formato');
await app.keyboard.press('ArrowDown');
await disegnato();
const formato = await app.$eval('#op-formato', (s) => s.value);
controlla(formato !== '3:2', 'con le frecce si cambia formato', formato);
await vai('#cmd-chiudi-opzioni', '«Chiudi le opzioni»');
await app.keyboard.press('Enter');
controlla(await app.isHidden('#opzioni') && await app.evaluate(() => document.activeElement.id) === 'cmd-opzioni', 'il pannello si chiude e il fuoco torna su «Opzioni»');

// L'esportazione
await vai('#cmd-esporta', '«Esporta»');
await app.keyboard.press('Enter');
await app.waitForSelector('#pannello-esporta:not([hidden])');
await axe('il riquadro dell\'esportazione');
await app.keyboard.press('Tab');
await app.keyboard.press('Space');
controlla(await app.isChecked('input[name="esporta-formato"][value="png"]'), 'con Spazio si aggiunge il PNG');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t13-esporta.png` }); }
await vai('#cmd-esporta-si', 'il tasto per esportare');
await app.keyboard.press('Enter');
await app.waitForFunction(() => document.getElementById('foglio').dataset.esportato, null, { timeout: 600000 });
const esito = JSON.parse(await app.getAttribute('#foglio', 'data-esportato'));
controlla(esito.scritti && esito.nomi.length === 2, 'senza internet, JPEG e PNG vanno nella cartella delle foto', esito.nomi.join(', '));
controlla(await app.evaluate(() => document.activeElement.id) === 'cmd-esporta', 'finita l\'esportazione, il fuoco torna su «Esporta»');

// Salvare con Ctrl+S
await app.keyboard.press('Control+s');
await app.waitForFunction(() => document.getElementById('foglio').dataset.salvato, null, { timeout: 30000 });
controlla(/Ho salvato il progetto/.test(await app.textContent('#fiamma-stato')), 'Ctrl+S salva il progetto');
const collage = await app.$$eval('.tessera', (l) => l.map((x) => `${x.getAttribute('aria-label')}@${x.style.left},${x.style.top}`).sort().join(';'));

// La scheda «Informazioni»
await vai('#cmd-info', '«Informazioni»');
await app.keyboard.press('Enter');
await app.waitForSelector('#scheda-info[open]');
controlla(await app.evaluate(() => document.activeElement.id === 'titolo-info' && document.getElementById('scheda-info').scrollTop === 0), 'la scheda si apre dall\'inizio, con il fuoco sul titolo');
const info = await app.textContent('#scheda-info');
controlla([`Versione ${readFileSync(new URL('../src/versione.txt', import.meta.url), 'utf8').trim()}`, 'Come si usa', 'I tasti', 'YuNet', 'EfficientNet-Lite0', 'EfficientDet-Lite0', 'Apache 2.0', 'PolyForm Noncommercial'].every((t) => info.includes(t)), 'la scheda dice come si usa, i tasti, i modelli e le licenze');
await axe('la scheda delle informazioni');
if (immagini) await app.screenshot({ path: `${immagini}/t13-informazioni.png` });
await app.keyboard.press('Escape');
controlla(await app.isHidden('#scheda-info') && await app.evaluate(() => document.activeElement.id) === 'cmd-info', 'Esc chiude la scheda e il fuoco torna al tasto');

// ---------- Riaprire, sempre senza internet ----------
await app.reload();
await app.evaluate(() => document.fonts.ready);
ultimo = '';
await vai('#cmd-apri', '«Apri una cartella»');
await app.keyboard.press('Enter');
await app.waitForSelector('#scheda-progetti[open]', { timeout: 60000 });
await axe('la scheda dei progetti');
controlla(await app.evaluate(() => document.activeElement.closest('#elenco-progetti') !== null), 'la scheda dei progetti prende il fuoco');
await app.keyboard.press('Enter');
await app.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato();
const riaperto = await app.$$eval('.tessera', (l) => l.map((x) => `${x.getAttribute('aria-label')}@${x.style.left},${x.style.top}`).sort().join(';'));
controlla(riaperto === collage, 'con Invio il progetto si riapre, uguale');

// ---------- Una finestra piccola, come con l'ingrandimento al 200% ----------
await app.setViewportSize({ width: 640, height: 450 });
await disegnato();
const alto = await app.$eval('#foglio', (f) => f.getBoundingClientRect().height);
controlla(alto >= 200, 'in una finestra piccola il collage resta grande', `${Math.round(alto)} punti di altezza`);
await app.click('#cmd-opzioni');
await app.locator('#cmd-chiudi-opzioni').scrollIntoViewIfNeeded();
const pannello = await app.$eval('#opzioni', (o) => o.getBoundingClientRect().height);
controlla(pannello > 450 && await app.locator('#cmd-chiudi-opzioni').isVisible(), 'e il pannello delle opzioni si legge tutto, scorrendo', `${Math.round(pannello)} punti`);
const sborda = await app.evaluate(() => document.documentElement.scrollWidth - innerWidth);
controlla(sborda <= 0, 'niente esce di lato', `${sborda}`);
if (immagini) await app.screenshot({ path: `${immagini}/t13-piccola.png` });
await app.click('#cmd-chiudi-opzioni');

// ---------- Il bilancio ----------
controlla(senzaFuocoVisibile.size === 0, 'il fuoco si vede sempre', [...senzaFuocoVisibile].join(', '));
if (percorsoAxe) {
  const male = Object.entries(problemi).filter(([, v]) => v.length);
  controlla(male.length === 0, `nessun problema di accessibilità in ${Object.keys(problemi).length} schermate`, male.map(([k, v]) => `${k}: ${v.join(', ')}`).join(' | '));
} else console.log('--   axe-core non c\'è: i controlli di accessibilità si saltano (si indica con AXE_CORE=percorso/axe.min.js)');
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
