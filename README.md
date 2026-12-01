# Bandeja Boys

## Punti iniziali FantaBandeja

Un nuovo partecipante può ricevere un accredito iniziale per la stagione corrente, su decisione esplicita dell’amministratore. La classifica lo mostra come **Punti iniziali** con la motivazione e lo somma ai successivi punti campionato; vittorie, round giocati e punteggio fantasy restano quelli ottenuti nelle partite. L’accredito vale soltanto per la stagione indicata ed è assegnato tramite amministrazione fidata. Il rilascio richiede Hosting e Firestore Rules; il notifier resta invariato e usa i profili già letti.

## Tornei del gruppo

Durante il gioco la vista **Turno in corso** riunisce timer, risultati dei campi e conferma del turno; **Classifica** e **Dettagli** separano consultazione e impostazioni. Al passaggio successivo la pagina torna ai comandi del nuovo turno, senza cercarli tra iscritti e regolamento. Nei gironi a tempo, **Concludi turno** ferma anticipatamente il timer per tutti dopo conferma dell’organizzatore/admin: i punteggi restano modificabili e servono comunque tutti i risultati prima di proseguire. La simulazione privata segue lo stesso flusso.

Nel menu account di tutti i membri compare **Tornei** (`#tornei`). Chiunque può creare un torneo: salva una bozza privata, sceglie data/ora italiana, circolo, campi disponibili e formula, poi pubblica e condivide il link. La gestione spetta al creatore e a Jury; le bozze sono leggibili solo da loro. Gli altri membri vedono i tornei pubblicati nell’elenco e possono iscriversi fino a **un’ora prima dell’inizio**; nelle coppie scelte entrambi devono confermare il compagno. Sono disponibili **Americano**, **Mexicano**, **girone all’italiana** ed **eliminazione diretta con finalina**, con descrizioni e criteri di classifica nella pagina.

Alla chiusura delle iscrizioni l’organizzatore (o Jury) prepara il tabellone. Da quel momento si può giocare anche prima dell’orario previsto: nei gironi a tempo organizzatore e Jury avviano il timer quando tutti sono pronti. I risultati sono disponibili dopo l’avvio effettivo del timer (dopo il sorteggio per le formule senza timer), senza aspettare l’ora programmata. Organizzatore e Jury possono inserire/correggere qualsiasi risultato; i giocatori coinvolti solo quello della propria partita, salvo modalità solo organizzatore. Confermando ogni turno si bloccano i relativi risultati; nell’ultimo turno viene assegnato il podio. Nessuna prenotazione automatica e nessuna modifica a Fanta, giudizi o storico ordinario. I pari merito completi sono espliciti, non risolti per ordine alfabetico.

In **Dettagli → Gestione torneo**, creatore e Jury possono correggere le coppie fisse sorteggiate dal computer prima del primo risultato o timer. Possono anche modificare gli avversari nei turni ancora da giocare: la scelta di una squadra o di un giocatore scambia automaticamente i due posti nello stesso turno. Il girone conserva tutte le sfide una volta sola; le partite con risultati e i turni già avviati non cambiano. Le correzioni funzionano anche nella simulazione privata e non modificano le coppie scelte reciprocamente dai giocatori.

Regole, limiti e fonti: [docs/tournaments.md](docs/tournaments.md). Rilascio: Hosting, Firestore Rules e indici `tournaments(published, startsAt)` e `tournaments(createdBy, startsAt)`; nessuna migrazione e nessun nuovo servizio. Collaudo permessi senza dati reali: `npm run test:rules:tournaments` (ADC autorizzato al progetto).

### Girone a tempo e ospiti

Il **girone a tempo** si adatta a numero di iscritti, campi prenotati e durata totale disponibile: nessun preset obbligatorio. Imposta capienza (6–32, pari), campi (1–8), tempo totale (15–720 minuti), riscaldamento e cambi; l’app propone turni, durata delle partite, riposi e margine. Con 10 giocatori, 2 campi e 90 minuti propone 5 turni da 15 minuti; con 12 giocatori sugli stessi campi propone 8 turni da 8 minuti. Tutte le coppie fisse si incontrano e giocano lo stesso numero di partite. Se non restano almeno 5 minuti per incontro l’app indica il tempo minimo necessario, senza eliminare partite o persone. Al sorteggio il programma viene ricalcolato sugli iscritti effettivi e congelato; un numero dispari impedisce il via. I tornei già avviati e quelli legacy a durata fissa non cambiano automaticamente.

**Massimo partecipanti** è un campo numerico scrivibile e comprende membri e ospiti; raggiunto il limite le iscrizioni si fermano, senza obbligo di riempire tutti i posti. Restano i limiti della formula (massimo 32) e non si può scendere sotto gli iscritti esistenti. **Modifica torneo** è disponibile per ogni formula: il creatore modifica i propri tornei prima del cutoff, solo Jury può modificare anche quelli degli altri e intervenire a iscrizioni chiuse prima del sorteggio. Dal primo iscritto formula, coppie e punti totali per incontro sono protetti; nel girone si può ancora cambiare **Durata delle partite** tra set e partite a tempo, conservando iscritti e compagni. Cambiare data aggiorna il cutoff e può riaprire le iscrizioni. Dopo il sorteggio (o su tornei conclusi/annullati), Jury può correggere soltanto nome e circolo: tabellone, iscrizioni e risultati restano intatti.

Solo Jury vede **Tornei → Simulazione privata**: esempio 10 giocatori/2 campi/90 minuti con dati fittizi, oppure **Prova in privato** per copiare le impostazioni di un torneo. Può saltare al via, compilare risultati, far scadere i timer e provare il podio. La prova rimane nel browser di quel dispositivo e non scrive su Firestore, non manda notifiche e non modifica tornei/Fanta/statistiche. Non è pubblicabile; gli altri account non possono aprirla nemmeno dal link. Istruzioni complete in [docs/tournaments.md](docs/tournaments.md).

Il timer condiviso viene avviato dall’organizzatore, continua dopo un ricaricamento e non avvia da solo il turno successivo. Sono ammessi pareggi: 3 punti per vittoria, 1 per pareggio, 0 per sconfitta; poi differenza game e game fatti. Si contano i game completati, con punto secco sul 40–40, finendo il punto in corso alla scadenza. Ritardi e punti aggiuntivi consumano il margine: la fine entro il budget richiede di rispettare cambi e programma. L’avviso sonoro opzionale richiede la pagina aperta e il dispositivo attivo.

Creatore e Jury possono **aggiungere partecipanti esterni** per nome, gestirne il compagno e rimuoverli fino alla chiusura delle iscrizioni. Il nome di un ospite già iscritto resta correggibile da **Dettagli → Iscritti → Modifica nome** anche dopo il sorteggio, durante il torneo e dopo la conclusione o l’annullamento; identità, compagno, tabellone e risultati non cambiano. Gli ospiti occupano posti reali, partecipano al sorteggio e alla classifica senza creare account. I risultati vengono inseriti dall’organizzatore/admin o dai membri coinvolti, secondo l’impostazione del torneo. I tornei a set già esistenti non cambiano.

## Campi, preferiti e posto fisso

