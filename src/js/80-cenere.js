// La cenere: le foto scelte nel cielo cadono e diventano braci.
// Le braci accese entreranno nel collage, al massimo 30. Un clic spegne una brace;
// passando sopra a una brace spenta la si riaccende; un doppio clic la fa protagonista.
// La grandezza della brace mostra il suo ruolo (tappa 5). Tutto si fa anche con la tastiera.
const MASSIMO_BRACI = 30;
const sezioneCenere = document.getElementById('cenere');
const focolare = document.getElementById('focolare');
const carbone = document.getElementById('carbone');
const misuraConto = document.getElementById('misura-conto');
const misuraSegno = document.getElementById('misura-segno');
const misuraAvviso = document.getElementById('misura-avviso');
const occhioStato = document.getElementById('occhio-stato');
const sguardo = document.getElementById('sguardo');

// Le braci spente restano spente anche tornando al cielo, finché non si apre un'altra cartella
// Lo stesso per le braci toccate a mano (l'occhio non le spegne più) e per la protagonista scelta.
const cenere = {
  braci: [], spente: new Set(), toccate: new Set(), giudicate: new Set(), protagonista: null,
  cartella: null, cadendo: false,
  // il motivo di ogni brace lasciata spenta dal setaccio (tappa S2), id → frase
  motivi: new Map(),
};

function braciAccese() { return cenere.braci.filter((b) => b.accesa).length; }

// ---- Dal cielo alla cenere
function faiCadere() {
  fermaCaduta();
  fermaSetaccio();
  fermaBattesimo();
  if (cenere.cartella !== cielo.nomeCartella + cielo.foto.length) {
    cenere.spente = new Set(); cenere.toccate = new Set(); cenere.giudicate = new Set(); cenere.protagonista = null;
    cenere.motivi = new Map();
    cenere.cartella = cielo.nomeCartella + cielo.foto.length;
    for (const { bitmap } of fiamma.immagini.values()) bitmap.close?.();
    fiamma.immagini.clear();
  }
  fiamma.inAttesa = false;
  const scelte = cielo.foto.filter((f) => cielo.scelte.has(f.id)).sort((a, b) => a.data - b.data);
  // Da dove cadono: la posizione di ogni stella sullo schermo
  const partenze = new Map();
  for (const s of firmamento.querySelectorAll('.stella')) {
    const r = s.getBoundingClientRect();
    partenze.set(Number(s.dataset.foto), { x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }
  // Più di 30: il setaccio sceglie quali accendere (tappa S2). Intanto restano accese solo quelle
  // riaccese a mano un'altra volta. Senza lavoratori, come prima: 30 foto sparse nel tempo.
  let accese = scelte.filter((f) => !cenere.spente.has(f.id));
  let avviso = '';
  const conSetaccio = accese.length > MASSIMO_BRACI && 'Worker' in window;
  if (conSetaccio) {
    accese = accese.filter((f) => cenere.toccate.has(f.id)).slice(0, MASSIMO_BRACI);
    avviso = `Hai scelto ${scelte.length} foto: un collage ne tiene al massimo ${MASSIMO_BRACI}. Il setaccio le guarda tutte e sceglie quali accendere.`;
  } else if (accese.length > MASSIMO_BRACI) {
    const tenute = new Set();
    for (let i = 0; i < MASSIMO_BRACI; i++) tenute.add(accese[Math.round(i * (accese.length - 1) / (MASSIMO_BRACI - 1))].id);
    accese = accese.filter((f) => tenute.has(f.id));
    avviso = `Hai scelto ${scelte.length} foto, ma un collage ne tiene al massimo ${MASSIMO_BRACI}. Ne ho accese ${MASSIMO_BRACI}, prese lungo tutto il tempo: le altre aspettano spente.`;
  }
  const idAccese = new Set(accese.map((f) => f.id));
  cenere.braci = scelte.map((f) => ({ foto: f, accesa: idAccese.has(f.id) }));

  volta.hidden = true;
  sezioneCenere.hidden = false;
  nascondiAnteprima();
  // prima i testi in basso, che cambiano lo spazio rimasto alle braci
  misuraAvviso.textContent = avviso;
  aggiornaMisura(false);
  disegnaCarbone();
  disponiBraci();
  const n = braciAccese();
  annuncia(`Le foto sono cadute e sono diventate braci: ${n === 1 ? 'una accesa' : `${n} accese`} su ${scelte.length}.${avviso ? ` ${avviso}` : ''}`);
  document.getElementById('titolo-cenere').focus({ preventScroll: true });
  animaCaduta(partenze);
  if (conSetaccio) avviaSetaccio(); else avviaOcchio();
}

function tornaAlCielo() {
  fiamma.inAttesa = false;
  fermaCaduta();
  fermaOcchio();
  nascondiSguardo();
  // se il setaccio non aveva ancora scelto, si ricordano solo le braci toccate a mano
  const aMeta = setaccio.inCorso;
  fermaSetaccio();
  for (const b of cenere.braci) {
    if (aMeta && !cenere.toccate.has(b.foto.id)) continue;
    if (b.accesa) cenere.spente.delete(b.foto.id); else cenere.spente.add(b.foto.id);
  }
  sezioneCenere.hidden = true;
  volta.hidden = false;
  disponiFirmamento();
  aggiornaScelta(false);
  document.getElementById('cmd-cadere').focus();
  battezzaCielo();
}

// ---- Il carbone: un fondo scuro con crepe di brace sotto la cenere
function disegnaCarbone() {
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth, h = window.innerHeight;
  carbone.width = Math.round(w * dpr); carbone.height = Math.round(h * dpr);
  const g = carbone.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seme = 5;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const fondo = g.createRadialGradient(w / 2, h * 0.62, 0, w / 2, h * 0.62, Math.max(w, h) * 0.75);
  fondo.addColorStop(0, '#2a1a14'); fondo.addColorStop(0.6, '#150f0d'); fondo.addColorStop(1, '#0a0807');
  g.fillStyle = fondo; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 90; i++) {
    g.fillStyle = `rgba(${120 + caso() * 60}, ${90 + caso() * 40}, ${80 + caso() * 30}, ${caso() * 0.07})`;
    g.fillRect(caso() * w, caso() * h, 1 + caso() * 2, 1 + caso() * 2);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    let x = caso() * w, y = h * 0.3 + caso() * h * 0.7;
    g.strokeStyle = `rgba(255, ${80 + caso() * 60}, 30, ${0.05 + caso() * 0.1})`;
    g.lineWidth = 1 + caso() * 2;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (caso() - 0.5) * 60; y += (caso() - 0.5) * 30; g.lineTo(x, y); }
    g.stroke();
  }
}

