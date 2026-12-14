// Il cielo: stelle ferme, che brillano piano. Sempre le stesse, a ogni apertura.
const tela = document.getElementById('cielo');
const pennello = tela.getContext('2d');
const stelle = [];
{
  let seme = 7;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  for (let i = 0; i < 160; i++) {
    stelle.push({ x: caso(), y: caso(), r: 0.4 + caso() ** 3 * 1.6, luce: 0.25 + caso() * 0.6, fase: caso() * Math.PI * 2, passo: 0.4 + caso() * 0.9 });
  }
}

// La Via Lattea: una fascia di polvere di stelle, di traverso. Si disegna una volta per misura di finestra.
const viaLattea = document.createElement('canvas');
function preparaViaLattea(w, h, dpr) {
  viaLattea.width = Math.round(w * dpr); viaLattea.height = Math.round(h * dpr);
  const g = viaLattea.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  let seme = 11;
  const caso = () => { seme = (seme * 16807) % 2147483647; return seme / 2147483647; };
  const gauss = () => (caso() + caso() + caso() + caso() - 2) / 2;
  // la fascia va dal basso a sinistra all'alto a destra
  const ax = -0.1 * w, ay = 0.95 * h, bx = 1.1 * w, by = 0.05 * h;
  const lung = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / lung, uy = (by - ay) / lung;
  const larga = Math.min(w, h) * 0.16;
  for (let i = 0; i < 14; i++) {
    const t = i / 13, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
    const nube = g.createRadialGradient(x, y, 0, x, y, larga * (1.6 + caso()));
    nube.addColorStop(0, i % 3 ? 'rgba(190, 200, 235, 0.035)' : 'rgba(255, 214, 170, 0.04)');
    nube.addColorStop(1, 'rgba(190, 200, 235, 0)');
    g.fillStyle = nube;
    g.fillRect(x - larga * 3, y - larga * 3, larga * 6, larga * 6);
  }
  for (let i = 0; i < 1400; i++) {
    const t = caso(), d = gauss() * larga;
    const x = ax + ux * lung * t - uy * d, y = ay + uy * lung * t + ux * d;
    g.globalAlpha = 0.06 + caso() * 0.22;
    g.fillStyle = caso() < 0.8 ? '#e6eaff' : '#ffe2bc';
    g.fillRect(x, y, 0.6 + caso() * 0.7, 0.6 + caso() * 0.7);
  }
  g.globalAlpha = 1;
}

function disegnaCielo(tempo) {
  const dpr = window.devicePixelRatio || 1;
  const w = tela.clientWidth, h = tela.clientHeight;
  if (tela.width !== Math.round(w * dpr) || tela.height !== Math.round(h * dpr)) {
    tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr);
    preparaViaLattea(w, h, dpr);
  }
  pennello.setTransform(dpr, 0, 0, dpr, 0, 0);
  pennello.clearRect(0, 0, w, h);
  // Un bagliore caldo in basso, come una brace sotto la cenere
  const bagliore = pennello.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 1.1, Math.max(w, h) * 0.7);
  bagliore.addColorStop(0, 'rgba(255, 106, 42, 0.16)');
  bagliore.addColorStop(1, 'rgba(255, 106, 42, 0)');
  pennello.fillStyle = bagliore;
  pennello.fillRect(0, 0, w, h);
  pennello.setTransform(1, 0, 0, 1, 0, 0);
  pennello.drawImage(viaLattea, 0, 0);
  pennello.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const s of stelle) {
    const brillio = menoMovimento.matches ? 1 : 0.75 + 0.25 * Math.sin(s.fase + tempo / 1000 * s.passo);
    pennello.globalAlpha = s.luce * brillio;
    pennello.fillStyle = s.r > 1.4 ? '#ffc65a' : '#f6e9d8';
    pennello.beginPath();
    pennello.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    pennello.fill();
  }
  pennello.globalAlpha = 1;
}

let cieloInMoto = false;
function animaCielo(tempo) {
  disegnaCielo(tempo);
  cieloInMoto = !menoMovimento.matches;
  if (cieloInMoto) requestAnimationFrame(animaCielo);
}
requestAnimationFrame(animaCielo);
window.addEventListener('resize', () => disegnaCielo(performance.now()));
menoMovimento.addEventListener('change', () => { if (!cieloInMoto) requestAnimationFrame(animaCielo); });
