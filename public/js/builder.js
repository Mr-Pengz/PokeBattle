// Creazione della squadra: griglia del Pokédex, 6 posti e scheda di modifica.
import { D, S, h, icon, typeChip, sprite, pool, fold, store, modal, toast, confirmBox, press, stats50, natureMod, TYPE_IT, TYPE_COLOR, STAT_IT, NATURES } from './data.js';
import { sfx } from './audio.js';
import { banned, setMoves } from './rules.js';

const pre = id => S.presets[id], itemId = n => Object.keys(D.items).find(k => D.items[k].n === n) || '', abId = n => n.toLowerCase().replace(/[^a-z0-9]/g, '');
const fresh = (id, o) => { const p = pre(id); return { id, moves: setMoves(p.moves, pool(id), D.species[id], D.moves, o?.items), item: itemId(p.item), ability: abId(p.ability), nature: p.nature, evs: [...p.evs], tera: p.tera }; };
const valid = t => Array.isArray(t) ? t.filter(p => p && S.presets[p.id]).slice(0, 6).map(p => ({ ...fresh(p.id), ...p, moves: (Array.isArray(p.moves) ? p.moves : []).filter(m => pool(p.id).includes(m)).slice(0, 4) })) : [];

export class Builder {
	constructor(opts, changed) {
		this.opts = opts; this.changed = changed; this.team = valid(store.get('team', [])); this.f = { q: '', type: '', group: '', sort: 'dex' };
		this.strip = h('div.strip'); this.grid = h('div.grid');
		const cell = e => e.target.closest('.cell')?.dataset.id;
		press(this.grid, e => { const id = cell(e); if (id) this.toggle(id); }, e => { const i = this.team.findIndex(p => p.id === cell(e)); return i >= 0 && this.remove(i); });
		const sel = (label, k, o) => h('select', { 'aria-label': label, onchange: e => { this.f[k] = e.target.value; this.filter(); } }, o.map(([v, t]) => h('option', { value: v }, t)));
		this.empty = h('p.none', { hidden: true }, 'Nessun Pokémon trovato con questi filtri.');
		this.el = h('div.builder', null, h('div.stick', null, this.strip,
			h('div.filters', null, h('input', { type: 'search', placeholder: 'Cerca nome o numero', 'aria-label': 'Cerca un Pokémon', autocomplete: 'off', oninput: e => { this.f.q = fold(e.target.value); this.filter(); } }),
				sel('Tipo', 'type', [['', 'Ogni tipo'], ...Object.keys(D.types).map(t => [t, TYPE_IT[t]])]),
				sel('Gruppo', 'group', [['', 'Tutti'], ['fin', 'Forme finali'], ['mega', 'Megaevoluzioni'], ...(opts.legends ? [['leg', 'Leggendari']] : [])].filter(([v]) => v !== 'mega' || opts.megas !== false && opts.items !== false)),
				sel('Ordine', 'sort', [['dex', 'N. Pokédex'], ['bst', 'Più forti'], ['spe', 'Più veloci'], ['az', 'A-Z']]))), this.grid, this.empty);
		this.cells = new Map(D.list.filter(id => !banned(D.species[id], opts)).map(id => { const s = D.species[id]; return [id, h('button.cell', { type: 'button', 'data-id': id, style: `--c:${TYPE_COLOR[s.t[0]]};--d:${TYPE_COLOR[s.t[1] || s.t[0]]}` }, icon(s), h('span', null, s.i))]; }));
		this.grid.append(...this.cells.values()); this.draw();
	}
	problem() {
		const o = this.opts, t = this.team;
		if (!t.length) return 'Scegli almeno un Pokémon'; if (o.double && t.length < 2) return 'In doppio servono almeno 2 Pokémon';
		if (t.length > o.size) return `Massimo ${o.size} Pokémon in questa stanza`; const no = t.find(p => banned(D.species[p.id], o)); if (no) return `${D.species[no.id].i} ${banned(D.species[no.id], o)}`;
		const e = t.find(p => !p.moves.length); return e ? `${D.species[e.id].i} non ha mosse` : '';
	}
	payload() { return this.team.map(p => this.opts.full ? p : { id: p.id, moves: p.moves }); }
	save() { store.set('team', this.team); this.draw(); }
	draw() {
		const n = Math.max(this.opts.size, this.team.length), ids = new Set(this.team.map(p => p.id));
		this.strip.replaceChildren(...Array.from({ length: n }, (_, i) => { const p = this.team[i]; if (!p) return h('span.slotb.empty', { 'aria-hidden': 'true' }); const s = D.species[p.id], bad = banned(s, this.opts) || i >= this.opts.size; return press(h('button.slotb', { type: 'button', class: bad ? 'bad' : '', 'aria-label': `Modifica ${s.i}`, style: `--c:${TYPE_COLOR[s.t[0]]}` }, icon(s), h('span', null, s.i)), () => this.edit(i), () => this.remove(i)); }));
		this.strip.style.setProperty('--n', n);
		for (const [id, c] of this.cells) if (c.on !== ids.has(id)) { c.on = ids.has(id); c.classList.toggle('on', c.on); c.setAttribute('aria-pressed', String(c.on)); }
		this.changed?.();
	}
	toggle(id) {
		const i = this.team.findIndex(p => p.id === id); sfx('tap');
		if (i >= 0) this.team.splice(i, 1);
		else {
			const same = this.team.findIndex(p => D.species[p.id].d === D.species[id].d);
			if (same >= 0) this.team[same] = fresh(id, this.opts); else if (this.team.length >= this.opts.size) return toast(`Squadra completa: massimo ${this.opts.size} Pokémon.`); else this.team.push(fresh(id, this.opts));
		}
		this.save();
	}
	remove(i) { const [p] = this.team.splice(i, 1); sfx('tap'); toast(`${D.species[p.id].i} tolto dalla squadra.`, 1600); this.save(); }
	clear() { if (this.team.length) confirmBox('Vuoi togliere tutti i Pokémon dalla squadra?', 'Svuota', () => { this.team = []; this.save(); }); }
	random() {
		const ok = [...this.cells.keys()].filter(id => !D.species[id].v && D.species[id].bst > 420), out = [], nums = new Set(); let mega = 0;
		while (out.length < this.opts.size) { const id = ok[Math.floor(Math.random() * ok.length)], s = D.species[id]; if (nums.has(s.d) || (s.m && mega)) continue; if (s.m) mega = 1; nums.add(s.d); out.push(fresh(id, this.opts)); }
		this.team = out; this.save();
	}
	filter() {
		const { q, type, group, sort } = this.f; let n = 0;
		for (const [id, c] of this.cells) { const s = D.species[id]; c.hidden = !((!q || s.q.includes(q)) && (!type || s.t.includes(type)) && (!group || (group === 'mega' ? s.m : group === 'leg' ? s.l : !s.v))); if (!c.hidden) n++; }
		this.empty.hidden = n > 0;
		if (sort !== this.sorted) { this.sorted = sort; const k = { dex: null, bst: (a, b) => D.species[b].bst - D.species[a].bst, spe: (a, b) => D.species[b].b[5] - D.species[a].b[5], az: (a, b) => D.species[a].i.localeCompare(D.species[b].i) }[sort], ids = [...this.cells.keys()]; this.grid.append(...(k ? ids.sort(k) : ids).map(i => this.cells.get(i))); }
	}
	teams() {
		const all = store.get('teams', []), draw = () => box.replaceChildren(h('h2', null, 'Squadre salvate'),
			h('button.btn.red', { disabled: !this.team.length, onclick: () => { all.unshift({ n: this.team.slice(0, 3).map(p => D.species[p.id].i).join(', '), t: this.team }); all.length = Math.min(all.length, 20); store.set('teams', all); draw(); } }, 'Salva la squadra attuale'),
			all.length ? h('div.tl', null, all.map((x, i) => h('div.trow', null, h('button.tload', { onclick: () => { this.team = valid(structuredClone(x.t)); this.save(); close(); } }, x.t.map(p => D.species[p.id] && icon(D.species[p.id]))), h('button.btn.ghost.sm', { 'aria-label': `Elimina ${x.n}`, onclick: () => { all.splice(i, 1); store.set('teams', all); draw(); } }, 'Elimina')))) : h('p.hint', null, 'Non hai ancora salvato squadre.'));
		const box = h('div.insp'); draw(); const close = modal(box);
	}
	// ---------- scheda ----------
	edit(i) {
		const p = this.team[i], s = D.species[p.id], full = this.opts.full, P = pre(p.id), box = h('div.edit'), base = s.m ? D.species[s.m] : s;
		const close = modal(box, { cls: 'big', onclose: () => this.save() });
		const main = () => {
			const c = full ? p : { ...p, item: itemId(P.item), ability: abId(P.ability), nature: P.nature, evs: P.evs, tera: P.tera }, st = stats50(s.b, c.evs, c.nature), used = c.evs.reduce((a, b) => a + b), nm = natureMod(c.nature), sp = sprite(s);
			const sum = h('b', null, `${510 - used}`);
			const bars = STAT_IT.map((l, k) => { const val = h('b', null, st[k]), ev = h('small', null, c.evs[k]), bar = h('i', { style: `width:${Math.min(100, s.b[k] / 1.8)}%;background:hsl(${Math.min(150, s.b[k] * .95)} 62% 46%)` });
				return h('div.stat', { class: full ? 'fl' : '' }, h('span', { class: nm?.[0] === k ? 'plus' : nm?.[1] === k ? 'minus' : '' }, l), h('span.sb', null, bar), val, full && h('input', { type: 'range', min: 0, max: 252, step: 4, value: c.evs[k], 'aria-label': `EV ${l}`, oninput: e => { const rest = 510 - p.evs.reduce((a, b, j) => a + (j === k ? 0 : b), 0); const v = Math.min(+e.target.value, Math.floor(rest / 4) * 4); e.target.value = v; p.evs[k] = v; ev.textContent = v; val.textContent = stats50(s.b, p.evs, p.nature)[k]; sum.textContent = 510 - p.evs.reduce((a, b) => a + b); } }), full && ev); }), noItem = this.opts.items === false, noTera = this.opts.tera === false;
			const pick = (l, k, o) => h('label.fld', null, h('small', null, l), h('select', { onchange: e => { p[k] = e.target.value; main(); } }, o.map(([v, t]) => h('option', { value: v, selected: v === c[k] }, t))));
			const nat = n => { const m = natureMod(n); return m ? `${NATURES[n]} (+${STAT_IT[m[0]]} −${STAT_IT[m[1]]})` : `${NATURES[n]} (neutra)`; };
			box.replaceChildren(h('header', { style: `--c:${TYPE_COLOR[s.t[0]]};--d:${TYPE_COLOR[s.t[1] || s.t[0]]}` }, h('div.portrait', null, h('img', { src: sp.url, alt: '', class: sp.kind !== '3d' ? 'px' : '' })), h('div', null, h('h2', null, s.i), h('div', null, s.t.map(typeChip)), s.m && h('small', null, 'Parte in forma base e si megaevolve in lotta')), h('button.x', { 'aria-label': 'Chiudi', onclick: () => close() }, '✕')),
				h('div.ebody', null, h('section', null, h('h3', null, 'Mosse'), h('div.mvs', null, Array.from({ length: Math.min(4, pool(p.id).length) }, (_, k) => { const m = D.moves[p.moves[k]]; return h('button.mv', { type: 'button', class: m ? '' : 'none', style: `--c:${m ? TYPE_COLOR[m.t] : '#8a93a5'}`, onclick: () => this.movePick(box, p, k, main) }, h('span.mt', null, m ? TYPE_IT[m.t] : 'Vuota'), h('b', null, m ? m.i : 'Scegli una mossa'), m && h('span.mi', null, h('em', null, m.c === 'T' ? 'Stato' : `${m.c === 'P' ? 'Fisica' : 'Speciale'} ${m.p > 1 ? m.p : ''}`), h('span.pp', null, 'Cambia'))); }))),
					full ? h('section', null, h('h3', null, 'Allenamento'), h('div.flds', null, pick('Abilità', 'ability', base.a.map(a => [a, D.abilities[a]?.i || a])),
						!noItem && h('label.fld', null, h('small', null, 'Strumento'), h('button.pickb', { type: 'button', onclick: () => this.itemPick(box, p, main) }, D.items[p.item]?.i || 'Nessuno')), pick('Natura', 'nature', Object.keys(NATURES).map(n => [n, nat(n)])), !noTera && !/^(ogerpon|terapagos)/.test(p.id) && pick('Teratipo', 'tera', [...Object.keys(D.types), 'Stellar'].map(t => [t, TYPE_IT[t]]))), h('p.hint', null, D.abilities[p.ability]?.x || ''))
						: h('section', null, h('h3', null, 'Set pronto'), h('dl.setl', null, [['Abilità', D.abilities[c.ability]?.i], ['Strumento', noItem ? 'Non ammesso' : D.items[c.item]?.i || 'Nessuno'], ['Natura', nat(c.nature)], ['Teratipo', noTera ? 'Non ammesso' : TYPE_IT[c.tera]]].map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b)))), h('p.hint', null, 'Per cambiare anche questi, crea la stanza con Squadra: Completa.')),
					h('section', null, h('h3', null, 'Statistiche al livello 50', full && h('span.evs', null, 'EV rimasti ', sum)), bars)),
				h('footer', null, h('button.btn.ghost', { onclick: () => { this.team.splice(this.team.indexOf(p), 1); close(); } }, 'Togli'), h('button.btn', { onclick: () => { Object.assign(p, fresh(p.id, this.opts)); main(); } }, 'Ripristina set'), h('button.btn.red', { onclick: () => close() }, 'Fatto')));
			box.parentNode.scrollTop = 0;
		};
		main();
	}
	list(box, title, back, rows, extra) {
		const items = rows.map(([q, el]) => { el.q = q; return el; }), ul = h('div.rows', null, items), none = h('p.none', { hidden: true }, 'Nessun risultato.');
		const inp = h('input', { type: 'search', placeholder: 'Cerca', 'aria-label': title, autocomplete: 'off', oninput: () => { const q = fold(inp.value); let n = 0; for (const e of items) { e.hidden = !e.q.includes(q); if (!e.hidden) n++; } none.hidden = n > 0; } });
		box.replaceChildren(h('div.lhead', null, h('button.btn.ghost.sm', { onclick: back }, '‹ Indietro'), h('b', null, title), extra, inp), ul, none); box.parentNode.scrollTop = 0;
	}
	movePick(box, p, k, back) {
		const s = D.species[p.id], sc = m => (m.c === 'T' ? -200 : 0) + m.p * (s.t.includes(m.t) ? 1.5 : 1) * (m.a ? m.a / 100 : 1) * (m.c === 'P' ? s.b[1] : s.b[3]) / 100;
		const rows = pool(p.id).map(id => [id, D.moves[id]]).sort((a, b) => sc(b[1]) - sc(a[1])).map(([id, m]) => [fold(m.i) + ' ' + fold(m.n) + ' ' + fold(TYPE_IT[m.t]), h('button.lrow', { type: 'button', disabled: p.moves.includes(id) && p.moves[k] !== id, class: p.moves[k] === id ? 'cur' : '', onclick: () => { p.moves[k] = id; p.moves = p.moves.filter(Boolean); sfx('tap'); back(); } }, typeChip(m.t), h('b', null, m.i), h('span.num', null, m.c === 'T' ? 'Stato' : `${m.c === 'P' ? 'Fis.' : 'Spec.'} ${m.p > 1 ? m.p : '—'}`), h('span.num', null, m.a ? m.a + '%' : '—'), h('small', null, m.x))]);
		this.list(box, `Mossa ${k + 1}`, back, rows, p.moves[k] && p.moves.length > 1 && h('button.btn.ghost.sm', { onclick: () => { p.moves.splice(k, 1); back(); } }, 'Togli mossa'));
	}
	itemPick(box, p, back) {
		const s = D.species[p.id], top = ['leftovers', 'lifeorb', 'choiceband', 'choicespecs', 'choicescarf', 'focussash', 'assaultvest', 'heavydutyboots', 'rockyhelmet', 'eviolite', 'sitrusberry', 'lumberry', 'expertbelt', 'blacksludge', 'weaknesspolicy'], rank = id => D.items[id].m?.includes(s.m || s.id) ? -1 : top.includes(id) ? top.indexOf(id) : 99;
		const set = id => () => { p.item = id; sfx('tap'); back(); };
		this.list(box, 'Strumento', back, [['nessuno', h('button.lrow.it', { onclick: set('') }, h('b', null, 'Nessuno'))], ...Object.keys(D.items).filter(id => !D.items[id].m || rank(id) < 0).sort((a, b) => rank(a) - rank(b) || D.items[a].i.localeCompare(D.items[b].i)).map(id => { const it = D.items[id]; return [fold(it.i) + ' ' + fold(it.n), h('button.lrow.it', { type: 'button', class: p.item === id ? 'cur' : '', onclick: set(id) }, h('b', null, it.i), h('small', null, it.x))]; })]);
	}
}
