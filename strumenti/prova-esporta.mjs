// Prova della tappa 12: l'esportazione.
//   node strumenti/prova-esporta.mjs [cartella-immagini]
// Prima i calcoli da soli: la misura, il posto di ogni cosa nel PDF, il PDF stesso, i punti per pollice.
// Poi nell'app: JPEG, PNG e PDF dallo stesso collage, a piena misura, nella cartella delle foto,
// con un nome che non copre mai un altro file; dove non si può scrivere, si scaricano.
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

const sorgente = ['94-formati.js', '57-stampa.js'].map((f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8')).join('\n');
const M = new Function(`${sorgente}; return { misuraDiEsportazione, geometriaPdf, creaPdf, jpegConDpi, pngConDpi, crc32, MM };`)();
const vicino = (a, b, t = 0.01) => Math.abs(a - b) <= t;

// ---------- 1. I calcoli, da soli ----------
const base = { formato: '3:2', verticale: false, libera: [30, 20], dpi: 300 };
let m = M.misuraDiEsportazione({ ...base, formato: 'A4' });
controlla(m.w === 3508 && m.h === 2480 && m.dpi === 300 && m.stampa && !m.ridotta, 'A4 a 300 punti per pollice: 3508 × 2480', `${m.w} × ${m.h}`);
m = M.misuraDiEsportazione({ ...base, formato: 'A3', verticale: true, dpi: 150 });
controlla(m.w === 1754 && m.h === 2480, 'A3 in verticale a 150 punti per pollice', `${m.w} × ${m.h}`);
m = M.misuraDiEsportazione(base);
controlla(m.w === 6000 && m.h === 4000 && !m.stampa && m.cm.w === 30, '3:2: 6000 punti sul lato lungo, 30 cm nel PDF', `${m.w} × ${m.h}`);
m = M.misuraDiEsportazione({ ...base, formato: '4:5', verticale: true });
controlla(m.w === 4800 && m.h === 6000, '4:5 in verticale: 6000 punti in altezza', `${m.w} × ${m.h}`);
m = M.misuraDiEsportazione({ ...base, formato: 'libera', libera: [200, 150] });
controlla(m.ridotta && m.w * m.h <= 40e6 && vicino(m.w / m.h, 4 / 3, 0.001), 'una misura enorme si riduce, con le stesse proporzioni', `${m.w} × ${m.h}, ${m.dpi} punti per pollice`);

const A4 = { w: 29.7, h: 21 };
let g = M.geometriaPdf({ cm: A4 });
controlla(vicino(g.pagina.w, 841.89) && vicino(g.pagina.h, 595.276) && g.rifilo.x === 0 && g.linee.length === 0 && vicino(g.immagine.w, g.pagina.w),
  'senza scelte, il PDF è un A4 esatto, tutto collage', `${g.pagina.w.toFixed(2)} × ${g.pagina.h.toFixed(2)} punti`);
g = M.geometriaPdf({ cm: A4, abbondanzaMm: 3, segni: true });
controlla(vicino(g.rifilo.w, 841.89) && vicino(g.abbondanza.x, g.rifilo.x - 3 * M.MM) && vicino(g.immagine.w, g.rifilo.w + 6 * M.MM),
  'con l\'abbondanza, l\'immagine esce di 3 mm per lato oltre il foglio');
const fuori = g.linee.every(([x1, y1, x2, y2]) => [[x1, y1], [x2, y2]].every(([x, y]) => x < g.abbondanza.x - 0.1 || x > g.abbondanza.x + g.abbondanza.w + 0.1 || y < g.abbondanza.y - 0.1 || y > g.abbondanza.y + g.abbondanza.h + 0.1));
controlla(g.linee.length === 8 && fuori && g.linee.every((l) => l.every((v) => v >= 0)), 'otto segni di taglio, tutti fuori dall\'abbondanza e dentro la pagina');
g = M.geometriaPdf({ cm: A4, margineMm: 10, abbondanzaMm: 3 });
const im = g.immagine;
controlla(g.abbondanzaMm === 0 && vicino(im.w / im.h, 29.7 / 21) && vicino(im.y, 10 * M.MM) && vicino(im.x - g.rifilo.x, g.rifilo.x + g.rifilo.w - im.x - im.w),
  'con il margine di 1 cm il collage sta dentro, centrato e con le sue proporzioni; l\'abbondanza non serve');

const finto = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
const pdf = Buffer.concat(M.creaPdf({ geometria: M.geometriaPdf({ cm: A4, abbondanzaMm: 3, segni: true }), jpeg: finto, pw: 10, ph: 7 }).map((x) => Buffer.from(x)));
const testoPdf = pdf.toString('latin1');
const xref = +testoPdf.match(/startxref\n(\d+)/)[1];
const posti = testoPdf.slice(xref).match(/(\d{10}) 00000 n/g).map((r) => +r.slice(0, 10));
controlla(testoPdf.startsWith('%PDF-1.4') && testoPdf.slice(xref, xref + 4) === 'xref' && posti.length === 6 && posti.every((p, i) => testoPdf.slice(p).startsWith(`${i + 1} 0 obj`)),
  'il PDF ha l\'indice giusto: ogni oggetto sta dove dice');
controlla(/\/TrimBox \[34\.016 34\.016 875\.906 629\.291\]/.test(testoPdf) && /\/Filter \/DCTDecode/.test(testoPdf), 'il PDF dice dove va tagliato, e l\'immagine è un JPEG');
controlla(!/Author|Creator|GPS|Make/.test(testoPdf), 'il PDF non dice niente di chi l\'ha fatto né delle foto');
const conDpi = M.jpegConDpi(finto, 300);
controlla(conDpi[13] === 1 && (conDpi[14] << 8 | conDpi[15]) === 300, 'il JPEG dice i suoi punti per pollice');
controlla(M.crc32(new TextEncoder().encode('IEND')) === 0xae426082, 'il controllo dei pezzi PNG è quello giusto');

// ---------- 2. Nell'app ----------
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
app.on('console', (m2) => { if (m2.type() === 'error') errori.push(m2.text()); });
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);

const cartella = () => app.evaluate(async () => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  const r = {};
  for await (const v of c.values()) {
    const b = new Uint8Array(await (await v.getFile()).arrayBuffer());
    let h = 0; for (let i = 0; i < b.length; i++) h = (h * 31 + b[i]) >>> 0;
    r[v.name] = `${b.length}:${h}`;
  }
  return r;
});
const leggi = (nome) => app.evaluate(async (n) => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  return [...new Uint8Array(await (await (await c.getFileHandle(n)).getFile()).arrayBuffer())];
}, nome).then((a) => Buffer.from(a));
// La misura di un'immagine, e quanto somiglia al foglio sullo schermo (differenza media, da 0 a 255)
const confronta = (byte, tipo) => app.evaluate(async ([b, t]) => {
  const bm = await createImageBitmap(new Blob([new Uint8Array(b)], { type: t }));
  const tela = document.getElementById('foglio-tela'), W = tela.width, H = tela.height;
  const c = new OffscreenCanvas(W, H), g2 = c.getContext('2d');
  g2.imageSmoothingQuality = 'high';
  g2.drawImage(bm, 0, 0, W, H);
  const a = g2.getImageData(0, 0, W, H).data;
  const s = tela.getContext('2d').getImageData(0, 0, W, H).data;
  let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - s[i]) + Math.abs(a[i + 1] - s[i + 1]) + Math.abs(a[i + 2] - s[i + 2]);
  return { w: bm.width, h: bm.height, differenza: d / (W * H * 3) };
}, [[...byte], tipo]);
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await app.waitForTimeout(300);
};
const stato = () => app.textContent('#fiamma-stato');
const esportato = async () => {
  await app.waitForFunction(() => document.getElementById('foglio').dataset.esportato, null, { timeout: 600000 });
  return app.evaluate(() => document.getElementById('foglio').dataset.esportato);
};
const esporta = async (formati, stampa = {}) => {
  await app.evaluate(() => { delete document.getElementById('foglio').dataset.esportato; });
  await app.click('#cmd-esporta');
  for (const v of ['jpg', 'png', 'pdf']) await app.setChecked(`input[name="esporta-formato"][value="${v}"]`, formati.includes(v));
  if (formati.includes('pdf')) {
    await app.selectOption('#esporta-margine', String(stampa.margine || 0));
    if (!stampa.margine) await app.setChecked('#esporta-abbondanza', !!stampa.abbondanza);
    await app.setChecked('#esporta-segni', !!stampa.segni);
  }
  await app.click('#cmd-esporta-si');
  return esportato();
};

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
const quante = await app.$$eval('.costellazione', (l) => l.length);
for (let i = 0; i < quante; i++) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
await app.click('#cmd-opzioni');
await app.selectOption('#op-formato', 'A4');
await disegnato();
await app.click('#cmd-chiudi-opzioni');
await disegnato().catch(() => {});
const fotoPrima = await cartella();

