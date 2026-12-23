// Prova della tappa 3: la cenere.
//   node strumenti/prova-cenere.mjs
// Le foto scelte nel cielo cadono e diventano braci. Un clic spegne una brace, passare sopra a una
// brace spenta la riaccende. Al massimo 30 braci accese, con il suggerimento «equilibrato» o «ricco».
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva, scriviFoto, SCENE } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
const fuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  fuori.push(route.request().url());
  return route.abort();
});
// In questa prova l'occhio è spento: le sue scelte si provano in prova-occhio e prova-gerarchia.
await contesto.route('**/motore/motore.js', (r) => r.fulfill({ contentType: 'text/javascript', body: '// occhio spento' }));
await contesto.route('**/modelli/*', (r) => r.fulfill({ contentType: 'application/json', body: '{}' }));
const pagina = await contesto.newPage();
const errori = [];
pagina.on('pageerror', (e) => errori.push(e.message));
pagina.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await pagina.addInitScript(() => {
  window.__cartella = 'Prova';
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(window.__cartella);
});
await pagina.goto(url);
await pagina.evaluate(() => document.fonts.ready);
await scriviFotoProva(pagina, 'Prova');
// Quaranta foto in quattro giornate, per il limite di 30
const tante = [];
for (let i = 0; i < 40; i++) tante.push({ nome: `foto ${String(i + 1).padStart(2, '0')}.jpg`, scena: SCENE[i % SCENE.length], w: 400, h: i % 3 ? 300 : 400, data: `2026:0${3 + Math.floor(i / 10)}:0${1 + (i % 9)} 1${i % 10}:00:00` });
await scriviFoto(pagina, 'Quaranta', tante);

const accese = () => pagina.locator('.brace[aria-pressed="true"]').count();
const spente = () => pagina.locator('.brace.spenta').count();
const conto = () => pagina.locator('#misura-conto').textContent();
const avviso = () => pagina.locator('#misura-avviso').textContent();
const annuncio = () => pagina.locator('#annuncio').textContent();
const brace = (i) => pagina.locator('.brace').nth(i);
// Un clic su una brace accesa la spegne dopo un attimo (per riconoscere il doppio clic):
// si aspetta anche che il clic dopo non conti come secondo clic
const clic = async (bersaglio) => { await bersaglio.click(); await pagina.waitForTimeout(600); };
const finita = () => pagina.waitForFunction(() => document.getAnimations().filter((a) => a.effect?.target?.classList?.contains('brace') && a.playState === 'running' && a.effect.getTiming().iterations !== Infinity).length === 0);

