// Le opzioni (tappa 10): formato, quante foto, atmosfera, sfumatura (versione 1.1), bordi (versione 1.2), sfondo, ordine.
// Un pannello accanto al foglio. Ogni cambiamento ridisegna subito il collage, senza la fenice.
// L'app ricorda le scelte finché resta aperta; il progetto «Phoenix» le salverà (tappa 11).
const pannelloOpzioni = document.getElementById('opzioni');
const tastoOpzioni = document.getElementById('cmd-opzioni');
const sceltaFormato = document.getElementById('op-formato');
const sceltaQuante = document.getElementById('op-quante');
const sceltaAtmosfera = document.getElementById('op-atmosfera');
const campoLarghezza = document.getElementById('op-larghezza');
const campoAltezza = document.getElementById('op-altezza');
const campoDpi = document.getElementById('op-dpi');
const campoColore = document.getElementById('op-colore');
const gruppoSfondo = document.getElementById('op-sfondo');
const avvisoStampa = document.getElementById('op-avviso');
const tastoMisuraAdatta = document.getElementById('cmd-misura-adatta');

function apriOpzioni(aperto) {
  pannelloOpzioni.hidden = !aperto;
  tastoOpzioni.setAttribute('aria-expanded', String(aperto));
}
tastoOpzioni.addEventListener('click', () => apriOpzioni(pannelloOpzioni.hidden));
document.getElementById('cmd-chiudi-opzioni').addEventListener('click', () => { apriOpzioni(false); tastoOpzioni.focus(); });
pannelloOpzioni.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  e.preventDefault();
  apriOpzioni(false);
  tastoOpzioni.focus();
});

// Mostra nel pannello ciò che vale per il formato scelto
function mostraFormato() {
  const o = fiamma.opzioni, f = FORMATI[o.formato];
  sceltaFormato.value = o.formato;
  document.getElementById('op-verso').disabled = o.formato === '1:1' || o.formato === 'libera';
  for (const r of document.querySelectorAll('input[name="op-verso"]')) r.checked = (r.value === 'verticale') === o.verticale;
  document.getElementById('op-libera').hidden = o.formato !== 'libera';
  document.getElementById('op-stampa').hidden = !f.cm;
  campoLarghezza.value = o.libera[0]; campoAltezza.value = o.libera[1];
}
function mostraSfondo() {
  const morbido = fiamma.stile === 'morbido';
  gruppoSfondo.disabled = morbido;
  document.getElementById('op-sfondo-nota').hidden = !morbido;
  document.getElementById('op-sfumatura').disabled = !morbido;
  document.getElementById('op-sfumatura-nota').hidden = morbido;
  const bordi = morbido && fiamma.opzioni.sfumatura !== 'stretta';
  document.getElementById('op-bordi').disabled = !bordi;
  document.getElementById('op-bordi-nota').hidden = bordi;
}

// Cambiare il formato, il numero di foto o l'ordine ricompone il collage con lo stesso seme
// (la frase si ricorda fino alla fine del disegno: se arriva l'avviso per la stampa, si dicono insieme, e l'una non copre l'altra)
let fraseOpzione = '';
function ricomponi(frase, tieni = false) {
  if (!fiamma.collage) return;
  nascondiNuvola();
  fraseOpzione = frase || '';
  componiFiamma({ nuova: false, tieni });
  if (frase) annuncia(frase);
}
function cambiaFormato(nuove) {
  Object.assign(fiamma.opzioni, nuove);
  mostraFormato();
  ricomponi(`Formato ${parlaMisura(fiamma.opzioni)}.`, true);
}
sceltaFormato.addEventListener('change', () => cambiaFormato({ formato: sceltaFormato.value }));
for (const r of document.querySelectorAll('input[name="op-verso"]')) {
  r.addEventListener('change', () => { if (r.checked) cambiaFormato({ verticale: r.value === 'verticale' }); });
}
for (const campo of [campoLarghezza, campoAltezza]) {
  campo.addEventListener('change', () => {
    const l = latiDelFoglio({ formato: 'libera', libera: [campoLarghezza.value, campoAltezza.value] });
    cambiaFormato({ libera: [l.w, l.h] });
  });
}
campoDpi.addEventListener('change', () => {
  fiamma.opzioni.dpi = Math.min(1200, Math.max(72, Math.round(Number(campoDpi.value) || 300)));
  campoDpi.value = fiamma.opzioni.dpi;
  dopoIlDisegno();
});

