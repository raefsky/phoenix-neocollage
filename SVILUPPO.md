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

Le prove automatiche si chiamano `strumenti/prova-*.mjs` e girano in Chromium con Playwright. Tutte insieme, con il bilancio alla fine:

```bash
node strumenti/prova-tutte.mjs
```

Prima controlla che `index.html` e `sw.js` siano aggiornati. Il racconto di ogni prova resta in `strumenti/esiti/`, che non entra nel repository. Una alla volta:

```bash
node strumenti/prova-fondamenta.mjs
node strumenti/prova-cielo.mjs
node strumenti/prova-cenere.mjs
node strumenti/prova-occhio.mjs
node strumenti/prova-gerarchia.mjs
node strumenti/prova-disposizione.mjs
node strumenti/prova-morbido.mjs
node strumenti/prova-sfumatura.mjs
node strumenti/prova-sparse.mjs
node strumenti/prova-fenice.mjs
node strumenti/prova-opzioni.mjs
node strumenti/prova-bottega.mjs
node strumenti/prova-progetto.mjs
node strumenti/prova-portatile.mjs
node strumenti/prova-esporta.mjs
node strumenti/prova-tante.mjs
node strumenti/prova-setaccio.mjs
node strumenti/prova-battesimo.mjs
node strumenti/prova-volti.mjs
node strumenti/prova-grandi.mjs
node strumenti/prova-percorso.mjs
```

Alcune prove misurano un tempo o guardano collage fatti a caso. Una prova così deve dire la stessa cosa a ogni giro, anche su una macchina lenta o occupata: altrimenti, quando fallisce, non si sa più se c'è un errore. Per questo `prova-morbido.mjs` dà al primo disegno, che legge le foto dai file, un limite largo (5 secondi) e prende il migliore di tre ridisegni per il limite stretto (3 secondi). `prova-opzioni.mjs` guarda la media di sei collage per l'ordine nel tempo e accetta fino all'8% di foto fuori posto, contro il 30-60% dell'ordine libero; la regola stessa si prova con precisione nei calcoli, senza il caso.

Le foto di prova sono disegnate dal codice in `strumenti/foto-prova.mjs`: quindici foto in tre giornate, di forme diverse, con la data di scatto scritta dentro come fa una fotocamera, più due foto quasi uguali e una mossa. `scriviFoto` scrive un elenco qualsiasi, anche foto senza data o in PNG. Mai foto vere di persone.

## L'occhio

I modelli di intelligenza artificiale girano nel motore scritto in `motore/motore.js`, senza librerie, in un lavoratore a parte. Stanno in `modelli/`: da dove vengono, la licenza e come rifarli dal file originale sono in `modelli/LEGGIMI.md`. Il motore è stato confrontato con l'interprete ufficiale di TensorFlow Lite: con i pesi a 32 bit la differenza più grande è 3 su 10 milioni, con i pesi a 16 bit resta sotto 2 su mille.

Nell'app l'occhio si prepara in `src/js/45-occhio.js`: due lavoratori, ciascuno con i tre modelli, guardano le braci appena cadute. Per ogni foto il motore trova i volti, che cosa mostra (modello A), persone, animali e oggetti (modello B), la nitidezza, la luce, la parte importante e un'impronta per i doppioni. I giudizi che dipendono da tutte le foto insieme, come «mossa» o «quasi uguale», si fanno nella pagina. I temi del modello A raccolgono le sue 1000 categorie in una trentina di cose da dire a parole.

La pagina `prototipi/occhio.html` mette a confronto i due modelli sulle foto di una cartella. `prova-occhio.mjs` prova la pagina e l'occhio nell'app con le foto disegnate: i volti, la foto mossa, le due quasi uguali e la luce si trovano anche lì; i modelli A e B, fatti per le foto vere, sui disegni non riconoscono quasi niente, quindi per loro la prova controlla che rispondano, non che cosa rispondono.

