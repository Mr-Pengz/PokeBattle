// Roguemon: schermate. Le regole stanno in core.js; qui si disegna lo stato e si raccolgono le scelte.
import { D, CDN, h, icon, typeChip, sprite, store, settings, modal, toast as say, confirmBox, TYPE_IT, TYPE_COLOR, STAT_IT, press } from '../data.js';
import { BattleView, settingsUI } from '../battle.js';
import { REGIONS as GENS } from '../rules.js';
import { sfx } from '../audio.js';
import * as C from './core.js';
import { art, has, scenery } from './art.js';

const toast = m => say(m, 1700);
let app, run, quit, view, icons, ready, dragged = 0;
const save = () => store.set('rogue', run);
const btn = (t, cls, fn, o = {}) => h('button.btn', { type: 'button', class: cls, onclick: fn, ...o }, t);

// ---------- disegni ----------
const itemIcon = id => has(id) ? art(id) : h('span.iti', { 'aria-hidden': 'true' }, h('i', { style: `background-position:-${icons[id] % 16 * 24}px -${Math.floor(icons[id] / 16) * 24}px` }));
const face = a => h('img.tr', { src: `${CDN}/sprites/trainers/${a}.png`, alt: '' });
const nodeArt = n => n.k === 'trainer' ? face(C.map(run).trainers[n.tr][1]) : n.k === 'boss' ? face(C.map(run).boss.art) : art(n.k);
const pic = (m, cls = '') => { const p = sprite(C.sp(m)); return h('img.pic', { src: p.url, alt: '', class: cls + (p.kind !== '3d' ? ' px' : '') }); };
const bar = m => { const p = m.hp / C.stats(m)[0]; return h('span.bar', null, h('i', { style: `transform:scaleX(${p});background:${p > .5 ? '#35c46a' : p > .2 ? '#f0b429' : '#e5484d'}` })); };
const moveTag = id => { const v = D.moves[id]; return h('span', { style: `--c:${TYPE_COLOR[v.t]}` }, h('b', null, v.i), h('small', null, `${v.c === 'P' ? 'Fis.' : 'Spec.'} ${v.p}`)); };

// ---------- struttura ----------
const top = (title, sub, back) => h('header.rtop', null, back ? h('button.backb', { type: 'button', 'aria-label': 'Indietro', onclick: back }, '‹') : h('span'), h('div', null, h('b', null, title), sub && h('small', null, sub)), run && !run.over && view !== 'pick' ? h('button.backb', { type: 'button', 'aria-label': 'Menu', onclick: menu }, '☰') : h('span'));
// next: se la schermata ha un solo seguito possibile, basta toccare un punto libero qualsiasi.
const page = (head, body, foot, next) => {
	const el = h('main.rg', null, head, h('div.rbody', null, body), foot && h('footer.rfootb', null, foot)), born = Date.now();
	if (next) el.addEventListener('click', e => { if (!e.target.closest('button') && Date.now() - born > 300 && Date.now() - dragged > 300) next(); });
	app.replaceChildren(el);
};
const goOn = fn => h('button.goon', { type: 'button', onclick: fn }, 'Tocca per continuare');
function menu() {
	const close = modal(h('div.insp', null, h('h2', null, 'Menu'), settingsUI(), h('p.hint', null, 'Il viaggio si salva da solo su questo dispositivo.'),
		h('div.col', null, h('button.btn', { onclick: () => { close(); quit(); } }, 'Torna alla scelta della modalità'), h('button.btn.red', { onclick: () => { close(); confirmBox('Vuoi abbandonare questo viaggio? La squadra andrà persa.', 'Abbandona', () => { run = null; store.set('rogue', null); regions(); }); } }, 'Abbandona il viaggio'))));
}
function draw() {
	save(); if (run.over) return ending(); const p = run.pending; if (!p) return mapView();
	({ catch: catchView, item: itemView, tm: tmView, event: eventView, info: infoView, won: infoView, fight: fightView })[p.k](p);
}
const act = fn => { sfx('tap'); fn(); draw(); };