// Il riquadro
await app.click('#cmd-esporta');
const testo = await app.textContent('#esporta-testo');
controlla(testo === 'Esporto il collage in A4 in orizzontale, a piena misura: 3508 × 2480 punti.', 'il riquadro dice la misura vera', testo);
controlla(await app.getAttribute('#cmd-esporta', 'aria-expanded') === 'true' && await app.evaluate(() => document.activeElement.value) === 'jpg', 'il riquadro si apre e il fuoco va sul primo formato');
controlla(await app.$eval('#esporta-stampa', (f) => f.disabled), 'senza PDF, le scelte di stampa sono spente');
await app.check('input[name="esporta-formato"][value="pdf"]');
await app.selectOption('#esporta-margine', '5');
controlla(!await app.$eval('#esporta-stampa', (f) => f.disabled) && await app.isDisabled('#esporta-abbondanza'), 'con il PDF si accendono; con il margine bianco l\'abbondanza non serve');
await app.selectOption('#esporta-margine', '0');
for (const v of ['jpg', 'pdf']) await app.uncheck(`input[name="esporta-formato"][value="${v}"]`);
controlla(await app.isDisabled('#cmd-esporta-si'), 'senza nessun formato, «Esporta» non si può premere');
await app.check('input[name="esporta-formato"][value="jpg"]');
await app.keyboard.press('Escape');
controlla(await app.isHidden('#pannello-esporta') && await app.evaluate(() => document.activeElement.id) === 'cmd-esporta', 'Esc chiude il riquadro e torna al tasto');
if (immagini) {
  await app.click('#cmd-esporta');
  for (const v of ['png', 'pdf']) await app.check(`input[name="esporta-formato"][value="${v}"]`);
  await app.check('#esporta-abbondanza'); await app.check('#esporta-segni');
  await app.mouse.move(5, 5);
  await app.screenshot({ path: `${immagini}/t12-riquadro.png` });
  await app.click('#cmd-esporta-no');
}

