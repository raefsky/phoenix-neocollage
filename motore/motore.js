// Il motore dell'occhio: fa girare sul computer i piccoli modelli di Phoenix.
// È scritto qui, senza librerie, così nessun dato esce dal computer.
// Gira in un lavoratore a parte (Worker), o in Node per le prove.
// I tensori stanno in ordine canale, riga, colonna, in numeri a 32 bit.
'use strict';

// I pesi arrivano a 16 bit per pesare la metà: qui tornano a 32
function da16(buffer) {
  const u = new Uint16Array(buffer), f = new Float32Array(u.length);
  for (let i = 0; i < u.length; i++) {
    const h = u[i], s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 0x1f, m = h & 0x3ff;
    f[i] = e === 0 ? s * m * 5.960464477539063e-8 : e === 31 ? (m ? NaN : s * Infinity) : s * (1 + m / 1024) * 2 ** (e - 15);
  }
  return f;
}

function attiva(d, a) {
  if (a === 'relu') { for (let i = 0; i < d.length; i++) if (d[i] < 0) d[i] = 0; }
  else if (a === 'relu6') { for (let i = 0; i < d.length; i++) { const v = d[i]; d[i] = v < 0 ? 0 : v > 6 ? 6 : v; } }
}

function conv(a, p, pesi) {
  const { k, s, g, co, ci } = p;
  const pt = p.pt ?? p.p, pl = p.pl ?? p.p;
  const ho = p.ho ?? Math.floor((a.h + 2 * p.p - k) / s) + 1, wo = p.wo ?? Math.floor((a.w + 2 * p.p - k) / s) + 1;
  const n = ho * wo, d = new Float32Array(co * n);
  const w = pesi.subarray(p.w[0], p.w[0] + p.w[1]), b = pesi.subarray(p.b[0], p.b[0] + p.b[1]);
  const ai = a.d, hi = a.h, wi = a.w, ni = hi * wi, perGruppo = co / g;
  if (k === 1 && s === 1 && g === 1) {
    // la più comune: un punto alla volta, tutti i canali
    for (let o = 0; o < co; o++) {
      const off = o * n;
      d.fill(b[o], off, off + n);
      for (let c = 0; c < ci; c++) {
        const v = w[o * ci + c];
        if (v === 0) continue;
        const ii = c * ni;
        for (let q = 0; q < n; q++) d[off + q] += v * ai[ii + q];
      }
    }
  } else {
    for (let o = 0; o < co; o++) {
      const off = o * n;
      d.fill(b[o], off, off + n);
      const gruppo = Math.floor(o / perGruppo);
      for (let c = 0; c < ci; c++) {
        const ii = (gruppo * ci + c) * ni;
        for (let ky = 0; ky < k; ky++) {
          for (let kx = 0; kx < k; kx++) {
            const v = w[((o * ci + c) * k + ky) * k + kx];
            if (v === 0) continue;
            const x0 = Math.max(0, Math.ceil((pl - kx) / s)), x1 = Math.min(wo, Math.floor((wi - 1 + pl - kx) / s) + 1);
            for (let y = 0; y < ho; y++) {
              const yy = y * s + ky - pt;
              if (yy < 0 || yy >= hi) continue;
              const riga = ii + yy * wi + kx - pl, dst = off + y * wo;
              if (s === 1) for (let x = x0; x < x1; x++) d[dst + x] += v * ai[riga + x];
              else for (let x = x0; x < x1; x++) d[dst + x] += v * ai[riga + x * s];
            }
          }
        }
      }
    }
  }
  attiva(d, p.a);
  return { d, c: co, h: ho, w: wo };
}

function finestra(a, p) {
  const { k, s, pt, pl, ho, wo } = p, massimo = p.op === 'max';
  const d = new Float32Array(a.c * ho * wo);
  for (let c = 0; c < a.c; c++) {
    const ii = c * a.h * a.w;
    for (let y = 0; y < ho; y++) for (let x = 0; x < wo; x++) {
      let r = massimo ? -Infinity : 0, n = 0;
      for (let ky = 0; ky < k; ky++) {
        const yy = y * s + ky - pt;
        if (yy < 0 || yy >= a.h) continue;
        for (let kx = 0; kx < k; kx++) {
          const xx = x * s + kx - pl;
          if (xx < 0 || xx >= a.w) continue;
          const v = a.d[ii + yy * a.w + xx];
          if (massimo) { if (v > r) r = v; } else { r += v; n++; }
        }
      }
      d[(c * ho + y) * wo + x] = massimo ? r : r / n;
    }
  }
  attiva(d, p.a);
  return { d, c: a.c, h: ho, w: wo };
}

