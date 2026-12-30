// Genera public/data/*.json e server/data/presets.json a partire dai dati di Pokémon Showdown,
// dai nomi italiani di PokeAPI e dall'elenco degli sprite. Uso: node tools/build-data.js [cartella-cache]
'use strict';
const fs = require('fs'), path = require('path');
const { Dex, Teams, toID } = require('pokemon-showdown/dist/sim');
const describe = require('./describe');
const IT_MOVES = require('./moves-it');
const bottomPad = require('./png-pad');
const ROOT = path.join(__dirname, '..');
const CACHE = process.argv[2] || path.join(ROOT, '.cache');
const PS = 'https://play.pokemonshowdown.com', API = 'https://raw.githubusercontent.com/PokeAPI/pokeapi/master/data/v2/csv';
const dex = Dex.forFormat('gen9nationaldexag');

async function get(name, url) {
	const f = path.join(CACHE, name);
	if (fs.existsSync(f)) return fs.readFileSync(f, 'utf8');
	const r = await fetch(url);
	if (!r.ok) throw new Error(`${r.status} ${url}`);
	const t = await r.text();
	fs.mkdirSync(CACHE, { recursive: true });
	fs.writeFileSync(f, t);
	return t;
}
const csv = t => t.trim().split('\n').slice(1).map(l => l.replace(/\r$/, '').match(/("([^"]|"")*"|[^,]*)(,|$)/g).map(c => c.replace(/,$/, '').replace(/^"|"$/g, '')));
async function italian(base, names) {
	const ids = {}, out = {};
	for (const r of csv(await get(base + '.csv', `${API}/${base}.csv`))) ids[r[0]] = toID(r[1]);
	for (const r of csv(await get(names + '.csv', `${API}/${names}.csv`))) if (r[1] === '8' && r[2] && ids[r[0]]) out[ids[r[0]]] = r[2];
	return out;
}
const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const ok = x => !x.isNonstandard || x.isNonstandard === 'Past';

// ---------- set consigliati ----------
const SETUP = { swordsdance: 1, dragondance: 1, nastyplot: 1, calmmind: 1, bulkup: 1, quiverdance: 1, shellsmash: 1, agility: .4, rockpolish: .4, curse: .5, coil: .7, growth: .5, workup: .5, honeclaws: .4, victorydance: 1, tailglow: 1, shiftgear: 1, geomancy: 1 };
const UTIL = { recover: 60, roost: 60, softboiled: 60, slackoff: 60, moonlight: 45, synthesis: 45, morningsun: 45, milkdrink: 60, shoreup: 60, strengthsap: 65, wish: 40, thunderwave: 45, willowisp: 48, toxic: 44, spore: 80, sleeppowder: 58, hypnosis: 40, leechseed: 46, stealthrock: 45, spikes: 35, stickyweb: 45, reflect: 25, lightscreen: 25, protect: 20, substitute: 20, taunt: 25, yawn: 38, encore: 25 };
const BAD = new Set('snore celebrate holdhands happyhour splash explosion selfdestruct mistyexplosion memento finalgambit healingwish lunardance futuresight doomdesire dreameater focuspunch lastresort snore belch fling naturalgift synchronoise steelbeam mindblown burnup doubleshock suckerpunch spitup present magnitude return frustration hiddenpower struggle beatup trumpcard wringout crushgrip upperhand firstimpression fakeout electroball gyroball heavyslam heatcrash lowkick grassknot rollout iceball furycutter uproar bide counter mirrorcoat metalburst comeuppance shelltrap skydrop holdback falseswipe poltergeist'.split(' '));
const estimate = (m, sp) => {
	if (m.category === 'Status' || BAD.has(m.id) || m.isZ || m.isMax) return 0;
	let bp = m.basePower;
	if (m.multihit) bp *= Array.isArray(m.multihit) ? 3.1 : m.multihit;
	if (!bp) return 0;
	const acc = m.accuracy === true ? 1 : m.accuracy / 100;
	let v = Math.min(bp, 130) * Math.pow(acc, 1.6);
	if (m.flags.charge) v *= .45;
	if (m.flags.recharge) v *= .4;
	if (m.self?.volatileStatus === 'lockedmove') v *= .75;
	if (m.recoil || m.mindBlownRecoil || m.hasCrashDamage) v *= .85;
	if (m.self?.boosts && Object.values(m.self.boosts).some(b => b < 0)) v *= .85;
	if (m.priority < 0) v *= .7;
	if (m.priority > 0) v *= 1.15;
	if (m.drain) v *= 1.15;
	if (m.secondary) v *= 1.05;
	if (m.selfSwitch) v *= 1.05;
	const b = sp.baseStats, atk = m.overrideOffensiveStat === 'def' ? b.def : m.category === 'Physical' ? b.atk : b.spa;
	return v * atk / 100 * (sp.types.includes(m.type) ? 1.5 : 1);
};
function pickMoves(sp, pool) {
	const moves = pool.map(id => dex.moves.get(id)).filter(ok), out = [], types = new Set();
	const atk = moves.map(m => [m, estimate(m, sp)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
	const add = m => { out.push(m.id); if (m.category !== 'Status') types.add(m.type); };
	for (const t of sp.types) { const m = atk.find(x => x[0].type === t && !types.has(t)); if (m) add(m[0]); }
	const cat = atk.length && atk[0][0].category;
	const setup = moves.filter(m => SETUP[m.id] && !(cat === 'Physical' ? ['nastyplot', 'calmmind', 'tailglow'] : ['swordsdance', 'bulkup', 'dragondance', 'curse', 'coil', 'honeclaws']).includes(m.id)).sort((a, b) => SETUP[b.id] - SETUP[a.id])[0];
	const util = moves.filter(m => UTIL[m.id]).sort((a, b) => UTIL[b.id] - UTIL[a.id])[0];
	const cover = () => { const m = atk.find(x => !types.has(x[0].type) && !out.includes(x[0].id)); if (m) add(m[0]); };
	cover();
	if (out.length < 4 && setup && SETUP[setup.id] > .6) add(setup);
	if (out.length < 4 && util && UTIL[util.id] >= 38) add(util);
	while (out.length < 4) { const n = out.length; cover(); if (out.length === n) break; }
	for (const l of [atk.map(x => x[0]), moves.filter(m => !BAD.has(m.id)), moves]) for (const m of l) if (out.length < 4 && !out.includes(m.id)) add(m);
	return out.slice(0, 4);
}
const gens = {};
for (const g of ['gen9', 'gen8', 'gen7']) gens[g] = Teams.getGenerator(g + 'randombattle', [7, 7, 7, 7]);
const HAZ = new Set(['stealthrock', 'spikes', 'toxicspikes', 'stickyweb', 'rapidspin', 'defog']);
function fromGenerator(sp, pool) {
	for (const g in gens) {
		const id = [sp.id, toID(sp.baseSpecies)].find(i => gens[g].randomSets[i]);
		if (!id || (id !== sp.id && dex.species.get(id).types.join() !== sp.types.join())) continue;
		let best = null, bs = -1;
		for (let i = 0; i < 12; i++) {
			let s; try { s = gens[g].randomSet(id, {}, false, false); } catch { break; }
			const mv = [...new Set(s.moves.map(m => m.startsWith('hiddenpower') ? 'hiddenpower' : m))].filter(m => pool.includes(m) && m !== 'hiddenpower');
			if (mv.length < Math.min(4, pool.length)) continue;
			// preferisce set offensivi e semplici da usare
			const score = mv.reduce((a, m) => a + Math.min(estimate(dex.moves.get(m), sp), 200), 0) + mv.filter(m => SETUP[m]).length * 90 + mv.filter(m => UTIL[m]).length * 60 - mv.filter(m => HAZ.has(m)).length * 40;
			if (score > bs) { bs = score; best = { moves: mv, ability: s.ability, tera: s.teraType }; }
		}
		if (best) return best;
	}
}
function spread(sp, moves, item) {
	let p = 0, s = 0;
	for (const id of moves) { const m = dex.moves.get(id); if (m.category === 'Physical') p += estimate(m, sp) || 40; if (m.category === 'Special') s += estimate(m, sp) || 40; if (['swordsdance', 'dragondance', 'bulkup'].includes(id)) p += 60; if (['nastyplot', 'calmmind', 'quiverdance'].includes(id)) s += 60; }
	const b = sp.baseStats, n = moves.filter(id => dex.moves.get(id).category !== 'Status').length;
	const evs = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, main = p >= s ? 'atk' : 'spa', dump = p >= s ? 'spa' : 'atk', mixed = p && s;
	let nature;
	if (n <= 1 && b.hp + b.def + b.spd > 230 || Math.max(b.atk, b.spa) < 65 && b.def + b.spd > 150) {
		evs.hp = 252; const d = b.def >= b.spd ? 'def' : 'spd'; evs[d] = 252; evs[d === 'def' ? 'spd' : 'def'] = 4;
		nature = d === 'def' ? (dump === 'spa' ? 'Impish' : 'Bold') : (dump === 'spa' ? 'Careful' : 'Calm');
	} else {
		evs[main] = 252;
		if (b.spe >= 70) { evs.spe = 252; evs.hp = 4; nature = main === 'atk' ? (mixed ? 'Naive' : 'Jolly') : (mixed ? 'Hasty' : 'Timid'); }
		else { evs.hp = 252; evs.spe = 4; nature = main === 'atk' ? (mixed ? 'Lonely' : 'Adamant') : (mixed ? 'Mild' : 'Modest'); }
	}
	return { evs, nature };
}
function pickItem(sp, moves, ability) {
	if (sp.requiredItem || sp.requiredItems) return sp.requiredItem || sp.requiredItems[0];
	const own = { pikachu: 'Light Ball', cubone: 'Thick Club', marowak: 'Thick Club', marowakalola: 'Thick Club', farfetchd: 'Leek', farfetchdgalar: 'Leek', sirfetchd: 'Leek', ditto: 'Choice Scarf', clamperl: 'Deep Sea Tooth', latias: 'Soul Dew', latios: 'Soul Dew', shedinja: 'Focus Sash' }[sp.id];
	if (own) return own;
	if (sp.nfe) return 'Eviolite';
	if (['Guts', 'Quick Feet', 'Flare Boost'].includes(ability)) return 'Flame Orb';
	if (['Poison Heal', 'Toxic Boost'].includes(ability)) return 'Toxic Orb';
	if (['Protosynthesis', 'Quark Drive'].includes(ability)) return 'Booster Energy';
	if (moves.includes('acrobatics')) return 'Flying Gem';
	if (dex.getEffectiveness('Rock', sp) >= 2) return 'Heavy-Duty Boots';
	const b = sp.baseStats, frail = b.hp + b.def + b.spd < 215;
	if (moves.includes('shellsmash')) return 'White Herb';
	if (frail && b.spe >= 80) return moves.some(m => SETUP[m]) ? 'Focus Sash' : 'Life Orb';
	if (b.spe >= 80 && Math.max(b.atk, b.spa) >= 95) return moves.some(m => SETUP[m]) ? 'Lum Berry' : 'Life Orb';
	if (sp.types.includes('Poison')) return 'Black Sludge';
	return 'Leftovers';
}

(async () => {
	const [itMoves, itAbil, itItems] = await Promise.all([italian('moves', 'move_names'), italian('abilities', 'ability_names'), italian('items', 'item_names')]);
	const itSpecies = {};
	for (const r of csv(await get('pokemon_species_names.csv', `${API}/pokemon_species_names.csv`))) if (r[1] === '8') itSpecies[r[0]] = r[2];
	const dirs = ['gen5', 'gen5-back', 'gen5ani', 'gen5ani-back', 'ani', 'ani-back'], sprites = {};
	for (const d of dirs) sprites[d] = new Set([...(await get(d + '.html', `${PS}/sprites/${d}/`)).matchAll(/href="\.\/([^"]+)\.(?:png|gif)"/g)].map(m => m[1]));
	const bdd = await get('bdd.js', `${PS}/js/battle-dex-data.js`);
	const icons = {};
	for (const m of bdd.slice(bdd.indexOf('BattlePokemonIconIndexes='), bdd.indexOf('BattlePokemonIconIndexesLeft')).matchAll(/([a-z0-9]+):(\d+)\+(\d+)/g)) icons[m[1]] = +m[2] + +m[3];

	const SKIPFORME = /^(Gmax|.*-Gmax|Totem|.*-Totem|Starter|Original|Hoenn|Sinnoh|Unova|Kalos|Partner|World|Cosplay|Rock-Star|Belle|Pop-Star|PhD|Libre|Spiky-eared|Eternamax|Neutral|Bond|Ash|Resolute|Dada|Four|Three-Segment|Artisan|Masterpiece|Antique|Blue-Striped|Original-Mega|Droopy-Mega|Stretchy-Mega|F-Mega|Rainy|Sunny|Snowy|Hangry|Roaming|Fancy|Pokeball)$/;
	const FORME_IT = { Alola: 'Alola', Galar: 'Galar', Hisui: 'Hisui', Paldea: 'Paldea', 'Paldea-Combat': 'Paldea Combattiva', 'Paldea-Blaze': 'Paldea Infuocata', 'Paldea-Aqua': 'Paldea Acquatica', Mega: 'Mega', 'Mega-X': 'Mega X', 'Mega-Y': 'Mega Y', 'Mega-Z': 'Mega Z', Primal: 'Archeo', Origin: 'Originale', Therian: 'Totem', Attack: 'Attacco', Defense: 'Difesa', Speed: 'Velocità', Heat: 'Calore', Wash: 'Lavaggio', Frost: 'Gelo', Fan: 'Vortice', Mow: 'Taglio', Sky: 'Cielo', Black: 'Nero', White: 'Bianco', Crowned: 'Re', 'Rapid-Strike': 'Pluricolpo', Ice: 'Glaciale', Shadow: 'Spettrale', F: '♀', Unbound: 'Libero', 'Dusk-Mane': 'Criniera del Vespro', 'Dawn-Wings': 'Ali dell’Aurora', Midnight: 'Notte', Dusk: 'Crepuscolo', Small: 'Mini', Large: 'Grande', Super: 'Maxi', Eternal: 'Fiore Eterno', Sandy: 'Sabbia', Trash: 'Scarti', Bloodmoon: 'Luna Cremisi', Wellspring: 'Pozzo', Hearthflame: 'Focolare', Cornerstone: 'Fondamenta', 'Pom-Pom': 'Cheerdance', "Pa'u": 'Hula', Sensu: 'Buyō', 'White-Striped': 'Linea Bianca', '10%': '10%', 'Low-Key': 'Basso', Blue: 'Blu', Yellow: 'Giallo', Droopy: 'Adagiata', Stretchy: 'Tesa' };
	const species = {}, list = [], pools = {}, presets = {}, usedMoves = new Set(), missing = [];
	const legend = s => s.tags.some(t => ['Sub-Legendary', 'Restricted Legendary', 'Mythical'].includes(t));
	const allMoves = dex.moves.all().filter(m => (ok(m)) && !m.isMax && !m.realMove && m.id !== 'struggle');
	const spriteOf = s => toID(s.baseSpecies) + (s.forme && s.baseSpecies !== s.name ? '-' + toID(s.forme) : '');
	for (const s of dex.species.all()) {
		if (s.num <= 0 || !['Past', 'Future', null].includes(s.isNonstandard) || /Totem|Gmax|Eternamax|Starter/.test(s.forme)) continue;
		let sid = spriteOf(s);
		if (!sprites.gen5.has(sid)) { missing.push(s.name); sid = toID(s.baseSpecies); }
		let flags = 0; dirs.forEach((d, i) => { if (sprites[d].has(sid)) flags |= 1 << i; });
		const itn = itSpecies[s.num] || s.baseSpecies;
		const forme = s.forme && s.baseSpecies !== s.name ? (FORME_IT[s.forme] || s.forme) : '';
		const e = species[s.id] = { n: s.name, i: itn + (forme === '♀' ? ' ♀' : forme ? ` (${forme})` : ''), d: s.num, t: s.types, b: STATS.map(k => s.baseStats[k]), s: sid, f: flags, c: icons[s.id] || icons[toID(s.baseSpecies)] || s.num };
		if (s.heightm) e.h = s.heightm;
		if (legend(s)) e.l = 1;
		if (s.evos.length) e.v = 1;
		e.a = [...new Set(Object.values(s.abilities))].map(toID);
		if (s.gender) e.g = s.gender;
		// voci selezionabili
		const mega = s.isMega || s.isPrimal;
		if (s.isCosmeticForme || SKIPFORME.test(s.forme) || (s.isNonstandard === 'Future' && !mega)) continue;
		if (['Arceus', 'Silvally', 'Genesect'].includes(s.baseSpecies) && s.forme) continue;
		if (s.battleOnly && !mega && s.forme !== 'Crowned') continue;
		if (s.id === 'necrozmaultra' || s.id === 'zygardemega' ) continue;
		const base = mega || s.battleOnly ? dex.species.get(Array.isArray(s.battleOnly) ? s.battleOnly[0] : s.battleOnly || s.changesFrom || s.baseSpecies) : s;
		if (mega) {
			const stone = s.requiredItem && dex.items.get(s.requiredItem);
			if (!stone && s.id !== 'rayquazamega') continue;
			if (stone && !stone.exists) continue;
			e.m = base.id;
		}
		const pool = [...dex.species.getMovePool(base.id, true)].filter(m => ok(dex.moves.get(m)) && (m !== 'hiddenpower' || s.id === 'unown')).sort();
		if (!pool.length) { console.warn('senza mosse', s.name); continue; }
		pools[s.id] = pool; pool.forEach(m => usedMoves.add(m));
		const gen = fromGenerator(s, pool) || (mega && fromGenerator(base, pool));
		const abil = Object.values(base.abilities);
		let ability = gen && abil.includes(gen.ability) ? gen.ability : abil.slice().sort((a, b) => dex.abilities.get(b).rating - dex.abilities.get(a).rating)[0];
		let moves = gen ? gen.moves.slice(0, 4) : pickMoves(s, pool);
		if (s.id === 'rayquazamega' && !moves.includes('dragonascent')) moves[0] = 'dragonascent';
		const item = pickItem(s, moves, ability), sp = spread(s, moves, item);
		let tera = gen?.tera && gen.tera !== 'Stellar' ? gen.tera : s.types[0];
		if (s.baseSpecies === 'Ogerpon') tera = { Wellspring: 'Water', Hearthflame: 'Fire', Cornerstone: 'Rock' }[s.forme] || 'Grass';
		if (s.baseSpecies === 'Terapagos') tera = 'Stellar';
		presets[s.id] = { species: base.name, item: s.id === 'rayquazamega' ? 'Life Orb' : item, ability, moves, nature: sp.nature, evs: STATS.map(k => sp.evs[k]), tera };
		list.push(s.id);
	}
	list.sort((a, b) => species[a].d - species[b].d || (species[a].m ? 1 : 0) - (species[b].m ? 1 : 0));

	// margine inferiore degli sprite statici [fronte, retro]
	const padFile = path.join(CACHE, 'pads.json'), pads = fs.existsSync(padFile) ? JSON.parse(fs.readFileSync(padFile)) : {};
	const jobs = [];
	for (const e of Object.values(species)) { if (!(e.f & 4)) jobs.push('gen5/' + e.s); if (!(e.f & 8)) jobs.push('gen5-back/' + e.s); }
	const todo = [...new Set(jobs)].filter(j => !(j in pads));
	await Promise.all(Array.from({ length: 12 }, async () => { while (todo.length) { const j = todo.pop(); try { const q = await fetch(`${PS}/sprites/${j}.png`); if (q.ok) pads[j] = bottomPad(Buffer.from(await q.arrayBuffer())); } catch (e) { console.warn('pad', j, e.message); } } }));
	fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(padFile, JSON.stringify(pads));
	for (const e of Object.values(species)) { const p = [e.f & 4 ? 0 : pads['gen5/' + e.s] || 0, e.f & 8 ? 0 : pads['gen5-back/' + e.s] || 0]; if (p[0] || p[1]) e.p = p; }

	const moves = {};
	for (const m of [...allMoves, dex.moves.get('struggle')]) {
		const e = moves[m.id] = { n: m.name, i: itMoves[m.id] || m.name, t: m.type, c: m.category === 'Status' ? 'T' : m.category[0], p: m.basePower, a: m.accuracy === true ? 0 : m.accuracy, pp: m.pp, g: m.target, x: IT_MOVES[m.id] || describe(m) || m.shortDesc || m.desc };
		if (m.priority) e.r = m.priority;
		if (m.isZ) e.z = 1;
		if (m.flags.contact) e.k = 1;
		if (m.multihit) e.u = 1;
	}
	const items = {};
	for (const it of dex.items.all()) {
		if (!(ok(it) || (it.isNonstandard === 'Future' && it.megaStone)) || it.isPokeball || (it.gen === 2 && it.isNonstandard) || /^(tr\d\d|.*mail)$/.test(it.id)) continue;
		const e = items[it.id] = { n: it.name, i: itItems[it.id] || it.name, x: it.shortDesc || it.desc };
		if (it.megaStone) e.m = Object.keys(it.megaStone).map(toID);
		if (it.zMove) e.z = 1;
	}
	const abilities = {};
	for (const a of dex.abilities.all()) if (a.num > 0) abilities[a.id] = { n: a.name, i: itAbil[a.id] || a.name, x: a.shortDesc || a.desc };
	const types = {};
	for (const t of dex.types.all()) if (t.name !== 'Stellar') types[t.name] = Object.fromEntries(Object.entries(t.damageTaken).filter(([k, v]) => v && k[0] === k[0].toUpperCase()).map(([k, v]) => [k, v === 1 ? 2 : v === 2 ? .5 : 0]));
	const mi = Object.keys(moves), idx = Object.fromEntries(mi.map((m, i) => [m, i]));
	const poolsPacked = {}; for (const k in pools) { const p = pools[k].filter(m => m in idx).map(m => idx[m]).sort((a, b) => a - b); let last = 0; poolsPacked[k] = p.map(v => { const d = v - last; last = v; return d; }); }
	const w = (f, o) => { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(o)); console.log(f, (fs.statSync(p).size / 1024).toFixed(0) + 'KB'); };
	w('public/data/dex.json', { species, list, moves, items, abilities, types });
	w('public/data/sets.json', { pools: poolsPacked, presets });
	console.log('ora esegui: node tools/build-rogue.js (generazioni e dati Rouguemon)');
	console.log('selezionabili', list.length, 'numeri', new Set(list.map(i => species[i].d)).size, 'mega', list.filter(i => species[i].m).length);
	console.log('senza nome it: mosse', mi.filter(m => !itMoves[m] && !moves[m].z).length, 'abilità', Object.keys(abilities).filter(a => !itAbil[a]).length, 'strumenti', Object.keys(items).filter(a => !itItems[a]).join());
	console.log('senza sprite gen5', missing.join());
	console.log('forme', list.filter(i => species[i].i.includes('(') && !species[i].m).map(i => species[i].i).join('; '));
})();
