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

  // ---- Il ritaglio: quale parte della foto entra nella casella, con la parte importante dentro
  const ritaglio = (e, c) => {
    const ac = c.w / c.h, af = e.w / e.h;
    let uw = 1, vh = 1;
    if (ac < af) uw = ac / af; else vh = af / ac;
    const p = e.parte || { x: 0.5 - uw / 2, y: 0.5 - vh / 2, w: uw, h: vh };
    const centra = (lato, inizio, misura) => Math.max(0, Math.min(1 - lato, inizio + misura / 2 - lato / 2));
    // se la parte importante sta tutta dentro, la si tiene con un po' di respiro attorno
    return { x: centra(uw, p.x, p.w), y: centra(vh, p.y, p.h), w: uw, h: vh };
  };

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