function vicino(a, p) {
  const { ho, wo } = p, d = new Float32Array(a.c * ho * wo);
  const indice = (dst, fuori, dentro) => {
    if (p.angoli && fuori > 1) return Math.min(dentro - 1, Math.round(dst * (dentro - 1) / (fuori - 1)));
    const scala = dentro / fuori;
    return Math.min(dentro - 1, Math.floor(p.mezzo ? (dst + 0.5) * scala : dst * scala));
  };
  const ys = Array.from({ length: ho }, (_, y) => indice(y, ho, a.h));
  const xs = Array.from({ length: wo }, (_, x) => indice(x, wo, a.w));
  for (let c = 0; c < a.c; c++) for (let y = 0; y < ho; y++) {
    const da = (c * a.h + ys[y]) * a.w, a2 = (c * ho + y) * wo;
    for (let x = 0; x < wo; x++) d[a2 + x] = a.d[da + xs[x]];
  }
  return { d, c: a.c, h: ho, w: wo };
}

// Per YuNet: dimezzare con il massimo, raddoppiare ripetendo
function max2(a) {
  const ho = a.h >> 1, wo = a.w >> 1, d = new Float32Array(a.c * ho * wo);
  for (let c = 0; c < a.c; c++) for (let y = 0; y < ho; y++) for (let x = 0; x < wo; x++) {
    const i = c * a.h * a.w + 2 * y * a.w + 2 * x;
    d[(c * ho + y) * wo + x] = Math.max(a.d[i], a.d[i + 1], a.d[i + a.w], a.d[i + a.w + 1]);
  }
  return { d, c: a.c, h: ho, w: wo };
}
function su2(a) {
  const ho = a.h * 2, wo = a.w * 2, d = new Float32Array(a.c * ho * wo);
  for (let c = 0; c < a.c; c++) for (let y = 0; y < ho; y++) for (let x = 0; x < wo; x++) d[(c * ho + y) * wo + x] = a.d[(c * a.h + (y >> 1)) * a.w + (x >> 1)];
  return { d, c: a.c, h: ho, w: wo };
}

function pieno(a, p, pesi) {
  const w = pesi.subarray(p.w[0], p.w[0] + p.w[1]), b = pesi.subarray(p.b[0], p.b[0] + p.b[1]);
  const d = new Float32Array(p.co);
  for (let o = 0; o < p.co; o++) {
    let v = b[o];
    for (let i = 0, r = o * p.ci; i < p.ci; i++) v += w[r + i] * a.d[i];
    d[o] = v;
  }
  attiva(d, p.a);
  return { d, c: p.co, h: 1, w: 1 };
}

// Esegue una rete: ingresso già in ordine canale, riga, colonna.
// I tensori che non servono più si lasciano andare, per non riempire la memoria.
function esegui(rete, ingresso, C, H, W) {
  const { modello, pesi } = rete;
  if (!modello.ultimo) {
    const ultimo = new Map();
    modello.passi.forEach((p, i) => { ultimo.set(p.in, i); if (p.in2) ultimo.set(p.in2, i); });
    for (const nomi of Object.values(modello.teste)) for (const n of [].concat(nomi)) ultimo.set(n, Infinity);
    modello.ultimo = ultimo;
  }
  const t = new Map([[modello.ingresso, { d: ingresso, c: C, h: H, w: W }]]);
  modello.passi.forEach((p, i) => {
    const a = t.get(p.in);
    let r;
    if (p.op === 'conv') r = conv(a, p, pesi);
    else if (p.op === 'add') {
      const b = t.get(p.in2), d = new Float32Array(a.d.length);
      for (let j = 0; j < d.length; j++) d[j] = a.d[j] + b.d[j];
      attiva(d, p.a);
      r = { ...a, d };
    } else if (p.op === 'max' || p.op === 'media') r = finestra(a, p);
    else if (p.op === 'vicino') r = vicino(a, p);
    else if (p.op === 'pieno') r = pieno(a, p, pesi);
    else if (p.op === 'relu') { attiva(a.d, 'relu'); r = a; }
    else if (p.op === 'max2') r = max2(a);
    else if (p.op === 'su2') r = su2(a);
    else throw new Error('passo sconosciuto ' + p.op);
    t.set(p.out, r);
    if (modello.ultimo.get(p.in) === i) t.delete(p.in);
    if (p.in2 && modello.ultimo.get(p.in2) === i) t.delete(p.in2);
  });
  const uscite = {};
  for (const [nome, da] of Object.entries(modello.teste)) uscite[nome] = Array.isArray(da) ? da.map((n) => t.get(n)) : t.get(da);
  return uscite;
}

