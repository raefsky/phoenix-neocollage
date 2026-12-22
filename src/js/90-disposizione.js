// La disposizione (tappa 6): le foto riempiono tutto il foglio, senza righe e colonne.
// Il foglio si taglia in due, poi ogni parte ancora in due, e così via, finché ogni foto ha il suo posto.
// Ogni foto tiene le sue proporzioni: se il posto ha un'altra forma, la foto si ritaglia,
// ma la parte importante (i volti, il soggetto) resta intera.
// Fra tanti modi di tagliare, l'app cerca quello che segue meglio le regole del racconto:
// la protagonista su un punto forte, gli sguardi verso l'interno, le foto dello stesso giorno vicine,
// i colori simili accanto, le foto calme fra quelle ricche, il peso ben distribuito.
// Ogni collage nasce da un seme: con lo stesso seme torna uguale.

// Quanta parte del foglio va alla protagonista, secondo quante foto ci sono
function quotaProtagonista(n) {
  if (n <= 1) return 1;
  if (n === 2) return 0.6;
  if (n === 3) return 0.45;
  if (n <= 6) return 0.36;
  return 0.3;
}
const PESO_RUOLO = { protagonista: 3, comprimaria: 2, coro: 1 };

// Un generatore di numeri a caso che dipende solo dal seme
function generatore(seme) {
  let s = seme >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Il ritaglio: quale parte della foto entra nella casella (c, in misure vere), con la parte importante dentro
function ritaglioFoto(e, c) {
  const ac = c.w / c.h, af = e.w / e.h;
  let uw = 1, vh = 1;
  if (ac < af) uw = ac / af; else vh = af / ac;
  const p = e.parte || { x: 0.5 - uw / 2, y: 0.5 - vh / 2, w: uw, h: vh };
  const centra = (lato, inizio, misura) => Math.max(0, Math.min(1 - lato, inizio + misura / 2 - lato / 2));
  // se la parte importante sta tutta dentro, la si tiene con un po' di respiro attorno
  return { x: centra(uw, p.x, p.w), y: centra(vh, p.y, p.h), w: uw, h: vh };
}

// elementi: [{ id, w, h, ruolo, parte, sguardo, giorno, colore, ricchezza }]
//   parte: la parte importante {x, y, w, h} in frazioni della foto, o null;
//   parteForte: se la parte importante sono persone o animali, che non si tagliano mai
//   sguardo: verso dove guarda il volto più grande (+1 destra, -1 sinistra, 0 di fronte), e dove sta
//   ricchezza: da 0 (foto calma: cielo, mare, prato) a 1 (foto piena di cose)
// Torna le tessere: dove sta ogni foto sul foglio (in frazioni del foglio) e quale parte della foto si vede.
//   tempo: quando è stata scattata (in millisecondi), per l'ordine «seguendo il tempo»
// ordine: 'libero', oppure 'tempo': le foto più vecchie a sinistra, le più nuove a destra
function componiCollage(elementi, { proporzione = 1.5, seme = 1, giri = 14000, ordine = 'libero' } = {}) {
  const n = elementi.length;
  if (!n) return { tessere: [], costo: 0 };
  const caso = generatore(seme);
  const A = proporzione; // il foglio è largo A e alto 1
  // Le superfici: la protagonista la sua quota, le comprimarie il doppio del coro
  const quota = quotaProtagonista(n);
  const pesi = elementi.map((e) => (e.ruolo === 'comprimaria' ? 2 : 1));
  const iP = Math.max(0, elementi.findIndex((e) => e.ruolo === 'protagonista'));
  const resto = pesi.reduce((s, p, i) => (i === iP ? s : s + p), 0) || 1;
  const area = elementi.map((e, i) => A * (i === iP ? quota : (1 - quota) * pesi[i] / resto));

  // ---- L'albero dei tagli: una foglia è una foto; un nodo taglia in verticale ('v') o in orizzontale ('o')
  const nuovoAlbero = (indici) => {
    if (indici.length === 1) return { foto: indici[0] };
    const k = 1 + Math.floor(caso() * (indici.length - 1));
    return { taglio: caso() < 0.5 ? 'v' : 'o', a: nuovoAlbero(indici.slice(0, k)), b: nuovoAlbero(indici.slice(k)) };
  };
  const mescolati = elementi.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [mescolati[i], mescolati[j]] = [mescolati[j], mescolati[i]]; }
  let albero = nuovoAlbero(mescolati);

  const superficie = (nodo) => (nodo.foto !== undefined ? area[nodo.foto] : (nodo.s = superficie(nodo.a) + superficie(nodo.b)));
  const caselle = new Array(n);
  const disponi = (nodo, x, y, w, h) => {
    if (nodo.foto !== undefined) { caselle[nodo.foto] = { x, y, w, h }; return; }
    const sa = nodo.a.foto !== undefined ? area[nodo.a.foto] : nodo.a.s;
    const f = sa / nodo.s;
    if (nodo.taglio === 'v') { disponi(nodo.a, x, y, w * f, h); disponi(nodo.b, x + w * f, y, w * (1 - f), h); }
    else { disponi(nodo.a, x, y, w, h * f); disponi(nodo.b, x, y + h * f, w, h * (1 - f)); }
  };
  const nodi = (nodo, elenco = []) => { elenco.push(nodo); if (nodo.foto === undefined) { nodi(nodo.a, elenco); nodi(nodo.b, elenco); } return elenco; };

  const ritaglio = ritaglioFoto;

  // ---- Il costo: più è basso, meglio la disposizione segue le regole
  const terzi = [[A / 3, 1 / 3], [2 * A / 3, 1 / 3], [A / 3, 2 / 3], [2 * A / 3, 2 / 3]];
  // Perché ogni collage nasca diverso: ogni seme preferisce un punto forte, e pesa le regole un po' a modo suo
  const preferito = Math.floor(caso() * 4);
  const estro = () => 0.75 + 0.5 * caso();
  const regole = { giorni: 1.6 * estro(), colori: 1.2 * estro(), pieni: 1.4 * estro(), equilibrio: 3 * estro() };
  const costo = (dettagli = false) => {
    superficie(albero);
    disponi(albero, 0, 0, A, 1);
    let c = 0;
    const voci = dettagli ? elementi.map(() => ({})) : null;
    let mx = 0, my = 0, massa = 0;
    for (let i = 0; i < n; i++) {
      const e = elementi[i], k = caselle[i], peso = PESO_RUOLO[e.ruolo] || 1;
      const t = ritaglio(e, k);
      const tenuto = t.w * t.h;
      c += 2.2 * peso * (1 - tenuto);
      // la parte importante non si taglia mai
      if (e.parte) {
        const fuori = Math.max(0, e.parte.w - t.w) + Math.max(0, e.parte.h - t.h);
        c += e.parteForte ? 40 * fuori + (fuori > 0 ? 8 : 0) : 8 * fuori;
        if (voci) voci[i].parteIntera = fuori === 0;
      }
      if (voci) { voci[i].tenuto = tenuto; voci[i].taglio = t; }
      // la protagonista su un punto forte: il centro della sua parte importante vicino a un terzo
      const p = e.parte || { x: 0, y: 0, w: 1, h: 1 };
      const cx = k.x + ((p.x + p.w / 2 - t.x) / t.w) * k.w, cy = k.y + ((p.y + p.h / 2 - t.y) / t.h) * k.h;
      if (i === iP && n > 2) {
        const d = Math.min(...terzi.map(([x, y]) => Math.hypot(x - cx, y - cy)));
        const dp = Math.hypot(terzi[preferito][0] - cx, terzi[preferito][1] - cy);
        c += 8 * Math.min(dp, d + 0.06);
        if (voci) voci[i].puntoForte = d < 0.12;
      }
      // lo sguardo verso l'interno: chi guarda a destra sta a sinistra, e viceversa
      if (e.sguardo) {
        const fx = (k.x + ((e.sguardo.x - t.x) / t.w) * k.w) / A;
        const male = e.sguardo.verso > 0 ? Math.max(0, fx - 0.42) : Math.max(0, 0.58 - fx);
        c += 4 * peso * male;
        if (voci) voci[i].sguardoDentro = male === 0;
      }
      // il peso visivo, per l'equilibrio
      const m = k.w * k.h * (0.4 + e.ricchezza);
      mx += m * (k.x + k.w / 2); my += m * (k.y + k.h / 2); massa += m;
    }
    c += regole.equilibrio * Math.max(0, Math.hypot(mx / massa - A / 2, my / massa - 0.5) - 0.04);
    // I vicini: chi tocca chi, e per quanto
    let lungo = 0, giorni = 0, colori = 0, pieni = 0;
    for (let i = 0; i < n; i++) {
      const a = caselle[i];
      for (let j = i + 1; j < n; j++) {
        const b = caselle[j];
        let l = 0;
        if (Math.abs(a.x + a.w - b.x) < 1e-9 || Math.abs(b.x + b.w - a.x) < 1e-9) l = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        else if (Math.abs(a.y + a.h - b.y) < 1e-9 || Math.abs(b.y + b.h - a.y) < 1e-9) l = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        if (l <= 1e-6) continue;
        const ea = elementi[i], eb = elementi[j];
        const dc = Math.hypot(ea.colore[0] - eb.colore[0], ea.colore[1] - eb.colore[1], ea.colore[2] - eb.colore[2]) / 441;
        lungo += l;
        if (ea.giorno !== eb.giorno) giorni += l;
        colori += l * dc;
        pieni += l * ea.ricchezza * eb.ricchezza;
        if (voci) { voci[i].vicine = voci[i].vicine || []; voci[j].vicine = voci[j].vicine || []; voci[i].vicine.push({ j, dc }); voci[j].vicine.push({ j: i, dc }); }
      }
    }
    if (lungo > 0) c += (regole.giorni * giorni + regole.colori * colori + regole.pieni * pieni) / lungo;
    // Seguendo il tempo: chi viene dopo non sta a sinistra di chi viene prima, né sopra di lui nella stessa colonna
    if (ordine === 'tempo') {
      let fuori = 0;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          if (!(elementi[i].tempo < elementi[j].tempo)) continue;
          const a = caselle[i], b = caselle[j];
          if (b.x + b.w <= a.x + 1e-9) fuori += 1 + (a.x - b.x - b.w) / A;
          else if (a.x + a.w > b.x + 1e-9 && b.y + b.h <= a.y + 1e-9) fuori += 0.5;
        }
      }
      c += 14 * fuori / Math.max(1, n - 1);
    }
    return dettagli ? { c, voci } : c;
  };

  // ---- La ricerca: piccoli cambiamenti, tenuti se migliorano (e qualche volta anche se no, all'inizio)
  const copia = (nodo) => (nodo.foto !== undefined ? { foto: nodo.foto } : { taglio: nodo.taglio, a: copia(nodo.a), b: copia(nodo.b) });
  let attuale = costo(), meglio = copia(albero), costoMeglio = attuale;
  const interni = () => nodi(albero).filter((x) => x.foto === undefined);
  for (let g = 0; g < giri && n > 1; g++) {
    const temperatura = 0.6 * (1 - g / giri) + 0.002;
    const prima = copia(albero);
    const tipo = caso();
    if (tipo < 0.35) {
      // due foto si scambiano il posto
      const foglie = nodi(albero).filter((x) => x.foto !== undefined);
      const a = foglie[Math.floor(caso() * foglie.length)], b = foglie[Math.floor(caso() * foglie.length)];
      [a.foto, b.foto] = [b.foto, a.foto];
    } else if (tipo < 0.6) {
      const x = interni(); const k = x[Math.floor(caso() * x.length)];
      k.taglio = k.taglio === 'v' ? 'o' : 'v';
    } else if (tipo < 0.75) {
      const x = interni(); const k = x[Math.floor(caso() * x.length)];
      [k.a, k.b] = [k.b, k.a];
    } else if (n > 2) {
      // una foto si sposta accanto a un'altra parte del foglio
      const tutti = nodi(albero);
      const foglie = tutti.filter((x) => x.foto !== undefined);
      const via = foglie[Math.floor(caso() * foglie.length)];
      const padre = tutti.find((x) => x.a === via || x.b === via);
      const fratello = padre.a === via ? padre.b : padre.a;
      Object.keys(padre).forEach((k) => delete padre[k]);
      Object.assign(padre, fratello.foto !== undefined ? { foto: fratello.foto } : { taglio: fratello.taglio, a: fratello.a, b: fratello.b });
      const resto = nodi(albero);
      const dove = resto[Math.floor(caso() * resto.length)];
      const vecchio = dove.foto !== undefined ? { foto: dove.foto } : { taglio: dove.taglio, a: dove.a, b: dove.b };
      Object.keys(dove).forEach((k) => delete dove[k]);
      const prima2 = caso() < 0.5;
      Object.assign(dove, { taglio: caso() < 0.5 ? 'v' : 'o', a: prima2 ? { foto: via.foto } : vecchio, b: prima2 ? vecchio : { foto: via.foto } });
    }
    const nuovo = costo();
    if (nuovo <= attuale || caso() < Math.exp((attuale - nuovo) / temperatura)) {
      attuale = nuovo;
      if (nuovo < costoMeglio) { costoMeglio = nuovo; meglio = copia(albero); }
    } else albero = prima;
  }
  albero = meglio;
  const { c, voci } = costo(true);
  const tessere = elementi.map((e, i) => ({
    id: e.id,
    x: caselle[i].x / A, y: caselle[i].y, w: caselle[i].w / A, h: caselle[i].h,
    taglio: voci[i].taglio,
    motivi: { ...voci[i], vicine: (voci[i].vicine || []).map((v) => ({ id: elementi[v.j].id, stessoGiorno: elementi[v.j].giorno === e.giorno, colori: v.dc, ricchezza: elementi[v.j].ricchezza })) },
  }));
  return { tessere, costo: c, seme };
}


