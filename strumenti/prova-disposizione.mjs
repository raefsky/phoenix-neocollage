// Prova della tappa 6: la disposizione.
//   node strumenti/prova-disposizione.mjs [cartella-immagini]
// Prima il metodo da solo, con tante raccolte inventate e tanti semi: il foglio è pieno, le foto
// non si stirano, la parte importante non si taglia, la protagonista ha il suo spazio, gli sguardi
// vanno verso l'interno. Poi la fiamma nell'app, con le foto disegnate.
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
const sorgente = readFileSync(new URL('../src/js/90-disposizione.js', import.meta.url), 'utf8');
const { componiCollage, generatore } = new Function(`${sorgente}; return { componiCollage, generatore };`)();

// Una raccolta inventata: forme diverse, qualche volto, tre giornate
function raccolta(n, seme, aggiunte = {}) {
  const caso = generatore(seme * 7919 + 1);
  const forme = [[1200, 800], [800, 1200], [1000, 1000], [1600, 900], [800, 1000]];
  return Array.from({ length: n }, (_, i) => {
    const [w, h] = forme[Math.floor(caso() * forme.length)];
    const volto = caso() < 0.4;
    const px = 0.15 + caso() * 0.5, py = 0.15 + caso() * 0.4;
    return {
      id: i, w, h,
      ruolo: i === 0 ? 'protagonista' : i <= Math.min(3, Math.floor(n / 3)) ? 'comprimaria' : 'coro',
      parte: volto ? { x: px, y: py, w: 0.18 + caso() * 0.12, h: 0.2 + caso() * 0.12 } : { x: 0.2, y: 0.2, w: 0.6, h: 0.6 },
      parteForte: volto, sguardo: null,
      giorno: `g${Math.floor((i / n) * 3)}`,
      colore: [caso() * 255, caso() * 255, caso() * 255],
      ricchezza: caso(),
      ...(aggiunte[i] || {}),
    };
  });
}
const A = 1.5;
const vicino = (a, b, d = 1e-6) => Math.abs(a - b) < d;

let pieni = true, nonStirate = true, tagliate = 0, parti = 0, quote = [], deterministico = true, diversi = 0, tempoMassimo = 0;
let terziVicini = 0, prove = 0;
for (const n of [2, 3, 5, 8, 12, 20, 30]) {
  for (let seme = 1; seme <= 12; seme++) {
    const el = raccolta(n, seme + n * 100);
    const t0 = performance.now();
    const c = componiCollage(el, { proporzione: A, seme });
    tempoMassimo = Math.max(tempoMassimo, performance.now() - t0);
    const t = c.tessere;
    // il foglio è pieno: le superfici sommano a uno, nessuna esce, nessuna si sovrappone
    const somma = t.reduce((s, x) => s + x.w * x.h, 0);
    if (!vicino(somma, 1, 1e-6) || t.some((x) => x.x < -1e-9 || x.y < -1e-9 || x.x + x.w > 1 + 1e-9 || x.y + x.h > 1 + 1e-9)) pieni = false;
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i], b = t[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 1e-6 && oy > 1e-6) pieni = false;
    }
    for (const x of t) {
      const e = el.find((k) => k.id === x.id);
      // la parte che si vede ha la stessa forma della casella: niente è stirato
      const casella = (x.w * A) / x.h, vista = (x.taglio.w * e.w) / (x.taglio.h * e.h);
      if (!vicino(casella, vista, 1e-6 * casella)) nonStirate = false;
      if (e.parteForte) {
        parti++;
        const q = x.taglio, p = e.parte;
        if (p.x < q.x - 1e-9 || p.y < q.y - 1e-9 || p.x + p.w > q.x + q.w + 1e-9 || p.y + p.h > q.y + q.h + 1e-9) tagliate++;
      }
      if (e.ruolo === 'protagonista') {
        quote.push([n, x.w * x.h]);
        if (n > 2) {
          prove++;
          const cx = x.x + ((e.parte.x + e.parte.w / 2 - x.taglio.x) / x.taglio.w) * x.w, cy = x.y + ((e.parte.y + e.parte.h / 2 - x.taglio.y) / x.taglio.h) * x.h;
          const d = Math.min(...[[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]].map(([a, b]) => Math.hypot((a - cx) * A, b - cy)));
          if (d < 0.15) terziVicini++;
        }
      }
    }
    const di = componiCollage(el, { proporzione: A, seme });
    if (JSON.stringify(di.tessere) !== JSON.stringify(t)) deterministico = false;
    const altro = componiCollage(el, { proporzione: A, seme: seme + 1000 });
    if (n >= 5 && JSON.stringify(altro.tessere.map((x) => [x.id, x.x, x.y])) !== JSON.stringify(t.map((x) => [x.id, x.x, x.y]))) diversi++;
  }
}
controlla(pieni, 'le foto riempiono tutto il foglio, senza buchi e senza sovrapporsi');
controlla(nonStirate, 'nessuna foto è stirata: ogni foto tiene le sue proporzioni');
controlla(tagliate === 0, 'i volti non si tagliano mai', `${tagliate} su ${parti}`);
const quotaOk = quote.every(([n, q]) => (n === 2 ? vicino(q, 0.6) : n === 3 ? vicino(q, 0.45) : n <= 6 ? vicino(q, 0.36) : vicino(q, 0.3)));
controlla(quotaOk, 'la protagonista prende circa un terzo del foglio (di più con poche foto)');
controlla(terziVicini / prove >= 0.7, 'la protagonista sta spesso su un punto forte', `${terziVicini} su ${prove}`);
controlla(deterministico, 'con lo stesso seme il collage torna uguale');
controlla(diversi >= 55, 'con cinque foto o più, un altro seme fa nascere quasi sempre un collage diverso (l\'app ne prova un altro se è uguale)', `${diversi} su 60`);
controlla(tempoMassimo < 1500, 'anche con 30 foto il collage si compone in fretta', `${Math.round(tempoMassimo)} ms al massimo`);