// Da una foto (pixel RGBA già alla misura giusta) all'ingresso della rete
function ingressoDaPixel(px, lato, media, scala) {
  const n = lato * lato, d = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    d[i] = (px[i * 4] - media) / scala;
    d[n + i] = (px[i * 4 + 1] - media) / scala;
    d[2 * n + i] = (px[i * 4 + 2] - media) / scala;
  }
  return d;
}

// ---------- Modello A: che cosa mostra la foto (EfficientNet-Lite0, 1000 categorie) ----------
function classifica(rete, px) {
  const lato = rete.modello.lato[0];
  const u = esegui(rete, ingressoDaPixel(px, lato, 127, 128), 3, lato, lato);
  const z = u.punti[0].d;
  let massimo = -Infinity;
  for (const v of z) if (v > massimo) massimo = v;
  const e = Array.from(z, (v) => Math.exp(v - massimo)), somma = e.reduce((s, v) => s + v, 0);
  return e.map((v, i) => ({ i, p: v / somma })).sort((a, b) => b.p - a.p).slice(0, 5)
    .map(({ i, p }) => ({ i, cosa: rete.modello.etichette[i], quanto: +p.toFixed(3) }));
}

// ---------- Modello B: chi e che cosa c'è, e dove (EfficientDet-Lite0, 80 categorie) ----------
// Le «ancore» sono i riquadri di partenza: per ogni casella di cinque griglie,
// tre misure per tre forme. La rete dice quanto spostarle e allargarle.
function ancore(lato) {
  const elenco = [];
  for (let livello = 3; livello <= 7; livello++) {
    const n = Math.ceil(lato / 2 ** livello), base = 3 / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      for (let j = 0; j < 3; j++) for (const r of [1, 2, 0.5]) {
        const m = base * 2 ** (j / 3);
        elenco.push({ x: (x + 0.5) / n, y: (y + 0.5) / n, w: m * Math.sqrt(r), h: m / Math.sqrt(r) });
      }
    }
  }
  return elenco;
}

function rileva(rete, px, soglia = 0.35) {
  const lato = rete.modello.lato[0];
  const u = esegui(rete, ingressoDaPixel(px, lato, 127.5, 127.5), 3, lato, lato);
  const tutte = rete.ancore || (rete.ancore = ancore(lato));
  const etichette = rete.modello.etichette, nc = etichette.length;
  const trovati = [];
  let base = 0;
  u.classi.forEach((cl, livello) => {
    const bx = u.riquadri[livello], n = cl.h * cl.w, na = cl.c / nc;
    for (let q = 0; q < n; q++) {
      for (let a = 0; a < na; a++) {
        let meglio = -Infinity, quale = -1;
        for (let c = 0; c < nc; c++) {
          const v = cl.d[(a * nc + c) * n + q];
          if (v > meglio) { meglio = v; quale = c; }
        }
        const punti = 1 / (1 + Math.exp(-meglio));
        if (punti < soglia || etichette[quale] === '???') continue;
        const an = tutte[base + q * na + a];
        const r = (k) => bx.d[(a * 4 + k) * n + q];
        // spostamenti nell'ordine y, x, altezza, larghezza
        const cy = an.y + r(0) * an.h, cx = an.x + r(1) * an.w;
        const h = an.h * Math.exp(r(2)), w = an.w * Math.exp(r(3));
        trovati.push({ cosa: etichette[quale], punti, x: cx - w / 2, y: cy - h / 2, w, h });
      }
    }
    base += n * na;
  });
  // Di più riquadri sulla stessa cosa si tiene il più sicuro
  trovati.sort((a, b) => b.punti - a.punti);
  const comune = (a, b) => {
    const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
    const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return (x * y) / (a.w * a.h + b.w * b.h - x * y);
  };
  const tenuti = [];
  for (const f of trovati) if (tenuti.every((t) => t.cosa !== f.cosa || comune(t, f) < 0.5)) tenuti.push(f);
  return tenuti.slice(0, 20).map((f) => {
    const x = Math.max(0, f.x), y = Math.max(0, f.y);
    return { cosa: f.cosa, quanto: +f.punti.toFixed(3), x: +x.toFixed(4), y: +y.toFixed(4),
      w: +(Math.min(1, f.x + f.w) - x).toFixed(4), h: +(Math.min(1, f.y + f.h) - y).toFixed(4) };
  });
}

