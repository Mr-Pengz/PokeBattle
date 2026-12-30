// Schermata di lotta: interpreta il protocollo del motore, anima la scena e raccoglie le scelte.
import { D, h, icon, typeChip, species, sprite, preload, effect, toID, settings, saveSettings, TYPE_IT, TYPE_COLOR, STAT_IT, STAT_ID, modal, confirmBox, toast, press } from './data.js';
import * as T from './text.js';
import { FX } from './fx.js';
import { cry, sfx } from './audio.js';

const ST = { psn: ['VLN', '#9a4fbd'], tox: ['TOX', '#7a2fa0'], brn: ['SCT', '#e8682a'], par: ['PAR', '#c99700'], slp: ['SON', '#7d8597'], frz: ['GEL', '#3fb0b5'] };
const BST = { atk: 'Att', def: 'Dif', spa: 'AtS', spd: 'DfS', spe: 'Vel', accuracy: 'Prec', evasion: 'Elus' };
const POS = { s: { foe: [[73, 47]], me: [[25, 5]] }, d: { foe: [[85, 49], [60, 43]], me: [[16, 7], [43, 2]] } };
const EMO = ['👍', '😂', '😮', '😭', '😡', '🔥', '👋', 'GG'];
const TARGETED = ['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf'];
const hpColor = p => p > 50 ? '#35c46a' : p > 20 ? '#f0b429' : '#e5484d';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const condKey = e => toID(e).replace(/^move/, '');
const hpBar = m => h('span.bar', null, h('i', { style: `transform:scaleX(${m.pct / 100});background:${hpColor(m.pct)}` }));

export class BattleView {
	constructor(root, { me, names, double, cpu, seed, send, exit, rematch }) {
		Object.assign(this, { root, me, names, double, cpu, send, exit, rematch });
		this.count = 0; this.queue = []; this.busy = false; this.req = null; this.hist = []; this.pend = {}; this.turn = 0; this.weather = ''; this.fields = new Set();
		this.sides = [0, 1].map(() => ({ mons: new Map(), active: [], cond: new Map() }));
		this.dead = false; this.build(seed);
	}
	build(seed) {
		const pos = POS[this.double ? 'd' : 's'];
		this.slots = [0, 1].map(side => pos[side === this.me ? 'me' : 'foe'].map(([x, y], i) => {
			const img = h('img.spr', { alt: '', draggable: false }), anim = h('div.anim', null, img);
			const el = h('div.slot', { style: `left:${x}%;bottom:${y}%` }, h('div.shadow'), anim);
			const hud = h('button.hud', { type: 'button', onclick: e => { e.stopPropagation(); if (!this.goBack()) this.inspect(side, i); } });
			el.hidden = hud.hidden = true;
			return { el, anim, img, hud, side, i, mine: side === this.me, x, y };
		}));
		const mine = this.slots[this.me], foes = this.slots[1 - this.me];
		this.cv = h('canvas.fx'); this.info = h('div.info'); this.big = h('div.over', { 'aria-live': 'polite' }); this.emo = h('div.emo');
		this.cam = h('div.cam', null, h('div.bg'), h('div.plat.foe'), h('div.plat.me'), [...foes].reverse().map(s => s.el), mine.map(s => s.el), this.cv);
		this.scene = h('div.scene', { class: 'bg' + (seed % 5), onclick: () => this.goBack() || this.skip() }, this.cam,
			h('div.huds.foe', null, foes.map(s => s.hud)), h('div.huds.me', null, mine.map(s => s.hud)), this.info, this.emo, this.big,
			h('button.menu', { type: 'button', 'aria-label': 'Menu', onclick: e => { e.stopPropagation(); this.menu(); } }, '☰'));
		this.msg = h('div.msg', { 'aria-live': 'polite', onclick: () => this.goBack() || this.skip() }, h('p')); this.panel = h('div.panel'); this.side = h('ol.live', { 'aria-hidden': 'true' });
		this.root.replaceChildren(h('div.battle', { class: this.double ? 'dbl' : '' }, h('div.top', null, this.scene, this.msg), h('div.low', null, this.panel, this.side)));
		this.fx = new FX(this.cv); this.fx.speed = settings.speed;
		this.ro = new ResizeObserver(() => { for (const s of this.slots.flat()) this.fit(s); }); this.ro.observe(this.scene);
		this.vis = () => { if (document.hidden) this.skip(); else { this.fx.clear(); this.fx.setWeather(this.scene.dataset.w || ''); } };
		document.addEventListener('visibilitychange', this.vis);
		this.idle('Preparazione della lotta…');
	}
	destroy() { this.dead = true; document.removeEventListener('visibilitychange', this.vis); this.ro.disconnect(); this.fx.setWeather(''); this.fx.clear(); }

	// ---------- ricezione e coda ----------
	receive(m) {
		const skip = this.count - m.from;
		if (skip < 0) return this.send({ t: 'join', resync: true });
		const lines = m.lines.slice(skip); this.count += lines.length;
		this.queue.push({ lines, req: m.req, done: m.done, instant: m.catchup && lines.length > 0 });
		if (!this.busy) this.drain();
	}
	async drain() {
		this.busy = true;
		while (this.queue.length && !this.dead) {
			const q = this.queue.shift(); this.instant = q.instant; this.fast = 1; this.fx.speed = settings.speed;
			if (q.req?.side) this.syncTeam(q.req.side);
			if (!q.instant && q.lines.some(l => /^\|(move|switch|drag|cant|-)/.test(l))) this.panel.classList.add('off');
			for (const l of q.lines) { if (this.dead) return; try { await this.line(l); } catch (e) { console.error(l, e); } }
			await this.flush();
			if (q.instant) for (const s of this.slots.flat()) this.hud(s);
			if (q.instant && this.hist.length) { this.msg.firstChild.textContent = this.hist.at(-1); this.msg.firstChild.className = ''; }
			this.instant = false;
			if (q.req !== undefined) { this.req = q.req; this.waiting = !!q.done; }
			if (this.ended) this.result(); else if (!this.queue.length) this.controls();
		}
		this.busy = false;
	}
	get sp() { return settings.speed * (this.fast || 1); }
	wait(ms) {
		if (this.instant || this.dead || document.hidden) return null; // a scheda nascosta non si anima nulla
		const f = this.fast, end = performance.now() + ms / this.sp;
		return new Promise(r => { const t = () => { const left = end - performance.now(); if (left <= 0 || this.fast !== f) r(); else setTimeout(t, Math.min(40, left)); }; t(); });
	}
	skip() { if (this.busy && !this.instant) { this.fast = 5; this.fx.speed = settings.speed * 3; } }
	record(t, cls) { this.hist.push(t); this.side.append(h('li', { class: cls || '' }, t)); while (this.side.childElementCount > 120) this.side.firstChild.remove(); this.side.scrollTop = 1e6; }
	async say(t, hold = 620) {
		if (!t) return;
		t = t[0].toUpperCase() + t.slice(1); this.record(t); if (this.instant) return;
		const p = this.msg.firstChild; p.textContent = t; p.classList.remove('in'); void p.offsetWidth;
		p.style.setProperty('--n', Math.min(420, t.length * 7) / this.sp + 'ms'); p.classList.add('in');
		await this.wait(hold + t.length * 5);
	}