// 1. Dal cielo alla cenere
await pagina.click('#cmd-apri');
await pagina.waitForSelector('#volta:not([hidden])');
controlla(await pagina.locator('#cmd-cadere').isHidden(), 'senza foto scelte non si può far cadere niente');
await pagina.click('.costellazione[data-id="0"] .stella >> nth=0');
controlla(await pagina.locator('#cmd-cadere').isHidden() && (await pagina.locator('#scelta-testo').textContent()).includes('almeno due'), 'con una foto sola si dice che ne servono almeno due');
await pagina.click('#cmd-togli-scelta');
await pagina.click('.costellazione[data-id="0"] .nome-costellazione');
await pagina.click('.costellazione[data-id="2"] .nome-costellazione');
controlla(await pagina.locator('#cmd-cadere').isVisible(), 'con due o più foto compare «Fai cadere le braci»');
await pagina.click('#cmd-cadere');
await pagina.waitForSelector('#cenere:not([hidden])');
controlla(await pagina.locator('#volta').isHidden(), 'il cielo lascia il posto alla cenere');
const inCaduta = await pagina.evaluate(() => document.getAnimations().filter((a) => a.effect?.target?.classList?.contains('brace')).length);
controlla(inCaduta >= 10, 'le stelle cadono e diventano braci, ognuna con il suo movimento', `${inCaduta} animazioni`);
await finita();
await pagina.waitForTimeout(700);
controlla(await pagina.locator('.brace').count() === 10 && await accese() === 10, 'dieci foto scelte, dieci braci accese');
controlla((await conto()).startsWith('10 braci accese su 10. Equilibrato'), 'la misura dice quante e che collage ne nasce', await conto());
controlla((await annuncio()).includes('10 accese su 10'), 'il lettore di schermo sente che le foto sono diventate braci', await annuncio());
controlla(await pagina.evaluate(() => document.activeElement.id === 'titolo-cenere'), 'il fuoco va sul titolo «La cenere»');
const proporzioni = await pagina.$$eval('.brace', (b) => b.map((x) => { const i = x.querySelector('img'); return Math.abs(x.offsetWidth / x.offsetHeight - i.naturalWidth / i.naturalHeight); }));
controlla(proporzioni.every((d) => d < 0.03), 'ogni brace ha la forma della sua foto, senza deformarla');
const sovrapposte = await pagina.evaluate(() => {
  const r = [...document.querySelectorAll('.brace')].map((b) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight }));
  let n = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], c = r[j]; if (a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h) n++; }
  return n;
});
controlla(sovrapposte === 0, 'nessuna brace sta sopra un\'altra');
const dentro = await pagina.evaluate(() => [...document.querySelectorAll('.brace')].every((b) => { const r = b.getBoundingClientRect(), f = document.getElementById('focolare').getBoundingClientRect(); return r.left >= f.left && r.right <= f.right && r.top >= f.top && r.bottom <= f.bottom; }));
controlla(dentro, 'dieci braci stanno tutte nella finestra, senza scorrere');

// 2. Spegnere e riaccendere con il mouse
await clic(brace(3));
controlla(await accese() === 9 && await spente() === 1, 'un clic spegne una brace');
controlla((await conto()).startsWith('9 braci accese su 10'), 'la misura scende a 9');
await pagina.waitForTimeout(600);
controlla(await accese() === 9, 'finché il mouse resta sopra, la brace appena spenta non si riaccende');
await pagina.mouse.move(5, 300);
await brace(3).hover();
await pagina.waitForTimeout(100);
controlla(await accese() === 9, 'un passaggio veloce non basta a riaccenderla');
await pagina.waitForTimeout(450);
controlla(await accese() === 10, 'fermandosi sopra una brace spenta, la si riaccende');
await pagina.mouse.move(5, 300);
await clic(brace(5)); await pagina.mouse.move(5, 300);
await clic(brace(5));
controlla(await accese() === 10, 'anche un clic su una brace spenta la riaccende');

// 3. Con la tastiera
await pagina.click('#titolo-cenere');
let arrivato = false;
for (let i = 0; i < 8 && !arrivato; i++) { await pagina.keyboard.press('Tab'); arrivato = await pagina.evaluate(() => document.activeElement.classList.contains('brace')); }
controlla(arrivato, 'con Tab si arriva alle braci');
controlla(await pagina.$$eval('.brace', (b) => b.filter((x) => x.tabIndex === 0).length) === 1, 'tutte le braci sono una sola fermata di Tab');
await pagina.keyboard.press('ArrowRight');
await pagina.keyboard.press('Enter');
controlla(await accese() === 9 && await pagina.evaluate(() => document.activeElement === document.querySelectorAll('.brace')[1] && document.activeElement.getAttribute('aria-pressed') === 'false'), 'la freccia porta alla brace dopo, Invio la spegne');
await pagina.keyboard.press('ArrowDown');
const giu = await pagina.evaluate(() => [...document.querySelectorAll('.brace')].indexOf(document.activeElement));
const colonne = await pagina.evaluate(() => { const b = [...document.querySelectorAll('.brace')]; const y = b[0].offsetTop; return b.filter((x) => Math.abs(x.offsetTop - y) < x.offsetHeight / 2).length; });
controlla(giu === 1 + colonne, 'la freccia in giù porta alla brace della riga sotto', `${giu}, ${colonne} colonne`);
await pagina.keyboard.press('ArrowUp');
await pagina.keyboard.press('Space');
controlla(await accese() === 10, 'Spazio la riaccende');
await pagina.waitForTimeout(80);
controlla((await annuncio()).startsWith('10 braci accese su 10'), 'il lettore di schermo sente la misura nuova', await annuncio());

