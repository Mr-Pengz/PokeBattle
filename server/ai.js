'use strict';
// Avversario CPU: stima i danni di ogni mossa e valuta cambi, mosse di stato e megaevoluzioni.
const IMMUNE = { levitate: 'Ground', eartheater: 'Ground', voltabsorb: 'Electric', lightningrod: 'Electric', motordrive: 'Electric', waterabsorb: 'Water', stormdrain: 'Water', dryskin: 'Water', flashfire: 'Fire', wellbakedbody: 'Fire', sapsipper: 'Grass' };
const boost = n => n >= 0 ? (2 + n) / 2 : 2 / (2 - n);

// Vero se la mossa fallirebbe di sicuro contro questo bersaglio. Le condizioni del motore elencate in PURE si limitano
// a leggere lo stato della lotta, quindi si possono interrogare prima di scegliere; le altre sono riscritte in RULES.
const PURE = new Set('auroraveil belch clangoroussoul filletaway followme lastresort poltergeist ragepowder sleeptalk snore spitup steelroller stockpile stuffcheeks swallow teleport'.split(' '));
const first = (b, u) => u.activeMoveActions > 0, noItem = (b, u) => !u.item, solo = b => b.activePerHalf === 1;
const future = (b, u, t) => !!t.side.slotConditions[t.position]?.futuremove, noBench = (b, u) => !b.canSwitch(u.side), noType = x => (b, u) => !u.hasType(x);
const RULES = {
	fakeout: first, firstimpression: first, matblock: first, fling: noItem, naturalgift: noItem, recycle: (b, u) => !!u.item || !u.lastItem, trick: (b, u, t) => !u.item && !t.item, switcheroo: (b, u, t) => !u.item && !t.item, bestow: (b, u, t) => !u.item || !!t.item,
	futuresight: future, doomdesire: future, healingwish: noBench, lunardance: noBench, shedtail: (b, u) => noBench(b, u) || u.hp <= u.maxhp / 2, batonpass: noBench, revivalblessing: (b, u) => !u.side.pokemon.some(p => p.fainted),
	aurawheel: (b, u) => u.species.baseSpecies !== 'Morpeko', hyperspacefury: (b, u) => u.species.name !== 'Hoopa-Unbound', darkvoid: (b, u) => u.species.baseSpecies !== 'Darkrai', doubleshock: noType('Electric'), burnup: noType('Fire'),
	disable: (b, u, t) => !t.lastMove, encore: (b, u, t) => !t.lastMove, destinybond: (b, u) => !!u.volatiles['destinybond'], psychoshift: (b, u, t) => !u.status || !!t.status, rest: (b, u) => u.hp === u.maxhp || u.status === 'slp', substitute: (b, u) => u.hp <= u.maxhp / 4 || !!u.volatiles['substitute'],
	helpinghand: solo, allyswitch: solo, spotlight: solo, splash: () => true, celebrate: () => true, happyhour: () => true, holdhands: () => true,
};
function fails(battle, user, move, target) {
	if (RULES[move.id]?.(battle, user, target)) return true;
	if (PURE.has(move.id) && typeof move.onTry === 'function' && move.onTry.call(battle, user, target, move) === false) return true;
	if (typeof move.onTryImmunity === 'function' && !move.onTryImmunity.call(battle, target, user, move)) return true;
	const foe = target.side !== user.side && move.target !== 'self';
	if (foe && move.flags.powder && (target.hasType('Grass') || target.ability === 'overcoat' || target.item === 'safetygoggles')) return true;
	if (foe && (move.flags.sound && target.ability === 'soundproof' || move.flags.bullet && target.ability === 'bulletproof')) return true;
	if (foe && move.category === 'Status' && (target.ability === 'goodasgold' || target.ability === 'magicbounce' && move.flags.reflectable || user.ability === 'prankster' && target.hasType('Dark'))) return true;
	const v = move.volatileStatus; return move.category === 'Status' && !!v && !!(move.target === 'self' ? user : target).volatiles[v] && !move.stallingMove && v !== 'stockpile';
}
function damage(battle, user, move, target) {
	if (move.category === 'Status') return 0;
	if (move.damage === 'level') return user.level / target.hp;
	const bp = (move.basePower || 60) * (Array.isArray(move.multihit) ? 3.1 : move.multihit || 1);
	if (move.basePower === 1 || fails(battle, user, move, target)) return 0;
	const type = move.id === 'terablast' && user.terastallized ? user.teraType : move.type;
	if (!battle.dex.getImmunity(type, target.getTypes())) return 0;
	if (IMMUNE[target.ability] === type) return 0;
	if (move.priority > 0 && battle.field.isTerrain('psychicterrain') && target.isGrounded()) return 0;
	let eff = 1;
	for (const t of target.getTypes()) eff *= Math.pow(2, battle.dex.getEffectiveness(type, t));
	if (target.ability === 'wonderguard' && eff <= 1) return 0;
	const phys = move.category === 'Physical', a = move.overrideOffensiveStat || (phys ? 'atk' : 'spa'), d = move.overrideDefensiveStat || (phys ? 'def' : 'spd');
	const A = user.storedStats[a] * boost(user.boosts[a]) * (phys && user.status === 'brn' && user.ability !== 'guts' ? .5 : 1);
	const Dd = target.storedStats[d] * boost(target.boosts[d]);
	let dmg = ((2 * user.level / 5 + 2) * bp * A / Dd / 50 + 2) * .92 * eff;
	if (user.hasType(type)) dmg *= user.ability === 'adaptability' ? 2 : 1.5;
	const w = battle.field.effectiveWeather();
	if (/sunnyday|desolateland/.test(w)) dmg *= type === 'Fire' ? 1.5 : type === 'Water' ? .5 : 1;
	if (/raindance|primordialsea/.test(w)) dmg *= type === 'Water' ? 1.5 : type === 'Fire' ? .5 : 1;
	return dmg / target.hp;
}
const NEVER = -100; // sotto qualsiasi alternativa: scelta solo se non c'è altro da fare
function scoreMove(battle, user, move, target) {
	const acc = move.accuracy === true ? 1 : move.accuracy / 100, hp = user.hp / user.maxhp;
	if (fails(battle, user, move, target)) return NEVER;
	// se la stessa mossa è appena andata a vuoto per un motivo non previsto, meglio provare altro
	if (user.lastMove?.id === move.id && user.moveLastTurnResult === false && acc === 1) return 5;
	if (move.category !== 'Status') {
		const d = damage(battle, user, move, target);
		let s = Math.min(d, 1.1) * 100 * acc;
		if (d >= 1) s += 35 + (move.priority > 0 ? 25 : 0);
		if (move.flags.charge || move.flags.recharge) s *= .55;
		if (move.id === 'focuspunch') s *= .3;
		if (move.selfdestruct) s *= hp < .3 ? .8 : .2;
		return s;
	}
	if (move.status || move.volatileStatus === 'yawn') {
		if (target.status || target.volatiles['substitute'] || !battle.dex.getImmunity(move.status || 'slp', target.getTypes())) return 0;
		if (move.status && target.isGrounded() && (battle.field.isTerrain('mistyterrain') || move.status === 'slp' && battle.field.isTerrain('electricterrain')) || target.side.sideConditions['safeguard']) return NEVER;
		if (move.status === 'slp' && target.side.pokemon.some(p => p.hp && p.status === 'slp')) return NEVER; // Sleep Clause
		if (move.type === 'Electric' && !battle.dex.getImmunity('Electric', target.getTypes())) return 0;
		return (move.status === 'slp' ? 62 : 42) * acc;
	}
	if (move.heal) return hp < .5 ? 75 : hp < .7 ? 30 : 0;
	const self = move.target === 'self' && move.boosts || move.self?.boosts;
	if (self) { const cur = Object.keys(self).reduce((a, k) => a + Math.max(0, user.boosts[k]), 0); return hp > .55 && cur < 3 ? 48 - cur * 10 : 0; }
	if (move.sideCondition) {
		const side = move.target === 'foeSide' ? target.side : user.side;
		if (side.sideConditions[move.sideCondition]) return 0;
		return move.target === 'foeSide' ? (side.pokemonLeft > 2 ? 44 : 5) : move.id === 'tailwind' ? 40 : 28;
	}
	if (move.volatileStatus === 'leechseed') return target.hasType('Grass') || target.volatiles['leechseed'] ? 0 : 40;
	if (move.volatileStatus === 'substitute') return hp > .6 && !user.volatiles['substitute'] ? 25 : 0;
	if (move.stallingMove) return user.volatiles['stall'] ? 0 : 14;
	if (move.weather || move.terrain) return battle.field.isWeather(move.weather || 'x') || battle.field.isTerrain(move.terrain || 'x') ? 0 : 25;
	return 8;
}
function matchup(battle, p, foes) {
	let s = p.hp / p.maxhp * 20;
	for (const f of foes) {
		s += Math.max(0, ...p.moveSlots.map(m => Math.min(1, damage(battle, p, battle.dex.moves.get(m.id), f)))) * 60;
		for (const t of f.getTypes()) s -= battle.dex.getImmunity(t, p.getTypes()) ? 14 * Math.max(-1, battle.dex.getEffectiveness(t, p.getTypes())) : -20;
	}
	return s;
}
function choose(battle, side) {
	const req = side.activeRequest;
	if (!req || req.wait) return null;
	const foeSide = side.foe, foes = foeSide.active.filter(p => p && !p.fainted), taken = new Set(), rnd = n => Math.random() * n;
	if (req.teamPreview) {
		const order = side.pokemon.map((p, i) => [i + 1, matchup(battle, p, foeSide.pokemon) / foeSide.pokemon.length + rnd(15)]).sort((a, b) => b[1] - a[1]);
		return 'team ' + order.map(x => x[0]).join(',');
	}
	const bench = () => side.pokemon.map((p, i) => ({ p, i: i + 1 })).filter(x => !x.p.isActive && !x.p.fainted && !taken.has(x.i)).map(x => ({ ...x, s: matchup(battle, x.p, foes) + rnd(8) })).sort((a, b) => b.s - a.s);
	if (req.forceSwitch) {
		return req.forceSwitch.map((f, i) => {
			if (!f) return 'pass';
			let b = bench();
			if (side.slotConditions[i]?.revivalblessing) b = side.pokemon.map((p, j) => ({ p, i: j + 1 })).filter(x => x.p.fainted && !taken.has(x.i));
			if (!b.length) return 'pass';
			taken.add(b[0].i); return 'switch ' + b[0].i;
		}).join(', ');
	}
	let special = false;
	return req.active.map((a, i) => {
		const u = side.active[i];
		if (!u || u.fainted || u.volatiles['commanding']) return 'pass';
		const ally = side.active.find((p, j) => j !== i && p && !p.fainted), opts = [];
		a.moves.forEach((m, k) => {
			if (m.disabled) return;
			const move = battle.dex.moves.get(m.id), tt = m.target;
			const add = (s, loc) => opts.push({ s: s + rnd(9), c: `move ${k + 1}${loc ? ' ' + loc : ''}`, move, k, loc });
			if (!foes.length) return add(1, 0);
			if (side.active.length > 1 && ['normal', 'any', 'adjacentFoe'].includes(tt)) foeSide.active.forEach((f, j) => { if (f && !f.fainted) add(scoreMove(battle, u, move, f), j + 1); });
			else if (side.active.length > 1 && tt === 'adjacentAlly') { if (ally) add(12, -(side.active.indexOf(ally) + 1)); }
			else if (side.active.length > 1 && tt === 'adjacentAllyOrSelf') add(12, -(i + 1));
			else if (/^allAdjacent/.test(tt)) add(foes.reduce((s, f) => s + scoreMove(battle, u, move, f) * (foes.length > 1 ? .75 : 1), 0) - (tt === 'allAdjacent' && ally ? damage(battle, u, move, ally) * 90 : 0), 0);
			else add(scoreMove(battle, u, move, foes[0]), 0);
		});
		opts.sort((x, y) => y.s - x.s);
		const best = opts[0];
		if (!a.trapped && !a.maybeTrapped && (!best || best.s < 26)) {
			const b = bench()[0];
			if (b && (!best || (b.s > matchup(battle, u, foes) + 18 && Math.random() < .7))) { taken.add(b.i); return 'switch ' + b.i; }
		}
		if (!best) return 'default';
		let c = best.c;
		if (!special) {
			const z = a.canZMove?.[best.k];
			if (a.canMegaEvo) { c += ' mega'; special = true; }
			else if (a.canUltraBurst) { c += ' ultra'; special = true; }
			else if (z && best.move.category !== 'Status' && best.s > 45 && Math.random() < .6) { c = `move ${best.k + 1}${best.loc ? ' ' + best.loc : ''} zmove`; special = true; }
			else if (a.canTerastallize && best.move.category !== 'Status' && best.s > 40 && Math.random() < (best.move.type === a.canTerastallize ? .5 : .12)) { c += ' terastallize'; special = true; }
		}
		return c;
	}).join(', ');
}
module.exports = { choose, fails };