// Quante foto: «tutte», o un numero da 2 a quelle accese meno una
function aggiornaQuante(n) {
  const vale = fiamma.opzioni.quante && fiamma.opzioni.quante < n ? fiamma.opzioni.quante : 0;
  fiamma.opzioni.quante = vale;
  const voci = [new Option(`Tutte (${n})`, '0')];
  for (let k = n - 1; k >= 2; k--) voci.push(new Option(`${k} foto`, String(k)));
  sceltaQuante.replaceChildren(...voci);
  sceltaQuante.value = String(vale);
}
sceltaQuante.addEventListener('change', () => {
  fiamma.opzioni.quante = Number(sceltaQuante.value);
  ricomponi(fiamma.opzioni.quante ? `${fiamma.opzioni.quante} foto: le più forti, con la protagonista.` : 'Tutte le foto accese.');
});

for (const r of document.querySelectorAll('input[name="op-ordine"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    fiamma.opzioni.ordine = r.value;
    ricomponi(r.value === 'tempo' ? 'Le foto seguono il tempo, da sinistra a destra.' : 'Le foto stanno dove il racconto le vuole.');
  });
}

// L'atmosfera e lo sfondo cambiano solo il disegno
sceltaAtmosfera.addEventListener('change', () => {
  fiamma.opzioni.atmosfera = sceltaAtmosfera.value;
  annuncia(`${ATMOSFERE[fiamma.opzioni.atmosfera]}.`);
  if (fiamma.collage) disegnaFoglio();
});
const nomiSfumatura = { larga: 'Sfumatura larga: le foto si sciolgono l\'una nell\'altra.', media: 'Sfumatura media.', stretta: 'Sfumatura stretta: le foto si toccano lungo una linea.' };
for (const r of document.querySelectorAll('input[name="op-sfumatura"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    fiamma.opzioni.sfumatura = r.value;
    mostraSfondo();
    annuncia(nomiSfumatura[r.value]);
    if (fiamma.collage) disegnaFoglio();
  });
}
const nomiBordi = { calmi: 'Bordi calmi.', mossi: 'Bordi mossi.', capricciosi: 'Bordi capricciosi: curve grandi, ogni foto a modo suo.' };
for (const r of document.querySelectorAll('input[name="op-bordi"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    fiamma.opzioni.bordi = r.value;
    annuncia(nomiBordi[r.value]);
    if (fiamma.collage) disegnaFoglio();
  });
}
const nomiSfondo = { foto: 'Lo sfondo è preso dalle foto.', colore: 'Lo sfondo è un colore.', carta: 'Lo sfondo è una carta.' };
for (const r of document.querySelectorAll('input[name="op-sfondo"]')) {
  r.addEventListener('change', () => {
    if (!r.checked) return;
    fiamma.opzioni.sfondo = r.value;
    annuncia(nomiSfondo[r.value]);
    if (fiamma.collage) disegnaFoglio();
  });
}
campoColore.addEventListener('input', () => {
  fiamma.opzioni.colore = campoColore.value;
  if (fiamma.opzioni.sfondo !== 'colore') {
    fiamma.opzioni.sfondo = 'colore';
    document.querySelector('input[name="op-sfondo"][value="colore"]').checked = true;
  }
  clearTimeout(attesaColore);
  attesaColore = setTimeout(() => { if (fiamma.collage) disegnaFoglio(); }, 80);
});
let attesaColore = 0;
for (const scelta of document.querySelectorAll('input[name="stile"]')) scelta.addEventListener('change', mostraSfondo);

