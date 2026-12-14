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

function disegnaCielo(tempo) {
  const dpr = window.devicePixelRatio || 1;
  const w = tela.clientWidth, h = tela.clientHeight;
  if (tela.width !== Math.round(w * dpr) || tela.height !== Math.round(h * dpr)) {
    tela.width = Math.round(w * dpr); tela.height = Math.round(h * dpr);
  }
  pennello.setTransform(dpr, 0, 0, dpr, 0, 0);
  pennello.clearRect(0, 0, w, h);
  // Un bagliore caldo in basso, come una brace sotto la cenere
  const bagliore = pennello.createRadialGradient(w / 2, h * 1.1, 0, w / 2, h * 1.1, Math.max(w, h) * 0.7);
  bagliore.addColorStop(0, 'rgba(255, 106, 42, 0.16)');
  bagliore.addColorStop(1, 'rgba(255, 106, 42, 0)');
  pennello.fillStyle = bagliore;
  pennello.fillRect(0, 0, w, h);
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
