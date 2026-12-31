// Regole della stanza: usate sia dal browser sia dal server, così filtrano allo stesso modo.
export const REGIONS = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unima', 'Kalos', 'Alola', 'Galar', 'Paldea'];
const ALL = REGIONS.map((_, i) => i + 1), upTo = n => ALL.slice(0, n);
export const DEF = { gens: ALL, legends: true, megas: true, tera: true, items: true, field: false };
export const PRESETS = [
	['Libera', 'Tutto ammesso', {}],
	['Equilibrata', 'Senza leggendari né megaevoluzioni', { legends: false, megas: false }],
	['Solo Kanto', 'Solo i Pokémon della prima generazione', { gens: [1], megas: false, tera: false }],
	['Retrò', 'Fino alla terza generazione', { gens: upTo(3), megas: false, tera: false }],
	['Essenziale', 'Niente strumenti, megaevoluzioni o Tera', { megas: false, tera: false, items: false }],
	['Caos', 'Tutto ammesso, con campo casuale', { field: true }],
];
export function cleanRules(o) {
	o = o && typeof o === 'object' ? o : {};
	// gmode/gen: formato usato fino a dicembre 2026, ancora presente nelle scelte salvate sui dispositivi
	const n = Math.min(9, Math.max(1, o.gen | 0 || 1)), g = Array.isArray(o.gens) ? ALL.filter(x => o.gens.includes(x)) : o.gmode === 'only' ? [n] : o.gmode === 'max' ? upTo(n) : ALL;
	const r = { gens: g.length ? g : ALL, field: o.field === true };
	for (const k of ['legends', 'megas', 'tera', 'items']) r[k] = o[k] !== false;
	return r;
}
// Restituisce il motivo per cui un Pokémon non è ammesso, o '' se lo è. G: generazione, r: serve uno strumento.
export function banned(s, o) {
	if (o.gens && !o.gens.includes(s.G)) return `è della ${s.G}ª generazione, esclusa dalle regole`;
	if (o.legends === false && s.l) return 'è un leggendario';
	if (o.megas === false && s.m) return 'è una megaevoluzione';
	if (o.items === false && s.r) return 'ha bisogno di uno strumento';
	return '';
}
export const presetOf = o => { const a = cleanRules(o); return PRESETS.find(p => { const b = { ...DEF, ...p[2] }; return Object.keys(DEF).every(k => String(a[k]) === String(b[k])); }); };
// [1, 2, 3, 6] → "1-3, 6"
const ranges = l => l.reduce((a, n) => { const e = a.at(-1); if (e && e[1] === n - 1) e[1] = n; else a.push([n, n]); return a; }, []).map(([a, b]) => a === b ? a : `${a}-${b}`).join(', ');
export function rulesText(o) {
	const l = [];
	if (o.gens && o.gens.length < ALL.length) l.push(o.gens.length === 1 ? `Solo ${o.gens[0]}ª gen` : `Gen ${ranges(o.gens)}`);
	if (o.legends === false) l.push('No leggendari'); if (o.megas === false) l.push('No mega'); if (o.tera === false) l.push('No Tera'); if (o.items === false) l.push('No strumenti'); if (o.field) l.push('Campo casuale');
	return l;
}
// Mosse che senza strumenti falliscono sempre: nei set pronti lasciano il posto alla migliore mossa affidabile ancora disponibile.
const NEED_ITEM = ['poltergeist', 'fling', 'naturalgift', 'trick', 'switcheroo', 'bestow', 'recycle', 'stuffcheeks', 'belch'];
export function setMoves(moves, legal, s, M, items) {
	const out = items === false ? moves.filter(m => !NEED_ITEM.includes(m)) : [...moves]; if (out.length === moves.length) return out;
	const score = id => { const m = M[id]; return m.p * (s.t.includes(m.t) ? 1.5 : 1) * (m.c === 'P' ? s.b[1] : s.b[3]) * (out.some(o => M[o].c !== 'T' && M[o].t === m.t) ? .4 : 1); };
	const ok = [...legal].filter(id => { const m = M[id]; return m.c !== 'T' && m.p >= 50 && m.p <= 100 && (!m.a || m.a >= 85) && !NEED_ITEM.includes(id) && !['dreameater', 'snore', 'focuspunch', 'lastresort', 'synchronoise', 'suckerpunch', 'spitup', 'steelroller', 'doubleshock', 'fly', 'dig', 'dive', 'bounce', 'phantomforce'].includes(id); });
	while (out.length < moves.length) { const b = ok.filter(id => !out.includes(id)).sort((a, c) => score(c) - score(a))[0]; if (!b) break; out.push(b); }
	return out;
}