Il battesimo delle costellazioni (tappa 4c) sta in `src/js/72-battesimo.js`. Appena il cielo si apre, prende le tre foto più nitide di ogni costellazione con le misure veloci del setaccio (che restano in memoria e servono poi al setaccio) e le dà all'occhio. `temaComune` sceglie la cosa vista in almeno due foto su tre: un tema preciso vince sulle persone; per le persone dice «In compagnia» se ci sono gruppi, altrimenti «Le persone care». Il nome dalla data resta in `c.nomeData`; `c.fisso` segna i nomi cambiati a mano o tornati da un progetto, che non si toccano. Nella cenere `fermaBattesimo` lo ferma; tornando al cielo riprende solo le costellazioni non ancora battezzate. Sulle foto disegnate il modello A non riconosce i luoghi, quindi `prova-battesimo.mjs` prova i temi con sguardi inventati e, nell'app, che i nomi cambino, che il nome scritto a mano resti e che la cenere funzioni come prima.

Occhi e sorrisi (decisione N8) si misurano nel motore, in `guardaVolto`, sui cinque punti di YuNet: il volto si guarda nella foto intera, girato come la riga degli occhi, con la distanza fra gli occhi come unità. Per gli occhi conta la colonna scura più alta vicino al punto dell'occhio (aperti: iride e pupilla; chiusi: la riga delle ciglia); per la bocca, quanto la riga più scura scende al centro rispetto ai lati, quanto è larga e quanti punti chiari e poco colorati (i denti) mostra. `profondita` confronta la nitidezza della parte importante con il resto. I giudizi (`occhiChiusi`, `sorride`, `composizione`) stanno nella pagina, in `85-gerarchia.js`, così si possono ritoccare senza rifare gli sguardi. I visi disegnati da `foto-prova.mjs` hanno due varianti, `occhi: 'chiusi'` e `bocca: 'seria'`; su quei disegni i punti di YuNet non sono sempre precisi, quindi `prova-volti.mjs` chiede che la maggior parte dei sorrisi e degli occhi chiusi sia riconosciuta, e che nessun viso serio o con gli occhi aperti sia scambiato.

## La gerarchia

`src/js/85-gerarchia.js` dà a ogni foto guardata un punteggio, partendo da 50: le persone e i volti in primo piano lo alzano, come la nitidezza rispetto alle altre foto, la buona luce e i colori vivi; una foto mossa, scura o doppia lo abbassa. Ogni voce diventa una parola del perché. La foto col punteggio più alto è la protagonista; le comprimarie sono da zero a tre, secondo quante braci sono accese; le altre sono il coro. Prima che l'occhio abbia finito non c'è gerarchia, tranne la protagonista scelta con un doppio clic o col tasto P.

Quando l'occhio finisce, l'app spegne le foto mosse e i doppioni meno nitidi, ma solo la prima volta e solo se nessuno li ha toccati. La grandezza delle braci segue il ruolo, a parità di superficie qualunque sia la forma della foto. `prova-gerarchia.mjs` prova ruoli, grandezze, parole, doppio clic, tasto P e il ritorno alla cenere.

## La disposizione

`src/js/90-disposizione.js` non usa la pagina: riceve le foto con ruolo, parte importante, sguardo, giorno, colore e ricchezza, e torna dove va ognuna. Il foglio si taglia in due, poi ogni parte ancora in due, finché ogni foto ha il suo posto; la superficie di ogni posto viene dal ruolo. Fra i modi di tagliare, una ricerca a piccoli passi tiene quello che costa meno: il costo cresce quando una foto si ritaglia molto, quando si taglia la parte importante (per i volti quasi mai accettato), quando la protagonista è lontana dal punto forte, quando uno sguardo va verso il bordo, quando si toccano giorni diversi, colori lontani o due foto piene di cose, e quando il peso visivo pende da una parte. Ogni seme preferisce un punto forte e pesa le regole un po' a modo suo, così ogni collage nasce diverso; con lo stesso seme torna uguale.

`src/js/95-fiamma.js` disegna il foglio: prima con le miniature, poi con le foto lette dal file alla misura che serve. `prova-disposizione.mjs` prova il metodo da solo, con tante raccolte inventate e tanti semi, e poi la fiamma nell'app.

## Lo stile morbido