// ---------- inizio ----------
function regions() {
	view = 'pick'; run = null;
	page(top('Roguemon', 'Scegli la regione', quit), h('div.regs', null, GENS.map((g, i) => { const r = Object.keys(C.REGIONS).find(k => C.REGIONS[k].name === g); return h('button.reg', { type: 'button', disabled: !r, onclick: () => starters(r) }, h('small', null, `${i + 1}ª generazione`), h('b', null, g), h('span', null, r ? 'Anteprima: fino alla prima palestra' : 'In arrivo')); })));
}
function starters(region) {
	let cur = null; view = 'pick';
	const start = () => { if (!cur) return; run = C.newRun(region, cur, crypto.getRandomValues(new Int32Array(1))[0]); view = ''; sfx('send'); draw(); };
	const go = btn('Scegli uno starter', 'red wide', start, { disabled: true });
	const cards = C.REGIONS[region].starters.map(id => { const m = { id, lv: 5, tm: 0 }, b = h('button.monc', { type: 'button', 'aria-pressed': 'false', onclick: () => { if (cur === id) return start(); cur = id; sfx('tap'); for (const x of cards) x.setAttribute('aria-pressed', String(x === b)); go.disabled = false; go.textContent = `Parti con ${C.sp(m).i}`; } }, monCard(m)); return b; });
	page(top(C.REGIONS[region].name, 'Chi ti accompagna?', regions), h('div.moncs', null, cards), go, start);
}
const monCard = m => [pic(m), h('span.mct', null, h('b', null, C.sp(m).i, h('small', null, ` Liv. ${m.lv}`)), h('span', null, C.sp(m).t.map(typeChip)), h('span.pmv', null, C.moves(m).slice(0, 2).map(moveTag)))];

// ---------- mappa ----------
const RH = 104, X = { 1: [50], 2: [29, 71], 3: [17, 50, 83] };
function mapView() {
	const M = C.map(run), rows = run.rows, H = rows.length * RH + 84, y = r => r * RH + 118, at = run.at, cur = at ? at[0] : -1, W = Math.min(app.clientWidth || 375, 620);
	const pt = (r, c) => [X[rows[r].length][c], y(r)], roads = [], segs = [], pts = rows.flatMap((row, r) => row.map((n, c) => { const [a, b] = pt(r, c); return [a * W / 100, b]; }));
	rows.forEach((row, r) => row.forEach((n, c) => n.to.forEach(t => { const [a, b] = pt(r, c), [d, e] = pt(r + 1, t); segs.push([a * W / 100, b, d * W / 100, e]); roads.push([`x1="${a}" y1="${b}" x2="${d}" y2="${e}"`, run.path[r] === c && run.path[r + 1] === t ? 'walk' : at && r === cur && c === at[1] ? 'open' : '']); })));
	const svg = h('div.paths'), all = cls => roads.map(([p]) => `<line ${p} class="${cls}"/>`).join('');
	svg.innerHTML = `<svg viewBox="0 0 100 ${H}" preserveAspectRatio="none">${all('edge')}${all('road')}${roads.filter(x => x[1]).map(([p, c]) => `<line ${p} class="${c}"/>`).join('')}</svg>`;
	const what = n => n.k === 'boss' ? `${M.boss.name}, ${M.boss.role}: ${M.boss.team.map(([id, l]) => `${D.species[id].i} liv. ${l}`).join(', ')}` : `${n.k === 'trainer' ? M.trainers[n.tr][0] : C.NODES[n.k][0]}: ${C.NODES[n.k][1]}`;
	const nodes = rows.flatMap((row, r) => row.map((n, c) => {
		const [a, b] = pt(r, c), ok = C.reachable(run, r, c), been = run.path[r] === c;
		return press(h('button.node', { type: 'button', class: `n-${n.k}${ok ? ' ok' : ''}${been ? ' been' : ''}${r === cur && been ? ' here' : ''}${!been && r <= cur ? ' lost' : ''}`, style: `left:${a}%;top:${b}px`, 'aria-label': `${C.NODES[n.k][0]}${ok ? ', raggiungibile' : ''}` }, h('span.nart', null, nodeArt(n))),
			() => ok ? (act(() => C.enter(run, r, c)), n.k === 'center' && healed()) : say(what(n), 2600), () => { say(what(n), 4000); });
	}));
	const seed = [...JSON.stringify(rows)].reduce((a, c) => Math.imul(a, 31) + c.charCodeAt(0) | 0, 7);
	const scroll = h('div.rmap', null, h('div.rfield', { style: `height:${H}px` }, svg, scenery(H, W, pts, segs, seed), nodes));
	app.replaceChildren(h('main.rg.onmap', null, h('div.rwrap', null, scroll, top(`${C.REGIONS[run.region].name} · ${M.name}`, `Tappa ${Math.min(cur + 2, rows.length)} di ${rows.length}`), bagBtn('bagf')), h('footer.dock', null, teamRow())));
	scroll.scrollTop = y(Math.min(cur + 1, rows.length - 1)) - scroll.clientHeight * .48;
}
// Centro Pokémon: avviso sopra la mappa, che sparisce toccando un punto qualsiasi.
function healed() {
	sfx('heal'); const close = modal(h('div.popc', { onclick: () => close() }, art('center'), h('h2', null, 'Centro Pokémon'), h('p', null, 'La squadra è di nuovo in piena forma!'), h('div.popt', null, run.team.map(m => h('span', null, icon(C.sp(m)), bar(m)))), h('small', null, 'Tocca per continuare')));
}
const bagCount = () => Object.values(run.bag).reduce((a, b) => a + b, 0);
const bagBtn = cls => h('button', { type: 'button', class: cls, 'aria-label': `Borsa, ${bagCount()} oggetti`, onclick: bagSheet }, art('bag'), h('b', null, bagCount()));