// ---- Disporre le braci: righe morbide, un poco storte, come pezzi di carbone
function disponiBraci() {
  focolare.replaceChildren();
  const W = focolare.clientWidth, H = focolare.clientHeight;
  misuraFocolare = `${W}x${H}`;
  const n = cenere.braci.length;
  // si cerca il numero di colonne che dà le braci più grandi
  let colonne = 1, lato = 0;
  for (let c = 1; c <= n; c++) {
    const righe = Math.ceil(n / c);
    const l = Math.min((W - 40) / c, (H - 30) / righe / 0.8, 230);
    if (l > lato) { lato = l; colonne = c; }
  }
  cenere.colonne = colonne;
  cenere.cella = lato;
  cenere.braci.forEach((b, k) => {
    const f = b.foto;
    const tasto = document.createElement('button');
    tasto.type = 'button';
    tasto.className = 'brace';
    tasto.dataset.foto = f.id;
    tasto.tabIndex = k === 0 ? 0 : -1;
    tasto.setAttribute('aria-label', f.nome);
    tasto.style.setProperty('--storto', `${(Math.sin(k * 3.3) * 2.6).toFixed(2)}deg`);
    tasto.style.setProperty('--fase', `${((k * 0.53) % 2).toFixed(2)}s`);
    const img = document.createElement('img');
    img.src = f.miniatura; img.alt = ''; img.draggable = false;
    // Che cosa vede l'occhio: una frase per i lettori di schermo, e la parte importante
    const detto = document.createElement('span');
    detto.id = `sguardo-${f.id}`; detto.hidden = true;
    const parte = document.createElement('span');
    parte.className = 'parte'; parte.setAttribute('aria-hidden', 'true'); parte.hidden = true;
    tasto.setAttribute('aria-describedby', detto.id);
    tasto.append(img, parte, detto);
    focolare.append(tasto);
    b.tasto = tasto;
    segnaBrace(b);
    mostraSguardoBrace(b);
  });
  posizionaBraci(false);
}

