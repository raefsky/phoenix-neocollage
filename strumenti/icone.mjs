// Disegna le icone PNG dell'app partendo da icone/icona.svg.
//   node strumenti/icone.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const radice = join(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(join(radice, 'icone/icona.svg'), 'utf8');
const browser = await chromium.launch();
const pagina = await browser.newPage({ deviceScaleFactor: 1 });

async function disegna(lato, nome, mascherabile = false) {
  // L'icona mascherabile ha il fondo pieno fino ai bordi: il sistema la ritaglia a modo suo.
  // La fiamma sta già nel cerchio centrale, quindi non si perde.
  const disegno = mascherabile ? svg.replace('rx="112"', 'rx="0"') : svg;
  await pagina.setViewportSize({ width: lato, height: lato });
  await pagina.setContent(`<style>html,body{margin:0;background:transparent}svg{width:100%;height:100%;display:block}</style><div style="width:${lato}px;height:${lato}px">${disegno}</div>`);
  await pagina.screenshot({ path: join(radice, 'icone', nome), omitBackground: !mascherabile });
  console.log(`Scritta icone/${nome}`);
}

await disegna(180, 'phoenix-180.png');
await disegna(192, 'phoenix-192.png');
await disegna(512, 'phoenix-512.png');
await disegna(512, 'phoenix-maskable-512.png', true);
await browser.close();
