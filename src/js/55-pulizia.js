// Le copie per il progetto portatile (tappa 11b): l'immagine resta identica, byte per byte,
// ma senza il luogo e senza i dati della fotocamera. Restano la data di scatto e il verso.
// Sono calcoli sui byte, senza pagina: si provano anche da soli, in Node.

// JPEG: si tengono solo i blocchi che servono a disegnare la foto (JFIF, profilo colore, Adobe,
// tabelle e dati), e un blocco EXIF nuovo, piccolo, con solo il verso e la data.
// Tutto ciò che viene dopo la fine dell'immagine (altre immagini nascoste) si lascia fuori.
function pulisciJpeg(sorgente) {
  const b = new Uint8Array(sorgente), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 4 || v.getUint16(0) !== 0xffd8) return null;
  const tenuti = [];
  let verso = 0, data = '';
  let p = 2;
  for (;;) {
    if (p + 4 > b.length || b[p] !== 0xff) return null;
    const segno = b[p + 1];
    if (segno === 0xff) { p += 1; continue; } // byte di riempimento
    if (segno === 0xd8 || (segno >= 0xd0 && segno <= 0xd7) || segno === 0x01) { p += 2; continue; }
    if (segno === 0xd9) return null;
    const lunghezza = v.getUint16(p + 2);
    const fine = p + 2 + lunghezza;
    if (fine > b.length) return null;
    if (segno === 0xda) {
      // dalla prima scansione alla fine dell'immagine: i byte 0xFF nei dati sono sempre seguiti da 0x00
      // o da un segno, quindi il primo FFD9 è la fine
      let q = fine;
      while (q + 1 < b.length && !(b[q] === 0xff && b[q + 1] === 0xd9)) q++;
      if (q + 1 >= b.length) return null;
      tenuti.push(b.subarray(p, q + 2));
      break;
    }
    const blocco = b.subarray(p, fine);
    const testa = (s) => [...s].every((c, i) => b[p + 4 + i] === c.charCodeAt(0));
    if (segno === 0xe1 && testa('Exif\0\0')) {
      const letti = versoEData(v, p + 10, fine);
      verso = verso || letti.verso; data = data || letti.data;
    } else if (segno === 0xe0 || segno === 0xee || (segno === 0xe2 && testa('ICC_PROFILE\0'))) tenuti.push(blocco);
    else if (segno >= 0xe0 && segno <= 0xef) { /* altri blocchi APP: XMP, IPTC, dati del produttore: via */ }
    else if (segno === 0xfe) { /* i commenti: via */ }
    else tenuti.push(blocco);
    p = fine;
  }
  const exif = exifMinimo(verso, data);
  const dopoJfif = tenuti.length && tenuti[0][1] === 0xe0 ? 1 : 0;
  const parti = [new Uint8Array([0xff, 0xd8]), ...tenuti.slice(0, dopoJfif), ...(exif ? [exif] : []), ...tenuti.slice(dopoJfif)];
  const tot = parti.reduce((s, x) => s + x.length, 0);
  const out = new Uint8Array(tot);
  let o = 0;
  for (const x of parti) { out.set(x, o); o += x.length; }
  return out;
}

// Dal blocco EXIF: il verso (Orientation) e la data di scatto come testo «AAAA:MM:GG hh:mm:ss»
function versoEData(v, inizio, fine) {
  const r = { verso: 0, data: '' };
  try {
    const piccolo = v.getUint16(inizio) === 0x4949;
    const u16 = (o) => v.getUint16(inizio + o, piccolo), u32 = (o) => v.getUint32(inizio + o, piccolo);
    const voci = (ifd) => {
      const m = new Map();
      if (inizio + ifd + 2 > fine) return m;
      const n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12;
        if (inizio + e + 12 > fine) break;
        m.set(u16(e), { tipo: u16(e + 2), quanti: u32(e + 4), e });
      }
      return m;
    };
    const testo = (x) => {
      if (!x || x.tipo !== 2 || x.quanti < 19) return '';
      const o = u32(x.e + 8);
      if (inizio + o + 19 > fine) return '';
      let s = '';
      for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(inizio + o + i));
      return /^\d{4}:\d{2}:\d{2} \d{2}:\d{2}:\d{2}$/.test(s) && !s.startsWith('0000') ? s : '';
    };
    const ifd0 = voci(u32(4));
    const o = ifd0.get(0x0112);
    if (o && o.tipo === 3) { const val = u16(o.e + 8); if (val >= 1 && val <= 8) r.verso = val; }
    const exif = ifd0.has(0x8769) ? voci(u32(ifd0.get(0x8769).e + 8)) : new Map();
    r.data = testo(exif.get(0x9003)) || testo(exif.get(0x9004)) || testo(ifd0.get(0x0132));
  } catch { /* un EXIF rovinato non dà niente */ }
  return r;
}

