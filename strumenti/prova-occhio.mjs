// Prova della tappa 4: l'occhio.
//   node strumenti/prova-occhio.mjs [cartella-immagini]
// Prima la pagina che confronta i due modelli (prototipi/occhio.html), poi l'occhio dentro l'app:
// le braci vengono guardate e descritte a parole, con volti, foto mosse e doppioni.
// Tutto deve avvenire sul computer, senza richieste verso l'esterno.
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
await pagina2.close();

// ---------- L'occhio nell'app ----------
const app = await contesto.newPage();
app.on('pageerror', (e) => errori.push(e.message));
app.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await app.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await app.evaluate(() => document.fonts.ready);
const statoOcchio = () => app.locator('#occhio-stato').textContent();
const descrizioni = () => app.$$eval('.brace', (el) => Object.fromEntries(el.map((b) => [b.getAttribute('aria-label').replace(/\.jpg$/, ''), document.getElementById(b.getAttribute('aria-describedby'))?.textContent || ''])));
async function dalCieloAllaCenere() {
  await app.click('#cmd-apri');
  await app.waitForSelector('#volta:not([hidden])');
  for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
  await app.click('#cmd-cadere');
}
await dalCieloAllaCenere();
controlla(/L'occhio (si prepara|guarda)/.test(await statoOcchio()), 'appena cadute le braci, l\'occhio comincia a guardarle', await statoOcchio());
const t0 = Date.now();
await app.waitForFunction(() => /tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 300000 });
controlla(true, 'l\'occhio guarda tutte le 15 braci', `${((Date.now() - t0) / 1000).toFixed(1)} s`);
const d = await descrizioni();
for (const [n, t] of Object.entries(d)) console.log(`     ${n}: ${t}`);
controlla(Object.values(d).every((t) => t.length > 20 && !/ancora/.test(t)), 'ogni brace ha la sua descrizione per i lettori di schermo');
controlla(/tre persone/.test(d['in tre sulla riva']) && /tre persone/.test(d['tutti insieme']), 'nei gruppi trova tre persone');
controlla(/una persona/.test(d['ombrellone']) && /una persona/.test(d['sul sentiero']), 'nei ritratti e sul sentiero trova una persona, anche vicino al bordo');
const senzaPersone = ['mare all\'alba', 'le cime', 'il prato', 'la torta', 'i colori', 'il faro'];
controlla(senzaPersone.every((n) => !/persona|persone/.test(d[n])), 'dove non ci sono persone non ne trova');
controlla(/mossa o sfocata/.test(d['mossa']) && Object.entries(d).filter(([, t]) => /mossa o sfocata/.test(t)).length === 1, 'riconosce la foto mossa, e solo quella');
controlla(/quasi uguale a «in tre sulla riva/.test(d['in tre sulla riva bis']) && /quasi uguale a «in tre sulla riva bis»/.test(d['in tre sulla riva']), 'riconosce le due foto quasi uguali, e dice quale è più nitida');
controlla(!/quasi uguale/.test(d['tutti insieme']), 'la stessa scena in un altro giorno non è un doppione');
controlla(/scura/.test(d['le luci']) && !/scura/.test(d['mare all\'alba']), 'dice quando una foto è scura');

