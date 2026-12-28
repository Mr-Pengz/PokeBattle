// Dati di gioco e piccole utilità condivise.
export let D = null, S = null;
export const CDN = 'https://play.pokemonshowdown.com';
export const TYPE_IT = { Normal: 'Normale', Fire: 'Fuoco', Water: 'Acqua', Electric: 'Elettro', Grass: 'Erba', Ice: 'Ghiaccio', Fighting: 'Lotta', Poison: 'Veleno', Ground: 'Terra', Flying: 'Volante', Psychic: 'Psico', Bug: 'Coleottero', Rock: 'Roccia', Ghost: 'Spettro', Dragon: 'Drago', Dark: 'Buio', Steel: 'Acciaio', Fairy: 'Folletto', Stellar: 'Astrale' };
export const TYPE_COLOR = { Normal: '#8a8f86', Fire: '#e8682a', Water: '#3b86d8', Electric: '#d9a300', Grass: '#47a34a', Ice: '#3fb0b5', Fighting: '#c43c4c', Poison: '#9a4fbd', Ground: '#b9763b', Flying: '#6f8fd8', Psychic: '#e4557c', Bug: '#7f9c1c', Rock: '#a08d54', Ghost: '#5a65b0', Dragon: '#3a62c9', Dark: '#57505f', Steel: '#4f8595', Fairy: '#d46cc4', Stellar: '#3f9a92' };
export const STAT_IT = ['PS', 'Attacco', 'Difesa', 'Att. Sp.', 'Dif. Sp.', 'Velocità'];
export const STAT_ID = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
export const NATURES = { Hardy: 'Ardita', Lonely: 'Schiva', Brave: 'Audace', Adamant: 'Decisa', Naughty: 'Birbona', Bold: 'Sicura', Docile: 'Docile', Relaxed: 'Placida', Impish: 'Scaltra', Lax: 'Fiacca', Timid: 'Timida', Hasty: 'Lesta', Serious: 'Seria', Jolly: 'Allegra', Naive: 'Ingenua', Modest: 'Modesta', Mild: 'Mite', Quiet: 'Quieta', Bashful: 'Ritrosa', Rash: 'Ardente', Calm: 'Calma', Gentle: 'Gentile', Sassy: 'Vivace', Careful: 'Cauta', Quirky: 'Furba' };
const N = { Lonely: [1, 2], Brave: [1, 5], Adamant: [1, 3], Naughty: [1, 4], Bold: [2, 1], Relaxed: [2, 5], Impish: [2, 3], Lax: [2, 4], Timid: [5, 1], Hasty: [5, 2], Jolly: [5, 3], Naive: [5, 4], Modest: [3, 1], Mild: [3, 2], Quiet: [3, 5], Rash: [3, 4], Calm: [4, 1], Gentle: [4, 2], Sassy: [4, 5], Careful: [4, 3] };
export const natureMod = n => N[n] || null;
export const toID = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export const fold = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