// Trascina un Pokémon su un altro per scambiarli; il tocco semplice resta libero per l'azione normale.
function slot(el, i) {
	el.dataset.slot = i; el.classList.add('drg');
	el.addEventListener('pointerdown', e => {
		if (e.button || !e.isPrimary) return; const x = e.clientX, y = e.clientY; let ghost = null, over = null;
		const mv = v => {
			if (!ghost) { if (Math.hypot(v.clientX - x, v.clientY - y) < 9) return; const r = el.getBoundingClientRect(); ghost = el.cloneNode(true); ghost.classList.add('dragimg'); ghost.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; document.body.append(ghost); el.classList.add('lift'); }
			ghost.style.transform = `translate(${v.clientX - x}px,${v.clientY - y}px) scale(1.08)`;
			const t = document.elementFromPoint(v.clientX, v.clientY)?.closest('[data-slot]'), n = t && t !== el && app.contains(t) ? t : null; if (n !== over) { over?.classList.remove('drop'); n?.classList.add('drop'); over = n; }
		};
		const end = v => {
			removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); if (!ghost) return;
			ghost.remove(); el.classList.remove('lift'); over?.classList.remove('drop'); dragged = Date.now();
			if (v.type === 'pointerup' && over) { C.swap(run, i, +over.dataset.slot); sfx('tap'); draw(); }
		};
		addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
	});
	el.addEventListener('click', e => { if (Date.now() - dragged < 300) e.stopImmediatePropagation(); }, true);
	el.addEventListener('dragstart', e => e.preventDefault()); el.addEventListener('contextmenu', e => e.preventDefault());
	return el;
}
function teamRow() {
	return h('div.trow6', null, Array.from({ length: C.TEAM }, (_, i) => { const m = run.team[i]; return m ? slot(h('button.tm', { type: 'button', class: m.hp ? '' : 'ko', 'aria-label': `${C.sp(m).i}, livello ${m.lv}`, onclick: () => monSheet(m) }, icon(C.sp(m)), h('small', null, `Liv. ${m.lv}`), bar(m)), i) : h('span.tm.empty'); }));
}

