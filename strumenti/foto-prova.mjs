// Le foto di prova, disegnate dal codice: mai foto vere di persone.
// Quindici foto in tre giornate, di forme diverse (orizzontali, verticali, quadrate),
// con la data di scatto scritta dentro come fa una fotocamera. Ci sono anche due foto
// quasi uguali e una mossa, per le prove dei doppioni e della nitidezza.
// Si scrivono nello spazio privato del browser (OPFS), nella cartella indicata.

export const FOTO_PROVA = [
  // La prima giornata: al mare
  { nome: 'mare all\'alba.jpg', scena: 'mare', w: 1200, h: 800, data: '2026:07:12 06:41:10' },
  { nome: 'ombrellone.jpg', scena: 'ritratto', w: 800, h: 1000, data: '2026:07:12 10:15:02' },
  { nome: 'in tre sulla riva.jpg', scena: 'gruppo', w: 1200, h: 800, data: '2026:07:12 11:02:44' },
  { nome: 'in tre sulla riva bis.jpg', scena: 'gruppo', w: 1200, h: 800, data: '2026:07:12 11:02:46', quasi: true },
  { nome: 'il faro.jpg', scena: 'faro', w: 800, h: 1200, data: '2026:07:12 18:30:00' },
  // La seconda giornata: in montagna
  { nome: 'le cime.jpg', scena: 'montagna', w: 1600, h: 900, data: '2026:08:03 09:12:31' },
  { nome: 'il prato.jpg', scena: 'fiori', w: 1000, h: 1000, data: '2026:08:03 11:40:05' },
  { nome: 'sul sentiero.jpg', scena: 'bordo', w: 1200, h: 800, data: '2026:08:03 13:05:18' },
  { nome: 'mossa.jpg', scena: 'montagna', w: 1200, h: 800, data: '2026:08:03 13:06:00', mossa: true },
  { nome: 'il rifugio.jpg', scena: 'ritratto', w: 900, h: 1200, data: '2026:08:03 16:22:47' },
  // La terza giornata: una festa in città
  { nome: 'le vie.jpg', scena: 'citta', w: 1200, h: 900, data: '2026:09:20 17:48:12' },
  { nome: 'le luci.jpg', scena: 'festa', w: 1200, h: 800, data: '2026:09:20 21:10:40' },
  { nome: 'tutti insieme.jpg', scena: 'gruppo', w: 1600, h: 900, data: '2026:09:20 21:35:09' },
  { nome: 'la torta.jpg', scena: 'torta', w: 1000, h: 1000, data: '2026:09:20 22:01:55' },
  { nome: 'i colori.jpg', scena: 'strisce', w: 800, h: 1000, data: '2026:09:20 22:30:00' },
];

export async function scriviFotoProva(pagina, nomeCartella = 'Prova') {
  await scriviFoto(pagina, nomeCartella, FOTO_PROVA);
}

