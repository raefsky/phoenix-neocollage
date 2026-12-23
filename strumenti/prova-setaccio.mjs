// Prova della tappa S2: il setaccio, quando le braci sono più di 30.
//   node strumenti/prova-setaccio.mjs [cartella-immagini]
// Prima i calcoli da soli, con misure inventate: che cosa si scarta, e che il racconto prenda
// momenti diversi. Poi il setaccio nell'app, con 120 foto disegnate dal codice in quattro giornate,
// fra cui foto mosse e scatti quasi uguali.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { servi } from './servi.mjs';
import { scriviFoto, SCENE } from './foto-prova.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const immagini = process.argv[2];

let falliti = 0;
function controlla(condizione, descrizione, dettaglio = '') {
  console.log(`${condizione ? 'ok  ' : 'NO  '} ${descrizione}${dettaglio ? ` (${dettaglio})` : ''}`);
  if (!condizione) falliti++;
}

// ---------- I calcoli da soli ----------
const leggi = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const M = new Function(`${leggi('45-occhio.js')}\n${leggi('85-gerarchia.js')}\n${leggi('82-setaccio.js')}; return { setaccia };`)();

const ORA = 3600 * 1000, GIORNO = 24 * ORA, T0 = Date.UTC(2026, 6, 1, 8);
let seme = 7;
const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
const impronta = () => Array.from({ length: 64 }, () => (caso() < 0.5 ? '1' : '0')).join('');
const colori = (base) => Array.from({ length: 192 }, (_, i) => Math.max(0, Math.min(255, base[i % 3] + Math.round((caso() - 0.5) * 120))));
const voce = (id, tempo, extra = {}) => ({
  id, nome: `foto ${id}`, tempo,
  m: { nitidezza: 20 + caso() * 30, luce: { media: 120, scure: 0.02, bruciate: 0.01 }, impronta: impronta(), colori: colori([90 + caso() * 100, 90 + caso() * 100, 90 + caso() * 100]), ...extra },
});

// Cinque giornate da venti foto, una ogni venti minuti; poi i difetti
const voci = [];
for (let g = 0; g < 5; g++) for (let k = 0; k < 20; k++) voci.push(voce(g * 20 + k, T0 + g * GIORNO + k * 20 * 60 * 1000));
voci[3].m.nitidezza = 2; voci[27].m.nitidezza = 3.5;
voci[41].m.luce = { media: 6, scure: 0.95, bruciate: 0 };
voci[55].m.luce = { media: 252, scure: 0, bruciate: 0.9 };
// un doppione: scattata un minuto dopo la 70, con la stessa forma e gli stessi colori, ma meno nitida
voci.push({ id: 100, nome: 'foto 100', tempo: voci[70].tempo + 60 * 1000, m: { ...voci[70].m, nitidezza: voci[70].m.nitidezza * 0.8, colori: voci[70].m.colori.map((c) => c + 2) } });
const esito = M.setaccia(voci, { quante: 30, finaliste: 40 });
const motivo = (id) => esito.motivi.get(id) || '';
controlla(/mossa/.test(motivo(3)) && /mossa/.test(motivo(27)), 'le foto mosse evidenti si scartano', `${motivo(3)} · ${motivo(27)}`);
controlla(/quasi nera/.test(motivo(41)) && /quasi bianca/.test(motivo(55)), 'si scartano la foto quasi nera e quella quasi bianca');
controlla(/quasi uguale a «foto 70»/.test(motivo(100)) && !/quasi uguale/.test(motivo(70)), 'di due scatti quasi uguali resta il più nitido', motivo(100));
controlla(esito.ordine.length === 40, 'l\'occhio guarderà quaranta finaliste: trenta da accendere e dieci riserve', `${esito.ordine.length}`);
controlla(voci.every((v) => esito.ordine.includes(v.id) !== esito.motivi.has(v.id)), 'ogni foto è finalista oppure ha il suo motivo, mai tutte e due');
const prime = esito.ordine.slice(0, 30).map((id) => voci.find((v) => v.id === id));
const perGiorno = [0, 1, 2, 3, 4].map((g) => prime.filter((v) => Math.floor((v.tempo - T0) / GIORNO) === g).length);
controlla(perGiorno.every((n) => n >= 4 && n <= 8), 'le trenta da accendere vengono da tutte le giornate, in parti simili', perGiorno.join(', '));
const pesi = (v) => v.m.nitidezza;
const migliore = voci.filter((v) => !esito.motivi.has(v.id)).sort((a, b) => pesi(b) - pesi(a))[0];
controlla(esito.ordine[0] === migliore.id, 'la prima scelta è la foto più nitida');
controlla(JSON.stringify(M.setaccia(voci, { quante: 30, finaliste: 40 }).ordine) === JSON.stringify(esito.ordine), 'la scelta è sempre la stessa per le stesse foto');
const restate = [...esito.motivi.values()].filter((m) => /momento|altri momenti/.test(m));
controlla(restate.length === esito.conti.momento && esito.conti.momento === voci.length - 40 - 5, 'le altre buone dicono che il loro momento è già raccontato', `${esito.conti.momento} · «${restate[0]}»`);

