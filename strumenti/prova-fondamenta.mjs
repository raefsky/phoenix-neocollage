// Prova della tappa 1: le fondamenta.
//   node strumenti/prova-fondamenta.mjs
// L'app si monta, si apre senza errori, ha i suoi caratteri e la sua icona, si installa,
// funziona senza internet, si usa con la tastiera, si legge bene e rispetta chi chiede meno movimento.
// Poi scrive le foto di prova e controlla che siano giuste.
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servi } from './servi.mjs';
import { scriviFotoProva, FOTO_PROVA } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const radice = join(dirname(fileURLToPath(import.meta.url)), '..');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// 0. index.html e sw.js sono montati dai sorgenti di adesso
let montata = true;
try { execFileSync('node', [join(radice, 'strumenti/monta.mjs'), '--verifica'], { stdio: 'pipe' }); } catch { montata = false; }
controlla(montata, 'index.html e sw.js sono aggiornati rispetto ai sorgenti');

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
// Nessuna richiesta deve uscire dal computer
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
await pagina.goto(url);
await pagina.evaluate(() => document.fonts.ready);

// 1. La pagina
controlla(await pagina.title() === 'Phoenix NeoCollage', 'il titolo della pagina è «Phoenix NeoCollage»');
controlla(await pagina.locator('.soglia h1').textContent() === 'Phoenix NeoCollage', 'il nome si vede in grande');
controlla(await pagina.locator('.soglia-logo').evaluate((i) => i.complete && i.naturalWidth > 0), 'il logo si vede');
const caratteri = await pagina.evaluate(() => ({
  marcellus: document.fonts.check('400 20px Marcellus'),
  jost: document.fonts.check('400 20px Jost'),
  titolo: getComputedStyle(document.querySelector('.soglia h1')).fontFamily,
  frase: getComputedStyle(document.querySelector('.soglia-frase')).fontFamily,
}));
controlla(caratteri.marcellus && caratteri.titolo.startsWith('Marcellus'), 'il titolo è in Marcellus, caricato dall\'app', caratteri.titolo);
controlla(caratteri.jost && caratteri.frase.startsWith('Jost'), 'le frasi sono in Jost, caricato dall\'app', caratteri.frase);
const stelle = await pagina.evaluate(() => {
  const t = document.getElementById('cielo'); const d = t.getContext('2d').getImageData(0, 0, t.width, t.height).data;
  let accesi = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) accesi++;
  return accesi;
});
controlla(stelle > 200, 'il cielo ha le sue stelle', `${stelle} punti accesi`);

// 2. Si installa: il manifesto e le icone ci sono
const manifesto = await pagina.evaluate(async () => {
  const m = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
  const icone = await Promise.all(m.icons.map(async (i) => {
    const r = await fetch(i.src); const b = await createImageBitmap(await r.blob());
    return { src: i.src, ok: r.ok && `${b.width}x${b.height}` === i.sizes };
  }));
  return { nome: m.name, display: m.display, icone };
});
controlla(manifesto.nome === 'Phoenix NeoCollage' && manifesto.display === 'standalone', 'il manifesto dice nome e modo di aprirsi');
controlla(manifesto.icone.length === 3 && manifesto.icone.every((i) => i.ok), 'le tre icone del manifesto ci sono, della misura giusta');

// 3. Funziona senza internet
await pagina.evaluate(() => navigator.serviceWorker.ready);
await pagina.reload();
await pagina.waitForFunction(() => navigator.serviceWorker.controller);
await contesto.setOffline(true);
await pagina.reload();
await pagina.evaluate(() => document.fonts.ready);
const senzaRete = await pagina.evaluate(() => ({
  titolo: document.querySelector('.soglia h1')?.textContent,
  logo: document.querySelector('.soglia-logo')?.naturalWidth > 0,
  marcellus: document.fonts.check('400 20px Marcellus'),
}));
controlla(senzaRete.titolo === 'Phoenix NeoCollage' && senzaRete.logo && senzaRete.marcellus, 'senza internet l\'app si riapre uguale, con logo e caratteri');
await contesto.setOffline(false);

