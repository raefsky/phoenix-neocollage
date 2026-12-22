// Prova della bottega, tappa B1: il fermaglio, togli e rimetti.
//   node strumenti/prova-bottega.mjs [cartella-immagini]
// Prima i calcoli da soli (i tagli ritrovati, le foto ferme, togliere e rimettere), poi la bottega nell'app.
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

// ---------- I calcoli da soli ----------
const sorgente = readFileSync(new URL('../src/js/90-disposizione.js', import.meta.url), 'utf8');
const M = new Function(`${sorgente}; return { componiCollage, alberoDaTessere, disponiAlbero, componiConFermi, senzaFoglia, conFoglia, tessereDaAlbero, generatore };`)();
const elementi = (n) => Array.from({ length: n }, (_, i) => ({
  id: i, w: 4000, h: [3000, 2250, 4000, 5000][i % 4], ruolo: i === 0 ? 'protagonista' : i < 3 ? 'comprimaria' : 'coro',
  parte: null, sguardo: null, giorno: i % 3, colore: [i * 20, 100, 200 - i * 10], ricchezza: (i % 5) / 5, tempo: i,
}));
// il foglio è coperto tutto, una volta sola: l'area somma a 1 e nessuna tessera ne copre un'altra
const coperto = (tessere) => {
  const area = tessere.reduce((s, t) => s + t.w * t.h, 0);
  let sopra = 0;
  for (const a of tessere) for (const b of tessere) if (a !== b) sopra += Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return Math.abs(area - 1) < 1e-6 && sopra < 1e-9;
};
const uguale = (a, b) => ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 1e-9);

let ritrovati = 0, prove = 0;
for (const seme of [1, 2, 3, 4, 5, 6]) {
  const c = M.componiCollage(elementi(10), { proporzione: 1.5, seme });
  const albero = M.alberoDaTessere(c.tessere), posti = albero && M.disponiAlbero(albero);
  prove++;
  if (posti && c.tessere.every((t) => uguale(t, posti.get(t.id)))) ritrovati++;
}
controlla(ritrovati === prove, 'dalle tessere si ritrovano i tagli del collage', `${ritrovati} su ${prove}`);

let ferme = 0, coperti = 0, diversi = 0, giri = 0;
for (const seme of [11, 12, 13, 14, 15, 16, 17, 18]) {
  const el = elementi(9), c = M.componiCollage(el, { proporzione: 1.5, seme });
  const caso = M.generatore(seme);
  const fermi = new Set([Math.floor(caso() * 9), Math.floor(caso() * 9)]);
  const n = M.componiConFermi(el, { proporzione: 1.5, seme: seme + 100 }, c.tessere, fermi);
  giri++;
  if ([...fermi].every((id) => uguale(c.tessere.find((t) => t.id === id), n.tessere.find((t) => t.id === id)))) ferme++;
  if (n.tessere.length === 9 && coperto(n.tessere)) coperti++;
  if (n.tessere.some((t) => !fermi.has(t.id) && !uguale(t, c.tessere.find((x) => x.id === t.id)))) diversi++;
}
controlla(ferme === giri, 'le foto ferme restano esattamente al loro posto', `${ferme} su ${giri}`);
controlla(coperti === giri, 'il nuovo collage copre tutto il foglio, senza buchi né sovrapposizioni', `${coperti} su ${giri}`);
controlla(diversi === giri, 'le altre foto cambiano posto', `${diversi} su ${giri}`);
{
  // con poche foto libere i posti in più si chiudono, e il foglio resta coperto
  const el = elementi(4), c = M.componiCollage(el, { proporzione: 1.5, seme: 5 });
  const n = M.componiConFermi(el, { proporzione: 1.5, seme: 77 }, c.tessere, new Set([1, 2, 3]));
  controlla(n.tessere.length === 4 && coperto(n.tessere), 'con una sola foto libera il foglio resta coperto');
}
{
  const el = elementi(8), c = M.componiCollage(el, { proporzione: 1.5, seme: 9 });
  const albero = M.alberoDaTessere(c.tessere);
  const senza = M.tessereDaAlbero(M.senzaFoglia(albero, 5), el.filter((e) => e.id !== 5), 1.5);
  controlla(senza.length === 7 && coperto(senza), 'togliendo una foto, le vicine prendono il suo posto');
  const toccate = senza.filter((t) => !uguale(t, c.tessere.find((x) => x.id === t.id))).length;
  controlla(toccate >= 1 && toccate <= 4, 'e cambiano solo le vicine', `${toccate} foto cambiate`);
  const di_nuovo = M.tessereDaAlbero(M.conFoglia(M.senzaFoglia(albero, 5), 5, new Set(), 1.5), el, 1.5);
  controlla(di_nuovo.length === 8 && coperto(di_nuovo), 'rimettendola, entra nel posto più grande e il foglio resta coperto');
  const fermo = M.tessereDaAlbero(M.conFoglia(M.senzaFoglia(albero, 5), 5, new Set([0]), 1.5), el, 1.5);
  controlla(uguale(fermo.find((t) => t.id === 0), senza.find((t) => t.id === 0)), 'rimettendola, una foto ferma non si divide');
}