Ogni nuovo slot permette di scegliere **Oasi Boschetto**, **Tennis Club Mantova**, **Sport City Mantova**, **Time to Padel** a Gazoldo degli Ippoliti, **Beach Stadium** a Bagnolo San Vito oppure **Insla**. Il circolo è visibile anche prima della prenotazione e viene usato per promemoria e calendario; la conferma della prenotazione resta un’azione separata. Gli slot precedenti senza identificativo del circolo restano all’Oasi, senza migrazioni o modifiche allo storico.

Negli slot del **Tennis Club Mantova** ancora da prenotare, **Scegli campo su Tennis Club** apre in una nuova scheda il calendario Padel sul giorno dello slot, calcolato nel fuso di Roma. Wansport usa l’account personale di chi apre il link: lì si controllano disponibilità, orario e campo e si conclude la prenotazione. Il link non prenota automaticamente e non aggiorna Bandeca; dopo aver prenotato, occorre usare **Segna come prenotato** nello slot.

**Nuovo slot** apre il modulo con una sola proposta: **domani alle 18:30 al Tennis Club Mantova**, durata 90 minuti. “Domani” segue il calendario di Roma e viene ricalcolato a ogni apertura, indipendentemente dai campi preferiti. Tutti i valori restano modificabili; **Aggiungi slot** e **Duplica** permettono di inserire altre proposte.

In **Profilo → Campi preferiti** puoi selezionare più circoli. La bacheca si apre filtrata sui preferiti; **Tutti i campi** e le caselle del filtro cambiano soltanto la vista corrente. **Ripristina i preferiti** recupera la scelta salvata. Nessun preferito significa tutti i campi. Il posto fisso si applica **soltanto ai nuovi slot nei circoli preferiti**, mantenendo il limite globale di tre utenti per fascia sovrapposta. Cambiare preferenze o riprogrammare uno slot non altera iscrizioni già presenti.

**Campi e costi** è raggiungibile dalla bacheca e dal menu account; il nome di Tennis Club, Sport City, Time to Padel e Beach Stadium sullo slot apre la relativa scheda. Link diretti: `#campi/tennis-club-mantova`, `#campi/sport-city-mantova`, `#campi/time-to-padel` e `#campi/beach-stadium`. Fonti ufficiali consultate il 15 settembre 2026 per Tennis Club e Sport City: il listino estivo TCM scade il 31 ottobre; per Sport City il prezzo “da 40 €/ora” non è presentato come costo a persona o prezzo di 90 minuti. Quote associative, requisiti e listini non verificati sono marcati **da confermare**. I contenuti editoriali e le fonti sono in `src/components/VenuesPage.tsx`; il catalogo in `src/lib/venues.ts`.

Rilascio: pubblicare Hosting e Firestore Rules (campo profilo `preferredVenueIds`). Non occorrono migrazioni, nuove letture periodiche o deploy dello scheduler.

