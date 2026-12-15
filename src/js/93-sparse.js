// Gli stili carta e istantanee sparse (tappa 8): le foto non si fondono, si appoggiano sul foglio.
// Carta: bordi netti, un poco di spazio fra le foto, qualche bordo sopra l'altro, una leggera ombra.
// Istantanee: una cornice bianca più alta in basso, le foto un po' ruotate e sparse.
// La disposizione è quella della tappa 6: ogni foto parte dal suo posto. La protagonista sta sopra.
// Nessuna foto copre mai la parte importante di un'altra.
// Qui si calcola solo dove va ogni foto; il disegno è nella fiamma.

const STILI = ['morbido', 'carta', 'istantanee'];
const NOMI_STILI = { morbido: 'Morbido', carta: 'Carta', istantanee: 'Istantanee' };

// La parte di una foto che ha la forma voluta (larghezza/altezza in punti), con la parte importante dentro
function finestraConForma(e, forma, vicino) {
  const af = e.w / e.h;
  let w = 1, h = 1;
  if (forma > af) h = af / forma; else w = forma / af;
  const p = e.parte;
  const cx = p ? p.x + p.w / 2 : vicino ? vicino.x + vicino.w / 2 : 0.5;
  const cy = p ? p.y + p.h / 2 : vicino ? vicino.y + vicino.h / 2 : 0.5;
  const entro = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  let x = entro(cx - w / 2, 0, 1 - w), y = entro(cy - h / 2, 0, 1 - h);
  if (p) { x = entro(x, Math.max(0, p.x + p.w - w), Math.min(1 - w, p.x)); y = entro(y, Math.max(0, p.y + p.h - h), Math.min(1 - h, p.y)); }
  return { x, y, w, h };
}

// La forma più vicina a quella voluta che tiene dentro tutta la parte importante
function formaCheContiene(e, forma, vicino) {
  const af = e.w / e.h, r = e.parte;
  const ci = (f) => { const q = finestraConForma(e, f, vicino); return !r || (r.x >= q.x - 1e-9 && r.y >= q.y - 1e-9 && r.x + r.w <= q.x + q.w + 1e-9 && r.y + r.h <= q.y + q.h + 1e-9); };
  for (let k = 0; k < 30 && !ci(forma); k++) forma += (af - forma) * 0.25;
  return ci(forma) ? forma : af;
}

// I quattro angoli di un rettangolo ruotato, in unità del foglio
function angoliPezzo(p, conCornice = true) {
  const c = conCornice ? p.cornice : { l: 0, r: 0, t: 0, b: 0 };
  const x0 = -p.w / 2 - c.l, x1 = p.w / 2 + c.r, y0 = -p.h / 2 - c.t, y1 = p.h / 2 + c.b;
  const cos = Math.cos(p.angolo), sin = Math.sin(p.angolo);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [p.cx + x * cos - y * sin, p.cy + x * sin + y * cos]);
}

// La parte importante di una foto, dove sta sul foglio
function parteDelPezzo(p, e) {
  if (!e.parte) return null;
  const f = p.finestra, q = e.parte;
  const x0 = ((Math.max(q.x, f.x) - f.x) / f.w - 0.5) * p.w, x1 = ((Math.min(q.x + q.w, f.x + f.w) - f.x) / f.w - 0.5) * p.w;
  const y0 = ((Math.max(q.y, f.y) - f.y) / f.h - 0.5) * p.h, y1 = ((Math.min(q.y + q.h, f.y + f.h) - f.y) / f.h - 0.5) * p.h;
  const cos = Math.cos(p.angolo), sin = Math.sin(p.angolo);
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [p.cx + x * cos - y * sin, p.cy + x * sin + y * cos]);
}