// Le grandezze seguono i ruoli
{
  const el = raccolta(12, 5);
  const t = componiCollage(el, { proporzione: A, seme: 3 }).tessere;
  const area = (r) => t.filter((x) => el[x.id].ruolo === r).map((x) => x.w * x.h);
  controlla(Math.min(...area('protagonista')) > Math.max(...area('comprimaria')) && Math.min(...area('comprimaria')) > Math.max(...area('coro')), 'la protagonista è la più grande, poi le comprimarie, poi il coro');
}

// Gli sguardi: chi guarda a destra va a sinistra, chi guarda a sinistra va a destra
{
  let giusti = 0, tutti = 0;
  for (let seme = 1; seme <= 30; seme++) {
    const el = raccolta(10, seme + 500, {
      2: { sguardo: { verso: 1, x: 0.5 }, parte: { x: 0.4, y: 0.3, w: 0.2, h: 0.25 }, parteForte: true },
      5: { sguardo: { verso: -1, x: 0.5 }, parte: { x: 0.4, y: 0.3, w: 0.2, h: 0.25 }, parteForte: true },
    });
    const t = componiCollage(el, { proporzione: A, seme }).tessere;
    for (const i of [2, 5]) {
      const x = t.find((k) => k.id === i);
      const fx = x.x + ((0.5 - x.taglio.x) / x.taglio.w) * x.w;
      tutti++;
      if (el[i].sguardo.verso > 0 ? fx <= 0.5 : fx >= 0.5) giusti++;
    }
  }
  controlla(giusti / tutti >= 0.9, 'chi guarda a destra sta a sinistra, e chi guarda a sinistra sta a destra', `${giusti} su ${tutti}`);
}

// Le foto dello stesso giorno stanno più vicine che a caso
{
  const misura = (giri) => {
    let stesso = 0, lungo = 0;
    for (let seme = 1; seme <= 20; seme++) {
      const el = raccolta(15, seme + 900);
      const t = componiCollage(el, { proporzione: A, seme, giri }).tessere;
      for (const x of t) for (const v of x.motivi.vicine) { lungo++; if (v.stessoGiorno) stesso++; }
    }
    return stesso / lungo;
  };
  const caso = misura(0), cercato = misura(14000);
  controlla(cercato > caso + 0.1, 'le foto dello stesso giorno si toccano più spesso che a caso', `${Math.round(cercato * 100)}% contro ${Math.round(caso * 100)}%`);
}

// ---------- La fiamma nell'app ----------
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
  localStorage.setItem('phoenix-effetti', 'no'); // la fenice si prova a parte
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('Prova');
});
await app.goto(url);
await scriviFotoProva(app, 'Prova');
await app.evaluate(() => document.fonts.ready);
const aspetta = (ms) => app.waitForTimeout(ms);
// il foglio è disegnato quando il suo numero di disegno cambia rispetto a prima
let ultimoDisegno = '';
const disegnato = async () => {
  await app.waitForFunction((u) => { const v = document.getElementById('foglio').dataset.pronto; return v && v !== u; }, ultimoDisegno, { timeout: 300000 });
  ultimoDisegno = await app.evaluate(() => document.getElementById('foglio').dataset.pronto);
};
const posti = () => app.$$eval('.tessera', (l) => l.map((x) => ({ nome: x.getAttribute('aria-label'), perche: x.querySelector('span').textContent, left: x.style.left, top: x.style.top, w: x.style.width })));

