// Aprire una cartella e guardare le sue foto: misura, data di scatto, una miniatura e il colore medio.
// Si leggono solo le foto che stanno nella cartella, non quelle delle cartelle interne.
// Le foto non si modificano mai e non lasciano il computer.
const FORMATI_FOTO = /\.(jpe?g|png|webp|avif|gif)$/i;
const FILE_PROGETTO = /\.phoenix$/i;
const LATO_MINIATURA = 360;

async function scegliCartella() {
  if (window.showDirectoryPicker) {
    try {
      const cartella = await window.showDirectoryPicker({ id: 'phoenix-foto', mode: 'read' });
      const file = [], progetti = [];
      for await (const voce of cartella.values()) {
        if (voce.kind === 'file' && FORMATI_FOTO.test(voce.name)) file.push(voce);
        else if (voce.kind === 'file' && FILE_PROGETTO.test(voce.name)) progetti.push(voce);
      }
      return { nome: cartella.name, file, progetti, cartella };
    } catch (e) {
      if (e.name === 'AbortError') return null;
      throw e;
    }
  }
  // I browser senza showDirectoryPicker scelgono la cartella con il selettore di file
  return new Promise((ok) => {
    const scelta = document.createElement('input');
    scelta.type = 'file'; scelta.multiple = true; scelta.webkitdirectory = true;
    scelta.addEventListener('change', () => {
      const tutti = [...scelta.files];
      if (!tutti.length) { ok(null); return; }
      const nome = tutti[0].webkitRelativePath.split('/')[0];
      const qui = tutti.filter((f) => f.webkitRelativePath.split('/').length === 2);
      const voce = (f) => ({ name: f.name, getFile: async () => f });
      ok({ nome, file: qui.filter((f) => FORMATI_FOTO.test(f.name)).map(voce), progetti: qui.filter((f) => FILE_PROGETTO.test(f.name)).map(voce), cartella: null });
    });
    scelta.addEventListener('cancel', () => ok(null));
    scelta.click();
  });
}

// Guarda una foto: torna null se il file non si apre
async function guardaFoto(voce, indice) {
  let file, immagine;
  try {
    file = await voce.getFile();
    immagine = await createImageBitmap(file);
  } catch { return null; }
  const w = immagine.width, h = immagine.height;
  const scala = Math.min(1, LATO_MINIATURA / Math.max(w, h));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(w * scala)); tela.height = Math.max(1, Math.round(h * scala));
  const g = tela.getContext('2d');
  g.drawImage(immagine, 0, 0, tela.width, tela.height);
  immagine.close();
  // Il colore medio: la foto ridotta a un solo punto
  const punto = document.createElement('canvas'); punto.width = punto.height = 1;
  const gp = punto.getContext('2d', { willReadFrequently: true });
  gp.drawImage(tela, 0, 0, 1, 1);
  const [r, v, b] = gp.getImageData(0, 0, 1, 1).data;
  const miniatura = await new Promise((ok) => tela.toBlob(ok, 'image/jpeg', 0.85));
  let scatto = null;
  if (/\.jpe?g$/i.test(file.name)) scatto = leggiDataScatto(await file.slice(0, 256 * 1024).arrayBuffer());
  return {
    id: indice,
    nome: file.name,
    w, h,
    data: scatto || new Date(file.lastModified),
    dataVera: !!scatto,
    colore: [r, v, b],
    tinta: tintaDi(r, v, b),
    miniatura: URL.createObjectURL(miniatura),
    voce,
  };
}

function tintaDi(r, v, b) {
  const mx = Math.max(r, v, b), mn = Math.min(r, v, b);
  if (mx === mn) return 0;
  const d = mx - mn;
  const t = mx === r ? ((v - b) / d) % 6 : mx === v ? (b - r) / d + 2 : (r - v) / d + 4;
  return (t * 60 + 360) % 360;
}

// Guarda tutte le foto, quattro alla volta, e dice a che punto è
async function guardaTutte(voci, suAvanzamento) {
  const foto = [], scartati = [];
  let prossima = 0, fatte = 0;
  const lavora = async () => {
    while (prossima < voci.length) {
      const i = prossima++;
      const f = await guardaFoto(voci[i], i);
      if (f) foto.push(f); else scartati.push(voci[i].name);
      suAvanzamento(++fatte, voci.length);
    }
  };
  await Promise.all([lavora(), lavora(), lavora(), lavora()]);
  foto.sort((a, b) => a.data - b.data || a.nome.localeCompare(b.nome, 'it', { numeric: true }));
  return { foto, scartati };
}
