// Il progetto «Phoenix» (tappa 11): un file che ricorda tutto, nella cartella delle foto.
// Ricorda quali foto (per nome e misura, senza copiarle), le braci, la protagonista, i nomi delle
// costellazioni, ciò che l'occhio ha visto, il collage esatto con il suo seme, lo stile e le opzioni.
// Non ricorda il luogo né i dati della fotocamera.
// Il file si chiama «Phoenix.phoenix»; se il nome c'è già, «Phoenix 2.phoenix», e così via.
// I salvataggi dopo il primo aggiornano lo stesso file. Dove il browser non sa scrivere nelle
// cartelle, il file si scarica. Aprendo una cartella con un progetto, l'app chiede se riaprirlo.
const FORMATO_PROGETTO = 1;
const VERSIONE_APP = '@@versione@@';
const progetto = { file: null, nome: '', firma: null, salvando: false, portatile: false, inAttesa: null };
const schedaProgetti = document.getElementById('scheda-progetti');
const elencoProgetti = document.getElementById('elenco-progetti');

function nuovaCartellaPerIlProgetto() {
  progetto.file = null; progetto.nome = ''; progetto.firma = null; progetto.portatile = false;
  fiamma.bottega = { fermi: new Set(), tolte: new Set(), ritoccato: false, parti: new Map() };
}

// ---- Ciò che il progetto ricorda
// Le foto del progetto sono quelle scelte nel cielo; nel file ognuna è un numero, il suo posto nell'elenco.
function fotoDelProgetto() { return cielo.foto.filter((f) => cielo.scelte.has(f.id)); }

function collageNelFile(collage, indice) {
  if (!collage) return null;
  return {
    seme: collage.seme, costo: collage.costo,
    tessere: collage.tessere.map((t) => ({
      ...t, id: indice.get(t.id),
      motivi: { ...t.motivi, vicine: (t.motivi?.vicine || []).map((v) => ({ ...v, id: indice.get(v.id) })) },
    })),
  };
}

// La parte che cambia mentre si lavora: serve anche per sapere se ci sono modifiche non salvate
function nucleoDelProgetto() {
  const foto = fotoDelProgetto();
  const indice = new Map(foto.map((f, i) => [f.id, i]));
  const tra = (insieme) => [...insieme].filter((id) => indice.has(id)).map((id) => indice.get(id)).sort((a, b) => a - b);
  const braci = cenere.braci.filter((b) => indice.has(b.foto.id));
  return {
    foto: foto.map((f) => f.nome),
    nomi: cielo.costellazioni.map((c) => ({ nome: c.nome, foto: c.foto.map((f) => f.nome).sort() })),
    accese: braci.filter((b) => b.accesa).map((b) => indice.get(b.foto.id)).sort((a, b) => a - b),
    spenteDallOcchio: braci.filter((b) => !b.accesa && b.spentaDallOcchio).map((b) => [indice.get(b.foto.id), b.spentaDallOcchio]),
    spenteDalSetaccio: braci.filter((b) => !b.accesa && cenere.motivi.has(b.foto.id)).map((b) => [indice.get(b.foto.id), cenere.motivi.get(b.foto.id)]),
    toccate: tra(cenere.toccate), giudicate: tra(cenere.giudicate),
    protagonista: indice.has(cenere.protagonista) ? indice.get(cenere.protagonista) : null,
    stile: fiamma.stile, accordo: fiamma.accordo, opzioni: { ...fiamma.opzioni },
    collage: collageNelFile(fiamma.collage, indice),
    bottega: { fermi: tra(fiamma.bottega.fermi), tolte: tra(fiamma.bottega.tolte), ritoccato: fiamma.bottega.ritoccato,
      parti: [...fiamma.bottega.parti].filter(([id]) => indice.has(id)).map(([id, p]) => [indice.get(id), p]).sort((a, b) => a[0] - b[0]) },
  };
}
const firmaProgetto = () => JSON.stringify(nucleoDelProgetto());

