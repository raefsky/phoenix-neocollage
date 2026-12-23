// La fiamma (tappa 6): le braci accese diventano un collage sul foglio.
// Tre stili: morbido (tappa 7), con le foto fuse lungo cuciture che seguono le loro forme;
// carta e istantanee (tappa 8), con le foto appoggiate sul foglio.
// La fenice è in 97-fenice.js (tappa 9), le opzioni in 96-opzioni.js (tappa 10).
// Passando sopra a una foto (o con la tastiera) si legge perché sta lì.
const sezioneFiamma = document.getElementById('fiamma');
const banco = document.getElementById('banco');
const foglio = document.getElementById('foglio');
const foglioTela = document.getElementById('foglio-tela');
const elencoTessere = document.getElementById('tessere');
const nuvola = document.getElementById('nuvola');
const fiammaStato = document.getElementById('fiamma-stato');
const fiamma = {
  collage: null, elementi: [], braci: [], immagini: new Map(), giro: 0, inAttesa: false, accordo: false, cuciture: [], stile: 'morbido', pezzi: [],
  // le opzioni (tappa 10): restano finché l'app è aperta
  opzioni: { formato: '3:2', verticale: false, libera: [30, 20], dpi: 300, quante: 0, atmosfera: 'naturali', sfumatura: 'larga', bordi: 'mossi', sfondo: 'foto', colore: '#e8dfcf', ordine: 'libero' },
  stampa: [],
  // la bottega (B1): le foto ferme con il fermaglio, e quelle tolte dal collage
  // ritoccato: il collage è stato cambiato a mano (B2), e cambiando formato si tengono i ritocchi
  // parti: le parti importanti ridisegnate a mano (B3), id → { x, y, w, h } in frazioni della foto
  bottega: { fermi: new Set(), tolte: new Set(), ritoccato: false, parti: new Map() },
};
const proporzioneFoglio = () => proporzioneDi(fiamma.opzioni);

const occhioFinito = () => !setaccio.inCorso && (cenere.occhioAssente || daGuardare().every((b) => sguardoDi(b.foto) !== undefined || b.sguardoFallito));

// Da una brace accesa, ciò che serve alla disposizione
function elementoDi(b, mediana, protagonista) {
  const f = b.foto, r = sguardoDi(f);
  const persone = r ? personeIn(r) : 0;
  const forte = !!r && (r.volti.length > 0 || r.chi.some((c) => VIVI_B[c.cosa] && c.quanto >= 0.5));
  let sguardo = null;
  if (r?.volti.length) {
    const v = [...r.volti].sort((a, c) => c.w * c.h - a.w * a.h)[0];
    if (Math.abs(v.sguardo) >= 0.15) sguardo = { verso: Math.sign(v.sguardo), x: v.x + v.w / 2 };
  }
  const dettaglio = r ? Math.min(1, Math.max(0, 0.5 + 0.35 * Math.log2(Math.max(r.nitidezza, 0.01) / (mediana || 1)))) : 0.5;
  const ricchezza = r ? Math.min(1, 0.55 * dettaglio + (persone ? 0.3 : 0) + Math.min(0.15, vivacita(r.colori) / 400)) : 0.5;
  return {
    id: f.id, w: f.w, h: f.h,
    ruolo: b === protagonista ? 'protagonista' : b.ruolo === 'comprimaria' ? 'comprimaria' : 'coro',
    // la parte importante: quella ridisegnata a mano nella bottega (B3), se c'è, altrimenti quella dell'occhio
    parte: fiamma.bottega.parti.get(f.id) || r?.parte || null, parteForte: forte, sguardo,
    giorno: chiaveGiorno(f.data), colore: f.colore, ricchezza, tempo: f.data?.getTime?.() ?? 0,
  };
}

function accendiFiamma() {
  // Il setaccio sta ancora scegliendo: le braci non sono ancora accese. La fiamma aspetta e poi parte da sola.
  if (setaccio.inCorso) {
    fiamma.inAttesa = true;
    misuraAvviso.textContent = 'Aspetto che il setaccio scelga le braci e che l\'occhio le guardi, poi accendo la fiamma.';
    annuncia(misuraAvviso.textContent);
    return;
  }
  if (braciAccese() < 2) {
    misuraAvviso.textContent = 'Per un collage servono almeno due braci accese.';
    annuncia(misuraAvviso.textContent);
    return;
  }
  if (!occhioFinito()) {
    fiamma.inAttesa = true;
    misuraAvviso.textContent = 'Aspetto che l\'occhio finisca di guardare le braci, poi accendo la fiamma.';
    annuncia(misuraAvviso.textContent);
    return;
  }
  fiamma.inAttesa = false;
  if (/^Aspetto che|^Per un collage/.test(misuraAvviso.textContent)) misuraAvviso.textContent = '';
  nascondiSguardo();
  sezioneCenere.hidden = true;
  sezioneFiamma.hidden = false;
  componiFiamma();
  document.getElementById('titolo-fiamma').focus({ preventScroll: true });
}