// JPEG, PNG e PDF insieme, nello stile morbido
const r1 = JSON.parse(await esporta(['jpg', 'png', 'pdf'], { abbondanza: true, segni: true }));
controlla(r1.scritti && r1.nomi.join('|') === 'Phoenix collage.jpg|Phoenix collage.png|Phoenix collage.pdf', 'i tre file vanno nella cartella delle foto', r1.nomi.join(', '));
controlla(await stato() === 'Ho salvato «Phoenix collage.jpg», «Phoenix collage.png» e «Phoenix collage.pdf» nella cartella delle foto.', 'la frase dice dove sono', await stato());
const jpg = await leggi('Phoenix collage.jpg'), png = await leggi('Phoenix collage.png'), pdfApp = await leggi('Phoenix collage.pdf');
const cj = await confronta(jpg, 'image/jpeg'), cp = await confronta(png, 'image/png');
controlla(cj.w === 3508 && cj.h === 2480 && cp.w === 3508 && cp.h === 2480, 'JPEG e PNG sono a piena misura', `${cj.w} × ${cj.h}`);
controlla(cj.differenza < 8 && cp.differenza < 8, 'ed è lo stesso collage dello schermo', `differenza media ${cj.differenza.toFixed(1)} e ${cp.differenza.toFixed(1)} su 255`);
controlla(jpg[13] === 1 && jpg.readUInt16BE(14) === 300, 'il JPEG dice 300 punti per pollice');
const phys = png.indexOf('pHYs');
controlla(phys === 37 && png.readUInt32BE(41) === 11811 && png[49] === 1, 'anche il PNG');
controlla(png.readUInt32BE(50) === M.crc32(png.subarray(37, 50)), 'e il suo pezzo pHYs è integro');
const app1 = [];
for (let p = 2; p < jpg.length - 4 && jpg[p] === 0xff && jpg[p + 1] !== 0xda; p += 2 + jpg.readUInt16BE(p + 2)) app1.push(jpg[p + 1]);
controlla(!app1.includes(0xe1), 'il JPEG non ha EXIF: né luogo, né fotocamera');
const tp = pdfApp.toString('latin1');
const larghezzaImg = +tp.match(/\/Width (\d+)/)[1], altezzaImg = +tp.match(/\/Height (\d+)/)[1];
controlla(/\/TrimBox \[34\.016 34\.016 875\.906 629\.291\]/.test(tp), 'il PDF è un A4 vero, con i segni di taglio intorno');
controlla(larghezzaImg === 3508 + 2 * 35 && altezzaImg === 2480 + 2 * 35, 'nel PDF l\'immagine ha 3 mm in più per lato, per il taglio', `${larghezzaImg} × ${altezzaImg}`);
const dentro = await app.evaluate(async ([b]) => {
  const t = new TextDecoder('latin1').decode(new Uint8Array(b));
  const i = t.indexOf('stream\n', t.indexOf('/DCTDecode')) + 7, n = +t.match(/\/DCTDecode \/Length (\d+)/)[1];
  const bm = await createImageBitmap(new Blob([new Uint8Array(b).slice(i, i + n)], { type: 'image/jpeg' }));
  return `${bm.width}×${bm.height}`;
}, [[...pdfApp]]);
controlla(dentro === `${larghezzaImg}×${altezzaImg}`, 'l\'immagine dentro il PDF si legge');