// ---------- I volti (YuNet, lo stesso modello di Menabò) ----------
const sigmoide = (v) => 1 / (1 + Math.exp(-v));
function comune(a, b) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (x * y) / (a.w * a.h + b.w * b.h - x * y);
}
function cercaVolti(rete, bitmap, lato) {
  const scala = Math.min(1, lato / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scala)), h = Math.max(1, Math.round(bitmap.height * scala));
  const W = Math.ceil(w / 32) * 32, H = Math.ceil(h / 32) * 32;
  const tela = new OffscreenCanvas(W, H);
  const g = tela.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, w, h);
  const px = g.getImageData(0, 0, W, H).data, n = W * H, ingresso = new Float32Array(3 * n);
  // YuNet vuole i colori nell'ordine blu, verde, rosso, da 0 a 255
  for (let i = 0; i < n; i++) { ingresso[i] = px[i * 4 + 2]; ingresso[n + i] = px[i * 4 + 1]; ingresso[2 * n + i] = px[i * 4]; }
  const u = esegui(rete, ingresso, 3, H, W);
  const trovati = [];
  for (const passo of [8, 16, 32]) {
    const colonne = W / passo, righe = H / passo, m = colonne * righe;
    const cls = u['cls_' + passo].d, obj = u['obj_' + passo].d, bb = u['bbox_' + passo].d, kp = u['kps_' + passo].d;
    for (let r = 0; r < righe; r++) for (let c = 0; c < colonne; c++) {
      const i = r * colonne + c;
      const punti = Math.sqrt(sigmoide(cls[i]) * sigmoide(obj[i]));
      if (punti < 0.75) continue;
      const cx = (c + bb[i]) * passo, cy = (r + bb[m + i]) * passo;
      const fw = Math.exp(bb[2 * m + i]) * passo, fh = Math.exp(bb[3 * m + i]) * passo;
      // i cinque punti: occhio destro, occhio sinistro, naso, angoli della bocca
      const segni = [];
      for (let k = 0; k < 5; k++) segni.push([((c + kp[(2 * k) * m + i]) * passo) / w, ((r + kp[(2 * k + 1) * m + i]) * passo) / h]);
      trovati.push({ x: (cx - fw / 2) / w, y: (cy - fh / 2) / h, w: fw / w, h: fh / h, punti, segni });
    }
  }
  trovati.sort((a, b) => b.punti - a.punti);
  const tenuti = [];
  for (const f of trovati) if (tenuti.every((t) => comune(t, f) < 0.3)) tenuti.push(f);
  return tenuti.map((f) => {
    const x = Math.max(0, f.x), y = Math.max(0, f.y);
    // dove guarda: il naso rispetto al centro degli occhi, in proporzione alla distanza fra gli occhi
    const [od, os, naso] = f.segni, occhi = Math.hypot(os[0] - od[0], os[1] - od[1]) || 1e-6;
    const sguardo = (naso[0] - (od[0] + os[0]) / 2) / occhi;
    return { x: +x.toFixed(4), y: +y.toFixed(4), w: +(Math.min(1, f.x + f.w) - x).toFixed(4), h: +(Math.min(1, f.y + f.h) - y).toFixed(4),
      punti: +f.punti.toFixed(3), sguardo: +sguardo.toFixed(2), segni: f.segni };
  });
}