// nuova: un collage nuovo, con la fenice e l'annuncio. Altrimenti si ricompone lo stesso seme
// con le opzioni cambiate, in silenzio.
function componiFiamma({ nuova = true, tieni = false } = {}) {
  const accese = cenere.braci.filter((b) => b.accesa);
  const { fermi, tolte } = fiamma.bottega;
  for (const id of tolte) if (!accese.some((b) => b.foto.id === id)) tolte.delete(id);
  // le foto tolte nella bottega non entrano (ma ne restano sempre almeno due)
  let tutte = accese.filter((b) => !tolte.has(b.foto.id));
  if (tutte.length < 2) { tolte.clear(); tutte = accese; }
  const nitide = tutte.map((b) => sguardoDi(b.foto)?.nitidezza).filter((v) => v !== undefined).sort((a, b) => a - b);
  const mediana = nitide.length ? nitide[Math.floor(nitide.length / 2)] : 1;
  const protagonista = tutte.find((b) => b.ruolo === 'protagonista') || tutte.find((b) => b.foto.id === cenere.protagonista) || tutte[0];
  // quante foto: la protagonista sempre, poi le più forti
  const scelte = scegliFoto(tutte.map((b) => ({ id: b.foto.id, punti: b.valutazione?.punti, tempo: b.foto.data?.getTime?.(), protagonista: b === protagonista })), fiamma.opzioni.quante);
  const ruoli = new Map(scelte.map((x) => [x.id, x.ruolo]));
  const nelCollage = tutte.filter((b) => ruoli.has(b.foto.id));
  fiamma.braci = nelCollage;
  fiamma.mediana = mediana; fiamma.protagonistaBrace = protagonista;
  fiamma.elementi = nelCollage.map((b) => ({ ...elementoDi(b, mediana, protagonista), ruolo: ruoli.get(b.foto.id) }));
  for (const id of fermi) if (!ruoli.has(id)) fermi.delete(id);
  const vecchie = fiamma.collage?.tessere || [];
  const componi = (seme) => (fermi.size ? componiConFermi(fiamma.elementi, { ...regole, seme }, vecchie, fermi) : componiCollage(fiamma.elementi, { ...regole, seme }));
  const regole = { proporzione: proporzioneFoglio(), ordine: fiamma.opzioni.ordine };
  // «Un'altra fiamma» deve dare davvero un altro collage: se un seme ridà lo stesso, se ne prova un altro
  const impronta = (c) => c && JSON.stringify(c.tessere.map((t) => [t.id, t.x.toFixed(3), t.y.toFixed(3)]));
  const prima = impronta(fiamma.collage);
  // Un progetto riaperto (tappa 11): lo stesso collage, se le foto sono ancora quelle
  const ripresa = fiamma.ripresa;
  fiamma.ripresa = null;
  if (ripresa) {
    const ids = new Set(fiamma.elementi.map((e) => e.id));
    const stessi = ripresa.collage && ripresa.collage.tessere.length === ids.size && ripresa.collage.tessere.every((t) => ids.has(t.id));
    ripresa.ricomposto = !stessi;
    fiamma.collage = stessi ? ripresa.collage : componiCollage(fiamma.elementi, { ...regole, seme: ripresa.collage?.seme ?? 1 });
  } else if (!nuova && fiamma.collage) {
    // cambiando formato, un collage ritoccato a mano tiene i suoi tagli: cambiano solo le misure
    const ids = new Set(fiamma.elementi.map((e) => e.id));
    const albero = tieni && fiamma.bottega.ritoccato && vecchie.length === ids.size && vecchie.every((t) => ids.has(t.id)) ? alberoDaTessere(vecchie) : null;
    fiamma.collage = albero ? { ...fiamma.collage, tessere: tessereDaAlbero(albero, fiamma.elementi, regole.proporzione) } : componi(fiamma.collage.seme);
    if (!albero) fiamma.bottega.ritoccato = false;
  } else {
    fiamma.bottega.ritoccato = false;
    for (let prova = 0; prova < 6; prova++) {
      const seme = (Math.random() * 4294967296) >>> 0;
      fiamma.collage = componi(seme);
      if (impronta(fiamma.collage) !== prima) break;
    }
  }
  preparaTessere();
  disegnaFoglio();
  const nome = nomeSenzaEstensione(protagonista.foto);
  aggiornaQuante(tutte.length);
  aggiornaRimetti();
  if (ripresa) { progettoRiaperto(ripresa, nelCollage.length, nome); return; }
  const pronto = `Il collage è pronto: ${nelCollage.length} foto, la protagonista è «${nome}». Ogni fiamma è diversa: «Un'altra fiamma» ne prova un'altra.`;
  if (!nuova) { fraseAllaFine(pronto); return; }
  // Chi chiede al computer meno movimento non vede la fenice: la prima volta lo si dice, con il rimedio
  let nota = '';
  if (effettiAccesi && menoMovimento.matches && !fiamma.notaMovimento) {
    fiamma.notaMovimento = true;
    nota = ' La fenice non vola perché il computer chiede meno movimento. Si cambia nelle impostazioni di accessibilità del computer, alla voce sulle animazioni.';
  }
  fraseAllaFine(`${pronto}${nota}`,
    `Il collage è pronto: ${nelCollage.length} foto. La protagonista è «${nome}».${nota}`);
  avviaFenice();
}