// ---------- schede ----------
function changes(up) {
	return up.map(u => { const m = run.team.find(x => x.u === u.u) || { id: u.to }; return h('div.uprow', { class: u.from !== u.to ? 'evo' : '' }, icon(C.sp(m)), h('span', null, h('b', null, u.from !== u.to ? `${D.species[u.from].i} si evolve in ${D.species[u.to].i}!` : D.species[u.to].i), u.learned.length > 0 && h('small', null, `Ora può usare: ${u.learned.map(x => D.moves[x].i).join(', ')}`)), h('b', null, `Liv. ${u.lv} › ${u.now}`)); });
}
function applyItem(id, u, after) {
	const m = run.team.find(x => x.u === u), up = C.useItem(run, id, u); if (!up) return; save(); sfx('heal');
	toast(up.length ? up[0].from !== up[0].to ? `${D.species[up[0].from].i} si evolve in ${C.sp(m).i}!` : `${C.sp(m).i} sale al livello ${m.lv}!` : C.ITEMS[id].use ? `${C.sp(m).i}: ${m.hp}/${C.stats(m)[0]} PS` : `${C.sp(m).i} ora tiene ${C.itemName(id)}.`); after();
}
function monSheet(m) {
	const box = h('div.insp.monsh'); let changed = false;
	const again = () => { changed = true; body(); };
	const body = () => {
		const s = C.sp(m), st = C.stats(m), i = run.team.indexOf(m), use = Object.keys(run.bag).filter(id => C.canUse(id, m));
		box.replaceChildren(...[h('div.mshd', null, pic(m), h('div', null, h('h2', null, s.i), h('div', null, s.t.map(typeChip)), h('b', null, `Liv. ${m.lv} · ${m.hp}/${st[0]} PS`), bar(m))),
			h('div.pst.five', null, st.slice(1).map((v, k) => h('span', null, h('small', null, STAT_IT[k + 1]), h('b', null, v)))),
			h('div.pmv', null, C.moves(m).map(moveTag)),
			h('div.held', null, m.item ? [itemIcon(m.item), h('span', null, h('b', null, C.itemName(m.item)), h('small', null, C.ITEMS[m.item].x)), btn('Togli', 'sm', () => { C.takeOff(run, m); save(); again(); })] : h('small', null, 'Nessuno strumento assegnato')),
			run.team.length > 1 && h('div.ordr', null, btn('‹ Prima', 'sm', () => { C.swap(run, i, i - 1); save(); again(); }, { disabled: i === 0 }), h('span', null, i ? `${i + 1}° in campo` : 'Inizia la lotta'), btn('Dopo ›', 'sm', () => { C.swap(run, i, i + 1); save(); again(); }, { disabled: i === run.team.length - 1 })),
			use.length > 0 && h('div.uses', null, h('h3', null, 'Usa dalla borsa'), use.map(id => itemRow(id, () => applyItem(id, m.u, again)))),
			btn('Fatto', 'red wide', () => close())].filter(Boolean));
	};
	body(); const close = modal(box, { onclose: () => changed && draw() });
}
const itemRow = (id, fn, n) => h('button.itr', { type: 'button', onclick: fn }, itemIcon(id), h('span', null, h('b', null, C.itemName(id), n > 1 && ` ×${n}`), h('small', null, C.ITEMS[id].x)));
function bagSheet() {
	const box = h('div.insp'); let changed = false;
	const list = () => box.replaceChildren(h('h2', null, 'Borsa'), h('p.hint', null, bagCount() ? 'Tocca un oggetto per scegliere a chi darlo.' : 'Per ora è vuota. Gli strumenti si trovano lungo la strada.'), h('div.uses', null, Object.entries(run.bag).map(([id, n]) => itemRow(id, () => who(id), n))), btn('Chiudi', 'wide', () => close()));
	const who = id => box.replaceChildren(h('h2', null, C.itemName(id)), h('p.hint', null, C.ITEMS[id].x), h('div.uses', null, run.team.map(m => monRow(m, () => applyItem(id, m.u, () => { changed = true; list(); }), C.canUse(id, m), !C.ITEMS[id].use && m.item ? `Tiene ${C.itemName(m.item)}: tornerà nella borsa` : ''))), btn('‹ Indietro', 'wide', list));
	list(); const close = modal(box, { onclose: () => changed && draw() });
}
const monRow = (m, fn, ok = true, note = '', extra) => h('button.itr', { type: 'button', disabled: !ok, onclick: fn }, icon(C.sp(m)), h('span', null, h('b', null, `${C.sp(m).i} `, h('small', null, `Liv. ${m.lv}`)), bar(m), h('small', null, note || (m.hp ? `${m.hp}/${C.stats(m)[0]} PS` : 'Esausto'))), extra);

