// La gerarchia (tappa 5): ogni foto riceve un punteggio da ciò che ha visto l'occhio.
// Tra le braci accese, la migliore è la protagonista, poche sono comprimarie, le altre fanno il coro.
// «Soffiare forte» (doppio clic, o il tasto P) fa protagonista la brace che si vuole.
// L'app dice sempre perché, con parole semplici.

// Le persone che l'occhio ha visto in una foto: i volti, o le persone intere se sono di più
function personeIn(r) {
  return Math.max(r.volti.length, r.chi.filter((c) => c.cosa === 'person' && c.quanto >= 0.5).length);
}

// Quanto sono vivi i colori, dalla foto ridotta a 8×8 (la misura di Hasler e Süsstrunk)
function vivacita(colori) {
  if (!colori) return 0;
  const rg = [], yb = [];
  for (let i = 0; i < colori.length; i += 3) {
    rg.push(colori[i] - colori[i + 1]);
    yb.push((colori[i] + colori[i + 1]) / 2 - colori[i + 2]);
  }
  const media = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const scarto = (v) => { const m = media(v); return Math.sqrt(media(v.map((x) => (x - m) ** 2))); };
  return Math.hypot(scarto(rg), scarto(yb)) + 0.3 * Math.hypot(media(rg), media(yb));
}

// Il punteggio di una foto, con i suoi pregi e difetti in parole.
// mediana: la nitidezza tipica delle foto scelte, per giudicare questa rispetto alle altre.
function valutaFoto(r, giudizio, mediana, nomeDi) {
  const pregi = [], difetti = [];
  if (!r) return { punti: 30, pregi, difetti };
  let punti = 50;
  const persone = personeIn(r);
  if (persone) {
    punti += persone === 1 ? 12 : persone <= 6 ? 18 : 14;
    pregi.push(persone === 1 ? 'una persona' : persone <= 6 ? `${NUMERI[persone]} persone` : 'tante persone');
  }
  const volto = Math.max(0, ...r.volti.map((v) => Math.sqrt(v.w * v.h)));
  if (volto >= 0.15) { punti += Math.min(12, volto * 40); pregi.push(r.volti.length > 1 ? 'volti in primo piano' : 'un volto in primo piano'); }
  // Il tema, se l'occhio lo riconosce con sicurezza
  const vede = cheCosaVede(r).filter((p) => !/person/.test(p));
  if (vede.length) { punti += 6; pregi.push(vede[0]); }
  // Nitidezza: rispetto alle altre foto
  const rapporto = mediana > 0 ? Math.log2(Math.max(r.nitidezza, 0.01) / mediana) : 0;
  punti += 10 * Math.max(-1, Math.min(1, rapporto));
  if (giudizio?.mossa) { punti -= 30; difetti.push('è mossa'); }
  else if (rapporto > -0.4) pregi.push('nitida');
  // Luce
  if (r.luce.media < 50 || r.luce.scure > 0.5) { punti -= 12; difetti.push('è scura'); }
  else if (r.luce.bruciate > 0.25) { punti -= 8; difetti.push('ha troppa luce'); }
  else if (r.luce.media >= 70 && r.luce.media <= 200) { punti += 3; pregi.push('ben illuminata'); }
  // Colori vivi
  const vivi = vivacita(r.colori);
  punti += Math.min(6, vivi / 12);
  if (vivi >= 60) pregi.push('colori vivi');
  // Tra due quasi uguali conta solo la migliore
  if (giudizio?.doppione) { punti -= 25; difetti.push(`è quasi uguale a «${nomeDi(giudizio.doppione)}», che è più nitida`); }
  return { punti: Math.round(punti * 10) / 10, pregi, difetti };
}

// Quante comprimarie, secondo quante braci sono accese
function quanteComprimarie(n) {
  if (n <= 2) return 0;
  if (n <= 4) return 1;
  if (n <= 9) return 2;
  return 3;
}