async function datiDelProgetto() {
  const nucleo = nucleoDelProgetto();
  const foto = fotoDelProgetto();
  const misure = await Promise.all(foto.map(async (f) => { try { return (await f.voce.getFile()).size; } catch { return null; } }));
  return {
    app: 'Phoenix NeoCollage', formato: FORMATO_PROGETTO, versione: VERSIONE_APP, salvato: new Date().toISOString(),
    ...nucleo,
    foto: foto.map((f, i) => ({ nome: f.nome, misura: misure[i], w: f.w, h: f.h, data: f.data.toISOString() })),
    sguardi: foto.map((f) => sguardoDi(f) ?? null),
  };
}

// ---- Salvare
async function nomeLibero(cartella, base = 'Phoenix') {
  for (let k = 1; k < 1000; k++) {
    const nome = k === 1 ? `${base}.phoenix` : `${base} ${k}.phoenix`;
    try { await cartella.getFileHandle(nome); } catch (e) { if (e.name === 'NotFoundError') return nome; throw e; }
  }
  throw new Error('troppi progetti');
}

async function permessoDiScrivere(cartella) {
  if (!cartella.queryPermission) return true;
  if ((await cartella.queryPermission({ mode: 'readwrite' })) === 'granted') return true;
  return (await cartella.requestPermission({ mode: 'readwrite' })) === 'granted';
}

async function scriviIn(file, contenuto) {
  const scrittura = await file.createWritable();
  await scrittura.write(contenuto);
  await scrittura.close();
}
function scaricaProgetto(testo) { scarica(new Blob([testo], { type: 'application/json' }), progetto.nome || 'Phoenix.phoenix'); }
function scarica(blocco, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blocco);
  a.download = nome;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function salvaProgetto() {
  if (!fiamma.collage || progetto.salvando) return;
  progetto.salvando = true;
  const tasto = document.getElementById('cmd-salva');
  tasto.disabled = true;
  try {
    const firma = firmaProgetto();
    let frase = '';
    if (progetto.portatile) {
      // un progetto portatile riaperto si aggiorna nel suo file, con le copie delle foto
      const blocco = await bloccoPortatile();
      if (progetto.file && await permessoDiScrivere(progetto.file).catch(() => false)) {
        await scriviIn(progetto.file, blocco);
        frase = `Ho aggiornato il progetto portatile «${progetto.nome}».`;
      } else {
        scarica(blocco, progetto.nome || 'Phoenix portatile.phoenix');
        frase = `Ho scaricato il progetto portatile «${progetto.nome || 'Phoenix portatile.phoenix'}»: lo trovi tra i file scaricati.`;
      }
      progetto.firma = firma;
      fiammaStato.textContent = frase;
      annuncia(frase);
      foglio.dataset.salvato = progetto.nome || 'scaricato';
      return;
    }
    const testo = JSON.stringify(await datiDelProgetto());
    const cartella = cielo.cartella;
    if (cartella?.getFileHandle) {
      let permesso = false;
      try { permesso = await permessoDiScrivere(cartella); } catch { permesso = false; }
      if (permesso) {
        const primo = !progetto.file;
        if (primo) {
          const nome = await nomeLibero(cartella);
          progetto.file = await cartella.getFileHandle(nome, { create: true });
          progetto.nome = nome;
        }
        await scriviIn(progetto.file, testo);
        frase = primo
          ? `Ho salvato il progetto in «${progetto.nome}», nella cartella «${cielo.nomeCartella}». Le foto non le ho toccate.`
          : `Ho aggiornato il progetto «${progetto.nome}».`;
      } else {
        scaricaProgetto(testo);
        frase = 'Il browser non mi ha dato il permesso di scrivere nella cartella, quindi ho scaricato il progetto. Mettilo nella cartella delle foto: la prossima volta lo ritrovo da solo.';
      }
    } else {
      scaricaProgetto(testo);
      frase = `Ho scaricato il progetto «${progetto.nome || 'Phoenix.phoenix'}»: lo trovi tra i file scaricati. Mettilo nella cartella delle foto: la prossima volta lo ritrovo da solo.`;
    }
    progetto.firma = firma;
    fiammaStato.textContent = frase;
    annuncia(frase);
    foglio.dataset.salvato = progetto.nome || 'scaricato';
  } catch {
    const frase = 'Non sono riuscito a salvare il progetto. Riprova tra poco.';
    fiammaStato.textContent = frase;
    annuncia(frase);
  } finally {
    progetto.salvando = false;
    tasto.disabled = false;
  }
}
document.getElementById('cmd-salva').addEventListener('click', salvaProgetto);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's' && !sezioneFiamma.hidden) {
    e.preventDefault();
    salvaProgetto();
  }
});
// Chiudendo l'app con modifiche non salvate, il browser chiede se uscire davvero
window.addEventListener('beforeunload', (e) => {
  if (!fiamma.collage || progetto.firma === firmaProgetto()) return;
  e.preventDefault();
  e.returnValue = '';
});

