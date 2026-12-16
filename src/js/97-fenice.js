// La fenice (tappa 9): mentre il collage si forma, le braci girano in un vortice, la fenice sale
// e il collage nasce dal basso dietro un fronte di fuoco; a matita si vedono le cuciture.
// Alla fine un lampo d'oro. Tutto si disegna su una tela sopra al foglio, che poi sparisce:
// sotto, il collage è già quello vero.
// Un clic sul foglio o il tasto Esc saltano l'effetto. Chi chiede meno movimento non lo vede,
// e l'interruttore «Effetti» lo spegne; l'app se lo ricorda.
const foglioFuoco = document.getElementById('foglio-fuoco');
const tastoEffetti = document.getElementById('cmd-effetti');
const DURATA_FENICE = 4200;
const COLORI_FUOCO = ['#ffc65a', '#ff8a3a', '#ffd98a', '#ffa050', '#ff6a2a'];

let effettiAccesi = true;
try { effettiAccesi = localStorage.getItem('phoenix-effetti') !== 'no'; } catch { /* senza memoria del browser restano accesi */ }
tastoEffetti.setAttribute('aria-pressed', String(effettiAccesi));
tastoEffetti.addEventListener('click', () => {
  effettiAccesi = !effettiAccesi;
  tastoEffetti.setAttribute('aria-pressed', String(effettiAccesi));
  try { localStorage.setItem('phoenix-effetti', effettiAccesi ? 'si' : 'no'); } catch { /* pazienza */ }
  if (!effettiAccesi) fermaFenice();
  annuncia(effettiAccesi ? 'Effetti accesi: il prossimo collage nascerà dalla fiamma.' : 'Effetti spenti: il collage comparirà subito.');
});

const volo = { attivo: false, richiesta: 0, braci: [] };

// Le braci del vortice sono copie sue: il foglio intanto può sostituire e chiudere le miniature
async function braceDelVortice(foto) {
  try { return await createImageBitmap(await (await fetch(foto.miniatura)).blob()); } catch { return null; }
}
function lasciaBraci() {
  for (const b of volo.braci) b?.close?.();
  volo.braci = [];
}

function fermaFenice() {
  lasciaBraci();
  if (!volo.attivo) return;
  volo.attivo = false;
  cancelAnimationFrame(volo.richiesta);
  foglioFuoco.hidden = true;
  foglio.classList.remove('in-volo');
  foglio.dataset.fenice = 'finita';
}