// ---- Le tessere: una per foto, sopra al disegno, per il mouse, la tastiera e i lettori di schermo
function preparaTessere() {
  nascondiNuvola();
  chiudiRitocco(false);
  elencoTessere.replaceChildren();
  const ordine = [...fiamma.collage.tessere].sort((a, b) => (a.y - b.y > 0.02 ? 1 : b.y - a.y > 0.02 ? -1 : a.x - b.x));
  ordine.forEach((t, k) => {
    const b = fiamma.braci.find((x) => x.foto.id === t.id);
    const li = document.createElement('li');
    li.className = 'tessera';
    li.dataset.foto = t.id;
    li.tabIndex = k === 0 ? 0 : -1;
    li.setAttribute('aria-label', nomeSenzaEstensione(b.foto));
    const detto = document.createElement('span');
    detto.id = `posto-${t.id}`; detto.hidden = true;
    detto.textContent = perchePosto(t) + (fiamma.bottega.fermi.has(t.id) ? ' È ferma con il fermaglio: «Un\'altra fiamma» la lascia qui.' : '');
    li.classList.toggle('ferma', fiamma.bottega.fermi.has(t.id));
    li.setAttribute('aria-describedby', detto.id);
    li.append(detto);
    elencoTessere.append(li);
  });
  posizionaTessere();
}

// Dove stanno le tessere sopra al disegno: le caselle, o i riquadri delle foto appoggiate
function posizionaTessere(pezzi = null) {
  for (const li of elencoTessere.children) {
    const id = Number(li.dataset.foto);
    let r;
    if (pezzi) {
      const k = pezzi.findIndex((p) => p.id === id), q = riquadro(angoliPezzo(pezzi[k]));
      const A = proporzioneFoglio();
      r = { x: q.x0 / A, y: q.y0, w: (q.x1 - q.x0) / A, h: q.y1 - q.y0 };
      li.style.zIndex = k + 1;
    } else {
      r = fiamma.collage.tessere.find((t) => t.id === id);
      li.style.zIndex = '';
    }
    li.style.left = `${r.x * 100}%`; li.style.top = `${r.y * 100}%`;
    li.style.width = `${r.w * 100}%`; li.style.height = `${r.h * 100}%`;
  }
  preparaManiglie(!pezzi);
}

