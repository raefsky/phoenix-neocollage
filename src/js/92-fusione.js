// La fusione morbida (tappa 7): le foto si incontrano lungo cuciture che seguono le loro forme.
// Ogni foto si allunga un poco sotto le vicine. Nella striscia comune la cucitura passa dove
// le due foto si somigliano di più, e mai sopra una parte importante. Lungo la cucitura
// i colori si fondono in una fascia larga e i dettagli in una fascia stretta: così non restano
// gradini di colore né immagini doppie.
// Qui non si usa la pagina: si lavora sui punti delle immagini, per poter provare tutto anche fuori dal browser.

const MARGINE_CUCITURA = 0.04; // metà della striscia comune, in frazione del lato corto del foglio
const ZOOM_MASSIMO = 1.25;     // quanto si può ingrandire una foto per avere un po' di bordo in più

// Quale parte della foto serve per riempire la casella e, attorno, i margini sotto le vicine.
// q: la parte che si vede nella casella (frazioni della foto); cw, ch: la casella in punti;
// margini: [sinistra, destra, sopra, sotto] in punti. Se la foto non ha abbastanza bordo,
// la si ingrandisce un poco, senza mai tagliare la parte importante.
function finestraEstesa(q, parte, cw, ch, [ml, mr, mt, mb]) {
  const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
  const entro = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  for (let z = 1; z <= ZOOM_MASSIMO + 1e-9; z += 0.01) {
    const w = q.w / z, h = q.h / z;
    if (parte && (w < parte.w - 1e-9 || h < parte.h - 1e-9)) break;
    const ax = (ml * w) / cw, bx = (mr * w) / cw, ay = (mt * h) / ch, by = (mb * h) / ch;
    const loX = Math.max(ax, parte ? parte.x + parte.w - w : 0), hiX = Math.min(1 - w - bx, parte ? parte.x : 1);
    const loY = Math.max(ay, parte ? parte.y + parte.h - h : 0), hiY = Math.min(1 - h - by, parte ? parte.y : 1);
    if (loX <= hiX + 1e-9 && loY <= hiY + 1e-9) {
      const x = entro(cx - w / 2, loX, hiX), y = entro(cy - h / 2, loY, hiY);
      return { nucleo: { x, y, w, h }, estesa: { x: x - ax, y: y - ay, w: w + ax + bx, h: h + ay + by }, zoom: z };
    }
  }
  // non basta: si tiene la casella com'è, e la cucitura resta dove la foto c'è
  return { nucleo: q, estesa: { x: q.x - (ml * q.w) / cw, y: q.y - (mt * q.h) / ch, w: q.w * (1 + (ml + mr) / cw), h: q.h * (1 + (mt + mb) / ch) }, zoom: 1 };
}

// L'accordo dei colori: ogni foto avvicina un poco la sua tinta media a quella di tutte.
// La luce e il contrasto restano quelli della foto: cambia solo la dominante di colore.
// tessere: [{ img: {data, width, height}, E, cella }]; forza: da 0 a 1.
function accordaColori(tessere, forza = 0.35) {
  const luce = (c) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
  const stat = tessere.map((t) => {
    const s = [0, 0, 0];
    let n = 0;
    for (let y = t.cella.y0; y < t.cella.y1; y += 2) {
      for (let x = t.cella.x0; x < t.cella.x1; x += 2) {
        const i = ((y - t.E.y0) * t.img.width + (x - t.E.x0)) * 4;
        for (let c = 0; c < 3; c++) s[c] += t.img.data[i + c];
        n++;
      }
    }
    const media = s.map((v) => v / n);
    return { tinta: media.map((v) => v - luce(media)), peso: (t.cella.x1 - t.cella.x0) * (t.cella.y1 - t.cella.y0) };
  });
  const tot = stat.reduce((a, s) => a + s.peso, 0);
  const tinta = [0, 1, 2].map((c) => stat.reduce((a, s) => a + s.tinta[c] * s.peso, 0) / tot);
  tessere.forEach((t, k) => {
    const spinta = [0, 1, 2].map((c) => Math.max(-10, Math.min(10, forza * (tinta[c] - stat[k].tinta[c]))));
    const d = t.img.data;
    for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] += spinta[c];
  });
}

