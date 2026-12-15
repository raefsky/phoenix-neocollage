// Prova della tappa 11b: il progetto portatile.
//   node strumenti/prova-portatile.mjs [cartella-immagini]
// Prima la pulizia delle copie, da sola: via il luogo e i dati della fotocamera, restano la data
// e il verso, l'immagine identica. Poi nell'app: si salva un portatile, lo si porta su «un altro
// computer» (un browser nuovo, con la memoria vuota) e lo si riapre con «Apri un progetto».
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

const sorgente = ['40-exif.js', '55-pulizia.js'].map((f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8')).join('\n');
const M = new Function(`${sorgente}; return { leggiDataScatto, versoEData, pulisciJpeg, pulisciPng, impacchetta, spacchetta, SEGNO_PORTATILE };`)();

// ---- Un blocco EXIF inventato, con il luogo, la fotocamera, il verso e la data
function exifConLuogo() {
  const testo = (s) => [...s, '\0'].map((c) => c.charCodeAt(0));
  const ifd = (voci, base) => {
    // voci: [tag, tipo, quanti, byte]; i valori lunghi vanno dopo la tabella
    const tab = [], extra = [];
    const fineTab = base + 2 + voci.length * 12 + 4;
    const u16 = (n) => [n >> 8 & 255, n & 255], u32 = (n) => [n >>> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255];
    tab.push(...u16(voci.length));
    for (const [tag, tipo, quanti, byte] of voci) {
      tab.push(...u16(tag), ...u16(tipo), ...u32(quanti));
      if (byte.length <= 4) tab.push(...byte, ...new Array(4 - byte.length).fill(0));
      else { tab.push(...u32(fineTab + extra.length)); extra.push(...byte); if (extra.length % 2) extra.push(0); }
    }
    tab.push(0, 0, 0, 0);
    return [...tab, ...extra];
  };
  const u16 = (n) => [n >> 8 & 255, n & 255], u32 = (n) => [n >>> 24 & 255, n >> 16 & 255, n >> 8 & 255, n & 255];
  const razionale = (a, b) => [...u32(a), ...u32(b)];
  // tre IFD uno dopo l'altro: prima si calcolano le misure
  const misura = (voci) => ifd(voci, 0).length;
  const voci0 = (exifPos, gpsPos) => [
    [0x010f, 2, 11, testo('MarcaFinta')], [0x0110, 2, 13, testo('ModelloFinto')], [0x0112, 3, 1, u16(6)],
    [0x8769, 4, 1, u32(exifPos)], [0x8825, 4, 1, u32(gpsPos)],
  ];
  const vociExif = [[0x9003, 2, 20, testo('2026:07:12 07:30:00')], [0x927c, 7, 12, testo('Produttore!')]];
  const vociGps = [[0x0001, 2, 2, testo('N')], [0x0002, 5, 3, [...razionale(45, 1), ...razionale(30, 1), ...razionale(10, 1)]]];
  const p0 = 8, pExif = p0 + misura(voci0(0, 0)), pGps = pExif + misura(vociExif);
  const tiff = [0x4d, 0x4d, 0, 42, ...u32(8), ...ifd(voci0(pExif, pGps), p0), ...ifd(vociExif, pExif), ...ifd(vociGps, pGps)];
  const corpo = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  return [0xff, 0xe1, ...u16(corpo.length + 2), ...corpo];
}
const segmento = (segno, testo) => { const b = [...new TextEncoder().encode(testo)]; return [0xff, segno, (b.length + 2) >> 8, (b.length + 2) & 255, ...b]; };
// Una foto JPEG «da fotocamera»: l'immagine fatta dal browser, più EXIF, XMP, IPTC, un commento e un'immagine nascosta in coda
function fotoConLuogo(jpeg) {
  const b = [...jpeg];
  return new Uint8Array([0xff, 0xd8, ...exifConLuogo(), ...segmento(0xe1, 'http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>GPSLatitude 45</x:xmpmeta>'),
    ...segmento(0xed, 'Photoshop 3.0\0Luogo segreto'), ...segmento(0xfe, 'commento segreto'),
    ...b.slice(2), ...new TextEncoder().encode('ExifMarcaFinta in coda')]);
}
const contiene = (byte, testo) => Buffer.from(byte).toString('latin1').includes(testo);
const segreti = ['MarcaFinta', 'ModelloFinto', 'GPSLatitude', 'Luogo segreto', 'commento segreto', 'Produttore', 'in coda'];

const { server, url } = await servi();
const browser = await chromium.launch();
const richiesteFuori = [];
const errori = [];
async function nuovoComputer() {
  const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1, acceptDownloads: true });
  await contesto.route('**/*', (route) => {
    if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
    richiesteFuori.push(route.request().url());
    return route.abort();
  });
  const app = await contesto.newPage();
  app.on('pageerror', (e) => errori.push(e.message));
  app.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
  await app.addInitScript(() => {
    localStorage.setItem('phoenix-effetti', 'no');
    const radice = () => navigator.storage.getDirectory();
    window.showDirectoryPicker = async () => { window.cartelleChieste = (window.cartelleChieste || 0) + 1; return (await radice()).getDirectoryHandle('Prova', { create: true }); };
    // «Scegli dove salvarlo»: una cartella «Chiavetta»; «Apri un progetto»: il file indicato dalla prova
    window.showSaveFilePicker = async ({ suggestedName }) => { window.nomeProposto = suggestedName; return (await (await radice()).getDirectoryHandle('Chiavetta', { create: true })).getFileHandle(suggestedName, { create: true }); };
    window.showOpenFilePicker = async () => { const [c, n] = localStorage.getItem('daAprire').split('/'); return [await (await (await radice()).getDirectoryHandle(c)).getFileHandle(n)]; };
  });
  await app.goto(url);
  await app.evaluate(() => document.fonts.ready);
  return { contesto, app };
}
const leggiFile = (app, cartella, nome) => app.evaluate(async ([c, n]) => {
  const f = await (await (await (await navigator.storage.getDirectory()).getDirectoryHandle(c)).getFileHandle(n)).getFile();
  return [...new Uint8Array(await f.arrayBuffer())];
}, [cartella, nome]).then((a) => new Uint8Array(a));
const scriviFile = (app, cartella, nome, byte) => app.evaluate(async ([c, n, b]) => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle(c, { create: true });
  const w = await (await d.getFileHandle(n, { create: true })).createWritable();
  await w.write(new Uint8Array(b)); await w.close();
}, [cartella, nome, [...byte]]);
const impronte = (app) => app.evaluate(async () => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  const r = {};
  for await (const v of c.values()) {
    const b = new Uint8Array(await (await v.getFile()).arrayBuffer());
    let h = 0; for (let i = 0; i < b.length; i++) h = (h * 31 + b[i]) >>> 0;
    r[v.name] = `${b.length}:${h}`;
  }
  return r;
});