	// ---------- stato ----------
	who(ident) {
		const m = /^p([12])([a-c])?: (.*)$/.exec(ident || ''); if (!m) return null;
		const side = m[1] - 1, i = m[2] ? m[2].charCodeAt(0) - 97 : -1, S = this.sides[side], mon = (i >= 0 && S.active[i]) || S.mons.get(m[3]);
		return { side, i, mon, slot: i >= 0 ? this.slots[side][i] : null, mine: side === this.me };
	}
	nm(w) { return w?.mon ? w.mon.sp.i.replace(/ \(.*\)$/, '') + (w.side === this.me ? '' : ' avversario') : '???'; }
	n(ident) { return this.nm(this.who(ident)); }
	mon(side, ident, details) {
		const S = this.sides[side], key = ident.replace(/^p[12][a-c]?: /, ''); let m = S.mons.get(key);
		if (!m) S.mons.set(key, m = { key, hp: 100, max: 100, pct: 100, status: '', boosts: {}, moves: new Set(), vol: new Set() });
		if (details) {
			const [n, ...r] = details.split(', '); m.sp = species(n.replace('-*', ''));
			m.g = r.includes('M') ? '♂' : r.includes('F') ? '♀' : ''; m.lv = +(r.find(x => /^L\d/.test(x)) || 'L100').slice(1);
			const t = r.find(x => x.startsWith('tera:')); if (t) m.tera = t.slice(5);
		}
		return m;
	}
	cond(m, c) {
		if (!c) return; const [hp, st] = c.split(' ');
		if (hp === '0') { m.hp = m.pct = 0; m.status = 'fnt'; return; }
		const [a, b] = hp.split('/'); m.hp = +a; m.max = +b; m.pct = a / b * 100; m.status = st || '';
	}
	syncTeam(side) {
		this.team = side.pokemon.map(p => { const m = this.mon(this.me, p.ident); if (!m.sp) this.mon(this.me, p.ident, p.details); m.req = p; if (!p.active) this.cond(m, p.condition); return m; });
	}
	types(m) { return m.tera && m.tera !== 'Stellar' ? [m.tera] : m.types || m.sp.t; }

	// ---------- sprite ----------
	async load(s, sp) {
		const pick = sprite(sp, s.mine); s.kind = pick.kind; s.pad = pick.pad; s.sp = sp;
		s.img.classList.toggle('px', pick.kind !== '3d'); s.img.classList.toggle('idle', pick.kind === 'png');
		if (s.img.src !== pick.url) {
			const ok = new Promise(r => {
				s.img.onload = r;
				s.img.onerror = () => { const f = sprite({ ...sp, f: 3 }, s.mine); if (s.img.src === f.url) return r(); s.kind = 'png'; s.pad = f.pad; s.img.src = f.url; };
			});
			s.img.src = pick.url;
			ok.then(() => this.fit(s));
			if (!this.instant && !s.img.complete) await Promise.race([ok, new Promise(r => setTimeout(r, 900))]);
		}
		this.fit(s);
	}
	fit(s) {
		const W = this.scene.clientWidth, H = this.scene.clientHeight, nw = s.img.naturalWidth, nh = s.img.naturalHeight; if (!nw || !W) return;
		const dpr = devicePixelRatio || 1;
		let k = Math.min(W / 256, H / 172) * (s.mine ? 1.28 : 1) * (this.double ? .84 : 1) * (s.kind === '3d' ? .92 : 1);
		k = Math.min(k, H * (s.mine ? .56 : .47) / (nh - s.pad), W * (this.double ? .3 : .44) / nw);
		if (s.kind !== '3d') k = Math.max(1, Math.round(k * dpr * 2) / 2) / dpr;
		s.img.style.width = nw * k + 'px'; s.img.style.marginBottom = -s.pad * k + 'px'; s.el.style.setProperty('--w', Math.min(nw, 80) * k + 'px'); s.hh = (nh - s.pad) * k;
	}
	at(s) { const W = this.scene.clientWidth, H = this.scene.clientHeight; return { x: s.x / 100 * W, y: H - s.y / 100 * H - Math.min(s.hh || 60, H * .5) * .48 }; }
	anim(el, frames, ms, o = {}) { if (this.instant || document.hidden) return null; const d = ms / this.sp; el.animate(frames, { duration: d, easing: 'ease-out', ...o }); return new Promise(r => setTimeout(r, d)); } // a tempo, non su .finished: in finestre coperte non si risolve mai
	still(s) { s.anim.getAnimations().forEach(a => a.cancel()); }
	shake(p = 1) { if (!calm.matches) this.anim(this.cam, [0, -5, 5, -4, 3, -1, 0].map((x, i) => ({ transform: `translate(${x * p}px,${(i % 2 ? 2 : -1) * p}px)` })), 300); }
	hud(s) {
		const m = this.sides[s.side].active[s.i]; if (!m || m.gone) { s.hud.hidden = true; return; }
		s.hud.hidden = false;
		if (s.hudFor !== m) {
			s.hudFor = m; const fill = h('i'); fill.style.transition = 'none';
			s.hud.replaceChildren(s.hN = h('span.nm'), s.hL = h('span.lv'), h('span.bar', null, fill), s.hF = h('span.ft')); s.hB = fill;
			s.hud.setAttribute('aria-label', `Dettagli di ${m.sp.i}`); requestAnimationFrame(() => requestAnimationFrame(() => { fill.style.transition = ''; }));
		}
		s.hN.textContent = m.sp.i.replace(/ \((?!Mega|Archeo).*\)$/, ''); s.hL.textContent = `${m.g || ''} L${m.lv}`;
		s.hB.style.transform = `scaleX(${m.pct / 100})`; s.hB.style.background = hpColor(m.pct);
		s.hF.replaceChildren(...[
			ST[m.status] && h('b.st', { style: `--c:${ST[m.status][1]}` }, ST[m.status][0]),
			m.tera && h('b.st', { style: `--c:${TYPE_COLOR[m.tera]}` }, '◆ ' + TYPE_IT[m.tera]),
			m.vol.has('confusion') && h('b.st', { style: '--c:#c25a9b' }, 'CONF'),
			...Object.entries(m.boosts).filter(x => x[1]).map(([k, v]) => h('b.bo', { class: v > 0 ? 'up' : 'dn' }, `${BST[k]}${v > 0 ? '+' : '−'}${Math.abs(v)}`)),
			h('span.num', null, s.mine ? `${m.hp}/${m.max}` : `${Math.ceil(m.pct)}%`)].filter(Boolean));
	}
	async setHP(w, c) { const m = w.mon, was = m.pct; this.cond(m, c); if (w.slot) { this.hud(w.slot); if (Math.abs(was - m.pct) > .5) await this.wait(380); } }
	infoBar() {
		const c = this.turn ? [`Turno ${this.turn}`] : []; if (this.weather) c.push(T.WEATHER_IT[this.weather] || T.name(this.weather)); for (const f of this.fields) c.push(T.name(f));
		this.info.replaceChildren(...c.map(x => h('span', null, x)));
	}
	async flush(id) { for (const k of id ? [id] : Object.keys(this.pend)) { const p = this.pend[k]; delete this.pend[k]; if (p) for (const t of p.msgs) await this.say(t, 430); } }
	note(id, msg, power) { const p = this.pend[id] ||= { msgs: [], power: 1 }; p.msgs.push(msg); p.power *= power; }