// 4. La scheda delle informazioni, solo con la tastiera
const fuoco = () => pagina.evaluate(() => document.activeElement?.id || '');
let arrivato = false;
for (let i = 0; i < 10 && !arrivato; i++) { await pagina.keyboard.press('Tab'); arrivato = (await fuoco()) === 'cmd-info'; }
controlla(arrivato, 'con Tab si arriva a «Informazioni»');
controlla(await pagina.evaluate(() => document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'), 'chi usa la tastiera vede dove si trova');
await pagina.keyboard.press('Enter');
const scheda = await pagina.evaluate(() => ({ aperta: document.getElementById('scheda-info').open, testo: document.getElementById('scheda-info').textContent }));
controlla(scheda.aperta, 'Invio apre la scheda');
controlla(/Versione \d+\.\d+\.\d+/.test(scheda.testo) && scheda.testo.includes('PolyForm Noncommercial') && scheda.testo.includes('SIL Open Font License') && scheda.testo.includes('restano sul tuo computer'),
  'la scheda dice versione, licenza, caratteri e che le foto restano sul computer');
await pagina.keyboard.press('Escape');
controlla(!(await pagina.evaluate(() => document.getElementById('scheda-info').open)) && (await fuoco()) === 'cmd-info', 'Esc chiude la scheda e si torna su «Informazioni»');

// 5. Si legge bene: contrasto di ogni testo sul suo sfondo, almeno 4,5 a 1
const contrasti = await pagina.evaluate(() => {
  const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = (c) => { const v = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const fondo = (e) => { for (; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (!/rgba\(.*, 0\)$/.test(b) && b !== 'transparent') return b; } return 'rgb(26, 20, 18)'; };
  document.getElementById('scheda-info').showModal();
  const r = [...document.querySelectorAll('h1, h2, h3, p, button')].map((e) => {
    const a = lum(getComputedStyle(e).color), b = lum(fondo(e));
    return { testo: e.textContent.trim().slice(0, 30), rapporto: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
  });
  document.getElementById('scheda-info').close();
  return r;
});
const peggiore = contrasti.reduce((a, b) => (a.rapporto < b.rapporto ? a : b));
controlla(peggiore.rapporto >= 4.5, 'ogni testo ha un contrasto di almeno 4,5 a 1', `il più debole: «${peggiore.testo}», ${peggiore.rapporto.toFixed(1)} a 1`);

// 6. Meno movimento: le stelle stanno ferme
const fotogramma = () => pagina.evaluate(() => document.getElementById('cielo').toDataURL());
const a1 = await fotogramma(); await pagina.waitForTimeout(400); const a2 = await fotogramma();
controlla(a1 !== a2, 'di solito le stelle brillano piano');
await pagina.emulateMedia({ reducedMotion: 'reduce' });
await pagina.waitForTimeout(100);
const b1 = await fotogramma(); await pagina.waitForTimeout(400); const b2 = await fotogramma();
controlla(b1 === b2, 'con meno movimento le stelle stanno ferme');
await pagina.emulateMedia({ reducedMotion: 'no-preference' });

// 7. Una finestra stretta: niente esce dallo schermo
await pagina.setViewportSize({ width: 380, height: 700 });
const stretta = await pagina.evaluate(() => {
  const fuori = [...document.querySelectorAll('h1, p, button, img')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth); });
  return fuori.map((e) => e.textContent.trim().slice(0, 20) || e.tagName);
});
controlla(stretta.length === 0, 'in una finestra stretta tutto resta dentro lo schermo', stretta.join(', '));
await pagina.setViewportSize({ width: 1280, height: 800 });

// 8. Le foto di prova
await scriviFotoProva(pagina, 'Prova');
const foto = await pagina.evaluate(async () => {
  const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  const leggiData = (b) => {
    const v = new DataView(b);
    if (v.getUint16(0) !== 0xffd8 || v.getUint16(2) !== 0xffe1) return null;
    const t = 12; const ifd0 = t + v.getUint32(t + 4, true);
    const exif = t + v.getUint32(ifd0 + 2 + 8, true);
    const pos = t + v.getUint32(exif + 2 + 8, true);
    return String.fromCharCode(...new Uint8Array(b, pos, 19));
  };
  const elenco = [];
  for await (const [nome, h] of cartella.entries()) {
    const f = await h.getFile(); const b = await f.arrayBuffer(); const img = await createImageBitmap(f);
    elenco.push({ nome, w: img.width, h: img.height, data: leggiData(b) });
  }
  return elenco;
});
const attese = new Map(FOTO_PROVA.map((f) => [f.nome, f]));
controlla(foto.length === FOTO_PROVA.length, `si scrivono ${FOTO_PROVA.length} foto di prova`, `${foto.length}`);
controlla(foto.every((f) => attese.get(f.nome)?.w === f.w && attese.get(f.nome)?.h === f.h), 'ogni foto ha la sua misura');
controlla(foto.every((f) => f.data === attese.get(f.nome)?.data), 'ogni foto ha la sua data di scatto, leggibile come quella di una fotocamera');
const forme = new Set(foto.map((f) => (f.w > f.h ? 'orizzontale' : f.w < f.h ? 'verticale' : 'quadrata')));
controlla(forme.size === 3, 'ci sono foto orizzontali, verticali e quadrate');
controlla(new Set(foto.map((f) => f.data.slice(0, 10))).size === 3, 'le foto sono di tre giornate diverse');

controlla(errori.length === 0, 'nessun errore nella console', errori.join(' | '));
controlla(fuori.length === 0, 'nessuna richiesta è uscita dal computer', fuori.join(', '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non riusciti.` : '\nTutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