// ---- Riaprire
async function offriProgetti(voci) {
  const letti = [];
  for (const voce of voci) {
    const p = await leggiFileProgetto(voce);
    if (p) letti.push(p);
  }
  if (!letti.length || volta.hidden) return;
  letti.sort((a, b) => b.salvato - a.salvato);
  const uno = letti.length === 1;
  document.getElementById('titolo-progetti').textContent = uno ? 'In questa cartella c\'è un progetto' : `In questa cartella ci sono ${letti.length} progetti`;
  document.getElementById('progetti-frase').textContent = uno ? 'Lo riapro? Ritroverai lo stesso collage.' : 'Quale riapro? Ritroverai lo stesso collage.';
  elencoProgetti.replaceChildren(...letti.map((p) => {
    const li = document.createElement('li');
    const tasto = document.createElement('button');
    tasto.type = 'button';
    tasto.className = 'tasto-pieno';
    const n = p.dati.accese?.length ?? p.dati.foto.length;
    tasto.textContent = `Riapri «${p.nome.replace(FILE_PROGETTO, '')}»`;
    const detto = document.createElement('span');
    detto.className = 'progetto-detto';
    detto.textContent = `Salvato ${dataInParole(p.salvato)}, ${n === 1 ? 'una foto' : `${n} foto`}.`;
    tasto.addEventListener('click', () => { schedaProgetti.close(); if (p.portatile) apriPortatile(p); else riapriProgetto(p); });
    li.append(tasto, detto);
    return li;
  }));
  schedaProgetti.showModal();
  elencoProgetti.querySelector('button').focus();
}
document.getElementById('cmd-da-capo').addEventListener('click', () => schedaProgetti.close());
schedaProgetti.addEventListener('close', () => { if (!volta.hidden) document.getElementById('titolo-volta').focus({ preventScroll: true }); });

