// L'esportazione (tappa 12): i calcoli, senza pagina. Si provano anche da soli, in Node.
// La misura a cui si esporta, il PDF scritto a mano, i punti per pollice dentro JPEG e PNG.

const LATO_SCHERMO = 6000;     // per i formati senza centimetri: punti sul lato lungo
const CM_SCHERMO = 30;         // e centimetri sul lato lungo, nel PDF
const PUNTI_MASSIMI = 40e6;    // oltre, la memoria del browser non basta con sicurezza
const LATO_MASSIMO = 16000;    // il lato più lungo che una tela del browser accetta
const QUALITA_JPEG = 0.92;
const MM = 72 / 25.4;          // un millimetro in punti tipografici del PDF

// La misura del collage esportato: in punti (pixel) e in centimetri sul foglio
function misuraDiEsportazione(opzioni) {
  const l = latiDelFoglio(opzioni);
  const A = l.w / l.h;
  let w, h, cm;
  if (l.cm) {
    w = Math.round((l.w / 2.54) * opzioni.dpi); h = Math.round((l.h / 2.54) * opzioni.dpi);
    cm = { w: l.w, h: l.h };
  } else {
    if (A >= 1) { w = LATO_SCHERMO; h = Math.round(LATO_SCHERMO / A); cm = { w: CM_SCHERMO, h: CM_SCHERMO / A }; }
    else { h = LATO_SCHERMO; w = Math.round(LATO_SCHERMO * A); cm = { w: CM_SCHERMO * A, h: CM_SCHERMO }; }
  }
  const k = Math.min(1, Math.sqrt(PUNTI_MASSIMI / (w * h)), LATO_MASSIMO / Math.max(w, h));
  const fw = Math.max(1, Math.floor(w * k)), fh = Math.max(1, Math.floor(h * k));
  const dpi = Math.round((fw / cm.w) * 2.54);
  return { w: fw, h: fh, cm, dpi, stampa: !!l.cm, ridotta: k < 1 };
}

// Dove va ogni cosa nel PDF. Le misure in punti tipografici, con l'origine in basso a sinistra.
// rifilo: il foglio vero (TrimBox); abbondanza: quanto l'immagine esce per il taglio (BleedBox).
// Con il margine bianco il collage sta dentro, centrato e con le sue proporzioni, e l'abbondanza non serve.
function geometriaPdf({ cm, margineMm = 0, abbondanzaMm = 0, segni = false }) {
  const W = cm.w * 10 * MM, H = cm.h * 10 * MM;
  const b = margineMm > 0 ? 0 : abbondanzaMm * MM;
  const distacco = Math.max(b + 2 * MM, 3 * MM), lunghezza = 5 * MM;
  const bordo = segni ? distacco + lunghezza + 2 * MM : b;
  const rifilo = { x: bordo, y: bordo, w: W, h: H };
  const pagina = { w: W + 2 * bordo, h: H + 2 * bordo };
  const abbondanza = { x: bordo - b, y: bordo - b, w: W + 2 * b, h: H + 2 * b };
  let immagine;
  if (margineMm > 0) {
    const m = margineMm * MM;
    const s = Math.min((W - 2 * m) / W, (H - 2 * m) / H);
    const iw = W * s, ih = H * s;
    immagine = { x: bordo + (W - iw) / 2, y: bordo + (H - ih) / 2, w: iw, h: ih };
  } else immagine = { ...abbondanza };
  const linee = [];
  if (segni) {
    const { x, y, w, h } = rifilo;
    for (const yy of [y, y + h]) {
      linee.push([x - distacco - lunghezza, yy, x - distacco, yy], [x + w + distacco, yy, x + w + distacco + lunghezza, yy]);
    }
    for (const xx of [x, x + w]) {
      linee.push([xx, y - distacco - lunghezza, xx, y - distacco], [xx, y + h + distacco, xx, y + h + distacco + lunghezza]);
    }
  }
  return { pagina, rifilo, abbondanza, immagine, linee, abbondanzaMm: b / MM };
}