await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const i of [0, 1, 2]) await app.click(`.costellazione[data-id="${i}"] .nome-costellazione`);
await app.click('#cmd-cadere');
controlla(await app.locator('#cmd-fiamma').isVisible(), 'nella cenere c\'è il tasto «Accendi la fiamma»');
await app.click('#cmd-fiamma');
const attesa = await app.locator('#misura-avviso').textContent();
controlla(/Aspetto che l'occhio finisca/.test(attesa) && await app.locator('#cenere').isVisible(), 'se l\'occhio sta ancora guardando, la fiamma aspetta e lo dice', attesa);
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 300000 });
await disegnato();
controlla(true, 'quando l\'occhio ha finito, la fiamma si accende da sola');
controlla(await app.evaluate(() => document.activeElement.id) === 'titolo-fiamma', 'il fuoco va al titolo della fiamma');
let p = await posti();
for (const x of p) console.log(`     ${x.nome}: ${x.perche}`);
controlla(p.length === 12, 'sul foglio ci sono le 12 braci accese', `${p.length}`);
controlla(!p.some((x) => /in tre sulla riva bis|mossa|ombrellone/.test(x.nome)), 'le braci spente non entrano nel collage');
controlla(p.filter((x) => /^La protagonista/.test(x.perche)).length === 1 && /^La protagonista/.test(p.find((x) => x.nome === 'tutti insieme').perche), 'la protagonista è quella scelta nella cenere');
controlla(p.every((x) => /^(La protagonista|Una comprimaria|Fa parte del coro), /.test(x.perche) && /(sinistra|destra|centro)\./.test(x.perche.split('.')[0] + '.')), 'ogni foto dice il suo ruolo e dove sta');
controlla(p.filter((x) => /Sta vicino alle foto dello stesso giorno|I suoi colori somigliano|dà respiro|dentro il collage/.test(x.perche)).length >= 6, 'molte foto dicono una regola del racconto che seguono');
const stato = await app.locator('#fiamma-stato').textContent();
controlla(/Il collage è pronto: 12 foto, la protagonista è «tutti insieme»/.test(stato), 'sotto il foglio si dice che il collage è pronto', stato);
await app.waitForFunction(() => /Il collage è pronto/.test(document.getElementById('annuncio').textContent), null, { timeout: 2000 }).catch(() => {});
controlla(/Il collage è pronto/.test(await app.locator('#annuncio').textContent()), 'il lettore di schermo sente che il collage è pronto');

// Il disegno: il foglio ha la proporzione giusta, le foto ci sono e sono nitide
const foglio = await app.evaluate(() => {
  const f = document.getElementById('foglio'), tela = document.getElementById('foglio-tela');
  const g = tela.getContext('2d');
  const crema = [];
  for (const li of document.querySelectorAll('.tessera')) {
    const x = (parseFloat(li.style.left) + parseFloat(li.style.width) / 2) / 100 * tela.width;
    const y = (parseFloat(li.style.top) + parseFloat(li.style.height) / 2) / 100 * tela.height;
    const [r, v, b] = g.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    crema.push(Math.abs(r - 243) + Math.abs(v - 236) + Math.abs(b - 224) < 6);
  }
  return { w: f.offsetWidth, h: f.offsetHeight, pixel: tela.width / f.offsetWidth, vuote: crema.filter(Boolean).length };
});
controlla(Math.abs(foglio.w / foglio.h - 1.5) < 0.01, 'il foglio è 3:2 in orizzontale', `${foglio.w}×${foglio.h}`);
controlla(foglio.vuote <= 1, 'ogni casella del foglio mostra la sua foto', `${foglio.vuote} vuote`);
const nitide = await app.evaluate(async () => {
  // la protagonista deve essere disegnata dal file, non dalla miniatura
  const li = [...document.querySelectorAll('.tessera')].find((x) => x.getAttribute('aria-label') === 'tutti insieme');
  return li.getBoundingClientRect().width * devicePixelRatio;
});
controlla(nitide > 360, 'la protagonista è larga più della miniatura, quindi si disegna dal file', `${Math.round(nitide)} px`);

