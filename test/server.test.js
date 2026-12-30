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
	const access = require('../server/access'), ua = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
	await access.log({ headers: { 'user-agent': ua, 'x-forwarded-for': '9.9.9.9' }, socket: { remoteAddress: '::ffff:1.2.3.4' } }, 't'.repeat(20), { model: 'Pixel 8', osv: '15.0.0', tz: 'Europe/Rome', lang: 'it-IT', scr: '412x915' }, 'Apre il sito', '=CMD();"x"\n', '');
	const t = fs.readFileSync(f, 'utf8'), row = t.trim().split('\r\n');
	assert.equal(row.length, 2); assert.match(row[1], /"'=CMD\(\);""x"""/); assert.match(row[1], /"Pixel 8";"Android 15";"Chrome 140";"412x915";"1\.2\.3\.4"/); assert.ok(!t.includes('tttt'));
	assert.deepEqual(access.device('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1', {}), ['iPhone', 'iOS 18.1', 'Safari 18']);
});
test('regole: filtri, preset e campo casuale', async () => {
	const { cleanRules, banned, PRESETS, DEF, presetOf } = require('../public/js/rules.js'), n = o => D.list.filter(id => !banned(D.species[id], cleanRules(o)));
	assert.ok(n({ gmode: 'only', gen: 1 }).every(id => D.species[id].d <= 151)); assert.ok(n({ gmode: 'max', gen: 3 }).every(id => D.species[id].d <= 386));
	assert.ok(n({ gmode: 'only', gen: 1 }).includes('charizardmegax')); assert.ok(!n({ items: false }).includes('charizardmegax')); assert.ok(!n({ gmode: 'only', gen: 1 }).includes('raichualola'));
	for (const p of PRESETS) assert.equal(presetOf({ ...DEF, ...p[2] }), p);
	assert.deepEqual(cleanRules({ gmode: 'x', gen: 99, field: 'si' }), { gmode: 'all', gen: 9, field: false, legends: true, megas: true, tera: true, items: true });
	assert.throws(() => buildTeam([{ id: 'eevee' }], opt({ gmode: 'only', gen: 2 })), /generazione/); assert.equal(buildTeam([{ id: 'eevee', item: 'leftovers' }], opt({ full: true, items: false }))[0].item, '');
	const err = console.error; let bad = 0; console.error = () => { bad++; };
	for (let g = 0; g < 180; g++) {
		const r = new Room(opt({ double: g % 2 > 0, field: true, tera: false, items: g % 4 > 1, legends: false, gmode: g % 3 ? 'only' : 'max', gen: g % 9 + 1 })), ws = [fake(), fake()]; r.join('a'.repeat(16), 'Anna', ws[0]); r.join('b'.repeat(16), 'Bob', ws[1]);
		for (const i of [0, 1]) r.ready(i, randomTeam(r.opts, 6, 480)); assert.equal(r.state, 'battle', JSON.stringify(ws[0].got.at(-1)));
		for (let k = 0; r.state === 'battle' && k < 1500; k++) for (const i of [0, 1]) { const q = r.reqs[i]; if (r.state !== 'battle' || !q || q.wait || r.chosen[i]) continue; assert.ok(!JSON.stringify(q).includes('canTerastallize')); r.choose(i, ai.choose(r.battle, r.battle.sides[i]), q.rqid); if (r.state === 'battle' && !r.chosen[i] && r.reqs[i].rqid === q.rqid) r.choose(i, 'default', q.rqid); }
		assert.equal(r.state, 'end'); assert.ok(!r.crashed); const j = r.logs[0].findIndex(l => l.includes('si trasforma')); assert.match(r.logs[0][j + 1], /^\|-(weather|fieldstart)\|/); r.leave(0); r.leave(1);
	}
	console.error = err; assert.equal(bad, 0);
});
