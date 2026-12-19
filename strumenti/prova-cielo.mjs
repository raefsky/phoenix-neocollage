// Prova della tappa 2: il cielo.
//   node strumenti/prova-cielo.mjs
// Apre una cartella, guarda le foto, le raccoglie in costellazioni con un nome preso dalla data,
// mostra la foto di una stella, sceglie costellazioni e stelle, cambia un nome. Con il mouse e con la tastiera.
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva, scriviFoto } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const annoOra = new Date().getFullYear();
const giorno = (a, m, g) => { const d = new Date(a, m - 1, g); const s = `${GIORNI[d.getDay()]} ${g} ${MESI[m - 1]}${a === annoOra ? '' : ` ${a}`}`; return s[0].toUpperCase() + s.slice(1); };

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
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
// Il selettore di cartelle apre la cartella scritta in window.__cartella; con '' fa come chi annulla
await pagina.addInitScript(() => {
  window.__cartella = 'Prova';
  window.showDirectoryPicker = async () => {
    if (!window.__cartella) throw new DOMException('Annullato', 'AbortError');
    return (await navigator.storage.getDirectory()).getDirectoryHandle(window.__cartella);
  };
});
await pagina.goto(url);
await pagina.evaluate(() => document.fonts.ready);

// Le cartelle di prova
await scriviFotoProva(pagina, 'Prova');
await pagina.evaluate(async () => {
  const radice = await navigator.storage.getDirectory();
  const prova = await radice.getDirectoryHandle('Prova');
  const scrivi = async (cartella, nome, dati) => { const w = await (await cartella.getFileHandle(nome, { create: true })).createWritable(); await w.write(dati); await w.close(); };
  await scrivi(prova, 'nota.txt', 'non è una foto');
  await scrivi(prova, 'rotta.jpg', new Uint8Array([0xff, 0xd8, 1, 2, 3, 4]));
  const dentro = await prova.getDirectoryHandle('Dentro', { create: true });
  const t = document.createElement('canvas'); t.width = 50; t.height = 50;
  await scrivi(dentro, 'dentro.jpg', await new Promise((ok) => t.toBlob(ok, 'image/jpeg')));
  const vuota = await radice.getDirectoryHandle('Vuota', { create: true });
  await scrivi(vuota, 'nota.txt', 'niente foto qui');
});
const tante = [];
const scena = (i) => ['mare', 'ritratto', 'gruppo', 'bordo', 'montagna', 'fiori', 'faro', 'citta', 'festa', 'torta', 'strisce'][i % 11];
const due = (n) => String(n).padStart(2, '0');
for (let i = 0; i < 13; i++) tante.push({ nome: `maggio mattino ${i + 1}.jpg`, scena: scena(i), w: 400, h: 300, data: `2026:05:09 09:${due(i * 4)}:00` });
for (let i = 0; i < 13; i++) tante.push({ nome: `maggio sera ${i + 1}.jpg`, scena: scena(i + 3), w: 300, h: 400, data: `2026:05:09 19:${due(i * 4)}:00` });
tante.push({ nome: 'giugno 1.jpg', scena: 'mare', w: 400, h: 300, data: '2026:06:01 10:00:00' });
tante.push({ nome: 'giugno 2a.jpg', scena: 'fiori', w: 400, h: 300, data: '2026:06:02 10:00:00' });
tante.push({ nome: 'giugno 2b.jpg', scena: 'faro', w: 300, h: 400, data: '2026:06:02 11:00:00' });
tante.push({ nome: 'giugno 3.jpg', scena: 'citta', w: 400, h: 300, data: '2026:06:03 10:00:00' });
tante.push({ nome: 'vigilia.jpg', scena: 'festa', w: 400, h: 300, data: '2025:12:24 20:00:00' });
for (let i = 0; i < 8; i++) tante.push({ nome: `autunno ${i + 1}.jpg`, scena: scena(i + 5), w: 400, h: 400, data: `2026:10:${due(1 + i * 3)} 12:00:00` });
tante.push({ nome: 'senza data 1.png', scena: 'strisce', w: 300, h: 300 });
tante.push({ nome: 'senza data 2.png', scena: 'torta', w: 300, h: 300 });
await scriviFoto(pagina, 'Tante', tante);

