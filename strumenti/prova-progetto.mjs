// Prova della tappa 11: il progetto «Phoenix».
//   node strumenti/prova-progetto.mjs [cartella-immagini]
// Si salva un collage nella cartella delle foto, si chiude l'app, si riapre la cartella:
// l'app propone il progetto e ritrova lo stesso collage, con le stesse scelte.
// Il nome non sovrascrive mai un altro progetto; una foto che manca non blocca niente;
// dove il browser non può scrivere, il progetto si scarica. Le foto non si toccano mai.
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
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1, acceptDownloads: true });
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
  localStorage.setItem('phoenix-effetti', 'no'); // la fenice si prova a parte
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);

// ---- Che cosa c'è nella cartella: nome, misura e contenuto di ogni file
const cartella = () => app.evaluate(async () => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  const r = {};
  for await (const v of c.values()) {
    const f = await v.getFile(), b = new Uint8Array(await f.arrayBuffer());
    let h = 0; for (let i = 0; i < b.length; i++) h = (h * 31 + b[i]) >>> 0;
    r[v.name] = `${f.size}:${h}`;
  }
  return r;
});
const leggiProgetto = (nome) => app.evaluate(async (n) => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  return JSON.parse(await (await (await c.getFileHandle(n)).getFile()).text());
}, nome);
const annuncio = () => app.locator('#annuncio').textContent();
const stato = () => app.textContent('#fiamma-stato');
const collage = () => app.$$eval('.tessera', (l) => l.map((x) => `${x.getAttribute('aria-label')}@${x.style.left},${x.style.top},${x.style.width},${x.style.height}`).sort().join(';'));
const chiedeDiRestare = () => app.evaluate(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await app.waitForTimeout(150);
};
const salvato = async () => {
  await app.evaluate(() => { delete document.getElementById('foglio').dataset.salvato; });
  await app.click('#cmd-salva');
  await app.waitForFunction(() => document.getElementById('foglio').dataset.salvato, null, { timeout: 30000 });
};
const apriCartella = async (tasto = '#cmd-apri') => {
  await app.click(tasto);
  await app.waitForSelector('#volta:not([hidden])');
};
const ricarica = async () => { await app.reload(); await app.evaluate(() => document.fonts.ready); ultimo = ''; };
const fotoPrima = Object.fromEntries(Object.entries(await cartella()));

// ---------- 1. Un collage con qualche scelta, poi il salvataggio ----------
await apriCartella();
controlla(await app.isHidden('#scheda-progetti'), 'una cartella senza progetto non propone niente');
await app.click('.costellazione[data-id="0"] .cambia-nome');
await app.locator('.campo-nome').fill('Il mare');
await app.keyboard.press('Enter');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.waitForFunction(() => /tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 300000 });
// una brace spenta a mano
const daSpegnere = app.locator('.brace[aria-pressed="true"]:not(.protagonista)').first();
const nomeSpento = await daSpegnere.getAttribute('aria-label');
await daSpegnere.click();
await app.mouse.move(5, 5);
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
await app.check('input[name="stile"][value="istantanee"]');
await disegnato();
await app.click('#cmd-accordo');
await disegnato();
await app.click('#cmd-opzioni');
await disegnato();
await app.selectOption('#op-formato', 'A4');
await disegnato();
await app.check('input[name="op-verso"][value="verticale"]');
await disegnato();
await app.selectOption('#op-atmosfera', 'caldi');
await disegnato();
const salvatoPrima = await collage();
const accesePrima = await app.$$eval('.tessera', (l) => l.length);
controlla(await chiedeDiRestare(), 'prima di salvare, chiudendo l\'app il browser chiede se uscire davvero');

await salvato();
const dopo1 = await cartella();
controlla('Phoenix.phoenix' in dopo1, 'il progetto si salva nella cartella delle foto, come «Phoenix.phoenix»');
controlla(/Ho salvato il progetto in «Phoenix\.phoenix», nella cartella «Prova»/.test(await stato()), 'la frase sotto il foglio dice dove', await stato());
controlla(/Ho salvato il progetto/.test(await annuncio()), 'anche il lettore di schermo lo sente');
controlla(Object.keys(fotoPrima).every((n) => dopo1[n] === fotoPrima[n]) && Object.keys(dopo1).length === Object.keys(fotoPrima).length + 1, 'le foto non sono state toccate: c\'è solo un file in più');
controlla(!(await chiedeDiRestare()), 'dopo il salvataggio si esce senza domande');