// Dove sta ogni brace e quanto è grande: la protagonista riempie la sua casella,
// le comprimarie un po' meno, il coro e le spente ancora meno.
const GRANDEZZA = { protagonista: 1, comprimaria: 0.84, coro: 0.66, spenta: 0.62, nessuno: 0.74 };
function posizionaBraci(conPassaggio = true) {
  const W = focolare.clientWidth, H = focolare.clientHeight;
  const n = cenere.braci.length, colonne = cenere.colonne, cella = cenere.cella;
  const righe = Math.ceil(n / colonne);
  const altezzaCella = cella * 0.8;
  const y0 = Math.max(10, (H - righe * altezzaCella) / 2);
  focolare.classList.toggle('passaggio', conPassaggio && !menoMovimento.matches);
  cenere.braci.forEach((b, k) => {
    const riga = Math.floor(k / colonne), col = k % colonne;
    const inRiga = riga === righe - 1 ? n - riga * colonne : colonne;
    const x0 = (W - inRiga * cella) / 2;
    const f = b.foto;
    const g = GRANDEZZA[b.accesa ? b.ruolo || 'nessuno' : 'spenta'];
    // Stessa superficie per lo stesso ruolo, qualunque sia la forma della foto; mai oltre la cella
    const s = Math.min((cella * 0.7 * g) / Math.sqrt(f.w * f.h), (cella * 0.97) / f.w, (altezzaCella * 0.98) / f.h);
    const w = Math.round(f.w * s), h = Math.round(f.h * s);
    const cx = x0 + col * cella + cella / 2 + Math.sin(k * 7.1) * cella * 0.04 * (1 - g / 2);
    const cy = y0 + riga * altezzaCella + altezzaCella / 2 + Math.cos(k * 5.3) * altezzaCella * 0.05 * (1 - g / 2);
    b.tasto.style.left = `${cx - w / 2}px`; b.tasto.style.top = `${cy - h / 2}px`;
    b.tasto.style.width = `${w}px`; b.tasto.style.height = `${h}px`;
  });
}

// Dopo ogni cambiamento: nuovi ruoli, nuove grandezze, nuove parole
function ridaiRuoli() {
  assegnaRuoli();
  for (const b of cenere.braci) { segnaBrace(b); mostraSguardoBrace(b); }
  posizionaBraci();
}

function segnaBrace(b) {
  b.tasto.setAttribute('aria-pressed', b.accesa ? 'true' : 'false');
  b.tasto.classList.toggle('spenta', !b.accesa);
  b.tasto.classList.toggle('protagonista', b.accesa && b.ruolo === 'protagonista');
  b.tasto.classList.toggle('comprimaria', b.accesa && b.ruolo === 'comprimaria');
}

// ---- La caduta: ogni stella scende al suo posto e si accende
function animaCaduta(partenze) {
  if (menoMovimento.matches) return;
  cenere.cadendo = true;
  cenere.animazioni = [];
  carbone.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' });
  const durata = 1100;
  cenere.braci.forEach((b, k) => {
    const da = partenze.get(b.foto.id);
    const r = b.tasto.getBoundingClientRect();
    const storto = b.tasto.style.getPropertyValue('--storto');
    const dx = da ? da.x - (r.left + r.width / 2) : 0, dy = da ? da.y - (r.top + r.height / 2) : -window.innerHeight * 0.6;
    cenere.animazioni.push(b.tasto.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(0.04)`, opacity: 0.9, filter: 'brightness(3)' },
      { transform: `translate(${dx * 0.3}px, ${dy * 0.3}px) scale(0.5) rotate(${storto})`, opacity: 1, offset: 0.6 },
      { transform: `translate(0, 0) scale(1) rotate(${storto})`, opacity: 1, filter: 'brightness(1)' },
    ], { duration: durata, delay: k * Math.min(40, 600 / cenere.braci.length), easing: 'cubic-bezier(.5, 0, .3, 1)', fill: 'backwards' }));
  });
  const giro = cenere.animazioni;
  Promise.all(giro.map((a) => a.finished)).then(() => {
    if (cenere.animazioni !== giro) return;
    cenere.cadendo = false;
    for (const b of cenere.braci) if (b.accesa) scintille(b.tasto, 6);
  }, () => {});
}

function fermaCaduta() {
  for (const a of cenere.animazioni || []) a.cancel();
  cenere.animazioni = [];
  cenere.cadendo = false;
}

// ---- Scintille quando una brace si accende, cenere quando si spegne
function scintille(tasto, quante, grigie = false) {
  if (menoMovimento.matches) return;
  const r = tasto.getBoundingClientRect(), f = focolare.getBoundingClientRect();
  for (let i = 0; i < quante; i++) {
    const p = document.createElement('span');
    p.className = grigie ? 'scaglia' : 'scintilla';
    p.setAttribute('aria-hidden', 'true');
    const x = r.left - f.left + focolare.scrollLeft + Math.random() * r.width;
    const y = r.top - f.top + focolare.scrollTop + (grigie ? r.height * (0.4 + Math.random() * 0.6) : Math.random() * r.height * 0.4);
    p.style.left = `${x}px`; p.style.top = `${y}px`;
    focolare.append(p);
    const dx = (Math.random() - 0.5) * 50, dy = grigie ? 30 + Math.random() * 40 : -(40 + Math.random() * 70);
    p.animate([{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px)`, opacity: 0 }],
      { duration: 700 + Math.random() * 700, easing: 'ease-out' }).finished.then(() => p.remove(), () => p.remove());
  }
}

