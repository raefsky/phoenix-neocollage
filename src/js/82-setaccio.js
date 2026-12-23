// Il setaccio (tappa S2): quando le braci sono più di 30, l'app sceglie da sola quali accendere.
// 1. Una scrematura veloce su tutte, sulle miniature che il cielo ha già: via le foto mosse
//    evidenti, quelle quasi nere o quasi bianche, e i doppioni.
// 2. Il racconto: fra le buone, foto di momenti e colori diversi, così non vincono dieci foto
//    dello stesso pomeriggio.
// 3. Lo sguardo vero dell'occhio, solo sulle accese e su qualche riserva.
// Ogni brace lasciata spenta dice perché, e si può sempre riaccendere a mano.
const RISERVE_SETACCIO = 10;
const setaccio = { inCorso: false, giro: 0, lavoratore: null, misure: new WeakMap(), attese: new Map(), numero: 0, obiettivo: 0, rotto: false };
// Se il lavoratore non risponde entro questo tempo, il setaccio si arrende e si accendono foto sparse nel tempo
const PAZIENZA_SETACCIO = 8000;

// ---- Le misure veloci, in un lavoratore a parte senza modelli
function lavoratoreSetaccio() {
  if (setaccio.lavoratore) return setaccio.lavoratore;
  const l = new Worker('motore/motore.js');
  // un lavoratore che non parte: nessuna misura arriverà
  l.addEventListener('error', () => {
    setaccio.rotto = true;
    for (const ok of setaccio.attese.values()) ok(null);
    setaccio.attese.clear();
  });
  l.addEventListener('message', (e) => {
    if (e.data.tipo !== 'misura') return;
    const ok = setaccio.attese.get(e.data.id);
    setaccio.attese.delete(e.data.id);
    ok?.(e.data.errore ? null : e.data.r);
  });
  setaccio.lavoratore = l;
  return l;
}
async function misuraFoto(foto) {
  if (setaccio.misure.has(foto)) return setaccio.misure.get(foto);
  if (setaccio.rotto) return null;
  let r = null;
  try {
    const file = await (await fetch(foto.miniatura)).blob();
    const id = ++setaccio.numero;
    r = await new Promise((ok) => {
      setaccio.attese.set(id, ok);
      setTimeout(() => {
        if (!setaccio.attese.has(id)) return;
        setaccio.attese.delete(id);
        setaccio.rotto = true;
        ok(null);
      }, PAZIENZA_SETACCIO);
      lavoratoreSetaccio().postMessage({ tipo: 'misura', id, file });
    });
  } catch { r = null; }
  if (r) setaccio.misure.set(foto, r);
  return r;
}
// Misura tutte, otto alla volta; suAvanzamento(fatte) dopo ognuna. Torna una mappa foto → misure.
async function misuraTutte(elenco, suAvanzamento, giro) {
  const misure = new Map();
  let prossima = 0, fatte = 0;
  const lavora = async () => {
    while (prossima < elenco.length && setaccio.giro === giro) {
      const foto = elenco[prossima++];
      const r = await misuraFoto(foto);
      if (r) misure.set(foto, r);
      suAvanzamento(++fatte);
    }
  };
  await Promise.all(Array.from({ length: 8 }, lavora));
  return misure;
}