// ---- La bottega (B1): il fermaglio, togli e rimetti.
// Un collage è sempre fatto di tagli: il foglio in due, ogni parte in due, e così via.
// Dalle tessere si ritrovano i tagli (l'albero); togliere una foto lascia il suo posto alla vicina,
// rimetterla divide in due il posto più grande; il fermaglio tiene i tagli attorno alle foto ferme e rifà solo il resto.

// I tagli, ritrovati dalle tessere (in frazioni del foglio). Torna null se le tessere non vengono da tagli.
function alberoDaTessere(tessere) {
  const eps = 1e-6;
  const giu = (elenco, box) => {
    if (elenco.length === 1) return { foto: elenco[0].id };
    for (const [taglio, pos, lato, x, w] of [['v', 'x', 'w', box.x, box.w], ['o', 'y', 'h', box.y, box.h]]) {
      const tagli = [...new Set(elenco.map((t) => t[pos] + t[lato]))].filter((c) => c > x + eps && c < x + w - eps).sort((a, b) => a - b);
      for (const c of tagli) {
        if (!elenco.every((t) => t[pos] + t[lato] <= c + eps || t[pos] >= c - eps)) continue;
        const a = elenco.filter((t) => t[pos] + t[lato] <= c + eps), b = elenco.filter((t) => t[pos] >= c - eps);
        const f = (c - x) / w;
        const boxA = taglio === 'v' ? { ...box, w: box.w * f } : { ...box, h: box.h * f };
        const boxB = taglio === 'v' ? { ...box, x: c, w: box.w * (1 - f) } : { ...box, y: c, h: box.h * (1 - f) };
        const na = giu(a, boxA), nb = giu(b, boxB);
        if (!na || !nb) return null;
        return { taglio, f, a: na, b: nb };
      }
    }
    return null;
  };
  return tessere.length ? giu(tessere, { x: 0, y: 0, w: 1, h: 1 }) : null;
}