// La nuvoletta col perché
await app.hover('.tessera[aria-label="tutti insieme"]');
await aspetta(200);
const nuvola = await app.locator('#nuvola').textContent();
controlla(await app.locator('#nuvola').isVisible() && /La protagonista/.test(nuvola), 'passando sopra a una foto compare perché sta lì', nuvola);
const dentro = await app.locator('#nuvola').evaluate((s) => { const r = s.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; });
controlla(dentro, 'la nuvoletta resta dentro la finestra');
if (immagini) {
  await app.mouse.move(5, 5); await aspetta(200);
  await app.screenshot({ path: `${immagini}/t6-collage.png` });
  await app.hover('.tessera[aria-label="tutti insieme"]'); await aspetta(200);
  await app.screenshot({ path: `${immagini}/t6-perche.png` });
}
await app.mouse.move(5, 5);
await aspetta(100);
controlla(await app.locator('#nuvola').isHidden(), 'togliendo il mouse la nuvoletta sparisce');

// La tastiera
await app.locator('.tessera').first().focus();
await app.keyboard.press('ArrowRight');
const seconda = await app.evaluate(() => document.activeElement.getAttribute('aria-label'));
controlla(seconda === p[1].nome && await app.locator('#nuvola').isVisible(), 'con le frecce si passa da una foto all\'altra, e si legge il perché', seconda);
await app.keyboard.press('End');
controlla(await app.evaluate(() => document.activeElement.getAttribute('aria-label')) === p[p.length - 1].nome, 'Fine porta all\'ultima foto');
const tabs = await app.$$eval('.tessera', (l) => l.filter((x) => x.tabIndex === 0).length);
controlla(tabs === 1, 'il collage è un solo passo del tasto Tab');

// Un'altra fiamma
const prima = JSON.stringify(p.map((x) => [x.nome, x.left, x.top, x.w]));
await app.click('#cmd-altra-fiamma');
await disegnato();
p = await posti();
controlla(JSON.stringify(p.map((x) => [x.nome, x.left, x.top, x.w])) !== prima && p.length === 12, '«Un\'altra fiamma» fa un altro collage con le stesse foto');
if (immagini) { await app.mouse.move(5, 5); await aspetta(200); await app.screenshot({ path: `${immagini}/t6-altra.png` }); }

// La finestra cambia: il foglio si ridisegna
await app.setViewportSize({ width: 900, height: 760 });
await aspetta(500);
const piccolo = await app.evaluate(() => { const f = document.getElementById('foglio'); const b = document.getElementById('banco'); return f.offsetWidth <= b.clientWidth && f.offsetHeight <= b.clientHeight; });
controlla(piccolo, 'se la finestra cambia, il foglio ci sta ancora');
await app.setViewportSize({ width: 1280, height: 900 });

// Torna alla cenere, cambia la scelta, riaccendi
await app.click('#cmd-torna-cenere');
controlla(await app.locator('#cenere').isVisible() && await app.evaluate(() => document.activeElement.id) === 'cmd-fiamma', '«Torna alla cenere» riporta alle braci, sul tasto della fiamma');
await aspetta(400);
await app.locator('.brace[aria-label="le vie.jpg"]').click();
await aspetta(700);
await app.click('#cmd-fiamma');
await disegnato();
p = await posti();
controlla(p.length === 11 && !p.some((x) => x.nome === 'le vie'), 'spenta una brace, il nuovo collage non la contiene');

// Con meno di due braci la fiamma non si accende
await app.click('#cmd-torna-cenere');
await aspetta(300);
await app.evaluate(() => { for (const b of document.querySelectorAll('.brace[aria-pressed="true"]')) b.dataset.prova = 1; });
const accese = await app.$$('.brace[aria-pressed="true"]');
for (const b of accese.slice(1)) { await b.click(); await aspetta(320); }
await aspetta(400);
await app.click('#cmd-fiamma');
controlla(await app.locator('#cenere').isVisible() && /almeno due braci/.test(await app.locator('#misura-avviso').textContent()), 'con una sola brace accesa la fiamma non si accende, e si dice perché');

controlla(fuori.length === 0, 'nessuna richiesta verso l\'esterno', fuori.join(', '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));

await browser.close();
server.close();
console.log(falliti ? `${falliti} controlli non riusciti.` : 'Tutti i controlli sono riusciti.');
process.exit(falliti ? 1 : 0);
