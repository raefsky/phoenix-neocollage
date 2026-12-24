# Phoenix NeoCollage: specifica

Versione di lavoro, dicembre 2026. Questo documento descrive cosa sarà Phoenix NeoCollage prima di scriverne il codice. Cambia solo con decisioni prese insieme.

## 1. Cos'è

Phoenix NeoCollage non dispone foto: compone una scena. Prende una raccolta di foto e la trasforma in un'immagine sola, che si guarda come un quadro e si legge come un racconto.

Le foto non si deformano e i soggetti importanti non si tagliano. Le foto più belle e più importanti occupano più spazio. Non c'è una griglia: le foto si incontrano in cuciture morbide, come in un collage fatto a mano da un direttore artistico.

Il nome viene dall'araba fenice, che rinasce dalla cenere. Nell'app le foto diventano stelle, poi braci, e dalla fiamma nasce il collage.

**Da dove viene.** Lo spirito è quello dei collage automatici di vent'anni fa, che sceglievano le foto migliori, ne trovavano le parti importanti e le fondevano in un'immagine sola. Phoenix NeoCollage non ne è un clone: il metodo si scrive da zero, partendo dalle idee pubblicate dai ricercatori, e non se ne copiano aspetto, testi, codice o nome. Riprende anche le idee del collage di Menabò, un'app sorella, senza esserne una copia.

## 2. Scelte fatte