// Dove sta ogni foto, seguendo i tagli: Map id → { x, y, w, h } in frazioni del foglio
function disponiAlbero(albero, box = { x: 0, y: 0, w: 1, h: 1 }, posti = new Map()) {
  if (albero.foto !== undefined) { posti.set(albero.foto, box); return posti; }
  const f = albero.f;
  if (albero.taglio === 'v') {
    disponiAlbero(albero.a, { ...box, w: box.w * f }, posti);
    disponiAlbero(albero.b, { ...box, x: box.x + box.w * f, w: box.w * (1 - f) }, posti);
  } else {
    disponiAlbero(albero.a, { ...box, h: box.h * f }, posti);
    disponiAlbero(albero.b, { ...box, y: box.y + box.h * f, h: box.h * (1 - f) }, posti);
  }
  return posti;
}

// Perché ogni foto sta lì, per le tessere sistemate a mano: le stesse voci che dà la disposizione
function motiviDi(elementi, posti, A) {
  const terzi = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]];
  const voci = new Map();
  for (const e of elementi) {
    const k = posti.get(e.id), t = ritaglioFoto(e, { w: k.w * A, h: k.h });
    const v = { tenuto: t.w * t.h, taglio: t, vicine: [] };
    if (e.parte) v.parteIntera = Math.max(0, e.parte.w - t.w) + Math.max(0, e.parte.h - t.h) === 0;
    const p = e.parte || { x: 0, y: 0, w: 1, h: 1 };
    const cx = k.x + ((p.x + p.w / 2 - t.x) / t.w) * k.w, cy = k.y + ((p.y + p.h / 2 - t.y) / t.h) * k.h;
    if (e.ruolo === 'protagonista') v.puntoForte = Math.min(...terzi.map(([x, y]) => Math.hypot((x - cx) * A, y - cy))) < 0.12;
    if (e.sguardo) { const fx = k.x + ((e.sguardo.x - t.x) / t.w) * k.w; v.sguardoDentro = e.sguardo.verso > 0 ? fx <= 0.42 : fx >= 0.58; }
    voci.set(e.id, v);
  }
  const eps = 1e-6;
  for (const ea of elementi) {
    for (const eb of elementi) {
      if (ea === eb) continue;
      const a = posti.get(ea.id), b = posti.get(eb.id);
      let l = 0;
      if (Math.abs(a.x + a.w - b.x) < eps || Math.abs(b.x + b.w - a.x) < eps) l = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      else if (Math.abs(a.y + a.h - b.y) < eps || Math.abs(b.y + b.h - a.y) < eps) l = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      if (l <= eps) continue;
      const dc = Math.hypot(ea.colore[0] - eb.colore[0], ea.colore[1] - eb.colore[1], ea.colore[2] - eb.colore[2]) / 441;
      voci.get(ea.id).vicine.push({ id: eb.id, stessoGiorno: ea.giorno === eb.giorno, colori: dc, ricchezza: eb.ricchezza });
    }
  }
  return voci;
}

