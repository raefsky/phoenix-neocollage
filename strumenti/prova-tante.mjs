// Prova della tappa S1: il cielo con tante foto.
//   node strumenti/prova-tante.mjs [cartella-immagini]
// Mille foto disegnate dal codice (2000 × 1500, in 25 giornate) in una cartella sola.
// Si controlla che il cielo le mostri tutte, che resti fluido mentre scorre, che un clic
// risponda subito e che la memoria non esploda. Le stelle lontane dalla vista non scintillano.
// Poi una festa di trecento foto senza pause: deve dividersi in costellazioni che si possono ancora scegliere.
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFoto, SCENE } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const immagini = process.argv[2];
const N = 1000;

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}
// La memoria vera di tutti i processi del browser, in MB (solo su Linux; altrove la si salta)
const memoria = () => {
  try {
    const righe = execSync('ps -C chrome,chromium,headless_shell,chrome-headless-shell -o rss=', { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    const kb = righe.split(/\s+/).filter(Boolean).reduce((a, b) => a + Number(b), 0);
    return kb ? Math.round(kb / 1024) : null;
  } catch { return null; }
};

const { server, url } = await servi();
const browser = await chromium.launch();
const contesto = await browser.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
const fuori = [];
await contesto.route('**/*', (route) => {
  if (new URL(route.request().url()).hostname === '127.0.0.1') return route.continue();
  fuori.push(route.request().url());
  return route.abort();
});
const app = await contesto.newPage();
const errori = [];
app.on('pageerror', (e) => errori.push(e.message));
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(localStorage.getItem('prova-cartella') || 'Tante');
});
await app.goto(url);

// Mille foto: quaranta al giorno, dalle 8 alle 18, in 25 giornate di luglio
const due = (n) => String(n).padStart(2, '0');
const elenco = Array.from({ length: N }, (_, i) => {
  const verticale = i % 5 === 0;
  return {
    nome: `foto ${String(i + 1).padStart(4, '0')}.jpg`, scena: SCENE[i % SCENE.length],
    w: verticale ? 1500 : 2000, h: verticale ? 2000 : 1500, variante: i + 1,
    data: `2026:07:${due(1 + Math.floor(i / 40))} ${due(8 + Math.floor((i % 40) / 4))}:${due((i * 7) % 60)}:00`,
  };
});
for (let k = 0; k < N; k += 50) await scriviFoto(app, 'Tante', elenco.slice(k, k + 50));
await app.reload();
const prima = memoria();

// Il cielo
const t0 = Date.now();
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])', { timeout: 300000 });
const secondi = (Date.now() - t0) / 1000;
const dopo = memoria();
const stelle = await app.$$eval('.stella', (l) => l.length);
const gruppi = await app.$$eval('.costellazione', (l) => l.map((g) => g.querySelectorAll('.stella').length));
controlla(stelle === N, 'nel cielo ci sono tutte le mille foto', `${stelle} stelle`);
controlla(gruppi.length >= 25 && Math.max(...gruppi) <= 30, 'le giornate diventano costellazioni di al massimo trenta stelle', `${gruppi.length} costellazioni, la più grande di ${Math.max(...gruppi)}`);
controlla(secondi < 60, 'il cielo è pronto in meno di un minuto', `${secondi.toFixed(1)} s`);
if (prima !== null && dopo !== null) controlla(dopo - prima < 500, 'la memoria cresce poco: le foto grandi non restano in memoria', `+${dopo - prima} MB`);
else console.log('--   la memoria si misura solo su Linux: salto il controllo');
if (immagini) await app.screenshot({ path: `${immagini}/s1-cielo.png` });

// Scorrere: si prende il migliore di due giri, perché la macchina delle prove a volte è occupata
const scorri = () => app.evaluate(async () => {
  const el = document.getElementById('firmamento'), alto = el.scrollHeight - el.clientHeight, tempi = [];
  let p = performance.now();
  for (let k = 0; k <= 60; k++) {
    el.scrollTop = (alto * k) / 60;
    await new Promise((r) => requestAnimationFrame(r));
    const o = performance.now(); tempi.push(o - p); p = o;
  }
  el.scrollTop = 0;
  await new Promise((r) => setTimeout(r, 300));
  tempi.sort((a, b) => a - b);
  return { alto, mediana: tempi[30] };
});
const giri = [await scorri(), await scorri()];
const mediana = Math.min(...giri.map((g) => g.mediana));
controlla(giri[0].alto > 2000, 'il cielo è lungo e scorre', `${giri[0].alto} punti`);
controlla(mediana < 24, 'scorrendo il cielo resta fluido', `metà dei fotogrammi sotto ${mediana.toFixed(1)} ms; 16,7 ms sono 60 al secondo`);

