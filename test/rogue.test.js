'use strict';
const test = require('node:test'), assert = require('node:assert');
const C = require('../public/js/rogue/core.js'), D = require('../public/data/dex.json'), R = require('../public/data/rogue.json');
C.init(D, R);
// Gioca una partita intera; smart = scelte sensate, altrimenti a caso.
function play(seed, starter, smart) {
	const run = C.newRun('kanto', starter, seed), rand = n => Math.floor(C.rnd(run) * n), boss = [['geodude', 10], ['onix', 12]].map(([id, lv]) => ({ id, lv, item: '', tm: 0, hp: 40, u: 'x' }));
	const val = m => boss.reduce((a, b) => a + C.best(m, b).d, 0) + C.stats(m)[0] / 9;
	let guard = 0;
	while (!run.over && guard++ < 200) {
		JSON.parse(JSON.stringify(run)); const p = run.pending;
		if (!p) {
			if (smart) for (const id of Object.keys(run.bag)) { const t = [...run.team].sort((a, b) => a.hp / C.stats(a)[0] - b.hp / C.stats(b)[0]).find(m => C.canUse(id, m) && (id !== 'potion' || m.hp < C.stats(m)[0] * .5) && (C.ITEMS[id].use || !m.item)); if (t) C.useItem(run, id, t.u); }
			const r = run.at ? run.at[0] + 1 : 0, opts = run.rows[r].map((n, c) => c).filter(c => C.reachable(run, r, c)); assert.ok(opts.length, 'strada chiusa');
			const hurt = run.team.reduce((a, m) => a + m.hp / C.stats(m)[0], 0) / run.team.length, w = k => ({ catch: run.team.length < 4 ? 9 : 2, trainer: hurt > .6 ? 7 : 1, wild: hurt > .4 ? 5 : 2, center: hurt < .7 ? 8 : 3, item: 4, tm: 4, event: 4, boss: 1 })[k];
			C.enter(run, r, smart ? opts.sort((a, b) => w(run.rows[r][b].k) - w(run.rows[r][a].k))[0] : opts[rand(opts.length)]);
		} else if (p.k === 'fight') {
			if (smart) run.team.sort((a, b) => (b.hp > 0) - (a.hp > 0) || p.foes.reduce((s, f) => s + C.best(b, f).d / f.hp - C.best(f, b).d / Math.max(1, b.hp), 0) - p.foes.reduce((s, f) => s + C.best(a, f).d / f.hp - C.best(f, a).d / Math.max(1, a.hp), 0));
			const x = C.resolveFight(run); assert.ok(x.lines.length < 900); assert.ok(!/undefined|NaN/.test(x.lines.join())); assert.match(x.lines.at(-1), /^\|win\|/);
		} else if (p.k === 'catch') C.takeMon(run, smart ? p.l.map((m, i) => [val(m), i]).sort((a, b) => b[0] - a[0])[0][1] : rand(3), run.team.length >= 6 ? 0 : -1);
		else if (p.k === 'item') C.takeItem(run, rand(p.l.length)); else if (p.k === 'tm') { const m = run.team.find(C.canTM); assert.ok(m); assert.ok(C.takeTM(run, m.u)); }
		else if (p.k === 'event') C.answer(run, C.rnd(run) < .5); else C.closeInfo(run);
		for (const m of run.team) assert.ok(m.hp >= 0 && m.hp <= C.stats(m)[0] && Number.isInteger(m.hp), `${m.id} ${m.hp}`);
	}
	assert.ok(run.over); return run;
}
test('Rouguemon: partite complete e difficoltà', () => {
	const out = {};
	for (const st of ['bulbasaur', 'charmander', 'squirtle']) for (const smart of [true, false]) {
		let w = 0, lv = 0, boss = 0; const n = 400; for (let i = 0; i < n; i++) { const r = play(i * 977 + 5, st, smart); if (r.over === 'win') w++; if (r.at[0] === C.ROWS) { boss++; lv += r.team[0].lv; } }
		out[st + (smart ? ' ragionate' : ' a caso')] = `${(w / n * 100).toFixed(0)}% (arrivi da Brock ${(boss / n * 100).toFixed(0)}%, liv. ${(lv / boss).toFixed(1)})`;
		if (smart) assert.ok(w / n > .4 && w / n < .97, st + ' ' + w / n);
	}
	console.log(out);
});
test('Rouguemon: stesso seme, stessa partita', () => { assert.deepEqual(play(42, 'squirtle', true), play(42, 'squirtle', true)); });
test('Rouguemon: solo mosse del proprio tipo e della categoria giusta', () => {
	for (const id in R.mon) for (const lv of [5, 20, 50]) for (const tm of [0, 1]) {
		const s = D.species[id], l = C.moves({ id, lv, tm }); assert.equal(l.length, s.t.length);
		l.forEach((m, i) => { const v = D.moves[m]; assert.equal(v.t, s.t[i]); if (s.b[1] !== s.b[3]) assert.equal(v.c, s.b[1] > s.b[3] ? 'P' : 'S', id + ' ' + m); });
	}
});