// ---------- Le misure senza modelli ----------
// Pixel grigi di una foto ridotta: la luce di ogni punto, da 0 a 255
function grigi(bitmap, lato) {
  const scala = Math.min(1, lato / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(8, Math.round(bitmap.width * scala)), h = Math.max(8, Math.round(bitmap.height * scala));
  const tela = new OffscreenCanvas(w, h);
  const g = tela.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, l = new Float32Array(w * h);
  for (let i = 0; i < l.length; i++) l[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  return { l, w, h, px };
}

// La nitidezza: quanto cambia la luce da un punto ai vicini (laplaciano).
// Si guarda la zona più nitida, non la media: lo sfondo sfocato di un ritratto va bene.
function nitidezza({ l, w, h }) {
  const G = 4, somme = new Float64Array(G * G), quadrati = new Float64Array(G * G), conti = new Float64Array(G * G);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const v = l[i - 1] + l[i + 1] + l[i - w] + l[i + w] - 4 * l[i];
    const c = Math.min(G - 1, (y * G / h) | 0) * G + Math.min(G - 1, (x * G / w) | 0);
    somme[c] += v; quadrati[c] += v * v; conti[c]++;
  }
  const varianze = [];
  for (let c = 0; c < G * G; c++) if (conti[c]) { const m = somme[c] / conti[c]; varianze.push(quadrati[c] / conti[c] - m * m); }
  varianze.sort((a, b) => b - a);
  // la seconda zona più nitida: una sola macchia di dettaglio non basta
  return +Math.sqrt(varianze[Math.min(1, varianze.length - 1)] || 0).toFixed(2);
}

function luce({ l }) {
  let somma = 0, scure = 0, bruciate = 0;
  for (const v of l) { somma += v; if (v < 20) scure++; else if (v > 248) bruciate++; }
  return { media: Math.round(somma / l.length), scure: +(scure / l.length).toFixed(3), bruciate: +(bruciate / l.length).toFixed(3) };
}

// L'impronta: la foto ridotta a 9×8 punti grigi; ogni bit dice se un punto è più chiaro del vicino.
// Due foto quasi uguali hanno impronte quasi uguali.
function impronta(bitmap) {
  const tela = new OffscreenCanvas(9, 8);
  const g = tela.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, 9, 8);
  const px = g.getImageData(0, 0, 9, 8).data;
  const v = (x, y) => { const i = (y * 9 + x) * 4; return 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]; };
  let bit = '';
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bit += v(x, y) > v(x + 1, y) ? '1' : '0';
  return bit;
}
// I colori della foto ridotta a 8×8: due foto quasi uguali hanno anche gli stessi colori negli stessi posti
function coloriPiccoli(bitmap) {
  const tela = new OffscreenCanvas(8, 8);
  const g = tela.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, 8, 8);
  const px = g.getImageData(0, 0, 8, 8).data, c = [];
  for (let i = 0; i < 64; i++) c.push(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]);
  return c;
}