async function riapriProgetto(p) {
  const d = p.dati;
  // Le foto si ritrovano per nome e misura del file
  const idDi = [];
  const mancanti = [];
  for (const s of d.foto) {
    let trovata = null;
    for (const f of cielo.foto.filter((x) => x.nome === s.nome)) {
      let misura = null;
      try { misura = (await f.voce.getFile()).size; } catch { /* non si apre */ }
      if (s.misura == null || misura === s.misura) { trovata = f; break; }
    }
    idDi.push(trovata ? trovata.id : null);
    if (!trovata) mancanti.push(s.nome.replace(/\.[^.]+$/, ''));
  }
  const ids = (elenco) => (elenco || []).map((i) => idDi[i]).filter((id) => id != null);
  if (ids(d.foto.map((_, i) => i)).length < 2) {
    annuncia('Le foto di questo progetto non sono più nella cartella: comincio da capo.');
    testataConto.textContent += ' Le foto del progetto non ci sono più.';
    return;
  }
  // I nomi delle costellazioni
  for (const c of cielo.costellazioni) {
    const chiave = c.foto.map((f) => f.nome).sort().join('|');
    // lo stesso gruppo di foto; in un portatile, il gruppo che le conteneva tutte
    let salvato = (d.nomi || []).find((x) => x.foto.join('|') === chiave);
    if (!salvato && p.portatile) {
      const dentro = (d.nomi || []).filter((x) => c.foto.every((f) => x.foto.includes(f.nome)));
      if (dentro.length === 1) salvato = dentro[0];
    }
    if (salvato) { c.nome = salvato.nome; c.fisso = true; }
  }
  // Le braci, la protagonista, ciò che l'occhio ha visto
  const scelte = ids(d.foto.map((_, i) => i));
  cielo.scelte = new Set(scelte);
  const accese = new Set(ids(d.accese));
  cenere.cartella = cielo.nomeCartella + cielo.foto.length;
  cenere.spente = new Set(scelte.filter((id) => !accese.has(id)));
  cenere.toccate = new Set(ids(d.toccate));
  cenere.giudicate = new Set(ids(d.giudicate));
  cenere.motivi = new Map((d.spenteDalSetaccio || []).filter(([i]) => idDi[i] != null).map(([i, m]) => [idDi[i], m]));
  cenere.protagonista = d.protagonista != null ? idDi[d.protagonista] ?? null : null;
  await Promise.all(d.foto.map(async (_, i) => {
    const f = cielo.foto.find((x) => x.id === idDi[i]);
    if (f && d.sguardi?.[i]) occhio.sguardi.set(await chiaveDi(f), d.sguardi[i]);
  }));
  // Lo stile e le opzioni
  fiamma.stile = STILI.includes(d.stile) ? d.stile : 'morbido';
  for (const r of document.querySelectorAll('input[name="stile"]')) r.checked = r.value === fiamma.stile;
  fiamma.accordo = !!d.accordo;
  fiamma.bottega = { fermi: new Set(ids(d.bottega?.fermi)), tolte: new Set(ids(d.bottega?.tolte)), ritoccato: !!d.bottega?.ritoccato,
    parti: new Map((d.bottega?.parti || []).filter(([i]) => idDi[i] != null).map(([i, p]) => [idDi[i], p])) };
  tastoAccordo.setAttribute('aria-pressed', String(fiamma.accordo));
  // i progetti fatti prima della versione 1.1 restano com'erano: sfumatura stretta
  fiamma.opzioni = { ...fiamma.opzioni, sfumatura: 'stretta', bordi: 'mossi', ...(d.opzioni || {}) };
  mostraOpzioni();
  // Il collage: lo stesso, con i numeri delle foto di oggi
  let collage = null;
  if (d.collage?.tessere?.every((t) => idDi[t.id] != null)) {
    collage = {
      seme: d.collage.seme, costo: d.collage.costo,
      tessere: d.collage.tessere.map((t) => ({
        ...t, id: idDi[t.id],
        motivi: { ...t.motivi, vicine: (t.motivi?.vicine || []).filter((v) => idDi[v.id] != null).map((v) => ({ ...v, id: idDi[v.id] })) },
      })),
    };
  } else if (d.collage) collage = { seme: d.collage.seme, tessere: [] };
  fiamma.collage = null;
  fiamma.ripresa = { collage, mancanti, nome: p.nome };
  progetto.file = typeof p.voce?.createWritable === 'function' ? p.voce : null;
  progetto.nome = p.nome;
  progetto.portatile = !!p.portatile;
  progetto.firma = null;
  // Si rifà il cammino: il cielo, la cenere, la fiamma. L'occhio ricorda, quindi è veloce.
  disponiFirmamento();
  aggiornaScelta(false);
  faiCadere();
  const motivi = new Map((d.spenteDallOcchio || []).map(([i, m]) => [idDi[i], m]));
  for (const b of cenere.braci) if (!b.accesa && motivi.has(b.foto.id)) b.spentaDallOcchio = motivi.get(b.foto.id);
  // La fiamma si accende quando l'occhio ha concluso e dato i ruoli: è lui a chiamarla
  fiamma.inAttesa = true;
  misuraAvviso.textContent = 'Aspetto che l\'occhio finisca di guardare le braci, poi riapro il collage.';
}

// Chiamata dalla fiamma quando il collage del progetto è di nuovo sul foglio
function progettoRiaperto(ripresa, n, nomeProtagonista) {
  const nome = ripresa.nome.replace(FILE_PROGETTO, '');
  let frase = `Ho riaperto il progetto «${nome}»: ${n} foto, la protagonista è «${nomeProtagonista}».`;
  if (ripresa.mancanti.length) {
    const quali = ripresa.mancanti.map((m) => `«${m}»`);
    frase += ripresa.mancanti.length === 1
      ? ` Manca una foto, ${quali[0]}: ho ricomposto il collage senza di lei.`
      : ` Mancano ${ripresa.mancanti.length} foto, ${elenca(quali)}: ho ricomposto il collage senza di loro.`;
  } else if (ripresa.ricomposto) frase += ' Ho dovuto ricomporre il collage.';
  fraseAllaFine(frase, frase);
  foglio.dataset.fenice = 'riaperto';
  foglio.dataset.riaperto = ripresa.ricomposto ? 'ricomposto' : 'uguale';
  progetto.firma = ripresa.mancanti.length || ripresa.ricomposto ? null : firmaProgetto();
}