const impronte = () => pagina.evaluate(async () => {
  const c = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  const r = {};
  for await (const [n, h] of c.entries()) if (h.kind === 'file') { const f = await h.getFile(); const b = new Uint8Array(await f.arrayBuffer()); let s = 0; for (const x of b) s = (s * 31 + x) >>> 0; r[n] = `${f.size}:${s}:${f.lastModified}`; }
  return r;
});
const prima = await impronte();

const annuncio = () => pagina.locator('#annuncio').textContent();
const nomi = () => pagina.$$eval('.nome-costellazione .nome-testo', (n) => n.map((x) => x.textContent));
const scelte = () => pagina.$$eval('.stella[aria-pressed="true"]', (n) => n.length);

// 1. Aprire la cartella
controlla(await pagina.locator('#cmd-apri').isVisible(), 'sulla soglia c\'è «Apri una cartella»');
let t0 = Date.now();
await pagina.click('#cmd-apri');
await pagina.waitForSelector('#volta:not([hidden])');
const tempoProva = Date.now() - t0;
await pagina.waitForTimeout(150);
const conto = await pagina.locator('#testata-conto').textContent();
controlla(conto.startsWith('15 foto della cartella «Prova», in 3 costellazioni.'), 'si contano 15 foto in 3 costellazioni', conto);
controlla(conto.includes('Un file non si apre e resta fuori'), 'il file rovinato resta fuori, e si dice');
controlla(await pagina.locator('.stella').count() === 15, 'ogni foto è una stella; il testo e la foto nella cartella interna restano fuori');
controlla((await annuncio()).includes('Ho trovato 15 foto in 3 costellazioni'), 'il lettore di schermo sente cosa è stato trovato', await annuncio());
controlla(JSON.stringify(await nomi()) === JSON.stringify([giorno(2026, 7, 12), giorno(2026, 8, 3), giorno(2026, 9, 20)]), 'i nomi vengono dalla data di scatto', (await nomi()).join(' | '));
const perCostellazione = await pagina.$$eval('.costellazione', (g) => g.map((x) => x.querySelectorAll('.stella').length));
controlla(perCostellazione.join() === '5,5,5', 'cinque stelle per giornata', perCostellazione.join());
const etichettaStella = await pagina.locator('.costellazione[data-id="0"] .stella').first().getAttribute('aria-label');
controlla(/\.jpg, domenica 12 luglio 2026, \d+:\d\d$/.test(etichettaStella), 'ogni stella dice nome e data della sua foto', etichettaStella);
const tinte = await pagina.$$eval('.costellazione', (g) => g.map((x) => [...x.querySelectorAll('.stella')].map((s) => s.style.getPropertyValue('--luce'))));
controlla(tinte.every((t) => new Set(t).size > 1), 'le stelle hanno la luce del colore della loro foto');

// 2. L'anteprima
const stella = pagina.locator('.costellazione[data-id="1"] .stella').nth(2);
await stella.hover();
await pagina.waitForTimeout(100);
const vista = await pagina.evaluate(() => {
  const a = document.getElementById('anteprima'); const r = a.getBoundingClientRect(); const img = document.getElementById('anteprima-foto');
  return { visibile: !a.hidden, nome: document.getElementById('anteprima-nome').textContent, caricata: img.complete && img.naturalWidth > 0, dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight };
});
const nomeStella = (await stella.getAttribute('aria-label')).split(', ')[0];
controlla(vista.visibile && vista.caricata && vista.nome === nomeStella, 'passando su una stella si vede la sua foto, con il nome', vista.nome);
controlla(vista.dentro, 'l\'anteprima resta dentro la finestra');
await pagina.mouse.move(5, 400);
await pagina.waitForTimeout(100);
controlla(await pagina.locator('#anteprima').isHidden(), 'lasciata la stella, l\'anteprima sparisce');

