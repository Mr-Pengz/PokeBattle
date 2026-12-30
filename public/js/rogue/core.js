// Rouguemon: regole pure, senza interfaccia. Tutto lo stato è un oggetto salvabile, compreso il generatore casuale.
let D, R;
export const init = (dex, data) => { D = dex; R = data; };
export const TEAM = 6, ROWS = 7;

export function rnd(run) { let t = run.seed = run.seed + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const int = (run, a, b) => a + Math.floor(rnd(run) * (b - a + 1));
const pick = (run, l) => l[Math.floor(rnd(run) * l.length)];
function weighted(run, o) { const e = Object.entries(o); let n = rnd(run) * e.reduce((a, x) => a + x[1], 0); for (const [k, w] of e) if ((n -= w) < 0) return k; return e[0][0]; }
function sample(run, l, n) { l = [...l]; const o = []; while (o.length < n && l.length) o.push(l.splice(Math.floor(rnd(run) * l.length), 1)[0]); return o; }

// ---------- regioni ----------
export const REGIONS = {
	kanto: { name: 'Kanto', starters: ['bulbasaur', 'charmander', 'squirtle'], maps: [{
		name: 'Percorso 1', bg: 0,
		wild: { pidgey: 5, rattata: 5, spearow: 4, caterpie: 3, weedle: 3, nidoranf: 4, nidoranm: 4, sandshrew: 3, ekans: 3, mankey: 4, oddish: 4, bellsprout: 4, poliwag: 4, jigglypuff: 2, zubat: 3, psyduck: 3, paras: 3, pikachu: 2, vulpix: 2, growlithe: 2, meowth: 3, diglett: 2, clefairy: 2, machop: 2, venonat: 2, abra: 1, magikarp: 1, eevee: 1 },
		trainers: [
			['Bullo Gianni', 'youngster', ['rattata', 'spearow', 'ekans', 'nidoranm']], ['Pigliamosche Rino', 'bugcatcher', ['caterpie', 'weedle', 'paras', 'venonat']],
			['Pupa Sara', 'lass', ['pidgey', 'jigglypuff', 'nidoranf', 'clefairy']], ['Montanaro Ivo', 'hiker', ['geodude', 'machop', 'diglett', 'sandshrew']],
			['Campeggiatore Leo', 'camper', ['mankey', 'sandshrew', 'growlithe', 'poliwag']], ['Picnic Girl Gaia', 'picnicker', ['oddish', 'bellsprout', 'meowth', 'pikachu']]],
		boss: { name: 'Brock', role: 'Capopalestra di Plumbeopoli', art: 'brock', badge: 'Medaglia Sasso', team: [['geodude', 10], ['onix', 12]], says: 'La mia forza di volontà è dura come la roccia!' },
	}] },
};
export const map = run => REGIONS[run.region].maps[run.map];

// ---------- strumenti ----------
export const ITEMS = {
	potion: { i: 'Pozione', x: 'Restituisce tutti i PS a un Pokémon non esausto.', use: 1 },
	revive: { i: 'Revitalizzante', x: 'Rianima un Pokémon esausto con metà dei PS.', use: 1 },
	rarecandy: { i: 'Caramella Rara', x: 'Fa salire un Pokémon di 2 livelli.', use: 1 },
	leftovers: { x: 'A ogni turno chi lo tiene recupera 1/16 dei PS.' }, focussash: { x: 'Una volta per lotta resiste con 1 PS a un colpo da KO, se aveva tutti i PS.' }, sitrusberry: { x: 'Una volta per lotta, sotto metà PS, ne recupera un quarto.' },
	shellbell: { x: 'Recupera 1/8 dei danni inflitti.' }, muscleband: { x: 'Mosse fisiche più potenti del 15%.' }, wiseglasses: { x: 'Mosse speciali più potenti del 15%.' }, expertbelt: { x: 'Mosse superefficaci più potenti del 20%.' },
	quickclaw: { x: 'Una volta su quattro agisce per primo.' }, scopelens: { x: 'Brutti colpi tre volte più probabili.' }, eviolite: { x: 'Se può ancora evolversi, subisce un terzo di danni in meno.' },
	charcoal: { x: 'Mosse Fuoco più potenti del 20%.', t: 'Fire' }, mysticwater: { x: 'Mosse Acqua più potenti del 20%.', t: 'Water' }, miracleseed: { x: 'Mosse Erba più potenti del 20%.', t: 'Grass' }, magnet: { x: 'Mosse Elettro più potenti del 20%.', t: 'Electric' }, softsand: { x: 'Mosse Terra più potenti del 20%.', t: 'Ground' }, silkscarf: { x: 'Mosse Normale più potenti del 20%.', t: 'Normal' },
};
export const itemName = id => ITEMS[id].i || D.items[id].i;
const HOLD = Object.keys(ITEMS).filter(i => !ITEMS[i].use), USE = ['potion', 'revive', 'rarecandy'];

// ---------- Pokémon ----------
export const sp = m => D.species[m.id];
export function newMon(run, id, lv, o = {}) { const m = { u: 'm' + ++run.uid, id, lv, item: '', tm: 0, ...o }; m.hp = stats(m)[0]; return m; }
export function stats(m) { return sp(m).b.map((b, i) => { const x = Math.floor((2 * b + 15) * m.lv / 100); return i ? x + 5 : x + m.lv + 10; }); }
export const effect = (t, ts) => ts.reduce((a, x) => a * (D.types[x]?.[t] ?? 1), 1);
// Ogni Pokémon attacca solo con mosse dei propri tipi, fisiche o speciali secondo la sua statistica d'attacco più alta.
// Per ogni tipo ci sono tre gradi (prima riga fisiche, seconda speciali): si sale di grado con il livello o con una MT.
const T = {
	Normal: ['tackle headbutt bodyslam', 'echoedvoice swift hypervoice'], Fire: ['flamecharge firepunch blazekick', 'ember incinerate flamethrower'], Water: ['aquajet razorshell aquatail', 'watergun waterpulse surf'],
	Electric: ['spark thunderpunch wildcharge', 'thundershock shockwave thunderbolt'], Grass: ['vinewhip hornleech leafblade', 'megadrain magicalleaf energyball'], Ice: ['iceshard icefang iciclecrash', 'powdersnow aurorabeam icebeam'],
	Fighting: ['rocksmash brickbreak skyuppercut', 'vacuumwave aurasphere focusblast'], Poison: ['poisonfang crosspoison poisonjab', 'acid sludge sludgebomb'], Ground: ['sandtomb bulldoze earthquake', 'mudshot mudbomb earthpower'],
	Flying: ['peck wingattack drillpeck', 'gust aircutter airslash'], Psychic: ['heartstamp psychocut zenheadbutt', 'confusion psybeam psychic'], Bug: ['furycutter bugbite xscissor', 'strugglebug signalbeam bugbuzz'],
	Rock: ['rockthrow rockslide stoneedge', 'ancientpower powergem meteorbeam'], Ghost: ['astonish shadowpunch shadowbone', 'ominouswind hex shadowball'], Dragon: ['breakingswipe dragonclaw outrage', 'twister dragonbreath dragonpulse'],
	Dark: ['pursuit bite crunch', 'snarl darkpulse nightdaze'], Steel: ['metalclaw smartstrike ironhead', 'mirrorshot flashcannon steelbeam'], Fairy: ['spiritbreak playrough playrough', 'disarmingvoice dazzlinggleam moonblast'],
};
export const GRADES = [18, 36]; // livelli a cui si sale di grado
const grade = m => Math.min(2, GRADES.filter(l => m.lv >= l).length + m.tm);
export function moves(m, plus = 0) { const s = sp(m), g = Math.min(2, grade(m) + plus); return s.t.map(t => T[t][s.b[3] > s.b[1] ? 1 : 0].split(' ')[g]); }
export const canTM = m => grade(m) < 2;
export const alive = run => run.team.filter(m => m.hp > 0);
const avg = run => run.team.reduce((a, m) => a + m.lv, 0) / run.team.length;
function setLevel(m, lv) { const was = stats(m)[0]; m.lv = Math.min(100, lv); if (m.hp > 0) m.hp += stats(m)[0] - was; }
// Sale di livello ed eventualmente si evolve. Restituisce ciò che è cambiato, per mostrarlo.
export function gain(run, list, n) {
	return list.map(m => {
		const from = m.id, lv = m.lv, had = new Set(moves(m)); setLevel(m, m.lv + n);
		for (let e; (e = R.mon[m.id].e?.filter(x => m.lv >= x[1])) && e.length;) { const was = stats(m)[0]; m.id = pick(run, e)[0]; if (m.hp > 0) m.hp += stats(m)[0] - was; }
		return { u: m.u, from, to: m.id, lv, now: m.lv, learned: moves(m).filter(x => !had.has(x)) };
	});
}
export function healAll(run, part = 1) { for (const m of run.team) { const max = stats(m)[0]; if (part === 1) m.hp = max; else if (m.hp > 0) m.hp = Math.min(max, m.hp + Math.ceil(max * part)); } }

// ---------- lotta automatica ----------
export function hit(a, b, id) {
	const v = D.moves[id], A = stats(a), B = stats(b), phys = v.c === 'P', it = ITEMS[a.item], eff = id === 'struggle' ? 1 : effect(v.t, sp(b).t);
	let d = (Math.floor((2 * a.lv / 5 + 2) * v.p * A[phys ? 1 : 3] / B[phys ? 2 : 4] / 50) + 2) * (sp(a).t.includes(v.t) ? 1.5 : 1) * eff;
	if (it?.t === v.t || a.item === 'expertbelt' && eff > 1) d *= 1.2; if (a.item === (phys ? 'muscleband' : 'wiseglasses')) d *= 1.15;
	if (b.item === 'eviolite' && R.mon[b.id].e) d *= .67;
	return { d, eff };
}
export function best(a, b) {
	let r = null; for (const id of moves(a)) { const x = hit(a, b, id), s = Math.min(x.d, b.hp * 1.15) * (D.moves[id].a || 100) / 100 + (D.moves[id].r > 0 ? .5 : 0); if (!r || s > r.s) r = { id, s, ...x }; }
	return r.eff ? r : { id: 'struggle', ...hit(a, b, 'struggle') };
}
// Combatte fino alla fine e racconta la lotta con le stesse righe del motore di PokéArena, così la scena è la stessa.
export function fight(run, foes, name) {
	const S = [run.team, foes], ax = [0, 0], L = [], used = new Set(), max = m => stats(m)[0], hp = m => m.hp ? `${m.hp}/${max(m)}` : '0 fnt', I = [];
	const next = s => { const i = S[s].findIndex(m => m.hp > 0); if (i < 0) return false; ax[s] = i; const m = S[s][i]; I[s] = `p${s + 1}a: ${m.u}`; L.push(`|switch|${I[s]}|${sp(m).n}, L${m.lv}|${hp(m)}`); return true; };
	const heal = (s, n, from) => { const m = S[s][ax[s]]; if (m.hp <= 0 || m.hp >= max(m)) return; m.hp = Math.min(max(m), m.hp + Math.max(1, Math.floor(n))); L.push(`|-heal|${I[s]}|${hp(m)}|[from] item: ${from}`); };
	L.push('|start'); next(1); next(0); let winner = -1;
	for (let t = 1; t <= 150 && winner < 0; t++) {
		L.push('|turn|' + t);
		const act = [0, 1].map(s => { const a = S[s][ax[s]], b = S[1 - s][ax[1 - s]], mv = best(a, b); return { s, a, mv, k: (D.moves[mv.id].r || 0) * 1e5 + (a.item === 'quickclaw' && rnd(run) < .25 ? 5e4 : 0) + stats(a)[5] + rnd(run) }; }).sort((x, y) => y.k - x.k);
		for (const { s, a, mv } of act) {
			const o = 1 - s, b = S[o][ax[o]]; if (a.hp <= 0 || b.hp <= 0) continue;
			const v = D.moves[mv.id], miss = v.a && rnd(run) * 100 >= v.a;
			L.push(`|move|${I[s]}|${v.n}|${I[o]}${miss ? '|[miss]' : ''}`); if (miss) { L.push(`|-miss|${I[s]}|${I[o]}`); continue; }
			const crit = rnd(run) < (a.item === 'scopelens' ? .19 : .0625); let d = Math.max(1, Math.floor(mv.d * (crit ? 1.5 : 1) * (.85 + rnd(run) * .15)));
			if (crit) L.push('|-crit|' + I[o]); if (mv.eff > 1) L.push('|-supereffective|' + I[o]); if (mv.eff < 1) L.push('|-resisted|' + I[o]);
			const sash = b.item === 'focussash' && b.hp === max(b) && d >= b.hp && !used.has(b.u); if (sash) d = b.hp - 1; d = Math.min(d, b.hp); b.hp -= d;
			L.push(`|-damage|${I[o]}|${hp(b)}`); if (sash) { used.add(b.u); L.push(`|-enditem|${I[o]}|Focus Sash`); }
			if (a.item === 'shellbell') heal(s, d / 8, 'Shell Bell');
			if (b.hp > 0 && b.item === 'sitrusberry' && b.hp <= max(b) / 2 && !used.has(b.u)) { used.add(b.u); L.push(`|-enditem|${I[o]}|Sitrus Berry|[eat]`); heal(o, max(b) / 4, 'Sitrus Berry'); }
			if (b.hp <= 0) L.push('|faint|' + I[o]);
		}
		for (const s of [0, 1]) if (S[s][ax[s]].item === 'leftovers') heal(s, max(S[s][ax[s]]) / 16, 'Leftovers');
		for (const s of [1, 0]) if (S[s][ax[s]].hp <= 0 && !next(s)) winner = 1 - s;
	}
	if (winner < 0) winner = 1; // limite di turni: vince chi difende
	L.push('|win|' + (winner ? name : 'Tu'));
	return { win: winner === 0, lines: L };
}

// ---------- mappa ----------
export const NODES = {
	catch: ['Cattura', 'Scegli uno fra tre Pokémon da aggiungere alla squadra.'], wild: ['Erba alta', 'Lotta con un Pokémon selvatico. Tutta la squadra sale di 1 livello.'], trainer: ['Allenatore', 'Lotta più dura. Tutta la squadra sale di 2 livelli.'],
	item: ['Strumento', 'Scegli uno fra tre strumenti.'], tm: ['MT', 'Potenzia le mosse di un tuo Pokémon.'], center: ['Centro Pokémon', 'Cura e rianima tutta la squadra.'], event: ['Imprevisto', 'Può succedere di tutto: decidi tu come reagire.'], boss: ['Palestra', 'La sfida finale di questa zona.'],
};
// Righe da 2 e 3 tappe alternate: i sentieri non si incrociano mai e ogni tappa resta grande da toccare.
function genMap(run) {
	const rows = [];
	for (let r = 0; r < ROWS; r++) {
		const n = r % 2 ? 3 : 2, used = new Set(), row = [];
		for (let c = 0; c < n; c++) {
			let k = r === 0 ? ['catch', 'wild'][c] : r === ROWS - 1 ? ['center', 'item'][c] : r === 3 && c === 1 ? 'center' : '';
			if (!k) do k = weighted(run, { catch: 25, wild: 24, trainer: r > 1 ? 26 : 6, item: 14, tm: r > 1 ? 10 : 0, event: 16 }); while (used.has(k));
			used.add(k); row.push({ k, c, to: r === ROWS - 1 ? [0] : n === 2 ? [c, c + 1] : [c - 1, c].filter(x => x >= 0 && x < 2), ...(k === 'trainer' && { tr: int(run, 0, map(run).trainers.length - 1) }) });
		}
		rows.push(row);
	}
	rows.push([{ k: 'boss', c: 0, to: [] }]); return rows;
}
export function newRun(region, starter, seed) {
	const run = { v: 2, region, map: 0, seed: seed | 0, uid: 0, team: [], bag: { potion: 1 }, at: null, path: [], pending: null, over: '', badges: [], n: { wins: 0, caught: 0 } };
	run.team.push(newMon(run, starter, 5)); run.rows = genMap(run); return run;
}
export const reachable = (run, r, c) => !run.pending && !run.over && (run.at ? r === run.at[0] + 1 && run.rows[run.at[0]][run.at[1]].to.includes(c) : r === 0);
export const addItem = (run, id) => { run.bag[id] = (run.bag[id] || 0) + 1; };
function useUp(run, id) { if (--run.bag[id] <= 0) delete run.bag[id]; }

// ---------- tappe: ognuna lascia una scelta in sospeso (run.pending), salvata con la partita ----------
function wildFoe(run, r, plus = 0) { return newMon(run, weighted(run, map(run).wild), 3 + r + plus); }
const catchOffer = (run, r, plus = 0) => { const w = { ...map(run).wild }, l = []; for (const m of run.team) delete w[m.id]; while (l.length < 3) { const id = weighted(run, w); delete w[id]; l.push(newMon(run, id, Math.max(4 + r, Math.round(avg(run)) - 1) + plus)); } return { k: 'catch', l }; };
function itemOffer(run) { const l = sample(run, HOLD.filter(i => !run.bag[i] && !run.team.some(m => m.item === i) && (!ITEMS[i].t || run.team.some(m => moves(m).some(x => D.moves[x].t === ITEMS[i].t)))), 2); return { k: 'item', l: [...l, pick(run, USE)] }; }
const tmOffer = run => run.team.some(canTM) ? { k: 'tm' } : itemOffer(run);
export const EVENTS = {
	spring: ['Una sorgente limpida', 'L’acqua brilla in modo strano. Che cosa fai?', ['Bevete tutti', 'La squadra recupera metà dei PS.'], ['Alleni il primo nell’acqua', 'Il primo della squadra sale di 2 livelli.']],
	rustle: ['Rumori fra l’erba', 'Qualcosa di grosso si muove poco più avanti.', ['Ti avvicini', 'Lotta difficile, poi puoi catturare un Pokémon più forte del solito.'], ['Fai il giro largo', 'Nessun rischio, nessun premio.']],
	backpack: ['Uno zaino abbandonato', 'Sembra pieno, ma il proprietario potrebbe essere vicino.', ['Lo apri', 'Di solito trovi uno strumento, a volte un allenatore arrabbiato.'], ['Prendi solo la Pozione', 'Era in una tasca esterna.']],
	master: ['Il vecchio maestro', '«Vuoi diventare forte? Allora si suda!»', ['Allenamento duro', 'Tutti salgono di 2 livelli, ma perdono il 40% dei PS.'], ['Qualche consiglio', 'Il primo della squadra sale di 1 livello.']],
	trade: ['Un collezionista', 'Ti propone uno scambio con l’ultimo Pokémon della tua squadra.', ['Accetti', 'Ricevi un Pokémon a sorpresa, più alto di 3 livelli.'], ['Rifiuti', 'Vi salutate senza rancore.']],
};
export function enter(run, r, c) {
	if (!reachable(run, r, c)) return false;
	const n = run.rows[r][c]; run.at = [r, c]; run.path.push(c); const M = map(run);
	if (n.k === 'catch') run.pending = catchOffer(run, r);
	else if (n.k === 'item') run.pending = itemOffer(run);
	else if (n.k === 'tm') run.pending = tmOffer(run);
	else if (n.k === 'center') { healAll(run); run.pending = { k: 'info', title: 'Centro Pokémon', text: 'La squadra è di nuovo in piena forma!' }; }
	else if (n.k === 'event') run.pending = { k: 'event', ev: pick(run, Object.keys(EVENTS).filter(e => e !== 'trade' || run.team.length > 1)) };
	else if (n.k === 'wild') { const f = wildFoe(run, r); run.pending = { k: 'fight', foes: [f], name: 'Selvatico', title: `${sp(f).i} selvatico`, gain: 1 }; }
	else if (n.k === 'trainer') run.pending = trainer(run, r, n.tr);
	else { const b = M.boss; run.pending = { k: 'fight', foes: b.team.map(([id, lv]) => newMon(run, id, lv)), name: b.name, title: b.name, sub: b.role, says: b.says, art: b.art, gain: 3, boss: 1 }; }
	return true;
}
function trainer(run, r, i) { const [name, art, l] = map(run).trainers[i]; return { k: 'fight', foes: sample(run, l, r > 2 ? 2 : 1).map(id => newMon(run, id, 3 + r)), name, title: name, art, gain: 2 }; }
// Risolve la lotta in sospeso e lascia al suo posto il risultato: ricaricare la pagina non cambia l'esito.
export function resolveFight(run) {
	const p = run.pending, before = structuredClone(run.team), r = fight(run, p.foes, p.name);
	if (!r.win) { run.over = 'lose'; run.lostTo = p.title; run.pending = null; return { ...r, before }; }
	run.n.wins++; healAll(run, .12); const up = gain(run, run.team, p.gain);
	if (p.boss) { run.badges.push(map(run).boss.badge); run.over = 'win'; }
	run.pending = p.boss ? null : { k: 'won', up, then: p.then || null };
	return { ...r, before, up };
}
const done = run => { run.pending = null; };
export function closeInfo(run) { run.pending = run.pending.then === 'catch' ? catchOffer(run, run.at[0], 2) : null; }
export function takeMon(run, i, swap = -1) {
	const m = run.pending.l[i]; if (run.team.length >= TEAM && swap < 0) return false;
	if (swap >= 0) { const old = run.team[swap]; if (old.item) addItem(run, old.item); run.team[swap] = m; } else run.team.push(m);
	run.n.caught++; done(run); return true;
}
export function takeItem(run, i) { addItem(run, run.pending.l[i]); done(run); }
export function takeTM(run, u) { const m = run.team.find(x => x.u === u); if (!m || !canTM(m)) return false; m.tm++; done(run); return true; }
export const skip = done;
export function answer(run, yes) {
	const ev = run.pending.ev, r = run.at[0], first = run.team[0], info = (text, up) => { run.pending = { k: up ? 'won' : 'info', title: EVENTS[ev][0], text, up }; };
	if (ev === 'spring') { if (yes) { healAll(run, .5); info('Fresca e rigenerante: la squadra recupera metà dei PS.'); } else info('Un bagno che tempra!', gain(run, [first], 2)); }
	else if (ev === 'rustle') { if (yes) { const f = wildFoe(run, r, 2); run.pending = { k: 'fight', foes: [f], name: 'Selvatico', title: `${sp(f).i} selvatico`, gain: 1, then: 'catch' }; } else done(run); }
	else if (ev === 'backpack') { if (!yes) { addItem(run, 'potion'); info('Hai preso una Pozione.'); } else run.pending = rnd(run) < .7 ? itemOffer(run) : { ...trainer(run, r, int(run, 0, map(run).trainers.length - 1)), says: 'Ehi! Quello è il mio zaino!' }; }
	else if (ev === 'master') { if (yes) { const up = gain(run, run.team, 2); for (const m of run.team) if (m.hp > 0) m.hp = Math.max(1, m.hp - Math.floor(stats(m)[0] * .4)); info('Che fatica, ma ne valeva la pena!', up); } else info('Poche parole, ma giuste.', gain(run, [first], 1)); }
	else if (yes) { const old = run.team.pop(), id = weighted(run, map(run).wild), m = newMon(run, id, old.lv + 3); if (old.item) addItem(run, old.item); run.team.push(m); info(`Hai dato ${sp(old).i} e ricevuto ${sp(m).i} al livello ${m.lv}!`); } else done(run);
}

// ---------- squadra e borsa ----------
export function swap(run, i, j) { const t = run.team; if (t[i] && t[j]) [t[i], t[j]] = [t[j], t[i]]; }
export const canUse = (id, m) => id === 'potion' ? m.hp > 0 && m.hp < stats(m)[0] : id === 'revive' ? m.hp <= 0 : true;
export function useItem(run, id, u) {
	const m = run.team.find(x => x.u === u); if (!m || !run.bag[id] || !canUse(id, m)) return null;
	useUp(run, id);
	if (id === 'potion') m.hp = stats(m)[0]; else if (id === 'revive') m.hp = Math.ceil(stats(m)[0] / 2); else if (id === 'rarecandy') return gain(run, [m], 2);
	else { if (m.item) addItem(run, m.item); m.item = id; }
	return [];
}
export function takeOff(run, m) { if (m.item) { addItem(run, m.item); m.item = ''; } }
