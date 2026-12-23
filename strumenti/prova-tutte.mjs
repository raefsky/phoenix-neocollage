// Tutte le prove, una dopo l'altra, con il bilancio alla fine.
//   node strumenti/prova-tutte.mjs
// Prima rimonta l'app e controlla che index.html e sw.js siano aggiornati.
// Ogni prova scrive il suo racconto in strumenti/esiti/ (fuori dal repository: è nel .gitignore).
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const qui = dirname(fileURLToPath(import.meta.url));
const esiti = join(qui, 'esiti');
mkdirSync(esiti, { recursive: true });

// L'ordine del percorso: dalle fondamenta alla prova di tutto il percorso
const ORDINE = ['fondamenta', 'cielo', 'cenere', 'occhio', 'gerarchia', 'disposizione', 'morbido', 'sfumatura', 'sparse', 'fenice', 'opzioni', 'bottega', 'progetto', 'portatile', 'esporta', 'grandi', 'tante', 'setaccio', 'battesimo', 'volti', 'percorso'];
const trovate = readdirSync(qui).filter((f) => /^prova-.+\.mjs$/.test(f) && f !== 'prova-tutte.mjs').map((f) => f.slice(6, -4));
const prove = [...ORDINE.filter((p) => trovate.includes(p)), ...trovate.filter((p) => !ORDINE.includes(p)).sort()];

function lancia(file, argomenti = []) {
  return new Promise((ok) => {
    const inizio = Date.now();
    const figlio = spawn(process.execPath, [join(qui, file), ...argomenti], { env: process.env });
    let racconto = '';
    figlio.stdout.on('data', (d) => { racconto += d; });
    figlio.stderr.on('data', (d) => { racconto += d; });
    figlio.on('close', (codice) => ok({ codice, racconto, secondi: Math.round((Date.now() - inizio) / 1000) }));
  });
}

const montaggio = await lancia('monta.mjs', ['--verifica']);
if (montaggio.codice !== 0) {
  console.log(montaggio.racconto.trim());
  console.log('\nindex.html o sw.js non sono aggiornati: prima «node strumenti/monta.mjs».');
  process.exit(1);
}

const bilancio = [];
for (const p of prove) {
  process.stdout.write(`${p.padEnd(14)} `);
  const r = await lancia(`prova-${p}.mjs`);
  writeFileSync(join(esiti, `${p}.txt`), r.racconto);
  const fatti = (r.racconto.match(/^ok /gm) || []).length;
  const mancati = (r.racconto.match(/^NO /gm) || []).length;
  const bene = r.codice === 0;
  console.log(`${bene ? 'passa ' : 'NON PASSA'}  ${fatti} controlli${mancati ? `, ${mancati} non passati` : ''}, ${r.secondi} s`);
  bilancio.push({ p, bene });
}
const male = bilancio.filter((b) => !b.bene);
console.log(male.length
  ? `\n${male.length} prove su ${bilancio.length} non passano: ${male.map((b) => b.p).join(', ')}. Il racconto di ciascuna è in strumenti/esiti/.`
  : `\nTutte le ${bilancio.length} prove passano.`);
process.exit(male.length ? 1 : 0);