// Un PDF di una pagina, con un'immagine JPEG e, se servono, i segni di taglio.
// jpeg: i byte; pw, ph: la sua misura in punti. Niente luogo, niente fotocamera, nessun nome di persona.
function creaPdf({ geometria, jpeg, pw, ph }) {
  const testo = new TextEncoder();
  const parti = [], posti = [];
  let n = 0;
  const metti = (x) => { const b = typeof x === 'string' ? testo.encode(x) : x; parti.push(b); n += b.length; };
  const f = (v) => String(+v.toFixed(3));
  const scatola = (r) => `[${f(r.x)} ${f(r.y)} ${f(r.x + r.w)} ${f(r.y + r.h)}]`;
  const oggetto = (i, corpo, flusso) => {
    posti[i] = n;
    metti(`${i} 0 obj\n${corpo}`);
    if (flusso) { metti('\nstream\n'); metti(flusso); metti('\nendstream'); }
    metti('\nendobj\n');
  };
  const { pagina, rifilo, abbondanza, immagine: im, linee } = geometria;
  let disegno = `q ${f(im.w)} 0 0 ${f(im.h)} ${f(im.x)} ${f(im.y)} cm /Im0 Do Q\n`;
  if (linee.length) disegno += `0 G 0.3 w\n${linee.map(([a, b, c, d]) => `${f(a)} ${f(b)} m ${f(c)} ${f(d)} l S`).join('\n')}\n`;
  const contenuto = testo.encode(disegno);
  metti('%PDF-1.4\n');
  metti(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  oggetto(1, '<< /Type /Catalog /Pages 2 0 R >>');
  oggetto(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  oggetto(3, `<< /Type /Page /Parent 2 0 R /MediaBox ${scatola({ x: 0, y: 0, ...pagina })} /BleedBox ${scatola(abbondanza)} /TrimBox ${scatola(rifilo)} /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>`);
  oggetto(4, `<< /Length ${contenuto.length} >>`, contenuto);
  oggetto(5, `<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  oggetto(6, '<< /Producer (Phoenix NeoCollage) /Title (Phoenix collage) >>');
  const xref = n;
  metti(`xref\n0 7\n0000000000 65535 f \n${posti.slice(1).map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`);
  metti(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return parti;
}

// I punti per pollice dentro il JPEG del browser: il blocco JFIF li ha già, a zero
function jpegConDpi(byte, dpi) {
  const b = new Uint8Array(byte);
  const jfif = b[2] === 0xff && b[3] === 0xe0 && String.fromCharCode(...b.subarray(6, 10)) === 'JFIF';
  if (!jfif || !dpi) return b;
  b[13] = 1; b[14] = dpi >> 8; b[15] = dpi & 255; b[16] = dpi >> 8; b[17] = dpi & 255;
  return b;
}

// E dentro il PNG: un pezzo pHYs subito dopo l'intestazione, in punti per metro
const tabellaCrc = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(b) {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = tabellaCrc[(c ^ b[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngConDpi(byte, dpi) {
  const b = new Uint8Array(byte);
  if (!dpi || b.length < 33 || String.fromCharCode(...b.subarray(12, 16)) !== 'IHDR') return b;
  const ppm = Math.round(dpi / 0.0254);
  const pezzo = new Uint8Array(21), v = new DataView(pezzo.buffer);
  v.setUint32(0, 9);
  pezzo.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  v.setUint32(8, ppm); v.setUint32(12, ppm); pezzo[16] = 1;
  v.setUint32(17, crc32(pezzo.subarray(4, 17)));
  const out = new Uint8Array(b.length + 21);
  out.set(b.subarray(0, 33)); out.set(pezzo, 33); out.set(b.subarray(33), 54);
  return out;
}
