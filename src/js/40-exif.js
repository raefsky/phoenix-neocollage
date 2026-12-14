// La data di scatto, letta dal blocco EXIF che le fotocamere scrivono dentro i JPEG.
// Si cerca DateTimeOriginal, poi DateTimeDigitized, poi la data del file nell'IFD0.
// Il luogo e gli altri dati della fotocamera non si leggono nemmeno.
function leggiDataScatto(dati) {
  try {
    const v = new DataView(dati);
    if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
    let p = 2;
    while (p + 4 <= v.byteLength) {
      if (v.getUint8(p) !== 0xff) return null;
      const segno = v.getUint8(p + 1);
      if (segno === 0xd9 || segno === 0xda) return null;
      const lunghezza = v.getUint16(p + 2);
      if (segno === 0xe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) return dataDaTiff(v, p + 10, p + 2 + lunghezza);
      p += 2 + lunghezza;
    }
  } catch { /* un file rovinato non ha data: si usa quella del file */ }
  return null;
}

function dataDaTiff(v, inizio, fine) {
  fine = Math.min(fine, v.byteLength);
  const piccolo = v.getUint16(inizio) === 0x4949;
  const u16 = (o) => v.getUint16(inizio + o, piccolo);
  const u32 = (o) => v.getUint32(inizio + o, piccolo);
  const voci = (ifd) => {
    const trovate = new Map();
    if (inizio + ifd + 2 > fine) return trovate;
    const n = u16(ifd);
    for (let i = 0; i < n; i++) {
      const e = ifd + 2 + i * 12;
      if (inizio + e + 12 > fine) break;
      trovate.set(u16(e), { tipo: u16(e + 2), quanti: u32(e + 4), valore: u32(e + 8) });
    }
    return trovate;
  };
  const testo = (voce) => {
    if (!voce || voce.tipo !== 2 || voce.quanti < 19 || inizio + voce.valore + 19 > fine) return null;
    let s = '';
    for (let i = 0; i < 19; i++) s += String.fromCharCode(v.getUint8(inizio + voce.valore + i));
    const m = s.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
    if (!m || m[1] === '0000') return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    return Number.isNaN(d.getTime()) ? null : d;
  };
  const ifd0 = voci(u32(4));
  const exif = ifd0.has(0x8769) ? voci(ifd0.get(0x8769).valore) : new Map();
  return testo(exif.get(0x9003)) || testo(exif.get(0x9004)) || testo(ifd0.get(0x0132));
}