// Il collage morbido. tessere: [{ cella, E, img, parte }], tutto in punti del foglio:
//   cella: il posto della foto {x0, y0, x1, y1}; E: dove arriva l'immagine allungata;
//   img: l'immagine allungata {data, width, height}, trasparente dove la foto non c'è;
//   parte: la parte importante nel foglio, o null.
// Torna i punti del foglio e le cuciture trovate.
function cuciMorbido({ W, H, tessere, margine }) {
  const out = new Uint8ClampedArray(W * H * 4);
  for (const t of tessere) {
    const { img, E, cella } = t;
    for (let y = cella.y0; y < cella.y1; y++) {
      let i = ((y - E.y0) * img.width + (cella.x0 - E.x0)) * 4, o = (y * W + cella.x0) * 4;
      for (let x = cella.x0; x < cella.x1; x++, i += 4, o += 4) {
        out[o] = img.data[i]; out[o + 1] = img.data[i + 1]; out[o + 2] = img.data[i + 2]; out[o + 3] = 255;
      }
    }
  }
  const cuciture = [];
  for (let i = 0; i < tessere.length; i++) {
    for (let j = 0; j < tessere.length; j++) {
      if (i === j) continue;
      const A = tessere[i], B = tessere[j], a = A.cella, b = B.cella;
      // A sta a sinistra di B, o sopra
      if (a.x1 === b.x0) {
        const s0 = Math.max(a.y0, b.y0), s1 = Math.min(a.y1, b.y1);
        if (s1 - s0 < 4) continue;
        const m = Math.max(0, Math.min(margine, Math.floor(0.35 * (a.x1 - a.x0)), Math.floor(0.35 * (b.x1 - b.x0))));
        cuciture.push(cuci(out, W, A, B, { verticale: true, c: a.x1, s0, s1, m, apertoInizio: s0 > 0, apertoFine: s1 < H }));
      } else if (a.y1 === b.y0) {
        const s0 = Math.max(a.x0, b.x0), s1 = Math.min(a.x1, b.x1);
        if (s1 - s0 < 4) continue;
        const m = Math.max(0, Math.min(margine, Math.floor(0.35 * (a.y1 - a.y0)), Math.floor(0.35 * (b.y1 - b.y0))));
        cuciture.push(cuci(out, W, A, B, { verticale: false, c: a.y1, s0, s1, m, apertoInizio: s0 > 0, apertoFine: s1 < W }));
      }
    }
  }
  return { data: out, cuciture };
}