// ---------- Nell'app ----------
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: immagini ? 2 : 1 });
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
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await app.waitForTimeout(150);
};
const tessere = () => app.$$eval('.tessera', (l) => l.map((li) => ({ id: li.dataset.foto, nome: li.getAttribute('aria-label'), ferma: li.classList.contains('ferma'), x: parseFloat(li.style.left), y: parseFloat(li.style.top), w: parseFloat(li.style.width), h: parseFloat(li.style.height), perche: li.querySelector('span').textContent })));
const annuncio = () => app.locator('#annuncio').textContent();
const vicino = (a, b) => ['x', 'y', 'w', 'h'].every((k) => Math.abs(a[k] - b[k]) < 0.01);
const copertoApp = (l) => Math.abs(l.reduce((s, t) => s + t.w * t.h, 0) - 10000) < 1;

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();

const prima = await tessere();
const protagonista = prima.find((t) => /^La protagonista/.test(t.perche));
const scelta = prima.find((t) => t !== protagonista);
// Il menu dei ritocchi
await app.click(`.tessera[data-foto="${scelta.id}"]`);
controlla(await app.isVisible('#ritocco'), 'un clic su una foto apre il menu dei ritocchi');
controlla(await app.textContent('#ritocco-titolo') === scelta.nome, 'il menu dice di quale foto si tratta', scelta.nome);
controlla(await app.evaluate(() => document.activeElement.id) === 'cmd-ferma', 'il fuoco va al primo tasto del menu');
await app.click('#cmd-ferma');
await app.waitForTimeout(150);
controlla(await app.textContent('#cmd-ferma') === 'Togli il fermaglio', '«Ferma qui» mette il fermaglio, e il tasto ora lo toglie');
controlla((await tessere()).find((t) => t.id === scelta.id).ferma, 'sulla foto si vede il fermaglio');
controlla(/è ferma/.test(await annuncio()), 'il lettore di schermo sente che la foto è ferma', await annuncio());
controlla(/È ferma con il fermaglio/.test((await tessere()).find((t) => t.id === scelta.id).perche), 'il perché della foto dice che è ferma');
await app.keyboard.press('Escape');
controlla(await app.isHidden('#ritocco') && await app.evaluate(() => document.activeElement.dataset.foto) === scelta.id, 'Esc chiude il menu e il fuoco torna alla foto');
if (immagini) { await app.click(`.tessera[data-foto="${scelta.id}"]`); await app.locator('#fiamma').screenshot({ path: `${immagini}/b1-menu.png` }); await app.keyboard.press('Escape'); }

