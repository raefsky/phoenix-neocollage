// Prova della versione 1.0.1: foto grandi come quelle vere, un computer lento, cartelle difficili.
//   node strumenti/prova-grandi.mjs [cartella-immagini]
// Le foto sono disegnate dal codice, ma grandi come quelle di un telefono (4000 × 3000).
// Il processore si rallenta quattro volte, come un portatile modesto. Si misura quanto ci vuole,
// e si controlla che la frase dica sempre che cosa sta facendo l'app: «pronto» solo alla fine.
// Poi le cartelle che non funzionano: vuote, con foto HEIC, con le foto in una cartella interna,
// e la seconda strada, «Scegli le foto».
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const immagini = process.argv[2];
const LENTEZZA = 4;

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const richiesteFuori = [];
const errori = [];
async function nuovaPagina(opzioni = {}) {
  const contesto = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1, ...opzioni });
  await contesto.route('**/*', (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
    richiesteFuori.push(route.request().url());
    return route.abort();
  });
  const p = await contesto.newPage();
  p.on('pageerror', (e) => errori.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await p.addInitScript(() => {
    window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(localStorage.getItem('cartella') || 'Grandi', { create: true });
  });
  await p.goto(url);
  await p.evaluate(() => document.fonts.ready);
  return p;
}

// Quindici foto grandi: sfumature e cerchi, una su tre in verticale, con la data di scatto dentro
const scriviFotoGrandi = (p, cartella, quante = 15) => p.evaluate(async ([nomeCartella, n]) => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(nomeCartella, { create: true });
  for (let i = 0; i < n; i++) {
    const v = i % 3 === 0, W = v ? 3000 : 4000, H = v ? 4000 : 3000;
    const t = new OffscreenCanvas(W, H), g = t.getContext('2d');
    const s = g.createLinearGradient(0, 0, W, H);
    s.addColorStop(0, `hsl(${i * 24},60%,62%)`); s.addColorStop(1, `hsl(${i * 24 + 90},50%,30%)`);
    g.fillStyle = s; g.fillRect(0, 0, W, H);
    for (let k = 0; k < 300; k++) { g.fillStyle = `hsla(${(k * 37 + i * 11) % 360},70%,50%,.5)`; g.beginPath(); g.arc((k * 997) % W, (k * 613) % H, 20 + (k % 90), 0, 7); g.fill(); }
    const jpeg = new Uint8Array(await (await t.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer());
    // un piccolo EXIF con la data, come fa una fotocamera: un giorno per gruppo di cinque
    const data = `2026:0${6 + Math.floor(i / 5)}:1${i % 5} 10:0${i % 10}:00\0`;
    const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x87, 0x69, 0, 4, 0, 0, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0,
      0, 1, 0x90, 0x03, 0, 2, 0, 0, 0, 20, 0, 0, 0, 44, 0, 0, 0, 0, ...[...data].map((c) => c.charCodeAt(0))];
    const corpo = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const app1 = [0xff, 0xe1, (corpo.length + 2) >> 8, (corpo.length + 2) & 255, ...corpo];
    const tutto = new Uint8Array(jpeg.length + app1.length);
    tutto.set(jpeg.subarray(0, 2)); tutto.set(app1, 2); tutto.set(jpeg.subarray(2), 2 + app1.length);
    const w = await (await d.getFileHandle(`IMG_${2000 + i}.jpg`, { create: true })).createWritable();
    await w.write(tutto); await w.close();
  }
}, [cartella, quante]);