// Le tessere da un albero: ogni foto al suo posto, con il suo ritaglio e il perché
function tessereDaAlbero(albero, elementi, A) {
  const posti = disponiAlbero(albero), voci = motiviDi(elementi, posti, A);
  return elementi.map((e) => { const k = posti.get(e.id), v = voci.get(e.id); return { id: e.id, x: k.x, y: k.y, w: k.w, h: k.h, taglio: v.taglio, motivi: v }; });
}

// Togliere una foto: il suo posto va alla vicina con cui era stata tagliata
function senzaFoglia(albero, id) {
  if (albero.foto !== undefined) return albero.foto === id ? null : albero;
  const a = senzaFoglia(albero.a, id), b = senzaFoglia(albero.b, id);
  if (!a) return b;
  if (!b) return a;
  return { ...albero, a, b };
}

// Rimettere una foto: divide in due il posto più grande fra quelli non fermi, lungo il lato lungo
function conFoglia(albero, id, fermi, A) {
  const posti = disponiAlbero(albero);
  let scelta = null, grande = -1;
  for (const [k, p] of posti) if (!fermi.has(k) && p.w * p.h > grande) { grande = p.w * p.h; scelta = k; }
  if (scelta === null) for (const [k, p] of posti) if (p.w * p.h > grande) { grande = p.w * p.h; scelta = k; }
  const largo = posti.get(scelta).w * A >= posti.get(scelta).h;
  const giu = (nodo) => {
    if (nodo.foto !== undefined) return nodo.foto === scelta ? { taglio: largo ? 'v' : 'o', f: 0.5, a: { foto: scelta }, b: { foto: id } } : nodo;
    return { ...nodo, a: giu(nodo.a), b: giu(nodo.b) };
  };
  return giu(albero);
}

