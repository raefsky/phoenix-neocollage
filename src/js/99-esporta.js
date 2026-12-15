// L'esportazione (tappa 12): JPEG, PNG e PDF dalla stessa composizione, a piena misura.
// Il collage non si ricompone: si ridisegna lo stesso, più grande, con le foto lette dai file.
// I file vanno nella cartella delle foto; dove il browser non può scriverci, si scaricano.

const pannelloEsporta = document.getElementById('pannello-esporta');
const tastoEsporta = document.getElementById('cmd-esporta');
const tastoEsportaSi = document.getElementById('cmd-esporta-si');
const gruppoStampa = document.getElementById('esporta-stampa');
const sceltaMargine = document.getElementById('esporta-margine');
const sceltaAbbondanza = document.getElementById('esporta-abbondanza');
const sceltaSegni = document.getElementById('esporta-segni');
const esportazione = { lavora: false };

const formatiScelti = () => [...document.querySelectorAll('input[name="esporta-formato"]:checked')].map((x) => x.value);
const misuraInParole = (m) => `${m.w} × ${m.h} punti`;

function aggiornaPannelloEsporta() {
  const scelti = formatiScelti();
  gruppoStampa.disabled = !scelti.includes('pdf');
  sceltaAbbondanza.disabled = gruppoStampa.disabled || Number(sceltaMargine.value) > 0;
  tastoEsportaSi.disabled = !scelti.length;
}

function apriEsporta() {
  if (!fiamma.collage || esportazione.lavora) return;
  if (typeof confermaPortatile !== 'undefined') confermaPortatile.hidden = true;
  const m = misuraDiEsportazione(fiamma.opzioni);
  const dove = parlaMisura(fiamma.opzioni);
  const testo = `Esporto il collage ${fiamma.opzioni.formato === 'libera' ? `di ${dove}` : `in ${dove}`}, a piena misura: ${misuraInParole(m)}.`;
  document.getElementById('esporta-testo').textContent = testo;
  aggiornaPannelloEsporta();
  pannelloEsporta.hidden = false;
  tastoEsporta.setAttribute('aria-expanded', 'true');
  annuncia(testo);
  pannelloEsporta.querySelector('input').focus();
}
function chiudiEsporta() {
  pannelloEsporta.hidden = true;
  tastoEsporta.setAttribute('aria-expanded', 'false');
  tastoEsporta.focus();
}

// Il collage a una misura qualsiasi, con le foto dai file. Se intanto il collage cambia, si lascia stare.
async function dipingiIntero(W, H) {
  // il foglio sullo schermo si ridisegna anche solo se cambia la finestra: conta il collage, non il disegno
  const collage = fiamma.collage, firma = JSON.stringify([fiamma.stile, fiamma.opzioni, fiamma.accordo]);
  const vivo = () => fiamma.collage === collage && JSON.stringify([fiamma.stile, fiamma.opzioni, fiamma.accordo]) === firma;
  const aperte = [];
  const immagine = async (foto, larghezza) => {
    try {
      const file = await foto.voce.getFile();
      const w = Math.max(1, Math.round(Math.min(foto.w, larghezza)));
      const b = await createImageBitmap(file, { resizeWidth: w, resizeHeight: Math.max(1, Math.round((w * foto.h) / foto.w)), resizeQuality: 'high' });
      aperte.push(b);
      return b;
    } catch { return miniaturaDi(foto); }
  };
  try {
    const tela = new OffscreenCanvas(W, H), g = tela.getContext('2d');
    if (fiamma.stile === 'morbido') {
      const fatto = await dipingiMorbido(W, H, immagine, vivo);
      if (!fatto) return null;
      g.putImageData(new ImageData(fatto.data, W, H), 0, 0);
    } else {
      const pittore = await pittoreSparse(g, W, H, fiamma.pezzi);
      const finali = await fotoSparse(pittore, fiamma.pezzi, H, immagine, vivo);
      if (!finali || !vivo()) return null;
      pittore.disegna(finali);
    }
    return tela;
  } finally {
    for (const b of aperte) b.close();
    if (cartaFatta.chiave === `${W}x${H}`) cartaFatta = { chiave: '', tela: null }; // non si tiene in memoria la carta grande
  }
}

// Per l'abbondanza: l'immagine si allarga ripetendo l'ultima riga di punti di ogni lato
function conBordiEstesi(tela, b) {
  if (b <= 0) return tela;
  const W = tela.width, H = tela.height;
  const t = new OffscreenCanvas(W + 2 * b, H + 2 * b), g = t.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.drawImage(tela, b, b);
  g.drawImage(tela, 0, 0, 1, H, 0, b, b, H);
  g.drawImage(tela, W - 1, 0, 1, H, W + b, b, b, H);
  g.drawImage(tela, 0, 0, W, 1, b, 0, W, b);
  g.drawImage(tela, 0, H - 1, W, 1, b, H + b, W, b);
  g.drawImage(tela, 0, 0, 1, 1, 0, 0, b, b);
  g.drawImage(tela, W - 1, 0, 1, 1, W + b, 0, b, b);
  g.drawImage(tela, 0, H - 1, 1, 1, 0, H + b, b, b);
  g.drawImage(tela, W - 1, H - 1, 1, 1, W + b, H + b, b, b);
  return t;
}