// ---- Accendere e spegnere
function braceDi(elemento) {
  const t = elemento.closest('.brace');
  return t ? cenere.braci.find((b) => b.tasto === t) : null;
}

function accendi(b) {
  if (b.accesa) return true;
  if (braciAccese() >= MASSIMO_BRACI) {
    misuraAvviso.textContent = `Ci sono già ${MASSIMO_BRACI} braci accese: è il massimo per un collage. Spegnine una, poi riaccendi questa.`;
    b.tasto.classList.add('rifiuta');
    setTimeout(() => b.tasto.classList.remove('rifiuta'), 500);
    return false;
  }
  b.accesa = true;
  b.spentaDallOcchio = null;
  cenere.toccate.add(b.foto.id);
  riaccesaDalSetaccio(b);
  scintille(b.tasto, 10);
  misuraAvviso.textContent = '';
  ridaiRuoli();
  aggiornaMisura();
  return true;
}

function spegni(b) {
  if (!b.accesa) return;
  b.accesa = false;
  cenere.toccate.add(b.foto.id);
  if (cenere.protagonista === b.foto.id) cenere.protagonista = null;
  scintille(b.tasto, 8, true);
  misuraAvviso.textContent = '';
  ridaiRuoli();
  aggiornaMisura();
}

// «Soffiare forte»: la brace diventa protagonista (e si accende, se era spenta)
function soffiaForte(b) {
  if (!b.accesa && !accendi(b)) return;
  cenere.protagonista = b.foto.id;
  cenere.toccate.add(b.foto.id);
  ridaiRuoli();
  scintille(b.tasto, 26);
  if (!menoMovimento.matches) b.tasto.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 700, easing: 'ease-out' });
  annuncia(`«${nomeSenzaEstensione(b.foto)}» ora è la protagonista.`);
}

// Un clic spegne, ma solo dopo un attimo: se arriva il secondo clic è un doppio clic, «soffiare forte»
let attesaClic = 0;
focolare.addEventListener('click', (e) => {
  const b = braceDi(e.target);
  if (!b) return;
  clearTimeout(attesaClic);
  if (e.detail >= 2) { soffiaForte(b); return; }
  if (!b.accesa) { accendi(b); return; }
  if (e.detail === 0) { spegni(b); return; } // dalla tastiera: subito
  attesaClic = setTimeout(() => {
    spegni(b);
    // finché il mouse resta sopra, la brace appena spenta non si riaccende da sola
    b.appenaSpenta = true;
  }, 260);
});

// Passando sopra a una brace spenta la si riaccende, dopo un attimo: un passaggio veloce non basta
let attesaSoffio = 0;
focolare.addEventListener('pointerover', (e) => {
  const b = braceDi(e.target);
  if (!b || b.accesa || b.appenaSpenta || cenere.cadendo || e.pointerType === 'touch') return;
  clearTimeout(attesaSoffio);
  b.tasto.classList.add('soffio');
  attesaSoffio = setTimeout(() => { b.tasto.classList.remove('soffio'); accendi(b); }, 350);
});
focolare.addEventListener('pointerout', (e) => {
  const b = braceDi(e.target);
  if (!b || (e.relatedTarget && b.tasto.contains(e.relatedTarget))) return;
  clearTimeout(attesaSoffio);
  b.tasto.classList.remove('soffio');
  b.appenaSpenta = false;
});