// ---- Leggere un file di progetto: normale (JSON) o portatile (con le copie delle foto dentro)
async function leggiFileProgetto(voce) {
  try {
    const file = await voce.getFile();
    const n = SEGNO_PORTATILE.length;
    const testa = new Uint8Array(await file.slice(0, n + 4).arrayBuffer());
    let dati, foto = null;
    if (testa.length === n + 4 && [...SEGNO_PORTATILE].every((c, i) => testa[i] === c.charCodeAt(0))) {
      const lungo = new DataView(testa.buffer).getUint32(n);
      dati = JSON.parse(await file.slice(n + 4, n + 4 + lungo).text());
      const base = n + 4 + lungo;
      foto = (dati.portatile?.foto || []).map((x, i) => {
        const f = dati.foto[i];
        const data = Date.parse(f?.data);
        return new File([file.slice(base + x.inizio, base + x.inizio + x.lunghezza, x.tipo)], f?.nome || `foto ${i + 1}`, { type: x.tipo, lastModified: Number.isFinite(data) ? data : file.lastModified });
      });
      if (foto.length !== dati.foto.length) return null;
    } else dati = JSON.parse(await file.text());
    if (dati?.app !== 'Phoenix NeoCollage' || !Array.isArray(dati.foto) || !(dati.formato <= FORMATO_PROGETTO)) return null;
    return { voce, nome: file.name, dati, portatile: !!foto, foto, salvato: new Date(dati.salvato || file.lastModified) };
  } catch { return null; }
}

// Un progetto portatile porta con sé le sue foto: si guardano quelle, senza cercare cartelle
async function apriPortatile(p) {
  progetto.inAttesa = p;
  const nome = p.nome.replace(FILE_PROGETTO, '');
  const pronto = await caricaCartella({ nome, file: p.foto.map((f) => ({ name: f.name, getFile: async () => f })), progetti: [], cartella: null });
  if (!pronto) progetto.inAttesa = null;
}

// ---- Le copie delle foto per il portatile: la stessa immagine, senza luogo né fotocamera
async function copiaPulita(foto) {
  const file = await foto.voce.getFile();
  const byte = new Uint8Array(await file.arrayBuffer());
  if (byte[0] === 0xff && byte[1] === 0xd8) { const x = pulisciJpeg(byte); if (x) return { byte: x, tipo: 'image/jpeg' }; }
  if (byte[0] === 0x89 && byte[1] === 0x50) { const x = pulisciPng(byte); if (x) return { byte: x, tipo: 'image/png' }; }
  // gli altri formati diventano PNG: senza perdite, e senza dati nascosti
  const immagine = await createImageBitmap(file);
  const tela = new OffscreenCanvas(immagine.width, immagine.height);
  tela.getContext('2d').drawImage(immagine, 0, 0);
  immagine.close();
  return { byte: new Uint8Array(await (await tela.convertToBlob({ type: 'image/png' })).arrayBuffer()), tipo: 'image/png' };
}
async function bloccoPortatile() {
  const dati = await datiDelProgetto();
  const foto = fotoDelProgetto();
  const copie = [];
  for (const f of foto) copie.push(await copiaPulita(f));
  dati.foto.forEach((x, i) => { x.misura = copie[i].byte.length; });
  return new Blob(impacchetta(dati, copie), { type: 'application/octet-stream' });
}