`src/js/92-fusione.js` lavora sui punti delle immagini, senza la pagina. Ogni foto si allunga sotto le vicine di una striscia larga il 4% del lato corto del foglio; se la foto non ha abbastanza bordo, si ingrandisce al massimo di un quarto, senza perdere la parte importante. Per ogni coppia di foto vicine, la cucitura si cerca riga per riga (programmazione dinamica): costa poco dove le due foto hanno colori e contorni simili, non può entrare nelle parti importanti e torna sul taglio vicino agli incroci. Poi le due foto si dividono in basse frequenze (sfocate) e dettagli: le prime si fondono in una fascia larga, che si stringe fra foto molto diverse, i secondi in una fascia di tre punti. L'accordo dei colori sposta un poco la tinta media di ogni foto verso quella di tutte, senza toccare la luce.

`src/js/95-fiamma.js` prepara le immagini allungate e mette sul foglio il risultato. `prova-morbido.mjs` prova le cuciture su immagini fatte apposta e poi lo stile nell'app.

Questa è la sfumatura stretta. La sfumatura larga e la media (versione 1.1) stanno in `sfumaMorbido`, sempre in `92-fusione.js`. Ogni foto si allunga sotto le vicine per una volta e mezza la banda (9% del lato corto per la larga, 5% per la media, mai più del 40% della casella). Il peso di ogni foto scende dolcemente dal bordo della sua casella verso fuori; al bordo si aggiunge un rumore morbido (`rumoreMorbido`), diverso per ogni collage, che rende il confine mosso. Protagonista e comprimarie hanno una spinta in più. Dalla versione 1.3 ogni foto si divide in due, come nei panorami: la luce (la foto sfocata da `luceSfocata`, su una griglia rada, con tre passate di media) si mescola con il peso largo; i dettagli (la foto meno la sua luce) con un peso stretto, `DETTAGLI_STRETTI` volte la fascia, lungo lo stesso confine. Così i colori passano piano e non restano immagini doppie. Ogni foto sa dove c'è davvero (`vera`, calcolata in `95-fiamma.js`): verso quel limite i suoi dettagli svaniscono, e la parte che manca la danno le foto che lì ci sono davvero, con il loro peso largo. Dove nessuna li ha, resta la luce, morbida. Dentro un ovale attorno alla parte importante la foto pesa fino a quaranta volte di più; la spinta sale piano lungo una fascia, e piano dal limite della foto vera. Non c'è più nessuna continuazione a specchio. Si lavora una riga alla volta, così anche l'esportazione grande usa poca memoria. Dalla versione 1.3.1 il lavoro lo fa un aiutante a parte (`sfumaInDisparte`: un Web Worker fatto da un Blob con il codice di `luceSfocata`, `rumoreMorbido`, `passiSfumatura` e `sfumaMorbido`), così la pagina resta libera e la fenice vola mentre le foto si fondono. Le foto gli arrivano già ritagliate e non escono dal computer; i rumori si rifanno da `rumoreDi` e `respiroDi`. Se il browser non lo permette, `sfumaMorbidoPiano` fa lo stesso lavoro qui, a pezzi di 24 millisecondi. Il tempo della fenice (in `97-fenice.js`) scorre con i fotogrammi, al massimo 100 millisecondi per volta: se il computer è occupato il volo rallenta, ma non salta. I bordi (versione 1.2) cambiano tre numeri, in `BORDI`: quanto il confine si allontana dal taglio, quanto sono grandi le sue curve e, per i capricciosi, quanto cambia la larghezza della fascia da foto a foto (con un numero a caso fisso per ogni foto del collage) e lungo il confine (con un secondo rumore, `respiro`). Dentro l'ovale della parte importante il peso della foto non scende mai sotto la protezione, anche se il confine mosso la spingerebbe via. `prova-sfumatura.mjs` prova la sfumatura e i bordi su immagini fatte apposta e poi le scelte nelle opzioni.

## Carta e istantanee

`src/js/93-sparse.js` calcola dove va ogni foto appoggiata, partendo dalla sua casella della disposizione. Carta: la foto un poco più piccola della casella, quasi dritta, qualche bordo sopra l'altro. Istantanee: una foto quasi quadrata con la cornice bianca, più ruotata e più spostata, tanto meno quanto più conta. Il coro si disegna per primo, la protagonista per ultima. Nessuna foto può coprire la parte importante di una foto sotto: si controlla con i poligoni ruotati e, se serve, la foto di sopra si stringe, si raddrizza e torna verso il suo posto; nei casi rari che restano, ogni foto torna dentro la sua casella. Lo sfondo è fatto con le foto stesse, ridotte a pochi punti e poi ingrandite, quindi molto sfocate, e un po' scurite.