// 4. Tornare al cielo e ricadere: le braci spente restano spente
await clic(brace(0));
await clic(brace(7));
await pagina.mouse.move(5, 300);
const spenteNomi = await pagina.$$eval('.brace.spenta', (b) => b.map((x) => x.getAttribute('aria-label')).sort());
await pagina.click('#cmd-torna-cielo');
await pagina.waitForSelector('#volta:not([hidden])');
controlla(await pagina.locator('.stella[aria-pressed="true"]').count() === 10, 'tornando al cielo la scelta è quella di prima');
controlla(await pagina.evaluate(() => document.activeElement.id === 'cmd-cadere'), 'il fuoco torna su «Fai cadere le braci»');
await pagina.click('#cmd-cadere');
await pagina.waitForSelector('#cenere:not([hidden])');
await finita();
const ancoraSpente = await pagina.$$eval('.brace.spenta', (b) => b.map((x) => x.getAttribute('aria-label')).sort());
controlla(JSON.stringify(ancoraSpente) === JSON.stringify(spenteNomi), 'ricadendo, le braci spente restano spente', ancoraSpente.join(', '));
await pagina.click('#cmd-torna-cielo');

// 5. Più di 30 foto: al massimo 30 braci accese
await pagina.evaluate(() => { window.__cartella = 'Quaranta'; });
await pagina.click('#cmd-altra-cartella');
await pagina.waitForFunction(() => document.querySelectorAll('.stella').length === 40);
for (const n of await pagina.$$('.nome-costellazione')) await n.click();
controlla(await pagina.locator('.stella[aria-pressed="true"]').count() === 40, 'nel cielo si possono scegliere anche 40 foto');
await pagina.click('#cmd-cadere');
await pagina.waitForSelector('#cenere:not([hidden])');
await finita();
// più di 30: sceglie il setaccio (tappa S2), che dice quando ha finito
await pagina.waitForFunction(() => /Ne ho accese/.test(document.getElementById('misura-avviso').textContent), null, { timeout: 30000 });
await pagina.waitForTimeout(700);
controlla(await pagina.locator('.brace').count() === 40 && await accese() === 30 && await spente() === 10, 'cadono 40 braci, ma se ne accendono 30');
controlla((await avviso()).includes('al massimo 30'), 'si dice con calma perché', await avviso());
const date = await pagina.$$eval('.brace[aria-pressed="true"]', (b) => b.map((x) => x.getAttribute('aria-label')));
const numeri = date.map((n) => Number(/(\d+)/.exec(n)[1]));
controlla(Math.min(...numeri) <= 3 && Math.max(...numeri) >= 38, 'le 30 accese sono prese lungo tutto il tempo, dall\'inizio alla fine', `dalla ${Math.min(...numeri)} alla ${Math.max(...numeri)}`);
controlla((await conto()).includes('Ricco'), 'con 30 braci il collage è «ricco»', await conto());
const idSpenta = await pagina.locator('.brace.spenta').first().getAttribute('data-foto');
const primaSpenta = pagina.locator(`.brace[data-foto="${idSpenta}"]`);
await primaSpenta.hover();
await pagina.waitForTimeout(500);
controlla(await accese() === 30 && (await avviso()).includes('Spegnine una'), 'con 30 accese una brace spenta non si riaccende, e si dice cosa fare');
await pagina.mouse.move(5, 300);
await clic(pagina.locator('.brace[aria-pressed="true"]').first());
await pagina.mouse.move(5, 300);
await primaSpenta.hover();
await pagina.waitForTimeout(500);
controlla(await accese() === 30, 'spenta una, la nuova si riaccende', `${await accese()} accese`);
const fitte = await pagina.evaluate(() => {
  const b = [...document.querySelectorAll('.brace')], f = document.getElementById('focolare');
  return { dentro: f.scrollHeight <= f.clientHeight + 2, piccola: Math.min(...b.map((x) => Math.max(x.offsetWidth, x.offsetHeight))) };
});
controlla(fitte.dentro && fitte.piccola >= 60, 'quaranta braci stanno nella finestra, abbastanza grandi da riconoscere la foto', `lato minimo ${fitte.piccola} px`);
// Spegnere fino a 15 e a 4: la misura cambia giudizio
const spegniFino = async (n) => { while (await accese() > n) { await clic(pagina.locator('.brace[aria-pressed="true"]').first()); await pagina.mouse.move(5, 300); } };
await spegniFino(15);
controlla((await conto()).includes('Equilibrato'), 'con 15 braci il collage è «equilibrato»');
await spegniFino(4);
controlla((await conto()).includes('Poche foto'), 'con 4 braci si dice che saranno poche');
await spegniFino(1);
controlla((await conto()).startsWith('Una brace accesa') && (await conto()).includes('almeno due'), 'con una sola brace si dice che ne servono almeno due');
const segno = await pagina.evaluate(() => parseFloat(document.getElementById('misura-segno').style.left));
controlla(Math.abs(segno - 100 / 30) < 0.5, 'il segno sulla scala segue il conto');

