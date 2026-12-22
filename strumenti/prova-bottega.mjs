// Prova della bottega: tappa B1 (il fermaglio, togli e rimetti), B2 (spostare e ingrandire) e B3 (la parte importante).
//   node strumenti/prova-bottega.mjs [cartella-immagini]
// Prima i calcoli da soli (i tagli ritrovati, le foto ferme, togliere e rimettere), poi la bottega nell'app.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFotoProva } from './foto-prova.mjs';

const richiedi = createRequire(import.meta.url);
const { chromium } = richiedi('playwright');
// axe-core controlla l'accessibilità del menu e della finestra del cerchio; se non c'è, si salta e lo si dice
let percorsoAxe = process.env.AXE_CORE || '';
if (!percorsoAxe) { try { percorsoAxe = richiedi.resolve('axe-core/axe.min.js'); } catch { percorsoAxe = ''; } }
const immagini = process.argv[2];

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// ---------- I calcoli da soli ----------
const sorgente = readFileSync(new URL('../src/js/90-disposizione.js', import.meta.url), 'utf8');
const M = new Function(`${sorgente}; return { componiCollage, alberoDaTessere, disponiAlbero, componiConFermi, senzaFoglia, conFoglia, tessereDaAlbero, generatore, scambiaFoglie, cresciFoto, tagliDi, limitiTaglio };`)();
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

