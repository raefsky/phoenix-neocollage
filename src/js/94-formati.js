// Formati e opzioni (tappa 10): i calcoli, senza pagina. Si provano anche da soli, in Node.
// I formati: proporzioni per lo schermo, A4 e A3 per la stampa, e una misura libera in centimetri.
const FORMATI = {
  '1:1': { nome: '1:1', lati: [1, 1] },
  '4:5': { nome: '4:5', lati: [5, 4] },
  '3:2': { nome: '3:2', lati: [3, 2] },
  '4:3': { nome: '4:3', lati: [4, 3] },
  '16:9': { nome: '16:9', lati: [16, 9] },
  A4: { nome: 'A4', lati: [29.7, 21], cm: true },
  A3: { nome: 'A3', lati: [42, 29.7], cm: true },
  libera: { nome: 'Misura libera', cm: true },
};
const ATMOSFERE = { naturali: 'Colori naturali', caldi: 'Colori caldi', freddi: 'Colori freddi', bn: 'Bianco e nero' };
const MISURA_LIBERA = { min: 5, max: 200 };

// Larghezza e altezza del foglio: in centimetri per la stampa, in parti per gli altri formati.
// lati[0] è sempre il lato lungo; in verticale si scambiano.
function latiDelFoglio({ formato = '3:2', verticale = false, libera = [30, 20] } = {}) {
  const f = FORMATI[formato] || FORMATI['3:2'];
  if (formato === 'libera') {
    const c = (v) => Math.min(MISURA_LIBERA.max, Math.max(MISURA_LIBERA.min, Number(v) || MISURA_LIBERA.min));
    return { w: c(libera[0]), h: c(libera[1]), cm: true };
  }
  const [a, b] = f.lati;
  return verticale && a !== b ? { w: b, h: a, cm: !!f.cm } : { w: a, h: b, cm: !!f.cm };
}
const proporzioneDi = (opzioni) => { const l = latiDelFoglio(opzioni); return l.w / l.h; };

// Quali braci entrano quando se ne vogliono meno di quelle accese: la protagonista sempre,
// poi le più forti. Le comprimarie si ricontano sul nuovo numero.
// voci: [{ id, punti, tempo, protagonista }] → [{ id, ruolo }] nell'ordine delle voci
function scegliFoto(voci, quante) {
  const n = voci.length;
  const k = !quante || quante >= n ? n : Math.max(2, Math.min(n, Math.round(quante)));
  const prot = voci.find((v) => v.protagonista) || voci[0];
  const altre = voci.filter((v) => v !== prot)
    .map((v, i) => ({ v, i }))
    .sort((a, b) => (b.v.punti ?? -1) - (a.v.punti ?? -1) || (a.v.tempo ?? 0) - (b.v.tempo ?? 0) || a.i - b.i)
    .map((x) => x.v);
  const tenute = altre.slice(0, k - 1);
  const comprimarie = k <= 2 ? 0 : k <= 4 ? 1 : k <= 9 ? 2 : 3;
  const ruolo = new Map([[prot.id, 'protagonista']]);
  tenute.forEach((v, i) => ruolo.set(v.id, i < comprimarie ? 'comprimaria' : 'coro'));
  return voci.filter((v) => ruolo.has(v.id)).map((v) => ({ id: v.id, ruolo: ruolo.get(v.id) }));
}

// L'atmosfera, la stessa per tutte le foto: cambia i pixel di una foto già disegnata
function tingi(data, atmosfera) {
  if (!atmosfera || atmosfera === 'naturali') return data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    if (atmosfera === 'bn') {
      // un bianco e nero comune, con un poco più di contrasto nei toni medi
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const v = 128 + (y - 128) * 1.08;
      data[i] = data[i + 1] = data[i + 2] = v;
    } else if (atmosfera === 'caldi') {
      data[i] = r * 1.05 + 8; data[i + 1] = g * 1.01 + 2; data[i + 2] = b * 0.88;
    } else if (atmosfera === 'freddi') {
      data[i] = r * 0.9; data[i + 1] = g * 0.99 + 2; data[i + 2] = b * 1.05 + 10;
    }
  }
  return data;
}

// Basta ogni foto per la stampa? pezzi: [{ id, px, frazione }]: quanti pixel della foto si vedono
// in larghezza, e quanta parte della larghezza del foglio occupano.
// Sotto metà dei punti per pollice scelti, la foto si vedrebbe sgranata.
function controllaStampa(pezzi, { larghezzaCm, dpi = 300 }) {
  const soglia = dpi / 2;
  let minimo = Infinity;
  const deboli = [];
  for (const p of pezzi) {
    const pollici = (p.frazione * larghezzaCm) / 2.54;
    const resa = pollici > 0 ? p.px / pollici : Infinity;
    if (resa < minimo) minimo = resa;
    if (resa < soglia) deboli.push({ id: p.id, dpi: Math.round(resa) });
  }
  deboli.sort((a, b) => a.dpi - b.dpi);
  return { minimo: Math.round(minimo), soglia, deboli, scala: Math.min(1, minimo / soglia) };
}

// Una misura che basta: A4 al posto di A3 se basta, altrimenti una misura libera più piccola,
// con le stesse proporzioni, in centimetri interi.
function misuraAdatta(opzioni, scala) {
  const l = latiDelFoglio(opzioni);
  if (opzioni.formato === 'A3' && scala >= 21 / 29.7) return { formato: 'A4', verticale: !!opzioni.verticale, libera: opzioni.libera };
  const w = Math.max(MISURA_LIBERA.min, Math.floor(l.w * scala)), h = Math.max(MISURA_LIBERA.min, Math.floor(l.h * scala));
  return { formato: 'libera', verticale: !!opzioni.verticale, libera: [w, h] };
}
const parlaMisura = (o) => {
  if (o.formato === 'libera') { const l = latiDelFoglio(o); return `${l.w} × ${l.h} cm`; }
  return `${FORMATI[o.formato].nome}${o.formato === '1:1' ? '' : o.verticale ? ' in verticale' : ' in orizzontale'}`;
};