// Una cucitura fra A (a sinistra o sopra) e B, lungo il taglio c, da s0 a s1.
// Lungo il taglio si conta t, di traverso o (negativo dalla parte di A).
function cuci(out, W, A, B, { verticale, c, s0, s1, m, apertoInizio, apertoFine }) {
  const L = s1 - s0, n = 2 * m;
  const d = new Int16Array(L);
  if (m < 2) return { verticale, c, s0, s1, m, d };
  const xy = verticale ? (t, o) => [c + o, s0 + t] : (t, o) => [s0 + t, c + o];
  const leggi = (T, x, y, dove, k) => {
    const E = T.E;
    if (x < E.x0 || x >= E.x1 || y < E.y0 || y >= E.y1) return 0;
    const i = ((y - E.y0) * T.img.width + (x - E.x0)) * 4;
    if (T.img.data[i + 3] < 250) return 0;
    dove[k * 3] = T.img.data[i]; dove[k * 3 + 1] = T.img.data[i + 1]; dove[k * 3 + 2] = T.img.data[i + 2];
    return 1;
  };
  const pa = new Float32Array(L * n * 3), pb = new Float32Array(L * n * 3);
  const ca = new Uint8Array(L * n), cb = new Uint8Array(L * n);
  for (let t = 0; t < L; t++) {
    for (let o = -m; o < m; o++) {
      const k = t * n + o + m, [x, y] = xy(t, o);
      ca[k] = leggi(A, x, y, pa, k); cb[k] = leggi(B, x, y, pb, k);
    }
  }
  // Dove può passare la cucitura, riga per riga: dentro la striscia (che si stringe vicino agli incroci),
  // dove tutte e due le foto ci sono, e lontano dalle parti importanti
  const largo = new Int16Array(L), basso = new Int16Array(L), alto = new Int16Array(L);
  const latoA = new Int16Array(L), latoB = new Int16Array(L); // fin dove la sfumatura può arrivare
  const stacco = Math.max(2, Math.round(m * 0.15));
  for (let t = 0; t < L; t++) {
    let mt = m;
    if (apertoInizio) mt = Math.min(mt, t);
    if (apertoFine) mt = Math.min(mt, L - 1 - t);
    largo[t] = mt;
    let lo = -mt, hi = mt;
    // fin dove A copre, dal taglio verso B; da dove B copre, verso A
    let aC = -1; while (aC + 1 < m && ca[t * n + aC + 1 + m]) aC++;
    let bC = 0; while (bC - 1 >= -m && cb[t * n + bC - 1 + m]) bC--;
    hi = Math.min(hi, aC + 1); lo = Math.max(lo, bC);
    let fineA = -mt, inizioB = mt;
    const [px, py] = xy(t, 0);
    const lungo = verticale ? py : px;
    if (A.parte && lungo >= (verticale ? A.parte.y0 : A.parte.x0) && lungo < (verticale ? A.parte.y1 : A.parte.x1)) {
      const ultimo = (verticale ? A.parte.x1 : A.parte.y1) - 1 - c;
      if (ultimo >= -mt) { fineA = Math.min(0, ultimo + 1); lo = Math.max(lo, Math.min(0, ultimo + 1 + stacco)); }
    }
    if (B.parte && lungo >= (verticale ? B.parte.y0 : B.parte.x0) && lungo < (verticale ? B.parte.y1 : B.parte.x1)) {
      const primo = (verticale ? B.parte.x0 : B.parte.y0) - c;
      if (primo < mt) { inizioB = Math.max(0, primo); hi = Math.min(hi, Math.max(0, primo - stacco)); }
    }
    if (lo > hi) { lo = 0; hi = 0; }
    basso[t] = lo; alto[t] = hi;
    latoA[t] = Math.max(fineA, bC); latoB[t] = Math.min(inizioB, aC + 1);
  }
  // Quanto costa far passare la cucitura fra o-1 e o: le foto devono somigliarsi, nei colori e nei contorni
  const diff = new Float32Array(L * n);
  for (let t = 0; t < L; t++) {
    for (let o = 0; o < n; o++) {
      const k = t * n + o;
      if (!ca[k] || !cb[k]) { diff[k] = 0.6; continue; }
      let v = 0;
      for (let ch = 0; ch < 3; ch++) {
        const dd = pa[k * 3 + ch] - pb[k * 3 + ch];
        v += Math.abs(dd);
        if (o + 1 < n && ca[k + 1] && cb[k + 1]) v += 0.5 * Math.abs(pa[(k + 1) * 3 + ch] - pb[(k + 1) * 3 + ch] - dd);
        if (t + 1 < L && ca[k + n] && cb[k + n]) v += 0.5 * Math.abs(pa[(k + n) * 3 + ch] - pb[(k + n) * 3 + ch] - dd);
      }
      diff[k] = v / 765;
    }
  }
  const lati = 2 * m + 1;
  const costo = new Float32Array(L * lati).fill(Infinity), da = new Int8Array(L * lati);
  const passo = (t, dd) => {
    const o0 = dd - 1 + m, o1 = dd + m;
    const v0 = o0 >= 0 ? diff[t * n + o0] : 0.6, v1 = o1 < n ? diff[t * n + o1] : 0.6;
    return (v0 + v1) / 2 + 0.08 * Math.abs(dd) / m;
  };
  for (let dd = basso[0]; dd <= alto[0]; dd++) costo[dd + m] = passo(0, dd);
  for (let t = 1; t < L; t++) {
    for (let dd = basso[t]; dd <= alto[t]; dd++) {
      let meglio = Infinity, scelta = 0;
      for (let s = -1; s <= 1; s++) {
        const p = dd + s;
        if (p < -m || p > m) continue;
        const v = costo[(t - 1) * lati + p + m] + (s ? 0.03 : 0); // una cucitura che non trema
        if (v < meglio) { meglio = v; scelta = s; }
      }
      if (meglio < Infinity) { costo[t * lati + dd + m] = meglio + passo(t, dd); da[t * lati + dd + m] = scelta; }
    }
  }
  let fine = 0, minimo = Infinity;
  for (let dd = -m; dd <= m; dd++) if (costo[(L - 1) * lati + dd + m] < minimo) { minimo = costo[(L - 1) * lati + dd + m]; fine = dd; }
  if (minimo === Infinity) d.fill(0);
  else { d[L - 1] = fine; for (let t = L - 1; t > 0; t--) d[t - 1] = d[t] + da[t * lati + d[t] + m]; }

  // Le larghezze della sfumatura larga, da una parte e dall'altra, rese dolci lungo la cucitura
  const ammorbidisci = (v) => {
    const r = Math.max(1, m), minimi = new Float32Array(L), dolci = new Float32Array(L);
    for (let t = 0; t < L; t++) { let x = Infinity; for (let k = Math.max(0, t - r); k <= Math.min(L - 1, t + r); k++) x = Math.min(x, v[k]); minimi[t] = x; }
    for (let t = 0; t < L; t++) { let s = 0, q = 0; for (let k = Math.max(0, t - r); k <= Math.min(L - 1, t + r); k++) { s += minimi[k]; q++; } dolci[t] = Math.min(v[t], s / q); }
    return dolci;
  };
  const estA = ammorbidisci(Float32Array.from({ length: L }, (_, t) => Math.max(0, d[t] - latoA[t])));
  const estB = ammorbidisci(Float32Array.from({ length: L }, (_, t) => Math.max(0, latoB[t] - d[t])));

  // Le basse frequenze: le due foto sfocate (dove una manca, si usa l'altra)
  const riempi = (p, c, q, cq) => { for (let k = 0; k < L * n; k++) if (!c[k] && cq[k]) { p[k * 3] = q[k * 3]; p[k * 3 + 1] = q[k * 3 + 1]; p[k * 3 + 2] = q[k * 3 + 2]; } };
  riempi(pa, ca, pb, cb); riempi(pb, cb, pa, ca);
  const r = Math.max(1, Math.round(m / 3));
  const sfoca = (p) => {
    const s = Float32Array.from(p), tmp = new Float32Array(Math.max(L, n) * 3);
    const passa = (lung, quanti, indice) => {
      for (let q = 0; q < quanti; q++) {
        for (let volta = 0; volta < 3; volta++) {
          for (let ch = 0; ch < 3; ch++) {
            let acc = 0;
            for (let k = -r; k <= r; k++) acc += s[indice(q, Math.max(0, Math.min(lung - 1, k))) * 3 + ch];
            for (let k = 0; k < lung; k++) {
              tmp[k * 3 + ch] = acc / (2 * r + 1);
              acc += s[indice(q, Math.min(lung - 1, k + r + 1)) * 3 + ch] - s[indice(q, Math.max(0, k - r)) * 3 + ch];
            }
          }
          for (let k = 0; k < lung; k++) for (let ch = 0; ch < 3; ch++) s[indice(q, k) * 3 + ch] = tmp[k * 3 + ch];
        }
      }
    };
    passa(n, L, (t, o) => t * n + o);
    passa(L, n, (o, t) => t * n + o);
    return s;
  };
  const la = sfoca(pa), lb = sfoca(pb);
  // Fra due foto molto diverse (una scura e una chiara) la fascia larga si stringe: niente nebbia
  const fattore = new Float32Array(L);
  for (let t = 0; t < L; t++) {
    const k = (t * n + Math.max(0, Math.min(n - 1, d[t] + m))) * 3;
    const scarto = (Math.abs(la[k] - lb[k]) + Math.abs(la[k + 1] - lb[k + 1]) + Math.abs(la[k + 2] - lb[k + 2])) / 765;
    fattore[t] = 1 / (1 + 6 * scarto);
  }
  for (let t = 0; t < L; t++) {
    let somma = 0, q = 0;
    for (let k = Math.max(0, t - m); k <= Math.min(L - 1, t + m); k++) { somma += fattore[k]; q++; }
    estA[t] *= somma / q; estB[t] *= somma / q;
  }
  const dolce = (x) => x * x * (3 - 2 * x);
  for (let t = 0; t < L; t++) {
    const mt = largo[t];
    for (let o = -mt; o < mt; o++) {
      const k = t * n + o + m;
      const s = o - d[t] + 0.5;
      let wN = Math.max(0, Math.min(1, (s + 1.5) / 3));
      let wW;
      if (s < 0) wW = estA[t] > 0 ? 0.5 * (1 - dolce(Math.min(1, -s / estA[t]))) : 0;
      else wW = estB[t] > 0 ? 0.5 + 0.5 * dolce(Math.min(1, s / estB[t])) : 1;
      if (!cb[k]) { wN = 0; wW = 0; } else if (!ca[k]) { wN = 1; wW = 1; }
      const [x, y] = xy(t, o), q = (y * W + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const i = k * 3 + ch;
        out[q + ch] = la[i] * (1 - wW) + lb[i] * wW + (pa[i] - la[i]) * (1 - wN) + (pb[i] - lb[i]) * wN;
      }
      out[q + 3] = 255;
    }
  }
  return { verticale, c, s0, s1, m, d };
}
