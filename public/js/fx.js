// Effetti su canvas: particelle per tipo, raggi, impatti e meteo. Il ciclo gira solo quando serve.
import { TYPE_COLOR } from './data.js';
const R = (a, b) => a + Math.random() * (b - a), TAU = Math.PI * 2;
const PAL = { Fire: ['#ffd84a', '#ff8a1f', '#e8431c'], Water: ['#bfe8ff', '#58b4f5', '#2a78d6'], Electric: ['#fffbc2', '#ffe23d', '#ffc400'], Grass: ['#c9f27b', '#5fc04a', '#2f8a3a'], Ice: ['#ffffff', '#b8f3ff', '#6bd0e8'], Fighting: ['#ffd9a0', '#ff8650', '#c93a3a'], Poison: ['#e2a5f5', '#b254d6', '#7a2fa0'], Ground: ['#e8c98a', '#c08a4a', '#8a5a2c'], Flying: ['#ffffff', '#cfe0ff', '#9db8f0'], Psychic: ['#ffc4e6', '#ff6fae', '#c944b8'], Bug: ['#e6f78a', '#a9c92e', '#6f8f14'], Rock: ['#d9c79a', '#a8925c', '#75623a'], Ghost: ['#b9a6ff', '#6a55c9', '#38286f'], Dragon: ['#a8c4ff', '#5a78ff', '#7a3df0'], Dark: ['#8d7fa3', '#4a3d5c', '#1f1729'], Steel: ['#ffffff', '#c3d3dc', '#7f9dab'], Fairy: ['#ffffff', '#ffc2ee', '#f283d0'], Normal: ['#ffffff', '#f1ead2', '#c9c1a5'], Stellar: ['#ffffff', '#8ff0e4', '#ffc7f2'] };
const SHAPE = { Fire: 'glow', Water: 'drop', Electric: 'spark', Grass: 'leaf', Ice: 'gem', Fighting: 'star', Poison: 'bubble', Ground: 'rock', Flying: 'arc', Psychic: 'ring', Bug: 'dot', Rock: 'rock', Ghost: 'glow', Dragon: 'glow', Dark: 'arc', Steel: 'gem', Fairy: 'twinkle', Normal: 'star', Stellar: 'twinkle' };
const ADD = new Set(['Fire', 'Electric', 'Psychic', 'Dragon', 'Fairy', 'Stellar', 'Ice', 'Ghost']);
const BEAM = /beam|cannon|flamethrower|hydropump|dragonpulse|thunderbolt|armorcannon|steelbeam|freezedry|aurasphere|originpulse|waterspout|dracometeor|moonblast|torchsong|blastburn|hydrocannon|dragonenergy|eternabeam|oblivionwing|lusterpurge|mistball|psystrike|photon|moongeist|makeitrain|dynamaxcannon|clangingscales|hypervoice|boomburst/;
const FALL = /rockslide|stoneedge|rocktomb|dracometeor|meteor|thunder$|iciclecrash|avalanche|ancientpower|powergem|diamondstorm|rockthrow|blizzard|hurricane|headlongrush|precipiceblades|bleakwind|wildbolt|sandsear|springtide/;
const QUAKE = /earthquake|magnitude|bulldoze|stompingtantrum|highhorsepower|precipiceblades|headlongrush|earthpower|fissure|thousand|bodypress|heavyslam/;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class FX {
	constructor(canvas, scene) {
		this.c = canvas; this.g = canvas.getContext('2d'); this.scene = scene; this.p = []; this.weather = null; this.run = false; this.speed = 1; this.last = 0;
		new ResizeObserver(() => this.resize()).observe(canvas); this.resize();
	}
	resize() { const d = Math.min(2, devicePixelRatio || 1), r = this.c.getBoundingClientRect(); this.w = this.c.clientWidth; this.h = this.c.clientHeight; if (!r.width) return; this.c.width = this.w * d; this.c.height = this.h * d; this.g.setTransform(d, 0, 0, d, 0, 0); this.u = Math.min(this.w / 256, this.h / 170); }
	kick() { if (!this.run && !document.hidden) { this.run = true; this.last = performance.now(); requestAnimationFrame(t => this.tick(t)); } }
	add(o) { if (this.p.length < 420) this.p.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, g: 0, age: 0, life: .5, size: 6, rot: R(0, TAU), vr: R(-4, 4), delay: 0, shape: 'dot', color: '#fff', fade: true, shrink: true }, o)); this.kick(); }
	setWeather(w) { this.weather = w; if (w) this.kick(); }
	clear() { this.p.length = 0; }
	tick(t) {
		const dt = Math.min(.05, (t - this.last) / 1000), s = dt * this.speed, g = this.g; this.last = t;
		g.clearRect(0, 0, this.w, this.h);
		if (this.weather && !reduced) this.drawWeather(dt);
		let n = 0;
		for (const p of this.p) {
			if (p.delay > 0) { p.delay -= s; this.p[n++] = p; continue; }
			p.age += s; if (p.age >= p.life) continue;
			this.p[n++] = p;
			const k = p.age / p.life;
			if (p.to) { const e = p.ease ? k * k : k; p.x = p.from.x + (p.to.x - p.from.x) * e + (p.wob ? Math.sin(k * 14 + p.rot) * p.wob * (1 - k) : 0); p.y = p.from.y + (p.to.y - p.from.y) * e - Math.sin(k * Math.PI) * (p.arc || 0) + (p.wob ? Math.cos(k * 14 + p.rot) * p.wob * (1 - k) : 0); }
			else { p.vy += p.g * s; p.x += p.vx * s; p.y += p.vy * s; p.vx *= 1 - (p.drag || 0) * s; p.vy *= 1 - (p.drag || 0) * s; }
			p.rot += p.vr * s;
			g.globalAlpha = p.fade ? Math.min(1, (1 - k) * 1.8) : 1;
			g.globalCompositeOperation = p.add ? 'lighter' : 'source-over';
			this.draw(p, p.grow ? p.size * (.2 + k * p.grow) : p.shrink ? p.size * (1 - k * .55) : p.size, k);
		}
		this.p.length = n; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
		if (n || (this.weather && !reduced && !document.hidden)) requestAnimationFrame(x => this.tick(x)); else { this.run = false; g.clearRect(0, 0, this.w, this.h); }
	}
	draw(p, s, k) {
		const g = this.g; g.fillStyle = g.strokeStyle = p.color;
		if (p.shape === 'bolt') { g.lineWidth = s; g.lineJoin = 'round'; g.beginPath(); const n = 7; for (let i = 0; i <= n; i++) { const q = i / n, j = i && i < n ? p.jit : 0; g.lineTo(p.a.x + (p.b.x - p.a.x) * q + R(-j, j), p.a.y + (p.b.y - p.a.y) * q + R(-j, j)); } g.stroke(); return; }
		if (p.shape === 'beam') { const head = Math.min(1, k * 2.6), tail = Math.max(0, k * 2.2 - 1.2), at = q => [p.a.x + (p.b.x - p.a.x) * q, p.a.y + (p.b.y - p.a.y) * q]; g.lineCap = 'round'; for (const [m, c] of [[1.9, p.colors[2]], [1.2, p.colors[1]], [.5, '#fff']]) { g.strokeStyle = c; g.lineWidth = p.size * m * (.85 + Math.sin(p.age * 60) * .15); g.beginPath(); g.moveTo(...at(tail)); g.lineTo(...at(head)); g.stroke(); } return; }
		if (p.shape === 'ring') { g.lineWidth = Math.max(1, s * .16); g.beginPath(); g.ellipse(p.x, p.y, s, s * (p.flat || 1), 0, 0, TAU); g.stroke(); return; }
		if (p.shape === 'glow') { const r = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, s); r.addColorStop(0, p.color); r.addColorStop(1, p.color + '00'); g.fillStyle = r; g.beginPath(); g.arc(p.x, p.y, s, 0, TAU); g.fill(); return; }
		g.save(); g.translate(p.x, p.y); g.rotate(p.shape === 'drop' ? 0 : p.rot); g.beginPath();
		if (p.shape === 'leaf') { g.ellipse(0, 0, s, s * .42, 0, 0, TAU); g.fill(); }
		else if (p.shape === 'gem') { g.moveTo(0, -s); g.lineTo(s * .55, 0); g.lineTo(0, s); g.lineTo(-s * .55, 0); g.fill(); }
		else if (p.shape === 'rock') { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = s * (i % 2 ? .78 : 1); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.fillStyle = '#00000030'; g.fillRect(-s * .5, 0, s, s * .5); }
		else if (p.shape === 'star' || p.shape === 'twinkle') { const n = p.shape === 'star' ? 8 : 4, q = p.shape === 'star' ? .45 : .22; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? s * q : s; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
		else if (p.shape === 'bubble') { g.arc(0, 0, s, 0, TAU); g.globalAlpha *= .75; g.fill(); g.globalAlpha *= .8; g.fillStyle = '#fff'; g.beginPath(); g.arc(-s * .3, -s * .3, s * .22, 0, TAU); g.fill(); }
		else if (p.shape === 'arc') { g.lineWidth = Math.max(1.5, s * .22); g.lineCap = 'round'; g.arc(0, 0, s, -.9, .9); g.stroke(); }
		else if (p.shape === 'slash') { g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .16, s, 0); g.quadraticCurveTo(0, s * .16, -s, 0); g.fill(); }
		else if (p.shape === 'spark') { g.lineWidth = Math.max(1.2, s * .28); g.moveTo(-s, s * .2); g.lineTo(-s * .2, -s * .4); g.lineTo(s * .1, s * .3); g.lineTo(s, -s * .3); g.stroke(); }
		else if (p.shape === 'arrow') { g.rotate(-p.rot); g.moveTo(0, -s); g.lineTo(s * .8, 0); g.lineTo(s * .3, 0); g.lineTo(s * .3, s); g.lineTo(-s * .3, s); g.lineTo(-s * .3, 0); g.lineTo(-s * .8, 0); g.fill(); }
		else { g.arc(0, 0, s, 0, TAU); g.fill(); }
		g.restore();
	}
	drawWeather(dt) {
		const g = this.g, w = this.weather, W = this.w, H = this.h, u = this.u; this.wt = (this.wt || 0) + dt;
		const n = w === 'snow' ? 46 : w === 'sand' ? 60 : w === 'rain' ? 70 : 0;
		for (let i = 0; i < n; i++) {
			const a = (i * 97.13) % 1000 / 1000, b = (i * 57.77) % 1000 / 1000, z = .5 + ((i * 31) % 100) / 200;
			if (w === 'rain') { const y = ((b + this.wt * 1.9 * z) % 1.1) * H, x = ((a - y / H * .15 + 1) % 1) * W; g.strokeStyle = `rgba(190,225,255,${.5 * z})`; g.lineWidth = u * .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2.2 * u, y + 10 * u * z); g.stroke(); }
			else if (w === 'snow') { const y = ((b + this.wt * .22 * z) % 1.05) * H, x = ((a + Math.sin(this.wt + i) * .02 + 1) % 1) * W; g.fillStyle = `rgba(255,255,255,${.85 * z})`; g.beginPath(); g.arc(x, y, u * 1.5 * z, 0, TAU); g.fill(); }
			else { const x = ((a + this.wt * 1.1 * z) % 1.1) * W, y = (b + Math.sin(this.wt * 3 + i) * .02) * H; g.fillStyle = `rgba(222,190,120,${.55 * z})`; g.fillRect(x, y, 9 * u * z, 1.2 * u); }
		}
		if (w === 'sun') { g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const a = .5 + i * .22 + Math.sin(this.wt * .5 + i) * .04; g.fillStyle = `rgba(255,225,130,${.07 + .03 * Math.sin(this.wt + i * 2)})`; g.beginPath(); g.moveTo(W, 0); g.lineTo(W - Math.cos(a) * W * 1.5, Math.sin(a) * W * 1.5); g.lineTo(W - Math.cos(a + .1) * W * 1.5, Math.sin(a + .1) * W * 1.5); g.fill(); } g.globalCompositeOperation = 'source-over'; }
	}
	burst(at, type, n = 16, power = 1) {
		const u = this.u, c = PAL[type] || PAL.Normal, sh = SHAPE[type] || 'dot', add = ADD.has(type); n = reduced ? n >> 1 : n;
		this.add({ x: at.x, y: at.y, shape: 'glow', color: c[0], size: 34 * u * power, life: .22, add: true });
		this.add({ x: at.x, y: at.y, shape: 'ring', color: c[1], size: 38 * u * power, life: .32, grow: 1 });
		for (let i = 0; i < n; i++) { const a = R(0, TAU), v = R(40, 150) * u * power; this.add({ x: at.x + R(-8, 8) * u, y: at.y + R(-8, 8) * u, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20 * u, g: /rock|drop|leaf/.test(sh) ? 260 * u : type === 'Fire' ? -90 * u : 0, drag: 2.5, shape: sh, color: c[i % 3], size: R(3, 7.5) * u * power, life: R(.3, .65), add }); }
	}
	// Animazione di una mossa. Restituisce i secondi (a velocità 1) prima dell'impatto.
	move(m, from, tos) {
		const u = this.u, t = m.t, c = PAL[t] || PAL.Normal, sh = SHAPE[t], add = ADD.has(t), id = m.id;
		if (m.c === 'T') {
			for (const to of tos) {
				if (to === from) for (let i = 0; i < 18; i++) this.add({ x: from.x + R(-26, 26) * u, y: from.y + R(0, 30) * u, vy: -R(40, 95) * u, shape: i % 3 ? sh : 'glow', color: c[i % 3], size: R(3, 7) * u, life: R(.4, .7), delay: i * .014, add });
				else for (let i = 0; i < 9; i++) this.add({ from, to: { x: to.x + R(-10, 10) * u, y: to.y + R(-10, 10) * u }, shape: i % 2 ? 'ring' : sh, color: c[i % 3], size: R(5, 9) * u, life: .42, delay: i * .03, wob: 10 * u, add });
			}
			return .42;
		}
		if (QUAKE.test(id)) { for (const to of tos) for (let i = 0; i < 20; i++) this.add({ x: to.x + R(-36, 36) * u, y: to.y + 26 * u, vx: R(-30, 30) * u, vy: -R(70, 190) * u, g: 420 * u, shape: i % 3 ? 'rock' : 'glow', color: (t === 'Ground' ? c : PAL.Ground)[i % 3], size: R(3, 8) * u, life: R(.45, .75), delay: i * .016 }); return .28; }
		if (m.c === 'P' && !FALL.test(id) && (m.k || !/shoot|seed|bone|shuriken|barrage|spear|shard|star|gun|arrow/.test(id))) {
			for (const to of tos) { const n = m.u ? 1 : 2; for (let i = 0; i < n; i++) this.add({ x: to.x, y: to.y, shape: 'slash', color: i ? c[1] : '#fff', size: (46 - i * 8) * u, life: .2, rot: -.7 + i * 1.5 + R(-.2, .2), vr: 0, delay: .13 + i * .04, shrink: false, add: true }); }
			return .16;
		}
		if (FALL.test(id)) {
			for (const to of tos) { if (t === 'Electric') for (let i = 0; i < 4; i++) this.add({ shape: 'bolt', a: { x: to.x + R(-14, 14) * u, y: -10 }, b: { x: to.x + R(-6, 6) * u, y: to.y + 18 * u }, jit: 10 * u, color: c[i % 2], size: (5 - i) * u, life: .16, delay: .08 + i * .06, add: true, shrink: false }); else for (let i = 0; i < 14; i++) this.add({ from: { x: to.x + R(-60, 30) * u, y: -20 * u }, to: { x: to.x + R(-26, 26) * u, y: to.y + R(-6, 26) * u }, ease: true, shape: sh === 'glow' ? 'glow' : sh, color: c[i % 3], size: R(6, 12) * u, life: .34, delay: i * .022, add, shrink: false }); }
			return .4;
		}
		if (t === 'Electric') { for (const to of tos) for (let i = 0; i < 6; i++) this.add({ shape: 'bolt', a: from, b: to, jit: 9 * u, color: c[i % 2], size: R(1.5, 4) * u, life: .13, delay: i * .05, add: true, shrink: false }); return .3; }
		if (BEAM.test(id)) {
			for (const to of tos) { this.add({ shape: 'beam', a: from, b: to, colors: c, size: Math.min(11, 5 + m.p / 22) * u, life: .55, fade: false, add: t !== 'Dark' && t !== 'Poison' }); for (let i = 0; i < 12; i++) this.add({ from, to: { x: to.x + R(-14, 14) * u, y: to.y + R(-14, 14) * u }, shape: sh, color: c[i % 3], size: R(3, 6) * u, life: .32, delay: i * .025, wob: 12 * u, add }); }
			return .3;
		}
		for (const to of tos) for (let i = 0; i < 20; i++) this.add({ from: { x: from.x + R(-6, 6) * u, y: from.y + R(-6, 6) * u }, to: { x: to.x + R(-18, 18) * u, y: to.y + R(-18, 18) * u }, arc: sh === 'rock' || sh === 'leaf' ? 22 * u : 0, wob: sh === 'glow' || sh === 'ring' ? 8 * u : 3 * u, shape: sh, color: c[i % 3], size: R(4, sh === 'glow' ? 14 : 8) * u, life: .36, delay: i * .016, add, shrink: false });
		return .38;
	}
	stat(at, up) { const u = this.u; for (let i = 0; i < 12; i++) this.add({ x: at.x + R(-28, 28) * u, y: at.y + (up ? R(0, 34) : R(-34, 0)) * u, vy: (up ? -1 : 1) * R(50, 90) * u, shape: 'arrow', rot: up ? 0 : Math.PI, vr: 0, color: up ? '#ff9a4d' : '#5aa2ff', size: R(4, 7) * u, life: .55, delay: i * .025 }); if (!up) for (const p of this.p) if (p.shape === 'arrow' && p.vy > 0) p.rot = 0; }
	heal(at) { const u = this.u; for (let i = 0; i < 14; i++) this.add({ x: at.x + R(-26, 26) * u, y: at.y + R(-6, 30) * u, vy: -R(30, 70) * u, shape: 'twinkle', color: i % 2 ? '#8ff5a6' : '#fff', size: R(4, 8) * u, life: R(.4, .8), delay: i * .02, add: true }); }
	ball(at, color = '#ff5a4f') { const u = this.u; this.add({ x: at.x, y: at.y + 14 * u, shape: 'glow', color: '#ffffff', size: 52 * u, life: .3, add: true }); this.add({ x: at.x, y: at.y + 14 * u, shape: 'ring', color, size: 46 * u, life: .4, grow: 1.1 }); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; this.add({ x: at.x, y: at.y + 14 * u, vx: Math.cos(a) * 130 * u, vy: Math.sin(a) * 90 * u, drag: 3, shape: 'twinkle', color: i % 2 ? '#fff' : '#ffe08a', size: 6 * u, life: .45, add: true }); } }
	charge(at, color) { const u = this.u; for (let i = 0; i < 34; i++) { const a = R(0, TAU), r = R(50, 90) * u; this.add({ from: { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r }, to: at, ease: true, shape: i % 3 ? 'glow' : 'twinkle', color: color || Object.values(TYPE_COLOR)[i % 18], size: R(5, 11) * u, life: .55, delay: i * .012, add: true }); } this.add({ x: at.x, y: at.y, shape: 'glow', color: '#ffffff', size: 95 * u, life: .4, delay: .62, add: true }); this.add({ x: at.x, y: at.y, shape: 'ring', color: color || '#fff', size: 80 * u, life: .5, delay: .62, grow: 1.1 }); }
	status(at, st) { const T = { psn: 'Poison', tox: 'Poison', brn: 'Fire', par: 'Electric', frz: 'Ice', slp: 'Psychic', confusion: 'Fairy' }[st] || 'Normal', u = this.u, c = PAL[T]; for (let i = 0; i < 12; i++) this.add({ x: at.x + R(-24, 24) * u, y: at.y + R(-14, 26) * u, vy: -R(16, 50) * u, shape: SHAPE[T], color: c[i % 3], size: R(3, 7) * u, life: R(.35, .6), delay: i * .02, add: ADD.has(T) }); }
}