// ---------- 1. La pulizia, da sola ----------
const pc1 = await nuovoComputer();
const jpeg = new Uint8Array(await pc1.app.evaluate(async () => {
  const t = new OffscreenCanvas(120, 80), g = t.getContext('2d');
  const s = g.createLinearGradient(0, 0, 120, 80); s.addColorStop(0, '#2a6'); s.addColorStop(1, '#fc4');
  g.fillStyle = s; g.fillRect(0, 0, 120, 80); g.fillStyle = '#c33'; g.fillRect(70, 10, 30, 50);
  return [...new Uint8Array(await (await t.convertToBlob({ type: 'image/jpeg', quality: 0.9 })).arrayBuffer())];
}));
const sporca = fotoConLuogo(jpeg);
controlla(segreti.every((s) => contiene(sporca, s)) && M.leggiDataScatto(sporca.buffer)?.getDate() === 12, 'la foto inventata ha luogo, fotocamera, commenti e una data');
const pulita = M.pulisciJpeg(sporca);
controlla(!!pulita && segreti.every((s) => !contiene(pulita, s)), 'nella copia non restano luogo, fotocamera, XMP, IPTC, commenti, né l\'immagine in coda');
const inizioTiff = Buffer.from(pulita).indexOf('Exif\0\0', 0, 'latin1') + 6;
const vd = M.versoEData(new DataView(pulita.buffer), inizioTiff, pulita.length);
const data = M.leggiDataScatto(pulita.buffer);
controlla(data && data.getFullYear() === 2026 && data.getMonth() === 6 && data.getDate() === 12 && data.getHours() === 7, 'resta la data di scatto', data?.toString());
controlla(vd.verso === 6, 'resta il verso della foto', String(vd.verso));
const ugualiPixel = await pc1.app.evaluate(async ([a, b]) => {
  const px = async (x) => { const i = await createImageBitmap(new Blob([new Uint8Array(x)], { type: 'image/jpeg' })); const t = new OffscreenCanvas(i.width, i.height); const g = t.getContext('2d'); g.drawImage(i, 0, 0); return [i.width, i.height, g.getImageData(0, 0, i.width, i.height).data]; };
  const [wa, ha, da] = await px(a), [wb, hb, db] = await px(b);
  return wa === wb && ha === hb && da.every((v, i) => v === db[i]) ? `${wa}×${ha}` : '';
}, [[...sporca], [...pulita]]);
controlla(ugualiPixel === '80×120', 'l\'immagine è identica, pixel per pixel, e girata nello stesso verso', ugualiPixel);
const a = M.pulisciJpeg(sporca), b2 = M.pulisciJpeg(a);
controlla(a.length === b2.length && a.every((v, i) => v === b2[i]), 'pulire due volte dà la stessa copia');
// PNG
const png = new Uint8Array(await pc1.app.evaluate(async () => {
  const t = new OffscreenCanvas(20, 10); t.getContext('2d').fillRect(2, 2, 5, 5);
  return [...new Uint8Array(await (await t.convertToBlob({ type: 'image/png' })).arrayBuffer())];
}));
const pezzo = (tipo, testo) => { const d = new TextEncoder().encode(testo); return [0, 0, d.length >> 8, d.length & 255, ...[...tipo].map((c) => c.charCodeAt(0)), ...d, 0, 0, 0, 0]; };
const pngSporco = new Uint8Array([...png.slice(0, 33), ...pezzo('tEXt', 'GPSLatitude\0 45 N'), ...pezzo('eXIf', 'MarcaFinta'), ...png.slice(33)]);
const pngPulito = M.pulisciPng(pngSporco);
controlla(pngPulito && !contiene(pngPulito, 'GPSLatitude') && !contiene(pngPulito, 'MarcaFinta') && pngPulito.length === png.length, 'anche nei PNG spariscono i testi e l\'EXIF, il resto è uguale');
// Il pacchetto
const pacco = new Uint8Array(await new Blob(M.impacchetta({ app: 'Phoenix NeoCollage', foto: [{ nome: 'a.jpg' }, { nome: 'b.png' }] }, [{ byte: pulita, tipo: 'image/jpeg' }, { byte: pngPulito, tipo: 'image/png' }])).arrayBuffer());
const aperto = M.spacchetta(pacco.buffer);
const f1 = aperto.dati.portatile.foto[1];
controlla(aperto.dati.foto[1].nome === 'b.png' && pacco.slice(aperto.base + f1.inizio, aperto.base + f1.inizio + f1.lunghezza).every((v, i) => v === pngPulito[i]), 'il file portatile tiene il progetto e le copie, e si rilegge uguale');
controlla(M.spacchetta(new TextEncoder().encode('{"app":"Phoenix NeoCollage"}').buffer) === null, 'un progetto normale non si scambia per un portatile');