// 6. Si legge bene, movimento ridotto, finestra stretta
const contrasti = await pagina.evaluate(() => {
  const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
  const lum = (c) => { const v = rgb(c).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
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
  return [...document.querySelectorAll('#cenere h1, #cenere p, #cenere button:not(.brace)')].filter((e) => e.offsetParent && e.textContent.trim()).map((e) => {
    const a = lum(getComputedStyle(e).color), b = lum(fondo(e));
    return { testo: e.textContent.trim().slice(0, 30), rapporto: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) };
  });
});
const peggiore = contrasti.reduce((a, b) => (a.rapporto < b.rapporto ? a : b));
controlla(peggiore.rapporto >= 4.5, 'ogni testo della cenere ha un contrasto di almeno 4,5 a 1', `il più debole: «${peggiore.testo}», ${peggiore.rapporto.toFixed(1)} a 1`);
controlla(await pagina.evaluate(() => document.getAnimations().length) > 0, 'di solito le braci ardono piano');
await pagina.emulateMedia({ reducedMotion: 'reduce' });
// le ultime scaglie di cenere, nate prima, finiscono di cadere
await pagina.waitForTimeout(1600);
const rimaste = await pagina.evaluate(() => document.getAnimations().map((a) => (a.animationName || a.transitionProperty || 'js') + ':' + (a.effect?.target?.className || '')));
controlla(rimaste.length === 0, 'con meno movimento le braci stanno ferme', rimaste.slice(0, 4).join(', '));
await pagina.click('#cmd-torna-cielo');
await pagina.click('#cmd-cadere');
await pagina.waitForSelector('#cenere:not([hidden])');
controlla(await pagina.evaluate(() => document.getAnimations().length) === 0, 'con meno movimento le foto non cadono: le braci compaiono subito');
await pagina.emulateMedia({ reducedMotion: 'no-preference' });
await pagina.setViewportSize({ width: 380, height: 700 });
await pagina.waitForTimeout(400);
const stretta = await pagina.evaluate(() => [...document.querySelectorAll('#cenere *, .piede *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.closest('svg') && !e.matches('.scintilla, .scaglia') && (r.left < -1 || r.right > innerWidth + 1); }).map((e) => e.className || e.tagName));
controlla(stretta.length === 0, 'in una finestra stretta tutto resta dentro lo schermo', stretta.slice(0, 5).join(', '));
await pagina.setViewportSize({ width: 1280, height: 800 });

controlla(errori.length === 0, 'nessun errore nella console', errori.join(' | '));
controlla(fuori.length === 0, 'nessuna richiesta è uscita dal computer', fuori.join(', '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non riusciti.` : '\nTutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