**Time to Padel** è disponibile anche nei preferiti, nei filtri della bacheca e nei tornei. La scheda `#campi/time-to-padel` riporta Via Premana 26, tre campi indoor e il collegamento alle prenotazioni [AnyTimes](https://timetopadel.anytimes.it/), dalla [scheda del circolo](https://www.anytimes.it/club/time-to-padel/) consultata il 14 ottobre 2026. Tariffe e tesseramento sono da confermare con la struttura.

**Beach Stadium** è disponibile per slot, preferiti, filtri e tornei. La scheda riporta Via Marco Biagi 14 a Bagnolo San Vito, due campi coperti e riscaldati in inverno, contatti e il rimando a Wansport dal [sito ufficiale](https://beachstadium.it/sport/padel), consultato il 5 novembre 2026. Tariffe e tesseramento restano da confermare. Le Rules ammettono `beach-stadium` e fino a cinque circoli preferiti distinti.

**Insla** compare soltanto nel selettore del campo dei moduli slot (creazione, aggiunta e modifica). Il nome resta leggibile nello slot, nella prenotazione e nel calendario, senza link o scheda in **Campi e costi**. Non compare nei preferiti, nei filtri per circolo o nei tornei; gli slot Insla sono visibili con **Tutti i campi**.

## Interfaccia classica e anteprima

La classica resta la visualizzazione predefinita. In **Profilo → Interfaccia** ogni giocatore può scegliere **Nuova — anteprima** e premere **Salva profilo**: la scelta viene conservata per il suo account, anche sugli altri dispositivi. È sempre possibile tornare alla classica.

Per provare senza cambiare la preferenza: [nuova interfaccia](https://bandeja-boys.web.app/?ux=nuova) oppure [classica](https://bandeja-boys.web.app/?ux=classica). Il parametro valido prevale sul profilo; salvando il profilo diventa permanente la scelta mostrata nel modulo e il parametro viene rimosso. Annullando non cambia nulla. L’anteprima online usa gli stessi dati reali: iscrizioni e modifiche non sono simulate.

Dettagli, perimetro del rilascio e collaudi in [docs/restyling.md](docs/restyling.md).

In tutte le form, il tocco su input, select e aree di testo non aggiunge contorni o aloni di focus. La navigazione con Tab mantiene l’indicatore visibile, anche con una tastiera collegata al telefono. La digitazione sulla tastiera virtuale conserva la modalità touch; gli errori dei campi restano evidenziati.

Anche nella nuova interfaccia la bacheca mostra il campo con quattro posti: titolari con nome e foto/iniziale, oppure “Posto libero”. Il campo è compatto in altezza, senza ridurne la larghezza; può crescere quando servono più righe per nomi lunghi o ospiti. Le riserve restano sotto il campo; i numeri indicano l’ordine di iscrizione, non la composizione delle coppie.

Sulla bacheca mobile della nuova interfaccia, **Campi** e **Prenotazione** restano affiancati. Aprendo **Campi**, l’elenco compare in un pannello separato sotto entrambi, senza sovrapporre i controlli.

Il menu **Altre azioni** della nuova interfaccia si apre sopra o sotto in base allo spazio visibile, senza spostare lo slot. Sugli schermi bassi scorre internamente e resta fuori dall’area coperta dalle barre fisse.

La navigazione mobile della nuova interfaccia è allineata al fondo di un contenitore ancorato in alto e alto quanto il viewport dinamico (`100dvh`, fallback `100vh`), per evitare lo spostamento delle barre `bottom: 0` durante lo scroll su iOS. Conserva la safe area inferiore, non intercetta i tocchi fuori dai pulsanti e torna nella testata da 1050 px.

Mini sito privato per organizzare le partite di padel del gruppo: sondaggi settimanali, quattro titolari in ordine di adesione, riserve, sostituzioni, conferma del campo e campionato FantaBandeja.

## Online

Il sito è disponibile su [bandeja-boys.web.app](https://bandeja-boys.web.app). L'istanza usa il progetto Firebase `bandeja-boys` sul piano gratuito Spark, senza account di fatturazione collegato.

## Cosa fa

- **Condivisione degli slot**: **Condividi slot** apre il menu di condivisione di sistema quando disponibile, altrimenti copia il link (o lo mostra selezionabile se il browser blocca la clipboard). Il link `#slot/{pollId}/{slotId}` apre direttamente la scheda corretta su web e mobile, anche dopo l’accesso e fuori dai filtri o dai campi preferiti del destinatario. Gli slot passati/archiviati restano consultabili; un link eliminato o non valido mostra un messaggio dedicato. Non iscrive automaticamente nessuno e non cambia le preferenze. Rilascio del solo Hosting.
- **Interfaccia Clubhouse mobile-first**: navigazione diretta Bacheca / Partite / Fanta / Statistiche, in basso sul telefono e in alto sul desktop. Gli slot mostrano un’unica rosa compatta con foto o iniziali centrate e lo stato personale separato dalla prenotazione; i filtri includono posti liberi e proprie iscrizioni (anche riserve). Le azioni gestionali hanno etichette nel menu sovrapposto “Altre azioni”. La riserva può scegliere **Passa a titolare** quando c’è posto, senza uscire e rientrare; ospiti e riserve hanno righe leggibili. Partite personali prossime/giocate sono separate; su mobile il titolo generale Partite precede i selettori Le mie/Gli altri e Prossime/Giocate, con schede compatte che mantengono date, prenotazioni, giudizi e referti. Lo storico si mostra a blocchi e il selettore delle statistiche permette la ricerca per nome. Su telefono la testata, il riepilogo personale e i filtri sono compatti: i match iniziano prima, Campi si espande per mostrare selezioni e Campi e costi. Desktop e interfaccia classica conservano la presentazione precedente. Logo e palette originali restano invariati. Dettagli in [docs/restyling.md](docs/restyling.md).
- **Navigazione e stagioni FantaBandeja**: una plancia interna separa **Partite**, **Classifica** e **Risultati** e lascia visibile un solo contenuto alla volta. La testata compatta mantiene il titolo, il menu della stagione e **Come si gioca**; descrizione, stato e countdown sono in fondo alla pagina, in **Informazioni sulla stagione**, chiuso inizialmente. Nell’archivio l’avviso di sola consultazione resta visibile accanto alla scelta della stagione. Soltanto la tab **Partite** mostra il numero delle formazioni aperte, affiancato al titolo anche sugli schermi più stretti; **Classifica** e **Risultati** non mostrano contatori. **Partite** contiene soltanto le formazioni ancora aperte delle partite in cui l’utente non è tra i quattro titolari e può quindi schierare una coppia; il contatore esclude le proprie partite in campo, che restano consultabili nei risultati dopo il blocco; appena scatta il blocco, il round passa in cima a **Risultati** come “in calcolo”, prima dell’archivio concluso. La stagione **Estate 2026** comprende tutte le partite fino alle 23:59 del 27 settembre nel fuso `Europe/Rome`; allo scoccare della mezzanotte parte automaticamente **Inverno 2026/27** con classifica e punti separati. Fino alla chiusura si vedono soltanto l’estiva e il suo countdown, senza un selettore anticipato; dal 28 settembre compaiono entrambe le stagioni, con l’invernale selezionata per default e l’estiva consultabile in sola lettura. L’app assegna ogni round dalla data effettiva della partita, quindi un calcolo completato dopo la mezzanotte non sposta il match nella stagione successiva e non richiede alcuna migrazione dello storico. Lo storico mostra quattro round alla volta, apre soltanto il più recente e lascia collassati gli altri, con riepilogo di vincitore e punteggio personale prima dei dettagli; **Mostra altri** carica progressivamente il resto dell’archivio. Le tab seguono il pattern ARIA completo anche da tastiera, gli errori permettono di riprovare senza ricaricare tutta l’app e il regolamento resta disponibile dal pulsante “Come si gioca”.
- Registrazione e accesso con email e password; dal menu account ogni giocatore può cambiare soltanto il nome visibile, aggiungere o rimuovere una foto profilo e scegliere quali categorie di notifica ricevere. Le nove preferenze indipendenti coprono sveglia del lunedì, nuovi slot, formazione completa, sostituzioni, campo da prenotare, partita a 24 ore, partita a 2 ore, giudizi post-partita e FantaBandeja; la scelta vale per tutti i dispositivi dell’account. Il menu si chiude al primo clic o tocco esterno e con il tasto `Esc`, senza interrompere le interazioni al suo interno. Email e password non sono modificabili dalla sezione profilo. Il nome resta l’unico mostrato nell’interfaccia e non viene mai ricavato dall’indirizzo email; un cambio nome che contiene la sottostringa `Evi`, senza distinzione tra maiuscole e minuscole, viene rifiutato mostrando il bordo rosso e l’errore direttamente sotto il campo.
- **Posto fisso facoltativo** nelle impostazioni del profilo: un giocatore può scegliere un giorno della settimana e una fascia oraria in intervalli di 30 minuti. Quando viene pubblicato un nuovo slot che inizia e finisce interamente dentro quella fascia, il giocatore viene aggiunto automaticamente come titolare e riceve una notifica personale. Ogni intervallo può essere coperto da non più di tre posti fissi, anche quando le fasce si sovrappongono solo in parte, così resta sempre almeno un posto per le adesioni normali. La preferenza vale soltanto per gli slot creati in seguito: modificarla o disattivarla non cambia adesioni già effettuate, e spostare uno slot esistente non applica nuovamente l’automatismo.
- Creazione di uno o più slot scegliendo direttamente data, ora e durata per ciascuna proposta, senza selezionare una settimana; ogni riga è duplicabile al giorno seguente mantenendo ora e durata. Prima della pubblicazione, un avviso rosso indipendente segnala ogni proposta che coincide per data e ora con uno slot già presente, senza impedirne il salvataggio intenzionale. La settimana non viene salvata negli slot: la bacheca raggruppa al volo tutte le proposte dalla data reale, nel fuso `Europe/Rome`, e mostra sempre intervalli lunedì-domenica come **Padel · 27 lug – 2 ago 2026**. Due pubblicazioni separate nella stessa settimana confluiscono quindi nella stessa scheda, anche negli avvisi. Data, ora e minuti hanno controlli separati anche su iPhone, e i minuti disponibili sono soltanto `00` e `30`: ogni slot resta automaticamente **Orario indicativo** finché il campo non viene prenotato, poi passa a **Orario confermato**.
- Modifica di data, ora e circolo degli slot già pubblicati senza perdere adesioni, riserve, prenotazione o cronologia. Il pulsante **Modifica slot** permette di scegliere uno dei circoli disponibili anche dopo la prenotazione; in quel caso il nome del campo confermato segue la nuova scelta, mantenendo autore e data della conferma. Spostando uno slot, questo compare automaticamente nella settimana corrispondente alla nuova data senza aggiornare metadati separati. Ogni slot può essere eliminato, compreso l’ultimo di un gruppo tecnico: la conferma chiarisce che adesioni e riserve verranno rimosse e, per un campo prenotato, ricorda di annullare anche presso il circolo indicato.
- Aggiunta diretta di ogni slot al calendario personale: un clic sull’icona apre l’anteprima di sistema su iPhone o scarica un evento `.ics` intitolato semplicemente **Padel**, con ora locale italiana, durata, Oasi Boschetto, stato indicativo o confermato e due avvisi preimpostati, 24 ore e 1 ora prima. Il file include la definizione CET/CEST, così l’orario proposto non viene spostato durante l’importazione. Le azioni Calendario, Cronologia, Modifica ed Elimina usano icone compatte con etichette accessibili.
- Su iPhone tutti i controlli delle form mantengono almeno `16px`, il viewport disabilita lo zoom e data, ora e minuti si dispongono su due righe senza sovrapporsi né uscire dai bordi del modal. I modal impostano il focus iniziale una sola volta e non lo sottraggono al calendario durante gli aggiornamenti.
- La web app installata controlla la release pubblicata all’apertura, al ritorno in primo piano, al recupero della connessione e ogni cinque minuti. Se trova una versione nuova, ricarica con un parametro cache-busting conservando eventuali deep link; un tentativo recente evita cicli di refresh, ma dopo 30 secondi la stessa release torna ritentabile se WebKit ha riproposto il vecchio documento. In questo modo gli aggiornamenti arrivano su iPhone senza reinstallare l’app. Un aggiornamento ponte del service worker forza inoltre una navigazione cache-busting per recuperare le vecchie installazioni iOS che precedono questo controllo o sono rimaste ferme su un tentativo fallito.
- In qualsiasi pagina autenticata su mobile si può trascinare verso il basso partendo dalla cima del contenuto visibile: superata la soglia, al rilascio il pull-to-refresh ricarica dati e applicazione con un URL univoco, conservando filtri e deep link. Il gesto funziona anche in “I miei match”, “Gli altri match”, “Statistiche”, “FantaBandeja”, “Le mie notifiche”, nel profilo e nei form aperti come modal, ma si arma soltanto se il relativo contenitore di scroll è già in cima.
- Il logo conserva il lime fluorescente originale e unisce le due parole in una targhetta compatta: **BANDEJA** poggia su un fondo acquamarina chiaro, mentre **BOYS** prosegue senza spazio su un riquadro blu con giunzione diagonale. Il padding verticale compensa otticamente le metriche del font anche su iPhone.
- Scelta esplicita al momento dell’adesione: ogni giocatore può segnarsi come **Titolare** oppure direttamente come **Riserva**. I quattro posti da titolare e la lista d’attesa mantengono l’ordine cronologico.
- Giocatori ospiti senza account: qualunque membro può usare l’icona con la persona e il `+`, scrivere un nome e aggiungere un esterno come **Titolare** o **Riserva**. L’ospite entra nello stesso ordine cronologico degli altri, può completare la formazione da quattro e può essere rimosso da qualunque membro autenticato, non soltanto da chi lo ha aggiunto; la prima riserva viene promossa con le regole normali. Il comando di rimozione usa un’icona cestino ben visibile accanto alla targhetta tratteggiata **Ospite**. Anche i vecchi record con UID sintetico o autore dell’inserimento, ma privi del flag `isGuest`, restano riconosciuti come esterni. Non avendo un account, l’ospite non riceve push e non compare tra i compagni da giudicare; aggiunta e rimozione conservano nell’audit il membro che le ha eseguite. Un utente presente nella raccolta dei profili resta invece un membro registrato e non può essere rimosso con questo comando.
- Gestione amministrativa della formazione: soltanto l’account di Jury vede lo scudo nella scheda dello slot e può aggiungere direttamente qualunque membro registrato, rimuovere giocatori o spostarli tra titolari e riserve senza una conferma del diretto interessato. Il pannello mantiene il limite di quattro titolari; per promuovere una riserva quando la formazione è piena occorre prima retrocedere un titolare. La rimozione di un titolare continua a promuovere per derivazione la prima riserva e ogni intervento amministrativo viene registrato nella cronologia dello slot.
- Promozione automatica della prima riserva quando un titolare si ritira da una formazione completa.
- Sostituzione diretta: un titolare passa la propria posizione a un altro membro; se il sostituto era in riserva, il suo vecchio posto viene rimosso. Un tooltip accessibile chiarisce l’effetto prima dell’azione e il nuovo titolare riceve una push personale con il nome di chi ha sostituito e l’orario della partita.
- Stato dello slot immediatamente leggibile: raccolta adesioni, da prenotare, campo prenotato. Nella griglia desktop una fascia uniforme mantiene allineati campo, riserve e azioni: verde pieno per **Campo prenotato**, ambra per **Campo da prenotare**. L’azione **Segna come prenotato** registra con un solo tocco la prenotazione all’**Oasi Boschetto**, anche prima di raggiungere quattro giocatori.
- Filtro della bacheca sempre disponibile sotto l’header: **Tutti** mostra ogni slot futuro o in corso, **Da prenotare** raccoglie esclusivamente quelli con quattro titolari e campo non confermato, mentre **Prenotati** mostra soltanto le partite con campo confermato. Le riserve non concorrono al conteggio dei quattro giocatori. Ogni sondaggio può nascondere e riaprire localmente l’intero elenco degli slot, mantenendo visibili settimana, autore e conteggio senza modificare dati condivisi. I sondaggi aperti e archiviati restano ordinati dal primo slot più vicino; uno slot rimane in bacheca per tutta la propria durata e scompare automaticamente soltanto alla fine, senza essere eliminato da Firestore.
- Pagina personale **I miei match**, raggiungibile dal menu account: mostra in ordine cronologico soltanto i prossimi slot completi, con quattro titolari incluso il giocatore, distinguendo i campi confermati da quelli ancora da prenotare; conserva inoltre a ritroso lo storico delle partite complete, prenotate e concluse. Slot vuoti o incompleti, adesioni come riserva e vecchie proposte mai diventate partite non vengono inclusi. La pagina usa una vera voce nella cronologia del browser, quindi su iPhone lo swipe dal bordo sinistro, il pulsante Indietro e **Torna alla bacheca** riportano tutti alla schermata principale. Toccando un prossimo match si torna direttamente alla bacheca, il filtro passa a **Tutti** se necessario e l’inizio dello slot corrispondente viene portato sotto i filtri sticky ed evidenziato, anche quando Safari ripristina in ritardo la vecchia posizione di scorrimento. Ogni match giocato permette inoltre di compilare o modificare il proprio referto dei set.
- Pagina **Gli altri match**, anch’essa nel menu account: elenca a ritroso soltanto partite complete, prenotate e concluse in cui il giocatore corrente non era tra i quattro titolari. Ogni scheda mostra i quattro partecipanti e chiarisce che il volatile evidenziato è il giudizio medio del gruppo; sotto al verdetto scrive per esteso quanti giudizi ricevuti compongono la media, senza badge numerici ambigui. Quando esiste un referto, coppie e punteggi compaiono nello stesso tabellone per squadre di **I miei match**; in caso contrario la scheda dichiara esplicitamente che il referto non è stato aggiunto. Gli aggregati non contengono l’identità dei revisori; le singole schede restano riservate al loro autore.
- Pagina **Statistiche**, raggiungibile dal menu account o toccando un giocatore registrato in **Gli altri match**: apre una scheda consultabile per ogni membro e permette di filtrare tutto lo storico, le ultime dieci partite o una singola stagione. Presenze e minuti usano la stessa definizione di partita completa, prenotata e conclusa di **I miei match**; set, game, serate positive, tie-break e record vengono invece calcolati soltanto quando esiste un referto, mostrando sempre la copertura reale. La coppia di ogni set determina compagni e avversari, quindi i cambi di formazione interni alla partita restano corretti. **Coppie e rivali** mostra rendimento insieme o contro e assegna le etichette goliardiche soltanto dopo almeno tre set; le tre sintesi esplicitano quanti set sono stati vinti sul totale e traducono la differenza game in “game fatti in più”, “game subiti in più” oppure perfetta parità. **Storico** espone il bilancio di ogni partita. Il verdetto della voliera deriva esclusivamente dagli aggregati anonimi già condivisi e non rivela mai chi ha assegnato un giudizio. Tutti i valori sono derivati al volo: non esiste una seconda copia persistita delle statistiche.
- Referto condiviso dei set: uno dei quattro titolari sceglie per ogni set una delle tre sole coppie possibili, inserisce i due punteggi e può aggiungere fino a cinque set. Il riepilogo compare subito nella mini scheda dello storico come tabellone raggruppato per squadre: ogni riga identifica una coppia, ogni colonna il relativo set e un cambio di formazione apre un gruppo distinto. Riaprendo il referto si vedono coppie, risultati e autore dell’ultima modifica. Il documento è unico per partita, conserva i quattro partecipanti e l’autore originario; tutti i membri autenticati possono leggerne il risultato, mentre creazione e modifica restano riservate a un titolare registrato di quella partita. I nomi mostrati e salvati vengono riallineati ai profili correnti, mantenendo la copia storica soltanto per ospiti o account non più disponibili.
- **FantaBandeja**, raggiungibile dal menu account: per ogni partita futura prenotata con quattro titolari registrati, chi non è tra quei quattro schiera due giocatori e assegna a uno la fascia. Entrambi i riquadri della coppia scelta restano evidenziati in lime, anche dopo il secondo tocco. Il pulsante “Come si gioca” apre il regolamento completo senza lasciare la pagina. La scelta resta privata e modificabile fino all’orario d’inizio, poi viene bloccata e resa visibile insieme alle altre. Prima del via, ogni variazione dei titolari riallinea l’eventuale round esistente nella stessa transazione Firestore dello slot: una partita temporaneamente incompleta viene subito sospesa e nascosta, mentre il completamento ripristina la rosa corrente e rende obsoleta la giocata soltanto se è cambiato almeno un titolare. Il runner periodico conserva la riconciliazione ogni dieci minuti come fallback e crea i round nuovi. Il punteggio base deriva dalla media interna dei giudizi ricevuti: **Fagiano da brodo**, **Fagiano ubriaco**, **Fagiano spaesato**, **Pavone gonfiato** e **Aquilotto reale** valgono rispettivamente `4`, `5`, `6`, `7,5` e `9`; senza giudizi si usa il valore neutro `6`. Si aggiungono `+1,5` per più set vinti che persi (`-0,5` nel caso opposto) e `+0,5` a chi condivide la miglior differenza game positiva. Nei risultati di ogni round, la riga di ciascun giocatore mostra il volatile risultante e si può espandere per vedere il calcolo auditabile. La testata mobile dei round conclusi nella nuova interfaccia dispone data, settimana, vincitore e risultato personale in un unico riepilogo compatto, con apertura e chiusura del dettaglio. Su telefono nella nuova interfaccia, ogni giocatore occupa tutta la larghezza: Punti Fanta e punti campionato sono distinti, Mostra/Nascondi calcolo è esplicito e formule e importi restano nella scheda, anche confrontando più dettagli aperti. Il capitano vale `×1,5` e guadagna altri `+2` se condivide il giudizio medio migliore. Il round assegna `5`, `3` e `1` punti ai primi tre. A pari totale fantasy prevale il voto base più alto del capitano, poi la somma più alta dei voti base dei due giocatori. I voti base si confrontano prima di bonus, malus e moltiplicatore del capitano. Se anche questi criteri coincidono, le formazioni condividono il piazzamento e i punti. Gli spareggi sono spiegati in “Come si gioca”. La generale ordina per punti campionato, vittorie e punti fantasy grezzi; ogni nome è espandibile e mostra, round per round, i punti da piazzamento e i bonus presenza. Nella nuova interfaccia mobile, il dettaglio separa il totale dei punti da formazioni e in campo e presenta lo storico per mese, cinque risultati alla volta, con date brevi e motivi del punteggio completi; Mostra altri e Mostra meno agiscono solo sulla visualizzazione. Appena esistono un referto compatibile e tutte e quattro le schede dei titolari chiuse, il calcolo parte dieci minuti dopo l’ultimo dato ricevuto e normalmente appare al controllo periodico successivo. Se manca qualche scheda, dopo 24 ore dalla fine si usano i giudizi disponibili; a 48 ore il round viene annullato soltanto se manca ancora il referto. Se il referto viene inserito più tardi, un round annullato esclusivamente per quel motivo viene ricalcolato automaticamente e genera il normale risultato; gli altri motivi di annullamento restano definitivi. Una sostituzione invalida la vecchia giocata e chiede di ricomporla; una modifica di data, ora o durata aggiorna invece le scadenze del round senza invalidare la coppia finché i quattro titolari restano gli stessi. Ospiti e titolari del match non possono partecipare al relativo round. I round storici `ratings-v1` e `mvp-v2` conservano il dettaglio già materializzato per non riscrivere la storia.
- Punti in campo FantaBandeja: **Estate 2026** conserva `2` punti per titolare, oppure `3` per chi condivide il giudizio medio migliore (MVP nei modelli storici). **Inverno 2026/27**, dalle 00:00 italiane del 28 settembre, assegna invece `5/3/1/0` in base al totale individuale già salvato (`media giudizi + bilancio set + bonus differenza game`), senza aggiungere punti presenza. A pari totale si condividono posizione e premio, saltando le posizioni occupate: due primi prendono `5/5/1/0`. Il primo è il **Miglior giocatore della partita**, distinto dal **Miglior giudizio medio** che continua a determinare il bonus capitano. Formazioni, moltiplicatori, spareggi e vittorie Fanta restano invariati. Decide la data d’inizio della partita, non quella del calcolo: lo storico estivo non cambia neppure con ricalcoli tardivi. Piazzamenti e punti in campo sono visibili nei risultati e nel dettaglio della generale. Non servono migrazioni, nuove query, modifiche alle Rules o allo scheduler; rilascio Hosting.
- Autore della conferma e archivio dei sondaggi chiusi.
- Scorciatoia **Chiama Oasi Boschetto** nel menu account: su telefono apre direttamente il dialer con il numero `0376 290058` già compilato.
- Giudizi post partita: trenta minuti dopo la fine di un campo prenotato, ogni titolare registrato riceve una push e trova nell’app una scheda one-shot per assegnare a ciascun compagno registrato uno dei cinque livelli goliardici. Una nota ricorda di essere generosi e, nel dubbio, scegliere il volatile più alto. I livelli nascondono il punteggio interno usato da FantaBandeja; lo storico dell’app mostra soltanto il volatile risultante e quanti giudizi lo compongono. Il salvataggio conserva partita, revisore, livello e punteggio interno per ogni compagno e aggiorna tutti gli aggregati nello stesso batch atomico, compatibile con le interruzioni temporanee di rete della PWA; chi chiude la scheda la elimina definitivamente soltanto per sé. Le richieste non completate scadono dopo sette giorni. Ospiti e revisore stesso non compaiono tra i destinatari del giudizio.
- Storico verificabile delle azioni organizzative: creazione, spostamento ed eliminazione degli slot, adesioni, ritiri, sostituzioni, conferme o annullamenti del campo e stato del sondaggio vengono salvati come eventi immutabili con utente e ora del server. L’icona Cronologia presente in ogni scheda apre il registro di quello slot dal più recente, indicando cosa è successo, chi ha eseguito l’azione e l’orario preciso di Roma; resta disponibile anche nei sondaggi archiviati. Le sostituzioni precedenti all’introduzione dell’audit vengono recuperate dal marcatore storico `substitutedFor` già salvato nello slot, conservando giocatore uscente, sostituto e orario originale senza duplicare un eventuale evento audit; le altre attività storiche non ricostruibili non vengono inventate. Una visualizzazione viene registrata soltanto dopo che almeno metà della scheda è rimasta visibile per un secondo; per ogni utente e slot si conservano prima visita, ultima visita e conteggio, con un solo incremento per sessione del browser.
- Aggiornamenti in tempo reale su tutti i dispositivi quando Firebase è configurato.
- Ripresa affidabile della PWA: Firestore conserva una cache locale persistente e sincronizzata tra le schede, così la bacheca può mostrare subito gli ultimi slot anche durante una riconnessione. Quando l’app torna in primo piano rinnova silenziosamente i listener; se il primo caricamento non riceve dati, esegue due tentativi automatici e sostituisce comunque lo spinner con un messaggio e il pulsante **Riprova ora**.
- Notifiche Web Push opzionali per i nuovi slot disponibili e, per chi è tra i quattro titolari, l’avviso che la formazione è completa, la convocazione personale quando riceve il posto tramite sostituzione, un secondo promemoria a una settimana dalla partita se il campo è ancora da prenotare, i reminder a 24 ore e 2 ore dalla partita prenotata e la richiesta di aprire la voliera trenta minuti dopo la fine. FantaBandeja aggiunge l’apertura del round, il richiamo personale quando la formazione reale rende obsoleta una giocata e il risultato finale. Ogni categoria può essere attivata o disattivata separatamente dal profilo; i profili precedenti alla funzione mantengono tutto attivo finché non salvano una scelta. Gli avvisi raggruppati identificano il sondaggio tramite il suo intervallo settimanale anche per i documenti creati prima dell’introduzione del nome automatico. Gli avvisi di prenotazione non partono se il campo è già confermato; gli slot inseriti entro 10 minuti l’uno dall’altro vengono riuniti in un solo avviso con identità stabile e, dopo un’ora dall’ultima aggiunta, non possono più essere annunciati come nuovi.
- Archivio personale delle push ricevute: la campanella accanto alla foto profilo conta soltanto gli avvisi non letti e apre **Le mie notifiche**, con titolo, testo, categoria e ora italiana dal più recente. Aprire normalmente la bacheca non modifica il conteggio; toccare una push segna come letto quello specifico avviso, mentre aprire l’archivio segna come letti tutti quelli visualizzati. Lo stato è salvato in Firestore e rimane sincronizzato tra i dispositivi. Se lo stesso push è stato consegnato a più dispositivi dell’account compare una sola volta, con il numero di dispositivi raggiunti. Ogni giocatore può leggere e segnare come lette esclusivamente le proprie consegne; i record precedenti all’archiviazione di titolo e testo restano visibili con una spiegazione al posto del contenuto non recuperabile. Anche categorie legacy o sconosciute vengono mostrate con una presentazione generica, senza poter bloccare l’archivio. La pagina usa la cronologia del browser, quindi pulsante Indietro e swipe laterale di iPhone tornano alla bacheca.
- Ultimo richiamo **FantaBandeja** un’ora prima del blocco: viene inviato al primo controllo utile, normalmente tra 60 e 50 minuti prima dell’inizio, solo a chi può schierare e non ha una formazione valida già salvata. La preferenza Fanta del profilo controlla anche questo avviso, distinto da quello di apertura; niente duplicati nei controlli successivi e niente invii dopo il blocco. Una coppia resa obsoleta da un cambio titolari deve essere aggiornata. Il round richiede ancora campo prenotato e quattro titolari registrati. Il rilascio aggiorna Firestore Rules, notifier su `main` e Hosting; non richiede migrazioni.
- Installazione come web app su Android, iPhone, iPad e desktop tramite manifest PWA.

## Stack e costo

- React, TypeScript e Vite per l'applicazione statica.
- Firebase Authentication per gli account.
- Cloud Firestore per la sincronizzazione in tempo reale.
- Firebase Hosting per SSL e sottodominio gratuito `web.app`.
- Web Push standard per il recapito delle notifiche, senza servizi a pagamento.
- Un Cron Trigger Cloudflare Workers ogni 10 minuti avvia il workflow GitHub Actions che elabora gli avvisi anche quando il sito è chiuso.

L'app è progettata per contenere i consumi nelle franchigie gratuite. Il 9 settembre 2026 il proprietario ha attivato Firebase Blaze in produzione dopo l'esaurimento della quota Spark: i consumi oltre le franchigie possono quindi essere addebitati. Le foto profilo non usano Firebase Storage: vengono ritagliate e compresse nel browser a `160×160` pixel e salvate come piccolo Data URL nel documento Firestore del proprietario, con un limite di 100.000 caratteri applicato anche dalle Security Rules. La franchigia Firestore di 50.000 letture al giorno va monitorata: scansioni frequenti dello storico possono esaurirla anche con pochi utenti. La quota giornaliera si ripristina intorno a mezzanotte Pacific Time; un'ottimizzazione non restituisce la quota già consumata. Lo scheduler usa 144 delle 100.000 richieste giornaliere incluse nel piano gratuito Cloudflare Workers. Riferimenti: [piani Firebase](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans), [quote Firestore](https://firebase.google.com/docs/firestore/quotas), [Firebase Hosting](https://firebase.google.com/docs/hosting/quickstart) e [limiti Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/).

Il repository GitHub è pubblico per utilizzare gratuitamente i runner standard senza consumare il monte minuti dei repository privati. Il sito resta ad accesso riservato: codice e configurazione Firebase pubblica non contengono password, dati degli utenti o chiavi private, mentre Firebase Authentication e le Security Rules proteggono i dati condivisi. Cloudflare effettua 144 risvegli al giorno; ogni run GitHub mantiene un limite rigido di 5 minuti per evitare esecuzioni anomale.

GitHub può disattivare i workflow pianificati di un repository pubblico dopo 60 giorni senza attività. [`.github/workflows/keepalive.yml`](.github/workflows/keepalive.yml) esegue il controllo completo del progetto e aggiorna mensilmente `.github/keepalive.txt` con un commit automatico, mantenendo attivi i controlli. Può essere avviato manualmente per verificarne il funzionamento; se fosse già disattivato, va prima riabilitato dalla scheda Actions o tramite API GitHub.

## Avvio locale

Requisiti: Node.js 22 o successivo.

```bash
npm install
npm run dev
```

Senza variabili Firebase, l'app parte in **modalità demo locale**. Account e sondaggi vengono salvati solo nel `localStorage` del browser; questa modalità serve per sviluppo e collaudo, non per l'uso condiviso.

Per il collaudo esplorativo del restyling usare una sessione browser separata, senza azzerare quella dell’utente. Verificare anche il menu account su schermi bassi/orizzontali, la geometria di avatar e interruttori, la navigazione da tastiera e la persistenza di profilo, iscrizioni, referti e formazione Fanta dopo un ricaricamento. I dettagli e i limiti del collaudo sono in [docs/restyling.md](docs/restyling.md).

## Configurazione Firebase

L'istanza di produzione è già configurata; i passaggi seguenti servono soltanto per creare un ambiente Firebase alternativo.

1. Crea un progetto dal [pannello Firebase](https://console.firebase.google.com/) scegliendo il piano Spark.
2. Registra una Web App nel progetto e copia la configurazione proposta.
3. In Authentication abilita il provider **Email/Password**.
4. Crea un database Cloud Firestore in modalità produzione, preferibilmente in una regione europea.
5. Copia `.env.example` in `.env.local` e compila i valori `VITE_FIREBASE_*` e `VITE_WEB_PUSH_VAPID_PUBLIC_KEY`. Il repository include già `.env.production` con la configurazione Web pubblica dell'istanza di produzione.
6. Collega la CLI al progetto e pubblica regole e sito:

```bash
npx firebase-tools login
npx firebase-tools use --add
npm run check
npm run test:rules:match-report
npx firebase-tools deploy --only firestore:rules,firestore:indexes,hosting
npm run smoke:match-report
```

La configurazione Web Firebase non è un segreto: l'accesso ai dati è protetto da Authentication e da `firestore.rules`. Non inserire mai nel repository service account, token CLI o chiavi amministrative.

Il test semantico verifica contro le regole locali creazione e modifica dei referti fino a cinque set, lettura condivisa dei risultati, aggregati dei giudizi, riservatezza delle singole risposte e proprietà fidata dei round fantasy. Lo smoke test successivo crea dati temporanei tramite il Web SDK di produzione, verifica anche il riallineamento atomico di slot e round, quindi elimina tutti i dati di collaudo. Questi comandi usano le Application Default Credentials locali e non salvano credenziali nel repository.

## Query Firestore da terminale

La CLI locale in [`scripts/firestore-read.ts`](scripts/firestore-read.ts) usa l’SDK ufficiale Google Cloud e offre esclusivamente operazioni di lettura. Non contiene comandi per creare, modificare o eliminare documenti. Per autenticare il proprio account Google Cloud una sola volta:

```bash
gcloud auth application-default login
gcloud auth application-default set-quota-project bandeja-boys
```

Le credenziali Application Default restano fuori dal repository. Non scaricare né versionare service account. Esempi:

```bash
npm run db:get -- users/UID
npm run db:query -- users --where displayName '==' Tommy
npm run db:query -- notificationDeliveries --where kind '==' slot-ready --limit 10
npm run db:query -- activityEvents \
  --where type in '["signup_joined","signup_left"]' \
  --order-by occurredAt desc \
  --select type,actorName,occurredAt \
  --json
```

`--where` può essere ripetuto e accetta gli operatori Firestore standard. Le query restituiscono al massimo 20 documenti per default e non possono superare 100; `--project` e `--database` permettono di puntare a un ambiente alternativo. `--json` elimina le intestazioni per facilitare pipe e trasformazioni. Foto profilo, endpoint push e chiavi delle sottoscrizioni vengono sempre oscurati nell’output.

## Invio push da terminale

`npm run push:send` apre una procedura interattiva: legge i nomi degli utenti da Firestore, mostra quanti dispositivi hanno le notifiche attive, fa scegliere destinatario, titolo e messaggio, quindi chiede una conferma esplicita prima dell’invio. La CLI non possiede le chiavi VAPID: usa `gh` per avviare il workflow GitHub esistente e, per default, attende la ricevuta del servizio push.

```bash
npm run push:send
npm run push:send -- Tommy \
  --title "Forza Tommy" \
  --message "Rimettiti presto, vecchio rottame!"
npm run push:send -- --to Luigi \
  --title "Padel" \
  --message "Ricordati di chiamare il campo" \
  --yes
npm run push:send -- --uid UID_GIOCATORE \
  --title "Inserite il risultato" \
  --message "La partita è ancora senza referto." \
  --url "/?reportPoll=ID_SONDAGGIO&reportSlot=ID_SLOT#i-miei-match" \
  --yes
```

Il comando richiede le Application Default Credentials configurate per la CLI Firestore e una sessione `gh auth login` autorizzata sul repository. `--dry-run` mostra l’anteprima senza inviare; `--uid` distingue eventuali omonimi; `--url` accetta soltanto un percorso interno e permette di aprire direttamente una funzione dell’app; `--no-wait` restituisce il controllo appena il workflow viene accodato. Titolo e messaggio sono limitati rispettivamente a 80 e 240 caratteri.

## Configurazione notifiche

Le notifiche richiedono una coppia VAPID Web Push e un account Firebase Authentication tecnico verificato. L’account tecnico è riconosciuto dalle Security Rules tramite email verificata e può soltanto leggere sondaggi, sottoscrizioni, stato delle risposte post-partita e aggregati necessari al calcolo FantaBandeja, scrivere le ricevute di consegna ed eliminare dispositivi scaduti; non può creare o modificare partite.

Configurazione GitHub del repository:

- variabile `WEB_PUSH_VAPID_PUBLIC_KEY`, uguale a `VITE_WEB_PUSH_VAPID_PUBLIC_KEY`;
- secret `WEB_PUSH_VAPID_PRIVATE_KEY`;
- secret `FIREBASE_NOTIFIER_EMAIL`;
- secret `FIREBASE_NOTIFIER_PASSWORD`.

Tutti gli abbinamenti dei nomi delle madri vengono salvati per UID nel documento privato `notificationContent/motherNames`, unica fonte della configurazione e leggibile soltanto dall’account notifier e dalle credenziali amministrative della CLI. Un soprannome o una futura modifica del profilo non rompe quindi la personalizzazione. La CLI permette di aggiungere e ricontrollare gli abbinamenti:

```bash
npm run mother-names:set -- --uid UID_FIREBASE --mother "La Lori"
npm run mother-names:list
```

Il Worker [`scheduler/worker.js`](scheduler/worker.js) parte ogni 10 minuti, ai minuti `00`, `10`, `20`, `30`, `40` e `50`, e usa `workflow_dispatch` per avviare [`.github/workflows/notifications.yml`](.github/workflows/notifications.yml). Questo evita i ritardi occasionali dei cron GitHub senza spostare su Cloudflare le credenziali Firebase o VAPID. Un nuovo slot resta in attesa per 10 minuti dall’ultima aggiunta ravvicinata: così la creazione iniziale di cinque slot genera un solo avviso, mentre uno slot aggiunto il giorno seguente genera un nuovo avviso. Il gruppo viene costruito sull’intera sequenza di creazione, così la sua identità non cambia quando gli elementi più vecchi superano la finestra temporale; l’avviso scade definitivamente un’ora dopo l’ultima aggiunta. Con la cadenza del Worker la consegna avviene normalmente tra 10 e 20 minuti dall’ultima aggiunta. Dopo che il servizio push accetta l’invio, `notificationDeliveries` salva anche il titolo e il testo effettivamente spediti, oltre a evento, destinatario, dispositivo e timestamp. L’avvio manuale senza parametri elabora la coda ordinaria; specificando `test_user_id` invia invece un’unica notifica ai dispositivi di quell’utente. I campi facoltativi `test_title` e `test_message` permettono di personalizzare titolo e testo, rispettivamente fino a 80 e 240 caratteri; `test_url`, esposto dalla CLI come `--url`, consente alle push operative di aprire una funzione precisa. Un deep link con `reportPoll` e `reportSlot` apre direttamente il form del referto soltanto a un titolare della partita indicata. Ogni push manuale include nel link l’identificativo univoco dell’esecuzione, così il tap produce una vera navigazione anche se la PWA iOS è già aperta sulla bacheca. Selezionando `test_mode: feedback`, la vera Web Push apre la scheda dei cinque giudizi marcata **TEST** con gli stessi controlli della scheda reale: chiusura e completamento agiscono soltanto sullo stato React e non scrivono risposte, aggregati o partite in Firestore. I valori `mvp` e `pagelle` restano alias compatibili.

Il notifier legge risposte, aggregati e referti soltanto per le partite ancora utili a notifiche o calcolo; non ricarica le formazioni dei round già calcolati. I risultati/annullamenti sono notificabili per sette giorni dal calcolo, senza ricontrollare per sempre le vecchie ricevute. Un round annullato per referto mancante continua invece a essere controllato: se arriva il referto tardivo, recupera i dati necessari e viene ricalcolato normalmente. Non vengono cancellati dati storici. Le query usano il solo indice standard su `slotId`, in gruppi di massimo 30 valori, senza migrazioni o nuovi indici composti. Le push manuali leggono soltanto profilo e dispositivi del destinatario e non eseguono calcoli Fanta; il catalogo motivazionale si carica solo nella finestra del lunedì. Ogni run riporta una stima minima delle letture per raccolta (escluse letture delle Security Rules e degli indici), da confrontare con la console Firebase per verificare il consumo reale.

Ogni payload include `eventId` sia nei dati della notifica sia nel parametro `notificationEvent` del deep link. In questo modo il tap può registrare la lettura anche se il telefono sta ancora usando la precedente versione del service worker; dopo il salvataggio l’app rimuove il parametro dall’URL.

Ogni lunedì, nella prima esecuzione dalle **08:30 Europe/Rome**, ogni utente con almeno una sottoscrizione attiva riceve una frase motivazionale personale. Le 150 frasi sono salvate nel documento Firestore `notificationContent/mondayMotivation`; se il documento manca, il notifier lo inizializza con il catalogo versionato, mentre una versione più recente aggiorna automaticamente quello esistente. La scelta è pseudo-casuale e dipende da settimana e UID, quindi resta stabile sui diversi dispositivi e durante i retry, mentre `notificationDeliveries` impedisce un secondo invio nella stessa settimana. Quando una frase contiene “tua madre”, il notifier cerca l’associazione privata per UID in `notificationContent/motherNames`; applica le forme colloquiali “la Nome” e “della Nome”, rimuovendo un eventuale articolo “La” già inserito nel valore. Senza corrispondenza conserva il testo generico.

Lo scheduler richiede un token GitHub fine-grained limitato al solo repository `BandejaBoys`, con permesso repository **Actions: Read and write**. Il token viene salvato esclusivamente come secret cifrato `GITHUB_TOKEN` del Worker e non deve mai comparire in file, log o variabili versionate:

```bash
npx wrangler login
npx wrangler secret put GITHUB_TOKEN --config scheduler/wrangler.jsonc
npm run scheduler:deploy
```

Su Android e desktop l’attivazione avviene direttamente dal pannello mostrato al primo accesso. Su iPhone e iPad Web Push è disponibile per le web app aggiunte alla schermata Home: il sito mostra prima le istruzioni di installazione, poi richiede il permesso quando viene aperto dalla nuova icona. Chi sceglie **Non mostrare più** nel browser salva la preferenza in modo persistente per il proprio account e non rivede il pannello agli accessi successivi.

Se il browser non restituisce l’esito del permesso entro 15 secondi, l’interfaccia interrompe l’attesa e permette di riprovare senza rimanere bloccata su “Attivazione…”.

## Comandi

| Comando | Scopo |
| --- | --- |
| `npm run dev` | server locale con hot reload |
| `npm run push:send` | sceglie un membro e invia una push personalizzata tramite GitHub Actions |
| `npm run lint` | controllo statico del codice |
| `npm test` | test unitari e di integrazione |
| `npm run build` | typecheck e build di produzione |
| `npm run db:get -- <percorso>` | legge un documento Firestore tramite credenziali Google Cloud locali |
| `npm run db:query -- <collection>` | esegue una query Firestore read-only, con limite massimo di 100 documenti |
| `npm run notifications:typecheck` | typecheck del processo notifiche |
| `npm run notifications:send` | elabora manualmente la coda; richiede i secret |
| `npm run scheduler:check` | valida e crea localmente il bundle del Worker senza pubblicarlo |
| `npm run scheduler:deploy` | pubblica il Worker e il calendario Cloudflare |
| `npm run assets:icons` | rigenera le icone PWA dal favicon SVG |
| `npm run check` | lint, test, build, typecheck notifiche e validazione Worker |

Prima di ogni commit o deploy deve passare `npm run check`.

## Modello di sicurezza

- Solo gli utenti autenticati possono leggere membri e sondaggi.
- Ogni utente può creare o aggiornare soltanto il proprio profilo.
- Le foto profilo accettate dalle regole sono esclusivamente Data URL immagine entro 100.000 caratteri; email e data di creazione del profilo restano immutabili.
- Qualunque membro autenticato può aggiungere o eliminare uno slot da un sondaggio aperto, aderire, ritirarsi, fare una sostituzione o segnare una prenotazione: è una scelta intenzionale per un piccolo gruppo fidato.
- I risultati dei set e le medie aggregate sono leggibili dai membri del gruppo; i singoli voti restano leggibili soltanto da chi li ha assegnati e da chi li ha ricevuti.
- Le azioni organizzative vengono aggiunte a uno storico immutabile nella stessa transazione della modifica. I membri possono leggere lo storico e le visualizzazioni del gruppo, ma non modificarli o cancellarli; ogni utente può incrementare soltanto la propria visualizzazione.
- Ogni membro può creare, sostituire o eliminare soltanto la sottoscrizione push del proprio dispositivo.
- L’account tecnico verificato non può modificare utenti, sondaggi o partite; le sue letture e scritture sono limitate al recapito delle notifiche.
- Soltanto chi ha creato un sondaggio può eliminarlo; nell'interfaccia l'autore può archiviarlo o riaprirlo.
- Gli aggiornamenti agli slot avvengono con transazioni Firestore per non perdere l'ordine quando due persone agiscono quasi contemporaneamente.

La struttura e gli invarianti completi sono descritti in [docs/architecture.md](docs/architecture.md).

## Limiti intenzionali

- Non esistono ruoli amministrativi o gruppi multipli: l'istanza è pensata per un'unica cerchia di amici.
- Non vengono inviate email automatiche; gli avvisi Web Push sono facoltativi e possono essere disattivati per ciascun dispositivo.
- Il codice non usa Cloud Functions, così resta compatibile con il piano gratuito senza collegare un account di fatturazione.
