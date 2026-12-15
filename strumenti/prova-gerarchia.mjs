// Prova della tappa 5: la gerarchia.
//   node strumenti/prova-gerarchia.mjs [cartella-immagini]
// Quando l'occhio ha guardato le braci, l'app spegne le foto mosse e i doppioni,
// sceglie la protagonista, le comprimarie e il coro, e dice perché.
// Con un doppio clic (o il tasto P) si sceglie da sé la protagonista.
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
const fuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  fuori.push(route.request().url());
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

const brace = (nome) => app.locator(`.brace[aria-label="${nome}.jpg"]`);
const stato = () => app.locator('#occhio-stato').textContent();
const annuncio = () => app.locator('#annuncio').textContent();
const ruoli = () => app.$$eval('.brace', (el) => el.map((b) => ({
  nome: b.getAttribute('aria-label').replace(/\.jpg$/, ''),
  accesa: b.getAttribute('aria-pressed') === 'true',
  ruolo: b.classList.contains('protagonista') ? 'protagonista' : b.classList.contains('comprimaria') ? 'comprimaria' : b.getAttribute('aria-pressed') === 'true' ? 'coro' : 'spenta',
  lato: Math.sqrt(b.getBoundingClientRect().width * b.getBoundingClientRect().height),
  detto: document.getElementById(b.getAttribute('aria-describedby'))?.textContent || '',
})));
const protagonista = async () => (await ruoli()).filter((r) => r.ruolo === 'protagonista').map((r) => r.nome);
const aspetta = (ms) => app.waitForTimeout(ms);

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await aspetta(300);
controlla((await protagonista()).length === 0, 'finché l\'occhio guarda, nessuna protagonista');

await app.waitForFunction(() => /tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 300000 });
await aspetta(800);
let r = await ruoli();
for (const x of r) console.log(`     ${x.ruolo.padEnd(12)} ${Math.round(x.lato)} px  ${x.nome}: ${x.detto}`);
const di = (nome) => r.find((x) => x.nome === nome);