// Il perché di un posto, in parole semplici
function perchePosto(t) {
  const e = fiamma.elementi.find((x) => x.id === t.id), m = t.motivi;
  const nomeDi = (id) => nomeSenzaEstensione(fiamma.braci.find((b) => b.foto.id === id).foto);
  const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
  const col = cx < 0.36 ? 'a sinistra' : cx > 0.64 ? 'a destra' : 'al centro';
  const riga = cy < 0.36 ? 'in alto' : cy > 0.64 ? 'in basso' : '';
  const dove = riga ? `${riga} ${col}` : col;
  const frasi = [];
  if (e.ruolo === 'protagonista') frasi.push(m.puntoForte ? `La protagonista, sul punto forte ${dove}.` : `La protagonista, ${dove}.`);
  else if (e.ruolo === 'comprimaria') frasi.push(`Una comprimaria, ${dove}.`);
  else frasi.push(`Fa parte del coro, ${dove}.`);
  const motivi = [];
  if (e.sguardo && m.sguardoDentro) motivi.push(`Guarda verso ${e.sguardo.verso > 0 ? 'destra' : 'sinistra'}, dentro il collage.`);
  if (e.ricchezza < 0.35 && m.vicine.filter((v) => v.ricchezza > 0.5).length >= 2) motivi.push('È una foto calma: dà respiro a quelle vicine.');
  const simile = [...m.vicine].sort((a, b) => a.colori - b.colori)[0];
  if (simile && simile.colori < 0.1) motivi.push(`I suoi colori somigliano a quelli di «${nomeDi(simile.id)}», che le sta accanto.`);
  const giorni = new Set(fiamma.elementi.map((x) => x.giorno)).size;
  if (giorni > 1 && m.vicine.some((v) => v.stessoGiorno)) motivi.push('Sta vicino alle foto dello stesso giorno.');
  frasi.push(...motivi.slice(0, 2));
  if (m.tenuto < 0.85) {
    if (e.parte && m.parteIntera) frasi.push(e.parteForte ? 'Ho tagliato i bordi, non le persone.' : 'Ho tagliato i bordi, non la parte importante.');
    else frasi.push('Ho tagliato un poco i bordi.');
  }
  return frasi.join(' ');
}

// ---- Il disegno del foglio
function misuraFoglio() {
  const W = banco.clientWidth - 32, H = banco.clientHeight - 32;
  const A = proporzioneFoglio();
  const w = Math.max(80, Math.min(W, H * A));
  return { w: Math.round(w), h: Math.round(w / A) };
}

// Una foto alla misura che serve: prima la miniatura, poi dal file, ridotta quanto basta
async function immagineDi(foto, larghezza) {
  const ce = fiamma.immagini.get(foto.id);
  if (ce && ce.w >= Math.min(larghezza, foto.w) * 0.9) return ce.bitmap;
  try {
    const file = await foto.voce.getFile();
    const w = Math.max(1, Math.round(Math.min(foto.w, larghezza)));
    const bitmap = await createImageBitmap(file, { resizeWidth: w, resizeHeight: Math.max(1, Math.round(w * foto.h / foto.w)), resizeQuality: 'high' });
    ce?.bitmap.close?.();
    fiamma.immagini.set(foto.id, { bitmap, w });
    return bitmap;
  } catch { return ce?.bitmap || null; }
}
async function miniaturaDi(foto) {
  const ce = fiamma.immagini.get(foto.id);
  if (ce) return ce.bitmap;
  try {
    const bitmap = await createImageBitmap(await (await fetch(foto.miniatura)).blob());
    if (!fiamma.immagini.has(foto.id)) fiamma.immagini.set(foto.id, { bitmap, w: bitmap.width });
    return bitmap;
  } catch { return null; }
}

const fotoDellaBrace = (id) => fiamma.braci.find((b) => b.foto.id === id).foto;
const celleDi = (tessere, Wp, Hp) => tessere.map((t) => ({ x0: Math.round(t.x * Wp), y0: Math.round(t.y * Hp), x1: Math.round((t.x + t.w) * Wp), y1: Math.round((t.y + t.h) * Hp) }));

// ---- Mentre l'app legge le foto vere e le fonde, la frase lo dice: «pronto» arriva solo alla fine.
// Se intanto qualcun altro scrive nella frase (un salvataggio, un'esportazione), la sua frase resta.
const lavoro = { timer: 0, prima: null, scritto: '', frase: null, annuncio: '' };
function inizioLavoro() {
  clearTimeout(lavoro.timer);
  if (lavoro.prima === null) lavoro.prima = fiammaStato.textContent;
  foglio.dataset.lavora = 'si';
  lavoro.timer = setTimeout(() => {
    if (fiammaStato.textContent !== lavoro.prima && fiammaStato.textContent !== lavoro.scritto) return;
    lavoro.scritto = fiamma.stile === 'morbido'
      ? 'Sto fondendo le foto nel collage, leggendole a piena misura: con foto grandi ci vuole un po\'…'
      : 'Sto appoggiando le foto sul foglio, leggendole a piena misura: con foto grandi ci vuole un po\'…';
    fiammaStato.textContent = lavoro.scritto;
  }, 400);
}
// La frase da dire quando il disegno in corso è finito
function fraseAllaFine(frase, annuncio = '') { lavoro.frase = frase; lavoro.annuncio = annuncio; }
function fineLavoro() {
  clearTimeout(lavoro.timer);
  const intatta = fiammaStato.textContent === lavoro.prima || fiammaStato.textContent === lavoro.scritto;
  if (intatta) fiammaStato.textContent = lavoro.frase ?? lavoro.prima ?? '';
  if (lavoro.annuncio) annuncia(lavoro.annuncio);
  Object.assign(lavoro, { prima: null, scritto: '', frase: null, annuncio: '' });
  delete foglio.dataset.lavora;
}