// ---- La scelta, senza pagina: si prova anche da sola.
// voci: { id, nome, tempo, m: { nitidezza, luce, impronta, colori } }
// quante: quante accendere; finaliste: quante ne guarderà l'occhio (le accese e le riserve).
// Torna l'ordine delle finaliste (le prime sono le più importanti), il motivo di ogni esclusa e i conti.
function setaccia(voci, { quante, finaliste }) {
  const motivi = new Map(), conti = { mossa: 0, doppione: 0, nera: 0, bianca: 0, momento: 0 };
  const nitide = voci.map((v) => v.m.nitidezza).sort((a, b) => a - b);
  const mediana = nitide.length ? nitide[Math.floor(nitide.length / 2)] : 0;
  // 1. Le foto da scartare subito: solo quelle evidenti, le dubbie le giudica l'occhio
  let buone = [];
  for (const v of voci) {
    const { nitidezza: s, luce: l } = v.m;
    if (s < 6 || (voci.length >= 5 && s < mediana * 0.35 && s < 14)) { motivi.set(v.id, 'è mossa o sfocata'); conti.mossa++; }
    else if (l.media < 15 || l.scure > 0.85) { motivi.set(v.id, 'è quasi nera'); conti.nera++; }
    else if (l.media > 245 || l.bruciate > 0.7) { motivi.set(v.id, 'è quasi bianca, bruciata dalla luce'); conti.bianca++; }
    else buone.push(v);
  }
  // I doppioni: stessa forma e stessi colori, a pochi minuti; senza vicinanza nel tempo, uguali quasi in tutto.
  // Tra due quasi uguali resta la più nitida.
  buone.sort((a, b) => a.tempo - b.tempo || a.id - b.id);
  const via = new Set();
  for (let i = 0; i < buone.length; i++) {
    for (let j = i + 1; j < buone.length; j++) {
      const a = buone[i], b = buone[j];
      if (via.has(a.id) && via.has(b.id)) continue;
      const vicine = b.tempo - a.tempo <= 5 * 60 * 1000;
      const d = distanzaImpronte(a.m.impronta, b.m.impronta);
      if (!vicine && d > 2) continue;
      const dc = distanzaColori(a.m.colori, b.m.colori);
      if ((vicine && d <= 10 && dc < 14) || (d <= 2 && dc < 5)) {
        const [peggio, meglio] = a.m.nitidezza >= b.m.nitidezza ? [b, a] : [a, b];
        if (via.has(peggio.id) || via.has(meglio.id)) continue;
        via.add(peggio.id);
        motivi.set(peggio.id, `è quasi uguale a «${meglio.nome}», che è più nitida`);
        conti.doppione++;
      }
    }
  }
  buone = buone.filter((v) => !via.has(v.id));
  if (!buone.length) return { ordine: [], motivi, conti };
  // 2. Quanto vale ogni foto da sola: nitidezza rispetto alle altre, luce, colori vivi
  const valore = new Map(buone.map((v) => {
    const { nitidezza: s, luce: l } = v.m;
    let q = 0.6 + 0.25 * Math.max(-1, Math.min(1, mediana > 0 ? Math.log2(Math.max(s, 0.01) / mediana) : 0));
    if (l.media < 50 || l.scure > 0.5) q -= 0.15;
    else if (l.bruciate > 0.25) q -= 0.1;
    q += Math.min(0.1, vivacita(v.m.colori) / 600);
    return [v.id, Math.max(0.1, q)];
  }));
  // Il racconto: si sceglie ogni volta la foto che vale di più ed è più lontana, nel tempo e nei colori,
  // da quelle già prese. La prima è la migliore di tutte.
  const inizio = buone[0].tempo, fine = buone[buone.length - 1].tempo;
  const passo = Math.max(15 * 60 * 1000, (fine - inizio) / (2 * Math.max(1, finaliste)));
  const distanza = (a, b) => 0.75 * (1 - Math.exp(-Math.abs(a.tempo - b.tempo) / passo))
    + 0.25 * Math.min(1, distanzaColori(a.m.colori, b.m.colori) / 60);
  const lontananza = new Map(buone.map((v) => [v.id, Infinity]));
  const vicina = new Map();
  const prese = [];
  while (prese.length < Math.min(finaliste, buone.length)) {
    let meglio = null, punti = -1;
    for (const v of buone) {
      if (prese.includes(v)) continue;
      const d = lontananza.get(v.id), p = valore.get(v.id) * (d === Infinity ? 1 : d);
      if (p > punti + 1e-12) { punti = p; meglio = v; }
    }
    prese.push(meglio);
    for (const v of buone) {
      const d = distanza(v, meglio);
      if (d < lontananza.get(v.id)) { lontananza.set(v.id, d); vicina.set(v.id, meglio); }
    }
  }
  for (const v of buone) {
    if (prese.includes(v)) continue;
    const s = vicina.get(v.id);
    const stessoMomento = s && Math.abs(s.tempo - v.tempo) <= 3 * 3600 * 1000;
    motivi.set(v.id, stessoMomento ? `di quel momento ho già acceso «${s.nome}»` : 'ho preferito foto di altri momenti');
    conti.momento++;
  }
  return { ordine: prese.map((v) => v.id), motivi, conti, quante: Math.min(quante, prese.length) };
}

