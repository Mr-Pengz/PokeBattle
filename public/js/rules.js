// Regole della stanza: usate sia dal browser sia dal server, così filtrano allo stesso modo.
export const REGIONS = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unima', 'Kalos', 'Alola', 'Galar', 'Paldea'];
export const DEF = { gmode: 'all', gen: 1, legends: true, megas: true, tera: true, items: true, field: false };
export const PRESETS = [
	['Libera', 'Tutto ammesso', {}],
	['Equilibrata', 'Senza leggendari né megaevoluzioni', { legends: false, megas: false }],
	['Solo Kanto', 'Solo i Pokémon della prima generazione', { gmode: 'only', gen: 1, megas: false, tera: false }],
	['Retrò', 'Fino alla terza generazione', { gmode: 'max', gen: 3, megas: false, tera: false }],
	['Essenziale', 'Niente strumenti, megaevoluzioni o Tera', { megas: false, tera: false, items: false }],
	['Caos', 'Tutto ammesso, con campo casuale', { field: true }],
];
export function cleanRules(o) {
	o = o && typeof o === 'object' ? o : {};
	const r = { gmode: ['only', 'max'].includes(o.gmode) ? o.gmode : 'all', gen: Math.min(9, Math.max(1, o.gen | 0 || 1)), field: o.field === true };
	for (const k of ['legends', 'megas', 'tera', 'items']) r[k] = o[k] !== false;
	return r;
}
// Restituisce il motivo per cui un Pokémon non è ammesso, o '' se lo è. G: generazione, r: serve uno strumento.
export function banned(s, o) {
	if (o.gmode === 'only' && s.G !== o.gen) return `non è della ${o.gen}ª generazione`;
	if (o.gmode === 'max' && s.G > o.gen) return `è successivo alla ${o.gen}ª generazione`;
	if (o.legends === false && s.l) return 'è un leggendario';
	if (o.megas === false && s.m) return 'è una megaevoluzione';
	if (o.items === false && s.r) return 'ha bisogno di uno strumento';
	return '';
}
export const presetOf = o => { const a = cleanRules(o); return PRESETS.find(p => { const b = { ...DEF, ...p[2] }; return Object.keys(DEF).every(k => a[k] === b[k] || (k === 'gen' && a.gmode === 'all')); }); };
export function rulesText(o) {
	const l = [];
	if (o.gmode === 'only') l.push(`Solo ${o.gen}ª gen`); if (o.gmode === 'max') l.push(`Fino alla ${o.gen}ª gen`);
	if (o.legends === false) l.push('No leggendari'); if (o.megas === false) l.push('No mega'); if (o.tera === false) l.push('No Tera'); if (o.items === false) l.push('No strumenti'); if (o.field) l.push('Campo casuale');
	return l;
}