// Un collage nuovo che tiene ferme alcune foto: i tagli attorno a loro restano, il resto del foglio si rifà.
// vecchie: le tessere di prima; fermi: Set di id. Torna { tessere, seme }.
function componiConFermi(elementi, regole, vecchie, fermi) {
  const ids = new Set(elementi.map((e) => e.id));
  const ferme = new Set([...fermi].filter((id) => ids.has(id) && vecchie.some((t) => t.id === id)));
  const albero = ferme.size && ferme.size < elementi.length ? alberoDaTessere(vecchie) : null;
  if (!albero) return componiCollage(elementi, regole);
  const A = regole.proporzione;
  // lo scheletro: i tagli che portano alle foto ferme; tutto il resto diventa un posto libero
  const contiene = (n) => (n.foto !== undefined ? ferme.has(n.foto) : contiene(n.a) || contiene(n.b));
  const scheletro = (n) => {
    if (!contiene(n)) return { libero: true };
    if (n.foto !== undefined) return { foto: n.foto };
    return { taglio: n.taglio, f: n.f, a: scheletro(n.a), b: scheletro(n.b) };
  };
  let s = scheletro(albero);
  const liberi = (n, box, elenco = []) => {
    if (n.libero) { n.box = box; elenco.push(n); return elenco; }
    if (n.foto !== undefined) return elenco;
    const f = n.f;
    if (n.taglio === 'v') { liberi(n.a, { ...box, w: box.w * f }, elenco); liberi(n.b, { ...box, x: box.x + box.w * f, w: box.w * (1 - f) }, elenco); }
    else { liberi(n.a, { ...box, h: box.h * f }, elenco); liberi(n.b, { ...box, y: box.y + box.h * f, h: box.h * (1 - f) }, elenco); }
    return elenco;
  };
  const caso = generatore(regole.seme ^ 0x5bd1e995);
  const sciolte = elementi.filter((e) => !ferme.has(e.id));
  // quanto foglio vorrebbe ogni foto libera: la protagonista di più, le comprimarie il doppio del coro
  const voglia = (e) => (e.ruolo === 'protagonista' ? 3 : e.ruolo === 'comprimaria' ? 2 : 1) * (0.9 + 0.2 * caso());
  let posti = liberi(s, { x: 0, y: 0, w: 1, h: 1 });
  // se le foto libere sono meno dei posti, i posti più piccoli si chiudono: la loro vicina si allarga
  while (posti.length > sciolte.length) {
    const piccolo = posti.reduce((m, p) => (p.box.w * p.box.h < m.box.w * m.box.h ? p : m));
    const chiudi = (n) => {
      if (n.foto !== undefined || n.libero) return n;
      if (n.a === piccolo) return n.b;
      if (n.b === piccolo) return n.a;
      return { ...n, a: chiudi(n.a), b: chiudi(n.b) };
    };
    s = chiudi(s);
    posti = liberi(s, { x: 0, y: 0, w: 1, h: 1 });
  }
  // le foto libere nei posti: prima una per posto (le più grandi nei posti più grandi), poi dove manca più foglio
  const ordinate = sciolte.map((e) => ({ e, v: voglia(e) })).sort((a, b) => b.v - a.v);
  const totV = ordinate.reduce((a, x) => a + x.v, 0), totA = posti.reduce((a, p) => a + p.box.w * p.box.h, 0);
  const perArea = [...posti].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);
  for (const p of posti) { p.foto = []; p.v = 0; }
  ordinate.forEach((x, k) => {
    const p = k < perArea.length ? perArea[k]
      : posti.reduce((m, q) => ((q.box.w * q.box.h) / totA - q.v / totV > (m.box.w * m.box.h) / totA - m.v / totV ? q : m));
    p.foto.push(x.e); p.v += x.v;
  });
  // ogni posto libero si compone da sé, con le stesse regole, e si rimette nel foglio
  const tessere = [];
  posti.forEach((p, k) => {
    const sotto = componiCollage(p.foto, { ...regole, proporzione: (p.box.w * A) / p.box.h, seme: (regole.seme + Math.imul(k + 1, 0x9e3779b1)) >>> 0, giri: Math.max(2000, Math.round((regole.giri || 14000) * p.foto.length / elementi.length)) });
    for (const t of sotto.tessere) tessere.push({ id: t.id, x: p.box.x + t.x * p.box.w, y: p.box.y + t.y * p.box.h, w: t.w * p.box.w, h: t.h * p.box.h });
  });
  for (const [id, box] of disponiAlbero(albero)) if (ferme.has(id)) tessere.push({ id, ...box });
  // i tagli di tutto il foglio, per il perché e per i ritocchi che verranno
  const tutto = alberoDaTessere(tessere);
  return { tessere: tutto ? tessereDaAlbero(tutto, elementi, A) : tessere, seme: regole.seme, costo: 0 };
}

