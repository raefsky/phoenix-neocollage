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
  const { k, s, g, co, ci, pt, pl, ho, wo } = p;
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
    for (const nomi of Object.values(modello.teste)) for (const n of nomi) ultimo.set(n, Infinity);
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
    else throw new Error('passo sconosciuto ' + p.op);
    t.set(p.out, r);
    if (modello.ultimo.get(p.in) === i) t.delete(p.in);
    if (p.in2 && modello.ultimo.get(p.in2) === i) t.delete(p.in2);
  });
  const uscite = {};
  for (const [nome, da] of Object.entries(modello.teste)) uscite[nome] = da.map((n) => t.get(n));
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
    .map(({ i, p }) => ({ cosa: rete.modello.etichette[i], quanto: +p.toFixed(3) }));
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

// ---------- Il lavoratore ----------
const reti = {};
function prepara(nome, modello, dati) {
  reti[nome] = { modello, pesi: modello.mezzi ? da16(dati) : new Float32Array(dati) };
}

if (typeof self !== 'undefined' && typeof self.postMessage === 'function' && typeof window === 'undefined') {
  self.onmessage = async (e) => {
    const m = e.data;
    if (m.tipo === 'modello') { prepara(m.nome, m.modello, m.dati); self.postMessage({ tipo: 'pronto', nome: m.nome }); return; }
    const { id, file, compito } = m;
    try {
      const rete = reti[compito];
      const lato = rete.modello.lato[0];
      const bitmap = await createImageBitmap(file);
      const tela = new OffscreenCanvas(lato, lato);
      const g = tela.getContext('2d', { willReadFrequently: true });
      g.drawImage(bitmap, 0, 0, lato, lato);
      bitmap.close();
      const px = g.getImageData(0, 0, lato, lato).data;
      const inizio = performance.now();
      const risultato = compito === 'cosa' ? classifica(rete, px) : rileva(rete, px);
      self.postMessage({ id, compito, risultato, ms: Math.round(performance.now() - inizio) });
    } catch (err) {
      self.postMessage({ id, compito, errore: String(err) });
    }
  };
}

if (typeof module !== 'undefined') module.exports = { esegui, classifica, rileva, ancore, da16, prepara, reti };