// B2: scambiare e cambiare misura
{
  const el = elementi(9).map((e, i) => ({ ...e, parte: i % 2 ? { x: 0.3, y: 0.25, w: 0.4, h: 0.5 } : null }));
  const c = M.componiCollage(el, { proporzione: 1.5, seme: 21 }), albero = M.alberoDaTessere(c.tessere);
  const prima = M.disponiAlbero(albero), dopo = M.disponiAlbero(M.scambiaFoglie(albero, 2, 6));
  controlla(uguale(dopo.get(2), prima.get(6)) && uguale(dopo.get(6), prima.get(2)) && [0, 1, 3, 4, 5, 7, 8].every((id) => uguale(dopo.get(id), prima.get(id))), 'scambiando due foto, ognuna prende il posto dell\'altra e le altre non si muovono');
  const area = (a, id) => { const p = M.disponiAlbero(a).get(id); return p.w * p.h; };
  let a = albero, passi = 0;
  for (; passi < 40; passi++) { const n = M.cresciFoto(a, 3, 1, el, 1.5, new Set()); if (!n) break; a = n; }
  const tess = M.tessereDaAlbero(a, el, 1.5);
  controlla(passi > 0 && passi < 40 && area(a, 3) > area(albero, 3) * 1.5, '«Ingrandisci» fa crescere una foto, fino a un limite', `${passi} passi, da ${area(albero, 3).toFixed(3)} a ${area(a, 3).toFixed(3)}`);
  controlla(coperto(tess), 'e il foglio resta coperto');
  const lati = tess.every((t) => Math.min(t.w * 1.5, t.h) >= Math.min(0.12, ...c.tessere.filter((x) => x.id === t.id).map((x) => Math.min(x.w * 1.5, x.h))) - 1e-9);
  controlla(lati, 'nessuna foto diventa più piccola del minimo');
  const intere = (ts) => new Map(ts.map((t) => [t.id, t.motivi.parteIntera !== false]));
  const i0 = intere(c.tessere), i1 = intere(tess);
  controlla([...i0].every(([id, v]) => !v || i1.get(id)), 'nessuna foto perde la sua parte importante');
  let b = albero;
  for (let k = 0; k < 60; k++) { const n = M.cresciFoto(b, 3, -1, el, 1.5, new Set()); if (!n) break; b = n; }
  controlla(area(b, 3) < area(albero, 3) && coperto(M.tessereDaAlbero(b, el, 1.5)), '«Rimpicciolisci» la fa più piccola, e il foglio resta coperto');
  const fermi = new Set([5]);
  let f = albero;
  for (let k = 0; k < 10; k++) { const n = M.cresciFoto(f, 3, 1, el, 1.5, fermi); if (!n) break; f = n; }
  controlla(uguale(M.disponiAlbero(f).get(5), prima.get(5)), 'ingrandendo, una foto ferma non si muove');
  const tagli = M.tagliDi(albero), [lo, hi] = M.limitiTaglio(albero, tagli[0].nodo, el, 1.5);
  controlla(lo < tagli[0].nodo.f && hi > tagli[0].nodo.f && lo > 0 && hi < 1, 'un confine si sposta fra due limiti', `${lo.toFixed(2)}–${hi.toFixed(2)}`);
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
async function axe(dove) {
  if (!percorsoAxe) { console.log(`--   axe-core non c'è: salto il controllo di ${dove}`); return; }
  if (!await app.evaluate(() => !!window.axe)) await app.addScriptTag({ path: percorsoAxe });
  const r = await app.evaluate(() => axe.run());
  controlla(r.violations.length === 0, `axe non trova problemi di accessibilità ${dove}`, r.violations.map((v) => `${v.id}: ${v.nodes.length}`).join(', '));
}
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
await axe('nel menu dei ritocchi');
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

// ---------- B2: spostare e ingrandire ----------
const boxDi = (l, id) => l.find((t) => t.id === id);
{
  // Con la tastiera: «Sposta» e una freccia
  const l = await tessere();
  const a = l.find((t) => t.id !== scelta.id);
  let fatto = false;
  for (const [tasto, vicina] of [['ArrowRight', (t) => Math.abs(t.x - (a.x + a.w)) < 0.05 && t.y < a.y + a.h - 0.05 && t.y + t.h > a.y + 0.05],
    ['ArrowDown', (t) => Math.abs(t.y - (a.y + a.h)) < 0.05 && t.x < a.x + a.w - 0.05 && t.x + t.w > a.x + 0.05],
    ['ArrowLeft', (t) => Math.abs(t.x + t.w - a.x) < 0.05 && t.y < a.y + a.h - 0.05 && t.y + t.h > a.y + 0.05],
    ['ArrowUp', (t) => Math.abs(t.y + t.h - a.y) < 0.05 && t.x < a.x + a.w - 0.05 && t.x + t.w > a.x + 0.05]]) {
    // una direzione dove la vicina non è la foto ferma (con lei lo scambio non si fa)
    const vicine = l.filter((t) => t.id !== a.id && vicina(t));
    if (!vicine.length || vicine.some((t) => t.id === scelta.id)) continue;
    await app.focus(`.tessera[data-foto="${a.id}"]`);
    await app.keyboard.press('Enter');
    await app.click('#cmd-sposta');
    controlla(/Premi una freccia/.test(await app.textContent('#ritocco-nota')), '«Sposta» dice di premere una freccia');
    await app.keyboard.press(tasto);
    await disegnato();
    const dopo = await tessere();
    const b = dopo.find((t) => t.id !== a.id && vicino(t, a));
    controlla(!!b && vicino(boxDi(dopo, a.id), boxDi(l, b.id)), `con «Sposta» e una freccia la foto si scambia con la vicina (${tasto})`);
    controlla(/Ho scambiato «/.test(await annuncio()) && await app.evaluate(() => document.activeElement.dataset.foto) === a.id, 'il lettore di schermo lo sente, e il fuoco resta sulla foto', await annuncio());
    controlla(vicino(boxDi(dopo, scelta.id), boxDi(l, scelta.id)) && copertoApp(dopo), 'la foto ferma non si muove e il foglio resta coperto');
    fatto = true;
    break;
  }
  controlla(fatto, 'c\'è una vicina con cui scambiare');
}
{
  // La foto ferma non si sposta né si ingrandisce
  await app.click(`.tessera[data-foto="${scelta.id}"]`);
  controlla(await app.isDisabled('#cmd-sposta') && await app.isDisabled('#cmd-ingrandisci') && /togli il fermaglio/.test(await app.textContent('#ritocco-nota')), 'una foto ferma non si sposta né cambia misura, e il menu dice perché');
  await app.click('#cmd-chiudi-ritocco');
}
{
  // Ingrandire e rimpicciolire
  const l = await tessere();
  const a = l.find((t) => t.id !== scelta.id);
  await app.click(`.tessera[data-foto="${a.id}"]`);
  await app.click('#cmd-ingrandisci');
  await app.waitForTimeout(100);
  const piu = boxDi(await tessere(), a.id);
  controlla(piu.w * piu.h > a.w * a.h && await app.isVisible('#ritocco'), '«Ingrandisci» fa la foto più grande, e il menu resta aperto', `${(a.w * a.h / 100).toFixed(1)} → ${(piu.w * piu.h / 100).toFixed(1)}`);
  controlla(/è più grande/.test(await annuncio()), 'il lettore di schermo sente che è più grande');
  await app.click('#cmd-rimpicciolisci');
  await app.click('#cmd-rimpicciolisci');
  await app.waitForTimeout(100);
  const meno = boxDi(await tessere(), a.id);
  controlla(meno.w * meno.h < piu.w * piu.h, '«Rimpicciolisci» la fa più piccola');
  await app.keyboard.press('Escape');
  await disegnato();
  const l2 = await tessere();
  controlla(copertoApp(l2) && vicino(boxDi(l2, scelta.id), boxDi(l, scelta.id)), 'il foglio resta coperto e la foto ferma non si muove');
}
{
  // Col mouse: trascinare una foto sopra un'altra
  const l = await tessere();
  const [a, b] = l.filter((t) => t.id !== scelta.id).slice(0, 2);
  const ra = await app.locator(`.tessera[data-foto="${a.id}"]`).boundingBox(), rb = await app.locator(`.tessera[data-foto="${b.id}"]`).boundingBox();
  await app.mouse.move(ra.x + ra.width / 2, ra.y + ra.height / 2);
  await app.mouse.down();
  await app.mouse.move(ra.x + ra.width / 2 + 20, ra.y + ra.height / 2 + 10, { steps: 3 });
  await app.mouse.move(rb.x + rb.width / 2, rb.y + rb.height / 2, { steps: 8 });
  controlla(await app.evaluate((id) => document.querySelector(`.tessera[data-foto="${id}"]`).classList.contains('bersaglio'), b.id), 'trascinando, la foto sotto il mouse si illumina');
  if (immagini) await app.locator('#foglio').screenshot({ path: `${immagini}/b2-trascina.png` });
  await app.mouse.up();
  await disegnato();
  const dopo = await tessere();
  controlla(vicino(boxDi(dopo, a.id), b) && vicino(boxDi(dopo, b.id), a), 'lasciandola sopra un\'altra, le due si scambiano di posto');
  controlla(await app.isHidden('#ritocco'), 'dopo il trascinamento il menu non si apre');
}
{
  // Col mouse: il confine fra due foto
  await app.mouse.move(5, 5);
  const n = await app.locator('.maniglia').count();
  controlla(n > 0, 'sui confini ci sono le maniglie', `${n}`);
  const l = await tessere();
  const m = app.locator('.maniglia-v').first();
  const r = await m.boundingBox();
  await app.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await app.mouse.down();
  await app.mouse.move(r.x + r.width / 2 - 60, r.y + r.height / 2, { steps: 6 });
  await app.waitForTimeout(100);
  const allineate = await app.evaluate(() => {
    const ts = [...document.querySelectorAll('.tessera')].map((li) => ({ x: parseFloat(li.style.left), y: parseFloat(li.style.top), w: parseFloat(li.style.width), h: parseFloat(li.style.height) }));
    return [...document.querySelectorAll('.maniglia')].every((m) => {
      const bordoX = (x) => ts.some((t) => Math.abs(t.x - x) < 0.01 || Math.abs(t.x + t.w - x) < 0.01);
      const bordoY = (y) => ts.some((t) => Math.abs(t.y - y) < 0.01 || Math.abs(t.y + t.h - y) < 0.01);
      const x = parseFloat(m.style.left), y = parseFloat(m.style.top);
      if (m.classList.contains('maniglia-v')) return bordoX(x) && bordoY(y) && bordoY(y + parseFloat(m.style.height));
      return bordoY(y) && bordoX(x) && bordoX(x + parseFloat(m.style.width));
    });
  });
  controlla(allineate, 'mentre si trascina, tutte le maniglie restano sui confini');
  if (immagini) await app.locator('#foglio').screenshot({ path: `${immagini}/b2-confine.png` });
  await app.mouse.up();
  await disegnato();
  const dopo = await tessere();
  controlla(dopo.some((t) => !vicino(t, boxDi(l, t.id))), 'trascinando la maniglia, le foto ai due lati cambiano misura');
  controlla(copertoApp(dopo) && vicino(boxDi(dopo, scelta.id), boxDi(l, scelta.id)), 'il foglio resta coperto e la foto ferma non si muove');
  controlla(/Ho cambiato la misura/.test(await app.textContent('#fiamma-stato')), 'sotto il foglio si dice che le misure sono cambiate', await app.textContent('#fiamma-stato'));
}
{
  // Cambiando formato, i ritocchi restano
  const l = await tessere();
  await app.click('#cmd-opzioni');
  await disegnato();
  await app.selectOption('#op-formato', '1:1');
  await disegnato();
  await app.selectOption('#op-formato', '3:2');
  await disegnato();
  await app.click('#cmd-chiudi-opzioni');
  await disegnato();
  const dopo = await tessere();
  controlla(dopo.every((t) => vicino(t, boxDi(l, t.id))), 'cambiando formato e tornando indietro, i ritocchi a mano restano');
}

// ---------- B3: la parte importante, con un cerchio ----------
let fotoParte;
{
  const l = await tessere();
  const a = l.find((t) => t.id !== scelta.id);
  fotoParte = a;
  await app.focus(`.tessera[data-foto="${a.id}"]`);
  await app.keyboard.press('Enter');
  await app.click('#cmd-parte');
  await app.waitForSelector('#cerchio-finestra:not([hidden])');
  controlla(await app.textContent('#cerchio-titolo') === `La parte importante di «${a.nome}»`, '«Parte importante» apre la foto con il cerchio', await app.textContent('#cerchio-titolo'));
  controlla(await app.evaluate(() => document.activeElement.id) === 'cerchio-palco', 'il fuoco va sulla foto, dove le frecce muovono il cerchio');
  controlla(await app.isDisabled('#cmd-cerchio-occhio'), 'all\'inizio «Torna a quella dell\'occhio» è spento: la parte è già quella');
  await app.waitForTimeout(300);
  if (immagini) await app.locator('#fiamma').screenshot({ path: `${immagini}/b3-cerchio.png` });
  await axe('nella finestra del cerchio');
  await app.focus('#cerchio-palco');
  const primo = await app.evaluate(() => { const c = document.getElementById('cerchio'); return { x: c.offsetLeft, w: c.offsetWidth }; });
  for (let k = 0; k < 4; k++) await app.keyboard.press('ArrowRight');
  await app.keyboard.press('-');
  const dopo = await app.evaluate(() => { const c = document.getElementById('cerchio'); return { x: c.offsetLeft, w: c.offsetWidth, dove: document.getElementById('cerchio-dove').textContent }; });
  controlla(dopo.x + dopo.w / 2 > primo.x + primo.w / 2 && dopo.w < primo.w, 'le frecce spostano il cerchio e il tasto − lo rimpicciolisce');
  controlla(/^Il cerchio è .+, e prende /.test(dopo.dove), 'il lettore di schermo sente dove sta il cerchio', dopo.dove);
  // il fuoco resta nella finestra
  for (let k = 0; k < 5; k++) await app.keyboard.press('Tab');
  controlla(await app.evaluate(() => document.getElementById('cerchio-finestra').contains(document.activeElement)), 'con Tab il fuoco resta nella finestra');
  await app.focus('#cerchio-palco');
  await app.keyboard.press('Enter');
  await disegnato();
  controlla(await app.isHidden('#cerchio-finestra') && await app.evaluate(() => document.activeElement.dataset.foto) === a.id, 'Invio conferma, e il fuoco torna alla foto');
  controlla(/Ho cambiato la parte importante di «/.test(await app.textContent('#fiamma-stato')), 'sotto il foglio si dice che la parte è cambiata');
  const l2 = await tessere();
  controlla(l2.every((t) => vicino(t, boxDi(l, t.id))), 'le foto restano al loro posto: cambia solo ciò che si vede');
}
{
  // Col mouse: un cerchio nuovo, poi Esc che non cambia niente, poi «Torna a quella dell'occhio»
  await app.click(`.tessera[data-foto="${fotoParte.id}"]`);
  await app.click('#cmd-parte');
  await app.waitForSelector('#cerchio-finestra:not([hidden])');
  controlla(await app.isEnabled('#cmd-cerchio-occhio'), 'dopo il cambio si può tornare alla parte dell\'occhio');
  const r = await app.locator('#cerchio-palco').boundingBox();
  await app.mouse.move(r.x + r.width * 0.05, r.y + r.height * 0.1);
  await app.mouse.down();
  await app.mouse.move(r.x + r.width * 0.3, r.y + r.height * 0.4, { steps: 6 });
  await app.mouse.up();
  const c = await app.evaluate(() => { const c = document.getElementById('cerchio'), p = document.getElementById('cerchio-palco'); return { cx: (c.offsetLeft + c.offsetWidth / 2) / p.clientWidth, cy: (c.offsetTop + c.offsetHeight / 2) / p.clientHeight }; });
  controlla(Math.abs(c.cx - 0.175) < 0.03 && Math.abs(c.cy - 0.25) < 0.03, 'trascinando fuori dal cerchio se ne disegna uno nuovo', `${c.cx.toFixed(2)}, ${c.cy.toFixed(2)}`);
  await app.keyboard.press('Escape');
  await app.waitForTimeout(120);
  controlla(await app.isHidden('#cerchio-finestra') && /Non ho cambiato niente/.test(await annuncio()), 'Esc chiude senza cambiare niente');
  await app.click(`.tessera[data-foto="${fotoParte.id}"]`);
  await app.click('#cmd-parte');
  await app.click('#cmd-cerchio-occhio');
  await disegnato();
  controlla(/Ho rimesso la parte importante che aveva scelto l'occhio/.test(await app.textContent('#fiamma-stato')), '«Torna a quella dell\'occhio» rimette la sua scelta');
  // di nuovo una parte a mano, col mouse, per il progetto
  await app.click(`.tessera[data-foto="${fotoParte.id}"]`);
  await app.click('#cmd-parte');
  await app.waitForSelector('#cerchio-finestra:not([hidden])');
  for (let k = 0; k < 20; k++) await app.keyboard.press('-');
  for (let k = 0; k < 10; k++) { await app.keyboard.press('Shift+ArrowLeft'); await app.keyboard.press('Shift+ArrowUp'); }
  const r2 = await app.locator('#cerchio-palco').boundingBox();
  await app.mouse.move(r2.x + r2.width * 0.6, r2.y + r2.height * 0.5);
  await app.mouse.down();
  await app.mouse.move(r2.x + r2.width * 0.95, r2.y + r2.height * 0.9, { steps: 6 });
  await app.mouse.up();
  await app.click('#cmd-cerchio-si');
  await disegnato();
}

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
controlla(salvato.bottega?.fermi?.length === 1 && salvato.bottega?.tolte?.length === 1 && salvato.bottega?.ritoccato === true, 'il progetto ricorda la foto ferma, quella tolta e i ritocchi', JSON.stringify(salvato.bottega));
const parte = salvato.bottega?.parti?.[0]?.[1];
controlla(salvato.bottega?.parti?.length === 1 && parte.x + parte.w / 2 > 0.6 && parte.y + parte.h / 2 > 0.55, 'il progetto ricorda la parte importante disegnata a mano', JSON.stringify(salvato.bottega?.parti));

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