// Una festa di sessanta foto in un pomeriggio, e dieci foto di dieci altri giorni: la festa non deve prendersi tutto
const festa = [];
for (let k = 0; k < 60; k++) festa.push(voce(k, T0 + k * 2 * 60 * 1000));
for (let g = 1; g <= 10; g++) festa.push(voce(100 + g, T0 + g * 3 * GIORNO));
const esitoFesta = M.setaccia(festa, { quante: 20, finaliste: 25 });
const altriGiorni = esitoFesta.ordine.slice(0, 20).filter((id) => id > 100).length;
controlla(altriGiorni === 10, 'con una festa di sessanta foto e dieci altri giorni, fra le venti accese ci sono tutti i dieci giorni', `${altriGiorni} su 10`);
const pochi = M.setaccia(voci.slice(0, 12), { quante: 30, finaliste: 40 });
controlla(pochi.ordine.length === 12 - 1 && pochi.conti.momento === 0, 'con poche foto buone, restano tutte', `${pochi.ordine.length}`);

// ---------- Il setaccio nell'app ----------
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
app.on('dialog', (d) => d.accept());
await app.addInitScript(() => {
  localStorage.setItem('phoenix-effetti', 'no');
  window.showDirectoryPicker = async () => (await navigator.storage.getDirectory()).getDirectoryHandle(window.__cartella || 'Setaccio');
});
await app.goto(url);

// 120 foto in quattro giornate, ognuna diversa dalle altre (una variante della sua scena).
// Ogni dieci, una mossa, con la sfocatura che si vede bene; ogni quindici, uno scatto quasi uguale al precedente.
const due = (n) => String(n).padStart(2, '0');
const SFOCATE = ['montagna', 'fiori', 'strisce', 'bordo'];
const elenco = [];
for (let i = 0; i < 120; i++) {
  const g = Math.floor(i / 30), k = i % 30;
  const quasi = i % 15 === 14, mossa = i % 10 === 9 && !quasi;
  elenco.push({
    nome: `giorno ${g + 1} foto ${due(k + 1)}${mossa ? ' mossa' : ''}${quasi ? ' bis' : ''}.jpg`,
    scena: quasi ? elenco[i - 1].scena : mossa ? SFOCATE[i % 4] : SCENE[(i * 7) % SCENE.length], w: 1200, h: 900,
    // lo scatto quasi uguale viene un minuto dopo il precedente
    data: `2026:08:${due(3 + g * 2)} ${due(9 + Math.floor((quasi ? k - 1 : k) / 3))}:${due(((quasi ? k - 1 : k) % 3) * 20 + (quasi ? 1 : 0))}:00`,
    variante: quasi ? elenco[i - 1].variante : i + 1, mossa, quasi,
  });
}
for (let k = 0; k < elenco.length; k += 40) await scriviFoto(app, 'Setaccio', elenco.slice(k, k + 40));
await app.reload();
await app.click('#cmd-apri');
await app.waitForSelector('#volta:not([hidden])');
for (const t of await app.$$('.nome-costellazione')) await t.click();
const t0 = Date.now();
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
const durante = await app.textContent('#misura-avviso');
controlla(/Il setaccio le guarda tutte/.test(durante), 'cadute le braci, l\'app dice che il setaccio le sta guardando', durante);
await app.waitForFunction(() => /Ne ho accese/.test(document.getElementById('misura-avviso').textContent), null, { timeout: 60000 });
const secondi = (Date.now() - t0) / 1000;
controlla(secondi < 20, 'il setaccio guarda 120 foto in pochi secondi', `${secondi.toFixed(1)} s`);
const avviso = await app.textContent('#misura-avviso');
controlla(/Ne ho accese 30, di momenti diversi/.test(avviso) && /mosse/.test(avviso), 'l\'app dice quante ne ha accese e perché le altre sono spente', avviso);
await app.waitForFunction(() => /su \d+/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 60000 });
const stato = await app.textContent('#occhio-stato');
const guardate = Number(/su (\d+)/.exec(stato)?.[1] || 0);
controlla(guardate >= 30 && guardate <= 40, 'l\'occhio guarda solo le accese e le riserve, non tutte e 120', stato);

