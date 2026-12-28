// Aggiorna le descrizioni delle mosse in public/data/dex.json senza rigenerare tutto. Uso: node tools/apply-moves-it.js
'use strict';
const fs = require('fs'), path = require('path');
const { Dex } = require('pokemon-showdown/dist/sim'), describe = require('./describe'), IT = require('./moves-it');
const f = path.join(__dirname, '..', 'public/data/dex.json'), d = JSON.parse(fs.readFileSync(f, 'utf8')), dex = Dex.forFormat('gen9nationaldexag');
for (const id in IT) if (!d.moves[id]) console.warn('mossa sconosciuta:', id);
const no = Object.keys(d.moves).filter(id => { const t = IT[id] || describe(dex.moves.get(id)); if (t) d.moves[id].x = t; return !t; });
fs.writeFileSync(f, JSON.stringify(d));
console.log('ancora in inglese:', no.length, no.join());