// Di nuovo: il nome non copre niente
const r2 = JSON.parse(await esporta(['jpg', 'pdf'], { margine: 10 }));
controlla(r2.nomi.join('|') === 'Phoenix collage 2.jpg|Phoenix collage 2.pdf', 'esportando di nuovo, i file si chiamano «Phoenix collage 2»', r2.nomi.join(', '));
const tp2 = (await leggi('Phoenix collage 2.pdf')).toString('latin1');
controlla(/\/MediaBox \[0 0 841\.89 595\.276\]/.test(tp2) && !/ m .* l S/.test(tp2), 'con il margine bianco, il PDF resta un A4 senza segni');
const dopo = await cartella();
controlla(Object.keys(fotoPrima).every((n) => dopo[n] === fotoPrima[n]), 'le foto originali non sono state toccate');

// Le istantanee, in 3:2
await app.click('#cmd-opzioni');
await app.selectOption('#op-formato', '3:2');
await disegnato();
await app.click('#cmd-chiudi-opzioni');
await disegnato().catch(() => {});
await app.check('input[name="stile"][value="istantanee"]');
await disegnato();
const r3 = JSON.parse(await esporta(['png']));
const ci = await confronta(await leggi(r3.nomi[0]), 'image/png');
controlla(ci.w === 6000 && ci.h === 4000 && ci.differenza < 8, 'le istantanee escono a 6000 × 4000, uguali allo schermo', `differenza ${ci.differenza.toFixed(1)}`);
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t12-fatto.png` }); }

// Dove il browser non dà il permesso di scrivere, i file si scaricano
await app.evaluate(() => {
  FileSystemDirectoryHandle.prototype.queryPermission = async () => 'prompt';
  FileSystemDirectoryHandle.prototype.requestPermission = async () => 'denied';
});
const scaricati = [];
app.on('download', (d) => scaricati.push(d));
const prima = await cartella();
const r4 = JSON.parse(await esporta(['jpg', 'pdf'], { segni: true }));
await app.waitForTimeout(500);
controlla(!r4.scritti && scaricati.map((d) => d.suggestedFilename()).sort().join('|') === 'Phoenix collage.jpg|Phoenix collage.pdf', 'senza permesso, i file si scaricano', scaricati.map((d) => d.suggestedFilename()).join(', '));
controlla(/^Ho scaricato «Phoenix collage\.jpg» e «Phoenix collage\.pdf»: li trovi tra i file scaricati\.$/.test(await stato()), 'e la frase lo dice', await stato());
const pdfScaricato = readFileSync(await scaricati.find((d) => d.suggestedFilename().endsWith('.pdf')).path()).toString('latin1');
controlla(pdfScaricato.startsWith('%PDF-1.4') && pdfScaricato.trimEnd().endsWith('%%EOF'), 'il PDF scaricato è intero');
controlla(JSON.stringify(await cartella()) === JSON.stringify(prima), 'e nella cartella non si è scritto niente');

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