	async switchIn(ident, details, cond, drag) {
		const w = this.who(ident), s = w.slot, S = this.sides[w.side], old = S.active[w.i], mine = w.mine;
		if (old) { old.boosts = {}; old.vol.clear(); old.types = null; if (old.base) { old.sp = old.base; old.base = null; } }
		if (old && !old.gone && old.pct > 0 && !this.instant) {
			if (!drag) await this.say(mine ? `${old.sp.i}, rientra!` : `${this.names[w.side]} ritira ${old.sp.i}!`, 260);
			await this.anim(s.anim, [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(.05)', filter: 'brightness(3) saturate(0)' }], 240, { fill: 'forwards', easing: 'ease-in' });
		}
		const m = this.mon(w.side, ident, details); m.before = { pct: m.pct, hp: m.hp, max: m.max, status: m.status };
		m.boosts = {}; m.vol.clear(); m.gone = false; m.base = null; S.active[w.i] = m; this.cond(m, cond);
		s.el.hidden = s.hud.hidden = true; s.anim.classList.remove('sub'); this.still(s); this.tera(s, m);
		const ld = this.load(s, m.sp);
		if (this.instant) { s.el.hidden = false; return; }
		const talk = this.say(drag ? `${m.sp.i} viene trascinato in campo!` : mine ? `Vai, ${m.sp.i}!` : `${this.names[w.side]} manda in campo ${m.sp.i}!`, 380);
		await ld; s.el.hidden = false; this.fit(s); sfx('send'); this.fx.ball(this.at(s), mine ? '#4aa3ff' : '#ff5a4f'); cry(m.sp);
		this.anim(s.anim, [{ transform: 'scale(.1)', filter: 'brightness(4)' }, { transform: 'scale(1.08)', filter: 'brightness(1.6)', offset: .7 }, { transform: 'scale(1)', filter: 'brightness(1)' }], 380);
		this.hud(s); this.anim(s.hud, [{ transform: `translateX(${mine ? 40 : -40}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
		await talk;
	}
	tera(s, m) { s.anim.classList.toggle('tera', !!m.tera); s.anim.style.setProperty('--tc', TYPE_COLOR[m.tera] || '#fff'); }
	// Cambio d'aspetto. color: colore del bagliore, undefined = arcobaleno, null = nessun effetto.
	async morph(w, color, sp) {
		const s = w.slot; if (sp) w.mon.sp = sp; if (!s) return;
		if (this.instant) { this.tera(s, w.mon); this.load(s, w.mon.sp); return; }
		if (sp) preload(sp, s.mine);
		if (color !== null) { sfx('mega'); this.fx.charge(this.at(s), color); await this.anim(s.anim, [{ filter: 'brightness(1)' }, { filter: 'brightness(6) saturate(0)' }], 620, { fill: 'forwards' }); }
		this.tera(s, w.mon); await this.load(s, w.mon.sp); this.still(s);
		if (color !== null) { this.shake(1.2); cry(w.mon.sp); this.anim(s.anim, [{ filter: 'brightness(6) saturate(0)', transform: 'scale(1.15)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], 380); }
		this.hud(s); await this.wait(200);
	}
	async playMove(a, id, targets, miss) {
		const m = D.moves[id], s = a.slot; if (!m || !s || this.instant) return;
		const from = this.at(s), tos = targets.map(t => t === s ? from : this.at(t)), dir = s.mine ? 1 : -1;
		if (m.c === 'P' && m.k && tos[0] !== from) {
			const d = tos[0];
			this.anim(s.anim, [{ transform: 'none' }, { transform: `translate(${-10 * dir}px,4px)`, offset: .25 }, { transform: `translate(${(d.x - from.x) * .32}px,${(d.y - from.y) * .32}px)`, offset: .55, easing: 'ease-out' }, { transform: 'none' }], 420, { easing: 'ease-in' });
			await this.wait(110);
		} else this.anim(s.anim, [{ transform: 'none' }, { transform: m.c === 'T' ? 'translateY(-7px)' : `translate(${7 * dir}px,-3px)` }, { transform: 'none' }], 300);
		const t = this.fx.move({ ...m, id }, from, tos);
		if (/earthquake|bulldoze|magnitude|explosion|selfdestruct|earthpower/.test(id)) this.shake(1.8);
		await this.wait(t * 1000);
		targets.forEach((x, i) => {
			if (x === s) return;
			if (miss) this.anim(x.anim, [{ transform: 'none' }, { transform: `translateX(${22 * dir}px)` }, { transform: 'none' }], 320);
			else if (m.c !== 'T') this.fx.burst(tos[i], m.t, 14, Math.min(1.3, .75 + m.p / 250));
		});
	}

	// ---------- protocollo ----------
	async line(l) {
		const [, c, ...r] = l.split('|'), kw = {}, a = [];
		for (const x of r) { const m = /^\[(\w+)\] ?(.*)$/.exec(x); if (m) kw[m[1]] = m[2] || true; else a.push(x); }
		if (Object.keys(this.pend).length && !['-damage', '-crit', '-supereffective', '-resisted', '-hitcount', '-anim', '-enditem', '-heal'].includes(c)) await this.flush();
		return this['$' + c.replace('-', '_')]?.(a, kw);
	}
	$player([p, n]) { if (n) this.names[p[1] - 1] = n; }
	$poke([p, det]) {
		const side = p[1] - 1, sp = species(det.split(',')[0].replace('-*', '')), S = this.sides[side].mons;
		// la chiave è il nome della specie base, come negli identificatori del motore
		const key = [...S.keys()].find(k => species(k).d === sp.d) || Object.values(D.species).find(x => x.d === sp.d)?.n || sp.n;
		this.mon(side, key, det); preload(sp, side === this.me);
	}
	$start() { this.scene.classList.remove('pre'); this.big.replaceChildren(); this.infoBar(); }
	$turn([n]) { this.turn = +n; this.record(`Turno ${n}`, 'tn'); this.infoBar(); }
	$switch([id, det, c]) { return this.switchIn(id, det, c); }
	$drag([id, det, c]) { return this.switchIn(id, det, c, true); }
	async $replace([id, det]) {
		const w = this.who(id), fake = w.mon, S = this.sides[w.side], m = this.mon(w.side, id, det);
		if (m !== fake) { Object.assign(m, { hp: fake.hp, max: fake.max, pct: fake.pct, status: fake.status, boosts: fake.boosts, vol: new Set(fake.vol), base: null, gone: false }); Object.assign(fake, fake.before, { boosts: {} }); }
		S.active[w.i] = m; await this.morph({ ...w, mon: m }, '#5a65b0'); await this.say(`L’illusione di ${this.n(id)} svanisce!`);
	}
	async $detailschange([id, det]) {
		const w = this.who(id), sp = species(det.split(',')[0]); w.mon.base = null; if (sp === w.mon.sp) return;
		await this.morph(w, /-(mega|megax|megay|megaz|primal|ultra)$/.test(sp.s) ? undefined : '#ffffff', sp);
	}
	async $_formechange([id, n]) { const w = this.who(id); w.mon.base ||= w.mon.sp; await this.morph(w, null, species(n)); }
	async $_transform([id, t]) { const w = this.who(id), o = this.who(t); w.mon.base ||= w.mon.sp; const was = this.nm(w); w.mon.boosts = { ...o.mon.boosts }; await this.morph(w, null, o.mon.sp); await this.say(`${was} si trasforma in ${o.mon.sp.i}!`); }
	async $_mega([id]) { await this.say(`${this.n(id)} si è megaevoluto!`, 700); }
	async $_primal([id]) { await this.say(`Archeorisveglio! ${this.n(id)} ritrova il suo antico potere!`, 700); }
	async $_burst([id]) { await this.say(`${this.n(id)} sprigiona una luce accecante: Ultraesplosione!`, 600); }
	async $_zpower([id]) { const w = this.who(id); if (w.slot && !this.instant) { sfx('mega'); this.fx.charge(this.at(w.slot), '#ffe23d'); } await this.say(`${this.nm(w)} si avvolge nel Potere Z!`, 750); }
	async $_terastallize([id, t]) { const w = this.who(id); w.mon.tera = t; await this.say(`${this.nm(w)} si teracristallizza!`, 200); await this.morph(w, TYPE_COLOR[t]); await this.say(`Ora è di tipo ${TYPE_IT[t]}!`, 450); }
	$swap([id, p]) {
		const w = this.who(id), A = this.sides[w.side].active, j = +p; if (isNaN(j)) return;
		[A[w.i], A[j]] = [A[j], A[w.i]];
		for (const s of this.slots[w.side]) { const m = A[s.i]; s.hudFor = null; this.still(s); s.el.hidden = !m || m.gone; if (!s.el.hidden) { this.tera(s, m); this.load(s, m.sp); } this.hud(s); }
	}
	async $move([id, mv, tg], k) {
		const w = this.who(id), mid = toID(mv); if (!w?.mon) return; if (!k.from) w.mon.moves.add(mid);
		await this.say(`${this.nm(w)} usa ${T.moveName(mv)}!`, 210); if (k.still) return;
		let ts = [];
		if (typeof k.spread === 'string') ts = k.spread.split(',').filter(Boolean).map(x => this.slots[x[1] - 1][x.charCodeAt(2) - 97]);
		else if (tg) ts = [this.who(tg)?.slot];
		ts = ts.filter(Boolean);
		if (!ts.length) ts = /self|ally|allies/i.test(D.moves[mid]?.g) ? [w.slot] : this.slots[1 - w.side].filter(s => !s.el.hidden).slice(0, 1);
		if (ts.length) await this.playMove(w, typeof k.anim === 'string' ? toID(k.anim) : mid, ts, k.miss);
	}
	async $_anim([id, mv, tg]) { const w = this.who(id), t = this.who(tg); if (w?.slot && t?.slot) await this.playMove(w, toID(mv), [t.slot]); }
	async $_prepare([id, mv]) { await this.say(`${this.n(id)} ${T.PREP[toID(mv)] || 'si prepara!'}`); }
	async $cant([id, why, mv]) { const w = this.who(id); if (w.slot && ['par', 'slp', 'frz'].includes(why) && !this.instant) this.fx.status(this.at(w.slot), why); await this.say(T.cant(this.nm(w), why, mv)); }
	async $_damage([id, c], k) {
		const w = this.who(id), pow = this.pend[id]?.power || 1, before = w.mon.pct, s = w.slot, show = s && !this.instant && !s.el.hidden;
		if (show) {
			if (!k.from) { sfx(pow > 1 ? 'super' : pow < 1 ? 'weak' : 'hit'); if (pow > 1) this.shake(1.3); }
			else { const st = { brn: 'brn', psn: 'psn', tox: 'psn' }[toID(k.from)]; if (st) this.fx.status(this.at(s), st); else this.fx.burst(this.at(s), /rock/i.test(k.from) ? 'Rock' : /sand|spikes/i.test(k.from) ? 'Ground' : 'Normal', 7, .6); sfx('weak'); }
			this.anim(s.anim, [0, 6, -5, 3, 0].map((x, i) => ({ opacity: i % 2 ? .25 : 1, transform: `translateX(${x * (s.mine ? -1 : 1) * Math.min(1.5, pow)}px)` })), 300);
		}
		const hp = this.setHP(w, c), lost = before - w.mon.pct;
		if (show && !k.from && lost > 0) { const d = h('span.dmg', { class: pow > 1 ? 'hot' : '' }, `−${Math.max(1, Math.round(lost))}%`); s.el.append(d); setTimeout(() => d.remove(), 900 / this.sp); }
		await hp;
		if (k.from) await this.say(T.damage(this.nm(w), k.from), 380); await this.flush(id);
	}
	async $_heal([id, c], k) {
		const w = this.who(id); if (/Revival/.test(k.from)) w.mon.gone = !w.slot ? false : w.mon.gone;
		if (k.silent) { this.cond(w.mon, c); if (w.slot) this.hud(w.slot); return; }
		if (w.slot && !this.instant) { sfx('heal'); this.fx.heal(this.at(w.slot)); }
		await this.setHP(w, c); await this.say(T.heal(this.nm(w), k.from), 380);
	}
	async $_sethp([id, c]) { await this.setHP(this.who(id), c); }
	async $faint([id]) {
		const w = this.who(id), s = w.slot, m = w.mon, t = `${this.nm(w)} è esausto!`; Object.assign(m, { pct: 0, hp: 0, status: 'fnt', gone: true, boosts: {} }); m.vol.clear();
		if (!s) return this.say(t);
		this.hud(s);
		if (this.instant) this.record(t);
		else {
			cry(m.sp, true); sfx('faint'); this.say(t, 0);
			await this.anim(s.anim, [{ transform: 'none', opacity: 1, clipPath: 'inset(-20% -20% 0 -20%)' }, { transform: 'translateY(100%)', opacity: .6, clipPath: 'inset(-20% -20% 100% -20%)' }], 480, { easing: 'ease-in', fill: 'forwards' });
			await this.wait(260);
		}
		s.el.hidden = true;
	}
	async $_status([id, st]) { const w = this.who(id); w.mon.status = st; if (w.slot) { this.hud(w.slot); if (!this.instant) { this.fx.status(this.at(w.slot), st); sfx('status'); } } await this.say(T.status(this.nm(w), st)); }
	async $_curestatus([id, st], k) { const w = this.who(id); if (st === 'confusion') w.mon.vol.delete(st); else if (w.mon.status !== 'fnt') w.mon.status = ''; if (w.slot) this.hud(w.slot); if (!k.silent) await this.say(T.cure(this.nm(w), st), 450); }
	async $_cureteam([id]) { const w = this.who(id); for (const m of this.sides[w.side].mons.values()) if (m.status !== 'fnt') m.status = ''; this.slots[w.side].forEach(s => this.hud(s)); await this.say('Tutta la squadra è guarita!'); }
	async bst(id, st, n) {
		const w = this.who(id), m = w.mon; m.boosts[st] = Math.max(-6, Math.min(6, (m.boosts[st] || 0) + n));
		if (w.slot) { this.hud(w.slot); if (n && !this.instant) { this.fx.stat(this.at(w.slot), n > 0); sfx(n > 0 ? 'up' : 'down'); } }
		await this.say(T.boost(this.nm(w), st, n), 330);
	}
	$_boost([id, s, n]) { return this.bst(id, s, +n); }
	$_unboost([id, s, n]) { return this.bst(id, s, -n); }
	// Applica fn alle modifiche dei Pokémon indicati, aggiorna i riquadri e mostra il testo.
	reb(ids, fn, t) { for (const id of ids) { const w = this.who(id); if (!w?.mon) continue; fn(w.mon); if (w.slot) this.hud(w.slot); } return this.say(t); }
	$_setboost([id, s, n]) { return this.reb([id], m => { m.boosts[s] = +n; }, `${this.n(id)}: ${BST[s]} al livello ${n}!`); }
	$_clearboost([id], k) { return this.reb([id], m => { m.boosts = {}; }, k.silent ? '' : `Le modifiche alle statistiche di ${this.n(id)} sono annullate!`); }
	$_clearallboost() { for (const S of this.sides) for (const m of S.active) if (m) m.boosts = {}; this.slots.flat().forEach(s => this.hud(s)); return this.say('Tutte le modifiche alle statistiche sono annullate!'); }
	$_clearpositiveboost([id]) { return this.reb([id], m => { for (const k in m.boosts) if (m.boosts[k] > 0) m.boosts[k] = 0; }, `${this.n(id)} perde i suoi potenziamenti!`); }
	$_clearnegativeboost([id], k) { return this.reb([id], m => { for (const x in m.boosts) if (m.boosts[x] < 0) m.boosts[x] = 0; }, k.silent ? '' : `Le statistiche ridotte di ${this.n(id)} tornano normali!`); }
	$_invertboost([id]) { return this.reb([id], m => { for (const k in m.boosts) m.boosts[k] *= -1; }, `Le modifiche alle statistiche di ${this.n(id)} si invertono!`); }
	$_copyboost([a, b]) { const o = { ...this.who(b).mon.boosts }; return this.reb([a], m => { m.boosts = o; }, `${this.n(a)} copia le modifiche di ${this.n(b)}!`); }
	$_swapboost([a, b, st]) {
		const x = this.who(a).mon, y = this.who(b).mon;
		for (const k of st ? st.split(',').map(s => s.trim()) : Object.keys(BST)) [x.boosts[k], y.boosts[k]] = [y.boosts[k] || 0, x.boosts[k] || 0];
		return this.reb([a, b], () => {}, `${this.n(a)} scambia le modifiche alle statistiche!`);
	}
	async $_weather([n], k) {
		const id = toID(n), old = this.weather; if (k.upkeep) return;
		if (id === 'none') { this.weather = ''; this.sky(); return this.say(T.weather[old]?.[1]); }
		if (k.of) await this.abil(k.of, k.from);
		this.weather = id; this.sky(); await this.say(T.weather[id]?.[0] || T.name(n));
	}
	sky() { const w = this.weather, k = /rain|primordial/.test(w) ? 'rain' : /sun|desolate/.test(w) ? 'sun' : /sand/.test(w) ? 'sand' : /snow|hail/.test(w) ? 'snow' : ''; this.scene.dataset.w = k; this.fx.setWeather(k); this.infoBar(); }
	async $_fieldstart([e], k) { if (k.of) await this.abil(k.of, k.from); this.fields.add(e); this.terrain(); await this.say(T.field(e, 1)); }
	async $_fieldend([e]) { for (const f of this.fields) if (condKey(f) === condKey(e)) this.fields.delete(f); this.terrain(); await this.say(T.field(e, 0)); }
	terrain() { const f = [...this.fields].map(condKey), t = f.find(x => x.endsWith('terrain')); this.scene.dataset.t = t ? t.replace('terrain', '') : ''; this.scene.classList.toggle('trick', f.includes('trickroom')); this.infoBar(); }
	async $_sidestart([s, e]) { const i = s[1] - 1, c = this.sides[i].cond, k = condKey(e); c.set(k, (c.get(k) || 0) + 1); await this.say(T.side(e, 1, i === this.me)); }
	async $_sideend([s, e]) { const i = s[1] - 1; this.sides[i].cond.delete(condKey(e)); await this.say(T.side(e, 0, i === this.me), 420); }
	async $_swapsideconditions() { const [a, b] = this.sides;[a.cond, b.cond] = [b.cond, a.cond]; await this.say('Gli effetti sulle due squadre si scambiano!'); }
	async $_start([id, e, x], k) {
		const w = this.who(id), n = condKey(e), m = w.mon; m.vol.add(n);
		if (n === 'typechange' && x) m.types = x.split('/').filter(t => TYPE_IT[t]); if (n === 'typeadd') m.types = [...this.types(m), x];
		if (w.slot) { if (n === 'substitute') w.slot.anim.classList.add('sub'); this.hud(w.slot); if (n === 'confusion' && !this.instant) this.fx.status(this.at(w.slot), 'confusion'); }
		if (!k.silent) await this.say(T.start(this.nm(w), e, x), 480);
	}
	async $_end([id, e], k) { const w = this.who(id), n = condKey(e); w.mon.vol.delete(n); if (/^type/.test(n)) w.mon.types = null; if (w.slot) { if (n === 'substitute') w.slot.anim.classList.remove('sub'); this.hud(w.slot); } if (!k.silent) await this.say(T.end(this.nm(w), e), 420); }
	$_crit([id]) { this.note(id, 'Brutto colpo!', 1.2); }
	$_supereffective([id]) { this.note(id, this.double ? `È superefficace su ${this.n(id)}!` : 'È superefficace!', 1.6); }
	$_resisted([id]) { this.note(id, this.double ? `Non è molto efficace su ${this.n(id)}…` : 'Non è molto efficace…', .6); }
	async $_immune([id]) { await this.say(`Non ha effetto su ${this.n(id)}!`); }
	async $_miss([a, b]) { await this.say(b ? `${this.n(b)} evita l’attacco!` : `${this.n(a)} manca il bersaglio!`); }
	async $_fail([id, e]) { await this.say(e === 'move: Substitute' ? `${this.n(id)} ha già un sostituto!` : 'Ma la mossa fallisce!'); }
	async $_block([id, e]) { await this.say(e ? `${this.n(id)} è protetto: ${T.name(e)}!` : 'La mossa è stata bloccata!'); }
	async $_notarget() { await this.say('Ma non c’è alcun bersaglio…'); }
	async $_nothing() { await this.say('Ma non succede nulla!'); }
	async $_ohko() { await this.say('KO in un colpo solo!'); }
	async $_hitcount([, n]) { await this.flush(); await this.say(+n === 1 ? 'Colpito 1 volta!' : `Colpito ${n} volte!`, 420); }
	async $_singleturn([id, e]) { await this.say(T.single(this.n(id), e), 480); }
	async $_singlemove([id, e]) { await this.say(T.single(this.n(id), e), 480); }
	async abil(id, name) {
		const w = this.who(id), a = toID(String(name).replace(/^ability: ?/, '')); if (!w?.mon || !D.abilities[a]) return;
		w.mon.ability = a; this.record(`[${this.nm(w)}: ${T.abilName(a)}]`); if (this.instant) return;
		const b = h('div.abil', { class: w.mine ? 'me' : 'foe' }, h('small', null, w.mon.sp.i), T.abilName(a)); this.scene.append(b); setTimeout(() => b.remove(), 1500 / this.sp);
		await this.wait(520);
	}
	$_ability([id, a]) { return this.abil(id, a); }
	async $_endability([id]) { await this.say(`L’abilità di ${this.n(id)} è annullata!`); }
	async $_item([id, it], k) { const w = this.who(id); w.mon.item = toID(it); await this.say(`${this.nm(w)} ${k.from && !/Frisk/.test(k.from) ? 'ora ha' : 'ha con sé'}: ${T.itemName(it)}!`, 480); }
	async $_enditem([id, it], k) {
		const w = this.who(id), n = T.itemName(it), p = this.nm(w), t = toID(it); w.mon.item = ''; if (k.silent) return;
		await this.say(k.eat ? `${p} mangia ${n}!` : /Knock Off/.test(k.from) ? `${p} perde lo strumento: ${n}!` : t === 'focussash' ? T.activate(p, 'item: Focus Sash') : t === 'airballoon' ? `Il palloncino di ${p} è scoppiato!` : `${p} usa ${n}!`, 480);
	}
	async $_activate([id, e, x]) { const w = this.who(id); if (!w) return this.say(T.activate('', id)); if (/^ability:/.test(e)) return this.abil(id, e); await this.say(T.activate(this.nm(w), e, x), 460); }
	async $_fieldactivate([e]) { await this.say(/Perish/.test(e) ? 'Chi ha udito Ultimocanto andrà KO tra tre turni!' : T.name(e) + '!'); }
	async $_zbroken([id]) { await this.say(`${this.n(id)} non riesce a proteggersi del tutto!`); }
	$_message([t]) { return this.say(t); }
	$win([n]) { this.ended = { win: n === this.names[this.me] }; }
	$tie() { this.ended = { tie: true }; }

	// ---------- pannello comandi ----------
	idle(t, undo) {
		this.panel.className = 'panel idle';
		this.panel.replaceChildren(h('div.waitbox', null, h('div.ball.spin'), h('p', null, t), undo && h('button.btn.ghost', { onclick: () => this.send({ t: 'undo', rqid: this.req.rqid }, false) }, 'Cambia scelta')));
	}
	undone(m) { this.waiting = false; if (m.req) this.req = m.req; if (!this.busy) this.controls(); }
	oppDone() { this.opp = true; this.root.querySelector('.oppok')?.removeAttribute('hidden'); }
	badChoice(m) { this.waiting = false; if (m.req) this.req = m.req; toast(/trapped/i.test(m.m) ? 'Non può essere sostituito: è intrappolato!' : /disabled/i.test(m.m) ? 'Questa mossa è bloccata!' : 'Scelta non valida, riprova.'); if (!this.busy) this.controls(); }
	controls() {
		const q = this.req, foe = this.names[1 - this.me]; if (this.ended) return; if (!q) return this.idle('In attesa…');
		if (q.side) this.syncTeam(q.side);
		if (this.lastRq !== q.rqid) { this.lastRq = q.rqid; this.opp = false; }
		if (this.waiting) return this.idle(`In attesa di ${foe}…`, !this.cpu && !q.noCancel);
		if (q.wait) return this.idle(`${foe} sta scegliendo…`);
		this.panel.className = 'panel'; this.pick = { c: [], used: null, gim: false, sw: new Set() };
		if (q.teamPreview) this.preview(); else this.next();
	}
	commit(c) {
		sfx('tap'); this.waiting = true;
		if (!this.send({ t: 'choose', c, rqid: this.req.rqid }, false)) { this.waiting = false; toast('Connessione assente: la scelta non è partita.'); return this.controls(); }
		this.idle(this.cpu ? 'Via!' : `In attesa di ${this.names[1 - this.me]}…`, !this.cpu && !this.req.noCancel);
	}
	push(c, quiet) { this.pick.c.push(c); this.pick.gim = false; if (!quiet) sfx('tap'); this.next(); }
	bench(rev) { return this.team.map((m, i) => ({ m, i })).filter(({ m, i }) => { const ko = m.req.condition.endsWith('fnt'); return !this.pick.sw.has(i) && (rev ? ko : !m.req.active && !ko); }); }
	next() {
		const q = this.req, i = this.pick.c.length, fs = q.forceSwitch;
		if (i >= (fs || q.active).length) return this.commit(this.pick.c.join(', '));
		const me = this.team[i];
		if (fs) { const rev = me?.req.reviving; return fs[i] && this.bench(rev).length ? this.switcher(i, true, rev) : this.push('pass', true); }
		if (!me || me.req.condition.endsWith('fnt') || me.req.commanding) return this.push('pass', true);
		this.moves(i);
	}
	undoSlot() {
		const c = this.pick.c;
		while (c.length) { const x = c.pop(); if (x === 'pass') continue; if (x.startsWith('switch')) this.pick.sw.delete(x.split(' ')[1] - 1); else if (/ (mega|ultra|zmove|terastallize)$/.test(x)) this.pick.used = null; break; }
		this.next();
	}
	// Nella scelta del cambio, toccare la scena torna indietro.
	goBack() { const b = this.back; if (!b?.el.isConnected || this.busy) return false; this.back = null; b.fn(); return true; }
	// Riquadro informativo sopra la scena, visibile finché si tiene premuto.
	peek(...kids) { sfx('tap'); const el = h('div.peek', null, kids); this.scene.append(el); return () => el.remove(); }
	peekMon(m) {
		const r = m.req, st = r.stats || {}, ab = r.ability || r.baseAbility;
		const num = (l, v) => h('span', null, h('small', null, l), h('b', null, v));
		return this.peek(h('div.pkt', null, h('h2', null, m.sp.i), h('b', null, m.status === 'fnt' ? 'Esausto' : `${m.hp}/${m.max} PS`)), h('div.pty', null, this.types(m).map(typeChip)),
			h('div.pst.two', null, num('Abilità', T.abilName(ab)), num('Strumento', r.item ? T.itemName(r.item) : 'Nessuno')),
			h('div.pst.five', null, STAT_ID.slice(1).map((k, i) => num(STAT_IT[i + 1], st[k]))),
			h('div.pmv', null, r.moves.map(x => { const d = D.moves[toID(x)] || D.moves[toID(x).replace(/\d+$/, '')]; return d && h('span', { style: `--c:${TYPE_COLOR[d.t]}` }, h('b', null, d.i), h('small', null, d.c === 'T' ? 'Stato' : `${d.c === 'P' ? 'Fis.' : 'Spec.'} ${d.p > 1 ? d.p : '—'}`)); })));
	}
	peekMove(d, type, tag, pp) {
		const num = (l, v) => h('span', null, h('small', null, l), h('b', null, v));
		return this.peek(h('h2', null, d.i), h('div', null, typeChip(type), tag && h('b', null, tag)),
			h('div.pst', null, num('Categoria', d.c === 'T' ? 'Stato' : d.c === 'P' ? 'Fisica' : 'Speciale'), num('Potenza', d.p > 1 ? d.p : '—'), num('Precisione', d.a ? d.a + '%' : '—'), pp && num('PP', pp)),
			h('p', null, d.x || 'Nessun effetto aggiuntivo.'));
	}
	get isFirst() { return this.pick.c.every(x => x === 'pass'); }
	head(t, back) { return h('div.phead', null, back && h('button.btn.ghost.sm', { type: 'button', onclick: back }, '‹ Indietro'), h('span', null, t), !this.cpu && h('span.oppok', { hidden: !this.opp }, `✓ ${this.names[1 - this.me]} ha scelto`)); }
	live(side) { return this.slots[side].map(s => ({ s, m: this.sides[side].active[s.i] })).filter(x => x.m && !x.m.gone); }
	moves(i) {
		const a = this.req.active[i], me = this.team[i], P = this.pick, foes = this.live(1 - this.me);
		const g = P.used ? null : a.canMegaEvo ? ['mega', 'Megaevoluzione'] : a.canUltraBurst ? ['ultra', 'Ultraesplosione'] : a.canZMove ? ['zmove', 'Mossa Z'] : a.canTerastallize ? ['terastallize', `Tera ${TYPE_IT[a.canTerastallize]}`] : null;
		const z = P.gim && g?.[0] === 'zmove';
		const btns = a.moves.map((m, k) => {
			const zm = z && a.canZMove[k], base = D.moves[toID(m.id)], d = (zm && D.moves[toID(zm.move)]) || base || { t: 'Normal', i: m.move, c: 'T' };
			let type = d.t; if (m.id === 'terablast') type = me.tera || (P.gim && a.canTerastallize) || type;
			const best = d.c === 'T' ? null : Math.max(...foes.map(f => effect(type, this.types(f.m))));
			const tag = best === null || !foes.length ? '' : best === 0 ? 'Nessun effetto' : best > 1 ? 'Superefficace' : best < 1 ? 'Poco efficace' : 'Efficace';
			const pp = m.pp !== undefined ? `${m.pp}/${m.maxpp}` : '';
			const off = !!(m.disabled || (z && !zm));
			return press(h('button.mv', { type: 'button', 'aria-disabled': String(off), style: `--c:${TYPE_COLOR[type]}` },
				h('span.mt', null, TYPE_IT[type]), h('b', null, d.i || m.move),
				h('span.mi', null, h('em', { class: best > 1 ? 'good' : best < 1 && best !== null ? 'bad' : '' }, tag || 'Stato'), pp && h('span.pp', null, 'PP ' + pp))),
				() => off ? toast('Questa mossa non si può usare ora.') : this.chooseMove(i, k, zm ? zm.target : m.target, P.gim && g ? g[0] : ''), () => this.peekMove(d, type, tag, pp));
		});
		this.panel.replaceChildren(this.head(`Cosa deve fare ${me.sp.i}?`, this.isFirst ? null : () => this.undoSlot()), h('div.mvs', { class: a.moves.length === 1 ? 'one' : '' }, btns),
			h('div.acts', null, h('button.act.sw', { type: 'button', disabled: a.trapped || !this.bench().length, onclick: () => this.switcher(i) }, h('span.ball'), a.trapped ? 'Intrappolato' : 'Pokémon'),
				g && h('button.act.gim', { type: 'button', class: g[0] + (P.gim ? ' on' : ''), 'aria-pressed': String(P.gim), style: g[0] === 'terastallize' ? `--c:${TYPE_COLOR[a.canTerastallize]}` : '', onclick: () => { P.gim = !P.gim; sfx('tap'); this.moves(i); } }, g[1])),
			this.turn < 2 && h('p.hint', null, 'Tieni premuta una mossa per vederne i dettagli.'));
	}
	chooseMove(i, k, target, gim) {
		const done = loc => { if (gim) this.pick.used = gim; this.push(`move ${k + 1}${loc ? ' ' + loc : ''}${gim ? ' ' + gim : ''}`); };
		if (!this.double || !TARGETED.includes(target)) return done();
		const onlyAlly = target.startsWith('adjacentAlly');
		const foe = onlyAlly ? [] : this.live(1 - this.me).map(f => ({ ...f, loc: f.s.i + 1 }));
		const ally = target === 'adjacentFoe' ? [] : this.live(this.me).filter(x => x.s.i !== i || target === 'adjacentAllyOrSelf').map(x => ({ ...x, loc: -(x.s.i + 1) }));
		const all = [...foe.reverse(), ...ally];
		if (!all.length) return done(onlyAlly ? i - 2 : 1); if (all.length === 1) return done(all[0].loc);
		const mv = D.moves[toID(this.req.active[i].moves[k].id)];
		this.panel.replaceChildren(this.head('Scegli il bersaglio', () => this.moves(i)), h('div.tgts', null, all.map(x => {
			const e = mv && mv.c !== 'T' ? effect(mv.t, this.types(x.m)) : 1;
			return h('button.tgt', { type: 'button', class: x.loc < 0 ? 'ally' : '', onclick: () => done(x.loc) }, icon(x.m.sp), h('b', null, x.m.sp.i), h('small', null, x.loc < 0 ? (x.s.i === i ? 'Sé stesso' : 'Alleato') : e > 1 ? 'Superefficace' : e === 0 ? 'Nessun effetto' : e < 1 ? 'Poco efficace' : 'Avversario'), hpBar(x.m));
		})));
	}
	switcher(i, force, rev) {
		const ok = new Set(this.bench(rev).map(x => x.i)), go = k => { this.pick.sw.add(k); this.push(`switch ${k + 1}`); };
		const why = (m, k) => this.pick.sw.has(k) ? 'è già stato scelto' : m.req.active ? 'è già in campo' : m.status === 'fnt' ? 'è esausto' : 'non è esausto';
		const row = this.team.map((m, k) => press(h('button.pk', { type: 'button', class: ok.has(k) ? '' : 'no' },
			icon(m.sp), h('span.pkb', null, h('b', null, m.sp.i), h('span.pkh', null, hpBar(m), m.status === 'fnt' ? h('small', null, 'Esausto') : m.req.active ? h('small', null, 'In campo') : ST[m.status] ? h('b.st', { style: `--c:${ST[m.status][1]}` }, ST[m.status][0]) : h('small', null, `${m.hp}/${m.max}`)))),
			() => ok.has(k) ? go(k) : toast(`${m.sp.i} ${why(m, k)}.`), () => this.peekMon(m)));
		const fn = force ? (this.isFirst ? null : () => this.undoSlot()) : () => this.moves(i), el = this.head(rev ? 'Chi vuoi rianimare?' : force ? 'Chi mandi in campo?' : 'Scegli un Pokémon', fn);
		this.back = fn && { el, fn };
		this.panel.replaceChildren(el, h('div.pks', null, row), h('p.hint', null, `Tocca per ${rev ? 'rianimarlo' : 'mandarlo in campo'}, tieni premuto per le info.${fn ? ' Tocca la scena per tornare indietro.' : ''}`));
	}
	preview() {
		const need = Math.min(this.double ? 2 : 1, this.team.length), sel = [];
		const row = l => h('div', null, l.map(m => { const p = sprite(m.sp); return h('span.vsp', null, h('img', { src: p.url, alt: m.sp.i, title: m.sp.i, class: p.kind !== '3d' ? 'px' : '' })); }));
		this.scene.classList.add('pre');
		this.big.replaceChildren(h('div.vs', null, h('div.vst.foe', null, h('b', null, this.names[1 - this.me]), row([...this.sides[1 - this.me].mons.values()])), h('span.vsx', null, 'VS'), h('div.vst.me', null, h('b', null, this.names[this.me]), row(this.team))));
		this.say(need > 1 ? 'Scegli i due Pokémon che iniziano la lotta!' : 'Scegli chi inizia la lotta!');
		const tap = k => { sfx('tap'); const j = sel.indexOf(k); if (j >= 0) sel.splice(j, 1); else sel.push(k); if (sel.length === need) this.commit('team ' + [...new Set([...sel, ...this.team.keys()])].map(x => x + 1).join('')); else draw(); };
		const draw = () => this.panel.replaceChildren(this.head(need > 1 ? `Primi in campo (${sel.length}/2)` : 'Primo in campo'),
			h('div.pks', null, this.team.map((m, k) => press(h('button.pk', { type: 'button', class: sel.includes(k) ? 'sel' : '' }, icon(m.sp), h('span.pkb', null, h('b', null, m.sp.i), h('span', null, m.sp.t.map(typeChip))), sel.includes(k) && h('b.ord', null, sel.indexOf(k) + 1)), () => tap(k), () => this.peekMon(m)))),
			h('p.hint', null, need > 1 ? 'Tocca i due che iniziano: al secondo parte la lotta. Tieni premuto per le info.' : 'Tocca chi inizia: la lotta parte subito. Tieni premuto per le info.'));
		draw();
	}
	result() {
		this.scene.classList.remove('pre'); const e = this.ended, t = e.tie ? 'Pareggio!' : e.win ? 'Hai vinto!' : 'Hai perso…'; sfx(e.win ? 'win' : 'lose');
		this.big.replaceChildren(h('div.res', { class: e.win ? 'win' : 'lose' }, h('strong', null, t), h('span', null, e.tie ? 'Nessun vincitore' : `${this.names[e.win ? this.me : 1 - this.me]} vince la lotta${this.turn ? ` al turno ${this.turn}` : ''}`)));
		this.say(t, 0); this.panel.className = 'panel idle';
		this.panel.replaceChildren(h('div.waitbox', null, h('button.btn.red.wide', { onclick: () => this.rematch() }, 'Rivincita'), h('button.btn.wide', { onclick: () => this.log() }, 'Rivedi il registro'), h('button.btn.ghost.wide', { onclick: () => this.exit() }, 'Torna al menu')));
	}
	// ---------- finestre ----------
	inspect(side, i) {
		const m = this.sides[side].active[i]; if (!m) return;
		const mine = side === this.me, r = mine && m.req, ty = this.types(m), cond = this.sides[side].cond, item = r ? r.item : m.item, mv = r ? r.moves : [...m.moves];
		const eff = Object.keys(D.types).map(t => [t, effect(t, ty)]), group = (l, f) => { const x = eff.filter(e => f(e[1])); return x.length > 0 && h('div.eff', null, h('small', null, l), x.map(e => h('span.type', { style: `--c:${TYPE_COLOR[e[0]]}` }, `${TYPE_IT[e[0]]} ×${e[1]}`))); };
		modal(h('div.insp', null, h('h2', null, m.sp.i), h('div', null, ty.map(typeChip)), h('p', null, `${mine ? `${m.hp}/${m.max} PS` : `${Math.ceil(m.pct)}% PS`} · ${STAT_IT[5]} base ${m.sp.b[5]}`),
			h('p', null, 'Abilità: ' + (r ? T.abilName(r.ability) : m.ability ? T.abilName(m.ability) : m.sp.a.map(T.abilName).join(' / ') + (m.sp.a.length > 1 ? ' (possibili)' : ''))),
			item && h('p', null, `Strumento: ${T.itemName(item)}`), group('Debole a', v => v > 1), group('Resiste a', v => v < 1 && v > 0), group('Immune a', v => v === 0),
			mv.length > 0 && h('p', null, (mine ? 'Mosse: ' : 'Mosse viste: ') + mv.map(T.moveName).join(', ')),
			cond.size > 0 && h('p', null, 'Effetti sulla squadra: ' + [...cond].map(([k, n]) => T.name(k) + (n > 1 ? ` ×${n}` : '')).join(', '))));
	}
	log() { modal(h('div.insp', null, h('h2', null, 'Registro della lotta'), h('ol.log', null, this.hist.map(x => h('li', null, x))))); }
	menu() {
		const close = modal(h('div.insp', null, h('h2', null, 'Menu'), settingsUI(() => { for (const s of this.slots.flat()) if (!s.el.hidden && s.sp) this.load(s, s.sp); }),
			!this.cpu && h('div.emos', null, EMO.map(e => h('button', { type: 'button', onclick: () => { this.send({ t: 'emote', e }, false); this.emote(e, true); close(); } }, e))),
			h('div.col', null, h('button.btn', { onclick: () => { close(); this.log(); } }, 'Registro della lotta'),
				!this.cpu && !this.ended && h('button.btn', { onclick: () => { close(); this.send({ t: 'claim' }, false); } }, 'L’avversario non risponde: reclama vittoria'),
				!this.ended && h('button.btn.red', { onclick: () => { close(); confirmBox('Vuoi davvero arrenderti?', 'Mi arrendo', () => this.send({ t: 'forfeit' }, false)); } }, 'Arrenditi'))));
	}
	emote(e, mine) { const b = h('div.bub', { class: mine ? 'me' : 'foe' }, e); this.emo.append(b); setTimeout(() => b.remove(), 2200); }
}
export function settingsUI(onSprites) {
	const seg = (l, k, opts, cb) => h('div.set', null, h('span', null, l), h('div.seg', null, opts.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(settings[k] === v), onclick: e => { settings[k] = v; saveSettings(); for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); cb?.(); } }, t))));
	return [seg('Velocità', 'speed', [[1, 'Calma'], [1.25, 'Normale'], [2, 'Rapida']]), seg('Audio', 'sound', [[true, 'Sì'], [false, 'No']]), seg('Sprite', 'sprites', [['pixel', 'Pixel DS'], ['3d', '3D']], onSprites)];
}
