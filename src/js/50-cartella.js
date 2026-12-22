// Aprire una cartella e guardare le sue foto: misura, data di scatto, una miniatura e il colore medio.
// Si leggono solo le foto che stanno nella cartella, non quelle delle cartelle interne.
// Le foto non si modificano mai e non lasciano il computer.
const FORMATI_FOTO = /\.(jpe?g|jpe|jfif|png|webp|avif|gif)$/i;
const FORMATI_JPEG = /\.(jpe?g|jpe|jfif)$/i;
const FILE_PROGETTO = /\.phoenix$/i;
const LATO_MINIATURA = 360;

async function scegliCartella() {
  if (window.showDirectoryPicker) {
    try {
      const cartella = await window.showDirectoryPicker({ id: 'phoenix-foto', mode: 'read' });
      const file = [], progetti = [], altri = [];
      let cartelle = 0;
      for await (const voce of cartella.values()) {
        if (voce.kind !== 'file') cartelle++;
        else if (FORMATI_FOTO.test(voce.name)) file.push(voce);
        else if (FILE_PROGETTO.test(voce.name)) progetti.push(voce);
        else altri.push(voce.name);
      }
      return { nome: cartella.name, file, progetti, cartella, altri, cartelle };
    } catch (e) {
      if (e.name === 'AbortError') return null;
      throw e;
    }
  }
  return scegliCartellaAltroModo();
}

// L'altro modo: la finestra del browser per caricare una cartella. Serve ai browser senza showDirectoryPicker,
// e a Edge e Chrome quando non vogliono aprire una cartella (per esempio dentro Download).
// Il browser chiede se «caricare» i file: restano comunque sul computer, perché l'app non ha nessun server.
function scegliCartellaAltroModo() {
  return new Promise((ok) => {
    const scelta = document.createElement('input');
    scelta.type = 'file'; scelta.multiple = true; scelta.webkitdirectory = true;
    scelta.addEventListener('change', () => {
      const tutti = [...scelta.files];
      if (!tutti.length) { ok(null); return; }
      const nome = tutti[0].webkitRelativePath.split('/')[0];
      const qui = tutti.filter((f) => f.webkitRelativePath.split('/').length === 2);
      const interne = new Set(tutti.filter((f) => f.webkitRelativePath.split('/').length > 2).map((f) => f.webkitRelativePath.split('/')[1]));
      const voce = (f) => ({ name: f.name, getFile: async () => f });
      ok({
        nome, file: qui.filter((f) => FORMATI_FOTO.test(f.name)).map(voce), progetti: qui.filter((f) => FILE_PROGETTO.test(f.name)).map(voce), cartella: null,
        altri: qui.filter((f) => !FORMATI_FOTO.test(f.name) && !FILE_PROGETTO.test(f.name)).map((f) => f.name), cartelle: interne.size,
      });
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
  if (FORMATI_JPEG.test(file.name)) scatto = leggiDataScatto(await file.slice(0, 256 * 1024).arrayBuffer());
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

// «Scegli le foto»: la seconda strada, con la finestra normale per i file. Si scelgono le foto, non la cartella.
function scegliFotoSciolte() {
  return new Promise((ok) => {
    const scelta = document.createElement('input');
    scelta.type = 'file'; scelta.multiple = true;
    scelta.accept = 'image/*,.jpg,.jpeg,.jpe,.jfif,.png,.webp,.avif,.gif';
    scelta.addEventListener('change', () => {
      const tutti = [...scelta.files];
      if (!tutti.length) { ok(null); return; }
      const voce = (f) => ({ name: f.name, getFile: async () => f });
      const foto = tutti.filter((f) => FORMATI_FOTO.test(f.name) || /^image\/(jpeg|png|webp|avif|gif)$/.test(f.type));
      ok({ nome: '', sciolte: true, file: foto.map(voce), progetti: [], cartella: null, altri: tutti.filter((f) => !foto.includes(f)).map((f) => f.name), cartelle: 0 });
    });
    scelta.addEventListener('cancel', () => ok(null));
    scelta.click();
  });
}

// Che cosa c'è in una cartella senza foto: lo si dice con parole semplici, perché si capisca che cosa fare
function fraseSenzaFoto(scelta) {
  const dove = scelta.sciolte ? 'Tra i file scelti' : `Nella cartella «${scelta.nome}»`;
  const altri = scelta.altri || [], cartelle = scelta.cartelle || 0;
  if (!altri.length && !cartelle) return scelta.sciolte ? 'Non hai scelto nessuna foto.' : `Per il browser la cartella «${scelta.nome}» è vuota. Prova con «Scegli le foto», qui sotto: si scelgono le foto una per una, o tutte con Ctrl+A.`;
  const parti = [];
  if (altri.length) {
    const fini = [...new Set(altri.map((n) => (/\.[^.]+$/.exec(n)?.[0] || 'senza estensione').toLowerCase()))].slice(0, 4);
    const heic = fini.some((f) => f === '.heic' || f === '.heif');
    parti.push(`${altri.length === 1 ? 'c\'è un file' : `ci sono ${altri.length} file`} che non so leggere (${fini.join(', ')})${heic ? ': le foto HEIC del telefono vanno prima salvate in JPEG' : ''}`);
  }
  if (cartelle) parti.push(cartelle === 1 ? 'c\'è una cartella interna: se le foto stanno lì, apri quella' : `ci sono ${cartelle} cartelle interne: se le foto stanno lì, apri una di quelle`);
  return `${dove} non ho trovato foto: ${parti.join('; ')}.`;
}