// Assegna i ruoli alle braci accese. Senza lo sguardo dell'occhio non c'è gerarchia,
// a meno che una protagonista non l'abbia scelta chi usa l'app.
function assegnaRuoli() {
  const accese = cenere.braci.filter((b) => b.accesa);
  for (const b of cenere.braci) b.ruolo = null;
  const scelta = accese.find((b) => b.foto.id === cenere.protagonista);
  const pronte = daGuardare().every((b) => b.valutazione);
  if (!pronte) { if (scelta) scelta.ruolo = 'protagonista'; return; }
  const ordine = [...accese].sort((a, b) => b.valutazione.punti - a.valutazione.punti || a.foto.data - b.foto.data);
  const protagonista = scelta || ordine[0];
  if (!protagonista) return;
  protagonista.ruolo = 'protagonista';
  const altre = ordine.filter((b) => b !== protagonista);
  altre.forEach((b, i) => { b.ruolo = i < quanteComprimarie(accese.length) ? 'comprimaria' : 'coro'; });
}

// Valuta tutte le braci, quando l'occhio le ha guardate
function valutaBraci() {
  const nitide = cenere.braci.map((b) => sguardoDi(b.foto)?.nitidezza).filter((v) => v !== undefined).sort((a, b) => a - b);
  const mediana = nitide.length ? nitide[Math.floor(nitide.length / 2)] : 0;
  for (const b of cenere.braci) {
    const r = sguardoDi(b.foto);
    b.valutazione = r === undefined && !b.sguardoFallito ? null : valutaFoto(r, giudiziOcchio.get(b.foto), mediana, nomeSenzaEstensione);
  }
}

// Il perché, in parole semplici
function perche(b) {
  const v = b.valutazione;
  const scelta = b.foto.id === cenere.protagonista;
  if (!b.accesa) {
    if (b.spentaDallOcchio) return `L'ho spenta perché ${b.spentaDallOcchio}. Se la vuoi, riaccendila.`;
    if (cenere.motivi.has(b.foto.id)) return `Il setaccio l'ha lasciata spenta: ${cenere.motivi.get(b.foto.id)}. Se la vuoi, riaccendila.`;
    if (b.riserva) return 'È una riserva: se l\'occhio spegne una delle accese, al suo posto accendo una riserva.';
    return 'È spenta: non entrerà nel collage.';
  }
  const pregi = v?.pregi.length ? elenca(v.pregi.slice(0, 3)) : '';
  if (b.ruolo === 'protagonista') {
    if (scelta) return 'È la protagonista: l\'hai scelta tu.';
    return `È la protagonista${pregi ? `: ${pregi}` : ''}.`;
  }
  if (b.ruolo === 'comprimaria') return `È una comprimaria${pregi ? `: ${pregi}` : ''}.`;
  if (b.ruolo === 'coro') {
    const difetti = v?.difetti.length ? elenca(v.difetti) : '';
    return `Fa parte del coro${difetti ? `: ${difetti}` : ''}.`;
  }
  return '';
}

// Quando l'occhio ha finito: spegne le foto mosse e i doppioni peggiori, se nessuno le ha toccate,
// poi dà i ruoli. Torna il riassunto in parole.
function concludiOcchio() {
  valutaBraci();
  const spente = { mossa: 0, doppione: 0 };
  for (const b of cenere.braci) {
    if (!b.accesa || cenere.toccate.has(b.foto.id) || cenere.giudicate.has(b.foto.id)) continue;
    const g = giudiziOcchio.get(b.foto);
    let motivo = null;
    if (g?.mossa) { motivo = 'è mossa o sfocata'; spente.mossa++; }
    else if (g?.doppione) { motivo = `è quasi uguale a «${nomeSenzaEstensione(g.doppione)}», che è più nitida`; spente.doppione++; }
    if (!motivo) continue;
    b.accesa = false;
    b.spentaDallOcchio = motivo;
    segnaBrace(b);
  }
  for (const b of cenere.braci) cenere.giudicate.add(b.foto.id);
  assegnaRuoli();
  const parti = [];
  const n = spente.mossa + spente.doppione;
  if (n) {
    const motivi = [];
    if (spente.mossa) motivi.push(spente.mossa === 1 ? 'una mossa' : `${spente.mossa} mosse`);
    if (spente.doppione) motivi.push(spente.doppione === 1 ? 'una quasi uguale a un\'altra più nitida' : `${spente.doppione} quasi uguali ad altre più nitide`);
    parti.push(`Ho spento ${n === 1 ? 'una brace' : `${n} braci`}: ${elenca(motivi)}.`);
  }
  const p = cenere.braci.find((b) => b.ruolo === 'protagonista');
  if (p) parti.push(`La protagonista è «${nomeSenzaEstensione(p.foto)}».`);
  return parti.join(' ');
}