async function disegnaFoglio() {
  inizioLavoro();
  const giro = ++fiamma.giro;
  const vivo = () => giro === fiamma.giro;
  const { w: W, h: H } = misuraFoglio();
  const dpr = window.devicePixelRatio || 1;
  const Wp = Math.round(W * dpr), Hp = Math.round(H * dpr);
  foglio.style.width = `${W}px`; foglio.style.height = `${H}px`;
  foglioTela.width = Wp; foglioTela.height = Hp;
  const g = foglioTela.getContext('2d');
  foglio.dataset.stile = fiamma.stile;
  if (fiamma.stile !== 'morbido') { await disegnaSparse(vivo, g, Wp, Hp); return; }
  posizionaTessere();
  delete foglio.dataset.pezzi;
  const tessere = fiamma.collage.tessere;
  const celle = celleDi(tessere, Wp, Hp);
  // Subito le miniature, con i tagli dritti
  const miniature = await Promise.all(tessere.map((t) => miniaturaDi(fotoDellaBrace(t.id))));
  if (!vivo()) return;
  tessere.forEach((t, i) => {
    const img = miniature[i], c = celle[i], q = t.taglio;
    if (img) g.drawImage(img, q.x * img.width, q.y * img.height, q.w * img.width, q.h * img.height, c.x0, c.y0, c.x1 - c.x0, c.y1 - c.y0);
  });
  tingiTela(g, Wp, Hp);
  // Poi lo stile morbido, con le foto lette dal file
  const inizio = performance.now();
  const fatto = await dipingiMorbido(Wp, Hp, immagineDi, vivo);
  if (!fatto) return;
  g.putImageData(new ImageData(fatto.data, Wp, Hp), 0, 0);
  const cuciture = fatto.cuciture;
  fiamma.cuciture = cuciture;
  fiamma.stampa = tessere.map((t) => ({ id: t.id, px: fotoDellaBrace(t.id).w * t.taglio.w, frazione: t.w }));
  const punti = cuciture.reduce((a, k) => a + k.d.length, 0), storti = cuciture.reduce((a, k) => a + k.d.filter((v) => v !== 0).length, 0);
  foglio.dataset.cuciture = JSON.stringify({ n: cuciture.length, storte: punti ? +(storti / punti).toFixed(3) : 0 });
  foglio.dataset.ms = Math.round(performance.now() - inizio);
  foglio.dataset.pronto = giro;
  dopoIlDisegno();
  fineLavoro();
}