// Spente dall'occhio
const spente = r.filter((x) => !x.accesa).map((x) => x.nome).sort();
controlla(JSON.stringify(spente) === JSON.stringify(['in tre sulla riva bis', 'mossa', 'ombrellone']), 'l\'occhio spegne la foto mossa e i due doppioni meno nitidi', spente.join(', '));
controlla(/^L'ho spenta perché è mossa o sfocata\. Se la vuoi, riaccendila\./.test(di('mossa').detto), 'dice perché ha spento la foto mossa', di('mossa').detto);
controlla(/^L'ho spenta perché è quasi uguale a «in tre sulla riva»/.test(di('in tre sulla riva bis').detto), 'dice perché ha spento il doppione, e di quale foto è doppione');
controlla(r.filter((x) => !x.accesa).every((x) => (x.detto.match(/mossa o sfocata|quasi uguale/g) || []).length === 1), 'il motivo si dice una volta sola');

// Ruoli
const p = r.filter((x) => x.ruolo === 'protagonista'), c = r.filter((x) => x.ruolo === 'comprimaria'), coro = r.filter((x) => x.ruolo === 'coro');
controlla(p.length === 1, 'c\'è una sola protagonista', p.map((x) => x.nome).join(', '));
controlla(p[0]?.nome === 'tutti insieme', 'la protagonista è la foto di gruppo con tre persone, nitida', p[0]?.nome);
controlla(c.length === 3, 'con 12 braci accese le comprimarie sono tre', c.map((x) => x.nome).join(', '));
controlla(c.every((x) => /persona|persone/.test(x.detto.split('.')[0])), 'le comprimarie sono le foto con le persone');
const minimo = (l) => Math.min(...l.map((x) => x.lato)), massimo = (l) => Math.max(...l.map((x) => x.lato));
controlla(p[0].lato > massimo(c) && minimo(c) > massimo(coro), 'la grandezza della brace mostra la gerarchia', `${Math.round(p[0].lato)} > ${Math.round(minimo(c))}–${Math.round(massimo(c))} > ${Math.round(minimo(coro))}–${Math.round(massimo(coro))}`);
controlla(/^È la protagonista: tre persone/.test(p[0].detto), 'la protagonista dice perché è stata scelta', p[0].detto.split('.')[0]);
controlla(c.every((x) => /^È una comprimaria: /.test(x.detto)) && coro.every((x) => /^Fa parte del coro/.test(x.detto)), 'ogni brace accesa dice il suo ruolo');
controlla(/Ho spento 3 braci: una mossa e 2 quasi uguali ad altre più nitide\. La protagonista è «tutti insieme»\./.test(await stato()), 'la riga dell\'occhio riassume cosa ha fatto', await stato());
controlla(/La protagonista è «tutti insieme»/.test(await annuncio()), 'il riassunto viene letto anche dal lettore di schermo');
const misura = await app.locator('#misura-conto').textContent().catch(() => '');
if (misura) controlla(/12/.test(misura), 'il conto delle braci accese tiene conto di quelle spente dall\'occhio', misura);

if (immagini) {
  await app.mouse.move(5, 5);
  await aspetta(300);
  await app.screenshot({ path: `${immagini}/t5-gerarchia.png` });
  await app.hover('.brace.protagonista');
  await aspetta(450);
  await app.screenshot({ path: `${immagini}/t5-perche.png` });
}

// Soffiare forte: doppio clic
await app.mouse.move(5, 5);
await brace('il faro').dblclick();
await aspetta(800);
r = await ruoli();
controlla(JSON.stringify(await protagonista()) === '["il faro"]' && di('il faro').accesa, 'un doppio clic fa diventare protagonista una brace del coro, e la lascia accesa');
controlla(/^È la protagonista: l'hai scelta tu\./.test(di('il faro').detto), 'la protagonista scelta dice «l\'hai scelta tu»');
controlla(di('tutti insieme').ruolo === 'comprimaria', 'la vecchia protagonista diventa comprimaria');
controlla(/«il faro» ora è la protagonista/.test(await annuncio()), 'il cambio viene annunciato', await annuncio());
controlla(di('il faro').lato > massimo(r.filter((x) => x.nome !== 'il faro')), 'la nuova protagonista è la brace più grande');
if (immagini) { await app.mouse.move(5, 5); await aspetta(300); await app.screenshot({ path: `${immagini}/t5-soffio.png` }); }

// Doppio clic su una brace spenta: si riaccende e diventa protagonista
await brace('mossa').dblclick();
await aspetta(800);
r = await ruoli();
controlla(di('mossa').accesa && di('mossa').ruolo === 'protagonista', 'un doppio clic su una brace spenta la riaccende e la fa protagonista');
controlla(!/L'ho spenta/.test(di('mossa').detto), 'riaccesa, non dice più di averla spenta');

// Tasto P
await brace('le cime').focus();
await app.keyboard.press('p');
await aspetta(600);
controlla(JSON.stringify(await protagonista()) === '["le cime"]', 'con il tasto P la brace scelta diventa protagonista');

// Spegnere la protagonista: l'app ne sceglie un'altra
await app.mouse.move(5, 5);
await brace('le cime').click();
await aspetta(800);
r = await ruoli();
controlla(!di('le cime').accesa && JSON.stringify(await protagonista()) === '["tutti insieme"]', 'spegnendo la protagonista, l\'app torna alla sua scelta', (await protagonista()).join(', '));

// Riaccendere un doppione: resta acceso anche tornando alla cenere
await app.mouse.move(5, 5);
await brace('in tre sulla riva bis').hover();
await aspetta(600);
await app.mouse.move(5, 5);
controlla((await ruoli()).find((x) => x.nome === 'in tre sulla riva bis').accesa, 'passando sopra al doppione spento, si riaccende');
await app.click('#cmd-torna-cielo');
await app.click('#cmd-cadere');
await aspetta(900);
r = await ruoli();
controlla(di('in tre sulla riva bis').accesa && di('mossa').accesa && !di('le cime').accesa, 'tornando alla cenere, l\'occhio non rispegne le braci riaccese', r.filter((x) => !x.accesa).map((x) => x.nome).join(', '));

// Meno movimento
await app.emulateMedia({ reducedMotion: 'reduce' });
const movimento = await app.evaluate(() => { const b = document.querySelector('.brace'); const s = getComputedStyle(b); return `${s.transitionDuration} ${s.animationName}`; });
await brace('il prato').click();
await aspetta(400);
const movimento2 = await app.evaluate(() => { const b = document.querySelector('.brace'); const s = getComputedStyle(b); return `${s.transitionDuration} ${s.animationName}`; });
controlla(/^0s/.test(movimento2) && /^0s/.test(movimento) && /none$/.test(movimento), 'con meno movimento le braci cambiano grandezza senza scivolare', movimento2);

controlla(fuori.length === 0, 'nessuna richiesta verso l\'esterno', fuori.join(', '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `${falliti} controlli non riusciti.` : 'Tutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