// Lo scintillio: solo vicino alla vista, e mai sulle stelle scelte
const vista = await app.evaluate(() => {
  const gruppi = [...document.querySelectorAll('.costellazione')], f = document.getElementById('firmamento').getBoundingClientRect();
  const visibili = gruppi.filter((g) => { const r = g.getBoundingClientRect(); return r.bottom > f.top && r.top < f.bottom; });
  return { lontane: gruppi.filter((g) => g.classList.contains('lontana')).length, visibiliFerme: visibili.filter((g) => g.classList.contains('lontana')).length, tutte: gruppi.length };
});
controlla(vista.lontane > vista.tutte / 2 && vista.visibiliFerme === 0, 'le costellazioni lontane dalla vista non scintillano, quelle che si vedono sì', `${vista.lontane} ferme su ${vista.tutte}`);
const anima = await app.evaluate(() => {
  const s = document.querySelector('.costellazione:not(.lontana) .stella');
  const prima = getComputedStyle(s, '::before').animationName;
  s.click();
  const scelta = getComputedStyle(s, '::before').animationName;
  s.click();
  return { prima, scelta };
});
controlla(anima.prima === 'scintilla' && anima.scelta === 'none', 'una stella scintilla, e quando è scelta sta ferma e piena', JSON.stringify(anima));

// Un clic su una costellazione: quanto tempo fino al disegno
const clic = await app.evaluate(async () => {
  const tasti = [...document.querySelectorAll('.nome-costellazione')].slice(0, 12), tempi = [];
  for (const t of tasti) {
    const p = performance.now();
    t.click();
    await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    tempi.push(performance.now() - p);
  }
  tempi.sort((a, b) => a - b);
  return tempi[6];
});
controlla(clic < 60, 'un clic su una costellazione risponde subito', `${clic.toFixed(0)} ms`);

// Tutte nella cenere: ne restano accese trenta, prese lungo tutto il tempo
for (const t of await app.$$('.nome-costellazione[aria-pressed="false"]')) await t.click();
controlla(await app.textContent('#scelta-testo') === `Hai scelto ${N} foto.`, 'il cielo dice quante foto sono scelte');
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
// il setaccio (tappa S2) guarda tutte le mille miniature, poi accende le scelte
const t1 = Date.now();
await app.waitForFunction(() => /Ne ho accese/.test(document.getElementById('misura-avviso').textContent), null, { timeout: 120000 });
const setaccio = (Date.now() - t1) / 1000;
controlla(setaccio < 40, 'il setaccio guarda tutte le mille braci in poco tempo', `${setaccio.toFixed(1)} s`);
const braci = await app.$$eval('.brace', (l) => l.length);
const accese = await app.$$eval('.brace', (l) => l.filter((b) => !b.classList.contains('spenta')).length);
controlla(braci === N && accese === 30, 'nella cenere arrivano tutte, e il setaccio ne accende trenta', `${accese} accese su ${braci}`);
controlla(/al massimo 30/.test(await app.textContent('#misura-avviso')), 'l\'app dice perché ne ha accese solo trenta');
await app.waitForFunction(() => /su \d+/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 60000 });
const stato = await app.textContent('#occhio-stato');
controlla(Number(/su (\d+)/.exec(stato)[1]) <= 40, 'l\'occhio guarda solo quaranta braci, non mille', stato);

// La festa: trecento foto in un pomeriggio, una ogni due minuti, senza nessuna pausa lunga
const festa = Array.from({ length: 300 }, (_, i) => ({
  nome: `festa ${String(i + 1).padStart(3, '0')}.jpg`, scena: SCENE[i % SCENE.length], w: 1200, h: 900,
  data: `2026:06:20 ${due(11 + Math.floor((i * 2) / 60))}:${due((i * 2) % 60)}:00`,
}));
for (let k = 0; k < festa.length; k += 50) await scriviFoto(app, 'Festa', festa.slice(k, k + 50));
await app.evaluate(() => localStorage.setItem('prova-cartella', 'Festa'));
await app.reload();
await app.click('#cmd-apri');
await app.waitForFunction(() => !document.getElementById('volta').hidden && document.querySelectorAll('.stella').length === 300, null, { timeout: 120000 });
const parti = await app.$$eval('.costellazione', (l) => l.map((g) => ({ n: g.querySelectorAll('.stella').length, nome: g.querySelector('.nome-testo').textContent })));
controlla(parti.length >= 10 && parti.every((p) => p.n <= 30), 'una festa di trecento foto senza pause si divide in costellazioni di al massimo trenta stelle', parti.map((p) => p.n).join(', '));
controlla(new Set(parti.map((p) => p.nome)).size === parti.length && parti.filter((p) => /, dalle \d+:\d\d$/.test(p.nome)).length >= parti.length - 2, 'ogni parte della festa ha un nome suo, con l\'ora del primo scatto', parti.map((p) => p.nome).slice(0, 3).join(' · '));
// le stelle non si sovrappongono: ognuna si può ancora toccare
const vicine = await app.evaluate(() => {
  let peggiore = Infinity;
  for (const g of document.querySelectorAll('.costellazione')) {
    const c = [...g.querySelectorAll('.stella')].map((s) => { const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) peggiore = Math.min(peggiore, Math.hypot(c[i][0] - c[j][0], c[i][1] - c[j][1]));
  }
  return peggiore;
});
controlla(vicine >= 9, 'le stelle della festa non stanno più fitte di quelle di una giornata qualsiasi', `le due più vicine distano ${vicine.toFixed(0)} punti`);
if (immagini) await app.screenshot({ path: `${immagini}/s1-festa.png` });

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