// Lo stile morbido a una misura qualsiasi: lo schermo e l'esportazione usano lo stesso disegno.
// immagine(foto, larghezza) dà la foto alla misura che serve; vivo() dice se il lavoro serve ancora.
async function dipingiMorbido(Wp, Hp, immagine, vivo) {
  const tessere = fiamma.collage.tessere;
  const celle = celleDi(tessere, Wp, Hp);
  const sfumatura = BANDE_SFUMATURA[fiamma.opzioni.sfumatura] ? fiamma.opzioni.sfumatura : null;
  const margine = Math.round(MARGINE_CUCITURA * Math.min(Wp, Hp));
  const pezzi = [];
  for (let i = 0; i < tessere.length; i++) {
    const t = tessere[i], c = celle[i], foto = fotoDellaBrace(t.id);
    const e = fiamma.elementi.find((x) => x.id === t.id);
    const semeFoto = (fiamma.collage.seme ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0;
    const larga = sfumatura ? misureSfumatura(c, Wp, Hp, sfumatura, e.ruolo, fiamma.opzioni.bordi, generatore(semeFoto)()) : null;
    const mt = larga ? larga.margine : margine;
    const mg = [c.x0 > 0 ? mt : 0, c.x1 < Wp ? mt : 0, c.y0 > 0 ? mt : 0, c.y1 < Hp ? mt : 0];
    const cw = c.x1 - c.x0, ch = c.y1 - c.y0;
    const f = finestraEstesa(t.taglio, e.parte, cw, ch, mg, larga ? ZOOM_MASSIMO_LARGA : ZOOM_MASSIMO);
    const img = await immagine(foto, cw / f.nucleo.w);
    if (!vivo() || !img) return null;
    const E = { x0: c.x0 - mg[0], y0: c.y0 - mg[2], x1: c.x1 + mg[1], y1: c.y1 + mg[3] };
    const ew = E.x1 - E.x0, eh = E.y1 - E.y0, es = f.estesa;
    const tela = new OffscreenCanvas(ew, eh);
    const gg = tela.getContext('2d', { willReadFrequently: true });
    const x0 = Math.max(0, es.x), x1 = Math.min(1, es.x + es.w), y0 = Math.max(0, es.y), y1 = Math.min(1, es.y + es.h);
    gg.drawImage(img, x0 * img.width, y0 * img.height, (x1 - x0) * img.width, (y1 - y0) * img.height,
      ((x0 - es.x) / es.w) * ew, ((y0 - es.y) / es.h) * eh, ((x1 - x0) / es.w) * ew, ((y1 - y0) / es.h) * eh);
    // dove c'è davvero la foto, nel foglio: lì finiscono i suoi dettagli, piano
    const vera = { x0: E.x0 + ((x0 - es.x) / es.w) * ew, x1: E.x0 + ((x1 - es.x) / es.w) * ew, y0: E.y0 + ((y0 - es.y) / es.h) * eh, y1: E.y0 + ((y1 - es.y) / es.h) * eh };
    const n = f.nucleo, p = e.parte;
    pezzi.push({
      ...(larga ? {
        vera, banda: larga.banda, spinta: larga.spinta, mosso: larga.mosso, varia: larga.varia,
        rumoreDi: [semeFoto, larga.banda * larga.passo], respiroDi: larga.varia ? [semeFoto ^ 0x51ed, larga.banda * 3] : null,
        rumore: rumoreMorbido(semeFoto, larga.banda * larga.passo),
        respiro: larga.varia ? rumoreMorbido(semeFoto ^ 0x51ed, larga.banda * 3) : null,
      } : {}),
      cella: c, E, img: gg.getImageData(0, 0, ew, eh),
      parte: p ? {
        x0: Math.floor(c.x0 + ((p.x - n.x) / n.w) * cw), x1: Math.ceil(c.x0 + ((p.x + p.w - n.x) / n.w) * cw),
        y0: Math.floor(c.y0 + ((p.y - n.y) / n.h) * ch), y1: Math.ceil(c.y0 + ((p.y + p.h - n.y) / n.h) * ch),
      } : null,
    });
  }
  if (fiamma.accordo) accordaColori(pezzi);
  const fatto = sfumatura ? await sfumaInDisparte({ W: Wp, H: Hp, tessere: pezzi }, vivo) : cuciMorbido({ W: Wp, H: Hp, tessere: pezzi, margine });
  if (fatto?.rifai) return dipingiMorbido(Wp, Hp, immagine, vivo); // l'aiutante si è rotto: si rifà qui, a pezzi
  if (!fatto || !vivo()) return null;
  const { data, cuciture } = fatto;
  return { data: tingi(data, fiamma.opzioni.atmosfera), cuciture };
}

// ---- Carta e istantanee: lo sfondo preso dalle foto, poi le foto appoggiate, con l'ombra
async function disegnaSparse(vivo, g, Wp, Hp) {
  const inizio = performance.now();
  const A = proporzioneFoglio();
  const pezzi = disponiSparse(fiamma.collage.tessere, fiamma.elementi, { stile: fiamma.stile, proporzione: A, seme: fiamma.collage.seme });
  fiamma.pezzi = pezzi;
  posizionaTessere(pezzi);
  const pittore = await pittoreSparse(g, Wp, Hp, pezzi);
  if (!vivo()) return;
  pittore.disegna(new Map(pezzi.map((p) => [p.id, pittore.tela(pittore.miniature.get(p.id), p)])));
  // Poi le foto lette dal file, alla misura che serve
  const finali = await fotoSparse(pittore, pezzi, Hp, immagineDi, vivo);
  if (!finali) return;
  pittore.disegna(finali);
  fiamma.stampa = pezzi.map((p) => ({ id: p.id, px: fotoDellaBrace(p.id).w * p.finestra.w, frazione: p.w / A }));
  foglio.dataset.pezzi = JSON.stringify(pezzi.map((p) => ({ id: p.id, ruolo: p.ruolo, gradi: +(p.angolo * 180 / Math.PI).toFixed(2), ...riquadro(angoliPezzo(p)) })));
  delete foglio.dataset.cuciture;
  foglio.dataset.ms = Math.round(performance.now() - inizio);
  foglio.dataset.pronto = fiamma.giro;
  dopoIlDisegno();
  fineLavoro();
}

// Il pittore di carta e istantanee, per una tela di misura qualsiasi
async function pittoreSparse(g, Wp, Hp, pezzi) {
  const tessere = fiamma.collage.tessere;
  const A = Wp / Hp;
  const miniature = new Map();
  for (const t of tessere) miniature.set(t.id, await miniaturaDi(fotoDellaBrace(t.id)));
  const u = Hp;
  // Lo sfondo: le foto stesse, piccolissime e poi ingrandite, quindi molto sfocate, e un po' scurite
  const pw = A >= 1 ? 36 : Math.max(8, Math.round(36 * A)), ph = A >= 1 ? Math.max(8, Math.round(36 / A)) : 36;
  const piccolo = new OffscreenCanvas(pw, ph), pg = piccolo.getContext('2d');
  for (const t of tessere) {
    const img = miniature.get(t.id), q = t.taglio;
    if (img) pg.drawImage(img, q.x * img.width, q.y * img.height, q.w * img.width, q.h * img.height, t.x * pw, t.y * ph, t.w * pw, t.h * ph);
  }
  tingiTela(pg, pw, ph);
  const medio = new OffscreenCanvas(Math.max(1, Math.round(Wp / 16)), Math.max(1, Math.round(Hp / 16)));
  medio.getContext('2d').drawImage(piccolo, 0, 0, medio.width, medio.height);
  const fondo = fiamma.opzioni.sfondo === 'carta' ? cartaDiFondo(Wp, Hp, fiamma.collage.seme) : null;
  const tela = (img, p, tinta = true) => {
    const w = Math.max(1, Math.round(p.w * u)), h = Math.max(1, Math.round(p.h * u)), f = p.finestra;
    const c = new OffscreenCanvas(w, h);
    const cg = c.getContext('2d');
    cg.imageSmoothingEnabled = true; cg.imageSmoothingQuality = 'high';
    if (img) cg.drawImage(img, f.x * img.width, f.y * img.height, f.w * img.width, f.h * img.height, 0, 0, w, h);
    if (tinta) tingiTela(cg, w, h);
    return c;
  };
  const disegna = (foto) => {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    // lo sfondo: le foto sfocate e scurite, un colore, o una carta
    if (fiamma.opzioni.sfondo === 'colore') { g.fillStyle = fiamma.opzioni.colore; g.fillRect(0, 0, Wp, Hp); }
    else if (fondo) g.drawImage(fondo, 0, 0);
    else {
      g.drawImage(medio, 0, 0, Wp, Hp);
      g.fillStyle = 'rgba(22, 15, 12, 0.5)'; g.fillRect(0, 0, Wp, Hp);
    }
    for (const p of pezzi) {
      const w = p.w * u, h = p.h * u, c = p.cornice;
      g.save();
      g.translate(p.cx * u, p.cy * u); g.rotate(p.angolo);
      g.shadowColor = fiamma.stile === 'carta' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.5)';
      g.shadowBlur = 0.016 * u; g.shadowOffsetX = 0.002 * u; g.shadowOffsetY = 0.006 * u;
      if (fiamma.stile === 'istantanee') {
        g.fillStyle = '#fbf8f1';
        g.fillRect(-w / 2 - c.l * u, -h / 2 - c.t * u, w + (c.l + c.r) * u, h + (c.t + c.b) * u);
        g.shadowColor = 'transparent';
      }
      g.drawImage(foto.get(p.id), -w / 2, -h / 2, w, h);
      if (fiamma.stile === 'istantanee') { g.strokeStyle = 'rgba(0, 0, 0, 0.08)'; g.lineWidth = Math.max(1, u / 1500); g.strokeRect(-w / 2, -h / 2, w, h); }
      g.restore();
    }
  };
  return { miniature, tela, disegna };
}