// Il vortice di braci, la fenice, il fronte di fuoco, la matita, il lampo
async function avviaFenice() {
  fermaFenice();
  if (!effettiAccesi || menoMovimento.matches) { foglio.dataset.fenice = 'saltata'; return; }
  const braci = await Promise.all(fiamma.braci.map((b) => braceDelVortice(b.foto)));
  if (sezioneFiamma.hidden || volo.attivo) { for (const b of braci) b?.close?.(); return; }
  volo.braci = braci;
  volo.attivo = true;
  foglio.dataset.fenice = 'in volo';
  foglio.classList.add('in-volo');
  foglioFuoco.hidden = false;
  const caso = generatore((Math.random() * 4294967296) >>> 0);
  const scintille = [];
  const partenze = braci.map(() => ({ x: caso(), y: 0.45 + caso() * 0.55, a: caso() * Math.PI * 2, giro: 0.6 + caso() * 0.8 }));
  const lingue = Array.from({ length: 28 }, () => ({ fase: caso() * 10, alto: 0.5 + caso() * 0.8 }));
  // Il tempo del volo scorre con i fotogrammi: se il computer è occupato (fonde le foto), il volo aspetta e non salta
  let tempo = 0, prima = null;
  let matita = null, chiaveMatita = '';

  const passo = (ora) => {
    if (!volo.attivo) return;
    tempo += prima === null ? 0 : Math.min(100, Math.max(0, ora - prima));
    prima = ora;
    const t = tempo;
    if (t >= DURATA_FENICE) { fermaFenice(); return; }
    const W = foglioTela.width, H = foglioTela.height;
    if (foglioFuoco.width !== W || foglioFuoco.height !== H) { foglioFuoco.width = W; foglioFuoco.height = H; }
    const g = foglioFuoco.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.shadowBlur = 0;
    // Il fronte di fuoco sale dal basso: sotto c'è già il collage
    const f = Math.max(0, Math.min(1, (t - 1100) / 2600));
    const fronte = H * (1.04 - 1.16 * (f * f * (3 - 2 * f)));
    g.fillStyle = '#140e0c'; g.fillRect(0, 0, W, H);
    if (fronte < H) {
      g.save(); g.beginPath(); g.rect(0, fronte, W, H - fronte); g.clip();
      g.drawImage(foglioTela, 0, 0);
      // la matita: le cuciture si vedono appena passato il fuoco, poi svaniscono
      const chiave = `${fiamma.stile}|${foglio.dataset.pronto}|${W}`;
      if (chiave !== chiaveMatita) { matita = disegnaMatita(W, H); chiaveMatita = chiave; }
      const tmp = matitaSfumata(matita, fronte, H, W);
      g.globalAlpha = Math.max(0, 1 - Math.max(0, t - 3500) / 500);
      g.drawImage(tmp, 0, 0);
      g.globalAlpha = 1;
      g.restore();
    }
    // Le braci nel vortice
    const p = Math.min(1, t / 1500);
    const cx = W / 2, cy = H * 0.6;
    const spento = t < 1200 ? 1 : Math.max(0, 1 - (t - 1200) / 500);
    if (spento > 0) {
      braci.forEach((img, i) => {
        const q = partenze[i];
        const x0 = q.x * W, y0 = q.y * H;
        const e = p * p * (3 - 2 * p);
        const r = Math.hypot(x0 - cx, y0 - cy) * (1 - e) + H * 0.05 * e;
        const a = Math.atan2(y0 - cy, x0 - cx) + e * e * Math.PI * 3 * q.giro;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.75;
        const s = H * 0.075 * (1 - 0.6 * e);
        g.save();
        g.globalAlpha = spento;
        g.translate(x, y); g.rotate(q.a + e * 4);
        g.shadowColor = 'rgba(255, 120, 40, 0.9)'; g.shadowBlur = s * 0.6;
        if (img) {
          const k = Math.min(s / img.width, s / img.height);
          g.drawImage(img, (-img.width * k) / 2, (-img.height * k) / 2, img.width * k, img.height * k);
        } else { g.fillStyle = '#ff8a3a'; g.fillRect(-s / 2, -s / 2, s, s); }
        g.restore();
      });
    }
    // Il cuore del vortice, che si accende prima che salga la fenice
    if (t < 1900) {
      const lume = Math.sin(Math.min(1, t / 1900) * Math.PI);
      const alone = g.createRadialGradient(cx, cy, 0, cx, cy, H * 0.3);
      alone.addColorStop(0, `rgba(255, 210, 120, ${0.85 * lume})`); alone.addColorStop(1, 'rgba(255, 100, 30, 0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = alone; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    // Il fronte di fuoco, con le sue lingue e le scintille
    if (fronte < H && fronte > -H * 0.2) {
      g.globalCompositeOperation = 'lighter';
      const fascia = g.createLinearGradient(0, fronte - H * 0.1, 0, fronte + H * 0.06);
      fascia.addColorStop(0, 'rgba(255, 90, 20, 0)'); fascia.addColorStop(0.55, 'rgba(255, 140, 40, 0.75)');
      fascia.addColorStop(0.75, 'rgba(255, 220, 140, 0.95)'); fascia.addColorStop(1, 'rgba(255, 120, 30, 0)');
      g.fillStyle = fascia; g.fillRect(0, fronte - H * 0.1, W, H * 0.16);
      const largo = W / lingue.length;
      lingue.forEach((l, k) => {
        const alto = H * 0.09 * l.alto * (0.7 + 0.3 * Math.sin(t / 90 + l.fase));
        const x = (k + 0.5) * largo + Math.sin(t / 160 + l.fase) * largo * 0.2;
        const lingua = g.createLinearGradient(0, fronte, 0, fronte - alto);
        lingua.addColorStop(0, 'rgba(255, 200, 100, 0.8)'); lingua.addColorStop(1, 'rgba(255, 80, 20, 0)');
        g.fillStyle = lingua;
        g.beginPath();
        g.moveTo(x - largo * 0.7, fronte + H * 0.01);
        g.quadraticCurveTo(x - largo * 0.2, fronte - alto * 0.5, x + Math.sin(t / 120 + l.fase) * largo * 0.3, fronte - alto);
        g.quadraticCurveTo(x + largo * 0.2, fronte - alto * 0.5, x + largo * 0.7, fronte + H * 0.01);
        g.fill();
      });
      for (let k = 0; k < 3; k++) scintille.push({ x: caso() * W, y: fronte, vx: (caso() - 0.5) * H * 0.002, vy: -H * (0.002 + caso() * 0.006), vita: 1 });
      g.globalCompositeOperation = 'source-over';
    }
    g.globalCompositeOperation = 'lighter';
    for (const s of scintille) {
      s.x += s.vx * 16; s.y += s.vy * 16; s.vita -= 0.025;
      if (s.vita <= 0) continue;
      g.fillStyle = `rgba(255, ${170 + 60 * s.vita}, 90, ${s.vita})`;
      g.fillRect(s.x, s.y, H * 0.004, H * 0.004);
    }
    for (let k = scintille.length - 1; k >= 0; k--) if (scintille[k].vita <= 0) scintille.splice(k, 1);
    g.globalCompositeOperation = 'source-over';
    // La fenice sale dal vortice e se ne va in alto
    if (t > 900 && t < 3900) {
      const v = (t - 900) / 3000;
      const y = cy - (cy + H * 0.45) * (v * v * 0.6 + v * 0.4);
      const scala = H * (0.32 + 0.22 * Math.min(1, v * 2));
      const apertura = Math.min(1, v * 3);
      disegnaFenice(g, cx + Math.sin(v * 5) * W * 0.03, y, scala, apertura, Math.sin(t / 105), Math.min(1, (t - 900) / 300));
    }
    // Il lampo d'oro
    if (t > 3550) {
      const l = Math.max(0, 1 - Math.abs(t - 3800) / 330);
      const lampo = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
      lampo.addColorStop(0, `rgba(255, 230, 160, ${0.7 * l})`); lampo.addColorStop(1, `rgba(255, 170, 60, ${0.25 * l})`);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = lampo; g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'source-over';
    }
    // nell'ultimo momento il fuoco si dissolve sul collage vero
    if (t > 3700) foglioFuoco.style.opacity = String(Math.max(0, 1 - (t - 3700) / 500));
    else foglioFuoco.style.opacity = '1';
    volo.richiesta = requestAnimationFrame(passo);
  };
  volo.richiesta = requestAnimationFrame(passo);
}

// La fenice: un corpo a goccia di fiamma, ali di piume a punta che battono, una coda di tre lingue.
// Tutto fatto di pezzi colorati, come il logo.
function disegnaFenice(g, x, y, s, apertura, battito, presenza) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = presenza;
  g.globalCompositeOperation = 'lighter';
  g.shadowColor = 'rgba(255, 140, 40, 0.9)'; g.shadowBlur = s * 0.12;
  g.lineJoin = 'round';
  // la coda
  for (let k = -1; k <= 1; k++) {
    g.fillStyle = COLORI_FUOCO[(k + 4) % 5];
    g.beginPath();
    g.moveTo(-s * 0.05, s * 0.12);
    g.quadraticCurveTo(k * s * 0.22 + Math.sin(battito + k) * s * 0.04, s * 0.45, k * s * 0.12, s * (0.75 - Math.abs(k) * 0.1));
    g.quadraticCurveTo(k * s * 0.05, s * 0.4, s * 0.05, s * 0.12);
    g.fill();
  }
  // le ali: cinque piume per lato, che si aprono e battono
  for (const lato of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const ang = (-0.25 - k * 0.2) * apertura + battito * 0.22 * apertura - (1 - apertura) * 1.2;
      const lungo = s * (0.62 - k * 0.07);
      const radice = [lato * s * 0.06, -s * 0.02 + k * s * 0.035];
      const punta = [radice[0] + lato * Math.cos(ang) * lungo, radice[1] + Math.sin(ang) * lungo];
      const larghezza = s * 0.07;
      g.fillStyle = COLORI_FUOCO[(k + (lato > 0 ? 0 : 2)) % 5];
      g.beginPath();
      g.moveTo(radice[0], radice[1] - larghezza);
      g.quadraticCurveTo((radice[0] + punta[0]) / 2, (radice[1] + punta[1]) / 2 - larghezza * 1.6, punta[0], punta[1]);
      g.quadraticCurveTo((radice[0] + punta[0]) / 2, (radice[1] + punta[1]) / 2 + larghezza * 0.6, radice[0], radice[1] + larghezza);
      g.closePath();
      g.fill();
    }
  }
  // il corpo: una goccia di fiamma, con la testa in alto
  g.fillStyle = COLORI_FUOCO[0];
  g.beginPath();
  g.moveTo(0, -s * 0.3);
  g.bezierCurveTo(s * 0.1, -s * 0.18, s * 0.13, s * 0.02, 0, s * 0.18);
  g.bezierCurveTo(-s * 0.13, s * 0.02, -s * 0.1, -s * 0.18, 0, -s * 0.3);
  g.fill();
  g.fillStyle = COLORI_FUOCO[2];
  g.beginPath();
  g.moveTo(0, -s * 0.38);
  g.quadraticCurveTo(s * 0.07, -s * 0.3, s * 0.02, -s * 0.22);
  g.quadraticCurveTo(-s * 0.06, -s * 0.27, 0, -s * 0.38);
  g.fill();
  g.restore();
}

