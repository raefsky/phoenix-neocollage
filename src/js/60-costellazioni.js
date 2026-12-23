// Le costellazioni: le foto si raccolgono per giornata (decisione N5: il nome viene dalla data).
// Una giornata con troppe foto si divide dove passa più tempo tra uno scatto e l'altro;
// giornate vicine con poche foto si uniscono. Dentro una costellazione le stelle si ordinano per colore.
const MASSIMO_COSTELLAZIONE = 20;
const MINIMO_COSTELLAZIONE = 3;
// Oltre questa misura una giornata si divide anche senza pause lunghe: una festa di trecento foto
// farebbe una costellazione così fitta che le stelle non si potrebbero più scegliere una per una.
const MASSIMO_SENZA_PAUSE = 30;
const ORA = 3600 * 1000;
const GIORNO = 24 * ORA;

const chiaveGiorno = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const inizioGiorno = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function raccogliCostellazioni(foto) {
  const ordinate = [...foto].sort((a, b) => a.data - b.data);
  // 1. Per giornata
  let gruppi = [];
  for (const f of ordinate) {
    const ultimo = gruppi[gruppi.length - 1];
    if (ultimo && chiaveGiorno(ultimo[0].data) === chiaveGiorno(f.data)) ultimo.push(f); else gruppi.push([f]);
  }
  // 2. Una giornata troppo piena si divide dove c'è la pausa più lunga, se dura almeno un'ora
  const divisi = [];
  const dividi = (g) => {
    if (g.length <= MASSIMO_COSTELLAZIONE) { divisi.push(g); return; }
    let dove = -1, pausa = 0;
    for (let i = 1; i < g.length; i++) {
      const p = g[i].data - g[i - 1].data;
      // a parità di pausa si preferisce il taglio più vicino al centro
      if (p > pausa || (p === pausa && Math.abs(i - g.length / 2) < Math.abs(dove - g.length / 2))) { pausa = p; dove = i; }
    }
    if (pausa < ORA && g.length <= MASSIMO_SENZA_PAUSE) { divisi.push(g); return; }
    dividi(g.slice(0, dove)); dividi(g.slice(dove));
  };
  gruppi.forEach(dividi);
  gruppi = divisi.map((g) => ({ foto: g, parteDelGiorno: false }));
  const perGiorno = new Map();
  for (const g of gruppi) { const k = chiaveGiorno(g.foto[0].data); perGiorno.set(k, (perGiorno.get(k) || 0) + 1); }
  for (const g of gruppi) g.parteDelGiorno = perGiorno.get(chiaveGiorno(g.foto[0].data)) > 1;
  // 3. Giornate vicine (al massimo tre giorni) con poche foto si uniscono
  let unito = true;
  while (unito) {
    unito = false;
    for (let i = 0; i < gruppi.length - 1; i++) {
      const a = gruppi[i], b = gruppi[i + 1];
      const piccolo = a.foto.length < MINIMO_COSTELLAZIONE || b.foto.length < MINIMO_COSTELLAZIONE;
      const vicini = inizioGiorno(b.foto[0].data) - inizioGiorno(a.foto[a.foto.length - 1].data) <= 3 * GIORNO;
      const stessoGiorno = chiaveGiorno(a.foto[0].data) === chiaveGiorno(b.foto[0].data);
      if (piccolo && vicini && !a.parteDelGiorno && !b.parteDelGiorno && !stessoGiorno
          && a.foto.length + b.foto.length <= MASSIMO_COSTELLAZIONE) {
        gruppi.splice(i, 2, { foto: [...a.foto, ...b.foto], parteDelGiorno: false });
        unito = true;
        break;
      }
    }
  }
  // 4. Nomi e ordine per colore
  const costellazioni = gruppi.map((g, i) => ({
    id: i,
    nome: nomeDaData(g.foto, g.parteDelGiorno),
    foto: [...g.foto].sort((a, b) => a.tinta - b.tinta),
  }));
  // Più parti dello stesso momento di una giornata: si distinguono con l'ora del primo scatto.
  // Altri nomi uguali prendono un numero.
  const quanti = new Map();
  for (const c of costellazioni) quanti.set(c.nome, (quanti.get(c.nome) || 0) + 1);
  for (const c of costellazioni) {
    const primo = c.foto.reduce((a, f) => (f.data < a ? f.data : a), c.foto[0].data);
    const ultimo = c.foto.reduce((a, f) => (f.data > a ? f.data : a), c.foto[0].data);
    if (quanti.get(c.nome) > 1 && gruppi[c.id].parteDelGiorno && chiaveGiorno(primo) === chiaveGiorno(ultimo)) {
      c.nome += `, dalle ${primo.getHours()}:${String(primo.getMinutes()).padStart(2, '0')}`;
    }
  }
  const visti = new Map();
  for (const c of costellazioni) {
    const n = (visti.get(c.nome) || 0) + 1;
    visti.set(c.nome, n);
    if (n > 1) c.nome += ` (${n})`;
  }
  // il nome dalla data resta da parte: il battesimo (tappa 4c) ci mette davanti ciò che si vede nelle foto
  for (const c of costellazioni) c.nomeData = c.nome;
  return costellazioni;
}

const GIORNI = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const maiuscola = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function nomeDaData(foto, parteDelGiorno) {
  const primo = foto[0].data, ultimo = foto[foto.length - 1].data;
  const anno = (d) => (d.getFullYear() === new Date().getFullYear() ? '' : ` ${d.getFullYear()}`);
  if (chiaveGiorno(primo) === chiaveGiorno(ultimo)) {
    let nome = `${GIORNI[primo.getDay()]} ${primo.getDate()} ${MESI[primo.getMonth()]}${anno(primo)}`;
    if (parteDelGiorno) nome += `, ${momentoDelGiorno(foto[Math.floor(foto.length / 2)].data)}`;
    return maiuscola(nome);
  }
  const giorni = (ultimo - primo) / GIORNO;
  if (giorni > 20) return maiuscola(stagione(foto[Math.floor(foto.length / 2)].data));
  if (primo.getFullYear() !== ultimo.getFullYear()) {
    return `Dal ${primo.getDate()} ${MESI[primo.getMonth()]} ${primo.getFullYear()} al ${ultimo.getDate()} ${MESI[ultimo.getMonth()]} ${ultimo.getFullYear()}`;
  }
  if (primo.getMonth() !== ultimo.getMonth()) {
    return `Dal ${primo.getDate()} ${MESI[primo.getMonth()]} al ${ultimo.getDate()} ${MESI[ultimo.getMonth()]}${anno(ultimo)}`;
  }
  return `Dal ${primo.getDate()} al ${ultimo.getDate()} ${MESI[ultimo.getMonth()]}${anno(ultimo)}`;
}

function momentoDelGiorno(d) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'il mattino';
  if (h >= 12 && h < 18) return 'il pomeriggio';
  if (h >= 18 && h < 23) return 'la sera';
  return 'la notte';
}

function stagione(d) {
  const m = d.getMonth();
  const nome = m <= 1 || m === 11 ? "l'inverno" : m <= 4 ? 'la primavera' : m <= 7 ? "l'estate" : "l'autunno";
  // dicembre appartiene all'inverno dell'anno dopo
  const anno = m === 11 ? d.getFullYear() + 1 : d.getFullYear();
  return `${nome} del ${anno}`;
}

function dataInParole(d) {
  return `${GIORNI[d.getDay()]} ${d.getDate()} ${MESI[d.getMonth()]} ${d.getFullYear()}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
}