// Una carta disegnata dall'app: fondo chiaro, grana fine, qualche fibra, i bordi appena più scuri
let cartaFatta = { chiave: '', tela: null };
function cartaDiFondo(W, H, seme) {
  const chiave = `${W}x${H}`;
  if (cartaFatta.chiave === chiave) return cartaFatta.tela;
  const caso = generatore(seme ^ 0x5eed);
  const tela = new OffscreenCanvas(W, H), g = tela.getContext('2d');
  g.fillStyle = '#ece3d2'; g.fillRect(0, 0, W, H);
  // la grana: macchie piccolissime, a metà misura, poi ingrandite con dolcezza
  const gw = Math.max(1, Math.round(W / 3)), gh = Math.max(1, Math.round(H / 3));
  const grana = new OffscreenCanvas(gw, gh), gg = grana.getContext('2d');
  const d = gg.createImageData(gw, gh);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = (caso() - 0.5) * 22;
    d.data[i] = 120 + v; d.data[i + 1] = 108 + v; d.data[i + 2] = 92 + v; d.data[i + 3] = 26;
  }
  gg.putImageData(d, 0, 0);
  g.imageSmoothingEnabled = true;
  g.drawImage(grana, 0, 0, W, H);
  // le fibre
  const u = Math.min(W, H);
  for (let k = 0; k < 420; k++) {
    const x = caso() * W, y = caso() * H, a = caso() * Math.PI, l = u * (0.004 + caso() * 0.018);
    g.strokeStyle = caso() < 0.5 ? 'rgba(120, 100, 80, 0.10)' : 'rgba(255, 252, 245, 0.22)';
    g.lineWidth = Math.max(0.5, u * 0.0012);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.4) * l / 2, y + Math.sin(a + 0.4) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const bordo = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.6);
  bordo.addColorStop(0, 'rgba(90, 70, 50, 0)'); bordo.addColorStop(1, 'rgba(90, 70, 50, 0.16)');
  g.fillStyle = bordo; g.fillRect(0, 0, W, H);
  cartaFatta = { chiave, tela };
  return tela;
}

// Dopo ogni disegno: per la stampa, ogni foto basta? Se no, lo si dice con calma, e si propone una misura.
let ultimoAvviso = '';
let misuraProposta = null;
function dopoIlDisegno() {
  const o = fiamma.opzioni, l = latiDelFoglio(o);
  const detta = fraseOpzione;
  fraseOpzione = '';
  const esito = l.cm && fiamma.stampa.length ? controllaStampa(fiamma.stampa, { larghezzaCm: l.w, dpi: o.dpi }) : null;
  if (!esito || !esito.deboli.length) {
    avvisoStampa.hidden = true; misuraProposta = null; ultimoAvviso = '';
    foglio.dataset.stampa = esito ? `ok ${esito.minimo}` : 'schermo';
    return;
  }
  const nomeDi = (id) => nomeSenzaEstensione(fiamma.braci.find((b) => b.foto.id === id).foto);
  const peggiore = esito.deboli[0];
  const dove = parlaMisura(o);
  const testa = esito.deboli.length === 1
    ? `«${nomeDi(peggiore.id)}» è troppo piccola per una buona stampa ${o.formato === 'libera' ? `di ${dove}` : `in ${dove}`}: darebbe ${peggiore.dpi} punti per pollice.`
    : `${esito.deboli.length} foto sono troppo piccole per una buona stampa ${o.formato === 'libera' ? `di ${dove}` : `in ${dove}`}. La più piccola, «${nomeDi(peggiore.id)}», darebbe ${peggiore.dpi} punti per pollice.`;
  misuraProposta = misuraAdatta(o, esito.scala);
  const proposta = parlaMisura(misuraProposta);
  document.getElementById('op-avviso-testo').textContent = `${testa} Con ${proposta} si stampano bene.`;
  tastoMisuraAdatta.textContent = `Usa ${proposta}`;
  avvisoStampa.hidden = false;
  foglio.dataset.stampa = `deboli ${esito.deboli.length} ${esito.minimo}`;
  const chiave = `${dove}|${o.dpi}|${esito.deboli.length}|${peggiore.id}`;
  if (chiave !== ultimoAvviso) { ultimoAvviso = chiave; annuncia(`${detta ? `${detta} ` : ''}${testa} Con ${proposta} si stampano bene.`); }
}
tastoMisuraAdatta.addEventListener('click', () => {
  if (!misuraProposta) return;
  const nuova = misuraProposta;
  cambiaFormato({ formato: nuova.formato, verticale: nuova.verticale, libera: nuova.libera });
  sceltaFormato.focus();
});

// Tutto il pannello come dicono le opzioni: serve quando si riapre un progetto
function mostraOpzioni() {
  const o = fiamma.opzioni;
  mostraFormato();
  mostraSfondo();
  campoDpi.value = o.dpi;
  sceltaAtmosfera.value = o.atmosfera;
  campoColore.value = o.colore;
  for (const r of document.querySelectorAll('input[name="op-sfondo"]')) r.checked = r.value === o.sfondo;
  for (const r of document.querySelectorAll('input[name="op-ordine"]')) r.checked = r.value === o.ordine;
  for (const r of document.querySelectorAll('input[name="op-sfumatura"]')) r.checked = r.value === o.sfumatura;
  for (const r of document.querySelectorAll('input[name="op-bordi"]')) r.checked = r.value === o.bordi;
}

mostraOpzioni();