// Le foto di carta e istantanee alla misura che serve, con i colori accordati se si vuole
async function fotoSparse({ tela }, pezzi, u, immagine, vivo) {
  const finali = new Map();
  for (const p of pezzi) {
    const img = await immagine(fotoDellaBrace(p.id), (p.w * u) / p.finestra.w);
    if (!vivo()) return null;
    finali.set(p.id, tela(img, p, !fiamma.accordo));
  }
  if (fiamma.accordo) {
    const dati = pezzi.map((p) => {
      const c = finali.get(p.id), img = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      return { img, E: { x0: 0, y0: 0 }, cella: { x0: 0, y0: 0, x1: c.width, y1: c.height }, tela: c };
    });
    accordaColori(dati);
    for (const d of dati) { tingi(d.img.data, fiamma.opzioni.atmosfera); d.tela.getContext('2d').putImageData(d.img, 0, 0); }
  }
  return finali;
}

// L'atmosfera su una tela già disegnata
function tingiTela(g, w, h) {
  if (fiamma.opzioni.atmosfera === 'naturali' || !w || !h) return;
  const d = g.getImageData(0, 0, w, h);
  tingi(d.data, fiamma.opzioni.atmosfera);
  g.putImageData(d, 0, 0);
}

// ---- La nuvoletta col perché
function mostraNuvola(li) {
  const nome = document.createElement('strong');
  nome.textContent = li.getAttribute('aria-label');
  nuvola.replaceChildren(nome, document.createElement('br'), li.querySelector('span').textContent);
  nuvola.dataset.foto = li.dataset.foto;
  nuvola.hidden = false;
  const r = li.getBoundingClientRect(), s = sezioneFiamma.getBoundingClientRect();
  const largo = nuvola.offsetWidth, alto = nuvola.offsetHeight;
  let x = r.left + r.width / 2 - largo / 2, y = r.top + r.height / 2 + 12;
  if (y + alto > s.height - 8) y = r.top + r.height / 2 - alto - 12;
  x = Math.max(8, Math.min(s.width - largo - 8, x));
  nuvola.style.left = `${x}px`; nuvola.style.top = `${Math.max(8, y)}px`;
}
function nascondiNuvola() { nuvola.hidden = true; delete nuvola.dataset.foto; }
const tesseraDi = (el) => el?.closest?.('.tessera');
elencoTessere.addEventListener('pointerover', (e) => { const li = tesseraDi(e.target); if (li) mostraNuvola(li); });
elencoTessere.addEventListener('pointerout', (e) => { if (!tesseraDi(e.relatedTarget) && document.activeElement !== tesseraDi(e.target)) nascondiNuvola(); });
elencoTessere.addEventListener('focusin', (e) => { const li = tesseraDi(e.target); if (li) mostraNuvola(li); });
elencoTessere.addEventListener('focusout', nascondiNuvola);
elencoTessere.addEventListener('keydown', (e) => {
  const tutte = [...elencoTessere.children];
  const i = tutte.indexOf(tesseraDi(e.target));
  if (i < 0) return;
  let j = i;
  if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = Math.min(tutte.length - 1, i + 1);
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = Math.max(0, i - 1);
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = tutte.length - 1;
  else return;
  e.preventDefault();
  tutte.forEach((li, k) => { li.tabIndex = k === j ? 0 : -1; });
  tutte[j].focus();
});

