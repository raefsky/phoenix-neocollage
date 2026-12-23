// Prova della tappa 10: formati e opzioni.
//   node strumenti/prova-opzioni.mjs [cartella-immagini]
// Prima i calcoli da soli: i formati, la scelta delle foto, l'atmosfera, il controllo della stampa,
// l'ordine nel tempo. Poi il pannello delle opzioni nell'app.
import { readFileSync } from 'node:fs';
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

// ---------- I calcoli da soli ----------
const sorgente = ['90-disposizione.js', '93-sparse.js', '94-formati.js'].map((f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8')).join('\n');
const M = new Function(`${sorgente}; return { componiCollage, generatore, disponiSparse, angoliPezzo, riquadro, latiDelFoglio, proporzioneDi, scegliFoto, tingi, controllaStampa, misuraAdatta, parlaMisura };`)();

const vicino = (a, b, e = 1e-9) => Math.abs(a - b) < e;
controlla(vicino(M.proporzioneDi({ formato: '3:2' }), 1.5) && vicino(M.proporzioneDi({ formato: '3:2', verticale: true }), 2 / 3), 'il 3:2 in orizzontale e in verticale');
controlla(vicino(M.proporzioneDi({ formato: '4:5', verticale: true }), 0.8) && vicino(M.proporzioneDi({ formato: '16:9' }), 16 / 9), 'il 4:5 e il 16:9');
controlla(vicino(M.proporzioneDi({ formato: '1:1', verticale: true }), 1), 'il quadrato non ha verso');
const a4 = M.latiDelFoglio({ formato: 'A4', verticale: true });
controlla(a4.w === 21 && a4.h === 29.7 && a4.cm, 'A4 in verticale è 21 × 29,7 cm');
const a3 = M.latiDelFoglio({ formato: 'A3' });
controlla(a3.w === 42 && a3.h === 29.7, 'A3 in orizzontale è 42 × 29,7 cm');
const lib = M.latiDelFoglio({ formato: 'libera', libera: [1, 900] });
controlla(lib.w === 5 && lib.h === 200, 'la misura libera resta fra 5 e 200 cm', `${lib.w} × ${lib.h}`);

// La scelta delle foto
const voci = Array.from({ length: 12 }, (_, i) => ({ id: i, punti: (i * 37) % 11, tempo: i, protagonista: i === 7 }));
const tutte = M.scegliFoto(voci, 0);
controlla(tutte.length === 12 && tutte.filter((x) => x.ruolo === 'comprimaria').length === 3, '«tutte»: restano tutte, con tre comprimarie');
const cinque = M.scegliFoto(voci, 5);
const piuForti = voci.filter((v) => v.id !== 7).sort((a, b) => b.punti - a.punti || a.tempo - b.tempo).slice(0, 4).map((v) => v.id).sort((a, b) => a - b);
controlla(cinque.length === 5 && cinque.some((x) => x.id === 7 && x.ruolo === 'protagonista'), 'con cinque foto la protagonista resta');
controlla(JSON.stringify(cinque.filter((x) => x.id !== 7).map((x) => x.id)) === JSON.stringify(piuForti), 'le altre sono le più forti', cinque.map((x) => x.id).join(','));
controlla(cinque.filter((x) => x.ruolo === 'comprimaria').length === 2, 'le comprimarie si ricontano: due su cinque');
controlla(M.scegliFoto(voci, 1).length === 2, 'mai meno di due foto');

// L'atmosfera
const px = () => new Uint8ClampedArray([200, 120, 60, 255, 40, 90, 180, 255]);
const bn = M.tingi(px(), 'bn');
controlla(bn[0] === bn[1] && bn[1] === bn[2] && bn[4] === bn[5] && bn[5] === bn[6], 'il bianco e nero è grigio');
const caldo = M.tingi(px(), 'caldi'), freddo = M.tingi(px(), 'freddi');
controlla(caldo[0] / caldo[2] > 200 / 60 && freddo[0] / freddo[2] < 200 / 60, 'i colori caldi tirano al rosso, i freddi all\'azzurro');
controlla(JSON.stringify([...M.tingi(px(), 'naturali')]) === JSON.stringify([...px()]), 'i colori naturali restano come sono');

// La stampa
const st = M.controllaStampa([{ id: 1, px: 1200, frazione: 0.5 }, { id: 2, px: 3000, frazione: 0.5 }], { larghezzaCm: 42, dpi: 300 });
controlla(st.deboli.length === 1 && st.deboli[0].id === 1 && st.deboli[0].dpi === 145, 'una foto di 1200 punti su 21 cm dà 145 punti per pollice: troppo poco', JSON.stringify(st.deboli));
controlla(M.controllaStampa([{ id: 1, px: 1200, frazione: 0.5 }], { larghezzaCm: 42, dpi: 200 }).deboli.length === 0, 'a 200 punti per pollice la stessa foto basta');
const verso = M.misuraAdatta({ formato: 'A3', verticale: false }, st.scala);
controlla(verso.formato === 'A4' && !verso.verticale, 'se A3 non basta ma A4 sì, propone A4', M.parlaMisura(verso));
const piccola = M.misuraAdatta({ formato: 'A4', verticale: true }, 0.5);
controlla(piccola.formato === 'libera' && piccola.libera[0] === 10 && piccola.libera[1] === 14, 'se nemmeno A4 basta, propone una misura più piccola', M.parlaMisura(piccola));

// L'ordine nel tempo, e i fogli in verticale
function raccolta(n, seme) {
  const caso = M.generatore(seme * 7919 + 1);
  const forme = [[1200, 800], [800, 1200], [1000, 1000], [1600, 900]];
  return Array.from({ length: n }, (_, i) => {
    const [w, h] = forme[Math.floor(caso() * forme.length)];
    const volto = caso() < 0.5;
    return {
      id: i, w, h, ruolo: i === 0 ? 'protagonista' : i <= Math.min(3, Math.floor(n / 3)) ? 'comprimaria' : 'coro',
      parte: volto ? { x: 0.2 + caso() * 0.4, y: 0.2 + caso() * 0.3, w: 0.2, h: 0.25 } : null, parteForte: volto, sguardo: null,
      giorno: `g${Math.floor((i / n) * 3)}`, colore: [caso() * 255, caso() * 255, caso() * 255], ricchezza: caso(), tempo: Math.floor(caso() * 1e9),
    };
  });
}
for (const A of [1.5, 21 / 29.7, 1, 16 / 9]) {
  const esito = {};
  let tagli = 0, fuori = 0;
  for (const ordine of ['libero', 'tempo']) {
    let rovesce = 0, coppie = 0;
    for (const n of [3, 6, 10, 18, 30]) {
      for (let seme = 1; seme <= 3; seme++) {
        const el = raccolta(n, seme + n * 13);
        const c = M.componiCollage(el, { proporzione: A, seme, ordine, giri: 8000 });
        const T = new Map(c.tessere.map((t) => [t.id, t]));
        for (const a of el) for (const b of el) if (a.tempo < b.tempo) { coppie++; const ta = T.get(a.id), tb = T.get(b.id); if (tb.x + tb.w <= ta.x + 1e-9) rovesce++; }
        for (const e of el) if (e.parteForte) { const t = T.get(e.id).taglio; if (e.parte.w > t.w + 1e-9 || e.parte.h > t.h + 1e-9) tagli++; }
        if (ordine === 'tempo') {
          for (const stile of ['carta', 'istantanee']) {
            for (const p of M.disponiSparse(c.tessere, el, { stile, proporzione: A, seme })) {
              const r = M.riquadro(M.angoliPezzo(p));
              if (r.x0 < -1e-9 || r.y0 < -1e-9 || r.x1 > A + 1e-9 || r.y1 > 1 + 1e-9) fuori++;
            }
          }
        }
      }
    }
    esito[ordine] = rovesce / coppie;
  }
  const nome = A > 1.7 ? '16:9' : A > 1.2 ? '3:2' : A > 0.9 ? 'quadrato' : 'A4 in verticale';
  controlla(esito.tempo < 0.03 && esito.libero > 0.2, `${nome}: seguendo il tempo, quasi mai una foto più nuova sta a sinistra di una più vecchia`, `${(esito.tempo * 100).toFixed(1)}% contro ${(esito.libero * 100).toFixed(1)}% nell'ordine libero`);
  controlla(tagli === 0, `${nome}: i volti non si tagliano`);
  controlla(fuori === 0, `${nome}: carta e istantanee stanno dentro il foglio`);
}

// ---------- Il pannello nell'app ----------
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
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);
let ultimo = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimo, { timeout: 300000 });
  ultimo = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
  await app.waitForTimeout(150);
};
const fenice = () => app.evaluate(() => document.getElementById('foglio').dataset.fenice || '');
const annuncio = () => app.locator('#annuncio').textContent();
const forma = async () => { const b = await app.locator('#foglio').boundingBox(); return b.width / b.height; };
const pixel = (x, y) => app.evaluate(([x, y]) => { const t = document.getElementById('foglio-tela'); return [...t.getContext('2d').getImageData(Math.round(x * (t.width - 1)), Math.round(y * (t.height - 1)), 1, 1).data]; }, [x, y]);
const perche = () => app.$$eval('.tessera span', (l) => l.map((s) => s.textContent));

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice === 'finita', null, { timeout: 20000 });
const quanteAccese = await app.$$eval('.tessera', (l) => l.length);

