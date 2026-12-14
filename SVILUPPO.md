# Sviluppare Phoenix NeoCollage

L'app pubblicata è `index.html` con accanto `sw.js`, `manifest.webmanifest`, le icone in `icone/` e i caratteri in `caratteri/`. `index.html` e `sw.js` non si modificano a mano: si montano dai sorgenti in `src/`.

## I sorgenti

| Percorso | Cosa contiene |
|---|---|
| `src/index.html` | La pagina, con i segnaposto `@@css@@`, `@@js@@` e `@@versione@@` |
| `src/css/` | L'aspetto, un file per argomento, montati in ordine di nome |
| `src/js/` | Il codice, un file per argomento, montato in ordine di nome dentro un'unica funzione |
| `src/sw.js` | Il service worker, con l'elenco dei file da conservare per lavorare senza rete |
| `src/versione.txt` | Il numero di versione |
| `caratteri/` | I caratteri inclusi, con le loro licenze in `caratteri/licenze/` |
| `icone/icona.svg` | Il logo e l'icona dell'app; le PNG si ricavano da qui |

## Montare

```bash
node strumenti/monta.mjs
```

Per controllare che `index.html` e `sw.js` siano aggiornati senza riscriverli:

```bash
node strumenti/monta.mjs --verifica
```

Il montaggio si ferma se lo stesso nome compare in due file di `src/js/`: tutti i file stanno in un'unica funzione, e un nome doppio fermerebbe l'app.

Ogni volta che cambia un file dell'app cambia anche l'impronta in `sw.js`: così chi ha l'app installata riceve la versione nuova.

Dopo aver cambiato `icone/icona.svg`, per ridisegnare le PNG:

```bash
node strumenti/icone.mjs
```

## Provare

Per aprire l'app sul proprio computer, su http://127.0.0.1:8080/ :

```bash
node strumenti/servi.mjs
```

Le prove automatiche si chiamano `strumenti/prova-*.mjs` e girano in Chromium con Playwright:

```bash
node strumenti/prova-fondamenta.mjs
node strumenti/prova-cielo.mjs
node strumenti/prova-cenere.mjs
node strumenti/prova-occhio.mjs
```

Le foto di prova sono disegnate dal codice in `strumenti/foto-prova.mjs`: quindici foto in tre giornate, di forme diverse, con la data di scatto scritta dentro come fa una fotocamera, più due foto quasi uguali e una mossa. `scriviFoto` scrive un elenco qualsiasi, anche foto senza data o in PNG. Mai foto vere di persone.

## L'occhio

I modelli di intelligenza artificiale girano nel motore scritto in `motore/motore.js`, senza librerie, in un lavoratore a parte. Stanno in `modelli/`: da dove vengono, la licenza e come rifarli dal file originale sono in `modelli/LEGGIMI.md`. Il motore è stato confrontato con l'interprete ufficiale di TensorFlow Lite: con i pesi a 32 bit la differenza più grande è 3 su 10 milioni, con i pesi a 16 bit resta sotto 2 su mille.

Nell'app l'occhio si prepara in `src/js/45-occhio.js`: due lavoratori, ciascuno con i tre modelli, guardano le braci appena cadute. Per ogni foto il motore trova i volti, che cosa mostra (modello A), persone, animali e oggetti (modello B), la nitidezza, la luce, la parte importante e un'impronta per i doppioni. I giudizi che dipendono da tutte le foto insieme, come «mossa» o «quasi uguale», si fanno nella pagina. I temi del modello A raccolgono le sue 1000 categorie in una trentina di cose da dire a parole.

La pagina `prototipi/occhio.html` mette a confronto i due modelli sulle foto di una cartella. `prova-occhio.mjs` prova la pagina e l'occhio nell'app con le foto disegnate: i volti, la foto mossa, le due quasi uguali e la luce si trovano anche lì; i modelli A e B, fatti per le foto vere, sui disegni non riconoscono quasi niente, quindi per loro la prova controlla che rispondano, non che cosa rispondono.

Serve solo Node per montare. Per icone e prove servono Playwright e Chromium.
