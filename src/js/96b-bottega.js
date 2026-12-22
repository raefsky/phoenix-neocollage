// La bottega (B1): i ritocchi a mano su una foto del collage.
// Un clic (o Invio) su una foto apre il menu: «Ferma qui» la tiene ferma con il fermaglio mentre
// «Un'altra fiamma» rifà il resto; «Togli dal collage» la toglie, e il suo posto va alle vicine.
// «Rimetti una foto» riporta una foto tolta, nel posto più grande. Tutto si fa anche con la tastiera.
const ritocco = document.getElementById('ritocco');
const ritoccoTitolo = document.getElementById('ritocco-titolo');
const ritoccoNota = document.getElementById('ritocco-nota');
const tastoFerma = document.getElementById('cmd-ferma');
const tastoTogli = document.getElementById('cmd-togli');
const tastoRimetti = document.getElementById('cmd-rimetti');
const pannelloRimetti = document.getElementById('pannello-rimetti');
const elencoRimetti = document.getElementById('rimetti-elenco');
let fotoInRitocco = null;

const nomeInCollage = (id) => nomeSenzaEstensione(cenere.braci.find((b) => b.foto.id === id).foto);

function apriRitocco(li) {
  if (foglio.classList.contains('in-volo')) return;
  const id = Number(li.dataset.foto);
  fotoInRitocco = id;
  nascondiNuvola();
  chiudiRimetti();
  ritoccoTitolo.textContent = li.getAttribute('aria-label');
  aggiornaRitocco();
  ritocco.hidden = false;
  // accanto alla foto, dentro la finestra
  const r = li.getBoundingClientRect(), s = sezioneFiamma.getBoundingClientRect();
  const largo = ritocco.offsetWidth, alto = ritocco.offsetHeight;
  let x = r.left + r.width / 2 - largo / 2, y = r.top + r.height / 2 - alto / 2;
  x = Math.max(8, Math.min(s.width - largo - 8, x));
  y = Math.max(8, Math.min(s.height - alto - 8, y));
  ritocco.style.left = `${x}px`; ritocco.style.top = `${y}px`;
  tastoFerma.focus();
}

function aggiornaRitocco() {
  const id = fotoInRitocco;
  const ferma = fiamma.bottega.fermi.has(id);
  tastoFerma.textContent = ferma ? 'Togli il fermaglio' : 'Ferma qui';
  const e = fiamma.elementi.find((x) => x.id === id);
  let nota = '';
  if (e?.ruolo === 'protagonista') nota = 'La protagonista resta nel collage. Per cambiarla, torna alla cenere.';
  else if (fiamma.elementi.length <= 2) nota = 'Nel collage restano almeno due foto.';
  tastoTogli.disabled = !!nota;
  ritoccoNota.textContent = nota;
  ritoccoNota.hidden = !nota;
}

function chiudiRitocco(tornaAllaFoto = true) {
  if (ritocco.hidden) return;
  ritocco.hidden = true;
  const li = elencoTessere.querySelector(`[data-foto="${fotoInRitocco}"]`);
  fotoInRitocco = null;
  if (tornaAllaFoto && li) { for (const k of elencoTessere.children) k.tabIndex = k === li ? 0 : -1; li.focus(); }
}

// Dopo un ritocco: le tessere nuove, il disegno, e la frase che lo dice
function dopoRitocco(frase, fuoco = null) {
  preparaTessere();
  aggiornaRimetti();
  fraseAllaFine(frase, frase);
  disegnaFoglio();
  const li = fuoco !== null ? elencoTessere.querySelector(`[data-foto="${fuoco}"]`) : elencoTessere.firstElementChild;
  if (li) { for (const k of elencoTessere.children) k.tabIndex = k === li ? 0 : -1; li.focus({ preventScroll: true }); }
}