// Con la tastiera: le frecce si muovono tra le braci, Invio o Spazio accendono e spengono
focolare.addEventListener('keydown', (e) => {
  const b = braceDi(e.target);
  if (!b) return;
  const i = cenere.braci.indexOf(b), n = cenere.braci.length, c = cenere.colonne || 1;
  const passo = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: c, ArrowUp: -c }[e.key];
  let j = null;
  if (e.key === 'p' || e.key === 'P') { e.preventDefault(); soffiaForte(b); return; }
  if (passo) j = Math.max(0, Math.min(n - 1, i + passo));
  else if (e.key === 'Home') j = 0;
  else if (e.key === 'End') j = n - 1;
  if (j === null) return;
  e.preventDefault();
  b.tasto.tabIndex = -1;
  cenere.braci[j].tasto.tabIndex = 0;
  cenere.braci[j].tasto.focus();
});

// ---- La misura: quante braci accese, e che collage ne nasce
function aggiornaMisura(annunciare = true) {
  const n = braciAccese(), tutte = cenere.braci.length;
  let giudizio;
  if (n < 2) giudizio = 'Per un collage servono almeno due braci accese.';
  else if (n < 5) giudizio = 'Poche foto: il collage sarà semplice.';
  else if (n <= 15) giudizio = 'Equilibrato: un collage pulito e facile da leggere.';
  else giudizio = 'Ricco: un collage con più cose da raccontare.';
  const conto = `${n === 1 ? 'Una brace accesa' : `${n} braci accese`} su ${tutte}. ${giudizio}`;
  misuraConto.textContent = conto;
  misuraSegno.style.left = `${(Math.min(n, MASSIMO_BRACI) / MASSIMO_BRACI) * 100}%`;
  if (annunciare) annuncia(conto);
}

document.getElementById('cmd-cadere').addEventListener('click', faiCadere);
document.getElementById('cmd-torna-cielo').addEventListener('click', tornaAlCielo);
// Se lo spazio per le braci cambia (la finestra, un avviso in basso), si ridispongono
let misuraFocolare = '';
let attesaBraci = 0;
new ResizeObserver(() => {
  if (sezioneCenere.hidden || cenere.cadendo) return;
  const ora = `${focolare.clientWidth}x${focolare.clientHeight}`;
  if (ora === misuraFocolare) return;
  clearTimeout(attesaBraci);
  attesaBraci = setTimeout(() => {
    misuraFocolare = `${focolare.clientWidth}x${focolare.clientHeight}`;
    const fuoco = document.activeElement?.closest?.('.brace')?.dataset.foto;
    disegnaCarbone();
    disponiBraci();
    if (fuoco) {
      const b = cenere.braci.find((k) => String(k.foto.id) === fuoco);
      for (const k of cenere.braci) k.tasto.tabIndex = k === b ? 0 : -1;
      b?.tasto.focus();
    }
  }, 120);
}).observe(focolare);

// ---- L'occhio sulle braci: guarda ogni foto e lo dice a parole
let giudiziOcchio = new Map();
function avviaOcchio() {
  // l'occhio guarda le braci, tranne quelle lasciate spente dal setaccio
  const elenco = daGuardare().map((b) => b.foto);
  const fatte = () => daGuardare().filter((b) => sguardoDi(b.foto) !== undefined || b.sguardoFallito).length;
  const aggiorna = () => {
    const n = fatte(), tutte = daGuardare().length;
    occhioStato.textContent = (n < tutte ? `L'occhio guarda le braci: ${n} su ${tutte}.` : `L'occhio ha guardato tutte le braci. ${cenere.riassunto ? `${cenere.riassunto} ` : ''}Passa sopra a una brace per sapere perché.`)
      + (occhio.conModelli ? '' : ' Senza i modelli, che si scaricano la prima volta, l\'occhio vede solo nitidezza e luce.');
  };
  cenere.riassunto = '';
  cenere.occhioAssente = false;
  let concluso = false; // l'occhio conclude una volta sola, anche quando ricorda tutte le foto
  occhioStato.textContent = 'L\'occhio si prepara a guardare le braci…';
  guardaFotoConOcchio(elenco, (foto, r) => {
    const b = cenere.braci.find((k) => k.foto === foto);
    if (!b) return;
    if (!r) b.sguardoFallito = true;
    b.tasto?.classList.remove('guardata');
    giudiziOcchio = giudicaInsieme(elenco);
    for (const k of cenere.braci) mostraSguardoBrace(k);
    aggiorna();
    const prossima = daGuardare().find((k) => sguardoDi(k.foto) === undefined && !k.sguardoFallito);
    prossima?.tasto?.classList.add('guardata');
    if (!concluso && fatte() === daGuardare().length) {
      concluso = true;
      const riassunto = [concludiOcchio(), dopoOcchioSetaccio()].filter(Boolean).join(' ');
      for (const k of cenere.braci) { segnaBrace(k); mostraSguardoBrace(k); }
      posizionaBraci();
      aggiornaMisura(false);
      cenere.riassunto = riassunto;
      aggiorna();
      // se la fiamma aspettava l'occhio, sarà lei a parlare
      if (fiamma.inAttesa && !sezioneCenere.hidden) accendiFiamma();
      else annuncia(`L'occhio ha guardato tutte le braci. ${riassunto}`);
    }
  }).then((partito) => {
    if (partito === false) {
      cenere.occhioAssente = true;
      if (fiamma.inAttesa && !sezioneCenere.hidden) accendiFiamma();
    }
    if (partito === false && !sezioneCenere.hidden && occhio.giro !== null) occhioStato.textContent = 'Questo browser non permette all\'occhio di guardare le foto.';
    else if (!sezioneCenere.hidden) {
      aggiorna();
      daGuardare().find((k) => sguardoDi(k.foto) === undefined)?.tasto?.classList.add('guardata');
    }
  });
}

