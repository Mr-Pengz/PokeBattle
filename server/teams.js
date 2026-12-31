'use strict';
// Trasforma la squadra inviata dal client in set validi per il motore. Non si fida di nulla di ciò che arriva.
const { Dex } = require('pokemon-showdown/dist/sim');
const D = require('../public/data/dex.json');
const S = require('../public/data/sets.json');
const { banned, setMoves } = require('../public/js/rules.js');
const dex = Dex.forFormat('gen9nationaldexag');
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const moveIds = Object.keys(D.moves);
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const listed = new Set(D.list);
const poolCache = new Map();
function pool(id) {
	if (!poolCache.has(id)) { let n = 0; poolCache.set(id, new Set(S.pools[id].map(d => moveIds[n += d]))); }
	return poolCache.get(id);
}
class TeamError extends Error {}
const fail = m => { throw new TeamError(m); };

function buildSet(p, { full, items }) {
	if (!p || typeof p !== 'object' || !listed.has(p.id)) fail('Pokémon non valido in squadra.');
	const pre = S.presets[p.id], name = D.species[p.id].i, legal = pool(p.id);
	const moves = Array.isArray(p.moves) ? [...new Set(p.moves)] : setMoves(pre.moves, legal, D.species[p.id], D.moves, items);
	if (!moves.length || moves.length > 4) fail(`${name}: servono da 1 a 4 mosse.`);
	for (const m of moves) if (!legal.has(m)) fail(`${name} non può imparare una delle mosse scelte.`);
	let { item, ability, nature, evs, tera } = pre;
	if (full) {
		if (p.item !== undefined) { if (p.item && !has(D.items, p.item)) fail(`${name}: strumento non valido.`); item = p.item ? D.items[p.item].n : ''; }
		if (p.ability !== undefined) {
			const a = Object.values(dex.species.get(pre.species).abilities).find(x => Dex.toID(x) === p.ability);
			if (!a) fail(`${name}: abilità non valida.`); ability = a;
		}
		if (p.nature !== undefined) { const n = dex.natures.get(String(p.nature).slice(0, 20)); if (!n.exists) fail(`${name}: natura non valida.`); nature = n.name; }
		if (p.tera !== undefined) { if (p.tera !== 'Stellar' && !has(D.types, p.tera)) fail(`${name}: teratipo non valido.`); tera = p.tera; }
		if (p.evs !== undefined) {
			if (!Array.isArray(p.evs) || p.evs.length !== 6 || p.evs.some(v => !Number.isInteger(v) || v < 0 || v > 252) || p.evs.reduce((a, b) => a + b) > 510) fail(`${name}: EV non validi (massimo 252 per statistica e 510 totali).`);
			evs = p.evs;
		}
	}
	if (items === false) item = '';
	// Ogerpon e Terapagos accettano un solo teratipo
	if (['Ogerpon', 'Terapagos'].includes(dex.species.get(pre.species).baseSpecies)) tera = pre.tera;
	let species = dex.species.get(pre.species);
	// forme legate allo strumento (Arceus, Silvally, Genesect, Giratina, Ogerpon...)
	const itemOk = s => !(s.requiredItems || s.requiredItem) || [...(s.requiredItems || []), s.requiredItem].includes(item);
	if (!itemOk(species)) species = dex.species.get(species.baseSpecies);
	if (['Arceus', 'Silvally', 'Genesect'].includes(species.name)) {
		const f = (species.otherFormes || []).map(x => dex.species.get(x)).find(s => (s.requiredItems || [s.requiredItem]).includes(item));
		if (f) species = f;
	}
	return {
		name: species.baseSpecies, species: species.name, item, ability, nature, level: 50, teraType: tera, gender: '',
		moves: moves.map(m => D.moves[m].n), evs: Object.fromEntries(STATS.map((k, i) => [k, evs[i]])), ivs: Object.fromEntries(STATS.map(k => [k, 31])),
	};
}
function buildTeam(team, opts) {
	if (!Array.isArray(team) || !team.length) fail('Scegli almeno un Pokémon.');
	if (opts.double && team.length < 2) fail('In doppio servono almeno 2 Pokémon.');
	if (team.length > opts.size) fail(`In questa stanza si usano al massimo ${opts.size} Pokémon.`);
	const nums = new Set();
	return team.map(p => {
		const set = buildSet(p, opts), s = D.species[p.id], no = banned(s, opts);
		if (nums.has(s.d)) fail(`${s.i}: non puoi avere due volte la stessa specie.`);
		nums.add(s.d);
		if (no) fail(`${s.i} ${no}: non è ammesso in questa stanza.`);
		return set;
	});
}
const bst = id => D.species[id].b.reduce((a, b) => a + b);
function randomTeam(opts, size, target) {
	const ok = D.list.filter(id => !D.species[id].v && !banned(D.species[id], opts));
	let near = 60, cand;
	do { cand = ok.filter(id => Math.abs(bst(id) - target) <= near); near += 40; } while (new Set(cand.map(i => D.species[i].d)).size < Math.max(size * 5, 20) && near < 600);
	const out = [], nums = new Set(); let megas = 0;
	while (out.length < size) {
		const id = cand[Math.floor(Math.random() * cand.length)], s = D.species[id];
		if (nums.has(s.d) || (s.m && megas)) continue;
		if (s.m) megas++;
		nums.add(s.d); out.push({ id });
	}
	return out;
}
module.exports = { buildTeam, randomTeam, bst, TeamError };
