// Prova della tappa 8: gli stili carta e istantanee sparse.
//   node strumenti/prova-sparse.mjs [cartella-immagini]
// Prima il metodo da solo, con tante raccolte inventate: le foto stanno nel foglio, non si stirano,
// la protagonista sta sopra, nessuna foto copre la parte importante di un'altra.
// Poi la scelta dello stile nell'app.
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

// ---------- Il metodo da solo ----------
const sorgente = ['90-disposizione.js', '93-sparse.js'].map((f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8')).join('\n');
const M = new Function(`${sorgente}; return { componiCollage, generatore, disponiSparse, angoliPezzo, parteDelPezzo, siToccano, riquadro };`)();

function raccolta(n, seme) {
  const caso = M.generatore(seme * 7919 + 1);
  const forme = [[1200, 800], [800, 1200], [1000, 1000], [1600, 900], [800, 1000]];
  return Array.from({ length: n }, (_, i) => {
    const [w, h] = forme[Math.floor(caso() * forme.length)];
    const volto = caso() < 0.5;
    return {
      id: i, w, h,
      ruolo: i === 0 ? 'protagonista' : i <= Math.min(3, Math.floor(n / 3)) ? 'comprimaria' : 'coro',
      parte: volto ? { x: 0.15 + caso() * 0.5, y: 0.15 + caso() * 0.4, w: 0.18 + caso() * 0.12, h: 0.2 + caso() * 0.12 } : { x: 0.25, y: 0.25, w: 0.5, h: 0.5 },
      parteForte: volto, sguardo: null, giorno: `g${Math.floor((i / n) * 3)}`,
      colore: [caso() * 255, caso() * 255, caso() * 255], ricchezza: caso(),
    };
  });
}
const A = 1.5;
for (const stile of ['carta', 'istantanee']) {
  let coperte = 0, fuori = 0, stirate = 0, tagliate = 0, sopra = true, giri = true, cornici = true, uguali = true, prove = 0;
  for (const n of [2, 3, 5, 8, 12, 20, 30]) {
    for (let seme = 1; seme <= 10; seme++) {
      const el = raccolta(n, seme + n * 31);
      const c = M.componiCollage(el, { proporzione: A, seme, giri: 3000 });
      const pezzi = M.disponiSparse(c.tessere, el, { stile, proporzione: A, seme });
      prove++;
      if (JSON.stringify(M.disponiSparse(c.tessere, el, { stile, proporzione: A, seme })) !== JSON.stringify(pezzi)) uguali = false;
      if (pezzi[pezzi.length - 1].ruolo !== 'protagonista') sopra = false;
      pezzi.forEach((p, i) => {
        const e = el[p.id];
        const r = M.riquadro(M.angoliPezzo(p));
        if (r.x0 < -1e-9 || r.y0 < -1e-9 || r.x1 > A + 1e-9 || r.y1 > 1 + 1e-9) fuori++;
        const f = p.finestra;
        if (Math.abs((f.w * e.w) / (f.h * e.h) - p.w / p.h) > 1e-6 * (p.w / p.h)) stirate++;
        const q = e.parte;
        if (q.x < f.x - 1e-9 || q.y < f.y - 1e-9 || q.x + q.w > f.x + f.w + 1e-9 || q.y + q.h > f.y + f.h + 1e-9) tagliate++;
        const parte = M.parteDelPezzo(p, e);
        for (let j = i + 1; j < pezzi.length; j++) if (M.siToccano(M.angoliPezzo(pezzi[j]), parte)) coperte++;
        const gradi = Math.abs(p.angolo * 180 / Math.PI);
        const limite = stile === 'carta' ? (p.ruolo === 'protagonista' ? 0 : 1.2) : p.ruolo === 'protagonista' ? 2 : p.ruolo === 'comprimaria' ? 4 : 7;
        if (gradi > limite + 1e-9) giri = false;
        if (stile === 'istantanee' && !(p.cornice.b > 2.5 * p.cornice.l && p.cornice.l > 0 && Math.abs(p.cornice.l - p.cornice.t) < 1e-12)) cornici = false;
      });
    }
  }
  const nome = stile === 'carta' ? 'carta' : 'istantanee';
  controlla(coperte === 0, `${nome}: nessuna foto copre la parte importante di un'altra`, `${coperte} in ${prove} collage`);
  controlla(fuori === 0, `${nome}: tutte le foto stanno dentro il foglio`);
  controlla(stirate === 0, `${nome}: nessuna foto è stirata`);
  controlla(tagliate === 0, `${nome}: la parte importante non si taglia mai`);
  controlla(sopra, `${nome}: la protagonista sta sopra a tutte`);
  controlla(giri, stile === 'carta' ? 'carta: le foto sono quasi dritte, la protagonista dritta' : 'istantanee: le foto ruotano poco, la protagonista meno di tutte');
  if (stile === 'istantanee') controlla(cornici, 'istantanee: ogni foto ha la cornice bianca, più alta in basso');
  controlla(uguali, `${nome}: con lo stesso seme le foto tornano nello stesso posto`);
}

// ---------- Gli stili nell'app ----------
const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: immagini ? 2 : 1 });
const richiesteFuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  richiesteFuori.push(route.request().url());
  return route.abort();
});
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
app.on('console', (m) => { if (m.type() === 'error') errori.push(m.text()); });
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no'); // la fenice si prova a parte
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
};
const pixel = (x, y) => app.evaluate(([x, y]) => { const t = document.getElementById('foglio-tela'); return [...t.getContext('2d').getImageData(Math.round(x * t.width), Math.round(y * t.height), 1, 1).data]; }, [x, y]);

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
const scelto = await app.$$eval('input[name="stile"]', (l) => l.map((x) => `${x.value}:${x.checked}`).join(' '));
controlla(scelto === 'morbido:true carta:false istantanee:false', 'ci sono i tre stili, e all\'inizio è scelto il morbido', scelto);
controlla(await app.$eval('.stili legend', (l) => l.textContent) === 'Stile', 'il gruppo degli stili ha un nome per i lettori di schermo');
const posti = await app.$$eval('.tessera', (l) => l.map((x) => x.style.left + x.style.top));