// Il pannello si apre e si chiude
controlla(await app.isHidden('#opzioni') && await app.getAttribute('#cmd-opzioni', 'aria-expanded') === 'false', 'all\'inizio le opzioni sono chiuse');
await app.click('#cmd-opzioni');
await disegnato(); // il foglio si fa più stretto per far posto al pannello
controlla(await app.isVisible('#opzioni') && await app.getAttribute('#cmd-opzioni', 'aria-expanded') === 'true', 'il tasto «Opzioni» apre il pannello accanto al foglio');
controlla(vicino(await forma(), 1.5, 0.02), 'all\'inizio il foglio è 3:2 in orizzontale', (await forma()).toFixed(3));
controlla(await fenice() === 'finita', 'aprire il pannello non fa ripartire la fenice');

// Il formato
await app.selectOption('#op-formato', 'A4');
await disegnato();
await app.check('input[name="op-verso"][value="verticale"]');
await disegnato();
controlla(vicino(await forma(), 21 / 29.7, 0.02), 'A4 in verticale: il foglio cambia forma', (await forma()).toFixed(3));
controlla(/Formato A4 in verticale/.test(await annuncio()), 'il lettore di schermo sente il formato', await annuncio());
controlla(await app.isVisible('#op-dpi'), 'per la stampa si scelgono i punti per pollice');
controlla(await fenice() === 'finita', 'cambiare formato non fa ripartire la fenice');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t10-a4.png` }); }
await app.selectOption('#op-formato', '1:1');
await disegnato();
controlla(vicino(await forma(), 1, 0.02) && await app.$eval('#op-verso', (f) => f.disabled), 'il quadrato non ha verso', (await forma()).toFixed(3));
controlla(await app.isHidden('#op-dpi'), 'per lo schermo i punti per pollice non servono');

// Una misura libera troppo grande per le foto: l'avviso e la misura proposta
await app.selectOption('#op-formato', 'libera');
await disegnato();
await app.fill('#op-larghezza', '120');
await app.fill('#op-altezza', '80');
await app.locator('#op-altezza').dispatchEvent('change');
await disegnato();
controlla(vicino(await forma(), 1.5, 0.02), 'la misura libera di 120 × 80 cm dà la sua forma al foglio');
controlla(await app.isVisible('#op-avviso') && /troppo piccol/.test(await app.textContent('#op-avviso-testo')), 'a 120 cm l\'app dice che qualche foto è troppo piccola', await app.textContent('#op-avviso-testo'));
controlla(/troppo piccol/.test(await annuncio()), 'anche il lettore di schermo lo sente');
const proposta = await app.textContent('#cmd-misura-adatta');
controlla(/^Usa \d+ × \d+ cm$/.test(proposta), 'e propone una misura più piccola', proposta);
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t10-avviso.png` }); }
await app.click('#cmd-misura-adatta');
await disegnato();
const nuova = await app.evaluate(() => [document.getElementById('op-larghezza').value, document.getElementById('op-altezza').value].join(' × '));
controlla(await app.isHidden('#op-avviso') && /^ok/.test(await app.getAttribute('#foglio', 'data-stampa')), 'con la misura proposta le foto bastano', `${nuova} cm, ${await app.getAttribute('#foglio', 'data-stampa')}`);
controlla(proposta === `Usa ${nuova} cm`, 'la misura usata è quella proposta');
await app.selectOption('#op-formato', '3:2');
await disegnato();
await app.check('input[name="op-verso"][value="orizzontale"]');
await disegnato();