// La parte importante dove non ci sono persone: dettagli e colori che si staccano dalla media
// (la stessa idea di Menabò); poi il rettangolo più piccolo che ne tiene più della metà.
function parteImportante({ l, w, h, px }) {
  const n = w * h;
  let mr = 0, mg = 0, mb = 0;
  for (let i = 0; i < n; i++) { mr += px[i * 4]; mg += px[i * 4 + 1]; mb += px[i * 4 + 2]; }
  mr /= n; mg /= n; mb /= n;
  const G = 16, gw = w >= h ? G : Math.max(4, Math.round(G * w / h)), gh = h > w ? G : Math.max(4, Math.round(G * h / w));
  const caselle = new Float64Array(gw * gh);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const dettaglio = (Math.abs(l[i + 1] - l[i - 1]) + Math.abs(l[i + w] - l[i - w])) / 510;
    const colore = Math.hypot(px[i * 4] - mr, px[i * 4 + 1] - mg, px[i * 4 + 2] - mb) / 441;
    caselle[Math.min(gh - 1, (y * gh / h) | 0) * gw + Math.min(gw - 1, (x * gw / w) | 0)] += dettaglio + 0.6 * colore * colore;
  }
  const somme = new Float64Array((gw + 1) * (gh + 1));
  for (let y = 0; y < gh; y++) {
    let riga = 0;
    for (let x = 0; x < gw; x++) { riga += caselle[y * gw + x]; somme[(y + 1) * (gw + 1) + x + 1] = somme[y * (gw + 1) + x + 1] + riga; }
  }
  const somma = (x0, y0, x1, y1) => somme[y1 * (gw + 1) + x1] - somme[y0 * (gw + 1) + x1] - somme[y1 * (gw + 1) + x0] + somme[y0 * (gw + 1) + x0];
  const tutto = somma(0, 0, gw, gh);
  if (tutto <= 0) return { x: 0.25, y: 0.25, w: 0.5, h: 0.5 };
  let meglio = [0, 0, gw, gh], area = Infinity;
  for (let x0 = 0; x0 < gw; x0++) for (let x1 = x0 + 1; x1 <= gw; x1++) {
    for (let y0 = 0; y0 < gh; y0++) for (let y1 = y0 + 1; y1 <= gh; y1++) {
      const a = (x1 - x0) * (y1 - y0);
      if (a >= area) break;
      if (somma(x0, y0, x1, y1) >= 0.55 * tutto) { area = a; meglio = [x0, y0, x1, y1]; break; }
    }
  }
  const [x0, y0, x1, y1] = meglio;
  return { x: x0 / gw, y: y0 / gh, w: (x1 - x0) / gw, h: (y1 - y0) / gh };
}

// ---------- Occhi aperti e sorrisi (decisione N8: misure del codice, senza modelli nuovi) ----------
// Dai cinque punti di YuNet: si guarda il volto nella foto intera, girato come la riga degli occhi,
// con la distanza fra gli occhi come unità di misura. Torna le misure, oppure null se il volto è
// troppo piccolo o di profilo: allora non si dice niente.
function guardaVolto(bitmap, v) {
  const W = bitmap.width, H = bitmap.height;
  const [od, os, , bd, bs] = v.segni.map(([x, y]) => [x * W, y * H]);
  const d = Math.hypot(os[0] - od[0], os[1] - od[1]);
  if (d < 20 || Math.abs(v.sguardo) > 0.35) return null;
  // la riga degli occhi (u) e la direzione verso la bocca (g)
  const u = [(os[0] - od[0]) / d, (os[1] - od[1]) / d], g = [-u[1], u[0]];
  // un ritaglio del volto, ridotto in modo che fra gli occhi ci siano 48 punti
  const s = Math.min(1, 48 / d);
  const xs = [od[0], os[0], bd[0], bs[0]], ys = [od[1], os[1], bd[1], bs[1]];
  const x0 = Math.max(0, Math.min(...xs) - 0.7 * d), y0 = Math.max(0, Math.min(...ys) - 0.7 * d);
  const x1 = Math.min(W, Math.max(...xs) + 0.7 * d), y1 = Math.min(H, Math.max(...ys) + 0.7 * d);
  const cw = Math.max(2, Math.round((x1 - x0) * s)), ch = Math.max(2, Math.round((y1 - y0) * s));
  const tela = new OffscreenCanvas(cw, ch);
  const c = tela.getContext('2d', { willReadFrequently: true });
  c.drawImage(bitmap, x0, y0, x1 - x0, y1 - y0, 0, 0, cw, ch);
  const px = c.getImageData(0, 0, cw, ch).data;
  // un punto del volto: da un centro, a passi di «distanza fra gli occhi» lungo u e g
  const punto = (centro, a, b) => {
    const x = Math.round((centro[0] + (a * u[0] + b * g[0]) * d - x0) * s), y = Math.round((centro[1] + (a * u[1] + b * g[1]) * d - y0) * s);
    if (x < 0 || y < 0 || x >= cw || y >= ch) return null;
    const i = (y * cw + x) * 4;
    return [0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2], Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2])];
  };
  const zona = (centro, a0, a1, b0, b1) => {
    const passo = 1 / 48, fuori = [];
    for (let b = b0; b <= b1; b += passo) for (let a = a0; a <= a1; a += passo) { const p = punto(centro, a, b); if (p) fuori.push(p); }
    return fuori;
  };
  const media = (l) => l.reduce((t, p) => t + p[0], 0) / (l.length || 1);
  // la pelle: le guance, sotto gli occhi
  const pelle = media([...zona(od, -0.12, 0.12, 0.38, 0.52), ...zona(os, -0.12, 0.12, 0.38, 0.52)]);
  if (pelle < 25) return null;
  // Gli occhi: aperti, si vede la parte scura (iride e pupilla), alta un quinto della distanza fra gli occhi;
  // chiusi, solo la riga sottile delle ciglia. Si misura la colonna scura più alta vicino al punto dell'occhio.
  const altezzaScura = (centro) => {
    let meglio = 0;
    for (let a = -0.18; a <= 0.18; a += 1 / 48) {
      let corsa = 0;
      for (let b = -0.18; b <= 0.18; b += 1 / 48) {
        const p = punto(centro, a, b);
        corsa = p && p[0] < pelle * 0.6 ? corsa + 1 : 0;
        if (corsa > meglio) meglio = corsa;
      }
    }
    return meglio / 48;
  };
  const occhi = [altezzaScura(od), altezzaScura(os)];
  // La bocca: in un sorriso la riga delle labbra scende al centro e sale ai lati; a volte si vedono i denti
  const centro = [(bd[0] + bs[0]) / 2, (bd[1] + bs[1]) / 2];
  const larga = Math.hypot(bs[0] - bd[0], bs[1] - bd[1]) / d;
  const rigaScura = (a) => {
    let riga = 0, piuScuro = Infinity;
    for (let b = -0.2; b <= 0.25; b += 1 / 48) {
      const l = zona(centro, a - 0.03, a + 0.03, b, b);
      const m = media(l);
      if (l.length && m < piuScuro) { piuScuro = m; riga = b; }
    }
    return riga;
  };
  const riga = rigaScura(0) - (rigaScura(-0.3 * larga) + rigaScura(0.3 * larga)) / 2;
  const bocca = zona(centro, -0.35 * larga, 0.35 * larga, -0.05, 0.12);
  const denti = bocca.filter((p) => p[0] > pelle * 1.1 && p[1] < 45).length / (bocca.length || 1);
  return { distanza: Math.round(d), occhi: occhi.map((x) => +x.toFixed(3)), larga: +larga.toFixed(2), riga: +riga.toFixed(3), denti: +denti.toFixed(3) };
}