// ---- La bottega (B2): spostare e ingrandire a mano.
// Spostare scambia due foto nei loro posti; ingrandire sposta un taglio, così una foto cresce e la vicina si stringe.

// Due foto si scambiano il posto
function scambiaFoglie(albero, a, b) {
  if (albero.foto !== undefined) return { foto: albero.foto === a ? b : albero.foto === b ? a : albero.foto };
  return { ...albero, a: scambiaFoglie(albero.a, a, b), b: scambiaFoglie(albero.b, a, b) };
}

const fotoSotto = (n, elenco = []) => { if (n.foto !== undefined) elenco.push(n.foto); else { fotoSotto(n.a, elenco); fotoSotto(n.b, elenco); } return elenco; };

// Tutti i tagli, con il loro riquadro e la linea (in frazioni del foglio)
function tagliDi(albero, box = { x: 0, y: 0, w: 1, h: 1 }, elenco = []) {
  if (albero.foto !== undefined) return elenco;
  const f = albero.f;
  elenco.push({ nodo: albero, box });
  if (albero.taglio === 'v') {
    tagliDi(albero.a, { ...box, w: box.w * f }, elenco);
    tagliDi(albero.b, { ...box, x: box.x + box.w * f, w: box.w * (1 - f) }, elenco);
  } else {
    tagliDi(albero.a, { ...box, h: box.h * f }, elenco);
    tagliDi(albero.b, { ...box, y: box.y + box.h * f, h: box.h * (1 - f) }, elenco);
  }
  return elenco;
}

