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

## Struttura
- `server/index.js` file statici e WebSocket · `server/rooms.js` stanze, turni, riconnessione · `server/teams.js` validazione squadre · `server/ai.js` CPU · `server/access.js` registro accessi
- `public/js/battle.js` scena e comandi · `fx.js` effetti · `text.js` testi italiani · `builder.js` squadra · `net.js` connessione
- `tools/build-data.js` rigenera i dati (`node tools/build-data.js`), da rilanciare dopo aver aggiornato `pokemon-showdown` · `tools/moves-it.txt` descrizioni delle mosse, da applicare con `node tools/apply-moves-it.js`

## Test
`npm test` (300 battaglie complete simulate). Con `DEV=1` il server rilegge i file a ogni richiesta.
