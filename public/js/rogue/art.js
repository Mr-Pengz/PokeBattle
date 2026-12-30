// Disegni vettoriali della mappa di Rouguemon: icone delle tappe e paesaggio.
import { h } from '../data.js';
const K = '#1b2233', wrap = (cls, vb, body) => { const e = h('span', { class: cls, 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="${vb}">${body}</svg>`; return e; };
const o = `stroke="${K}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const ICONS = {
	catch: `<circle cx="24" cy="24" r="17" fill="#fff" ${o}/><path d="M7 24a17 17 0 0 1 34 0z" fill="#e8483c" ${o}/><path d="M12 19a13 13 0 0 1 9-8" fill="none" stroke="#ffb3a8" stroke-width="3" stroke-linecap="round"/><path d="M13 35a16 16 0 0 0 22 0 17 17 0 0 1-22 0z" fill="#c9d3e2"/><circle cx="24" cy="24" r="6" fill="#fff" ${o}/><circle cx="24" cy="24" r="2.2" fill="#c9d3e2"/>`,
	wild: `<path d="M7 40C5 28 7 20 10 15c4 6 5 13 5 18 0-12 3-20 8-27 5 7 7 15 7 26 1-7 3-12 7-16 4 7 4 16 2 24z" fill="#3fa84a" ${o}/><path d="M11 39c-1-8-1-13 0-17M23 39c-1-12-1-20 0-26M36 39c1-7 1-12 1-16" fill="none" stroke="#8fe07a" stroke-width="2.4" stroke-linecap="round"/><path d="M7 40h32" ${o}/>`,
	item: `<path d="M17 15v-3a7 7 0 0 1 14 0v3" fill="none" ${o}/><path d="M9 23c0-6 5-9 15-9s15 3 15 9v15c0 2-1 3-3 3H12c-2 0-3-1-3-3z" fill="#e08a3c" ${o}/><path d="M9 25c5 4 25 4 30 0v-2c0-6-5-9-15-9S9 17 9 23z" fill="#f4ad5f" ${o}/><rect x="15" y="29" width="18" height="12" rx="2.5" fill="#c66f28" ${o}/><rect x="21" y="24" width="6" height="7" rx="1.5" fill="#ffe27a" ${o}/>`,
	tm: `<circle cx="24" cy="24" r="17.5" fill="#8f7bea" ${o}/><path d="M24 24 11 13a17 17 0 0 1 9-6zM24 24l13 11a17 17 0 0 1-9 6z" fill="#d3c8ff"/><circle cx="24" cy="24" r="17.5" fill="none" ${o}/><circle cx="24" cy="24" r="7" fill="#ffe27a" ${o}/><circle cx="24" cy="24" r="2" fill="${K}"/>`,
	center: `<path d="M9 23h30v17H9z" fill="#fff" ${o}/><path d="M5 24 12 11h24l7 13z" fill="#e8483c" ${o}/><path d="M13 14h9" stroke="#ff9d92" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="19" r="7" fill="#fff" ${o}/><path d="M24 15.5v7M20.500 19h7" stroke="#e8483c" stroke-width="3" stroke-linecap="round"/><path d="M20 31h8v9h-8z" fill="#58b4ea" ${o}/><path d="M12 30h5v4h-5zM31 30h5v4h-5z" fill="#a9dcf7" stroke="${K}" stroke-width="1.6"/>`,
	event: `<path d="M15 17c0-6 4-10 9.500-10S34 11 34 16.500c0 7-8 7-8 14" fill="none" stroke="${K}" stroke-width="11" stroke-linecap="round"/><circle cx="26" cy="40" r="5.600" fill="${K}"/><path d="M15 17c0-6 4-10 9.500-10S34 11 34 16.500c0 7-8 7-8 14" fill="none" stroke="#ffd23d" stroke-width="6" stroke-linecap="round"/><circle cx="26" cy="40" r="3.200" fill="#ffd23d"/>`,
	bag: '', potion: `<path d="M19 7h13l3 5h-9v5h-6z" fill="#d6dde8" ${o}/><path d="M15 23c0-4 3-6 8-6s8 2 8 6v16c0 2-1 3-3 3H18c-2 0-3-1-3-3z" fill="#a45be0" ${o}/><path d="M15 27h16v8H15z" fill="#fff" ${o}/><path d="M23 28.500v5M20.500 31h5" stroke="#e8483c" stroke-width="2.4" stroke-linecap="round"/>`,
	revive: `<path d="m24 5 5.500 12.500L43 19 33 28l3 14-12-7.500L12 42l3-14L5 19l13.500-1.500z" fill="#ffd23d" ${o}/><path d="m24 12 3 8" stroke="#fff6c9" stroke-width="3" stroke-linecap="round"/>`,
	rarecandy: `<path d="M16 17 6 9l1 11zM32 31l10 8-1-11z" fill="#8cc0ff" ${o}/><circle cx="24" cy="24" r="11.500" fill="#3f7fe0" ${o}/><path d="M17 23a7 7 0 0 1 6-6" fill="none" stroke="#cfe4ff" stroke-width="3" stroke-linecap="round"/>`,
};
ICONS.bag = ICONS.item;
// icone delle regole di PokéArena
Object.assign(ICONS, {
	tera: `<path d="M24 5 40 17 34 40H14L8 17z" fill="#7be0e6" ${o}/><path d="M24 5 17 19l7 21 7-21z" fill="#d3fbff"/><path d="M8 17l9 2h14l9-2M17 19l7 21 7-21M24 5l-7 14M24 5l7 14" fill="none" stroke="${K}" stroke-width="1.600" stroke-linejoin="round"/>`,
	mega: `<circle cx="24" cy="24" r="17.500" fill="#f7f1ff" ${o}/><path d="M12 33c10-2 6-14 13-17 5-2 8 1 10 3" fill="none" stroke="#e8483c" stroke-width="5" stroke-linecap="round"/><path d="M14 20c4-3 8-1 9 4 1 6 5 9 11 6" fill="none" stroke="#2b8fd1" stroke-width="5" stroke-linecap="round"/><path d="M13 16a14 14 0 0 1 7-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
	legend: `<path d="M7 36 4 14l11 9 9-16 9 16 11-9-3 22z" fill="#ffd23d" ${o}/><path d="M7 36h34v5H7z" fill="#e0a21c" ${o}/><circle cx="24" cy="29" r="3.600" fill="#e8483c" stroke="${K}" stroke-width="1.800"/><path d="M11 24l1 7" stroke="#fff3b8" stroke-width="2.600" stroke-linecap="round"/>`,
	field: `<path d="M31 6v4M42 17h-4M39 9l-3 3" ${o}/><circle cx="30" cy="18" r="8" fill="#ffd23d" ${o}/><path d="M13 34a8 8 0 0 1 1-16 10 10 0 0 1 18 3 7 7 0 0 1 1 13z" fill="#fff" ${o}/><path d="m16 39-2 4M25 39l-2 4M34 39l-2 4" stroke="#2b8fd1" stroke-width="3" stroke-linecap="round"/>`,
});
export const ICON = (id, x, y, w) => `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="0 0 48 48">${ICONS[id]}</svg>`;
export const has = id => id in ICONS, art = id => wrap('vi', '0 0 48 48', ICONS[id]);

// ---------- paesaggio ----------
const sh = (x, y, a, b) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="#1d5a3340"/>`;
export const DEC = {
	pine: [46, 64, sh(23, 58, 17, 5) + '<path d="M20 46h6v13h-6z" fill="#7a4e2c"/><path d="M23 3 38 27H8zM23 14l17 24H6z" fill="#2f8a4d"/><path d="M23 26 43 51H3z" fill="#25743f"/><path d="M23 3 15 16l8-3zM23 20 11 35l12-5zM23 32 8 49l15-6z" fill="#58b468"/>'],
	tree: [54, 60, sh(27, 54, 18, 5) + '<path d="M23 38h8v17h-8z" fill="#8a5a33"/><path d="M23 38h3v17h-3z" fill="#a9743f"/><circle cx="15" cy="29" r="13" fill="#2f8a4d"/><circle cx="39" cy="29" r="13" fill="#2f8a4d"/><circle cx="27" cy="20" r="17" fill="#3a9d55"/><circle cx="21" cy="15" r="9" fill="#62c06c"/><circle cx="13" cy="26" r="5" fill="#55b362"/>'],
	bush: [40, 26, sh(20, 22, 18, 4) + '<circle cx="10" cy="16" r="8" fill="#2f8a4d"/><circle cx="30" cy="16" r="8" fill="#2f8a4d"/><circle cx="20" cy="12" r="11" fill="#3a9d55"/><circle cx="16" cy="9" r="5" fill="#62c06c"/><circle cx="27" cy="14" r="2" fill="#e8483c"/><circle cx="12" cy="17" r="2" fill="#e8483c"/>'],
	rock: [36, 26, sh(18, 22, 16, 4) + '<path d="M3 21 8 9l9-6 10 4 6 14z" fill="#97a1ad"/><path d="m8 9 9-6 10 4-9 5z" fill="#c8d0d9"/><path d="M18 12 27 7l6 14H20z" fill="#7d8794"/>'],
	flowR: [30, 20, '<path d="M7 18v-7M16 19V8M24 18v-6" stroke="#2f8a4d" stroke-width="2"/><g fill="#ff6b6b"><circle cx="7" cy="9" r="4"/><circle cx="24" cy="10" r="4"/></g><circle cx="16" cy="6" r="4.500" fill="#fff"/><g fill="#ffd23d"><circle cx="7" cy="9" r="1.600"/><circle cx="24" cy="10" r="1.600"/><circle cx="16" cy="6" r="1.800"/></g>'],
	flowB: [30, 20, '<path d="M7 18v-7M16 19V8M24 18v-6" stroke="#2f8a4d" stroke-width="2"/><g fill="#ffd23d"><circle cx="7" cy="9" r="4"/><circle cx="24" cy="10" r="4"/></g><circle cx="16" cy="6" r="4.500" fill="#9b8cff"/><g fill="#fff"><circle cx="7" cy="9" r="1.600"/><circle cx="24" cy="10" r="1.600"/><circle cx="16" cy="6" r="1.800"/></g>'],
	tuft: [24, 14, '<path d="M3 13Q3 6 1 3q6 3 6 9 0-7 4-11 3 5 2 11 1-6 7-8-3 4-2 9z" fill="#4fae5c"/>'],
	pond: [96, 58, '<ellipse cx="48" cy="30" rx="47" ry="27" fill="#d9c48a"/><ellipse cx="48" cy="29" rx="41" ry="22" fill="#4aa3e0"/><ellipse cx="46" cy="26" rx="35" ry="16" fill="#74c3f2"/><path d="M24 24h14M50 33h17M42 18h9" stroke="#e6f6ff" stroke-width="2.500" stroke-linecap="round"/><ellipse cx="68" cy="23" rx="7" ry="4" fill="#3a9d55"/><circle cx="69" cy="21" r="2.500" fill="#ff9ccf"/>'],
	house: [70, 66, sh(35, 60, 32, 5) + '<path d="M9 32h52v28H9z" fill="#fff4dc"/><path d="M9 32h52v5H9z" fill="#e3cfa4"/><path d="M2 34 14 9h42l12 25z" fill="#4b7fd1"/><path d="M14 9h42l3 6H11z" fill="#7ba7ec"/><path d="M30 42h12v18H30z" fill="#8a5a33"/><circle cx="39" cy="52" r="1.400" fill="#ffd23d"/><path d="M14 42h11v9H14zM47 42h10v9H47z" fill="#a9dcf7" stroke="#8a5a33" stroke-width="2"/><path d="M50 4h7v12h-7z" fill="#c86a50"/>'],
	gym: [112, 88, sh(56, 81, 52, 6) + '<path d="M8 38h96v42H8z" fill="#d9cdb8"/><path d="M8 38h96v6H8z" fill="#b5a68c"/><path d="M2 40 18 14h76l16 26z" fill="#9b6a45"/><path d="M18 14h76l5 8H13z" fill="#c08d62"/><path d="M42 50h28v30H42z" fill="#5a4636"/><path d="M45 53h10v27H45zM57 53h10v27H57z" fill="#7fb9d8"/><path d="M14 52h20v12H14zM78 52h20v12H78z" fill="#a9dcf7" stroke="#8a7a62" stroke-width="2.500"/><circle cx="56" cy="24" r="12" fill="#fff" stroke="#5a4636" stroke-width="3"/><path d="M44 24a12 12 0 0 1 24 0z" fill="#e8483c" stroke="#5a4636" stroke-width="3"/><circle cx="56" cy="24" r="3.600" fill="#fff" stroke="#5a4636" stroke-width="2.500"/>'],
	sign: [26, 30, sh(13, 27, 9, 3) + '<path d="M11 14h4v14h-4z" fill="#8a5a33"/><path d="M2 3h22v13H2z" fill="#c9935a" stroke="#8a5a33" stroke-width="2"/><path d="M6 7h14M6 11h9" stroke="#7a4e2c" stroke-width="1.800"/>'],
};
// Sparge il paesaggio negli spazi liberi: lontano dalle tappe e dai sentieri, sempre uguale per la stessa mappa.
export function scenery(H, W, nodes, lines, seed) {
	const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
	const seg = (x, y, [a, b, c, d]) => { const k = Math.max(0, Math.min(1, ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return Math.hypot(x - a - k * (c - a), y - b - k * (d - b)); };
	const placed = [], out = [];
	const put = (k, x, y, force) => {
		const [w, ht] = DEC[k], r = Math.max(w, ht) / 2;
		if (!force && (nodes.some(([a, b]) => Math.hypot(x - a, y - b) < 38 + r) || lines.some(l => seg(x, y, l) < 9 + r * .85) || placed.some(p => Math.hypot(x - p[0], y - p[1]) < (r + p[2]) * .72))) return false;
		placed.push([x, y, r]); out.push([y + ht / 2, k, x, y]); return true;
	};
	put('house', W * .13, 40, 1); put('house', W * .87, 36, 1); put('sign', W * .72, 50, 1); put('tree', W * .3, 30, 1); put('pine', W * .5, 24, 1);
	put('gym', W * .5 - 118 < 60 ? 58 : W * .5 - 122, H - 66, 1);
	const want = { pond: 3, tree: 16, pine: 16, rock: 7, bush: 12, flowR: 11, flowB: 11, tuft: 40 };
	for (const k in want) for (let n = 0, t = 0; n < want[k] * Math.max(1, W / 430) && t < 260; t++) if (put(k, rnd() * W, 78 + rnd() * (H - 110))) n++;
	return out.sort((a, b) => a[0] - b[0]).map(([, k, x, y]) => { const [w, ht, b] = DEC[k], e = wrap('dec', `0 0 ${w} ${ht}`, b); e.style.cssText = `left:${(x / W * 100).toFixed(2)}%;top:${(y - ht / 2).toFixed(1)}px;width:${w}px;height:${ht}px;margin-left:${-w / 2}px`; return e; });
}