- **Nome** (scelto il 14 dicembre 2026): Phoenix NeoCollage.
- **Dove gira** (deciso il 14 dicembre 2026): prima un'app web, installabile, che funziona anche senza internet. Poi un'app per Mac e una per Linux (Debian).
- **Tutto sul computer** (deciso il 14 dicembre 2026): l'intelligenza artificiale lavora sul computer. Le foto non lasciano mai il computer: nessun server, nessun account, nessun invio di dati.
- **Le foto originali non si toccano mai.** Ogni collage è un file nuovo e non sovrascrive nulla.
- **Quante foto** (deciso il 14 dicembre 2026): al massimo 30 in un collage, nella prima versione. L'app suggerisce il numero: da 5 a 15 foto il collage è «equilibrato», pulito e facile da leggere; da 16 a 30 è «ricco», con un racconto più ampio. Oltre 30 la cenere non accetta altre braci e dice con calma perché; quando ne cadono più di 30, sceglie il setaccio (vedi più sotto).
- **Tre stili di fusione, tutti nella prima versione** (deciso il 14 dicembre 2026): morbido, carta, istantanee sparse (vedi 4.5).
- **La bottega dopo** (deciso il 14 dicembre 2026): i ritocchi a mano arrivano dopo la prima versione.
- **Il file del progetto** (deciso il 14 dicembre 2026; decisione N2 presa lo stesso giorno): un file solo, con l'estensione `.phoenix`, che si chiama `Phoenix.phoenix`. Se il nome c'è già, il nuovo si chiama `Phoenix 2.phoenix`, poi `Phoenix 3.phoenix`: non si sovrascrive mai niente. Si salva nella cartella da cui vengono le foto. La versione portatile ha la stessa estensione e porta dentro anche le copie delle foto.
- **Salvare e riaprire il progetto** (deciso il 15 dicembre 2026): il tasto «Salva il progetto», sotto il foglio, oppure Ctrl+S. La prima volta il browser chiede il permesso di scrivere nella cartella; l'app scrive solo il suo file. I salvataggi successivi aggiornano lo stesso file. Dove il browser non sa scrivere nelle cartelle, o non dà il permesso, il file si scarica. Il file ricorda le foto per nome e misura, le braci, la protagonista, i nomi delle costellazioni, ciò che l'occhio ha visto, il collage esatto con il suo seme, lo stile e le opzioni; non il luogo né i dati della fotocamera. Aprendo una cartella con un progetto, l'app chiede se riaprirlo; con più progetti li mostra, il più recente per primo. Riaprendo non vola la fenice. Se manca qualche foto, l'app dice quali e ricompone il collage senza di loro. Chiudendo l'app con modifiche non salvate, il browser chiede se uscire davvero.
- **Il progetto portatile** (deciso il 15 dicembre 2026, tappa 11b): il tasto «Salva portatile», accanto a «Salva il progetto». Il file porta dentro il progetto e le copie delle foto scelte. Prima di salvare l'app dice quante foto porta e quanto peserà; il browser chiede dove metterlo, e dove non sa chiederlo il file si scarica. Il nome proposto è `Phoenix portatile.phoenix`, poi `Phoenix portatile 2.phoenix` se c'è già. Le copie hanno l'immagine identica, senza ricompressione; restano la data di scatto e il verso, spariscono il luogo, i dati della fotocamera, i commenti e le immagini nascoste. Le foto originali non si toccano. Sulla prima schermata c'è «Apri un progetto»: un portatile si riapre subito, senza cartella; un progetto normale fa chiedere la cartella delle sue foto e poi si riapre come sempre. Dopo aver riaperto un portatile, «Salva il progetto» aggiorna lo stesso file. Un portatile trovato in una cartella viene proposto come gli altri progetti.
- **L'esportazione** (decisa il 15 dicembre 2026, tappa 12): il tasto «Esporta», sotto il foglio, apre un riquadro dove si scelgono JPEG, PNG e PDF, anche tutti insieme. Il collage non si ricompone: si ridisegna lo stesso a piena misura, con le foto lette dai file. Per A4, A3 e la misura libera la misura è quella di stampa, con i punti per pollice scelti, scritti anche dentro JPEG e PNG; per gli altri formati il lato lungo è di 6000 punti, e nel PDF di 30 centimetri. Oltre 40 milioni di punti il collage si riduce, con le stesse proporzioni, perché la memoria del browser non basta, e l'app lo dice. Solo nel PDF: un margine bianco (nessuno, 5 millimetri o 1 centimetro), un'abbondanza di 3 millimetri per il taglio e i segni di taglio, all'inizio spenti. Con il margine bianco il collage sta dentro il foglio, centrato e con le sue proporzioni, e l'abbondanza non serve. I file si chiamano «Phoenix collage», poi «Phoenix collage 2» se il nome c'è già, e vanno nella cartella delle foto; dove il browser non può scriverci, si scaricano. Il JPEG ha qualità 92%. Nessun file porta il luogo o i dati della fotocamera.
- **La prima versione** (decisa il 15 dicembre 2026, tappa 13): la versione 1.0.0. La scheda «Informazioni» spiega come si usa in quattro passi, i tasti, e nomina i tre modelli dell'occhio con le loro licenze. Nelle finestre piccole, o ingrandite fino al 200%, la cenere e la fiamma scorrono: le braci e il foglio tengono il loro spazio, e il pannello delle opzioni si legge tutto. Una prova fa tutto il percorso con la sola tastiera e senza internet, e un solo comando lancia tutte le prove. La descrizione a parole del collage resta tra le evoluzioni future.
- **La prima prova sul campo** (decisa il 16 dicembre 2026, versione 1.0.1): con foto vere, su Windows e con Edge, sono venute fuori tre cose. Mentre l'app legge le foto a piena misura e le fonde, la frase sotto il foglio lo dice; «Il collage è pronto» arriva solo alla fine. Se il computer chiede meno movimento, la prima volta l'app dice perché la fenice non vola e dove si cambia. Se in una cartella non trova foto, dice che cosa ha visto (per il browser è vuota, oppure ci sono file che non sa leggere, come le HEIC del telefono, oppure le foto stanno in cartelle interne), e offre una seconda strada: «Scegli le foto», con la finestra normale per i file. L'app legge anche le foto che finiscono in .jfif e .jpe.
- **La sfumatura larga** (decisa il 16 dicembre 2026, versione 1.1.0): dopo la prova con foto vere, lo stile morbido sembrava una griglia di rettangoli con bordi netti. Ora le foto si sciolgono l'una nell'altra: ogni foto entra molto sotto le vicine e svanisce piano, lungo un confine mosso come una nuvola. Le parti importanti restano nitide; la protagonista e le comprimarie si allargano sopra le altre. Dove una foto non ha bordo in più, si ingrandisce un poco e continua a specchio, sfumata. Nelle opzioni, «Sfumatura»: larga (all'inizio), media o stretta; stretta è il modo di prima, con la cucitura. I progetti salvati prima restano con la sfumatura stretta.
- **I suggerimenti dopo la sfumatura larga** (decisi il 16 dicembre 2026, versione 1.2.0): nelle opzioni, «Bordi»: calmi (il confine quasi dritto), mossi (all'inizio, come nella 1.1) o capricciosi (curve grandi, e ogni foto con la sua larghezza di sfumatura); valgono con la sfumatura larga e media. Nel cielo, col mouse, si trascina un riquadro sopra più stelle per sceglierle; se erano già tutte scelte, il riquadro le toglie. In «Informazioni» si spiega come installare e togliere l'app (Edge, Chrome, Safari) e dove stanno i modelli dell'occhio: sono file dell'app, il browser li tiene sul computer, e si cancellano con i dati del sito.
- **Il passaggio dolce** (deciso il 16 dicembre 2026, versione 1.3.0): la sfumatura deve essere un passaggio senza scosse da una foto alle vicine. Come nei programmi per i panorami, ogni foto si divide in due: la luce e i colori passano piano, in una fascia larga; i dettagli passano in una fascia stretta, lungo lo stesso confine mosso, così non si vedono due foto una sopra l'altra. Niente più forme a specchio: dove una foto finisce davvero, i suoi dettagli svaniscono piano e la vicina prende il posto. Anche la protezione delle parti importanti cresce piano, così due parti vicine passano l'una nell'altra senza un taglio. Le scelte di sfumatura e di bordi restano quelle di prima.
- **La bottega, prima tappa** (decisa il 22 dicembre 2026, versione 1.4.0): un clic su una foto del collage, oppure Invio, apre un piccolo menu. «Ferma qui» mette il fermaglio: la foto resta al suo posto e della sua misura, anche cambiando formato, mentre «Un'altra fiamma» rifà il resto del foglio. Il fermaglio si vede sulla foto e si toglie dallo stesso menu. «Togli dal collage» toglie la foto: il suo posto va alle vicine, e le altre restano dove sono. «Un'altra fiamma» non la riporta; la riporta «Rimetti una foto», sotto il foglio, nel posto più grande che non è fermo. La protagonista non si toglie: per cambiarla si torna alla cenere. Nel collage restano almeno due foto. Il progetto ricorda le foto ferme e quelle tolte. Spostare e ingrandire a mano, e ridisegnare la parte importante, sono le tappe che seguono.
- **La bottega, seconda tappa** (decisa il 22 dicembre 2026, versione 1.5.0): una foto si trascina col mouse sopra un'altra, e le due si scambiano di posto. Sul confine fra due foto c'è una maniglia: trascinandola, una foto cresce e la vicina si stringe; mentre si trascina si vede un'anteprima con i tagli dritti, poi le foto si fondono di nuovo. Con la tastiera, dal menu della foto: «Sposta» e poi una freccia, per scambiarla con la vicina da quella parte; «Ingrandisci» e «Rimpicciolisci», un passo alla volta, con il menu che resta aperto. Nessuna foto diventa più piccola di un minimo, e nessuna perde la sua parte importante se l'aveva intera. Una foto ferma non si sposta e non cambia misura, e i confini che la muoverebbero non hanno maniglia. Col dito il foglio scorre: si usa il menu. Cambiando formato, i ritocchi a mano restano e cambiano solo le misure; «Un'altra fiamma» rifà il collage e tiene solo le foto ferme. Il progetto ricorda i ritocchi.
- **La bottega, terza tappa** (decisa il 22 dicembre 2026, versione 1.6.0): nel menu della foto, «Parte importante» apre la foto intera con un cerchio sopra, nel posto che aveva scelto l'occhio. Col mouse si disegna un cerchio nuovo trascinando fuori da quello che c'è, si sposta il cerchio trascinandolo da dentro, o se ne cambia la misura tirandone il bordo. Con la tastiera le frecce lo spostano (con Maiusc a passi grandi), + e − ne cambiano la misura, Invio conferma ed Esc annulla; il lettore di schermo sente dove sta il cerchio. La foto resta al suo posto nel collage: cambia solo la parte che si vede, e nella sfumatura quella parte resta nitida. «Torna a quella dell'occhio» rimette la scelta dell'occhio. Anche una foto ferma può cambiare parte importante. Il progetto ricorda il cerchio. Con questa tappa la bottega è completa.
- **Il cielo con tante foto** (deciso il 23 dicembre 2026, versione 1.7.0, prima tappa della selezione intelligente): il cielo regge cartelle fino a mille foto e scorre fluido; le stelle lontane dalla vista non scintillano. Una giornata si divide dove c'è una pausa di almeno un'ora; senza pause, quando supera le 30 foto si divide comunque, dove passa più tempo fra uno scatto e l'altro, così le stelle non si toccano. Più parti dello stesso momento prendono l'ora del primo scatto, per esempio «Sabato 20 giugno, il pomeriggio, dalle 14:06».
- **Il setaccio** (deciso il 23 dicembre 2026, versione 1.8.0, seconda tappa della selezione intelligente): quando cadono più di 30 braci, l'app sceglie da sola quali accendere, in tre passi. Prima una scrematura veloce su tutte, sulle miniature: lascia spente le foto mosse in modo evidente, quelle quasi nere o quasi bianche e, di due scatti quasi uguali, il meno nitido. Poi il racconto: fra le altre accende 30 foto di momenti e colori diversi, così un pomeriggio con tante foto non si prende tutto il collage; la prima è la più nitida. Infine l'occhio guarda solo le 30 accese e 10 riserve: se spegne una brace mossa o doppia, al suo posto si accende la riserva migliore. Ogni brace lasciata spenta dice perché, per esempio «di quel momento ho già acceso…», e si può riaccendere a mano: allora l'occhio la guarda. Tornando al cielo e di nuovo giù, le scelte e i motivi restano; il progetto li ricorda. Mille foto si setacciano in pochi secondi, e l'occhio finisce in pochi minuti invece che in mezz'ora. Se si preme «Accendi la fiamma» mentre il setaccio lavora, la fiamma aspetta e parte da sola quando l'occhio ha finito (versione 1.8.1).
- **Licenza** (decisione N1, presa il 14 dicembre 2026): PolyForm Noncommercial 1.0.0, nel file `LICENSE.md`. Chiunque può usare, studiare e modificare l'app, ma non per guadagnarci. Il nome «Phoenix NeoCollage» e il logo restano dell'autore: chi modifica l'app e la ridistribuisce usa un altro nome e un altro logo. Lo dicono il README e, quando ci sarà, la scheda «Informazioni».
- **Aspetto** (prototipo approvato il 14 dicembre 2026): il cielo di costellazioni, la cenere con le braci e la fiamma, su fondo scuro, con oro e brace.
- **L'effetto della fenice** (approvato il 14 dicembre 2026): mentre il collage si forma, le braci girano in un vortice, la fenice sale e il collage nasce dal basso dietro un fronte di fuoco, con un lampo d'oro alla fine. Chi chiede al sistema meno movimento vede il collage comparire senza animazione. I dettagli, decisi il 15 dicembre 2026: l'effetto parte solo quando nasce un collage nuovo, con «Accendi la fiamma» o «Un'altra fiamma», e dura poco più di quattro secondi; cambiando stile, colori o misura della finestra il collage si ridisegna senza effetto. Un clic sul foglio o il tasto Esc lo saltano. L'interruttore «Effetti» lo spegne, e l'app se lo ricorda. Chi usa un lettore di schermo sente solo che il collage è pronto.
- **Le opzioni** (decise il 15 dicembre 2026): stanno in un pannello che si apre con il tasto «Opzioni», accanto al foglio; lo stile resta sotto il foglio. Il formato parte da 3:2 in orizzontale, e il verso scelto resta anche cambiando formato. Con un numero di foto più piccolo di quelle accese, l'app tiene la protagonista e le foto più forti. Lo sfondo a carta è disegnato dall'app. Per la stampa (A4, A3, misura libera) l'app avvisa quando una foto darebbe meno della metà dei punti per pollice scelti, e propone A4 al posto di A3 oppure una misura libera più piccola. Cambiare un'opzione ridisegna il collage subito, senza la fenice. Le opzioni restano finché l'app è aperta; il file «Phoenix» le salverà.
- **Caratteri** (decisione N4, presa il 14 dicembre 2026): Marcellus per i titoli, Jost per le frasi e i comandi. Entrambi con licenza SIL Open Font License 1.1, inclusi nell'app.
- **Colori** (decisione N4, presa il 14 dicembre 2026), con il contrasto sullo sfondo: brace `#1a1412` per lo sfondo; pergamena `#f6e9d8` per le scritte (15,2 a 1); cenere `#bfae99` per le scritte secondarie (8,4 a 1); oro `#ffc65a` per le stelle e i comandi (11,7 a 1); fuoco `#ff6a2a` per la fiamma e gli avvisi (6,4 a 1).
- **I nomi delle costellazioni** (decisione N5, presa il 14 dicembre 2026): all'inizio l'app li prende dalla data, per esempio «Sabato 12 luglio» o «L'estate del 2026». Dalla versione 1.9.0 (tappa 4c, 23 dicembre 2026) unisce la data a ciò che vede nelle foto, per esempio «Il mare, sabato 12 luglio» o «In compagnia, 3 agosto»: appena il cielo si apre, l'occhio guarda in silenzio le tre foto più nitide di ogni costellazione, e il nome cambia solo se almeno due mostrano la stessa cosa; altrimenti resta la data. Un nome cambiato a mano non si tocca più. Nella cenere l'occhio lascia i nomi e guarda le braci. Il nome si cambia con un clic, e il progetto lo ricorda. L'app non usa mai il luogo di scatto, nemmeno per i nomi.
- **Logo e icona dell'app** (decisione N6, presa il 14 dicembre 2026, tra tre proposte): la fiamma a tasselli, cioè una fiamma fatta di pezzi di colore diversi, come le foto di un collage; il tassello chiaro al centro è la protagonista. Il file è `icone/icona.svg`; è il logo riservato dalla licenza.
- **Occhi aperti, sorrisi e bellezza** (decisione N8, presa il 23 dicembre 2026, versione 1.10.0): per ora senza modelli nuovi, con misure del codice sui cinque punti del volto che YuNet già trova. Gli occhi sono chiusi se tutti e due mostrano appena la riga delle ciglia; il sorriso si vede dalla riga delle labbra che scende al centro, o dalla bocca larga con i denti. La bellezza: la parte importante su un punto dei terzi o al centro, un volto non tagliato dal bordo, lo sfondo morbido dietro le persone nitide. Le misure sono prudenti: nel dubbio non dicono niente, e chi strizza gli occhi ridendo non perde punti. Entrano nel punteggio e nel perché, per esempio «tre persone, due sorrisi», o «Però qualcuno ha gli occhi chiusi.» Se con le foto vere non bastano, un modello in più sarà una decisione nuova.
- **I modelli dell'occhio** (decisione N3, presa il 14 dicembre 2026, dopo la prova sulle foto vere): per i volti YuNet, lo stesso di Menabò; per dire che cosa mostra la foto EfficientNet-Lite0 (modello A, 1000 cose, anche i luoghi); per trovare persone, animali e oggetti con il loro riquadro EfficientDet-Lite0 (modello B, 80 cose). A e B si completano e si usano tutti e due. Nitidezza, luce, parte importante e doppioni si misurano con il codice, senza modelli. Tutti girano nel motore di Phoenix, sul computer; le licenze sono MIT e Apache 2.0.
- **Dove si pubblica** (decisione N7, presa il 14 dicembre 2026): il repository diventa pubblico e l'app si pubblica gratis su GitHub Pages, come Menabò. Il codice resta protetto dalla licenza, e nei file non ci sono dati personali.

## 3. Principi

Ogni scelta futura si misura su questi principi.

1. **Integrità.** Una foto si ingrandisce, si rimpicciolisce, si ritaglia e si sposta. Non si stira mai: tiene sempre le sue proporzioni. Un soggetto importante non si taglia mai.
2. **Gerarchia.** Una foto fa da protagonista, poche fanno da comprimari, le altre fanno da coro. La protagonista occupa più spazio, ma non schiaccia le altre.
3. **Composizione organica.** Niente righe e colonne. Le foto si incontrano dove si somigliano, e le cuciture passano lontano dai soggetti.
4. **Le foto restano tue.** Tutto avviene sul computer. Gli originali non si toccano.
5. **Ogni collage è unico.** Ogni volta il collage nasce diverso, ma il progetto lo ricorda, quindi si può sempre ritrovare uguale.
6. **Bello da fare, non solo da vedere.** Il percorso dal cielo alla fiamma deve dare piacere, restando calmo e chiaro.
7. **Si capisce il perché.** L'app dice in parole semplici perché ha scelto una foto, per esempio «nitida, tre sorrisi».
8. **Per tutti.** Tutto si fa anche con la sola tastiera, e chi la usa vede sempre dove si trova. Chi usa un lettore di schermo sente che cosa succede. Le scritte hanno un contrasto di almeno 4,5 a 1. Chi chiede al sistema meno movimento non vede animazioni, e gli effetti si possono spegnere.

## 4. Il percorso

### 4.1 Il cielo

Apri una cartella. Le foto diventano stelle e si raccolgono in costellazioni di ricordi, per giornata e per somiglianza, ciascuna con un nome proposto, come «L'estate al mare». Passando su una stella si vede la sua foto. Si prende una costellazione, se ne uniscono due, oppure si scelgono le stelle una per una.

### 4.2 La cenere

Le foto scelte cadono e diventano braci. L'app le guarda una per una e accende le migliori; le altre restano grigie. La grandezza della brace mostra la gerarchia: la più grande e luminosa è la protagonista, le medie sono i comprimari, le piccole il coro.

- Passando sopra a una brace grigia la si riaccende; un clic su una brace accesa la spegne.
- Un doppio clic su una brace accesa, «soffiare forte», la fa diventare protagonista.
- In basso, il conto delle braci accese e il suggerimento: «equilibrato» fino a 15, «ricco» da 16 a 30.

### 4.3 La fiamma

Le braci girano in un vortice, la fenice sale e il collage nasce dal basso, dietro un fronte di fuoco. Mentre si compone, a matita, si vedono le cuciture. Alla fine, «Un'altra fiamma» propone un altro collage con le stesse foto; «Torna alla cenere» permette di cambiare la scelta.

### 4.4 Il timbro

Si salva il progetto e si esporta il collage (vedi sezione 6).

### 4.5 Gli stili di fusione

- **Morbido:** le foto si sciolgono una nell'altra, con sfumature larghe e mosse (o, a scelta, con cuciture strette).
- **Carta:** bordi netti e una leggera ombra, come foto appoggiate sul tavolo.
- **Istantanee sparse:** cornici bianche e foto un po' ruotate, come istantanee sparse su un fondo.

### 4.6 Le modalità

- **Automatica:** un clic, e l'app fa tutto.
- **Guidata:** si sceglie la protagonista, lo stile e l'atmosfera, e l'app compone.
- **Serie** (dopo la prima versione): da una raccolta grande nasce un collage per ogni costellazione, tutti con lo stesso stile, come le pagine di un album.
- **Artigiana** (con la bottega, dopo la prima versione): la bottega aperta da subito, per chi vuole il controllo.

## 5. Come compone

### 5.1 Capire ogni foto

Per ogni foto, l'intelligenza artificiale locale cerca:
- **chi o cosa c'è:** volti, persone, animali, oggetti in primo piano;
- **la parte importante:** dove cade lo sguardo, anche senza persone. È la zona da non tagliare mai;
- **la qualità:** nitidezza, luce, occhi aperti, sorrisi;
- **la bellezza:** composizione, colori, profondità;
- **il momento:** data e ora, per tenere vicine le foto della stessa giornata;
- **i doppioni:** tra foto quasi uguali tiene la migliore.

### 5.2 La gerarchia

Ogni foto riceve un punteggio di importanza. La protagonista è una sola e occupa circa un quarto o un terzo del foglio, spesso su un punto forte come nella regola dei terzi. I comprimari sono due o tre, di media grandezza. Il coro sono le altre, più piccole, che danno ritmo e contesto.

### 5.3 Il racconto

- **Gli sguardi:** una persona che guarda a destra va a sinistra, così guarda dentro la scena.
- **Gli orizzonti:** il mare di due foto vicine si allinea.
- **I colori:** le foto con toni simili stanno vicine, e le cuciture spariscono.
- **Il tempo:** le foto dello stesso momento formano piccole isole.
- **L'equilibrio:** il peso visivo, cioè luce, contrasto e volti, si distribuisce in modo vivo ma bilanciato.
- **Il respiro:** zone calme, come cielo, acqua o prato, separano le foto più ricche.

### 5.4 La fusione

Nello stile morbido le cuciture passano dove le foto si somigliano, sempre fuori dalle parti importanti. Le sfumature fondono i colori in una fascia larga e i dettagli in una fascia stretta, così non restano gradini né doppie immagini. Si può scegliere un leggero accordo dei colori tra le foto.

### 5.5 Le garanzie

- Una foto si ridimensiona sempre nello stesso modo in larghezza e in altezza: mai deformata.
- Un soggetto importante non viene mai tagliato da un bordo o da una cucitura.
- Se una foto è troppo piccola per la stampa scelta, l'app lo dice e propone una misura adatta.

## 6. Opzioni, progetto ed esportazione

### 6.1 Le opzioni

- **Formato:** 1:1, 4:5, 3:2, 4:3, 16:9, A4 e A3 in verticale e in orizzontale, e una misura libera. Le misure di stampa sono in centimetri, con i punti per pollice.
- **Quante foto:** automatico, oppure un numero scelto, fino a 30.
- **Stile di fusione:** morbido, carta, istantanee sparse.
- **Atmosfera:** colori naturali, caldi, freddi, oppure un bianco e nero comune a tutte le foto.
- **Sfondo** (per carta e istantanee): preso dalle foto stesse, un colore, o una carta.
- **Ordine:** libero, oppure seguendo il tempo da sinistra a destra.
- **Stampa:** margine bianco, abbondanza per il taglio, segni di taglio nel PDF.

### 6.2 Il progetto «Phoenix»

Il progetto ricorda tutto: quali foto, dove stanno nel collage, le cuciture, le scelte fatte e il seme che rende il collage unico. Riaprendolo si ritrova lo stesso collage. Non copia le foto: sa dove sono. Quando si riapre un progetto, l'app chiede una volta di aprire di nuovo la cartella delle foto, perché il browser non le può cercare da solo. Una versione «portatile», per spostarlo su un altro computer, può includere delle copie delle foto.

### 6.3 L'esportazione

- JPEG, PNG e PDF escono dalla stessa composizione, anche tutti insieme, senza rigenerare niente.
- Il PDF ha la misura vera del foglio, A4 o A3, pronto per la tipografia.
- I file esportati non portano con sé il luogo delle foto né i dati della fotocamera.
- Un file esportato non sovrascrive mai un altro file: se il nome c'è già, si aggiunge un numero.

## 7. Tecnologia

- **App web installabile**, in HTML, CSS e JavaScript, senza librerie esterne pesanti. Si costruisce con un piccolo programma che riunisce i pezzi in un file solo.
- **Le cartelle** si aprono dal browser. Chrome ed Edge sono i principali, perché permettono di aprire cartelle intere e di salvare. Gli altri browser funzionano in modo ridotto.
- **Il calcolo pesante** gira in secondo piano, così la pagina resta fluida.
- **L'intelligenza artificiale** usa piccoli modelli liberi, con licenza compatibile, che stanno dentro l'app: si scaricano dallo stesso indirizzo dell'app, mai da altri siti, e poi funzionano senza internet. I loro nomi e le loro licenze stanno nella scheda «Informazioni».
- **Le prove** sono automatiche e usano solo immagini generate dal codice.
- **Le app per Mac e Linux** vengono dopo la versione web e ne riusano il codice.

## 8. Cosa resta fuori dalla prima versione

- La bottega: spostare e ingrandire a mano, il fermaglio, togli e rimetti, ridisegnare la parte importante. Il fermaglio, togli e rimetti sono arrivati con la versione 1.4.0; spostare e ingrandire con la 1.5.0; il cerchio della parte importante con la 1.6.0.
- Le modalità serie e artigiana.
- Più di 30 foto e la selezione intelligente da centinaia di foto. Sono arrivate con le versioni 1.7.0 (il cielo con tante foto) e 1.8.0 (il setaccio).
- Le app per Mac e Linux.
- Video, animazioni da condividere, assistente a parole.

## 9. Evoluzioni future

- **La bottega:** spostare e ingrandire una foto con il mouse, mentre le altre si riadattano; il fermaglio, che blocca una foto mentre «Un'altra fiamma» rifà il resto; togliere e rimettere; ridisegnare la parte importante con un cerchio.
- **Selezione intelligente:** si caricano decine o centinaia di foto, e l'app sceglie le più significative. Arrivata con le versioni 1.7.0 e 1.8.0.
- **Album:** più pagine coerenti, con un ritmo da sfogliare.
- **Collage animato:** un breve video in cui la scena si compone.
- **Collage da video:** l'app sceglie i fotogrammi migliori di un filmato.
- **Strati:** una persona separata dal suo sfondo, davanti al paesaggio di un'altra foto.
- **Assistente a parole:** «più allegro», «la nonna al centro», con un modello che lavora sul computer.
- **Stili ispirati a correnti fotografiche**, mai a un autore vivente.
- **Una descrizione a parole del collage**, per chi non vede.

## 10. Decisioni aperte

Si propongono, non si prendono da soli. Quando una viene presa, passa nella sezione 2 con la data.

Per ora non ci sono decisioni aperte.

## 11. Piano a tappe

Ogni tappa finisce con una prova e si ferma per il via libera.

1. **Fondamenta.** La pagina vuota installabile, il programma che la costruisce, le prove automatiche, le foto di prova generate dal codice.
2. **Il cielo.** Aprire una cartella, leggere le foto, fare le miniature, raccogliere le costellazioni per giornata e per colore.
3. **La cenere.** Scegliere le foto, braci accese e spente, il limite di 30 e il suggerimento «equilibrato» o «ricco».
4. **L'occhio.** L'analisi sul computer: volti, nitidezza, luce, parte importante, doppioni.
5. **La gerarchia.** Il punteggio, la protagonista, i comprimari e il coro; «soffiare forte»; il perché di ogni scelta.
6. **La disposizione.** Le foto sul foglio senza griglia, con le proporzioni giuste e le regole del racconto.
7. **Lo stile morbido.** Le cuciture e le sfumature.
8. **Gli stili carta e istantanee sparse.**
9. **La fiamma.** Il vortice, la fenice, il collage che nasce sotto gli occhi; il movimento ridotto.
10. **Formati e opzioni.** Tutte le misure, l'atmosfera, lo sfondo, l'ordine.
11. **Il progetto «Phoenix».** Salvare, riaprire e ritrovare lo stesso collage.
12. **L'esportazione.** JPEG, PNG e PDF dalla stessa composizione, a piena misura.
13. **Rifinitura.** Accessibilità, prove complete, scheda «Informazioni»: la prima versione.

Dopo la prima versione: la bottega, poi le app per Mac e Linux, poi la selezione intelligente.