// Scrive le foto di un elenco qualsiasi: { nome, scena, w, h, data?, quasi?, mossa?, variante?, occhi?, bocca? }.
// occhi: 'chiusi' e bocca: 'seria' cambiano i visi disegnati.
// Senza data la foto non ha il blocco EXIF, come una foto passata per un programma che lo toglie.
// Un nome che finisce in .png fa una PNG, che non ha mai la data di scatto.
export const SCENE = ['mare', 'ritratto', 'gruppo', 'bordo', 'montagna', 'fiori', 'faro', 'citta', 'festa', 'torta', 'strisce'];
export async function scriviFoto(pagina, nomeCartella, elenco) {
  await pagina.evaluate(async ({ nomeCartella, elenco }) => {
    const cartella = await (await navigator.storage.getDirectory()).getDirectoryHandle(nomeCartella, { create: true });

    // Un viso disegnato con chiaroscuro: ovale, capelli, sopracciglia, occhi, naso, bocca, collo
    const viso = (g, cx, cy, r, pelle) => {
      g.fillStyle = '#5a4a3a'; g.fillRect(cx - r * 0.45, cy + r * 0.9, r * 0.9, r * 0.8);
      const gr = g.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r * 1.3);
      gr.addColorStop(0, pelle[0]); gr.addColorStop(1, pelle[1]);
      g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r * 0.78, r, 0, 0, 7); g.fill();
      g.fillStyle = '#2b1d14'; g.beginPath(); g.ellipse(cx, cy - r * 0.7, r * 0.85, r * 0.5, 0, Math.PI, 0); g.fill();
      g.strokeStyle = '#3a2a20'; g.lineWidth = r * 0.07; g.lineCap = 'round';
      for (const d of [-1, 1]) {
        g.beginPath(); g.moveTo(cx + d * r * 0.15, cy - r * 0.32); g.quadraticCurveTo(cx + d * r * 0.32, cy - r * 0.42, cx + d * r * 0.5, cy - r * 0.3); g.stroke();
        if (faccia.occhi === 'chiusi') {
          // occhi chiusi: solo la riga delle ciglia, appena curva verso il basso
          g.strokeStyle = '#3a2a20'; g.lineWidth = r * 0.035;
          g.beginPath(); g.moveTo(cx + d * r * 0.17, cy - r * 0.13); g.quadraticCurveTo(cx + d * r * 0.32, cy - r * 0.06, cx + d * r * 0.47, cy - r * 0.13); g.stroke();
          g.strokeStyle = '#3a2a20'; g.lineWidth = r * 0.07;
        } else {
          g.fillStyle = '#f4f0ea'; g.beginPath(); g.ellipse(cx + d * r * 0.32, cy - r * 0.12, r * 0.15, r * 0.08, 0, 0, 7); g.fill();
          g.fillStyle = '#3d2b1f'; g.beginPath(); g.arc(cx + d * r * 0.32, cy - r * 0.12, r * 0.065, 0, 7); g.fill();
        }
      }
      g.strokeStyle = 'rgba(90,50,30,.5)'; g.lineWidth = r * 0.04;
      g.beginPath(); g.moveTo(cx, cy - r * 0.05); g.lineTo(cx - r * 0.08, cy + r * 0.25); g.lineTo(cx + r * 0.05, cy + r * 0.28); g.stroke();
      g.strokeStyle = '#a8453c'; g.lineWidth = r * 0.07;
      // la bocca seria è una riga dritta; quella che sorride è un arco
      if (faccia.bocca === 'seria') { g.beginPath(); g.moveTo(cx - r * 0.17, cy + r * 0.47); g.lineTo(cx + r * 0.17, cy + r * 0.47); g.stroke(); }
      else { g.beginPath(); g.arc(cx, cy + r * 0.38, r * 0.22, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke(); }
    };
    let faccia = {};
    const pelli = [['#f1c9a5', '#c98f6a'], ['#8d5a3b', '#5a3822'], ['#f5d6b8', '#d2a07d'], ['#c68e63', '#8a5a3a']];

    // Ogni scena si disegna nella misura della foto: W e H possono cambiare
    const scene = {
      mare: (g, W, H) => {
        const cielo = g.createLinearGradient(0, 0, 0, H * 0.55); cielo.addColorStop(0, '#f3b27a'); cielo.addColorStop(1, '#fde2c0');
        g.fillStyle = cielo; g.fillRect(0, 0, W, H * 0.55);
        g.fillStyle = '#ffdc8a'; g.beginPath(); g.arc(W * 0.62, H * 0.5, H * 0.08, 0, 7); g.fill();
        g.fillStyle = '#2f6f8f'; g.fillRect(0, H * 0.55, W, H * 0.45);
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 3;
        for (let y = H * 0.58; y < H; y += 18) { g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 25) g.lineTo(x, y + Math.sin(x / 30 + y) * 4); g.stroke(); }
      },
      ritratto: (g, W, H) => { g.fillStyle = '#8aa0b8'; g.fillRect(0, 0, W, H); viso(g, W * 0.5, H * 0.42, Math.min(W, H) * 0.22, pelli[0]); },
      gruppo: (g, W, H) => {
        g.fillStyle = '#bcc6c6'; g.fillRect(0, 0, W, H);
        const r = Math.min(W / 7, H / 4.5);
        [0.22, 0.5, 0.78].forEach((x, i) => viso(g, W * x, H * (0.45 + (i % 2) * 0.04), r * (1 - 0.06 * (i % 2)), pelli[i]));
      },
      // il viso vicino al bordo: una disposizione distratta lo taglierebbe
      bordo: (g, W, H) => {
        g.fillStyle = '#7d9a5b'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#c9b38a'; g.beginPath(); g.moveTo(0, H); g.lineTo(W * 0.4, H * 0.45); g.lineTo(W * 0.55, H * 0.45); g.lineTo(W * 0.7, H); g.fill();
        viso(g, W * 0.84, H * 0.36, Math.min(W, H) * 0.16, pelli[3]);
      },
      montagna: (g, W, H) => {
        g.fillStyle = '#a9cbe8'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#6b7a8f'; g.beginPath(); g.moveTo(0, H * 0.75); g.lineTo(W * 0.3, H * 0.2); g.lineTo(W * 0.55, H * 0.6); g.lineTo(W * 0.75, H * 0.3); g.lineTo(W, H * 0.7); g.lineTo(W, H); g.lineTo(0, H); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.moveTo(W * 0.3, H * 0.2); g.lineTo(W * 0.36, H * 0.3); g.lineTo(W * 0.24, H * 0.3); g.fill();
        g.fillStyle = '#4f7d3a'; g.fillRect(0, H * 0.8, W, H * 0.2);
      },
      fiori: (g, W, H) => {
        g.fillStyle = '#4f7d3a'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 140; k++) { g.fillStyle = `hsl(${[0, 45, 300][k % 3]}, 75%, 62%)`; g.beginPath(); g.arc((k * 97) % W, (k * 61) % H, 13, 0, 7); g.fill(); }
      },
      // un solo punto importante, piccolo, in un angolo: deve restare intero
      faro: (g, W, H) => {
        g.fillStyle = '#e9e4da'; g.fillRect(0, 0, W, H); g.fillStyle = '#5d7f99'; g.fillRect(0, H * 0.7, W, H * 0.3);
        g.fillStyle = '#c0392b'; g.fillRect(W * 0.15, H * 0.35, W * 0.06, H * 0.35);
        g.fillStyle = '#222'; for (let y = H * 0.37; y < H * 0.68; y += H * 0.06) g.fillRect(W * 0.15, y, W * 0.06, H * 0.02);
      },
      citta: (g, W, H) => {
        g.fillStyle = '#e8b98a'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 24; k++) { g.fillStyle = `hsl(${20 + k * 7}, 25%, ${25 + (k % 4) * 9}%)`; g.fillRect(k * W / 22 - 10, H * (0.35 + (k % 5) * 0.08), W / 24, H); }
      },
      festa: (g, W, H) => {
        g.fillStyle = '#1d1630'; g.fillRect(0, 0, W, H);
        for (let k = 0; k < 60; k++) {
          const x = (k * 131) % W, y = H * 0.15 + Math.sin(k) * H * 0.08 + (k % 3) * 12;
          const l = g.createRadialGradient(x, y, 0, x, y, 26); l.addColorStop(0, `hsla(${(k * 47) % 360}, 90%, 70%, 1)`); l.addColorStop(1, 'hsla(0,0%,0%,0)');
          g.fillStyle = l; g.fillRect(x - 26, y - 26, 52, 52);
        }
        viso(g, W * 0.5, H * 0.62, Math.min(W, H) * 0.16, pelli[2]);
      },
      torta: (g, W, H) => {
        g.fillStyle = '#f2e6d8'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#7a4a2a'; g.fillRect(W * 0.25, H * 0.5, W * 0.5, H * 0.25);
        g.fillStyle = '#fff4f0'; g.fillRect(W * 0.25, H * 0.47, W * 0.5, H * 0.05);
        for (let k = 0; k < 5; k++) { g.fillStyle = '#4a7bd0'; g.fillRect(W * (0.32 + k * 0.08), H * 0.36, W * 0.015, H * 0.11); g.fillStyle = '#ffb31a'; g.beginPath(); g.ellipse(W * (0.3275 + k * 0.08), H * 0.34, W * 0.01, H * 0.02, 0, 0, 7); g.fill(); }
      },
      strisce: (g, W, H) => { for (let x = 0; x < W; x += 30) { g.fillStyle = `hsl(${(x * 7) % 360}, 60%, 55%)`; g.fillRect(x, 0, 30, H); } },
    };

    // La data di scatto, scritta come la scrive una fotocamera: un piccolo blocco EXIF con DateTimeOriginal
    const conData = (jpeg, data) => {
      const t = new Uint8Array(64); const v = new DataView(t.buffer);
      t.set([0x49, 0x49, 0x2a, 0x00]); v.setUint32(4, 8, true);
      v.setUint16(8, 1, true); v.setUint16(10, 0x8769, true); v.setUint16(12, 4, true); v.setUint32(14, 1, true); v.setUint32(18, 26, true); v.setUint32(22, 0, true);
      v.setUint16(26, 1, true); v.setUint16(28, 0x9003, true); v.setUint16(30, 2, true); v.setUint32(32, 20, true); v.setUint32(36, 44, true); v.setUint32(40, 0, true);
      for (let i = 0; i < 19; i++) t[44 + i] = data.charCodeAt(i);
      const app1 = new Uint8Array(4 + 6 + t.length);
      app1.set([0xff, 0xe1]); new DataView(app1.buffer).setUint16(2, 2 + 6 + t.length);
      app1.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4); app1.set(t, 10);
      const out = new Uint8Array(jpeg.length + app1.length);
      out.set(jpeg.subarray(0, 2)); out.set(app1, 2); out.set(jpeg.subarray(2), 2 + app1.length);
      return out;
    };

    for (const f of elenco) {
      const tela = document.createElement('canvas'); tela.width = f.w; tela.height = f.h;
      const g = tela.getContext('2d');
      faccia = { occhi: f.occhi, bocca: f.bocca };
      scene[f.scena](g, f.w, f.h);
      // Una variante della stessa scena: inquadrata più da vicino e con un'altra luce, come due foto
      // dello stesso posto fatte in momenti diversi (variante: un numero da 1 in su)
      if (f.variante) {
        const copia = document.createElement('canvas'); copia.width = f.w; copia.height = f.h; copia.getContext('2d').drawImage(tela, 0, 0);
        const z = 1.12 + (f.variante % 4) * 0.1, dx = ((f.variante * 37) % 100) / 100, dy = ((f.variante * 61) % 100) / 100;
        g.drawImage(copia, -dx * f.w * (z - 1), -dy * f.h * (z - 1), f.w * z, f.h * z);
        g.fillStyle = `hsla(${(f.variante * 67) % 360}, 70%, 50%, .16)`; g.fillRect(0, 0, f.w, f.h);
      }
      // La quasi uguale è spostata di poco e un filo più chiara, come due scatti di fila
      if (f.quasi) { g.drawImage(tela, 6, 0); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, 0, f.w, f.h); }
      // La mossa è sfocata in orizzontale, come una mano che trema
      if (f.mossa) {
        const copia = document.createElement('canvas'); copia.width = f.w; copia.height = f.h; copia.getContext('2d').drawImage(tela, 0, 0);
        g.clearRect(0, 0, f.w, f.h); g.globalAlpha = 1 / 12;
        for (let k = 0; k < 12; k++) g.drawImage(copia, k * 3 - 18, 0);
        g.globalAlpha = 1;
      }
      const png = /\.png$/i.test(f.nome);
      const blob = await new Promise((ok) => tela.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.9));
      const grezzi = new Uint8Array(await blob.arrayBuffer());
      const dati = f.data && !png ? conData(grezzi, f.data) : grezzi;
      const w = await (await cartella.getFileHandle(f.nome, { create: true })).createWritable();
      await w.write(dati); await w.close();
    }
  }, { nomeCartella, elenco });
}
