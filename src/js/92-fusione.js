// La fusione morbida (tappa 7): le foto si incontrano lungo cuciture che seguono le loro forme.
// Ogni foto si allunga un poco sotto le vicine. Nella striscia comune la cucitura passa dove
// le due foto si somigliano di più, e mai sopra una parte importante. Lungo la cucitura
// i colori si fondono in una fascia larga e i dettagli in una fascia stretta: così non restano
// gradini di colore né immagini doppie.
// Qui non si usa la pagina: si lavora sui punti delle immagini, per poter provare tutto anche fuori dal browser.

const MARGINE_CUCITURA = 0.04; // metà della striscia comune, in frazione del lato corto del foglio
const ZOOM_MASSIMO = 1.25;     // quanto si può ingrandire una foto per avere un po' di bordo in più
const ZOOM_MASSIMO_LARGA = 1.3; // con la sfumatura larga serve più bordo

// Quale parte della foto serve per riempire la casella e, attorno, i margini sotto le vicine.
// q: la parte che si vede nella casella (frazioni della foto); cw, ch: la casella in punti;
// margini: [sinistra, destra, sopra, sotto] in punti. Se la foto non ha abbastanza bordo,
// la si ingrandisce un poco, senza mai tagliare la parte importante.
function finestraEstesa(q, parte, cw, ch, [ml, mr, mt, mb], zoomMassimo = ZOOM_MASSIMO) {
  const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
  const entro = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  for (let z = 1; z <= zoomMassimo + 1e-9; z += 0.01) {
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
  // non basta. Con la sfumatura larga si ingrandisce quanto si può, per avere almeno un po' di bordo
  if (zoomMassimo > ZOOM_MASSIMO) {
    let z = zoomMassimo;
    if (parte) z = Math.max(1, Math.min(z, q.w / parte.w, q.h / parte.h));
    const w = q.w / z, h = q.h / z;
    const x = entro(cx - w / 2, parte ? Math.max(0, parte.x + parte.w - w) : 0, parte ? Math.min(1 - w, parte.x) : 1 - w);
    const y = entro(cy - h / 2, parte ? Math.max(0, parte.y + parte.h - h) : 0, parte ? Math.min(1 - h, parte.y) : 1 - h);
    const ax = (ml * w) / cw, bx = (mr * w) / cw, ay = (mt * h) / ch, by = (mb * h) / ch;
    return { nucleo: { x, y, w, h }, estesa: { x: x - ax, y: y - ay, w: w + ax + bx, h: h + ay + by }, zoom: z };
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

// ---- La sfumatura larga (versione 1.1): le foto si sciolgono l'una nell'altra.
// Ogni foto entra sotto le vicine; il suo peso scende piano dal bordo della casella verso fuori,
// lungo un confine mosso come una nuvola. Dove i pesi si incontrano, le foto si mescolano.
// Le foto più importanti pesano di più e si allargano sopra le altre; la parte importante resta nitida.
const BANDE_SFUMATURA = { media: 0.05, larga: 0.09 }; // metà della fascia di passaggio, in frazione del lato corto
const SPINTA_RUOLO = { protagonista: 0.5, comprimaria: 0.25, coro: 0 };

// Un rumore morbido, uguale per lo schermo e per l'esportazione: valori a caso su una griglia, uniti dolcemente.
function rumoreMorbido(seme, passo) {
  const caso = (i, j) => {
    let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(seme | 0, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (((h ^ (h >>> 16)) >>> 0) / 4294967295) * 2 - 1;
  };
  const dolce = (t) => t * t * (3 - 2 * t);
  const strato = (x, y, p) => {
    const gx = x / p, gy = y / p, i = Math.floor(gx), j = Math.floor(gy), u = dolce(gx - i), v = dolce(gy - j);
    const a = caso(i, j), b = caso(i + 1, j), c = caso(i, j + 1), d = caso(i + 1, j + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => 0.7 * strato(x, y, passo) + 0.3 * strato(x + 1000, y + 1000, passo / 2.6);
}

// I bordi (versione 1.2): calmi, mossi o capricciosi. mosso: quanto il confine si allontana dal taglio,
// in bande; passo: quanto sono grandi le sue curve; varia: quanto cambia la larghezza da foto a foto e lungo il confine.
const BORDI = { calmi: { mosso: 0, passo: 1.6, varia: 0 }, mossi: { mosso: 0.55, passo: 1.3, varia: 0 }, capricciosi: { mosso: 2.4, passo: 2.6, varia: 0.5 } };

// Quanto è larga la fascia di una foto, e quanto la foto si spinge sotto le vicine.
// caso: un numero fra 0 e 1, fisso per ogni foto del collage, che con i bordi capricciosi cambia la larghezza.
function misureSfumatura(cella, W, H, sfumatura, ruolo, bordi = 'mossi', caso = 0.5) {
  const b = BORDI[bordi] || BORDI.mossi;
  const banda = Math.max(2, Math.min(BANDE_SFUMATURA[sfumatura] * Math.min(W, H) * (1 + b.varia * (2 * caso - 1)), 0.4 * (cella.x1 - cella.x0), 0.4 * (cella.y1 - cella.y0)));
  const spinta = (SPINTA_RUOLO[ruolo] || 0) * banda;
  return { banda, spinta, mosso: b.mosso, varia: b.varia, passo: b.passo, margine: Math.ceil(banda * (1 + b.varia + Math.max(0.55, 0.6 * b.mosso)) * 1.05 + spinta) };
}

// La luce e i colori di una foto, sfocati: si calcolano su una copia piccola (un punto ogni «passo»),
// solo dove la foto c'è davvero, e si allargano un poco oltre il suo bordo. Torna una funzione
// che, per un punto dell'immagine allungata, dà [r, g, b, quanto è sicuro] (sicuro: da 0 a 1).
function luceSfocata(img, raggio) {
  const passo = Math.max(1, Math.floor(raggio / 4));
  const w = Math.ceil(img.width / passo), h = Math.ceil(img.height / passo);
  const C = 5; // rosso, verde, blu, quanta foto c'è, e quanta immagine c'è (per i bordi dell'immagine)
  const c = new Float32Array(w * h * C);
  for (let y = 0; y < img.height; y++) {
    const riga = Math.floor(y / passo) * w;
    for (let x = 0; x < img.width; x++) {
      const i = (y * img.width + x) * 4, a = img.data[i + 3] / 255;
      const o = (riga + Math.floor(x / passo)) * C;
      c[o + 4] += 1;
      if (!a) continue;
      c[o] += img.data[i] * a; c[o + 1] += img.data[i + 1] * a; c[o + 2] += img.data[i + 2] * a; c[o + 3] += a;
    }
  }
  // tre passate di media mobile, in orizzontale e in verticale: quasi una campana
  const r = Math.max(1, Math.round(raggio / passo / 2));
  const tmp = new Float32Array(Math.max(w, h) * C);
  const passa = (lung, quanti, indice) => {
    for (let q = 0; q < quanti; q++) {
      for (let volta = 0; volta < 3; volta++) {
        for (let ch = 0; ch < C; ch++) {
          let acc = 0;
          for (let k = 0; k <= r && k < lung; k++) acc += c[indice(q, k) * C + ch];
          for (let k = 0; k < lung; k++) {
            tmp[k * C + ch] = acc;
            if (k + r + 1 < lung) acc += c[indice(q, k + r + 1) * C + ch];
            if (k - r >= 0) acc -= c[indice(q, k - r) * C + ch];
          }
        }
        for (let k = 0; k < lung; k++) for (let ch = 0; ch < C; ch++) c[indice(q, k) * C + ch] = tmp[k * C + ch];
      }
    }
  };
  passa(w, h, (y, x) => y * w + x);
  passa(h, w, (x, y) => y * w + x);
  return (x, y, dove) => {
    const gx = Math.max(0, Math.min(w - 1.001, (x + 0.5) / passo - 0.5)), gy = Math.max(0, Math.min(h - 1.001, (y + 0.5) / passo - 0.5));
    const i = Math.floor(gx), j = Math.floor(gy), u = gx - i, v = gy - j;
    const a = (j * w + i) * C, b = a + C, cc = a + w * C, d = cc + C;
    const val = (ch) => (c[a + ch] * (1 - u) + c[b + ch] * u) * (1 - v) + (c[cc + ch] * (1 - u) + c[d + ch] * u) * v;
    const s = val(3), tutto = val(4);
    if (s > 1e-6) { dove[0] = val(0) / s; dove[1] = val(1) / s; dove[2] = val(2) / s; }
    dove[3] = tutto > 0 ? Math.min(1, s / tutto) : 0;
  };
}

// Il passaggio dolce (versione 1.3): come nei panorami, ogni foto si divide in due.
// La luce e i colori (la foto sfocata) passano da una foto all'altra in una fascia larga, lungo il confine mosso;
// i dettagli (la foto meno la sua parte sfocata) passano in una fascia stretta, lungo lo stesso confine:
// così non restano salti di colore, e nemmeno immagini doppie in trasparenza.
// Dove una foto non ha bordo vero, i suoi dettagli mancano e la luce sfocata si allarga di poco: la vicina prende il posto.
// tessere: [{ cella, E, img, parte, vera, banda, spinta, rumore, mosso, varia, respiro }]; vera: dove c'è la foto. Si lavora una riga alla volta: poca memoria.
const DETTAGLI_STRETTI = 0.18; // la fascia dei dettagli, in frazione della fascia della luce
function sfumaMorbido(compito) {
  const passi = passiSfumatura(compito);
  let r;
  while (!(r = passi.next()).done);
  return r.value;
}
// La stessa sfumatura a piccoli pezzi: fra un pezzo e l'altro la pagina respira (la fenice vola, i tasti rispondono).
// vivo() dice se il lavoro serve ancora; se non serve più, dà null.
async function sfumaMorbidoPiano(compito, vivo = () => true) {
  const passi = passiSfumatura(compito);
  let r, da = performance.now();
  while (!(r = passi.next()).done) {
    if (performance.now() - da < 24) continue;
    await new Promise((fatto) => setTimeout(fatto, 0));
    if (!vivo()) return null;
    da = performance.now();
  }
  return r.value;
}
// L'aiutante: la sfumatura fatta da un lavoratore a parte, sullo stesso computer, mentre la pagina fa volare la fenice.
// Riceve le foto già ritagliate e le rende fuse; niente esce dal computer. Se il browser non lo permette, si lavora a pezzi qui.
let aiutanteRotto = false;
const sorgenteAiutante = () => `${luceSfocata}\n${rumoreMorbido}\n${passiSfumatura}\n${sfumaMorbido}\nconst DETTAGLI_STRETTI = ${DETTAGLI_STRETTI};
onmessage = (e) => {
  try {
    const { W, H, tessere } = e.data;
    for (const T of tessere) { T.rumore = rumoreMorbido(...T.rumoreDi); T.respiro = T.respiroDi ? rumoreMorbido(...T.respiroDi) : null; }
    const r = sfumaMorbido({ W, H, tessere });
    postMessage(r, [r.data.buffer]);
  } catch (errore) { postMessage({ errore: String(errore) }); }
};`;
// Dà la sfumatura, o null se non serve più, o { rifai: true } se l'aiutante si è rotto dopo aver preso le foto.
async function sfumaInDisparte(compito, vivo = () => true) {
  if (aiutanteRotto || typeof Worker === 'undefined' || !compito.tessere.every((T) => T.rumoreDi)) return sfumaMorbidoPiano(compito, vivo);
  let url = null, lavoratore = null;
  try {
    url = URL.createObjectURL(new Blob([sorgenteAiutante()], { type: 'text/javascript' }));
    lavoratore = new Worker(url);
  } catch {
    aiutanteRotto = true;
    if (url) URL.revokeObjectURL(url);
    return sfumaMorbidoPiano(compito, vivo);
  }
  const tessere = compito.tessere.map(({ rumore, respiro, img, ...T }) => ({ ...T, img: { data: img.data, width: img.width, height: img.height } }));
  let guardia = 0;
  const risposta = await new Promise((fatto) => {
    guardia = setInterval(() => { if (!vivo()) fatto(null); }, 100);
    lavoratore.onmessage = (e) => fatto(e.data);
    lavoratore.onerror = (e) => { e.preventDefault(); fatto({ errore: e.message || 'errore' }); };
    try { lavoratore.postMessage({ W: compito.W, H: compito.H, tessere }, tessere.map((T) => T.img.data.buffer)); }
    catch { fatto({ errore: 'non spedito', intatte: true }); }
  });
  clearInterval(guardia);
  lavoratore.terminate();
  URL.revokeObjectURL(url);
  if (!risposta) return null;
  if (!risposta.errore) return risposta;
  aiutanteRotto = true;
  return risposta.intatte ? sfumaMorbidoPiano(compito, vivo) : { rifai: true };
}
function* passiSfumatura({ W, H, tessere }) {
  const out = new Uint8ClampedArray(W * H * 4);
  const acc = new Float32Array(W * 13);
  const dolce = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
  const luci = [];
  for (const T of tessere) { luci.push(luceSfocata(T.img, T.banda)); yield; }
  const l = new Float32Array(4);
  for (let y = 0; y < H; y++) {
    yield;
    acc.fill(0);
    tessere.forEach((T, n) => {
      const { E, cella: c, img, banda, spinta, rumore, parte, respiro } = T;
      if (y < E.y0 || y >= E.y1) return;
      const mosso = T.mosso ?? 0.55, varia = T.varia || 0, luce = luci[n];
      const yc = y + 0.5;
      const oy = yc < c.y0 ? c.y0 - yc : yc > c.y1 ? yc - c.y1 : 0;
      const dyIn = Math.min(c.y0 > 0 ? yc - c.y0 : Infinity, c.y1 < H ? c.y1 - yc : Infinity);
      const riga = (y - E.y0) * img.width;
      for (let x = Math.max(0, E.x0); x < Math.min(W, E.x1); x++) {
        const xc = x + 0.5;
        const ox = xc < c.x0 ? c.x0 - xc : xc > c.x1 ? xc - c.x1 : 0;
        const dentro = !ox && !oy;
        let d = dentro ? Math.min(dyIn, c.x0 > 0 ? xc - c.x0 : Infinity, c.x1 < W ? c.x1 - xc : Infinity) : -Math.hypot(ox, oy);
        if (d > 3 * banda) d = 3 * banda;
        const largo = respiro ? 1 + varia * respiro(x, y) : 1;
        const s = d + spinta + mosso * banda * rumore(x, y); // la distanza dal confine mosso
        let wL = dolce(s / (2 * banda * largo) + 0.5);
        const wR = wL; // il peso largo, per riempire i dettagli dove manca chi li dia
        let wD = dolce(s / (2 * banda * DETTAGLI_STRETTI) + 0.5);
        // vicino al limite dell'immagine allungata la luce va a zero senza gradini
        const bordo = Math.min(xc - E.x0, E.x1 - xc, yc - E.y0, E.y1 - yc);
        wL *= dolce(bordo / (0.3 * banda));
        luce(x - E.x0, y - E.y0, l);
        wL *= dolce(l[3] / 0.35); // la luce sfocata vale dove la foto è abbastanza vicina
        // verso la fine della foto vera (dove non è il bordo del foglio) i dettagli svaniscono piano: mai un taglio
        const v = T.vera;
        let svanisce = 1;
        if (v) {
          const fine = Math.min(v.x0 > 0.5 ? xc - v.x0 : Infinity, v.x1 < W - 0.5 ? v.x1 - xc : Infinity, v.y0 > 0.5 ? yc - v.y0 : Infinity, v.y1 < H - 0.5 ? v.y1 - yc : Infinity);
          svanisce = dolce(fine / (0.6 * banda));
        }
        // la parte importante: un ovale attorno, dove la foto vince, nella luce e nei dettagli
        if (parte) {
          const ax = (parte.x1 - parte.x0) * 0.71 + 0.3 * banda, ay = (parte.y1 - parte.y0) * 0.71 + 0.3 * banda;
          const e = Math.hypot((xc - (parte.x0 + parte.x1) / 2) / ax, (yc - (parte.y0 + parte.y1) / 2) / ay);
          if (e < 1) {
            // la protezione cresce piano: dal bordo della foto vera, e con una spinta che sale a poco a poco
            // (una spinta dolce, che sale lungo tutta una fascia: due parti vicine passano l'una nell'altra senza taglio)
            const p = dolce(((1 - e) * Math.min(ax, ay)) / banda) ** 2 * dolce(d / banda + 0.5) * svanisce;
            const spinge = 1 + 40 * p;
            wL = Math.max(wL, p) * spinge;
            wD = Math.max(wD, p) * spinge;
          }
        }
        if (dentro) { wL = Math.max(wL, 1e-4); wD = Math.max(wD, 1e-4); }
        const o = x * 13;
        if (wL > 0) { acc[o] += wL * l[0]; acc[o + 1] += wL * l[1]; acc[o + 2] += wL * l[2]; acc[o + 3] += wL; }
        // i dettagli, solo dove la foto c'è davvero
        const i = (riga + x - E.x0) * 4;
        const a = img.data[i + 3] / 255;
        wD *= a < 0.99 ? a * a : 1;

        // la foto conta per intero, ma dà i suoi dettagli solo per la parte che non svanisce;
        // il resto lo lascia alle foto che lì ci sono davvero (vedi sotto): così, verso la fine di una foto, mai un taglio
        if (wD > 0) {
          const k = wD * svanisce;
          acc[o + 4] += k * (img.data[i] - l[0]); acc[o + 5] += k * (img.data[i + 1] - l[1]); acc[o + 6] += k * (img.data[i + 2] - l[2]);
          acc[o + 7] += wD; acc[o + 12] += wD - k;
        }
        const wF = wR * svanisce * (a < 0.99 ? a * a : 1);
        if (wF > 0) {
          acc[o + 8] += wF * (img.data[i] - l[0]); acc[o + 9] += wF * (img.data[i + 1] - l[1]); acc[o + 10] += wF * (img.data[i + 2] - l[2]); acc[o + 11] += wF;
        }
      }
    });
    const r = y * W * 4;
    for (let x = 0; x < W; x++) {
      // i dettagli: quelli della fascia stretta; dove non bastano (una foto finisce), quelli di chi lì c'è davvero
      // (dove nessuna foto li ha pieni, i dettagli si fanno più leggeri: resta la luce, morbida)
      const o = x * 13, sl = acc[o + 3] || 1, sd = acc[o + 7], sf = Math.max(1, acc[o + 11]);
      const norm = sd > 1 ? sd : 1, resto = (Math.max(0, 1 - sd) + acc[o + 12]) / norm / sf;
      const q = r + x * 4;
      for (let ch = 0; ch < 3; ch++) out[q + ch] = acc[o + ch] / sl + acc[o + 4 + ch] / norm + resto * acc[o + 8 + ch];
      out[q + 3] = 255;
    }
  }
  // Le cuciture per la matita della fenice: dove le due foto pesano uguale
  const cuciture = [];
  for (const A of tessere) {
    for (const B of tessere) {
      if (A === B) continue;
      const a = A.cella, b = B.cella;
      const verticale = a.x1 === b.x0, orizzontale = a.y1 === b.y0;
      if (!verticale && !orizzontale) continue;
      const c = verticale ? a.x1 : a.y1;
      const s0 = verticale ? Math.max(a.y0, b.y0) : Math.max(a.x0, b.x0), s1 = verticale ? Math.min(a.y1, b.y1) : Math.min(a.x1, b.x1);
      if (s1 - s0 < 4) continue;
      const m = Math.round(Math.min(A.banda, B.banda));
      const d = new Int16Array(s1 - s0);
      for (let t = 0; t < d.length; t++) {
        const [x, y] = verticale ? [c, s0 + t] : [s0 + t, c];
        const sa = A.spinta + (A.mosso ?? 0.55) * A.banda * A.rumore(x, y), sb = B.spinta + (B.mosso ?? 0.55) * B.banda * B.rumore(x, y);
        d[t] = Math.max(-m, Math.min(m, Math.round((sa - sb) / 2)));
      }
      cuciture.push({ verticale, c, s0, s1, m, d });
    }
  }
  return { data: out, cuciture };
}