const braci = () => app.$$eval('.brace', (l) => l.map((b) => ({ nome: b.getAttribute('aria-label'), accesa: b.getAttribute('aria-pressed') === 'true', detto: document.getElementById(b.getAttribute('aria-describedby')).textContent })));
let tutte = await braci();
const mosseAccese = tutte.filter((b) => b.accesa && / mossa/.test(b.nome));
const mosseSpiegate = tutte.filter((b) => !b.accesa && / mossa/.test(b.nome) && /mossa o sfocata/.test(b.detto));
controlla(mosseAccese.length === 0, 'nessuna foto mossa è accesa', mosseAccese.map((b) => b.nome).join(', '));
controlla(mosseSpiegate.length === tutte.filter((b) => / mossa/.test(b.nome)).length, 'le foto mosse spente dicono perché', `${mosseSpiegate.length}`);
const bisAccese = tutte.filter((b) => b.accesa && / bis/.test(b.nome));
controlla(bisAccese.length === 0, 'nessuno scatto quasi uguale a un altro è acceso', bisAccese.map((b) => b.nome).join(', '));
const perGiornoApp = [1, 2, 3, 4].map((g) => tutte.filter((b) => b.accesa && b.nome.startsWith(`giorno ${g} `)).length);
controlla(perGiornoApp.every((n) => n >= 5), 'le accese vengono da tutte e quattro le giornate', perGiornoApp.join(', '));
const spiegate = tutte.filter((b) => !b.accesa && /^(Il setaccio l'ha lasciata spenta|È una riserva)/.test(b.detto));
controlla(spiegate.length >= 80, 'ogni brace lasciata spenta dice perché', `${spiegate.length} su ${tutte.filter((b) => !b.accesa).length}; per esempio: «${spiegate.find((b) => /momento/.test(b.detto))?.detto}»`);

// L'occhio finisce in fretta: guarda solo le finaliste
await app.waitForFunction(() => /L'occhio ha guardato tutte le braci/.test(document.getElementById('occhio-stato').textContent), null, { timeout: 240000 });
const occhioSecondi = (Date.now() - t0) / 1000;
tutte = await braci();
const accese = tutte.filter((b) => b.accesa);
controlla(accese.length >= 28 && accese.length <= 30, 'dopo l\'occhio restano accese circa trenta braci', `${accese.length}`);
controlla(accese.some((b) => /protagonista/.test(b.detto)), 'l\'occhio ha dato i ruoli: c\'è la protagonista');
controlla(occhioSecondi < 240, 'l\'occhio ha finito in pochi minuti, non in mezz\'ora', `${occhioSecondi.toFixed(0)} s dalla caduta`);
if (immagini) await app.screenshot({ path: `${immagini}/s2-cenere.png` });

// La nuvoletta di una brace lasciata spenta, arrivandoci con la tastiera
const scartata = tutte.find((b) => !b.accesa && /momento/.test(b.detto));
const indice = tutte.indexOf(scartata);
await app.focus(`.brace[aria-label="${tutte[indice - 1].nome}"]`);
await app.keyboard.press('ArrowRight');
await app.waitForTimeout(200);
const nuvola = await app.textContent('#sguardo');
controlla(/Il setaccio l'ha lasciata spenta: di quel momento ho già acceso/.test(nuvola), 'la nuvoletta di una brace spenta dice perché', nuvola);
if (immagini) await app.screenshot({ path: `${immagini}/s2-perche.png` });

// Riaccendere a mano una brace lasciata spenta dal setaccio: l'occhio la guarda
const daSpegnere = accese.find((b) => !/protagonista/.test(b.detto));
await app.click(`.brace[aria-label="${daSpegnere.nome}"]`);
await app.waitForTimeout(400);
await app.focus(`.brace[aria-label="${scartata.nome}"]`);
await app.keyboard.press('Enter');
await app.waitForFunction((nome) => {
  const b = document.querySelector(`.brace[aria-label="${nome}"]`);
  return b.getAttribute('aria-pressed') === 'true' && /Vedo|Non riconosco/.test(document.getElementById(b.getAttribute('aria-describedby')).textContent);
}, scartata.nome, { timeout: 60000 }).then(() => controlla(true, 'una brace scartata e riaccesa a mano viene guardata dall\'occhio'),
  () => controlla(false, 'una brace scartata e riaccesa a mano viene guardata dall\'occhio'));

// Al cielo e di nuovo giù: le scelte e i motivi restano, il setaccio non riparte
const primaAccese = (await braci()).filter((b) => b.accesa).map((b) => b.nome).sort();
await app.click('#cmd-torna-cielo');
await app.waitForSelector('#volta:not([hidden])');
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
await app.waitForTimeout(600);
const dopo = await braci();
controlla(JSON.stringify(dopo.filter((b) => b.accesa).map((b) => b.nome).sort()) === JSON.stringify(primaAccese), 'tornando al cielo e di nuovo giù, restano accese le stesse braci');
controlla(dopo.filter((b) => /Il setaccio l'ha lasciata spenta/.test(b.detto)).length >= 60, 'e le spente ricordano il loro motivo');

// La fiamma
await app.click('#cmd-fiamma');
await app.waitForSelector('#fiamma:not([hidden])', { timeout: 60000 });
await app.waitForFunction(() => document.querySelectorAll('#foglio .tessera').length >= 2, null, { timeout: 120000 })
  .then(() => controlla(true, 'dalla cenere setacciata nasce il collage'), () => controlla(false, 'dalla cenere setacciata nasce il collage'));

// «Accendi la fiamma» premuto subito, mentre il setaccio sta ancora guardando: la fiamma aspetta e poi parte da sola
const altre = Array.from({ length: 45 }, (_, i) => ({
  nome: `altra ${due(i + 1)}.jpg`, scena: SCENE[(i * 5) % SCENE.length], w: 1200, h: 900, variante: 200 + i,
  data: `2026:09:${due(1 + Math.floor(i / 15))} ${due(9 + (i % 15) % 10)}:${due((i * 13) % 60)}:00`,
}));
await scriviFoto(app, 'Subito', altre);
await app.evaluate(() => { window.__cartella = 'Subito'; });
await app.click('#cmd-torna-cenere').catch(() => {});
await app.waitForSelector('#cenere:not([hidden])', { timeout: 10000 }).catch(() => {});
await app.click('#cmd-torna-cielo');
await app.waitForSelector('#volta:not([hidden])');
await app.click('#cmd-altra-cartella');
await app.waitForFunction(() => document.querySelectorAll('.stella').length === 45, null, { timeout: 60000 });
for (const t of await app.$$('.nome-costellazione')) await t.click();
await app.click('#cmd-cadere');
await app.waitForSelector('#cenere:not([hidden])');
await app.click('#cmd-fiamma');
const attesa = await app.textContent('#misura-avviso');
controlla(/Aspetto che il setaccio/.test(attesa), 'premendo «Accendi la fiamma» mentre il setaccio guarda, l\'app dice che aspetta', attesa);
await app.waitForFunction(() => /Ne ho accese/.test(document.getElementById('misura-avviso').textContent) || !document.getElementById('fiamma').hidden, null, { timeout: 60000 }).catch(() => {});
const promessa = await app.textContent('#misura-avviso');
controlla(/Quando l'occhio ha finito, accendo la fiamma/.test(promessa) || await app.isVisible('#fiamma'), 'quando il setaccio ha scelto, l\'app ricorda che accenderà la fiamma', promessa);
await app.waitForFunction(() => document.querySelectorAll('#foglio .tessera').length >= 2 && !document.getElementById('fiamma').hidden, null, { timeout: 240000 })
  .then(() => controlla(true, 'e quando l\'occhio ha finito, la fiamma parte da sola'), () => controlla(false, 'e quando l\'occhio ha finito, la fiamma parte da sola'));

controlla(fuori.length === 0, 'nessuna richiesta esce dal computer', fuori.join(' '));
controlla(errori.length === 0, 'nessun errore nella pagina', errori.join(' | '));
await browser.close();
server.close();
console.log(falliti ? `\n${falliti} controlli non passati.` : '\nTutti i controlli passati.');
process.exit(falliti ? 1 : 0);