// ---- Nella cenere
// Le braci che l'occhio deve guardare: tutte, tranne quelle lasciate spente dal setaccio
function daGuardare() {
  return cenere.braci.filter((b) => b.accesa || !cenere.motivi.has(b.foto.id));
}

async function avviaSetaccio() {
  const giro = ++setaccio.giro;
  setaccio.inCorso = true;
  const elenco = cenere.braci.filter((b) => !b.accesa && !cenere.toccate.has(b.foto.id) && !cenere.spente.has(b.foto.id));
  const tutte = elenco.length;
  occhioStato.textContent = `Il setaccio guarda le braci: 0 su ${tutte}.`;
  for (const b of cenere.braci) mostraSguardoBrace(b);
  let ultimo = 0;
  const misure = await misuraTutte(elenco.map((b) => b.foto), (n) => {
    // la frase cambia al massimo cinque volte al secondo
    const ora = performance.now();
    if (n === tutte || ora - ultimo > 200) { ultimo = ora; if (setaccio.giro === giro) occhioStato.textContent = `Il setaccio guarda le braci: ${n} su ${tutte}.`; }
  }, giro);
  if (setaccio.giro !== giro) return;
  setaccio.inCorso = false;
  // le braci toccate mentre il setaccio guardava restano come le ha lasciate chi usa l'app
  const quante = Math.max(0, MASSIMO_BRACI - braciAccese());
  // Il lavoratore non ha misurato niente: come prima del setaccio, foto sparse lungo tutto il tempo
  if (!misure.size) {
    const sparse = elenco.filter((b) => !cenere.toccate.has(b.foto.id));
    const prese = new Set();
    for (let i = 0; i < Math.min(quante, sparse.length); i++) prese.add(sparse[Math.round(i * (sparse.length - 1) / Math.max(1, quante - 1))]);
    for (const b of prese) b.accesa = true;
    for (const b of cenere.braci) segnaBrace(b);
    ridaiRuoli();
    aggiornaMisura(false);
    misuraAvviso.textContent = `Hai scelto ${cenere.braci.length} foto, ma un collage ne tiene al massimo ${MASSIMO_BRACI}. Ne ho accese ${prese.size}, prese lungo tutto il tempo: le altre aspettano spente.`
      + (fiamma.inAttesa ? ' Quando l\'occhio ha finito, accendo la fiamma.' : '');
    annuncia(misuraAvviso.textContent);
    avviaOcchio();
    return;
  }
  const libere = elenco.filter((b) => !cenere.toccate.has(b.foto.id) && misure.has(b.foto));
  const { ordine, motivi, conti } = setaccia(libere.map((b) => ({ id: b.foto.id, nome: nomeSenzaEstensione(b.foto), tempo: b.foto.data.getTime(), m: misure.get(b.foto) })), { quante, finaliste: quante + RISERVE_SETACCIO });
  setaccio.obiettivo = braciAccese() + Math.min(quante, ordine.length);
  const perId = new Map(cenere.braci.map((b) => [b.foto.id, b]));
  for (const [id, motivo] of motivi) cenere.motivi.set(id, motivo);
  ordine.forEach((id, i) => {
    const b = perId.get(id);
    if (i < quante) { b.accesa = true; b.riserva = false; } else b.riserva = true;
  });
  for (const b of cenere.braci) segnaBrace(b);
  ridaiRuoli();
  aggiornaMisura(false);
  if (!cenere.cadendo) for (const id of ordine.slice(0, quante)) scintille(perId.get(id).tasto, 6);
  const accese = Math.min(quante, ordine.length), riserve = Math.max(0, ordine.length - quante);
  const parti = [];
  if (conti.mossa) parti.push(conti.mossa === 1 ? 'una mossa' : `${conti.mossa} mosse`);
  if (conti.doppione) parti.push(conti.doppione === 1 ? 'una quasi uguale a un\'altra' : `${conti.doppione} quasi uguali ad altre`);
  if (conti.nera) parti.push(conti.nera === 1 ? 'una quasi nera' : `${conti.nera} quasi nere`);
  if (conti.bianca) parti.push(conti.bianca === 1 ? 'una quasi bianca' : `${conti.bianca} quasi bianche`);
  if (conti.momento) parti.push(conti.momento === 1 ? 'una di un momento già raccontato' : `${conti.momento} di momenti già raccontati`);
  const scartate = motivi.size;
  misuraAvviso.textContent = `Hai scelto ${cenere.braci.length} foto: un collage ne tiene al massimo ${MASSIMO_BRACI}. `
    + `Ne ho accese ${accese}, di momenti diversi${scartate ? `; ${scartate === 1 ? 'una è rimasta spenta' : `${scartate} sono rimaste spente`}: ${elenca(parti)}` : ''}.`
    + (fiamma.inAttesa ? ' Quando l\'occhio ha finito, accendo la fiamma.' : '');
  annuncia(`Il setaccio ha scelto ${accese} braci su ${cenere.braci.length}.${riserve ? ` L'occhio guarda loro e ${riserve === 1 ? 'una riserva' : `${riserve} riserve`}.` : ''}`);
  avviaOcchio();
}

// Quando l'occhio ha finito: le riserve prendono il posto delle accese che l'occhio ha spento
function dopoOcchioSetaccio() {
  if (!setaccio.obiettivo) return '';
  const riserve = cenere.braci.filter((b) => b.riserva && !b.accesa && !cenere.toccate.has(b.foto.id))
    .filter((b) => { const g = giudiziOcchio.get(b.foto); return b.valutazione && !g?.mossa && !g?.doppione; })
    .sort((a, b) => b.valutazione.punti - a.valutazione.punti);
  let accese = 0;
  while (braciAccese() < setaccio.obiettivo && riserve.length) {
    const b = riserve.shift();
    b.accesa = true; b.riserva = false;
    accese++;
  }
  for (const b of cenere.braci) {
    if (!b.riserva || b.accesa) continue;
    b.riserva = false;
    if (cenere.toccate.has(b.foto.id)) continue;
    const g = giudiziOcchio.get(b.foto);
    b.spentaDallOcchio = g?.mossa ? 'è mossa o sfocata' : g?.doppione ? `è quasi uguale a «${nomeSenzaEstensione(g.doppione)}», che è più nitida`
      : 'era una riserva, e le braci accese sono andate bene';
  }
  setaccio.obiettivo = 0;
  if (!accese) return '';
  assegnaRuoli();
  return accese === 1 ? 'Al suo posto ho acceso una riserva.' : `Al loro posto ho acceso ${accese} riserve.`;
}

// Una brace lasciata spenta dal setaccio e riaccesa a mano: l'occhio la deve ancora guardare
function riaccesaDalSetaccio(b) {
  if (!cenere.motivi.has(b.foto.id)) return;
  cenere.motivi.delete(b.foto.id);
  if (!setaccio.inCorso && sguardoDi(b.foto) === undefined && !b.sguardoFallito) avviaOcchio();
}

function fermaSetaccio() {
  setaccio.giro++;
  setaccio.inCorso = false;
}