`prova-sparse.mjs` prova il metodo con tante raccolte inventate e poi la scelta dello stile nell'app.

## La fenice

`src/js/97-fenice.js` disegna l'effetto su una tela sopra al foglio, mentre sotto il collage vero è già pronto. In poco più di quattro secondi: le braci girano in un vortice, la fenice sale, il fronte di fuoco scopre il collage dal basso, a matita si vedono le cuciture o i contorni delle foto, e alla fine c'è un lampo d'oro. Le braci del vortice sono copie delle miniature, perché il foglio intanto le sostituisce con le foto grandi. La fenice parte solo con «Accendi la fiamma» e «Un'altra fiamma». Sul foglio, `data-fenice` dice com'è andata: «in volo», «finita» o «saltata».

`prova-fenice.mjs` usa l'orologio della pagina a comando, così i tempi non dipendono dalla macchina. Le altre prove spengono gli effetti, scrivendo `phoenix-effetti` nella memoria del browser.

Serve solo Node per montare. Per icone e prove servono Playwright e Chromium.

## Formati e opzioni

`src/js/94-formati.js` fa i calcoli, senza pagina: le misure dei formati, la scelta delle foto quando se ne vogliono meno, l'atmosfera sui pixel, il controllo della stampa e la misura da proporre. L'ordine «seguendo il tempo» è una regola in più della disposizione (`90-disposizione.js`): costa caro quando una foto più nuova sta a sinistra di una più vecchia, o sopra di lei nella stessa colonna. `src/js/96-opzioni.js` è il pannello: cambiare formato, numero di foto o ordine ricompone il collage con lo stesso seme; atmosfera e sfondo lo ridisegnano soltanto. Sul foglio, `data-stampa` dice se le foto bastano per la stampa.

`prova-opzioni.mjs` prova prima i calcoli da soli, poi il pannello nell'app.

## Il progetto

`src/js/98-progetto.js` scrive e legge il file `.phoenix`: un JSON con `app`, `formato` (oggi 1) e `versione`. Nel file ogni foto è un numero, il suo posto nell'elenco `foto`; riaprendo, le foto si ritrovano per nome e misura e i numeri tornano quelli della sessione. Ciò che l'occhio aveva visto torna nella sua memoria, quindi la cenere si riempie subito; la fiamma aspetta che l'occhio abbia dato i ruoli, poi rimette il collage salvato com'è. Per sapere se ci sono modifiche non salvate si confronta la parte del progetto che cambia con quella dell'ultimo salvataggio.

`prova-progetto.mjs` salva, chiude, riapre e confronta; prova anche il secondo progetto, una foto che manca e il salvataggio senza permesso.

## Il progetto portatile

Il file portatile comincia con la riga `PHOENIXP1`, poi quattro byte con la lunghezza del JSON, poi il JSON del progetto, poi le copie delle foto una dopo l'altra. Nel JSON, `portatile.foto` dice per ogni foto il tipo, dove comincia e quanto è lunga. Un progetto normale comincia con `{`, quindi i due tipi non si confondono.

`src/js/55-pulizia.js` fa le copie, solo con calcoli sui byte. Nei JPEG tiene i blocchi che servono a disegnare (JFIF, profilo colore, Adobe, tabelle e dati) e scrive un EXIF nuovo con solo il verso e la data di scatto; tutto il resto, e ciò che sta dopo la fine dell'immagine, resta fuori. Nei PNG toglie i pezzi di testo, l'EXIF e la data di modifica. Gli altri formati diventano PNG. Riaprendo, ogni copia diventa un `File` con la data di scatto salvata, e l'app la carica come se venisse da una cartella (`caricaCartella` in `70-volta.js`).

`prova-portatile.mjs` prova prima la pulizia da sola, con una foto inventata piena di luogo e dati della fotocamera, poi salva un portatile e lo riapre in un secondo browser con la memoria vuota, come su un altro computer.

## L'esportazione