// 3. Scegliere
await pagina.click('.costellazione[data-id="0"] .nome-costellazione');
controlla(await scelte() === 5 && await pagina.getAttribute('.costellazione[data-id="0"] .nome-costellazione', 'aria-pressed') === 'true', 'un clic sul nome prende tutta la costellazione');
controlla((await pagina.locator('#scelta-testo').textContent()) === 'Hai scelto 5 foto.', 'in basso si legge quante foto sono scelte');
await pagina.click('.costellazione[data-id="1"] .nome-costellazione');
controlla(await scelte() === 10, 'un clic su un altro nome unisce le due costellazioni');
await pagina.click('.costellazione[data-id="0"] .stella >> nth=0');
controlla(await scelte() === 9 && await pagina.getAttribute('.costellazione[data-id="0"] .nome-costellazione', 'aria-pressed') === 'false'
  && await pagina.locator('.costellazione[data-id="0"].in-parte').count() === 1, 'un clic su una stella la lascia, e il nome mostra che la costellazione è presa in parte');
await pagina.click('.costellazione[data-id="2"] .stella >> nth=3');
controlla(await scelte() === 10, 'un clic su una stella di un\'altra costellazione la prende');
await pagina.click('.costellazione[data-id="0"] .nome-costellazione');
controlla(await scelte() === 11, 'un clic sul nome di una costellazione presa in parte la prende tutta');
await pagina.click('#cmd-togli-scelta');
controlla(await scelte() === 0 && await pagina.locator('#cmd-togli-scelta').isHidden(), '«Togli la scelta» lascia tutto, e poi sparisce');

// 4. Con la tastiera
await pagina.click('#titolo-volta');
let arrivato = false;
for (let i = 0; i < 12 && !arrivato; i++) {
  await pagina.keyboard.press('Tab');
  arrivato = await pagina.evaluate(() => document.activeElement.matches('.costellazione[data-id="0"] .stella'));
}
controlla(arrivato, 'con Tab si arriva alle stelle della prima costellazione');
const tabStelle = await pagina.$$eval('.costellazione[data-id="0"] .stella', (s) => s.filter((x) => x.tabIndex === 0).length);
controlla(tabStelle === 1, 'ogni costellazione è una sola fermata di Tab');
await pagina.keyboard.press('ArrowRight');
const dopoFreccia = await pagina.evaluate(() => { const s = [...document.querySelectorAll('.costellazione[data-id="0"] .stella')]; return { i: s.indexOf(document.activeElement), tab: s.findIndex((x) => x.tabIndex === 0) }; });
controlla(dopoFreccia.i === 1 && dopoFreccia.tab === 1, 'la freccia porta alla stella dopo');
controlla(await pagina.locator('#anteprima').isVisible(), 'con la tastiera, la stella che ha il fuoco mostra la sua foto');
await pagina.keyboard.press('Space');
controlla(await scelte() === 1, 'la barra spaziatrice prende la stella');
await pagina.keyboard.press('Escape');
controlla(await pagina.locator('#anteprima').isHidden(), 'Esc nasconde l\'anteprima');
await pagina.keyboard.press('ArrowLeft'); await pagina.keyboard.press('ArrowLeft');
const giro = await pagina.evaluate(() => [...document.querySelectorAll('.costellazione[data-id="0"] .stella')].indexOf(document.activeElement));
controlla(giro === 4, 'dalla prima stella, la freccia indietro va all\'ultima');
await pagina.click('#cmd-togli-scelta');

// 5. Cambiare il nome
await pagina.click('.costellazione[data-id="0"] .cambia-nome');
const campo = pagina.locator('.campo-nome');
controlla(await campo.isVisible() && (await campo.inputValue()) === giorno(2026, 7, 12), 'la matita apre il nome da cambiare');
await campo.fill('Il mare');
await pagina.keyboard.press('Enter');
controlla((await nomi())[0] === 'Il mare', 'Invio tiene il nome nuovo');
controlla(await pagina.evaluate(() => document.activeElement.classList.contains('cambia-nome')), 'il fuoco torna sulla matita');
await pagina.waitForTimeout(80);
controlla((await annuncio()).includes('Il mare'), 'il lettore di schermo sente il nome nuovo');
await pagina.click('.costellazione[data-id="1"] .cambia-nome');
await pagina.locator('.campo-nome').fill('Non questo');
await pagina.keyboard.press('Escape');
controlla((await nomi())[1] === giorno(2026, 8, 3), 'Esc lascia il nome com\'era');
await pagina.setViewportSize({ width: 1000, height: 800 });
await pagina.waitForTimeout(300);
controlla((await nomi())[0] === 'Il mare', 'il nome nuovo resta anche se la finestra cambia misura');
await pagina.setViewportSize({ width: 1280, height: 800 });
await pagina.waitForTimeout(300);

