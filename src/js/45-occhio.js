// L'occhio: guarda ogni foto sul computer e dice, in parole semplici, che cosa vede.
// Tre modelli piccoli (decisione N3): YuNet per i volti, il modello A per che cosa mostra la foto,
// il modello B per persone, animali e oggetti con il loro riquadro. Nitidezza, luce, parte
// importante e doppioni si misurano con il codice. Tutto gira in lavoratori a parte, in
// motore/motore.js; le foto non escono mai dal computer.

const MODELLI_OCCHIO = { volti: 'modelli/yunet-2023mar', cosa: 'modelli/efficientnet-lite0', chi: 'modelli/efficientdet-lite0' };

// I temi del modello A: tante delle sue 1000 categorie dicono la stessa cosa a chi guarda.
// Per ogni tema, la frase e le categorie (per numero; i trattini sono intervalli).
const TEMI = [
  ['il mare', '976-978 460 718 449 973 445 638 639 842 801 983 33 34 107-109 147-150 327-329'],
  ['la montagna', '970 979 972 980 672 349 350 336 289'],
  ['un lago', '975'],
  ['la neve', '795 802 803 450 537 296 279'],
  ['una barca', '484 871 914 780 814 576 472 625 554 628 510 693 694'],
  ['la città', '497 663 668 538 698 483 873 682 832 562 821 839 888 919 920 829 874 442 900 727 858'],
  ['una festa', '417 470 496 607 645 476 381'],
  ['dei dolci', '927 928 929 509 415 960 931 932'],
  ['qualcosa da mangiare', '923-926 930 933-947 959 961-965 762 532 809 909 567 659 544'],
  ['della frutta', '948-957'],
  ['qualcosa da bere', '966-969 504 505 907 440 441 572 503 550 849'],
  ['dei fiori', '985 986 984 883 580'],
  ['dei funghi', '947 991-997'],
  ['la campagna', '958 425 866 595 856 912 987 690 730 341 345 348'],
  ['un cane', '151-268'],
  ['un gatto', '281-285 383'],
  ['un uccello', '7-24 80-100 127-133 135-146'],
  ['un cavallo', '339 603'],
  ['un animale selvatico', '269-278 280 286-288 290-295 297-299 330-335 337-338 340 342-347 350-388 101-106'],
  ['dei pesci', '0-6 389-397 391'],
  ['una farfalla', '321-326'],
  ['un\'auto', '436 468 511 609 627 656 661 717 751 817 479 573'],
  ['un treno', '466 547 565 705 820'],
  ['un aereo', '404 895 405 908'],
  ['una bicicletta', '444 671 870 880'],
  ['lo sport', '429 430 522 574 768 805 852 890 981 752 560 416 602 702'],
  ['la musica', '401 402 420 432 486 513 546 558 566 579 593 594 642 683 687 776 822 875 889 650 819'],
  ['i giochi dei bambini', '850 865 431 516 520 843 723 611'],
  ['dei libri', '453 454 624 921 917'],
].map(([frase, elenco]) => {
  const numeri = new Set();
  for (const parte of elenco.split(' ')) {
    const [da, a] = parte.split('-').map(Number);
    for (let i = da; i <= (a ?? da); i++) numeri.add(i);
  }
  return { frase, numeri };
});

// Il modello B: che cosa conviene dire, e con che parole
const VIVI_B = {
  person: ['una persona', 'persone'], dog: ['un cane', 'cani'], cat: ['un gatto', 'gatti'], bird: ['un uccello', 'uccelli'],
  horse: ['un cavallo', 'cavalli'], sheep: ['una pecora', 'pecore'], cow: ['una mucca', 'mucche'], elephant: ['un elefante', 'elefanti'],
  bear: ['un orso', 'orsi'], zebra: ['una zebra', 'zebre'], giraffe: ['una giraffa', 'giraffe'],
};
const COSE_B = {
  cake: 'una torta', boat: 'una barca', bicycle: 'una bicicletta', car: 'un\'auto', motorcycle: 'una moto', airplane: 'un aereo',
  train: 'un treno', bus: 'un autobus', umbrella: 'un ombrello', surfboard: 'una tavola da surf', skis: 'gli sci',
  'sports ball': 'un pallone', kite: 'un aquilone', 'wine glass': 'un calice', pizza: 'una pizza', 'teddy bear': 'un orsacchiotto',
  'dining table': 'una tavola apparecchiata', bench: 'una panchina', 'potted plant': 'una pianta', book: 'dei libri',
};
const NUMERI = ['', 'una', 'due', 'tre', 'quattro', 'cinque', 'sei'];

// ---- I lavoratori: due, ciascuno con i tre modelli, guardano le foto in parallelo
const occhio = { lavoratori: null, conModelli: false, coda: [], sguardi: new Map(), inCorso: new Map(), chiavi: new WeakMap() };