function tornaAllaCenere() {
  fermaFenice();
  fiamma.giro++;
  nascondiNuvola();
  sezioneFiamma.hidden = true;
  sezioneCenere.hidden = false;
  document.getElementById('cmd-fiamma').focus();
}

document.getElementById('cmd-fiamma').addEventListener('click', accendiFiamma);
document.getElementById('cmd-altra-fiamma').addEventListener('click', () => { componiFiamma(); });
document.getElementById('cmd-torna-cenere').addEventListener('click', tornaAllaCenere);
for (const scelta of document.querySelectorAll('input[name="stile"]')) {
  scelta.addEventListener('change', () => {
    if (!scelta.checked) return;
    fiamma.stile = scelta.value;
    annuncia(`Stile ${NOMI_STILI[fiamma.stile].toLowerCase()}.`);
    nascondiNuvola();
    disegnaFoglio();
  });
}
const tastoAccordo = document.getElementById('cmd-accordo');
tastoAccordo.addEventListener('click', () => {
  fiamma.accordo = !fiamma.accordo;
  tastoAccordo.setAttribute('aria-pressed', String(fiamma.accordo));
  annuncia(fiamma.accordo ? 'I colori delle foto ora si accordano un poco fra loro.' : 'Ogni foto ora tiene i suoi colori.');
  disegnaFoglio();
});
let attesaFoglio = 0;
new ResizeObserver(() => {
  if (sezioneFiamma.hidden || !fiamma.collage) return;
  clearTimeout(attesaFoglio);
  attesaFoglio = setTimeout(() => { nascondiNuvola(); disegnaFoglio(); }, 120);
}).observe(banco);