// Quante foto
const vociQuante = await app.$$eval('#op-quante option', (l) => l.map((o) => o.textContent));
controlla(vociQuante[0] === `Tutte (${quanteAccese})` && vociQuante.at(-1) === '2 foto', 'si sceglie fra tutte e due foto', vociQuante.join(', '));
await app.selectOption('#op-quante', '5');
await disegnato();
controlla(await app.$$eval('.tessera', (l) => l.length) === 5, 'con cinque foto il collage ne ha cinque');
controlla((await perche()).filter((t) => /^La protagonista/.test(t)).length === 1, 'e la protagonista resta');
controlla(/Il collage è pronto: 5 foto/.test(await app.textContent('#fiamma-stato')), 'la frase sotto il foglio conta cinque foto');
await app.click('#cmd-altra-fiamma');
await disegnato();
controlla(await app.$$eval('.tessera', (l) => l.length) === 5 && await app.inputValue('#op-quante') === '5', '«Un\'altra fiamma» tiene le opzioni scelte');
await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice !== 'in volo', null, { timeout: 20000 });
await app.selectOption('#op-quante', '0');
await disegnato();
controlla(await app.$$eval('.tessera', (l) => l.length) === quanteAccese, 'con «tutte» tornano tutte');

// L'ordine nel tempo: le date delle foto di prova
const tempo = new Map(FOTO_PROVA.map((f) => [f.nome.replace(/\.[^.]+$/, ''), f.data]));
const rovesce = async () => {
  const t = await app.$$eval('.tessera', (l) => l.map((x) => ({ nome: x.getAttribute('aria-label'), x: parseFloat(x.style.left), w: parseFloat(x.style.width) })));
  let n = 0, c = 0;
  for (const a of t) for (const b of t) if (tempo.get(a.nome) < tempo.get(b.nome)) { c++; if (b.x + b.w <= a.x + 0.01) n++; }
  return n / c;
};
const libero = await rovesce();
await app.check('input[name="op-ordine"][value="tempo"]');
await disegnato();
const primoAnnuncio = await annuncio();
// Ogni collage è diverso: se ne guardano sei, e conta la media.
// La regola stessa si prova con precisione nei calcoli qui sopra (meno del 3% su molti collage);
// qui si controlla che l'app la usi davvero: nell'ordine libero le foto fuori posto sono il 30-60%.
const giri = [await rovesce()];
for (let k = 0; k < 5; k++) {
  await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice !== 'in volo', null, { timeout: 20000 });
  await app.click('#cmd-altra-fiamma');
  await disegnato();
  giri.push(await rovesce());
}
const inOrdine = giri.reduce((a, v) => a + v, 0) / giri.length;
controlla(inOrdine < 0.08, 'seguendo il tempo, le foto vanno dalla più vecchia a sinistra alla più nuova a destra', `in media ${(inOrdine * 100).toFixed(1)}% fuori posto (${giri.map((v) => (v * 100).toFixed(1)).join(', ')}), prima ${(libero * 100).toFixed(1)}%`);
controlla(/seguono il tempo/.test(primoAnnuncio), 'il lettore di schermo sente l\'ordine', primoAnnuncio);
await app.waitForFunction(() => document.getElementById('foglio').dataset.fenice !== 'in volo', null, { timeout: 20000 });
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t10-tempo.png` }); }
await app.check('input[name="op-ordine"][value="libero"]');
await disegnato();

// L'atmosfera
await app.selectOption('#op-atmosfera', 'bn');
await disegnato();
let grigi = true;
for (const [x, y] of [[0.1, 0.1], [0.5, 0.5], [0.8, 0.3], [0.3, 0.8], [0.9, 0.9]]) { const p = await pixel(x, y); if (Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]) > 2) grigi = false; }
controlla(grigi, 'in bianco e nero tutte le foto sono grigie');
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t10-bn.png` }); }
await app.selectOption('#op-atmosfera', 'naturali');
await disegnato();