// La nuvoletta: con il mouse e con la tastiera
await app.hover('.brace[aria-label="in tre sulla riva.jpg"]');
await app.waitForTimeout(450);
const nuvola = await app.locator('#sguardo').textContent();
controlla(await app.locator('#sguardo').isVisible() && /tre persone/.test(nuvola), 'passando sopra a una brace compare che cosa vede l\'occhio', nuvola);
const parte = await app.locator('.brace[aria-label="in tre sulla riva.jpg"] .parte').evaluate((p) => ({ visibile: getComputedStyle(p).opacity === '1', w: parseFloat(p.style.width) }));
controlla(parte.visibile && parte.w > 40, 'la parte importante si vede, e tiene insieme i tre visi', `${parte.w}%`);
const [sx, sy] = await app.locator('#sguardo').evaluate((s) => { const r = s.getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth, r.top >= 0 && r.bottom <= innerHeight]; });
controlla(sx && sy, 'la nuvoletta resta dentro la finestra');
await app.mouse.move(5, 5);
await app.waitForTimeout(100);
controlla(await app.locator('#sguardo').isHidden(), 'togliendo il mouse la nuvoletta sparisce');
await app.locator('.brace').first().focus();
await app.keyboard.press('ArrowRight');
await app.waitForTimeout(100);
controlla(await app.locator('#sguardo').isVisible() && /ombrellone/.test(await app.locator('#sguardo').textContent()), 'anche con la tastiera compare la nuvoletta della brace');
const contrasto = await app.locator('#sguardo').evaluate((s) => {
  const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map(Number).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const a = lum(getComputedStyle(s).color), b = lum('rgb(26, 20, 18)');
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
});
controlla(contrasto >= 4.5, 'il testo della nuvoletta si legge bene', contrasto.toFixed(1));
if (immagini) {
  await app.evaluate(() => document.activeElement.blur());
  await app.hover('.brace[aria-label="in tre sulla riva.jpg"]');
  await app.waitForTimeout(250);
  await app.screenshot({ path: `${immagini}/t4b-nuvoletta.png` });
}

// Tornando al cielo e di nuovo giù, l'occhio ricorda: niente da riguardare
await app.click('#cmd-torna-cielo');
await app.click('#cmd-cadere');
await app.waitForTimeout(300);
controlla(/tutte le braci/.test(await statoOcchio()), 'tornando alla cenere l\'occhio ricorda le foto già guardate', await statoOcchio());

// Il motore e i modelli si conservano per funzionare senza rete
const sw = await (await fetch(url + 'sw.js')).text();
controlla(['motore/motore.js', 'modelli/yunet-2023mar.bin', 'modelli/efficientnet-lite0.bin', 'modelli/efficientdet-lite0.bin'].every((f) => sw.includes(f)), 'il motore e i modelli sono tra i file dell\'app senza rete');

// Senza modelli: l'occhio lo dice e misura almeno nitidezza e luce
// (un contesto nuovo, perché il service worker dell'app ha già i modelli nel suo cassetto)
const contesto2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
await contesto2.route('**/*', (route) => {
  const u = new URL(route.request().url());
  if (u.hostname !== '127.0.0.1') { fuori.push(u.href); return route.abort(); }
  if (/\/modelli\/.*\.bin$/.test(u.pathname)) return route.abort();
  return route.continue();
});
const app2 = await contesto2.newPage();
await app2.goto(url);
await scriviFotoProva(app2, 'Prova');
app2.on('pageerror', (e) => errori.push(e.message));
await app2.addInitScript(() => {
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app2.reload();
await app2.click('#cmd-apri');
await app2.waitForSelector('#volta:not([hidden])');
await app2.click('.costellazione[data-id="1"] .nome-costellazione');
await app2.click('#cmd-cadere');
await app2.waitForFunction(() => /tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 120000 });
const stato2 = await app2.locator('#occhio-stato').textContent();
const mossa2 = await app2.locator('#sguardo-' + await app2.locator('.brace[aria-label="mossa.jpg"]').getAttribute('data-foto')).textContent();
controlla(/solo nitidezza e luce/.test(stato2) && /mossa o sfocata/.test(mossa2), 'senza i modelli l\'occhio lo dice, e trova comunque la foto mossa', stato2);
await contesto2.close();

// Meno movimento: la brace guardata non ha animazioni
await app.emulateMedia({ reducedMotion: 'reduce' });
await app.click('#cmd-torna-cielo');
await app.click('#cmd-togli-scelta');
await app.click('.costellazione[data-id="0"] .nome-costellazione');
await app.evaluate(() => { document.querySelector('.brace')?.classList.add('guardata'); });
await app.click('#cmd-cadere');
const animata = await app.evaluate(() => { const b = document.querySelector('.brace'); b.classList.add('guardata'); return getComputedStyle(b, '::after').animationName; });
controlla(animata === 'none', 'con meno movimento lo sguardo sulla brace non si muove', animata);
controlla(fuori.length === 0, 'nell\'app nessuna richiesta verso l\'esterno', fuori.join(', '));
controlla(errori.length === 0, 'nessun errore nell\'app', errori.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non sono riusciti.` : '\nTutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