// Come sta ogni foto in un albero: grande abbastanza, e con la parte importante intera?
const LATO_MINIMO = 0.12; // in frazioni dell'altezza del foglio
function statoFoto(albero, elementi, A) {
  const posti = disponiAlbero(albero), stato = new Map();
  for (const e of elementi) {
    const k = posti.get(e.id), t = ritaglioFoto(e, { w: k.w * A, h: k.h });
    stato.set(e.id, { lato: Math.min(k.w * A, k.h), intera: !e.parte || (e.parte.w <= t.w + 1e-9 && e.parte.h <= t.h + 1e-9) });
  }
  return stato;
}
// Un albero va bene se nessuna foto diventa troppo piccola e nessuna perde la parte importante che aveva intera
function alberoValido(albero, elementi, A, prima) {
  for (const [id, s] of statoFoto(albero, elementi, A)) {
    const p = prima.get(id);
    if (s.lato < Math.min(LATO_MINIMO, p.lato) - 1e-9) return false;
    if (p.intera && !s.intera) return false;
  }
  return true;
}

// Fin dove si può spostare un taglio: [minimo, massimo] di f, partendo da dove sta ora
function limitiTaglio(albero, nodo, elementi, A) {
  const prima = statoFoto(albero, elementi, A), f0 = nodo.f, passo = 0.004;
  const prova = (f) => { nodo.f = f; const ok = alberoValido(albero, elementi, A, prima); nodo.f = f0; return ok; };
  let lo = f0, hi = f0;
  while (lo - passo > 0.02 && prova(lo - passo)) lo -= passo;
  while (hi + passo < 0.98 && prova(hi + passo)) hi += passo;
  return [lo, hi];
}

// Una foto più grande (verso = 1) o più piccola (verso = -1): si sposta il taglio più vicino che si può spostare.
// I tagli sopra le foto ferme non si toccano. Torna il nuovo albero, oppure null se non si può.
function cresciFoto(albero, id, verso, elementi, A, fermi) {
  const copia = JSON.parse(JSON.stringify(albero));
  const strada = [];
  const cerca = (n) => {
    if (n.foto !== undefined) return n.foto === id;
    if (cerca(n.a)) { strada.push({ n, lato: 'a' }); return true; }
    if (cerca(n.b)) { strada.push({ n, lato: 'b' }); return true; }
    return false;
  };
  if (!cerca(copia)) return null;
  for (const { n, lato } of strada) {
    if (fotoSotto(n).some((k) => fermi.has(k))) continue;
    const [lo, hi] = limitiTaglio(copia, n, elementi, A);
    const su = (lato === 'a') === (verso > 0); // f cresce?
    const meta = su ? Math.min(hi, n.f + 0.06) : Math.max(lo, n.f - 0.06);
    if (Math.abs(meta - n.f) < 0.003) continue;
    n.f = meta;
    return copia;
  }
  return null;
}