// ---- «Salva portatile»: prima l'app dice quanto pesa, poi si sceglie dove metterlo
const confermaPortatile = document.getElementById('conferma-portatile');
const pesoInParole = (byte) => (byte < 1e6 ? 'meno di un megabyte' : `circa ${Math.round(byte / 1e6)} megabyte`);
async function proponiPortatile() {
  if (!fiamma.collage) return;
  const foto = fotoDelProgetto();
  const misure = await Promise.all(foto.map(async (f) => { try { return (await f.voce.getFile()).size; } catch { return 0; } }));
  const peso = misure.reduce((a, b) => a + b, 0);
  const testo = `Il progetto portatile porta con sé le copie ${foto.length === 1 ? 'dell\'unica foto che hai scelto' : `delle ${foto.length} foto che hai scelto`}, senza luogo né dati della fotocamera. Peserà ${pesoInParole(peso)}.`;
  document.getElementById('conferma-portatile-testo').textContent = testo;
  document.getElementById('cmd-portatile-si').textContent = window.showSaveFilePicker ? 'Scegli dove salvarlo' : 'Scaricalo';
  confermaPortatile.hidden = false;
  annuncia(testo);
  document.getElementById('cmd-portatile-si').focus();
}
function chiudiConferma() {
  confermaPortatile.hidden = true;
  document.getElementById('cmd-salva-portatile').focus();
}
async function salvaPortatile() {
  confermaPortatile.hidden = true;
  let nome = 'Phoenix portatile.phoenix';
  try { if (cielo.cartella?.getFileHandle) nome = await nomeLibero(cielo.cartella, 'Phoenix portatile'); } catch { /* resta il nome semplice */ }
  let file = null;
  if (window.showSaveFilePicker) {
    try {
      file = await window.showSaveFilePicker({
        suggestedName: nome, id: 'phoenix-portatile', ...(cielo.cartella ? { startIn: cielo.cartella } : {}),
        types: [{ description: 'Progetto Phoenix', accept: { 'application/octet-stream': ['.phoenix'] } }],
      });
    } catch (e) {
      if (e.name === 'AbortError') { document.getElementById('cmd-salva-portatile').focus(); return; }
      file = null;
    }
  }
  const frase0 = 'Preparo le copie delle foto…';
  fiammaStato.textContent = frase0;
  try {
    const blocco = await bloccoPortatile();
    let frase;
    if (file) {
      await scriviIn(file, blocco);
      frase = `Ho salvato il progetto portatile «${file.name}». Puoi portarlo su un altro computer e riaprirlo con «Apri un progetto».`;
    } else {
      scarica(blocco, nome);
      frase = `Ho scaricato il progetto portatile «${nome}»: lo trovi tra i file scaricati. Puoi portarlo su un altro computer e riaprirlo con «Apri un progetto».`;
    }
    fiammaStato.textContent = frase;
    annuncia(frase);
    foglio.dataset.portatile = file ? file.name : 'scaricato';
  } catch {
    const frase = 'Non sono riuscito a salvare il progetto portatile. Riprova tra poco.';
    fiammaStato.textContent = frase;
    annuncia(frase);
  }
  document.getElementById('cmd-salva-portatile').focus();
}
document.getElementById('cmd-salva-portatile').addEventListener('click', proponiPortatile);
document.getElementById('cmd-portatile-si').addEventListener('click', salvaPortatile);
document.getElementById('cmd-portatile-no').addEventListener('click', chiudiConferma);
confermaPortatile.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiConferma(); } });

// ---- «Apri un progetto», dalla prima schermata
async function scegliFileProgetto() {
  if (window.showOpenFilePicker) {
    try {
      const [voce] = await window.showOpenFilePicker({ id: 'phoenix-progetto', types: [{ description: 'Progetto Phoenix', accept: { 'application/octet-stream': ['.phoenix'] } }] });
      return voce;
    } catch { return null; }
  }
  return new Promise((ok) => {
    const scelta = document.createElement('input');
    scelta.type = 'file'; scelta.accept = '.phoenix';
    scelta.addEventListener('change', () => { const f = scelta.files[0]; ok(f ? { name: f.name, getFile: async () => f } : null); });
    scelta.addEventListener('cancel', () => ok(null));
    scelta.click();
  });
}
document.getElementById('cmd-apri-progetto').addEventListener('click', async () => {
  const voce = await scegliFileProgetto();
  if (!voce) return;
  const p = await leggiFileProgetto(voce);
  if (!p) { mostraSoglia('Questo file non è un progetto di Phoenix NeoCollage. Prova con un altro.'); return; }
  if (p.portatile) { await apriPortatile(p); return; }
  progetto.inAttesa = p;
  mostraSoglia(`Ho letto il progetto «${p.nome.replace(FILE_PROGETTO, '')}». Ora apri la cartella delle sue foto.`);
  document.getElementById('cmd-apri').focus();
});

