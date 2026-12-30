// Illustrazioni della pagina iniziale: una scena per modalità, tutta in SVG con gli sprite dentro.
import { D, h, sprite } from './data.js';
import { ICON, DEC } from './rogue/art.js';
const mon = (id, x, y, w, ht, flip) => { const p = sprite(D.species[id]); return `<image href="${p.url}" width="${w}" height="${ht}" preserveAspectRatio="xMidYMax meet" transform="translate(${flip ? x + w : x} ${y})${flip ? ' scale(-1 1)' : ''}"${p.kind !== '3d' ? ' style="image-rendering:pixelated"' : ''}/>`; };
const dec = (k, x, y, s = 1) => { const [w, ht, b] = DEC[k]; return `<svg x="${x - w * s / 2}" y="${y - ht * s}" width="${w * s}" height="${ht * s}" viewBox="0 0 ${w} ${ht}">${b}</svg>`; };
const stop = (id, k, x, y, c, r = 21) => `<ellipse cx="${x}" cy="${y + r * .82}" rx="${r}" ry="${r * .4}" fill="#1b223340"/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="#1b2233" stroke-width="3"/><path d="M${x - r * .62} ${y - r * .3}a${r * .7} ${r * .7} 0 0 1 ${r * .6} ${-r * .45}" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>${ICON(k, x - r * .74, y - r * .74, r * 1.48)}`;
const cloud = (x, y, s, o = .9) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#fff" opacity="${o}"><circle cx="14" cy="16" r="11"/><circle cx="31" cy="10" r="15"/><circle cx="50" cy="16" r="12"/><rect x="6" y="15" width="54" height="13" rx="6.500"/></g>`;
const wrap = body => { const e = h('span.mart', { 'aria-hidden': 'true' }); e.innerHTML = `<svg viewBox="0 0 400 280" preserveAspectRatio="xMidYMax slice">${body}</svg>`; return e; };

