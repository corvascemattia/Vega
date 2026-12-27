# VEGA: scheda del progetto

Questo file serve a chiunque riprenda il progetto: un altro account Claude, un'altra chat o una persona.
Basta dargli questo file (o il link al repository GitHub) e può continuare da dove eravamo rimasti.

## Che cos'è
VEGA è un "life OS" personale: un'app web installabile (PWA) che funziona su telefono e PC.
Raccoglie in un unico posto agenda, attività, spese, sonno, ore di lavoro concentrato, allenamenti, abitudini e note.
Ogni settimana confronta i risultati con i tuoi obiettivi e con la settimana precedente.
L'app è tutta in italiano.

## Dove vive (nulla dipende da un account Claude)
| Cosa | Dove | Di chi è |
|---|---|---|
| Codice e sito | Repository GitHub `Vega` dell'account del proprietario, pubblicato con GitHub Pages | Del proprietario |
| Account e dati sincronizzati | Firebase, progetto `vega-b6ade` (Authentication email/password + Realtime Database, regione europe-west1) | Del proprietario (account Google) |
| Dati senza account | `localStorage` del browser, chiave `vega-v3` | Del dispositivo |

Claude ha solo scritto il codice. Per cambiare account Claude non serve spostare niente: si apre una nuova chat e le si dà questo file o il repository.

## File (cartella piatta, nessuna compilazione)
- `index.html`: pagina, font, animazioni CSS (keyframes) e ordine degli script.
- `app.js`: tutta l'app (circa 2000 righe, React 18 senza build, con `h = React.createElement`).
- `sw.js`: service worker (cache offline, rete-prima per i file dell'app).
- `manifest.webmanifest`, icone `icon-*.png`, `apple-touch-icon.png`, `splash-*.png` (avvio su iPhone).
- `react.js`, `react-dom.js`, `firebase-*-compat.js`, `anthropic-sdk.js`: librerie incluse in locale (nessun CDN).

### Pubblicare una modifica
1. Aumentare il numero in `index.html` (`app.js?v=15` → `v=16`).
2. Aumentare il nome della cache in `sw.js` (`vega-15` → `vega-16`).
3. Caricare i file su GitHub (repository `corvascemattia/Vega`, ramo `main`): a mano con «Add file → Upload files», oppure lo fa Claude con un push se la sessione ha accesso alla repository. Se il telefono mostra la versione vecchia, chiudere e riaprire l'app.

## Struttura di `app.js`
- **Colore e tema**
  - `setHue()` ruota tutti i colori. Il wrapper `h` ricolora gli stili inline solo sui tag HTML, mai sui componenti.
  - Il canvas è ricolorato tramite una patch.
  - `KEEP` mantiene sempre arancione il colore di avviso.
- **Componenti grafici**
  - `Core`: l'ologramma di particelle, interattivo con mouse e dito.
  - `Field`, `Stream`: grafici animati.
  - `Radar`, `CountUp`, `Grow`, `Decode`, `Dust`.
- **Dati e date** (blocco "Real dates")
  - Le settimane partono dal lunedì.
  - `parse()` capisce le frasi in italiano: «pranzo 12 euro», «ho dormito 7 ore», «dentista venerdì alle 10».
  - `weekStats()` calcola punteggi e indice. I giorni prima di `profile.since` non vengono contati.
- **Componente `App`**
  - Configurazione iniziale: `renderOnb`, `finishSetup`.
  - Pannelli di dettaglio: `openDetail`, `detailEl`, `metricDetail`, `indexDetail`, `habitsDetail`, `itemDetail`, `listDetail`, `profileDetail`.
  - Agenda: `weekStrip`, `agendaList`.
  - Review: `metricCard`, `radarCard`, `vsRows`.
  - Viste desktop: `deskHome`, `deskCal`, `deskReview`, `deskSet`.
  - Risposte locali alle domande: `answer`, `insight`.
- **Stato salvato**
  - `SAVED`: cosa viene salvato su questo dispositivo.
  - `SHARED`: cosa viene sincronizzato tra dispositivi (`items`, `habits`, `checks`, `profile` e le preferenze).

### Sincronizzazione Firebase (`users/{uid}/...`)
- `v3`: lo stato condiviso. Vince l'ultima scrittura; il campo `_by` indica il dispositivo che l'ha scritta.
- `presence/{dispositivo}`: quali dispositivi sono aperti in questo momento (si cancella alla disconnessione).
- `live/{tipo}`: eventi istantanei tra telefono e PC:
  - `go`: cambio sezione a specchio;
  - `day`: giorno scelto in agenda;
  - `detail`: pannello aperto, chiuso o modificato;
  - `save`: animazione quando si salva qualcosa;
  - `core`: tocchi e trascinamenti sul nucleo;
  - `ph`: VEGA ascolta, pensa o parla;
  - `nav` e `ping`: telecomando.
- La configurazione Firebase in `app.js` (`FB_CONFIG`) è pubblica per natura. La protezione vera sono le regole del database, che limitano a ogni utente la lettura e la scrittura del proprio `users/{uid}`.

### Intelligenza artificiale (dalla v14)
- **Due servizi a scelta,** in Impostazioni → Intelligenza artificiale (`aiProv` nello stato condiviso):
  - **Gemini (predefinito, gratis):** chiave Google AI Studio (aistudio.google.com → Get API key), chiamata REST diretta a `generativelanguage.googleapis.com/v1beta` con `fetch`.
    - Il modello non è fisso: `gemList()` legge i modelli disponibili per la chiave e prova i Flash stabili più recenti (poi i Flash-Lite). Se un modello risponde 429/404/503 passa al successivo e ricorda quello che funziona.
    - Piano gratuito: Google può usare le richieste per migliorare i suoi prodotti; la quota giornaliera la decide Google.
  - **Claude (a consumo):** `AI_MODEL = 'claude-opus-5-6'`, SDK ufficiale Anthropic incluso come `anthropic-sdk.js` (bundle esbuild di `@anthropic-ai/sdk` 1.25.0, licenza in `LICENSE-anthropic-sdk.txt`), con `effort: 'low'` e fallback lato server (`server-side-fallback-2026-07-01`, `fallbacks: 'default'`).
- **Chiavi:** solo del proprietario, inserite nell'app, mai nel codice. Salvate in `users/{uid}/secret/{gk|ak}` su Firebase e nel `localStorage` (`vega-gk`, `vega-ak`), così i due dispositivi le condividono. Le regole Firebase devono limitare `users/{uid}` al proprietario. Le chiamate partono dal browser: accettabile solo perché l'app è privata e con un solo utente.
- **Protocollo:** entrambi i servizi ricevono lo stesso prompt (`aiSystem()`) e gli stessi dati (`aiContext()`: profilo, obiettivi, statistiche di questa e della scorsa settimana, abitudini, ritardi, agenda di 14 giorni, ultime 80 voci, memoria) e rispondono in JSON `{reply, actions}`. Azioni: `capture`, `done`, `delete`, `habit`, `check`, `goal`, `remember`, `forget`, `open`, eseguite da `fromAIRes()`.
- **Specializzazione e adattamento (dalla v15):** il prompt (`aiSystem()`) la rende esperta di impegni ma anche assistente generale (barzellette, curiosità, chiacchiere). Nel contesto c'è la sezione «schemi notati» calcolata sul dispositivo (`lifePatterns()`: orari e giorni più pieni, attività completate, spese per categoria, sonno, lavoro, allenamenti, abitudini). Azioni in più: `move` (sposta data/ora) ed `edit` (rinomina).
- **Riflessione quotidiana (`reflect()`):** una volta al giorno, da un solo dispositivo (campo condiviso `aiNote`), l'AI rilegge memoria, conversazioni e dati: riscrive la memoria (unisce, toglie il superato, aggiunge ciò che ha capito, max 30) e prepara `brief` (mostrato all'apertura) e `note` (consiglio della settimana nella review). Se fallisce riprova dopo 15 minuti.
- **Velocità (Gemini):** risposta in streaming (`streamGenerateContent?alt=sse`, il testo di `reply` si mostra mentre arriva con `partialReply()`); ragionamento basso in chat (`thinkingConfig`, tolto da solo se un modello lo rifiuta); elenco modelli e modello funzionante salvati in `localStorage` (`vega-gm`); «Modalità veloce» (`aiFast`, predefinita) che preferisce Flash-Lite; timeout di 25 s per modello con passaggio al successivo. La riflessione quotidiana usa il modello completo.
- **Diagnosi:** in Impostazioni il pulsante «Prova la chiave» mostra l'esito e il messaggio d'errore di Google; le chiavi Gemini nuove possono iniziare con `AQ.` (legate a un service account creato in Google Cloud → Credenziali).
- **Memoria e conversazione:** `memory` (fatti imparati, visibili e cancellabili nelle impostazioni) e `chat` (ultimi 40 messaggi), sincronizzate.
- **Senza chiave, quota finita o errore:** risposte locali (`answer()`) e riconoscimento frasi (`parse()`).
- **In futuro:** per non esporre le chiavi nel browser si può mettere un piccolo server (Cloudflare Worker o Firebase Functions) come tramite.