const dati = await leggiProgetto('Phoenix.phoenix');
controlla(dati.app === 'Phoenix NeoCollage' && dati.formato === 1 && dati.foto.length === 15, 'il file dice chi l\'ha scritto, e ricorda le 15 foto scelte');
controlla(dati.foto.every((f) => f.nome && f.misura > 0) && !JSON.stringify(dati).includes('data:image'), 'le foto si ricordano per nome e misura: non sono copiate dentro');
controlla(dati.sguardi.filter(Boolean).length === 15, 'ricorda ciò che l\'occhio ha visto');
controlla(dati.collage?.tessere?.length === accesePrima && Number.isFinite(dati.collage.seme), 'ricorda il collage e il suo seme');
controlla(dati.stile === 'istantanee' && dati.accordo === true && dati.opzioni.formato === 'A4' && dati.opzioni.verticale && dati.opzioni.atmosfera === 'caldi', 'ricorda lo stile, l\'accordo e le opzioni');
controlla(dati.nomi.some((c) => c.nome === 'Il mare'), 'ricorda il nome cambiato della costellazione');
const testo = JSON.stringify(dati).toLowerCase();
controlla(!/gps|latitud|longitud|exif|fotocamera|camera|luogo/.test(testo), 'il file non contiene il luogo né i dati della fotocamera');

// Un altro salvataggio aggiorna lo stesso file
await app.check('input[name="stile"][value="carta"]');
await disegnato();
controlla(await chiedeDiRestare(), 'cambiato lo stile, ci sono di nuovo modifiche non salvate');
await app.check('input[name="stile"][value="istantanee"]');
await disegnato();
controlla(!(await chiedeDiRestare()), 'tornati come prima, le modifiche non ci sono più');
await app.keyboard.press('Control+s');
await app.waitForFunction(() => /aggiornato/.test(document.getElementById('fiamma-stato').textContent), null, { timeout: 30000 });
controlla(/Ho aggiornato il progetto «Phoenix\.phoenix»/.test(await stato()), 'Ctrl+S salva di nuovo, nello stesso file');
controlla(Object.keys(await cartella()).filter((n) => n.endsWith('.phoenix')).length === 1, 'c\'è ancora un progetto solo');