Lo schermo e l'esportazione usano lo stesso disegno: `dipingiMorbido` in `95-fiamma.js` per lo stile morbido, `pittoreSparse` e `fotoSparse` per carta e istantanee. Ricevono la misura della tela e il modo di avere le foto: lo schermo usa le miniature e le foto ridotte che tiene in memoria, l'esportazione legge i file a piena misura (`99-esporta.js`) e chiude le immagini appena ha finito. Se intanto il collage, lo stile o le opzioni cambiano, l'esportazione si ferma e lo dice; un semplice ridisegno del foglio, per esempio quando cambia la finestra, non la ferma.

`src/js/57-stampa.js` fa i calcoli: la misura in punti, il posto del foglio, dell'abbondanza, dell'immagine e dei segni nel PDF, e il PDF stesso, scritto a mano, con un'immagine JPEG. Scrive anche i punti per pollice nel blocco JFIF del JPEG e in un pezzo pHYs del PNG. Per l'abbondanza l'immagine si allarga ripetendo l'ultima riga di punti di ogni lato, così il foglio tagliato mostra esattamente il collage.

`prova-esporta.mjs` prova prima i calcoli da soli, poi esporta dall'app e confronta ogni file, rimpicciolito, con il foglio sullo schermo.

## Il percorso con la tastiera

`prova-percorso.mjs` fa tutto il percorso premendo solo i tasti: apre la cartella, sceglie le costellazioni e una stella, spegne una brace e ne fa protagonista un'altra con P, cambia stile e formato, esporta, salva con Ctrl+S, apre «Informazioni» e riapre il progetto. Spegne la rete dopo la prima visita e chiede meno movimento, quindi la fenice non vola. A ogni Tab controlla che il fuoco si veda; alla fine prova una finestra piccola, come con l'ingrandimento al 200%.

Se c'è `axe-core`, la prova controlla con lui l'accessibilità di otto schermate. Si indica con la variabile `AXE_CORE`, che porta al file `axe.min.js`; senza, quei controlli si saltano e la prova lo dice.

## Foto grandi e computer lenti

`prova-grandi.mjs` disegna quindici foto grandi come quelle di un telefono, 4000 × 3000 punti, con la data di scatto dentro, e rallenta il processore quattro volte, come un portatile modesto. Misura quanto ci mettono il cielo, l'occhio e il collage, e controlla che la frase sotto il foglio non dica «pronto» finché le foto non sono fuse. Prova anche chi chiede meno movimento, le cartelle senza foto (vuote, con foto HEIC, con cartelle interne) e la seconda strada, «Scegli le foto».

La frase del lavoro sta in `95-fiamma.js`: `inizioLavoro` all'inizio di ogni disegno, `fineLavoro` alla fine, e `fraseAllaFine` per la frase da dire quando il disegno è finito. Se intanto un'altra parte dell'app scrive nella frase, per esempio un salvataggio, la sua frase resta.

## Il riquadro nel cielo

In `70-volta.js`, un `pointerdown` col mouse sul cielo vuoto (non su una stella, un tasto o un campo) ricorda il punto di partenza. Dopo sei punti di movimento il cielo cattura il puntatore e disegna `.riquadro-scelta`; le stelle col centro dentro il riquadro prendono la classe `nel-riquadro`. Al `pointerup` quelle stelle si scelgono, oppure si tolgono se erano già tutte scelte, e il lettore di schermo sente quante sono. Il clic che segue un trascinamento non conta. Col dito non parte nessun riquadro, così il cielo scorre come prima. `prova-cielo.mjs` lo prova col mouse.

## La bottega

Un collage è sempre fatto di tagli: il foglio in due, ogni parte in due, e così via. In `90-disposizione.js`, `alberoDaTessere` ritrova i tagli dalle tessere, e `disponiAlbero` rimette ogni foto al suo posto seguendoli. `senzaFoglia` toglie una foto: il suo posto va alla vicina con cui era stata tagliata. `conFoglia` rimette una foto dividendo in due il posto più grande che non è fermo. `componiConFermi` tiene i tagli che portano alle foto ferme, lascia liberi gli altri pezzi del foglio, dà a ciascuno le sue foto e li compone con `componiCollage`; se le foto libere sono meno dei pezzi, i pezzi più piccoli si chiudono. `tessereDaAlbero` e `motiviDi` danno le tessere con il ritaglio e il perché.