async function preparaOcchio() {
  if (occhio.lavoratori) return occhio.lavoratori;
  occhio.lavoratori = (async () => {
    if (!('Worker' in window) || !('OffscreenCanvas' in window)) return [];
    let modelli = null;
    try {
      modelli = await Promise.all(Object.entries(MODELLI_OCCHIO).map(async ([nome, percorso]) => {
        const [j, b] = await Promise.all([fetch(percorso + '.json'), fetch(percorso + '.bin')]);
        if (!j.ok || !b.ok) throw new Error('modello');
        return { nome, modello: await j.json(), dati: await b.arrayBuffer() };
      }));
    } catch { modelli = null; }
    occhio.conModelli = !!modelli;
    const quanti = Math.max(1, Math.min(2, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
    const lavoratori = [];
    for (let i = 0; i < quanti; i++) {
      const l = new Worker('motore/motore.js');
      l.libero = true;
      l.addEventListener('message', (e) => {
        if (e.data.tipo !== 'sguardo') return;
        const attesa = occhio.inCorso.get(e.data.id);
        occhio.inCorso.delete(e.data.id);
        l.libero = true;
        attesa?.(e.data.errore ? null : e.data.r);
        prossimoSguardo();
      });
      for (const m of modelli || []) l.postMessage({ tipo: 'modello', nome: m.nome, modello: m.modello, dati: m.dati.slice(0) });
      lavoratori.push(l);
    }
    return lavoratori;
  })();
  return occhio.lavoratori;
}

// Una foto si riconosce dal nome, dalla misura del file e da quando è stata modificata
async function chiaveDi(foto) {
  if (occhio.chiavi.has(foto)) return occhio.chiavi.get(foto);
  const file = await foto.voce.getFile();
  const chiave = `${file.name}|${file.size}|${file.lastModified}`;
  occhio.chiavi.set(foto, chiave);
  return chiave;
}

// Lo sguardo di una foto: dalla memoria, se l'occhio l'ha già guardata
function sguardoDi(foto) {
  const chiave = occhio.chiavi.get(foto);
  return chiave ? occhio.sguardi.get(chiave) : undefined;
}

// Chiede all'occhio di guardare delle foto, nell'ordine dato; suFatta(foto, sguardo) per ognuna
async function guardaFotoConOcchio(elenco, suFatta) {
  const lavoratori = await preparaOcchio();
  if (!lavoratori.length) return false;
  const giro = Symbol('giro');
  occhio.giro = giro;
  occhio.coda = [];
  for (const foto of elenco) {
    const chiave = await chiaveDi(foto);
    if (occhio.giro !== giro) return false;
    if (occhio.sguardi.has(chiave)) { suFatta(foto, occhio.sguardi.get(chiave)); continue; }
    occhio.coda.push({ foto, chiave, suFatta, giro });
  }
  prossimoSguardo();
  return true;
}

// Ferma le foto in attesa (quelle già in mano ai lavoratori finiscono comunque)
function fermaOcchio() {
  occhio.giro = null;
  occhio.coda = [];
}

let numeroSguardo = 0;
async function prossimoSguardo() {
  const lavoratori = await occhio.lavoratori;
  for (const l of lavoratori) {
    if (!l.libero || !occhio.coda.length) continue;
    const { foto, chiave, suFatta, giro } = occhio.coda.shift();
    l.libero = false;
    const id = ++numeroSguardo;
    occhio.inCorso.set(id, (r) => {
      if (r) occhio.sguardi.set(chiave, r);
      if (occhio.giro === giro) suFatta(foto, r);
    });
    foto.voce.getFile().then((file) => l.postMessage({ tipo: 'guarda', id, file }), () => {
      occhio.inCorso.get(id)?.(null);
      occhio.inCorso.delete(id);
      l.libero = true;
      prossimoSguardo();
    });
  }
}

// ---- I giudizi che dipendono da tutte le foto insieme: mossa, doppioni
// Una foto è mossa se è molto meno nitida delle altre, e poco nitida in assoluto.
function giudicaInsieme(elenco) {
  const fatte = elenco.map((foto) => ({ foto, r: sguardoDi(foto) })).filter((x) => x.r);
  const nitide = fatte.map((x) => x.r.nitidezza).sort((a, b) => a - b);
  const mediana = nitide.length ? nitide[Math.floor(nitide.length / 2)] : 0;
  const giudizi = new Map();
  for (const { foto, r } of fatte) {
    giudizi.set(foto, {
      mossa: r.nitidezza < 4 || (nitide.length >= 3 && r.nitidezza < mediana * 0.35 && r.nitidezza < 12),
      doppione: null,
    });
  }
  // Doppioni: stessa forma e stessi colori, e scattate a pochi minuti l'una dall'altra;
  // senza vicinanza nel tempo devono essere uguali quasi in tutto.
  // Tra due quasi uguali, la migliore è la più nitida.
  for (let i = 0; i < fatte.length; i++) {
    for (let j = i + 1; j < fatte.length; j++) {
      const a = fatte[i], b = fatte[j];
      const vicine = Math.abs(a.foto.data - b.foto.data) <= 5 * 60 * 1000;
      const d = distanzaImpronte(a.r.impronta, b.r.impronta), dc = distanzaColori(a.r.colori, b.r.colori);
      if ((vicine && d <= 10 && dc < 14) || (d <= 2 && dc < 5)) {
        const [peggio, meglio] = a.r.nitidezza >= b.r.nitidezza ? [b, a] : [a, b];
        const g = giudizi.get(peggio.foto);
        if (!g.doppione) g.doppione = meglio.foto;
        const gm = giudizi.get(meglio.foto);
        if (!gm.uguale) gm.uguale = peggio.foto;
      }
    }
  }
  return giudizi;
}
function distanzaColori(a, b) {
  if (!a || !b) return Infinity;
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
  return d / a.length;
}
function distanzaImpronte(a, b) {
  let d = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++;
  return d;
}

// ---- Dallo sguardo alle parole
function cheCosaVede(r) {
  const parti = [];
  // Le persone: i volti trovati, o le persone intere se sono di più
  const persone = Math.max(r.volti.length, r.chi.filter((c) => c.cosa === 'person' && c.quanto >= 0.5).length);
  if (persone) parti.push(persone === 1 ? 'una persona' : persone <= 6 ? `${NUMERI[persone]} persone` : 'tante persone');
  // Il tema del modello A, se è abbastanza sicuro
  const punti = new Map();
  for (const c of r.cosa) for (const t of TEMI) if (t.numeri.has(c.i)) punti.set(t, (punti.get(t) || 0) + c.quanto);
  const [tema, quanto] = [...punti].sort((a, b) => b[1] - a[1])[0] || [];
  if (tema && quanto >= 0.3) parti.unshift(tema.frase);
  // Gli animali e le cose del modello B: se dicono la stessa cosa del tema, il tema lascia il posto
  const contati = new Map();
  for (const c of r.chi) if (c.quanto >= 0.55 && c.cosa !== 'person') contati.set(c.cosa, (contati.get(c.cosa) || 0) + 1);
  for (const [cosa, n] of contati) {
    let frase = null, singolare = null;
    if (VIVI_B[cosa]) {
      singolare = VIVI_B[cosa][0];
      const plurale = VIVI_B[cosa][1];
      frase = n === 1 ? singolare : `${n <= 6 ? NUMERI[n] : plurale.endsWith('e') ? 'tante' : 'tanti'} ${plurale}`;
    } else if (COSE_B[cosa]) frase = singolare = COSE_B[cosa];
    if (!frase) continue;
    const doppia = parti.indexOf(singolare);
    if (doppia >= 0) parti.splice(doppia, 1);
    parti.push(frase);
  }
  return parti.slice(0, 3);
}

function elenca(parti) {
  if (parti.length <= 1) return parti.join('');
  return `${parti.slice(0, -1).join(', ')} e ${parti[parti.length - 1]}`;
}

// giaDetto: 'mossa' o 'doppione', quando il motivo è già stato detto prima (la brace spenta dall'occhio)
function descriviSguardo(r, giudizio, nomeDi, giaDetto = null) {
  if (!r) return 'L\'occhio non è riuscito a guardare questa foto.';
  const frasi = [];
  const parti = cheCosaVede(r);
  frasi.push(parti.length ? `Vedo ${elenca(parti)}.` : 'Non riconosco niente di preciso.');
  const qualita = [];
  if (giudizio?.mossa && giaDetto !== 'mossa') qualita.push('è mossa o sfocata');
  if (r.luce.media < 50 || r.luce.scure > 0.5) qualita.push('è scura');
  else if (r.luce.bruciate > 0.25) qualita.push('ha zone bruciate dalla luce');
  if (qualita.length) { const q = elenca(qualita); frasi.push(`${q[0].toUpperCase()}${q.slice(1)}.`); }
  else if (giaDetto !== 'mossa') frasi.push('È nitida e ben illuminata.');
  if (giudizio?.doppione && giaDetto !== 'doppione') frasi.push(`È quasi uguale a «${nomeDi(giudizio.doppione)}», che è più nitida.`);
  else if (giudizio?.uguale) frasi.push(`È quasi uguale a «${nomeDi(giudizio.uguale)}», ma questa è più nitida.`);
  return frasi.join(' ');
}
