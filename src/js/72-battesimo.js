// Il battesimo delle costellazioni (tappa 4c): al nome che viene dalla data si aggiunge ciò che si vede
// nelle foto, per esempio «Il mare, sabato 12 luglio» (decisione N5).
// Appena il cielo si apre, l'occhio guarda in silenzio le tre foto più nitide di ogni costellazione.
// Il nome cambia solo se almeno due di quelle foto mostrano la stessa cosa (o tutte, se sono meno di tre).
// Un nome cambiato a mano, o tornato da un progetto, non si tocca. Nella cenere l'occhio lascia il battesimo
// e guarda le braci; tornando al cielo, riprende da dove era rimasto.
const battesimo = { giro: 0 };

// Dal tema che vede l'occhio al titolo della costellazione
const TITOLI = {
  'il mare': 'Il mare', 'la montagna': 'La montagna', 'un lago': 'Il lago', 'la neve': 'La neve', 'una barca': 'In barca',
  'la città': 'La città', 'una festa': 'La festa', 'dei dolci': 'I dolci', 'qualcosa da mangiare': 'A tavola',
  'della frutta': 'La frutta', 'qualcosa da bere': 'Un brindisi', 'dei fiori': 'I fiori', 'dei funghi': 'I funghi',
  'la campagna': 'La campagna', 'un cane': 'Il cane', 'un gatto': 'Il gatto', 'un uccello': 'Gli uccelli', 'un cavallo': 'I cavalli',
  'un animale selvatico': 'Gli animali', 'dei pesci': 'I pesci', 'una farfalla': 'Le farfalle', 'un\'auto': 'In auto',
  'un treno': 'In treno', 'un aereo': 'In aereo', 'una bicicletta': 'In bicicletta', 'lo sport': 'Lo sport', 'la musica': 'La musica',
  'i giochi dei bambini': 'I giochi', 'dei libri': 'I libri', 'una torta': 'La torta', 'una moto': 'In moto', 'un autobus': 'In viaggio',
  'un ombrello': 'Sotto l\'ombrello', 'una tavola da surf': 'Il surf', 'gli sci': 'Sugli sci', 'un pallone': 'Il pallone',
  'un aquilone': 'L\'aquilone', 'un calice': 'Un brindisi', 'una pizza': 'La pizza', 'un orsacchiotto': 'I giochi',
  'una tavola apparecchiata': 'A tavola', 'una panchina': 'Una pausa', 'una pianta': 'Il verde',
  persone: 'Le persone care', compagnia: 'In compagnia',
  'una pecora': 'Le pecore', 'una mucca': 'Le mucche', 'un elefante': 'Gli elefanti', 'un orso': 'Gli orsi', 'una zebra': 'Le zebre', 'una giraffa': 'Le giraffe',
};

// Che cosa mostrano le foto di una costellazione: la cosa vista in almeno due foto (o in tutte, se sono meno di tre).
// Un tema preciso vince sulle persone; fra due temi, quello visto in più foto. Torna la chiave, o null.
function temaComune(sguardi) {
  const guardate = sguardi.filter(Boolean);
  if (!guardate.length) return null;
  const serve = Math.min(2, guardate.length);
  const conti = new Map();
  let gruppi = 0;
  for (const r of guardate) {
    const viste = new Set(cheCosaVede(r).map((p) => (/person/.test(p) ? 'persone' : singolare(p))));
    for (const k of viste) conti.set(k, (conti.get(k) || 0) + 1);
    if (personeIn(r) >= 3) gruppi++;
  }
  const buone = [...conti].filter(([k, n]) => n >= serve && TITOLI[k]);
  const temi = buone.filter(([k]) => k !== 'persone').sort((a, b) => b[1] - a[1]);
  if (temi.length) return temi[0][0];
  // Le persone: «In compagnia» se in più foto ci sono gruppi, altrimenti «Le persone care»
  if (!buone.length) return null;
  return gruppi >= serve ? 'compagnia' : 'persone';
}
// «tre cani» → «un cane»: le frasi del modello B al plurale tornano al singolare
function singolare(frase) {
  for (const [uno, molti] of Object.values(VIVI_B)) if (frase === uno || frase.endsWith(` ${molti}`)) return uno;
  return frase;
}

function nomeConTema(tema, nomeData) {
  return `${TITOLI[tema]}, ${nomeData.charAt(0).toLowerCase()}${nomeData.slice(1)}`;
}

// Le tre foto più nitide di una costellazione, dalle misure veloci (che poi servono anche al setaccio).
// Senza misure: tre foto sparse nel tempo.
async function treFotoDi(c) {
  const misure = await Promise.all(c.foto.map(async (f) => [f, await misuraFoto(f)]));
  if (misure.every(([, m]) => !m)) {
    const n = c.foto.length;
    return [...new Set([0, Math.floor(n / 2), n - 1])].slice(0, 3).map((i) => c.foto[i]);
  }
  return misure.sort((a, b) => (b[1]?.nitidezza ?? -1) - (a[1]?.nitidezza ?? -1)).slice(0, 3).map(([f]) => f);
}

async function battezzaCielo() {
  const giro = ++battesimo.giro;
  const vivo = () => battesimo.giro === giro && !volta.hidden;
  const da = cielo.costellazioni.filter((c) => !c.fisso && !c.battezzata);
  if (!da.length) return;
  const foto = new Map();
  for (const c of da) {
    foto.set(c, await treFotoDi(c));
    if (!vivo()) return;
  }
  const attese = new Map(da.map((c) => [c, new Set(foto.get(c))]));
  const viste = new Map();
  let battezzate = 0, finite = 0;
  const concludi = (c) => {
    c.battezzata = true;
    finite++;
    const tema = c.fisso ? null : temaComune(foto.get(c).map((f) => viste.get(f)));
    if (tema) {
      c.nome = nomeConTema(tema, c.nomeData || c.nome);
      mostraNomeCostellazione(c);
      battezzate++;
    }
    if (finite === da.length && battezzate) {
      annuncia(battezzate === 1 ? 'Ho dato un nome a una costellazione, da ciò che si vede nelle foto.' : `Ho dato un nome a ${battezzate} costellazioni, da ciò che si vede nelle foto.`);
    }
  };
  const elenco = da.flatMap((c) => foto.get(c));
  await guardaFotoConOcchio(elenco, (f, r) => {
    if (!vivo()) return;
    viste.set(f, r);
    for (const [c, mancano] of attese) {
      if (!mancano.delete(f) || mancano.size) continue;
      attese.delete(c);
      concludi(c);
    }
  });
}

// Il nome nuovo nel cielo, senza ridisegnarlo
function mostraNomeCostellazione(c) {
  const g = firmamento.querySelector(`.costellazione[data-id="${c.id}"]`);
  if (!g) return;
  g.querySelector('.nome-testo').textContent = c.nome;
  g.querySelector('.cambia-nome')?.setAttribute('aria-label', `Cambia il nome di «${c.nome}»`);
}

function fermaBattesimo() { battesimo.giro++; }