// ---------- 1. Foto grandi su un computer lento ----------
const app = await nuovaPagina();
const cdp = await app.context().newCDPSession(app);
await scriviFotoGrandi(app, 'Grandi');
await cdp.send('Emulation.setCPUThrottlingRate', { rate: LENTEZZA });
let t = Date.now();
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])', { timeout: 300000 });
const secondiCielo = (Date.now() - t) / 1000;
controlla(secondiCielo < 60, 'il cielo si apre in meno di un minuto', `${secondiCielo.toFixed(1)} s`);
controlla(/^15 foto della cartella «Grandi», in 3 costellazioni\./.test(await app.textContent('#testata-conto')), 'le 15 foto grandi diventano stelle, in tre giornate', await app.textContent('#testata-conto'));
for (let i = 0; i < 3; i++) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
// Ogni frase che compare sotto al foglio viene annotata, con il segno se il collage era già pronto
await app.evaluate(() => {
  const stato = document.getElementById('fiamma-stato');
  window.frasiFiamma = [];
  new MutationObserver(() => window.frasiFiamma.push({ testo: stato.textContent, pronto: !!document.getElementById('foglio').dataset.pronto }))
    .observe(stato, { childList: true, characterData: true, subtree: true });
});
t = Date.now();
await app.click('#cmd-fiamma');
// L'occhio guarda le braci: intanto l'app lo dice, e la fiamma si accende da sola quando ha finito
const attesa = await app.textContent('#misura-avviso');
controlla(/^Aspetto che l'occhio finisca/.test(attesa) || await app.isVisible('#fiamma'), 'mentre l\'occhio guarda, l\'app lo dice', attesa);
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 600000 });
const secondiOcchio = (Date.now() - t) / 1000;
// Mentre fonde le foto vere, la frase non dice «pronto»
await app.waitForSelector('#foglio[data-pronto]', { timeout: 600000 }).catch(() => {});
const pronto = await app.evaluate(() => !!document.getElementById('foglio').dataset.pronto);
const frasi = await app.evaluate(() => window.frasiFiamma);
const secondiFiamma = (Date.now() - t) / 1000 - secondiOcchio;
console.log(`     tempi, con il processore ${LENTEZZA} volte più lento: occhio ${secondiOcchio.toFixed(1)} s, collage ${secondiFiamma.toFixed(1)} s`);
controlla(pronto, 'il collage arriva', `${(secondiOcchio + secondiFiamma).toFixed(1)} s in tutto`);
const primaDelPronto = frasi.filter((f) => !f.pronto);
controlla(primaDelPronto.length > 0 && primaDelPronto.every((f) => !/pronto/.test(f.testo)), 'finché le foto non sono fuse, la frase non dice «pronto»', primaDelPronto.map((f) => f.testo.slice(0, 40)).join(' | '));
controlla(primaDelPronto.some((f) => /^Sto fondendo le foto/.test(f.testo)), 'e dice che l\'app sta fondendo le foto');
await app.waitForTimeout(300);
controlla(/^Il collage è pronto: \d+ foto/.test(await app.textContent('#fiamma-stato')), 'alla fine dice che il collage è pronto', await app.textContent('#fiamma-stato'));
controlla(await app.getAttribute('#foglio', 'data-cuciture') !== null, 'e le foto sono fuse con le sfumature');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/v101-grandi.png` }); }
// Un altro stile: di nuovo la frase del lavoro, poi quella di prima
await app.evaluate(() => { window.frasiStile = []; new MutationObserver(() => window.frasiStile.push(document.getElementById('fiamma-stato').textContent)).observe(document.getElementById('fiamma-stato'), { childList: true, characterData: true, subtree: true }); });
const prima = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
await app.check('input[name="stile"][value="istantanee"]');
await app.waitForFunction((u) => document.getElementById('foglio').dataset.pronto !== u, prima, { timeout: 300000 });
await app.waitForTimeout(300);
const frasiStile = await app.evaluate(() => window.frasiStile);
// (se il disegno è più rapido di mezzo secondo, la frase del lavoro non serve e non compare)
controlla(frasiStile.every((f) => /^Sto appoggiando le foto|^Il collage è pronto/.test(f)) && /^Il collage è pronto/.test(await app.textContent('#fiamma-stato')), 'cambiando stile, la frase dice al più che l\'app lavora, poi torna quella di prima', frasiStile.map((f) => f.slice(0, 30)).join(' | '));
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

// ---------- 2. Chi chiede meno movimento ----------
const ferma = await nuovaPagina({ reducedMotion: 'reduce' });
await scriviFotoGrandi(ferma, 'Grandi', 5);
await ferma.click('#cmd-apri');
await ferma.waitForSelector('#volta:not([hidden])', { timeout: 300000 });
await ferma.click('.costellazione[data-id="0"] .nome-costellazione');
await ferma.click('#cmd-cadere');
await ferma.click('#cmd-fiamma');
await ferma.waitForFunction(() => document.getElementById('foglio').dataset.pronto, null, { timeout: 600000 });
await ferma.waitForTimeout(300);
const nota = await ferma.textContent('#fiamma-stato');
controlla(/La fenice non vola perché il computer chiede meno movimento\. Si cambia nelle impostazioni di accessibilità/.test(nota), 'chi chiede meno movimento sa perché la fenice non vola, e dove si cambia', nota);
await ferma.click('#cmd-altra-fiamma');
await ferma.waitForFunction((u) => document.getElementById('foglio').dataset.pronto !== u, await ferma.evaluate(() => document.getElementById('foglio').dataset.pronto), { timeout: 300000 });
await ferma.waitForTimeout(300);
controlla(!/La fenice non vola/.test(await ferma.textContent('#fiamma-stato')), 'lo si dice una volta sola');
await ferma.context().close();

// ---------- 3. Cartelle difficili ----------
const soglia = await nuovaPagina();
const prova = async (cartella, file, sottocartelle = []) => {
  await soglia.evaluate(async ([c, f, sotto]) => {
    localStorage.setItem('cartella', c);
    const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(c, { create: true });
    for (const n of f) { const w = await (await d.getFileHandle(n, { create: true })).createWritable(); await w.write('x'); await w.close(); }
    for (const n of sotto) await d.getDirectoryHandle(n, { create: true });
  }, [cartella, file, sottocartelle]);
  await soglia.evaluate(() => { document.getElementById('soglia-nota').textContent = ''; });
  await soglia.click('#cmd-apri');
  await soglia.waitForFunction(() => /non ho trovato|vuota/.test(document.getElementById('soglia-nota').textContent));
  return soglia.textContent('#soglia-nota');
};
let frase = await prova('Vuota', []);
controlla(/^Per il browser la cartella «Vuota» è vuota\. Prova con «Scegli le foto»/.test(frase), 'una cartella vuota per il browser: l\'app lo dice e propone l\'altra strada', frase);
controlla(await soglia.isVisible('#cmd-scegli-foto'), 'e compare «Scegli le foto»');
frase = await prova('Telefono', ['IMG_1.HEIC', 'IMG_2.HEIC', 'note.txt']);
controlla(/^Nella cartella «Telefono» non ho trovato foto: ci sono 3 file che non so leggere \((\.heic, \.txt|\.txt, \.heic)\): le foto HEIC del telefono vanno prima salvate in JPEG\.$/.test(frase), 'con le foto HEIC, l\'app dice quali file ha visto e che cosa fare', frase);
frase = await prova('Viaggi', [], ['Roma', 'Parigi']);
controlla(/^Nella cartella «Viaggi» non ho trovato foto: ci sono 2 cartelle interne: se le foto stanno lì, apri una di quelle\.$/.test(frase), 'con le foto nelle cartelle interne, l\'app lo dice', frase);

// La seconda strada: «Scegli le foto», con la finestra normale per i file (anche .jfif)
const cartellaFile = mkdtempSync(join(tmpdir(), 'phoenix-'));
const piccole = await soglia.evaluate(async () => {
  const r = [];
  for (let i = 0; i < 4; i++) {
    const t = new OffscreenCanvas(400, 300), g = t.getContext('2d');
    g.fillStyle = `hsl(${i * 80},60%,55%)`; g.fillRect(0, 0, 400, 300); g.fillStyle = '#fff'; g.fillRect(40 + i * 60, 60, 80, 80);
    r.push([...new Uint8Array(await (await t.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer())]);
  }
  return r;
});
const percorsi = piccole.map((b, i) => { const p = join(cartellaFile, `scaricata ${i + 1}.${i === 3 ? 'jfif' : 'jpg'}`); writeFileSync(p, Buffer.from(b)); return p; });
const [finestra] = await Promise.all([soglia.waitForEvent('filechooser'), soglia.click('#cmd-scegli-foto')]);
controlla(finestra.isMultiple(), 'la finestra lascia scegliere più foto insieme');
await finestra.setFiles(percorsi);
await soglia.waitForSelector('#volta:not([hidden])', { timeout: 60000 });
const conto = await soglia.textContent('#testata-conto');
controlla(/^4 foto scelte, in (una|\d+) costellazion/.test(conto), 'con «Scegli le foto» le foto diventano stelle, anche quella .jfif', conto);
rmSync(cartellaFile, { recursive: true, force: true });

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