// ---------- tappe ----------
function catchView(p) {
	const skip = btn('Rinuncia', 'ghost', () => act(() => C.skip(run)));
	const take = i => { if (run.team.length < C.TEAM) { toast(`${C.sp(p.l[i]).i} entra in squadra!`); return act(() => C.takeMon(run, i)); } const close = modal(h('div.insp', null, h('h2', null, 'Squadra al completo'), h('p.hint', null, `Chi lascia il posto a ${C.sp(p.l[i]).i}?`), h('div.uses', null, run.team.map((m, k) => monRow(m, () => { close(); act(() => C.takeMon(run, i, k)); }))), btn('Annulla', 'wide', () => close()))); };
	page(top('Cattura', 'Scegline uno'), [h('div.moncs', null, p.l.map((m, i) => h('button.monc', { type: 'button', onclick: () => take(i) }, monCard(m)))), teamRow()], [bagBtn('btn bagi'), skip]);
}
function itemView(p) { page(top('Strumento', 'Scegline uno'), [h('div.uses.big1', null, p.l.map((id, i) => itemRow(id, () => { toast(`${C.itemName(id)} è nella borsa.`); act(() => C.takeItem(run, i)); }))), teamRow()], [bagBtn('btn bagi'), btn('Rinuncia', 'ghost', () => act(() => C.skip(run)))]); }
function tmView() {
	page(top('MT', 'Chi vuoi potenziare?'), [h('div.uses', null, run.team.map(m => { const ok = C.canTM(m), now = C.moves(m), up = C.moves(m, 1); return monRow(m, () => { toast(`${C.sp(m).i} impara ${up.map(x => D.moves[x].i).join(' e ')}!`); act(() => C.takeTM(run, m.u)); }, ok, ok ? now.map((x, i) => `${D.moves[x].i} ${D.moves[x].p} › ${D.moves[up[i]].i} ${D.moves[up[i]].p}`).join('\n') : 'Ha già le mosse migliori'); })), h('p.hint', null, 'In lotta ogni Pokémon usa da solo la mossa più efficace fra quelle dei suoi tipi.')], btn('Rinuncia', 'ghost', () => act(() => C.skip(run))));
}
function eventView(p) {
	const [t, x, a, b] = C.EVENTS[p.ev], o = ([l, d], yes) => h('button.itr.choice', { type: 'button', onclick: () => act(() => C.answer(run, yes)) }, h('span', null, h('b', null, l), h('small', null, d)));
	page(top('Imprevisto'), [h('div.evt', null, art('event'), h('h2', null, t), h('p', null, x)), h('div.uses.big1', null, o(a, true), o(b, false)), teamRow()], bagBtn('btn bagi'));
}
function infoView(p) { const next = () => act(() => C.closeInfo(run)); page(top(p.title || 'Vittoria!'), [p.text && h('div.evt', null, h('p', null, p.text)), p.up && h('div.ups', null, changes(p.up)), p.then === 'catch' && h('p.hint', null, 'Ora puoi catturare un Pokémon!')], goOn(next), next); }