// Lo sfondo morbido: quanto la parte importante è più nitida del resto della foto
function profondita({ l, w, h }, parte) {
  const dentro = [0, 0, 0], fuori = [0, 0, 0];
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, v = l[i - 1] + l[i + 1] + l[i - w] + l[i + w] - 4 * l[i];
    const qui = x / w >= parte.x && x / w <= parte.x + parte.w && y / h >= parte.y && y / h <= parte.y + parte.h ? dentro : fuori;
    qui[0] += v; qui[1] += v * v; qui[2]++;
  }
  const dev = ([s, q, n]) => (n ? Math.sqrt(Math.max(0, q / n - (s / n) ** 2)) : 0);
  if (dentro[2] < 50 || fuori[2] < 50) return null;
  return +(dev(dentro) / Math.max(0.5, dev(fuori))).toFixed(2);
}

// I pixel di una foto stirata in un quadrato, per i modelli A e B
function quadrato(bitmap, lato) {
  const tela = new OffscreenCanvas(lato, lato);
  const g = tela.getContext('2d', { willReadFrequently: true });
  g.drawImage(bitmap, 0, 0, lato, lato);
  return g.getImageData(0, 0, lato, lato).data;
}

// Tutto lo sguardo su una foto
function guarda(bitmap) {
  const t0 = Date.now();
  const r = { w: bitmap.width, h: bitmap.height };
  if (reti.volti) {
    r.volti = cercaVolti(reti.volti, bitmap, 640);
    // un volto che riempie la foto si vede meglio da lontano
    if (!r.volti.length) r.volti = cercaVolti(reti.volti, bitmap, 256);
  } else r.volti = [];
  r.cosa = reti.cosa ? classifica(reti.cosa, quadrato(bitmap, reti.cosa.modello.lato[0])) : [];
  r.chi = reti.chi ? rileva(reti.chi, quadrato(bitmap, reti.chi.modello.lato[0])) : [];
  const gr = grigi(bitmap, 512);
  r.nitidezza = nitidezza(gr);
  r.luce = luce(gr);
  r.impronta = impronta(bitmap);
  r.colori = coloriPiccoli(bitmap);
  // La parte importante: i volti e le persone o gli animali trovati, se ci sono
  const vivi = [...r.volti, ...r.chi.filter((c) => c.quanto >= 0.5 && VIVI.has(c.cosa))];
  if (vivi.length) {
    const x0 = Math.min(...vivi.map((v) => v.x)), y0 = Math.min(...vivi.map((v) => v.y));
    const x1 = Math.max(...vivi.map((v) => v.x + v.w)), y1 = Math.max(...vivi.map((v) => v.y + v.h));
    r.parte = { x: +x0.toFixed(4), y: +y0.toFixed(4), w: +(x1 - x0).toFixed(4), h: +(y1 - y0).toFixed(4), da: 'persone' };
  } else {
    const p = parteImportante(grigi(bitmap, 96));
    r.parte = { x: +p.x.toFixed(4), y: +p.y.toFixed(4), w: +p.w.toFixed(4), h: +p.h.toFixed(4), da: 'dettagli' };
  }
  // Occhi e sorrisi di ogni volto; i cinque punti non servono più alla pagina
  for (const v of r.volti) {
    try { v.misure = guardaVolto(bitmap, v); } catch { v.misure = null; }
    delete v.segni;
  }
  r.profondita = profondita(gr, r.parte);
  r.ms = Date.now() - t0;
  return r;
}
// Le misure del setaccio: nitidezza, luce, impronta e colori, senza modelli
function misuraVeloce(bitmap) {
  const gr = grigi(bitmap, 360);
  return { nitidezza: nitidezza(gr), luce: luce(gr), impronta: impronta(bitmap), colori: coloriPiccoli(bitmap) };
}
const VIVI = new Set(['person', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow', 'elephant', 'bear', 'zebra', 'giraffe']);

// ---------- Il lavoratore ----------
const reti = {};
function prepara(nome, modello, dati) {
  reti[nome] = { modello, pesi: modello.mezzi ? da16(dati) : new Float32Array(dati) };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = async (e) => {
    const m = e.data;
    if (m.tipo === 'modello') { prepara(m.nome, m.modello, m.dati); self.postMessage({ tipo: 'pronto', nome: m.nome }); return; }
    if (m.tipo === 'guarda') {
      try {
        const bitmap = await createImageBitmap(m.file);
        const r = guarda(bitmap);
        bitmap.close();
        self.postMessage({ tipo: 'sguardo', id: m.id, r });
      } catch (err) {
        self.postMessage({ tipo: 'sguardo', id: m.id, errore: String(err) });
      }
      return;
    }
    // Il setaccio (tappa S2): solo le misure senza modelli, sulla miniatura che il cielo ha già.
    // Pochi millesimi di secondo per foto: si fa su tutte, anche su mille.
    if (m.tipo === 'misura') {
      try {
        const bitmap = await createImageBitmap(m.file);
        const r = misuraVeloce(bitmap);
        bitmap.close();
        self.postMessage({ tipo: 'misura', id: m.id, r });
      } catch (err) {
        self.postMessage({ tipo: 'misura', id: m.id, errore: String(err) });
      }
      return;
    }
    // La pagina di prova dei modelli: un modello alla volta
    const { id, file, compito } = m;
    try {
      const rete = reti[compito];
      const bitmap = await createImageBitmap(file);
      const px = quadrato(bitmap, rete.modello.lato[0]);
      bitmap.close();
      const inizio = performance.now();
      const risultato = compito === 'cosa' ? classifica(rete, px) : rileva(rete, px);
      self.postMessage({ id, compito, risultato, ms: Math.round(performance.now() - inizio) });
    } catch (err) {
      self.postMessage({ id, compito, errore: String(err) });
    }
  };
}

if (typeof module !== 'undefined') module.exports = { esegui, classifica, rileva, ancore, da16, prepara, reti };