Il menu sta in `96b-bottega.js`; le foto ferme e quelle tolte stanno in `fiamma.bottega`, e il progetto le salva nella voce `bottega`. `prova-bottega.mjs` prova i calcoli da soli e poi il menu nell'app, col mouse e con la tastiera.

Per la tappa B2, sempre in `90-disposizione.js`: `scambiaFoglie` scambia due foto nell'albero; `tagliDi` dà ogni taglio con il suo riquadro, per le maniglie; `statoFoto` e `alberoValido` controllano il lato minimo (`LATO_MINIMO`) e la parte importante; `limitiTaglio` trova fin dove si sposta un taglio; `cresciFoto` sposta il taglio più vicino che non tocca foto ferme. In `96b-bottega.js` le maniglie stanno in `#maniglie`, sopra le tessere, e si rifanno a ogni `posizionaTessere`; mentre si trascina, `anteprimaFoglio` disegna le miniature con i tagli dritti e ferma la fusione in corso. `fiamma.bottega.ritoccato` dice che il collage è stato cambiato a mano: allora, cambiando formato, `componiFiamma({ tieni: true })` tiene l'albero.

Per la tappa B3, `96c-cerchio.js` apre la finestra `#cerchio-finestra`: il cerchio ha centro e raggio (in frazioni del lato corto della foto), e `riquadroDelCerchio` lo trasforma nel riquadro della parte importante, come quello dell'occhio. Le parti disegnate a mano stanno in `fiamma.bottega.parti`; `elementoDi` (in `95-fiamma.js`) le preferisce a quella dell'occhio, così valgono per il ritaglio, la disposizione e la sfumatura. Confermando, l'albero resta lo stesso e `tessereDaAlbero` rifà solo i ritagli. Mentre la finestra è aperta il resto della pagina è `inert`. `prova-bottega.mjs` controlla con axe il menu e la finestra, se c'è `AXE_CORE`.

Per la tappa S1, il cielo con tante foto: in `70-volta.js` un `IntersectionObserver` dà la classe `lontana` alle costellazioni fuori dalla vista, e lì le stelle non scintillano. Lo scintillio cambia solo l'opacità (non più il filtro), così il browser non ridisegna gli aloni a ogni fotogramma; le stelle scelte stanno ferme. `aggiornaScelta` tocca solo gli attributi che cambiano. In `60-costellazioni.js`, una giornata con più di `MASSIMO_SENZA_PAUSE` foto (30) si divide anche senza una pausa di un'ora; le parti con lo stesso nome prendono l'ora del primo scatto. `prova-tante.mjs` apre mille foto e una festa di trecento, e misura tempi, fluidità e memoria (la memoria solo su Linux).

Per la tappa S2, il setaccio sta in `82-setaccio.js`. Quando cadono più di 30 braci, `faiCadere` lascia accese solo quelle toccate a mano e chiama `avviaSetaccio`. Le misure veloci (nitidezza, luce, impronta, colori) le fa `motore/motore.js` con il compito `misura`, sulla miniatura del cielo, in un lavoratore senza modelli; restano in `setaccio.misure`. `setaccia` è un calcolo senza pagina: scarta le mosse evidenti, le quasi nere e quasi bianche e i doppioni, poi sceglie le finaliste una alla volta, quella che vale di più per la sua distanza nel tempo e nei colori da quelle già prese. Le prime 30 si accendono, le altre 10 sono `riserva`. Il motivo di ogni esclusa sta in `cenere.motivi`; `daGuardare()` dà le braci che l'occhio deve guardare (tutte tranne quelle con un motivo), e lo usano `avviaOcchio`, `assegnaRuoli` e `occhioFinito`. Alla fine dell'occhio, `dopoOcchioSetaccio` accende le riserve al posto delle braci spente. Il progetto salva i motivi in `spenteDalSetaccio`. Se il lavoratore dà errore o tace per `PAZIENZA_SETACCIO` (8 secondi), il setaccio si arrende e accende foto sparse nel tempo, come prima: `prova-cenere.mjs`, che spegne il motore, prova proprio questo caso. Le foto di prova hanno la voce `variante`, perché la stessa scena disegnata due volte è identica, e il setaccio la scarterebbe come doppione. `prova-setaccio.mjs` prova i calcoli da soli e poi il setaccio nell'app con 120 foto.

