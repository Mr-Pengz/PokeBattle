# Come collegare il registro degli accessi

Il gioco registra una riga ogni volta che qualcuno apre il sito. Ricaricare la pagina, giocare o riconnettersi non aggiunge righe: ne serve una nuova solo se si riapre il link in un'altra scheda. Sul PC funziona da subito: le righe finiscono in `logs/accessi.csv`, che si apre con Excel.

Su Render i file scritti dal server si cancellano a ogni pausa, riavvio o aggiornamento. Per conservare i dati si collega un foglio Google, una volta sola.

## 1. Preparare il foglio Google
1. Vai su https://sheets.new e dai un nome al foglio, ad esempio "Accessi PokéArena".
2. Apri **Estensioni > Apps Script**.
3. Cancella il codice presente e incolla tutto il contenuto di [`tools/registro-google.gs`](tools/registro-google.gs).
4. Salva con l'icona del dischetto.

## 2. Pubblicare lo script
1. In alto a destra: **Esegui il deployment > Nuovo deployment** (in alcune versioni "Distribuisci > Nuova distribuzione").
2. Accanto a "Seleziona tipo" premi l'ingranaggio e scegli **App web**.
3. Imposta:
   - **Esegui come:** te stesso
   - **Chi ha accesso:** Chiunque (non "Chiunque abbia un account Google")
4. Conferma e autorizza con il tuo account. Google può avvisare che l'app non è verificata: è lo script che hai appena incollato. Per proseguire: **Avanzate > Vai a (nome progetto)**.
5. Copia l'**URL dell'app web**. Inizia con `https://script.google.com/` e finisce con `/exec`.

Chi ha questo URL può scrivere nel foglio: non condividerlo e non metterlo nei file del progetto.

## 3. Collegarlo a Render
1. Su https://dashboard.render.com apri il servizio `pokearena`.
2. Vai in **Environment** e aggiungi una variabile:
   - **Key:** `ACCESS_SHEET_URL`
   - **Value:** l'URL copiato
3. Salva scegliendo l'opzione che ripubblica il servizio (deploy).

## 4. Verificare
Apri il sito del gioco. Entro qualche secondo nel foglio compare la scheda **Accessi** con una riga.

## Cosa contiene ogni riga
| Colonna | Significato |
| --- | --- |
| Data, Ora | Ora italiana |
| Nome | Quello scritto nel gioco. Alla prima visita è vuoto, perché non l'ha ancora inserito: dalle visite successive c'è, e l'ID browser uguale collega le righe |
| ID browser | Codice fisso di quel browser: lo stesso ID indica quasi sempre la stessa persona. Cambia se cancella i dati del sito o usa un altro browser |
| IP | Indirizzo di rete |
| Fuso orario, Lingua | Impostazioni del dispositivo |

Per avere un CSV dal foglio: **File > Scarica > Valori separati da virgola**.

IP e nome sono dati personali: avvisa chi inviti e non condividere il foglio.

## Se avevi già collegato il foglio
Le colonne sono cambiate. Nel foglio rinomina la scheda **Accessi** (ad esempio "Accessi vecchi"): alla prossima visita ne nasce una nuova con le colonne giuste. Lo script non va toccato.

## Se non compare nulla
- **Nei Logs di Render leggi "risposta inattesa":** quasi sempre l'accesso non è impostato su "Chiunque". Correggi la distribuzione.
- **Leggi "ACCESS_SHEET_URL non valido":** l'indirizzo non inizia con `https://script.google.com/`.
- **Nessun messaggio:** controlla che la variabile si chiami esattamente `ACCESS_SHEET_URL` e che il servizio sia stato ripubblicato dopo averla aggiunta.
- **Hai modificato lo script:** pubblica una nuova versione da **Gestisci deployment**, altrimenti resta attiva quella vecchia.