## Preferenze del proprietario (da rispettare)
- Tutto in italiano, tono asciutto.
- La home del telefono resta vuota sotto l'ologramma: nessuna scritta fissa, solo le parole mentre VEGA parla.
- Ologramma grande, reattivo a mouse e dito. Niente anelli concentrici.
- Colore principale scelto nelle impostazioni, con l'opzione «colore in movimento».
- Animazioni e design ricchi (temi Olografico, Terminale e Minimal; grana; scanline; suoni). Si aggiunge tutto e poi si toglie quello che non piace.
- Un solo utente (il proprietario), un account Firebase, telefono e PC sincronizzati in tempo reale e "a specchio". Il telefono fa anche da telecomando del PC.
- Ogni grafico o card si tocca e apre un pannello di dettaglio, anche da telefono.

## Storia delle versioni
| Versione | Novità |
|---|---|
| v8 | Ologramma più grande e interattivo, scelta del colore |
| v9 | Animazioni |
| v10 | HUD, vetro, temi, agenda a timeline, radar, icone, splash iPhone, suoni |
| v11 | Account privato Firebase, sincronizzazione, telecomando |
| v12 | Reazioni simultanee a specchio, correzione della vista da telefono |
| v15 | AI specializzata negli impegni ma libera di chiacchierare; schemi della tua vita nel contesto; sposta/rinomina impegni; riflessione quotidiana che aggiorna la memoria, briefing e consiglio |
| v14 | Risposte con intelligenza artificiale (Gemini gratis o Claude, chiave propria), azioni multiple, memoria a lungo termine, conversazione sincronizzata |
| v13 | Dati di prova cancellati, configurazione del profilo, date reali, pannelli di dettaglio su tutto, telecomando con pannelli |

## Come veniva testato
- Playwright (Chromium) con due finestre, una telefono e una PC.
- Un finto Firebase al posto di quello vero, servito intercettando `firebase-app-compat.js`, per controllare sincronizzazione, specchio, telecomando e cancellazione dei dati.
