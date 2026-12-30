# PokéArena

Lotte Pokémon nel browser, tra amici o contro la CPU. Motore: [Pokémon Showdown](https://github.com/smogon/pokemon-showdown) (MIT).

## Avvio sul PC
Doppio clic su `avvia.bat`, poi http://localhost:3000. Dalla stessa rete Wi-Fi: `http://<IP-del-PC>:3000`.

## Pubblicazione (Render)
1. Carica questa cartella in un repository GitHub (`node_modules` e `.tools` sono già esclusi).
2. Su render.com: New > Blueprint, scegli il repository. `render.yaml` configura tutto.
3. Usa il link `https://….onrender.com`. Le stanze vivono in memoria: un riavvio le azzera.

## Registro degli accessi
In locale finisce in `logs/accessi.csv`. Per conservarlo online va collegato un foglio Google: vedi [HOWTO-registro-accessi.md](HOWTO-registro-accessi.md).

## Modalità
- **PokéArena:** lotte contro un amico o la CPU. Le regole (generazioni, leggendari, mega, Tera, strumenti, campo casuale) si scelgono alla creazione della stanza e il server le applica a entrambi.
- **Rouguemon (anteprima):** viaggio a tappe con lotte automatiche, per ora Kanto fino a Brock. Gira tutto nel browser e si salva sul dispositivo.

## Struttura
- `public/js/scenes.js` illustrazioni della pagina iniziale
- `public/js/rules.js` regole e preset, condivise con il server · `public/js/rogue/core.js` regole, mappa e regioni di Rouguemon · `public/js/rogue/ui.js` le sue schermate · `public/js/rogue/art.js` icone e paesaggio della mappa
- `server/index.js` file statici e WebSocket · `server/rooms.js` stanze, turni, riconnessione · `server/teams.js` validazione squadre · `server/ai.js` CPU · `server/access.js` registro accessi
- `public/js/battle.js` scena e comandi · `fx.js` effetti · `text.js` testi italiani · `builder.js` squadra · `net.js` connessione
- `tools/build-data.js` rigenera i dati (`node tools/build-data.js`), da rilanciare dopo aver aggiornato `pokemon-showdown` · `tools/moves-it.txt` descrizioni delle mosse, da applicare con `node tools/apply-moves-it.js` · `tools/build-rogue.js` generazioni e dati di Rouguemon, da lanciare dopo `build-data.js`

## Test
`npm test` (300 battaglie complete simulate). Con `DEV=1` il server rilegge i file a ogni richiesta.