// ---------- 2. Salvare il portatile ----------
const app = pc1.app;
await scriviFotoProva(app, 'Prova');
await scriviFile(app, 'Prova', 'con luogo.jpg', sporca);
await scriviFile(app, 'Prova', 'Phoenix portatile.phoenix', new TextEncoder().encode('un file che c\'è già'));
const fotoPrima = await impronte(app);
let ultimo = '';
const disegnato = async (p = app) => {
  await p.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await p.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await p.waitForTimeout(150);
};
const collage = (p = app) => p.$$eval('.tessera', (l) => l.map((x) => `${x.getAttribute('aria-label')}@${x.style.left},${x.style.top},${x.style.width},${x.style.height}`).sort().join(';'));
const stato = (p = app) => p.textContent('#fiamma-stato');
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
await app.click('.costellazione[data-id="0"] .cambia-nome');
await app.locator('.campo-nome').fill('Il mare');
await app.keyboard.press('Enter');
const quante = await app.$$eval('.costellazione', (l) => l.length);
for (let i = 0; i < quante; i++) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
await app.check('input[name="stile"][value="carta"]');
await disegnato();
const salvatoPrima = await collage();
await app.click('#cmd-salva-portatile');
await app.waitForSelector('#conferma-portatile:not([hidden])');
const avviso = await app.textContent('#conferma-portatile-testo');
controlla(/copie delle 16 foto che hai scelto, senza luogo né dati della fotocamera\. Peserà (meno di un megabyte|circa \d+ megabyte)\./.test(avviso), 'prima di salvare, l\'app dice quante foto porta e quanto pesa', avviso);
controlla(await app.evaluate(() => document.activeElement.id) === 'cmd-portatile-si', 'il fuoco va sul tasto per salvarlo');
await app.keyboard.press('Escape');
controlla(await app.isHidden('#conferma-portatile') && await app.evaluate(() => document.activeElement.id) === 'cmd-salva-portatile', 'Esc lascia stare e torna al tasto');
if (immagini) { await app.click('#cmd-salva-portatile'); await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t11b-conferma.png` }); await app.click('#cmd-portatile-no'); }
await app.click('#cmd-salva-portatile');
await app.click('#cmd-portatile-si');
await app.waitForFunction(() => document.getElementById('foglio').dataset.portatile, null, { timeout: 60000 });
controlla(await app.evaluate(() => window.nomeProposto) === 'Phoenix portatile 2.phoenix', 'il nome proposto non è quello di un file che c\'è già', await app.evaluate(() => window.nomeProposto));
controlla(/Ho salvato il progetto portatile «Phoenix portatile 2\.phoenix»/.test(await stato()), 'la frase dice che il portatile è salvato', await stato());
const portatile = await leggiFile(app, 'Chiavetta', 'Phoenix portatile 2.phoenix');
const dentro = M.spacchetta(portatile.buffer);
controlla(dentro && dentro.dati.foto.length === 16 && dentro.dati.portatile.foto.length === 16, 'il portatile porta le copie delle 16 foto scelte');
controlla(segreti.every((s) => !contiene(portatile, s)), 'nel portatile non c\'è il luogo né la fotocamera della foto che li aveva');
const iLuogo = dentro.dati.foto.findIndex((f) => f.nome === 'con luogo.jpg'), xl = dentro.dati.portatile.foto[iLuogo];
const copiaLuogo = portatile.slice(dentro.base + xl.inizio, dentro.base + xl.inizio + xl.lunghezza);
controlla(M.leggiDataScatto(copiaLuogo.buffer)?.getHours() === 7, 'la copia tiene la data di scatto');
const dopo = await impronte(app);
controlla(Object.keys(fotoPrima).every((n) => dopo[n] === fotoPrima[n]) && Object.keys(dopo).length === Object.keys(fotoPrima).length, 'le foto originali non sono state toccate');
// un progetto normale, per la prova di «Apri un progetto»
await app.click('#cmd-salva');
await app.waitForFunction(() => document.getElementById('foglio').dataset.salvato, null, { timeout: 30000 });
const normale = await leggiFile(app, 'Prova', 'Phoenix.phoenix');

// ---------- 3. Su un altro computer ----------
const pc2 = await nuovoComputer();
const altro = pc2.app;
ultimo = '';
controlla(await altro.isVisible('#cmd-apri-progetto'), 'sulla prima schermata c\'è «Apri un progetto»');
if (immagini) await altro.screenshot({ path: `${immagini}/t11b-soglia.png` });
await scriviFile(altro, 'Chiavetta', 'Phoenix portatile.phoenix', portatile);
await altro.evaluate(() => localStorage.setItem('daAprire', 'Chiavetta/Phoenix portatile.phoenix'));
await altro.click('#cmd-apri-progetto');
await altro.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato(altro);
controlla(await altro.evaluate(() => window.cartelleChieste || 0) === 0, 'il portatile si apre senza cercare cartelle');
controlla(await altro.getAttribute('#foglio', 'data-riaperto') === 'uguale' && await collage(altro) === salvatoPrima, 'sull\'altro computer il collage è lo stesso');
controlla(/Ho riaperto il progetto «Phoenix portatile»/.test(await stato(altro)), 'la frase dice che il progetto è riaperto', await stato(altro));
controlla(await altro.isChecked('input[name="stile"][value="carta"]'), 'torna lo stile');
if (immagini) { await altro.mouse.move(5, 5); await altro.screenshot({ path: `${immagini}/t11b-altro-computer.png` }); }
await altro.click('#cmd-torna-cenere');
await altro.click('#cmd-torna-cielo');
controlla(await altro.$$eval('.nome-testo', (l) => l.map((x) => x.textContent)).then((n) => n.includes('Il mare')), 'torna il nome cambiato della costellazione');
await altro.click('#cmd-cadere');
await altro.click('#cmd-fiamma');
await disegnato(altro);
await altro.check('input[name="stile"][value="istantanee"]');
await disegnato(altro);
const cambiato = await collage(altro);
await altro.click('#cmd-salva');
await altro.waitForFunction(() => document.getElementById('foglio').dataset.salvato, null, { timeout: 60000 });
controlla(/Ho aggiornato il progetto portatile «Phoenix portatile\.phoenix»/.test(await stato(altro)), '«Salva il progetto» aggiorna proprio il portatile', await stato(altro));
const aggiornato = M.spacchetta((await leggiFile(altro, 'Chiavetta', 'Phoenix portatile.phoenix')).buffer);
controlla(aggiornato?.dati.stile === 'istantanee' && aggiornato.dati.portatile.foto.length === 16, 'il portatile aggiornato ha il nuovo stile e ancora le sue foto');
// riaperto ancora una volta, da capo
await altro.reload();
ultimo = '';
await altro.click('#cmd-apri-progetto');
await altro.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato(altro);
controlla(await collage(altro) === cambiato, 'riaprendo il portatile aggiornato, c\'è il collage cambiato');

// Un progetto normale, aperto da «Apri un progetto»: poi si sceglie la cartella delle foto
await altro.reload();
ultimo = '';
await scriviFotoProva(altro, 'Prova');
await scriviFile(altro, 'Prova', 'con luogo.jpg', sporca);
await scriviFile(altro, 'Documenti', 'Phoenix.phoenix', normale);
await altro.evaluate(() => localStorage.setItem('daAprire', 'Documenti/Phoenix.phoenix'));
await altro.click('#cmd-apri-progetto');
await altro.waitForFunction(() => /Ora apri la cartella delle sue foto/.test(document.getElementById('soglia-nota').textContent));
controlla(await altro.evaluate(() => document.activeElement.id) === 'cmd-apri', 'con un progetto normale l\'app chiede la cartella delle foto, e il fuoco va sul tasto');
await altro.click('#cmd-apri');
await altro.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato(altro);
controlla(await altro.isHidden('#scheda-progetti') && await collage(altro) === salvatoPrima, 'scelta la cartella, il progetto si riapre subito, uguale');

// Un file che non è un progetto
await altro.reload();
await scriviFile(altro, 'Documenti', 'lista.phoenix', new TextEncoder().encode('pane, latte'));
await altro.evaluate(() => localStorage.setItem('daAprire', 'Documenti/lista.phoenix'));
await altro.click('#cmd-apri-progetto');
await altro.waitForFunction(() => /non è un progetto/.test(document.getElementById('soglia-nota').textContent));
controlla(true, 'un file che non è un progetto: l\'app lo dice con calma');

// Un portatile trovato dentro la cartella delle foto: si propone e si apre con le sue copie
await altro.reload();
ultimo = '';
await scriviFile(altro, 'Prova', 'Phoenix portatile.phoenix', portatile);
await altro.click('#cmd-apri');
await altro.waitForSelector('#scheda-progetti[open]');
const proposti = await altro.$$eval('#elenco-progetti button', (l) => l.map((x) => x.textContent));
controlla(proposti.some((t) => /Phoenix portatile/.test(t)), 'un portatile nella cartella viene proposto', proposti.join(' | '));
await altro.locator('#elenco-progetti button', { hasText: 'Phoenix portatile' }).click();
await altro.waitForFunction(() => document.getElementById('foglio').dataset.riaperto, null, { timeout: 300000 });
await disegnato(altro);
controlla(await collage(altro) === salvatoPrima, 'e si riapre uguale');

// Dove il browser non sa chiedere dove salvare, il portatile si scarica
await altro.evaluate(() => { delete window.showSaveFilePicker; });
await altro.click('#cmd-salva-portatile');
controlla(await altro.textContent('#cmd-portatile-si') === 'Scaricalo', 'senza la scelta del posto, il tasto dice «Scaricalo»');
const [scaricato] = await Promise.all([altro.waitForEvent('download', { timeout: 60000 }), altro.click('#cmd-portatile-si')]);
const byteScaricati = readFileSync(await scaricato.path());
const dalloScarico = M.spacchetta(new Uint8Array(byteScaricati).buffer);
controlla(scaricato.suggestedFilename().endsWith('.phoenix') && dalloScarico?.dati.portatile.foto.length === 16, 'il portatile scaricato è completo', scaricato.suggestedFilename());

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