// 6. Un'altra cartella: tante foto, giornate da dividere e da unire, foto senza data
await pagina.evaluate(() => { window.__cartella = 'Tante'; });
t0 = Date.now();
await pagina.click('#cmd-altra-cartella');
await pagina.waitForFunction(() => document.querySelectorAll('.stella').length === 41);
const tempoTante = Date.now() - t0;
const oggi = new Date();
const attesi = [
  giorno(2025, 12, 24),
  `${giorno(2026, 5, 9)}, il mattino`,
  `${giorno(2026, 5, 9)}, la sera`,
  'Dal 1 al 3 giugno' + (annoOra === 2026 ? '' : ' 2026'),
  "L'autunno del 2026",
  giorno(oggi.getFullYear(), oggi.getMonth() + 1, oggi.getDate()),
];
const visti = await nomi();
controlla(JSON.stringify(visti) === JSON.stringify(attesi), 'una giornata troppo piena si divide in mattino e sera; giornate vicine con poche foto si uniscono; un mese di foto sparse prende il nome della stagione', visti.join(' | '));
const conti = await pagina.$$eval('.costellazione', (g) => g.map((x) => x.querySelectorAll('.stella').length));
controlla(conti.join() === '1,13,13,4,8,2', 'ogni costellazione ha le sue foto', conti.join());
controlla(visti.at(-1) === attesi.at(-1), 'le foto senza data di scatto prendono la data del file');
controlla(await scelte() === 0, 'con una cartella nuova la scelta ricomincia da capo');
controlla((await pagina.locator('#testata-conto').textContent()).startsWith('41 foto della cartella «Tante», in 6 costellazioni.'), 'il conto cambia con la cartella');
const sovrapposte = await pagina.evaluate(() => {
  const r = [...document.querySelectorAll('.stella')].map((s) => s.getBoundingClientRect());
  let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) if (Math.hypot(r[i].x - r[j].x, r[i].y - r[j].y) < 14) n++;
  return n;
});
controlla(sovrapposte === 0, 'nessuna stella sta sopra un\'altra');

// 6b. Col mouse, un riquadro trascinato sul cielo sceglie le stelle che ci stanno dentro (versione 1.2)
const zona = await pagina.evaluate(() => {
  const g = [...document.querySelectorAll('.costellazione')].find((x) => x.querySelectorAll('.stella').length === 13);
  g.scrollIntoView({ block: 'center' });
  const r = [...g.querySelectorAll('.stella')].map((s) => s.getBoundingClientRect());
  const x0 = Math.min(...r.map((q) => q.left)) - 6, y0 = Math.min(...r.map((q) => q.top)) - 6;
  const x1 = Math.max(...r.map((q) => q.right)) + 6, y1 = Math.max(...r.map((q) => q.bottom)) + 6;
  // un punto di partenza sul cielo vuoto, vicino all'angolo in alto a sinistra
  let sx = x0, sy = y0;
  for (let k = 0; k < 40; k++) { const e = document.elementFromPoint(sx, sy); if (e && e.closest('#firmamento') && !e.closest('.stella, button, input')) break; sx -= 3; sy -= 3; }
  const dentro = [...document.querySelectorAll('.stella')].filter((s) => { const q = s.getBoundingClientRect(), cx = q.left + q.width / 2, cy = q.top + q.height / 2; return cx >= sx && cx <= x1 && cy >= sy && cy <= y1; }).length;
  return { sx, sy, x1, y1, dentro };
});
const trascinaRiquadro = async () => {
  await pagina.mouse.move(zona.sx, zona.sy);
  await pagina.mouse.down();
  for (let k = 1; k <= 8; k++) await pagina.mouse.move(zona.sx + ((zona.x1 - zona.sx) * k) / 8, zona.sy + ((zona.y1 - zona.sy) * k) / 8);
  const visto = await pagina.evaluate(() => ({ riquadro: !!document.querySelector('.riquadro-scelta'), accese: document.querySelectorAll('.stella.nel-riquadro').length }));
  await pagina.mouse.up();
  return visto;
};
let visto = await trascinaRiquadro();
controlla(visto.riquadro && visto.accese === zona.dentro, 'trascinando, si vede il riquadro e si accendono le stelle che ci stanno dentro', `${visto.accese} su ${zona.dentro}`);
controlla(await scelte() === zona.dentro && zona.dentro >= 13, 'lasciando il mouse, quelle stelle sono scelte', `${await scelte()}`);
controlla(!(await pagina.evaluate(() => document.querySelector('.riquadro-scelta'))), 'poi il riquadro sparisce');
await pagina.waitForTimeout(150);
const annuncioRiquadro = await pagina.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((n) => n.textContent).join(' | '));
controlla(/Scelte \d+ stelle\. Hai scelto \d+ foto\./.test(annuncioRiquadro), 'il lettore di schermo sente quante stelle sono state scelte', annuncioRiquadro);
visto = await trascinaRiquadro();
controlla(await scelte() === 0, 'un altro riquadro sulle stesse stelle le toglie');
await pagina.mouse.click(zona.sx, zona.sy);
controlla(await scelte() === 0, 'un clic sul cielo vuoto non sceglie niente');