const pools = new Map(); let moveIds;
export const setsReady = fetch('/data/sets.json').then(r => r.json()).then(j => { S = j; });
export const dexReady = fetch('/data/dex.json').then(r => r.json()).then(j => {
	D = j; moveIds = Object.keys(D.moves);
	for (const id in D.species) { const s = D.species[id]; s.id = id; s.q = fold(s.i) + ' ' + fold(s.n) + ' ' + s.d; s.bst = s.b.reduce((a, b) => a + b); }
});
export function pool(id) {
	if (!pools.has(id)) { let n = 0; pools.set(id, S.pools[id].map(d => moveIds[n += d])); }
	return pools.get(id);
}
export const species = name => D.species[toID(name)] || D.species[toID(String(name).split('-')[0])] || { id: '', n: name, i: name, t: ['Normal'], b: [1, 1, 1, 1, 1, 1], s: 'substitute', f: 0, c: 0, a: [] };
export function effect(type, targetTypes) { return targetTypes.reduce((m, t) => m * (D.types[t]?.[type] ?? 1), 1); }
export function stats50(b, evs, nature) {
	const m = natureMod(nature);
	return b.map((v, i) => { const x = Math.floor((2 * v + 31 + Math.floor(evs[i] / 4)) * 50 / 100); return i ? Math.floor((x + 5) * (m ? m[0] === i ? 1.1 : m[1] === i ? .9 : 1 : 1)) : v === 1 ? 1 : x + 60; });
}
// ---------- DOM ----------
export function h(tag, props, ...kids) {
	const [name, ...cls] = tag.split('.'), el = document.createElement(name || 'div');
	if (cls.length) el.className = cls.join(' ');
	for (const k in props || {}) { const v = props[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style') el.style.cssText = v; else if (k === 'class') el.className += ' ' + v; else if (k in el && k !== 'list') el[k] = v; else el.setAttribute(k, v === true ? '' : v); }
	el.append(...kids.flat(9).filter(x => x != null && x !== false));
	return el;
}
export const icon = (sp, cls = '') => h('span.pi', { class: cls, style: `background-position:-${sp.c % 12 * 40}px -${Math.floor(sp.c / 12) * 30}px`, 'aria-hidden': 'true' });
export const typeChip = t => h('span.type', { style: `--c:${TYPE_COLOR[t] || '#777'}` }, TYPE_IT[t] || t);
export const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('pa_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('pa_' + k, JSON.stringify(v)); } catch {} } };
export const settings = Object.assign({ speed: 1.25, sound: true, sprites: 'pixel' }, store.get('settings', {}));
export const saveSettings = () => store.set('settings', settings);

// Sceglie lo sprite migliore disponibile secondo lo stile preferito.
export function sprite(sp, back) {
	const f = sp.f, b = back ? 1 : 0, sfx = back ? '-back' : '';
	if (settings.sprites === '3d' && f & (16 << b)) return { url: `${CDN}/sprites/ani${sfx}/${sp.s}.gif`, kind: '3d', pad: 0 };
	if (f & (4 << b)) return { url: `${CDN}/sprites/gen5ani${sfx}/${sp.s}.gif`, kind: 'gif', pad: 0 };
	return { url: `${CDN}/sprites/gen5${sfx}/${sp.s}.png`, kind: 'png', pad: sp.p?.[b] || 0 };
}
const pre = new Map();
export function preload(sp, back) { const { url } = sprite(sp, back); if (!pre.has(url)) { const im = new Image(); im.src = url; pre.set(url, im); } }

// Tocco breve e pressione prolungata. hold() può restituire una funzione da chiamare al rilascio, o false per lasciare valido il tocco.
export function press(el, tap, hold) {
	let t, x, y, held = false, end;
	const stop = () => { clearTimeout(t); removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); if (typeof end === 'function') end(); end = null; };
	const move = e => { if (!held && Math.hypot(e.clientX - x, e.clientY - y) > 10) stop(); };
	el.addEventListener('pointerdown', e => {
		if (e.button || !e.isPrimary) return; stop(); held = false; x = e.clientX; y = e.clientY;
		addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
		t = setTimeout(() => { end = hold(e); held = end !== false; if (held) navigator.vibrate?.(12); }, 400);
	});
	el.addEventListener('keydown', () => { held = false; });
	el.addEventListener('click', e => { if (held) { held = false; return; } tap(e); });
	el.addEventListener('contextmenu', e => e.preventDefault());
	return el;
}

let toastT;
export function toast(m, ms = 3200) { const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); }
export function modal(content, { onclose, cls = '' } = {}) {
	const layer = document.getElementById('layer'), back = document.activeElement;
	const box = h('div.sheet', { class: cls, role: 'dialog', 'aria-modal': 'true', tabIndex: -1 }, content);
	const wrap = h('div.overlay', { onclick: e => { if (e.target === wrap) close(); } }, box);
	const key = e => { if (e.key === 'Escape' && layer.lastChild === wrap) close(); };
	let closed = false;
	function close() { if (closed) return; closed = true; removeEventListener('keydown', key); wrap.remove(); back?.focus?.({ preventScroll: true }); onclose?.(); }
	addEventListener('keydown', key); layer.append(wrap); box.focus({ preventScroll: true });
	return close;
}
export function confirmBox(msg, yes, fn) { const close = modal(h('div.confirm', null, h('p', null, msg), h('div.row', null, h('button.btn', { onclick: () => close() }, 'Annulla'), h('button.btn.red', { onclick: () => { close(); fn(); } }, yes)))); }
