// Genera public/data/rogue.json (evoluzioni e icone della modalità Rouguemon) e segna in dex.json
// generazione (G) e forme che richiedono uno strumento (r). Uso: node tools/build-rogue.js
'use strict';
const fs = require('fs'), path = require('path');
const { Dex } = require('pokemon-showdown/dist/sim');
const dex = Dex.forFormat('gen9nationaldexag'), F = path.join(__dirname, '..', 'public/data');
const D = JSON.parse(fs.readFileSync(path.join(F, 'dex.json'), 'utf8'));
for (const id in D.species) {
	const s = dex.species.get(id), e = D.species[id];
	e.G = s.isMega || s.isPrimal ? dex.species.get(s.baseSpecies).gen : s.gen;
	if (s.requiredItem || s.requiredItems) e.r = 1; else delete e.r;
}
fs.writeFileSync(path.join(F, 'dex.json'), JSON.stringify(D));

const REGIONS = { kanto: [1, 151] };
const mon = {};
for (const [a, b] of Object.values(REGIONS)) for (const s of dex.species.all()) {
	if (s.num < a || s.num > b || s.forme || !D.species[s.id]) continue;
	// le evoluzioni con pietra, scambio o amicizia diventano a livello
	const evo = s.evos.map(n => dex.species.get(n)).filter(e => e.num >= a && e.num <= b && !e.forme).map(e => [e.id, e.evoLevel || (e.evoType === 'trade' ? 36 : e.evoType === 'levelFriendship' ? 22 : 30)]);
	mon[s.id] = evo.length ? { e: evo } : {};
}
const icons = {}; for (const id of ['leftovers', 'focussash', 'sitrusberry', 'shellbell', 'muscleband', 'wiseglasses', 'expertbelt', 'quickclaw', 'charcoal', 'mysticwater', 'miracleseed', 'magnet', 'softsand', 'silkscarf', 'eviolite', 'scopelens']) icons[id] = dex.items.get(id).spritenum;
fs.writeFileSync(path.join(F, 'rogue.json'), JSON.stringify({ mon, icons }));
console.log(Object.keys(mon).length, 'Pokémon', (fs.statSync(path.join(F, 'rogue.json')).size / 1024).toFixed(0) + 'KB');