// La matita: le cuciture del morbido, o i contorni delle foto appoggiate, a tratto di grafite
function disegnaMatita(W, H) {
  const tela = new OffscreenCanvas(W, H), g = tela.getContext('2d');
  g.lineCap = 'round'; g.lineJoin = 'round';
  const tratto = (punti) => {
    for (const [colore, largo, scosta] of [['rgba(255, 248, 235, 0.45)', H * 0.006, 0], ['rgba(40, 34, 30, 0.85)', H * 0.0032, 0], ['rgba(60, 52, 46, 0.5)', H * 0.0016, H * 0.0025]]) {
      g.strokeStyle = colore; g.lineWidth = largo;
      g.beginPath();
      punti.forEach(([x, y], k) => (k ? g.lineTo(x + scosta, y - scosta) : g.moveTo(x + scosta, y - scosta)));
      g.stroke();
    }
  };
  if (fiamma.stile === 'morbido' && fiamma.cuciture.length && foglio.dataset.cuciture) {
    for (const k of fiamma.cuciture) {
      const punti = [];
      for (let t = 0; t < k.d.length; t += 3) punti.push(k.verticale ? [k.c + k.d[t], k.s0 + t] : [k.s0 + t, k.c + k.d[t]]);
      tratto(punti);
    }
  } else if (fiamma.stile !== 'morbido' && fiamma.pezzi.length) {
    for (const p of fiamma.pezzi) { const a = angoliPezzo(p).map(([x, y]) => [x * H, y * H]); tratto([...a, a[0]]); }
  } else {
    for (const t of fiamma.collage.tessere) {
      tratto([[t.x * W, t.y * H], [(t.x + t.w) * W, t.y * H], [(t.x + t.w) * W, (t.y + t.h) * H], [t.x * W, (t.y + t.h) * H], [t.x * W, t.y * H]]);
    }
  }
  return tela;
}

// La matita si vede solo nella fascia appena passata dal fuoco
let telaSfumata = null;
function matitaSfumata(matita, fronte, H, W) {
  if (!telaSfumata || telaSfumata.width !== W || telaSfumata.height !== H) telaSfumata = new OffscreenCanvas(W, H);
  const g = telaSfumata.getContext('2d');
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  g.drawImage(matita, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  const sfuma = g.createLinearGradient(0, fronte, 0, fronte + H * 0.45);
  sfuma.addColorStop(0, 'rgba(0,0,0,1)'); sfuma.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sfuma; g.fillRect(0, 0, W, H);
  return telaSfumata;
}

foglioFuoco.addEventListener('click', fermaFenice);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && volo.attivo) { e.preventDefault(); fermaFenice(); annuncia('Ecco il collage.'); } });