const bytesDi = async (blob) => new Uint8Array(await blob.arrayBuffer());

async function nomiLiberi(cartella, estensioni, base = 'Phoenix collage') {
  for (let k = 1; k < 1000; k++) {
    const radice = k === 1 ? base : `${base} ${k}`;
    let libero = true;
    for (const e of estensioni) {
      try { await cartella.getFileHandle(`${radice}.${e}`); libero = false; break; } catch (err) { if (err.name !== 'NotFoundError') throw err; }
    }
    if (libero) return estensioni.map((e) => `${radice}.${e}`);
  }
  throw new Error('troppi file');
}

const elencoNomi = (nomi) => {
  const q = nomi.map((n) => `«${n}»`);
  return q.length === 1 ? q[0] : `${q.slice(0, -1).join(', ')} e ${q[q.length - 1]}`;
};

async function esporta() {
  const scelti = formatiScelti();
  if (!scelti.length || !fiamma.collage || esportazione.lavora) return;
  pannelloEsporta.hidden = true;
  tastoEsporta.setAttribute('aria-expanded', 'false');
  esportazione.lavora = true;
  tastoEsporta.disabled = true;
  delete foglio.dataset.esportato;
  const m = misuraDiEsportazione(fiamma.opzioni);
  const frase0 = `Preparo il collage a piena misura, ${misuraInParole(m)}…`;
  fiammaStato.textContent = frase0;
  annuncia(frase0);
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
  let frase;
  try {
    const tela = await dipingiIntero(m.w, m.h);
    if (!tela) throw new Error('cambiato');
    const dpi = m.stampa ? m.dpi : 0;
    const file = [];
    for (const e of scelti) {
      if (e === 'jpg') file.push({ e, byte: jpegConDpi(await bytesDi(await tela.convertToBlob({ type: 'image/jpeg', quality: QUALITA_JPEG })), dpi), tipo: 'image/jpeg' });
      if (e === 'png') file.push({ e, byte: pngConDpi(await bytesDi(await tela.convertToBlob({ type: 'image/png' })), dpi), tipo: 'image/png' });
      if (e === 'pdf') {
        const geometria = geometriaPdf({ cm: m.cm, margineMm: Number(sceltaMargine.value), abbondanzaMm: sceltaAbbondanza.checked ? 3 : 0, segni: sceltaSegni.checked });
        const b = Math.round((geometria.abbondanzaMm / 25.4) * (m.w / m.cm.w) * 2.54);
        const grande = conBordiEstesi(tela, b);
        const jpeg = await bytesDi(await grande.convertToBlob({ type: 'image/jpeg', quality: QUALITA_JPEG }));
        file.push({ e, byte: new Blob(creaPdf({ geometria, jpeg, pw: grande.width, ph: grande.height }), { type: 'application/pdf' }), tipo: 'application/pdf' });
      }
    }
    const cartella = cielo.cartella;
    let scritti = false, nomi = scelti.map((e) => `Phoenix collage.${e}`);
    if (cartella?.getFileHandle) {
      try {
        if (await permessoDiScrivere(cartella)) {
          nomi = await nomiLiberi(cartella, scelti);
          for (let i = 0; i < file.length; i++) await scriviIn(await cartella.getFileHandle(nomi[i], { create: true }), file[i].byte);
          scritti = true;
        }
      } catch { scritti = false; }
    }
    if (!scritti) file.forEach((f, i) => scarica(f.byte instanceof Blob ? f.byte : new Blob([f.byte], { type: f.tipo }), nomi[i]));
    frase = scritti
      ? `Ho salvato ${elencoNomi(nomi)} nella cartella delle foto.`
      : `Ho scaricato ${elencoNomi(nomi)}: ${nomi.length === 1 ? 'lo trovi' : 'li trovi'} tra i file scaricati.`;
    if (m.ridotta) frase += ` Per stare nella memoria del browser, il collage è di ${misuraInParole(m)}.`;
    foglio.dataset.esportato = JSON.stringify({ nomi, scritti, w: m.w, h: m.h });
  } catch (e) {
    frase = e.message === 'cambiato'
      ? 'Il collage è cambiato mentre lo preparavo: esportalo di nuovo.'
      : 'Non sono riuscito a esportare il collage. Prova con una misura più piccola.';
    foglio.dataset.esportato = 'errore';
  }
  esportazione.lavora = false;
  tastoEsporta.disabled = false;
  fiammaStato.textContent = frase;
  annuncia(frase);
  tastoEsporta.focus();
}

tastoEsporta.addEventListener('click', () => (pannelloEsporta.hidden ? apriEsporta() : chiudiEsporta()));
tastoEsportaSi.addEventListener('click', esporta);
document.getElementById('cmd-esporta-no').addEventListener('click', chiudiEsporta);
pannelloEsporta.addEventListener('change', aggiornaPannelloEsporta);
pannelloEsporta.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiEsporta(); } });