function nomeSenzaEstensione(foto) { return foto.nome.replace(/\.[^.]+$/, ''); }

function mostraSguardoBrace(b) {
  if (!b.tasto) return;
  const r = sguardoDi(b.foto);
  const detto = b.tasto.querySelector(`#sguardo-${b.foto.id}`), parte = b.tasto.querySelector('.parte');
  if (r === undefined && !b.sguardoFallito) {
    detto.textContent = setaccio.inCorso && !b.accesa ? 'Il setaccio la sta guardando.'
      : !b.accesa && (cenere.motivi.has(b.foto.id) || b.riserva) ? perche(b) : 'L\'occhio non l\'ha ancora guardata.';
    parte.hidden = true;
    if (sguardo.dataset.foto === String(b.foto.id) && !sguardo.hidden) mostraSguardo(b);
    return;
  }
  const ruolo = perche(b);
  detto.textContent = `${ruolo ? `${ruolo} ` : ''}${descriviSguardo(r, giudiziOcchio.get(b.foto), nomeSenzaEstensione, b.accesa ? null : b.spentaDallOcchio?.startsWith('è mossa') ? 'mossa' : b.spentaDallOcchio ? 'doppione' : null)}`;
  b.tasto.classList.toggle('mossa', !!giudiziOcchio.get(b.foto)?.mossa);
  if (r?.parte) {
    parte.style.left = `${r.parte.x * 100}%`; parte.style.top = `${r.parte.y * 100}%`;
    parte.style.width = `${r.parte.w * 100}%`; parte.style.height = `${r.parte.h * 100}%`;
    parte.hidden = false;
  }
  if (sguardo.dataset.foto === String(b.foto.id) && !sguardo.hidden) mostraSguardo(b);
}

// La nuvoletta: compare sotto la brace su cui si passa o che ha il fuoco
function mostraSguardo(b) {
  const testo = b.tasto.querySelector(`#sguardo-${b.foto.id}`).textContent;
  const nome = document.createElement('strong');
  nome.textContent = nomeSenzaEstensione(b.foto);
  sguardo.replaceChildren(nome, document.createElement('br'), testo);
  sguardo.dataset.foto = b.foto.id;
  sguardo.hidden = false;
  const r = b.tasto.getBoundingClientRect(), s = sezioneCenere.getBoundingClientRect();
  const largo = sguardo.offsetWidth, alto = sguardo.offsetHeight;
  let x = r.left + r.width / 2 - largo / 2, y = r.bottom + 12;
  if (y + alto > focolare.getBoundingClientRect().bottom) y = r.top - alto - 12;
  x = Math.max(8, Math.min(s.width - largo - 8, x));
  sguardo.style.left = `${x}px`; sguardo.style.top = `${Math.max(8, y)}px`;
}
function nascondiSguardo() { sguardo.hidden = true; delete sguardo.dataset.foto; }

focolare.addEventListener('pointerover', (e) => { const b = braceDi(e.target); if (b && !cenere.cadendo) mostraSguardo(b); });
focolare.addEventListener('pointerout', (e) => {
  const b = braceDi(e.target);
  if (b && !(e.relatedTarget && b.tasto.contains(e.relatedTarget)) && document.activeElement !== b.tasto) nascondiSguardo();
});
focolare.addEventListener('focusin', (e) => { const b = braceDi(e.target); if (b && e.target.matches(':focus-visible')) mostraSguardo(b); });
focolare.addEventListener('focusout', nascondiSguardo);
focolare.addEventListener('scroll', nascondiSguardo);