// Un'altra fiamma: la foto ferma resta, le altre cambiano
for (let k = 0; k < 2; k++) {
  await app.click('#cmd-altra-fiamma');
  await disegnato();
}
const dopo = await tessere();
controlla(vicino(dopo.find((t) => t.id === scelta.id), scelta), '«Un\'altra fiamma» lascia la foto ferma al suo posto, della sua misura');
controlla(dopo.some((t) => t.id !== scelta.id && !vicino(t, prima.find((x) => x.id === t.id))), 'e rifà il resto del collage');
controlla(copertoApp(dopo), 'il foglio resta coperto tutto');
if (immagini) { await app.mouse.move(5, 5); await app.locator('#foglio').screenshot({ path: `${immagini}/b1-ferma.png` }); }
// cambiando il formato, la foto ferma resta nello stesso posto del foglio
await app.click('#cmd-opzioni');
await disegnato();
const primaFormato = (await tessere()).find((t) => t.id === scelta.id);
await app.selectOption('#op-formato', '1:1');
await disegnato();
controlla(vicino((await tessere()).find((t) => t.id === scelta.id), primaFormato), 'cambiando formato, la foto ferma resta nello stesso posto del foglio');
await app.selectOption('#op-formato', '3:2');
await disegnato();
await app.click('#cmd-chiudi-opzioni');
await disegnato();

// La protagonista non si toglie
await app.click(`.tessera[data-foto="${protagonista.id}"]`);
controlla(await app.isDisabled('#cmd-togli') && /protagonista resta/.test(await app.textContent('#ritocco-nota')), 'la protagonista non si toglie, e il menu dice perché', await app.textContent('#ritocco-nota'));
await app.click('#cmd-chiudi-ritocco');

// Togliere, con la tastiera
const ora = await tessere();
const via = ora.find((t) => t.id !== protagonista.id && t.id !== scelta.id);
await app.focus(`.tessera[data-foto="${via.id}"]`);
await app.keyboard.press('Enter');
controlla(await app.isVisible('#ritocco'), 'con Invio sulla foto si apre il menu');
await app.click('#cmd-togli');
await disegnato();
const senza = await tessere();
controlla(senza.length === ora.length - 1 && !senza.some((t) => t.id === via.id), '«Togli dal collage» toglie la foto');
controlla(copertoApp(senza), 'il suo posto va alle vicine: il foglio resta coperto');
controlla(/Ho tolto «/.test(await app.textContent('#fiamma-stato')), 'sotto il foglio si dice che la foto è stata tolta', await app.textContent('#fiamma-stato'));
controlla(await app.isVisible('#cmd-rimetti'), 'compare «Rimetti una foto»');
// un'altra fiamma non la riporta
await app.click('#cmd-altra-fiamma');
await disegnato();
controlla(!(await tessere()).some((t) => t.id === via.id), '«Un\'altra fiamma» non riporta la foto tolta');
// Rimettere
await app.click('#cmd-rimetti');
controlla(await app.isVisible('#pannello-rimetti') && await app.getAttribute('#cmd-rimetti', 'aria-expanded') === 'true', '«Rimetti una foto» apre l\'elenco delle foto tolte');
controlla(await app.textContent('#rimetti-elenco button') === via.nome, 'nell\'elenco c\'è la foto tolta', via.nome);
await app.click('#rimetti-elenco button');
await disegnato();
const di_nuovo = await tessere();
controlla(di_nuovo.length === ora.length && di_nuovo.some((t) => t.id === via.id), 'la foto torna nel collage');
controlla(copertoApp(di_nuovo), 'e il foglio resta coperto');
controlla(await app.isHidden('#cmd-rimetti'), 'senza foto tolte, «Rimetti una foto» sparisce');
controlla(/Ho rimesso «/.test(await app.textContent('#fiamma-stato')), 'sotto il foglio si dice che la foto è tornata');

// Il progetto ricorda la bottega
await app.click(`.tessera[data-foto="${via.id}"]`);
await app.click('#cmd-togli');
await disegnato();
await app.click('#cmd-salva');
await app.waitForFunction(() => document.getElementById('foglio').dataset.salvato);
const salvato = await app.evaluate(async () => {
  const d = await (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
  return JSON.parse(await (await (await d.getFileHandle('Phoenix.phoenix')).getFile()).text());
});
controlla(salvato.bottega?.fermi?.length === 1 && salvato.bottega?.tolte?.length === 1, 'il progetto ricorda la foto ferma e quella tolta', JSON.stringify(salvato.bottega));

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