// Un blocco EXIF nuovo con solo il verso e la data di scatto
function exifMinimo(verso, data) {
  if (!verso && !data) return null;
  const voci0 = (verso ? 1 : 0) + (data ? 1 : 0);
  const lungo0 = 2 + voci0 * 12 + 4;
  const lungoExif = data ? 2 + 12 + 4 + 20 : 0;
  const tiff = new Uint8Array(8 + lungo0 + lungoExif);
  const t = new DataView(tiff.buffer);
  t.setUint16(0, 0x4d4d); t.setUint16(2, 42); t.setUint32(4, 8);
  let e = 8;
  t.setUint16(e, voci0); e += 2;
  if (verso) { t.setUint16(e, 0x0112); t.setUint16(e + 2, 3); t.setUint32(e + 4, 1); t.setUint16(e + 8, verso); e += 12; }
  const exif = 8 + lungo0;
  if (data) { t.setUint16(e, 0x8769); t.setUint16(e + 2, 4); t.setUint32(e + 4, 1); t.setUint32(e + 8, exif); e += 12; }
  t.setUint32(e, 0);
  if (data) {
    let q = exif;
    t.setUint16(q, 1); q += 2;
    t.setUint16(q, 0x9003); t.setUint16(q + 2, 2); t.setUint32(q + 4, 20); t.setUint32(q + 8, exif + 18); q += 12;
    t.setUint32(q, 0); q += 4;
    for (let i = 0; i < 19; i++) tiff[q + i] = data.charCodeAt(i);
  }
  const blocco = new Uint8Array(4 + 6 + tiff.length);
  const d = new DataView(blocco.buffer);
  d.setUint16(0, 0xffe1); d.setUint16(2, 2 + 6 + tiff.length);
  blocco.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
  blocco.set(tiff, 10);
  return blocco;
}

// PNG: via i blocchi di testo, l'EXIF e l'ora; tutto il resto uguale
function pulisciPng(sorgente) {
  const b = new Uint8Array(sorgente), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const firma = [137, 80, 78, 71, 13, 10, 26, 10];
  if (b.length < 8 || firma.some((x, i) => b[i] !== x)) return null;
  const VIA = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
  const parti = [b.subarray(0, 8)];
  let p = 8;
  while (p + 12 <= b.length) {
    const n = v.getUint32(p);
    const tipo = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]);
    const fine = p + 12 + n;
    if (fine > b.length) return null;
    if (!VIA.has(tipo)) parti.push(b.subarray(p, fine));
    p = fine;
    if (tipo === 'IEND') break;
  }
  const out = new Uint8Array(parti.reduce((s, x) => s + x.length, 0));
  let o = 0;
  for (const x of parti) { out.set(x, o); o += x.length; }
  return out;
}

// Il file portatile: un'intestazione, il progetto in JSON, poi le copie delle foto una dopo l'altra
const SEGNO_PORTATILE = 'PHOENIXP1\n';
function impacchetta(dati, copie) {
  let inizio = 0;
  const conPosti = { ...dati, portatile: { foto: copie.map((c) => { const x = { tipo: c.tipo, inizio, lunghezza: c.byte.length }; inizio += c.byte.length; return x; }) } };
  const json = new TextEncoder().encode(JSON.stringify(conPosti));
  const testa = new Uint8Array(SEGNO_PORTATILE.length + 4);
  for (let i = 0; i < SEGNO_PORTATILE.length; i++) testa[i] = SEGNO_PORTATILE.charCodeAt(i);
  new DataView(testa.buffer).setUint32(SEGNO_PORTATILE.length, json.length);
  return [testa, json, ...copie.map((c) => c.byte)];
}
// Torna { dati, base } (dove cominciano le foto), oppure null se non è un file portatile
function spacchetta(sorgente) {
  const b = new Uint8Array(sorgente);
  const n = SEGNO_PORTATILE.length;
  if (b.length < n + 4 || [...SEGNO_PORTATILE].some((c, i) => b[i] !== c.charCodeAt(0))) return null;
  const lungo = new DataView(b.buffer, b.byteOffset).getUint32(n);
  if (n + 4 + lungo > b.length) return null;
  const dati = JSON.parse(new TextDecoder().decode(b.subarray(n + 4, n + 4 + lungo)));
  return { dati, base: n + 4 + lungo };
}