// ---------- 2. Un secondo progetto non sovrascrive il primo ----------
const primo = (await cartella())['Phoenix.phoenix'];
await ricarica();
await apriCartella();
await app.waitForSelector('#scheda-progetti[open]', { timeout: 30000 });
controlla(/c'è un progetto/.test(await app.textContent('#titolo-progetti')), 'aprendo la cartella, l\'app dice che c\'è un progetto');
controlla(await app.evaluate(() => document.activeElement?.textContent) === 'Riapri «Phoenix»', 'il fuoco va sul tasto per riaprirlo');
if (immagini) await app.screenshot({ path: `${immagini}/t11-scheda.png` });
await app.click('#cmd-da-capo');
controlla(await app.isHidden('#scheda-progetti') && await app.evaluate(() => document.activeElement.id) === 'titolo-volta', '«No, comincio da capo» chiude la scheda e lascia il cielo');
for (const i of [1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
await salvato();
const dopo2 = await cartella();
controlla('Phoenix 2.phoenix' in dopo2 && dopo2['Phoenix.phoenix'] === primo, 'il secondo progetto si chiama «Phoenix 2.phoenix», e il primo resta com\'era');

// ---------- 3. Riaprire ----------
await ricarica();
await apriCartella();
await app.waitForSelector('#scheda-progetti[open]', { timeout: 30000 });
const proposti = await app.$$eval('#elenco-progetti button', (l) => l.map((b) => b.textContent));
controlla(/ci sono 2 progetti/.test(await app.textContent('#titolo-progetti')) && proposti.join('|') === 'Riapri «Phoenix 2»|Riapri «Phoenix»', 'con due progetti li propone tutti e due, il più recente per primo', proposti.join(', '));
await app.keyboard.press('Escape');
controlla(await app.isHidden('#scheda-progetti'), 'Esc chiude la scheda');
await apriCartella('#cmd-altra-cartella');
await app.waitForSelector('#scheda-progetti[open]', { timeout: 30000 });
await app.click('#elenco-progetti li:nth-child(2) button');
await app.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato();
controlla(await app.getAttribute('#foglio', 'data-riaperto') === 'uguale' && await collage() === salvatoPrima, 'riaperto il progetto, il collage è proprio lo stesso');
controlla(/Ho riaperto il progetto «Phoenix»/.test(await stato()) && /Ho riaperto il progetto/.test(await annuncio()), 'la frase e il lettore di schermo dicono che il progetto è riaperto', `${await stato()} / ${await annuncio()}`);
controlla(await app.getAttribute('#foglio', 'data-fenice') === 'riaperto', 'riaprendo non vola la fenice: il collage torna com\'era');
controlla(await app.isChecked('input[name="stile"][value="istantanee"]') && await app.getAttribute('#cmd-accordo', 'aria-pressed') === 'true', 'tornano lo stile e l\'accordo dei colori');
controlla(await app.inputValue('#op-formato') === 'A4' && await app.isChecked('input[name="op-verso"][value="verticale"]') && await app.inputValue('#op-atmosfera') === 'caldi', 'tornano le opzioni');
controlla(!(await chiedeDiRestare()), 'appena riaperto non ci sono modifiche da salvare');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t11-riaperto.png` }); }
await app.click('#cmd-torna-cenere');
const spenta = await app.locator(`.brace[aria-label="${nomeSpento}"]`).getAttribute('aria-pressed');
controlla(spenta === 'false', 'la brace spenta a mano è ancora spenta', nomeSpento);
await app.click('#cmd-torna-cielo');
controlla(await app.textContent('.costellazione[data-id="0"] .nome-testo') === 'Il mare', 'torna il nome cambiato della costellazione');
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await disegnato();
await salvato();
controlla(/Ho aggiornato il progetto «Phoenix\.phoenix»/.test(await stato()), 'un progetto riaperto si salva nel suo file');

// ---------- 4. Una foto che non c'è più ----------
const manca = dati.foto.map((f) => f.nome).find((n) => !/insieme|alba|mossa|bis/.test(n) && dati.accese.includes(dati.foto.findIndex((f) => f.nome === n)));
await app.evaluate(async (n) => { const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova'); await c.removeEntry(n); }, manca);
await ricarica();
await apriCartella();
await app.waitForSelector('#scheda-progetti[open]', { timeout: 30000 });
await app.click('#elenco-progetti li:nth-child(1) button');
await app.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato();
const senza = manca.replace(/\.[^.]+$/, '');
controlla(new RegExp(`Manca una foto, «${senza}»: ho ricomposto il collage senza di lei`).test(await stato()), 'se manca una foto, l\'app dice quale e ricompone senza di lei', await stato());
controlla(await app.getAttribute('#foglio', 'data-riaperto') === 'ricomposto' && !(await collage()).includes(`${senza}@`), 'il collage nuovo non la contiene');
controlla(await chiedeDiRestare(), 'il collage ricomposto è una modifica da salvare');

// ---------- 5. Quando il browser non dà il permesso di scrivere: si scarica ----------
await app.evaluate(() => {
  FileSystemDirectoryHandle.prototype.queryPermission = async () => 'prompt';
  FileSystemDirectoryHandle.prototype.requestPermission = async () => 'denied';
});
const [scarico] = await Promise.all([app.waitForEvent('download'), app.click('#cmd-salva')]);
const percorso = await scarico.path();
const { readFileSync } = await import('node:fs');
const scaricato = JSON.parse(readFileSync(percorso, 'utf8'));
controlla(scarico.suggestedFilename() === 'Phoenix.phoenix' && scaricato.app === 'Phoenix NeoCollage', 'senza permesso il progetto si scarica, con lo stesso nome');
await app.waitForTimeout(100);
controlla(/ho scaricato il progetto/.test(await stato()), 'e la frase spiega dove trovarlo', await stato());

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
