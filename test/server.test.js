'use strict';
const test = require('node:test'), assert = require('node:assert');
const { Room } = require('../server/rooms'), { randomTeam, buildTeam } = require('../server/teams'), ai = require('../server/ai');
const D = require('../public/data/dex.json'), S = require('../public/data/sets.json');
const fake = () => ({ readyState: 1, got: [], send(x) { this.got.push(JSON.parse(x)); }, close() {} });
const opt = o => ({ double: false, legends: true, full: false, size: 6, ...o });

test('ogni Pokémon selezionabile ha un set valido', () => { for (const id of D.list) { buildTeam([{ id }], opt()); assert.ok(S.presets[id].moves.length, id); } });
test('regole della squadra', () => {
	assert.throws(() => buildTeam([{ id: 'mewtwo' }], opt({ legends: false })), /leggendari/);
	assert.throws(() => buildTeam([{ id: 'pikachu' }, { id: 'pikachu' }], opt()), /stessa specie/);
	assert.throws(() => buildTeam([{ id: 'pikachu', moves: ['spore'] }], opt()), /imparare/);
	assert.throws(() => buildTeam([{ id: '__proto__' }], opt()), /non valido/);
	assert.throws(() => buildTeam([{ id: 'pikachu', evs: [252, 252, 252, 0, 0, 0] }], opt({ full: true })), /EV/);
	assert.equal(buildTeam([{ id: 'pikachu', item: 'leftovers' }], opt())[0].item, 'Light Ball');
	assert.equal(buildTeam([{ id: 'pikachu', item: 'leftovers' }], opt({ full: true }))[0].item, 'Leftovers');
	assert.equal(buildTeam([{ id: 'arceus', item: 'flameplate' }], opt({ full: true }))[0].species, 'Arceus-Fire');
});
for (const double of [false, true]) test(`150 battaglie complete ${double ? 'doppie' : 'singole'} tra due client`, () => {
	const kinds = new Set(); let errs = 0, turns = 0;
	for (let g = 0; g < 150; g++) {
		const r = new Room(opt({ double })), ws = [fake(), fake()];
		r.join('a'.repeat(16), 'Anna', ws[0]); r.join('b'.repeat(16), 'Bob', ws[1]);
		const n = double ? g % 5 + 2 : g % 6 + 1;
		r.ready(0, randomTeam(r.opts, n, 500)); r.ready(1, randomTeam(r.opts, 6 - g % 3, 540));
		assert.equal(r.state, 'battle');
		let guard = 0;
		while (r.state === 'battle' && guard++ < 1500) for (const i of [0, 1]) {
			const q = r.reqs[i]; if (r.state !== 'battle' || !q || q.wait || r.chosen[i]) continue;
			r.choose(i, ai.choose(r.battle, r.battle.sides[i]), q.rqid);
			if (r.state === 'battle' && !r.chosen[i] && r.reqs[i].rqid === q.rqid) { errs++; r.choose(i, 'default', q.rqid); }
		}
		turns += r.battle.turn;
		assert.equal(r.state, 'end', 'battaglia non terminata');
		assert.ok(!r.crashed, 'errore del motore');
		for (const i of [0, 1]) { // il client riceve un log continuo
			let c = 0; for (const m of ws[i].got) if (m.t === 'b') { assert.equal(m.from, c); c += m.lines.length; m.lines.forEach(l => kinds.add(l.split('|')[1])); }
			assert.ok(r.logs[i].some(l => /^\|(win|tie)/.test(l)));
			assert.ok(!r.logs[i].some(l => l.startsWith('|split')));
		}
		r.leave(0); r.leave(1);
	}
	console.log('errori di scelta', errs, 'turni medi', turns / 150, [...kinds].join(' '));
	assert.ok(errs < 10);
});
test('contro la CPU, abbandono e rivincita', () => {
	const r = new Room(opt(), true), ws = fake(); r.join('c'.repeat(16), 'Carla', ws);
	r.ready(0, [{ id: 'charizardmegax' }, { id: 'pikachu' }]); assert.equal(r.state, 'battle');
	r.choose(0, 'team 21', r.reqs[0].rqid); assert.ok(r.reqs[0].active);
	r.choose(0, 'move 1\n>eval 1', r.reqs[0].rqid); assert.equal(r.chosen[0], false);
	r.finish(1); assert.equal(r.state, 'end'); r.rematch(); assert.equal(r.state, 'lobby'); r.leave(0);
});
test('riconnessione: riceve solo le righe mancanti', () => {
	const r = new Room(opt()), a = fake(), b = fake(); r.join('a'.repeat(16), 'A', a); r.join('b'.repeat(16), 'A', b);
	assert.notEqual(r.players[0].name, r.players[1].name);
	r.ready(0, [{ id: 'pikachu' }]); r.ready(1, [{ id: 'eevee' }]); r.drop(a);
	const a2 = fake(); r.join('a'.repeat(16), 'A', a2); r.resume(0, r.bid, 3);
	const m = a2.got.at(-1); assert.equal(m.from, 3); assert.equal(m.lines.length, r.logs[0].length - 3); assert.ok(m.req);
	assert.equal(r.join('z'.repeat(16), 'Z', fake()), -1); r.leave(0); r.leave(1);
});
test('registro accessi: riga CSV corretta e senza token', async () => {
	const fs = require('fs'), os = require('os'), path = require('path'), f = process.env.ACCESS_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pa-')), 'a.csv');
	fs.writeFileSync(f, 'colonne;vecchie\r\n');
	const access = require('../server/access'), req = { headers: { 'user-agent': 'Segreto', 'x-forwarded-for': '9.9.9.9' }, socket: { remoteAddress: '::ffff:1.2.3.4' } }, info = { tz: 'Europe/Rome', lang: 'it-IT', name: '=CMD();"x"\n', scr: '1x1' };
	await access.log(req, 't'.repeat(20), info); await access.log(req, 't'.repeat(20), info);
	const t = fs.readFileSync(f, 'utf8'), row = t.trim().split('\r\n');
	assert.equal(row.length, 3); assert.equal(row[0].replace('\ufeff', ''), '"Data";"Ora";"Nome";"ID browser";"IP";"Fuso orario";"Lingua"');
	assert.match(row[1], /^"[\d-]+";"[\d:]+";"'=CMD\(\);""x""";"[0-9a-f]{8}";"1\.2\.3\.4";"Europe\/Rome";"it-IT"$/); assert.ok(!/tttt|Segreto|1x1/.test(t)); assert.equal(fs.readdirSync(path.dirname(f)).length, 2);
});
test('regole: filtri, preset e campo casuale', async () => {
	const { cleanRules, banned, PRESETS, DEF, presetOf, rulesText } = require('../public/js/rules.js'), n = o => D.list.filter(id => !banned(D.species[id], cleanRules(o)));
	assert.ok(n({ gmode: 'only', gen: 1 }).every(id => D.species[id].d <= 151)); assert.ok(n({ gmode: 'max', gen: 3 }).every(id => D.species[id].d <= 386));
	assert.ok(n({ gmode: 'only', gen: 1 }).includes('charizardmegax')); assert.ok(!n({ items: false }).includes('charizardmegax')); assert.ok(!n({ gmode: 'only', gen: 1 }).includes('raichualola'));
	assert.deepEqual(cleanRules({ gens: [5, 2, 2] }).gens, [2, 5]); assert.ok(n({ gens: [2, 5] }).every(id => [2, 5].includes(D.species[id].G))); assert.deepEqual(rulesText(cleanRules({ gens: [1, 2, 3, 6] })), ['Gen 1-3, 6']);
	for (const p of PRESETS) assert.equal(presetOf({ ...DEF, ...p[2] }), p);
	assert.deepEqual(cleanRules({ gens: ['x', 99], field: 'si' }), { gens: [1, 2, 3, 4, 5, 6, 7, 8, 9], field: false, legends: true, megas: true, tera: true, items: true });
	assert.throws(() => buildTeam([{ id: 'eevee' }], opt({ gens: [2, 5] })), /generazione/); assert.equal(buildTeam([{ id: 'eevee', item: 'leftovers' }], opt({ full: true, items: false }))[0].item, '');
	const err = console.error; let bad = 0; console.error = () => { bad++; };
	for (let g = 0; g < 180; g++) {
		const r = new Room(opt({ double: g % 2 > 0, field: true, tera: false, items: g % 4 > 1, legends: false, gens: g % 3 ? [g % 9 + 1] : [1, g % 9 + 1] })), ws = [fake(), fake()]; r.join('a'.repeat(16), 'Anna', ws[0]); r.join('b'.repeat(16), 'Bob', ws[1]);
		for (const i of [0, 1]) r.ready(i, randomTeam(r.opts, 6, 480)); assert.equal(r.state, 'battle', JSON.stringify(ws[0].got.at(-1)));
		for (let k = 0; r.state === 'battle' && k < 1500; k++) for (const i of [0, 1]) { const q = r.reqs[i]; if (r.state !== 'battle' || !q || q.wait || r.chosen[i]) continue; assert.ok(!JSON.stringify(q).includes('canTerastallize')); r.choose(i, ai.choose(r.battle, r.battle.sides[i]), q.rqid); if (r.state === 'battle' && !r.chosen[i] && r.reqs[i].rqid === q.rqid) r.choose(i, 'default', q.rqid); }
		assert.equal(r.state, 'end'); assert.ok(!r.crashed); const j = r.logs[0].findIndex(l => l.includes('si trasforma')); assert.match(r.logs[0][j + 1], /^\|-(weather|fieldstart)\|/); r.leave(0); r.leave(1);
	}
	console.error = err; assert.equal(bad, 0);
});
test('CPU: non sceglie mosse che falliscono di sicuro', () => {
	const o = opt({ items: false }), poltergeist = D.moves.poltergeist.n;
	for (const id of ['golurk', 'dhelmise', 'persian']) { const m = buildTeam([{ id }], o)[0].moves; assert.equal(m.length, 4); assert.ok(!m.includes(poltergeist) && !m.includes('Switcheroo'), m.join()); }
	assert.ok(buildTeam([{ id: 'golurk' }], opt({}))[0].moves.includes(poltergeist));
	// anche ricevendo la mossa in squadra, senza strumenti in gioco non la usa mai
	let used = 0, turns = 0; const count = {};
	for (let g = 0; g < 60; g++) {
		const r = new Room(opt({ items: g % 2 > 0, double: g % 4 > 1 })), ws = [fake(), fake()]; r.join('a'.repeat(16), 'Anna', ws[0]); r.join('b'.repeat(16), 'Bob', ws[1]);
		const t = g % 2 ? randomTeam(r.opts, 6, 480) : ['golurk', 'dhelmise', 'spiritomb'].map(id => ({ id, moves: ['poltergeist', ...S.presets[id].moves.filter(m => m !== 'poltergeist')].slice(0, 4) }));
		for (const i of [0, 1]) r.ready(i, t); assert.equal(r.state, 'battle', JSON.stringify(ws[0].got.at(-1)));
		for (let k = 0; r.state === 'battle' && k < 1500; k++) for (const i of [0, 1]) { const q = r.reqs[i]; if (r.state !== 'battle' || !q || q.wait || r.chosen[i]) continue; r.choose(i, ai.choose(r.battle, r.battle.sides[i]), q.rqid); if (r.state === 'battle' && !r.chosen[i] && r.reqs[i].rqid === q.rqid) r.choose(i, 'default', q.rqid); }
		assert.equal(r.state, 'end'); assert.ok(!r.crashed); const l = r.logs[0]; turns += r.battle.turn;
		l.forEach((x, j) => { const m = /^\|move\|[^|]*\|([^|]*)/.exec(x); if (!m) return; if (m[1] === poltergeist && !(g % 2)) used++; for (let z = j + 1; z < l.length && !/^\|(move|turn|switch|upkeep)/.test(l[z]); z++) if (/^\|-fail\|/.test(l[z])) { count[m[1]] = (count[m[1]] || 0) + 1; break; } });
		r.leave(0); r.leave(1);
	}
	console.log('mosse fallite in', turns, 'turni:', JSON.stringify(count)); assert.equal(used, 0);
});