// Lo sfondo
controlla(await app.$eval('#op-sfondo', (f) => f.disabled) && await app.isVisible('#op-sfondo-nota'), 'con il morbido lo sfondo non si sceglie, e la nota dice perché');
await app.check('input[name="stile"][value="carta"]');
await disegnato();
controlla(!(await app.$eval('#op-sfondo', (f) => f.disabled)), 'con la carta lo sfondo si sceglie');
await app.locator('#op-colore').fill('#336699');
await disegnato();
const angoloColore = await pixel(0.002, 0.004);
controlla(Math.abs(angoloColore[0] - 0x33) + Math.abs(angoloColore[1] - 0x66) + Math.abs(angoloColore[2] - 0x99) < 12, 'scelto un colore, lo sfondo è quel colore', angoloColore.slice(0, 3).join(','));
controlla(await app.isChecked('input[name="op-sfondo"][value="colore"]'), 'scegliere il colore sceglie anche lo sfondo a colore');
await app.check('input[name="op-sfondo"][value="carta"]');
await disegnato();
const angoloCarta = await pixel(0.002, 0.004);
controlla(angoloCarta[0] > 180 && angoloCarta[0] > angoloCarta[2], 'la carta è chiara e calda', angoloCarta.slice(0, 3).join(','));
if (immagini) { await app.mouse.move(5, 5); await app.screenshot({ path: `${immagini}/t10-carta.png` }); }
await app.check('input[name="op-sfondo"][value="foto"]');
await disegnato();
const angoloFoto = await pixel(0.002, 0.004);
controlla(Math.abs(angoloFoto[0] - 0x33) + Math.abs(angoloFoto[2] - 0x99) > 30 && angoloFoto[0] < 180, 'tornando allo sfondo dalle foto, si vede di nuovo quello');
controlla(await fenice() !== 'in volo', 'nessuna opzione ha fatto ripartire la fenice');

// Con la tastiera: Esc chiude il pannello e torna al tasto
await app.focus('#op-atmosfera');
await app.keyboard.press('Escape');
controlla(await app.isHidden('#opzioni') && await app.evaluate(() => document.activeElement.id) === 'cmd-opzioni', 'Esc chiude il pannello e torna al tasto «Opzioni»');

// Finestra stretta: il pannello va sotto al foglio
await app.click('#cmd-opzioni');
await app.setViewportSize({ width: 390, height: 800 });
await disegnato();
const fb = await app.locator('#foglio').boundingBox(), pb = await app.locator('#opzioni').boundingBox();
controlla(pb.y >= fb.y + fb.height - 1, 'in una finestra stretta il pannello sta sotto al foglio');
if (immagini) await app.screenshot({ path: `${immagini}/t10-stretta.png` });

controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
controlla(richiesteFuori.length === 0, 'nessuna richiesta esce dal computer', richiesteFuori.join(' '));

await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