tastoFerma.addEventListener('click', () => {
  const id = fotoInRitocco, nome = nomeInCollage(id), { fermi } = fiamma.bottega;
  if (fermi.has(id)) fermi.delete(id); else fermi.add(id);
  const ferma = fermi.has(id);
  const li = elencoTessere.querySelector(`[data-foto="${id}"]`);
  li?.classList.toggle('ferma', ferma);
  const t = fiamma.collage.tessere.find((x) => x.id === id), detto = li?.querySelector('span');
  if (t && detto) detto.textContent = perchePosto(t) + (ferma ? ' È ferma con il fermaglio: «Un\'altra fiamma» la lascia qui.' : '');
  aggiornaRitocco();
  annuncia(ferma ? `«${nome}» è ferma: «Un'altra fiamma» la lascia dov'è.` : `«${nome}» non è più ferma.`);
});

tastoTogli.addEventListener('click', () => {
  const id = fotoInRitocco, nome = nomeInCollage(id);
  const { fermi, tolte } = fiamma.bottega;
  chiudiRitocco(false);
  fermi.delete(id); tolte.add(id);
  const albero = alberoDaTessere(fiamma.collage.tessere);
  if (!albero) { componiFiamma({ nuova: false }); return; }
  fiamma.elementi = fiamma.elementi.filter((e) => e.id !== id);
  fiamma.braci = fiamma.braci.filter((b) => b.foto.id !== id);
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(senzaFoglia(albero, id), fiamma.elementi, proporzioneFoglio()) };
  dopoRitocco(`Ho tolto «${nome}» dal collage: il suo posto è andato alle vicine. «Rimetti una foto» la riporta.`);
});

document.getElementById('cmd-chiudi-ritocco').addEventListener('click', () => chiudiRitocco());
ritocco.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiRitocco(); } });
// un clic fuori dal menu lo chiude
document.addEventListener('pointerdown', (e) => { if (!ritocco.hidden && !ritocco.contains(e.target) && !tesseraDi(e.target)) chiudiRitocco(false); });
elencoTessere.addEventListener('click', (e) => { const li = tesseraDi(e.target); if (li) apriRitocco(li); });
elencoTessere.addEventListener('keydown', (e) => {
  const li = tesseraDi(e.target);
  if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apriRitocco(li); }
});

// ---- Rimettere una foto tolta
function aggiornaRimetti() {
  const tolte = [...fiamma.bottega.tolte].filter((id) => cenere.braci.some((b) => b.foto.id === id && b.accesa));
  tastoRimetti.hidden = !tolte.length;
  if (!tolte.length) chiudiRimetti();
}
function chiudiRimetti() {
  if (pannelloRimetti.hidden) return;
  pannelloRimetti.hidden = true;
  tastoRimetti.setAttribute('aria-expanded', 'false');
}
tastoRimetti.addEventListener('click', () => {
  if (!pannelloRimetti.hidden) { chiudiRimetti(); return; }
  chiudiRitocco(false);
  elencoRimetti.replaceChildren(...[...fiamma.bottega.tolte].map((id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'tasto'; b.dataset.foto = id;
    b.textContent = nomeInCollage(id);
    return b;
  }));
  pannelloRimetti.hidden = false;
  tastoRimetti.setAttribute('aria-expanded', 'true');
  elencoRimetti.firstElementChild?.focus();
});
document.getElementById('cmd-rimetti-no').addEventListener('click', () => { chiudiRimetti(); tastoRimetti.focus(); });
pannelloRimetti.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); chiudiRimetti(); tastoRimetti.focus(); } });
elencoRimetti.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const id = Number(b.dataset.foto), brace = cenere.braci.find((k) => k.foto.id === id);
  chiudiRimetti();
  fiamma.bottega.tolte.delete(id);
  const albero = alberoDaTessere(fiamma.collage.tessere);
  if (!albero || !brace) { componiFiamma({ nuova: false }); return; }
  const elemento = elementoDi(brace, fiamma.mediana, fiamma.protagonistaBrace);
  if (elemento.ruolo === 'protagonista') elemento.ruolo = 'coro';
  fiamma.elementi = [...fiamma.elementi, elemento];
  fiamma.braci = [...fiamma.braci, brace];
  const A = proporzioneFoglio();
  fiamma.collage = { ...fiamma.collage, tessere: tessereDaAlbero(conFoglia(albero, id, fiamma.bottega.fermi, A), fiamma.elementi, A) };
  dopoRitocco(`Ho rimesso «${nomeInCollage(id)}» nel collage, nel posto più grande.`, id);
});