// Due poligoni convessi si toccano? (se nessuna retta li separa)
function siToccano(a, b) {
  for (const poli of [a, b]) {
    for (let i = 0; i < poli.length; i++) {
      const [x1, y1] = poli[i], [x2, y2] = poli[(i + 1) % poli.length];
      const nx = y2 - y1, ny = x1 - x2;
      const pa = a.map(([x, y]) => x * nx + y * ny), pb = b.map(([x, y]) => x * nx + y * ny);
      if (Math.max(...pa) <= Math.min(...pb) + 1e-12 || Math.max(...pb) <= Math.min(...pa) + 1e-12) return false;
    }
  }
  return true;
}

const riquadro = (angoli) => {
  const xs = angoli.map((a) => a[0]), ys = angoli.map((a) => a[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
};

// Dove va ogni foto. tessere ed elementi vengono dalla disposizione; A è la larghezza del foglio (alto 1).
// Torna i pezzi in ordine di disegno: prima il coro, poi le comprimarie, sopra la protagonista.
function disponiSparse(tessere, elementi, { stile, proporzione: A, seme }) {
  const caso = generatore((seme ^ (stile === 'carta' ? 0x9e3779b9 : 0x7f4a7c15)) >>> 0);
  const tra = (a, b) => a + (b - a) * caso();
  const gradi = Math.PI / 180;
  const margineFoglio = 0.012;
  const rango = { coro: 0, comprimaria: 1, protagonista: 2 };
  const pezzi = tessere.map((t) => {
    const e = elementi.find((k) => k.id === t.id);
    const cella = { x0: t.x * A, y0: t.y, x1: (t.x + t.w) * A, y1: t.y + t.h };
    const cw = cella.x1 - cella.x0, ch = cella.y1 - cella.y0, corto = Math.min(cw, ch);
    const p = { id: t.id, ruolo: e.ruolo, cella, cx: (cella.x0 + cella.x1) / 2, cy: (cella.y0 + cella.y1) / 2 };
    if (stile === 'carta') {
      const g = 0.014;
      const allarga = e.ruolo === 'protagonista' ? 1.03 : tra(1, 1.035);
      p.w = Math.max(0.02, (cw - 2 * g) * allarga); p.h = Math.max(0.02, (ch - 2 * g) * allarga);
      p.cornice = { l: 0, r: 0, t: 0, b: 0 };
      p.angolo = e.ruolo === 'protagonista' ? 0 : tra(-1.2, 1.2) * gradi;
      p.cx += tra(-0.6, 0.6) * g; p.cy += tra(-0.6, 0.6) * g;
      // se la forma della casella taglierebbe la parte importante, la foto cambia un poco forma, con la stessa superficie
      const forma = formaCheContiene(e, p.w / p.h, t.taglio), area = p.w * p.h;
      p.w = Math.sqrt(area * forma); p.h = Math.sqrt(area / forma);
      p.finestra = finestraConForma(e, forma, t.taglio);
    } else {
      // La foto dell'istantanea è quasi quadrata, come la pellicola; la parte importante resta dentro
      const forma0 = formaCheContiene(e, Math.max(0.8, Math.min(1.25, e.w / e.h)), t.taglio);
      let forma = forma0;
      p.finestra = finestraConForma(e, forma, t.taglio);
      const fw = p.finestra.w * e.w, fh = p.finestra.h * e.h;
      forma = fw / fh;
      // la cornice: stretta ai lati e in alto, larga in basso
      const lato = 0.055, basso = 0.2;
      const riempi = e.ruolo === 'protagonista' ? 0.86 : tra(0.72, 0.84);
      // la cornice intera occupa una parte della casella, senza uscirne troppo
      let h = Math.sqrt((cw * ch * riempi) / (forma * (1 + 2 * lato) * (1 + lato + basso)));
      h = Math.min(h, (cw * 1.12) / (forma + 2 * lato * forma), (ch * 1.12) / (1 + lato + basso));
      p.h = h; p.w = h * forma;
      const b = lato * Math.min(p.w, p.h);
      p.cornice = { l: b, r: b, t: b, b: basso * Math.min(p.w, p.h) };
      const giro = e.ruolo === 'protagonista' ? 2 : e.ruolo === 'comprimaria' ? 4 : 7;
      p.angolo = tra(-giro, giro) * gradi;
      p.cx += tra(-0.08, 0.08) * corto; p.cy += tra(-0.08, 0.08) * corto - (p.cornice.b - p.cornice.t) / 2;
    }
    p.rango = rango[e.ruolo] ?? 0;
    p.e = e;
    return p;
  });
  pezzi.sort((a, b) => a.rango - b.rango || a.w * a.h - b.w * b.h);

  // Dentro il foglio
  const dentro = (p) => {
    for (let k = 0; k < 60; k++) {
      const q = riquadro(angoliPezzo(p));
      if (q.x1 - q.x0 <= A - 2 * margineFoglio && q.y1 - q.y0 <= 1 - 2 * margineFoglio) break;
      p.w *= 0.97; p.h *= 0.97; p.cornice = { l: p.cornice.l * 0.97, r: p.cornice.r * 0.97, t: p.cornice.t * 0.97, b: p.cornice.b * 0.97 };
    }
    const r = riquadro(angoliPezzo(p));
    if (r.x0 < margineFoglio) p.cx += margineFoglio - r.x0;
    if (r.x1 > A - margineFoglio) p.cx -= r.x1 - (A - margineFoglio);
    if (r.y0 < margineFoglio) p.cy += margineFoglio - r.y0;
    if (r.y1 > 1 - margineFoglio) p.cy -= r.y1 - (1 - margineFoglio);
  };
  // Se proprio non si trova posto, la foto si stringe finché sta nella sua casella
  const nellaCasella = (p) => {
    p.angolo *= 0.5;
    for (let k = 0; k < 60; k++) {
      const r = riquadro(angoliPezzo(p));
      if (r.x1 - r.x0 <= p.cella.x1 - p.cella.x0 && r.y1 - r.y0 <= p.cella.y1 - p.cella.y0) break;
      p.w *= 0.96; p.h *= 0.96; p.cornice = { l: p.cornice.l * 0.96, r: p.cornice.r * 0.96, t: p.cornice.t * 0.96, b: p.cornice.b * 0.96 };
    }
    const r = riquadro(angoliPezzo(p));
    p.cx += (p.cella.x0 + p.cella.x1) / 2 - (r.x0 + r.x1) / 2;
    p.cy += (p.cella.y0 + p.cella.y1) / 2 - (r.y0 + r.y1) / 2;
  };
  pezzi.forEach(dentro);
  const copre = (i) => {
    const sopra = angoliPezzo(pezzi[i]);
    for (let j = 0; j < i; j++) { const parte = parteDelPezzo(pezzi[j], pezzi[j].e); if (parte && siToccano(sopra, parte)) return true; }
    return false;
  };
  for (let giro = 0; giro < 40; giro++) {
    let tutto = true;
    for (let i = 0; i < pezzi.length; i++) {
      if (!copre(i)) continue;
      tutto = false;
      const p = pezzi[i];
      // la foto di sopra si stringe un poco, si raddrizza e torna verso il suo posto
      p.w *= 0.95; p.h *= 0.95; p.cornice = { l: p.cornice.l * 0.95, r: p.cornice.r * 0.95, t: p.cornice.t * 0.95, b: p.cornice.b * 0.95 };
      p.angolo *= 0.8;
      p.cx += ((p.cella.x0 + p.cella.x1) / 2 - p.cx) * 0.3; p.cy += ((p.cella.y0 + p.cella.y1) / 2 - p.cy) * 0.3;
      dentro(p);
    }
    if (tutto) break;
  }
  // se resta qualche parte importante coperta (raro), ogni foto torna nella sua casella, dove non tocca nessuno
  if (pezzi.some((_, i) => copre(i))) pezzi.forEach(nellaCasella);
  return pezzi.map(({ e, ...p }) => p);
}