// 7. Una cartella senza foto, e chi annulla
await pagina.evaluate(() => { window.__cartella = ''; });
await pagina.click('#cmd-altra-cartella');
await pagina.waitForTimeout(200);
controlla(await pagina.locator('#volta').isVisible() && (await nomi()).length === 6, 'chi annulla la scelta della cartella resta dov\'era');
await pagina.evaluate(() => { window.__cartella = 'Vuota'; });
await pagina.click('#cmd-altra-cartella');
await pagina.waitForSelector('#soglia:not([hidden])');
const nota = await pagina.locator('#soglia-nota').textContent();
controlla(nota.includes('non ho trovato foto'), 'una cartella senza foto lo dice con calma, e si può sceglierne un\'altra', nota);
// dalla soglia, chi annulla (o il browser che rifiuta la cartella) non resta senza risposta
await pagina.evaluate(() => { window.__cartella = ''; });
await pagina.click('#cmd-apri');
await pagina.waitForFunction(() => /Nessuna cartella aperta/.test(document.getElementById('soglia-nota').textContent));
controlla(await pagina.isVisible('#cmd-scegli-foto'), 'se la cartella non si apre, l\'app lo dice e offre «Scegli le foto»');
controlla(await pagina.isVisible('#cmd-apri-altro'), 'e offre anche di aprire la stessa cartella in un altro modo');
{
  // l'altro modo: la finestra del browser per caricare una cartella (le foto restano sul computer)
  const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'phoenix-altro-'));
  const fotoDir = join(dir, 'Vacanze');
  (await import('node:fs')).mkdirSync(fotoDir);
  const png = await pagina.evaluate(() => [0, 1, 2].map((k) => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d'); g.fillStyle = ['#c44', '#4a4', '#44c'][k]; g.fillRect(0, 0, 64, 48); return c.toDataURL('image/png').split(',')[1]; }));
  png.forEach((b, k) => writeFileSync(join(fotoDir, `foto-${k}.png`), Buffer.from(b, 'base64')));
  const [scelta] = await Promise.all([pagina.waitForEvent('filechooser'), pagina.click('#cmd-apri-altro')]);
  await scelta.setFiles(fotoDir);
  await pagina.waitForSelector('#volta:not([hidden])');
  const conto = await pagina.locator('#volta').textContent();
  controlla(/3 foto della cartella «Vacanze»/.test(conto), 'con l\'altro modo la cartella si apre e le foto si vedono', conto.slice(0, 80));
  rmSync(dir, { recursive: true, force: true });
}
await pagina.evaluate(() => { window.__cartella = 'Vuota'; });
await pagina.click('#cmd-altra-cartella');
await pagina.waitForSelector('#soglia:not([hidden])');
// e se il browser dà un errore, si dice con la versione e il nome dell'errore
await pagina.evaluate(() => { window.__cartella = 'Non c\'è'; });
await pagina.click('#cmd-apri');
await pagina.waitForFunction(() => /Non sono riuscito ad aprire la cartella/.test(document.getElementById('soglia-nota').textContent));
const notaErrore = await pagina.locator('#soglia-nota').textContent();
controlla(/Phoenix NeoCollage \d+\.\d+\.\d+, NotFoundError/.test(notaErrore), 'un errore del browser si dice con la versione e il suo nome', notaErrore);

// 8. Si legge bene, rispetta il movimento ridotto, sta in una finestra stretta
await pagina.evaluate(() => { window.__cartella = 'Prova'; });
await pagina.click('#cmd-apri');
await pagina.waitForSelector('#volta:not([hidden])');
await pagina.click('.costellazione[data-id="0"] .nome-costellazione');
const contrasti = await pagina.evaluate(() => {
  const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = (c) => { const v = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  // Il fondo vero: i fondi trasparenti si sommano, dal più lontano al più vicino, sopra la brace
  const fondo = (e) => {
    const strati = [];
    for (; e; e = e.parentElement) {
      const c = getComputedStyle(e).backgroundColor.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 0];
      const a = c.length > 3 ? c[3] : 1;
      if (a > 0) strati.push([c[0], c[1], c[2], a]);
      if (a === 1) break;
    }
    let r = [26, 20, 18];
    for (const [cr, cv, cb, a] of strati.reverse()) r = [cr * a + r[0] * (1 - a), cv * a + r[1] * (1 - a), cb * a + r[2] * (1 - a)];
    return `rgb(${r.join(', ')})`;
  };
  return [...document.querySelectorAll('#volta h1, #volta p, #volta button:not(.stella):not(.cambia-nome), .nome-testo, .nome-conto')].filter((e) => e.offsetParent).map((e) => {
    const a = lum(getComputedStyle(e).color), b = lum(fondo(e));
    return { testo: e.textContent.trim().slice(0, 30), rapporto: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
  });
});
const peggiore = contrasti.reduce((a, b) => (a.rapporto < b.rapporto ? a : b));
controlla(peggiore.rapporto >= 4.5, 'ogni testo del cielo ha un contrasto di almeno 4,5 a 1', `il più debole: «${peggiore.testo}», ${peggiore.rapporto.toFixed(1)} a 1`);
const animate = () => pagina.evaluate(() => document.getAnimations().length);
controlla(await animate() > 0, 'di solito le stelle brillano');
await pagina.emulateMedia({ reducedMotion: 'reduce' });
controlla(await animate() === 0, 'con meno movimento le stelle stanno ferme');
await pagina.emulateMedia({ reducedMotion: 'no-preference' });
await pagina.setViewportSize({ width: 380, height: 700 });
await pagina.waitForTimeout(300);
const stretta = await pagina.evaluate(() => [...document.querySelectorAll('#volta *, .piede *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg') && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.tagName));
controlla(stretta.length === 0, 'in una finestra stretta tutto resta dentro lo schermo', stretta.slice(0, 5).join(', '));
const coperte = await pagina.evaluate(() => {
  const info = document.getElementById('cmd-info').getBoundingClientRect();
  return [...document.querySelectorAll('#scelta-testo, #cmd-togli-scelta')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !(r.right <= info.left || r.left >= info.right || r.bottom <= info.top || r.top >= info.bottom); }).length;
});
controlla(coperte === 0, '«Informazioni» non copre la barra della scelta');
await pagina.setViewportSize({ width: 1280, height: 800 });

// 9. Le foto restano come erano
const dopo = await impronte();
controlla(JSON.stringify(prima) === JSON.stringify(dopo), 'nessun file della cartella è stato toccato');
controlla(errori.length === 0, 'nessun errore nella console', errori.join(' | '));
controlla(fuori.length === 0, 'nessuna richiesta è uscita dal computer', fuori.join(', '));
console.log(`\nTempi: 15 foto in ${tempoProva} ms, 41 foto in ${tempoTante} ms.`);

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non riusciti.` : '\nTutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