for (const stile of ['carta', 'istantanee']) {
  await app.locator(`input[name="stile"][value="${stile}"]`).check();
  await disegnato();
  const pezzi = JSON.parse(await app.locator('#foglio').getAttribute('data-pezzi'));
  controlla(await app.locator('#foglio').getAttribute('data-stile') === stile && pezzi.length === 12, `scelto «${stile}», il collage si ridisegna con le stesse foto`);
  controlla(new RegExp(`Stile ${stile}`).test(await app.locator('#annuncio').textContent()), `il lettore di schermo sente lo stile «${stile}»`);
  controlla(pezzi[pezzi.length - 1].ruolo === 'protagonista', `${stile}: la protagonista è disegnata sopra a tutte`);
  // le tessere per il mouse e la tastiera seguono le foto appoggiate
  const li = await app.$$eval('.tessera', (l) => l.map((x) => ({ id: Number(x.dataset.foto), x: parseFloat(x.style.left) / 100, y: parseFloat(x.style.top) / 100 })));
  const seguono = li.every((t) => { const p = pezzi.find((k) => k.id === t.id); return Math.abs(t.x - p.x0 / 1.5) < 1e-3 && Math.abs(t.y - p.y0) < 1e-3; });
  controlla(seguono, `${stile}: passando sopra a una foto si trova proprio quella`);
  // lo sfondo viene dalle foto: non è il bianco del foglio
  const angolo = await pixel(0.004, 0.006);
  controlla(Math.abs(angolo[0] - 243) + Math.abs(angolo[1] - 236) + Math.abs(angolo[2] - 224) > 60, `${stile}: lo sfondo è preso dalle foto, scurito`, angolo.slice(0, 3).join(','));
  if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t8-${stile}.png` }); }
}
// la nuvoletta col perché, sulla protagonista
const pezzi = JSON.parse(await app.locator('#foglio').getAttribute('data-pezzi'));
const pr = pezzi.find((p) => p.ruolo === 'protagonista');
const box = await app.locator('#foglio').boundingBox();
await app.mouse.move(box.x + ((pr.x0 + pr.x1) / 2 / 1.5) * box.width, box.y + ((pr.y0 + pr.y1) / 2) * box.height);
await app.waitForTimeout(200);
controlla(/La protagonista/.test(await app.locator('#nuvola').textContent()), 'sulle istantanee la nuvoletta dice ancora perché la foto sta lì');
if (immagini) await app.screenshot({ path: `${immagini}/t8-perche.png` });
await app.mouse.move(5, 5);

// L'accordo dei colori vale anche qui
const prima = await pixel((pr.x0 + pr.x1) / 2 / 1.5, (pr.y0 + pr.y1) / 2 - 0.1);
await app.click('#cmd-accordo');
await disegnato();
const dopo = await pixel((pr.x0 + pr.x1) / 2 / 1.5, (pr.y0 + pr.y1) / 2 - 0.1);
controlla(prima.join() !== dopo.join(), 'l\'accordo dei colori vale anche per le istantanee');
await app.click('#cmd-accordo');
await disegnato();

// Un'altra fiamma resta nello stile scelto
await app.click('#cmd-altra-fiamma');
await disegnato();
controlla(await app.locator('#foglio').getAttribute('data-stile') === 'istantanee' && await app.locator('input[value="istantanee"]').isChecked(), '«Un\'altra fiamma» resta nello stile scelto');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t8-altra.png` }); }

// Con la tastiera: le frecce cambiano lo stile
await app.locator('input[value="istantanee"]').focus();
await app.keyboard.press('ArrowLeft');
await disegnato();
controlla(await app.locator('#foglio').getAttribute('data-stile') === 'carta', 'con le frecce della tastiera si passa da uno stile all\'altro');
await app.keyboard.press('ArrowLeft');
await disegnato();
controlla(await app.locator('#foglio').getAttribute('data-stile') === 'morbido' && JSON.parse(await app.locator('#foglio').getAttribute('data-cuciture')).n > 0, 'tornando al morbido, le foto si ricuciono');
const postiDopo = await app.$$eval('.tessera', (l) => l.map((x) => x.style.left + x.style.top));
controlla(postiDopo.length === posti.length, 'nel morbido le tessere tornano sulle caselle');

controlla(richiesteFuori.length === 0, 'nessuna richiesta verso l\'esterno', richiesteFuori.join(', '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `${falliti} controlli non riusciti.` : 'Tutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