export function arenaScene() {
	const col = ['#ff8a7a', '#ffd23d', '#8fd0ff', '#ffffff', '#b8a4ff', '#8fe07a']; let crowd = '';
	for (let r = 0; r < 5; r++) for (let i = 0; i < 38; i++) { const x = i * 11 + (r % 2) * 5.5 - 4, y = 82 + r * 13 + Math.abs(x - 200) ** 2 / 2600; crowd += `<circle cx="${x}" cy="${y}" r="3.700" fill="${col[(i * 7 + r * 11 + i * i) % 6]}" opacity="${.5 + r * .1}"/>`; }
	const flags = [40, 92, 144, 200, 256, 308, 360].map((x, i) => `<path d="M${x - 11} ${66 + Math.abs(x - 200) ** 2 / 2600}h22l-11 19z" fill="${['#e8483c', '#ffd23d', '#2b67c4'][i % 3]}"/>`).join('');
	const lamp = (x, d) => `<path d="M${x} 38 ${x + d * 40} 280h${d * 130}z" fill="#fff" opacity=".13"/><path d="M${x - 3} 40h6v60h-6z" fill="#33405f"/><rect x="${x - 21}" y="18" width="42" height="25" rx="4" fill="#33405f"/>${[-12, 0, 12].map(a => `<circle cx="${x + a}" cy="26" r="4.300" fill="#fffbe0"/><circle cx="${x + a}" cy="35.500" r="4.300" fill="#fffbe0"/>`).join('')}`;
	return wrap(`<defs><linearGradient id="sA" x2="0" y2="1"><stop stop-color="#2d4c9c"/><stop offset=".5" stop-color="#7fb6ee"/></linearGradient><linearGradient id="fA"><stop stop-color="#ffb52e"/><stop offset="1" stop-color="#ff5a2a"/></linearGradient><linearGradient id="wA"><stop stop-color="#4aa3f0"/><stop offset="1" stop-color="#9adcff"/></linearGradient></defs>
		<rect width="400" height="280" fill="url(#sA)"/>${cloud(120, 14, .8, .5)}${cloud(222, 30, .6, .4)}
		<path d="M0 84Q200 52 400 84V190H0z" fill="#26335c"/><path d="M0 84Q200 52 400 84v7Q200 59 0 91z" fill="#4b5d94"/>${crowd}
		<path d="M0 158Q200 132 400 158V280H0z" fill="#e8483c"/><path d="M0 164Q200 138 400 164V280H0z" fill="#fff"/><path d="M0 170Q200 144 400 170V280H0z" fill="#63b45c"/>
		<path d="M0 190Q200 164 400 190v20Q200 186 0 210zM0 234Q200 212 400 234v26Q200 240 0 260z" fill="#73c46a"/>
		<g fill="none" stroke="#fff" stroke-width="4" opacity=".85"><ellipse cx="200" cy="222" rx="150" ry="42"/><path d="M50 222h122M228 222h122"/><ellipse cx="200" cy="222" rx="28" ry="9"/></g>${flags}${lamp(46, 1)}${lamp(354, -1)}
		<ellipse cx="103" cy="236" rx="66" ry="17" fill="#3d8a45"/><ellipse cx="103" cy="232" rx="66" ry="17" fill="#8fd67f"/><ellipse cx="299" cy="236" rx="62" ry="17" fill="#3d8a45"/><ellipse cx="299" cy="232" rx="62" ry="17" fill="#8fd67f"/>
		${mon('charizard', 34, 104, 136, 132, true)}${mon('blastoise', 242, 124, 116, 112)}
		<g class="clash"><path d="M150 152Q176 138 204 160 178 174 150 166z" fill="url(#fA)"/><path d="M158 156Q180 150 202 160 180 167 158 162z" fill="#ffe88a"/><path d="M258 154Q230 142 198 160 228 176 258 168z" fill="url(#wA)"/><path d="M250 158Q228 152 200 160 226 168 250 164z" fill="#e6f8ff"/>
		<path d="m201 122 7 23 21-13-12 22 25 6-25 7 12 21-21-12-7 23-7-23-21 12 12-21-25-7 25-6-12-22 21 13z" fill="#ffd23d" stroke="#1b2233" stroke-width="3" stroke-linejoin="round"/><path d="m201 141 4 13 12-3-8 9 8 9-12-3-4 12-4-12-12 3 8-9-8-9 12 3z" fill="#fff"/></g>
		<g fill="#ff9a3c"><circle cx="172" cy="128" r="3.500"/><circle cx="160" cy="186" r="2.500"/></g><g fill="#c4ecff"><circle cx="232" cy="126" r="3.500"/><circle cx="246" cy="184" r="3"/><circle cx="224" cy="194" r="2.200"/></g>`);
}
export function rogueScene() {
	const road = 'M-10 246C60 262 92 214 150 210S262 236 296 200 238 156 262 128 320 116 322 98';
	return wrap(`<defs><linearGradient id="sR" x2="0" y2="1"><stop stop-color="#5b4fa8"/><stop offset=".3" stop-color="#e98fa0"/><stop offset=".48" stop-color="#ffd9a0"/></linearGradient><linearGradient id="gR" x2="0" y2="1"><stop stop-color="#7cc878"/><stop offset="1" stop-color="#5bb062"/></linearGradient></defs>
		<rect width="400" height="280" fill="url(#sR)"/><circle cx="148" cy="82" r="34" fill="#fff1c4" opacity=".45"/><circle cx="148" cy="82" r="24" fill="#fff6d8"/>${cloud(40, 32, .8, .75)}${cloud(196, 22, .7, .6)}${cloud(318, 40, .6, .7)}
		<path d="M0 118 42 70l24 24 40-50 48 62 34-34 46 50 30-22 40 34h96v60H0z" fill="#8a6fb0"/><path d="m106 44 20 26-11-3-8 9-7-9-10 5zM42 70l14 14-9-1-7 6-8-7z" fill="#fff" opacity=".85"/>
		<path d="M0 132q50-26 110-6t120-10 170-18v80H0z" fill="#5fa877"/><path d="M0 150q70-24 150-8t250-34v172H0z" fill="url(#gR)"/><path d="M0 206q90-26 170 6t230-14v82H0z" fill="#6cc06c" opacity=".7"/>
		${dec('pine', 30, 150, .7)}${dec('pine', 58, 146, .6)}${dec('tree', 92, 150, .62)}${dec('pine', 206, 138, .6)}${dec('gym', 330, 106, .82)}${dec('pine', 388, 122, .8)}
		<path d="${road}" fill="none" stroke="#a67f45" stroke-width="25" stroke-linecap="round"/><path d="${road}" fill="none" stroke="#f0d79e" stroke-width="19" stroke-linecap="round"/><path d="${road}" fill="none" stroke="#a9793a" stroke-width="3.500" stroke-linecap="round" stroke-dasharray="1 11"/>
		${dec('tree', 172, 184, .8)}${dec('bush', 216, 190, .7)}${dec('tree', 356, 178, 1)}${dec('pond', 60, 204, .85)}${dec('flowR', 128, 192, .8)}${dec('rock', 316, 160, .7)}${dec('flowB', 340, 206, .9)}
		${stop('a', 'event', 262, 134, '#b9dcff', 17)}${stop('b', 'item', 294, 198, '#ffeab0', 20)}${stop('c', 'catch', 243, 220, '#ffc9c1', 19)}
		${dec('pine', 384, 256, 1.15)}${dec('bush', 352, 270, 1)}${dec('flowR', 304, 262, 1)}${dec('tuft', 262, 258, 1)}
		<g fill="#1d5a3340"><ellipse cx="52" cy="259" rx="30" ry="7"/><ellipse cx="122" cy="262" rx="28" ry="7"/><ellipse cx="184" cy="264" rx="28" ry="7"/></g>
		${mon('bulbasaur', 20, 194, 70, 66)}${mon('charmander', 86, 188, 68, 76)}${mon('squirtle', 148, 194, 70, 72)}`);
}