// ---------- lotta ----------
function fightView(p) {
	const foe = p.foes[0], judge = m => { if (!m.hp) return ['Esausto', '']; const a = C.best(m, foe).d / foe.hp, b = C.best(foe, m).d / m.hp; return a > b * 1.35 ? ['▲ In vantaggio', 'good'] : b > a * 1.35 ? ['▽ In svantaggio', 'bad'] : ['Alla pari', '']; };
	const first = i => { if (!run.team[i].hp) return toast('È esausto: non può iniziare.'); const [m] = run.team.splice(i, 1); run.team.unshift(m); sfx('tap'); draw(); };
	page(top(p.title, p.sub), [
		h('section.foes', null, p.art && face(p.art), h('div', null, p.foes.map(f => h('div.foe1', null, pic(f), h('b', null, C.sp(f).i), h('small', null, `Liv. ${f.lv}`), h('span', null, C.sp(f).t.map(typeChip)))))), p.says && h('p.says', null, `«${p.says.replace(/[«»]/g, '')}»`),
		h('p.hint', null, run.team.length > 1 ? 'Tocca chi mandare per primo o trascina per scambiare.' : 'Tocca un punto libero per iniziare.'),
		h('div.cards', null, run.team.map((m, i) => { const [t, c] = judge(m), lead = m === C.alive(run)[0]; return slot(h('button.pcard', { type: 'button', class: lead ? 'lead' : '', onclick: () => first(i) }, icon(C.sp(m)), h('span', null, h('b', null, C.sp(m).i), h('small', null, `Liv. ${m.lv} · ${m.hp}/${C.stats(m)[0]}`)), bar(m), h('span.jd', { class: c }, h('small', null, t), lead && h('b', null, 'Primo'))), i); }))],
	[bagBtn('btn bagi'), btn('Lotta!', 'red', () => startFight(p))], () => startFight(p));
}
class RogueBattle extends BattleView {
	constructor(root, o) { super(root, o); Object.assign(this, { wild: o.wild, end: o.end }); root.firstChild.classList.add('rb'); this.pace ||= store.get('rspeed', 1); this.bar(); }
	get sp() { return (this.pace ||= store.get('rspeed', 1)) * 1.3 * (this.fast || 1); }
	say(t, n) { return super.say(this.wild && t ? t.replace(/^Selvatico manda in campo (.*)!$/, 'Appare $1 selvatico!') : t, n); }
	idle() { } inspect() { } controls() { } menu() { menu(); }
	bar() {
		this.panel.className = 'panel'; this.fx.speed = this.sp;
		this.panel.replaceChildren(h('div.seg', { role: 'group', 'aria-label': 'Velocità' }, [1, 2, 4].map(v => h('button', { type: 'button', 'aria-pressed': String(this.pace === v), onclick: () => { this.pace = v; store.set('rspeed', v); this.bar(); } }, `×${v}`))), btn('Salta', '', () => { this.destroy(); this.end(); }));
	}
	result() {
		const w = this.ended.win, born = Date.now(), root = this.scene.parentNode, next = () => { if (this.gone || Date.now() - born < 350) return; this.gone = true; this.destroy(); this.end(); };
		sfx(w ? 'win' : 'lose'); this.big.replaceChildren(h('div.res', { class: w ? 'win' : 'lose' }, h('strong', null, w ? 'Vittoria!' : 'Sconfitta…'))); this.say(w ? 'Hai vinto la lotta!' : 'La tua squadra è esausta…', 0);
		this.panel.replaceChildren(goOn(next)); root.addEventListener('click', e => { if (!e.target.closest('button') || e.target.closest('.hud')) next(); }, true);
	}
}
let bv = null;
function startFight(p) {
	if (!C.alive(run).length) return; const r = C.resolveFight(run); save(); document.getElementById('layer').replaceChildren();
	bv = new RogueBattle(app, { me: 0, names: ['Tu', p.name], double: false, cpu: true, seed: p.boss ? 1 : C.map(run).bg, send: () => true, wild: p.name === 'Selvatico', end: () => { bv = null; draw(); } });
	bv.receive({ from: 0, lines: r.lines, req: null });
}
function ending() {
	const w = run.over === 'win', B = C.map(run).boss; view = 'end';
	page(top(w ? 'Palestra superata!' : 'Viaggio finito'), [h('div.evt', null, w ? h('span.badge', { 'aria-hidden': 'true' }) : null, h('h2', null, w ? `Hai ottenuto la ${B.badge}!` : `Sconfitta contro ${run.lostTo}`), h('p', null, w ? 'Per ora il viaggio si ferma qui: le prossime città di Kanto arriveranno più avanti.' : 'Tutta la squadra è esausta. Si ricomincia da un nuovo starter.')),
		h('div.pst', null, [['Tappe', run.path.length], ['Vittorie', run.n.wins], ['Catture', run.n.caught], ['Livello più alto', Math.max(...run.team.map(m => m.lv))]].map(([l, v]) => h('span', null, h('small', null, l), h('b', null, v)))), h('div.endt', null, run.team.map(m => h('span', null, pic(m), h('small', null, `${C.sp(m).i} ${m.lv}`))))],
	[btn('Menu', '', () => quit()), btn('Nuovo viaggio', 'red', () => { const r = run.region; store.set('rogue', null); run = null; starters(r); })]);
}
export async function start(root, back) {
	app = root; quit = back; view = '';
	ready ||= fetch('/data/rogue.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => { icons = j.icons; C.init(D, j); });
	try { await ready; } catch (e) { ready = null; throw e; }
	run = store.get('rogue', null); if (run?.v !== 2 || !C.REGIONS[run.region]) run = null;
	run ? draw() : regions();
	return () => { bv?.destroy(); bv = null; };
}
