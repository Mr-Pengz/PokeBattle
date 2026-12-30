import { D, h, icon, store, press, toast, modal, confirmBox, dexReady, setsReady } from './data.js';
import { net } from './net.js';
import { Builder } from './builder.js';
import { BattleView, settingsUI } from './battle.js';
import { DEF, PRESETS, REGIONS, banned, cleanRules, presetOf, rulesText } from './rules.js';
import { art } from './rogue/art.js';
import { arenaScene, rogueScene } from './scenes.js';

const app = document.getElementById('app');
const st = { code: '', room: null, bv: null, bvId: 0, builder: null, view: '' };
const saved = store.get('opts', {}), opts = { double: !!saved.double, full: !!saved.full, size: saved.size || 6, ...cleanRules(saved) };
const myName = () => store.get('name', '') || 'Allenatore';
const hashCode = () => (/^#([A-Za-z0-9]{5})$/.exec(location.hash) || [])[1]?.toUpperCase() || '';
const joinMsg = () => ({ t: 'join', code: st.code, name: myName(), bid: st.bvId, n: st.bv?.count || 0 });
const send = m => m.resync ? net.send(joinMsg()) : net.send(m, false);
const seg = (label, o, k, vals, cb) => h('div.set', null, h('span', null, label), h('div.seg', null, vals.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(o[k] === v), onclick: e => { o[k] = v; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); cb(); } }, t))));

function leaveRoom() { if (st.code) net.send({ t: 'leave' }); reset(); arena(); }
function reset() { st.bv?.destroy(); Object.assign(st, { code: '', room: null, bv: null, bvId: 0, builder: null }); store.set('last', ''); history.replaceState(null, '', location.pathname + '#/arena'); }

// ---------- pagina iniziale ----------
// Ogni sezione ha un indirizzo (#/arena, #/rogue), così il tasto Indietro del telefono funziona.
const gear = () => h('button.gear', { 'aria-label': 'Impostazioni', onclick: () => modal(h('div.insp', null, h('h2', null, 'Impostazioni'), settingsUI())) }, '⚙');
const go = p => { if (location.hash === p) route(); else location.hash = p; };
let leaveRogue = null;
function route() {
	if (st.code) return; leaveRogue?.(); leaveRogue = null; document.getElementById('layer').replaceChildren(); scrollTo(0, 0);
	if (location.hash === '#/rogue') return rogue(); if (location.hash === '#/arena' || hashCode()) return arena(); landing();
}
async function rogue() {
	st.view = 'rogue'; app.replaceChildren(h('div.boot', null, h('div.ball.spin'), h('p', null, 'Caricamento…')));
	try { const m = await import('./rogue/ui.js'); if (location.hash === '#/rogue') leaveRogue = await m.start(app, () => go('#/')); }
	catch (e) { console.error(e); app.replaceChildren(h('div.boot', null, h('p', null, 'Non riesco a caricare Rouguemon.'), h('button.btn.red', { onclick: () => go('#/') }, 'Torna al menu'))); }
}
function landing() {
	st.view = 'landing'; const run = store.get('rogue', null);
	const mode = (cls, name, scene, text, to) => h('button.mode', { class: cls, onclick: () => go(to) }, h('span.mname', null, name), h('span.mbox', null, scene, h('span.mtxt', null, text)));
	app.replaceChildren(h('main.home.land', null, gear(),
		mode('arena', 'PokéArena', arenaScene(), 'Sfida un amico o la CPU', '#/arena'),
		mode('rogue', 'Rouguemon', rogueScene(), run && !run.over ? 'Riprendi il viaggio in corso' : 'Parti con uno starter e scegli la tua strada', '#/rogue'), legal()));
}
const legal = () => h('footer.legal', null, 'Progetto amatoriale non ufficiale, senza scopo di lucro. Motore e sprite: Pokémon Showdown. Nomi: PokéAPI. Pokémon è un marchio di Nintendo, Creatures e GAME FREAK.');

// ---------- regole ----------
const STARTER = ['charmander', 'totodile', 'mudkip', 'piplup', 'oshawott', 'froakie', 'rowlet', 'scorbunny', 'sprigatito'];
// Interruttore: la Poké Ball scorre a destra e si colora quando la voce è ammessa.
const toggle = (ic, label, text, r, k, cb) => h('button.sw', { type: 'button', role: 'switch', 'aria-checked': String(r[k]), onclick: () => { r[k] = !r[k]; cb(); } }, art(ic), h('span.swt', null, h('b', null, label), h('small', null, text)), h('span.track', { 'aria-hidden': 'true' }, h('span.ball')));
// Massimo di Pokémon come fila di Poké Ball: si tocca l'ultima da accendere.
const sizeRow = (r, min, cb) => h('div.balls', { role: 'group', 'aria-label': 'Massimo di Pokémon per squadra' }, [1, 2, 3, 4, 5, 6].map(n => h('button', { type: 'button', disabled: n < min, 'aria-label': `Massimo ${n}`, 'aria-pressed': String(r.size === n), class: n <= r.size ? 'on' : '', onclick: () => { r.size = n; cb(); } }, h('span.ball'), h('b', null, n))));
function rulesModal(done) {
	const min = opts.double ? 2 : 1, r = { ...cleanRules(opts), size: Math.max(min, opts.size) }, box = h('div.insp.rulesw'), all = DEF.gens;
	const flip = g => { const l = all.filter(x => (x === g) !== r.gens.includes(x)); if (!l.length) return toast('Serve almeno una generazione.'); r.gens = l; draw(); };
	const only = g => { r.gens = r.gens.length === 1 && r.gens[0] === g ? all : [g]; draw(); };
	const draw = () => {
		const cur = presetOf(r), n = D.list.filter(id => !banned(D.species[id], r)).length, y = box.parentNode?.scrollTop || 0, at = [...box.querySelectorAll('button')].indexOf(document.activeElement);
		box.replaceChildren(h('h2', null, 'Regole della lotta'),
			h('div.presets', null, PRESETS.map(p => h('button', { type: 'button', 'aria-pressed': String(p === cur), onclick: () => { Object.assign(r, DEF, p[2]); draw(); } }, h('b', null, p[0]), h('small', null, p[1])))),
			h('h3.big3', null, 'Personalizzazioni'),
			h('div.rsec', null, h('div.rhd', null, h('b', null, 'Pokémon per squadra'), h('small', null, `Massimo ${r.size}`)), sizeRow(r, min, draw)),
			h('div.rsec', null, h('div.rhd', null, h('b', null, 'Generazioni'), h('small', null, 'Tieni premuto per averne una sola')),
				h('div.gens', { role: 'group', 'aria-label': 'Generazioni ammesse' }, REGIONS.map((name, i) => press(h('button', { type: 'button', class: 'g' + (i + 1), 'aria-pressed': String(r.gens.includes(i + 1)) }, icon(D.species[STARTER[i]]), h('span', null, h('b', null, name), h('small', null, `Gen ${i + 1}`))), () => flip(i + 1), () => { setTimeout(() => only(i + 1)); })))),
			h('div.sws', null, toggle('legend', 'Leggendari', 'Mewtwo, Rayquaza e simili', r, 'legends', draw), toggle('mega', 'Megaevoluzioni', r.megas && !r.items ? 'Quasi tutte usano uno strumento' : 'Si attivano durante la lotta', r, 'megas', draw),
				toggle('tera', 'Teracristal', 'Un cambio di tipo per lotta', r, 'tera', draw), toggle('bag', 'Strumenti', 'Avanzi, Focalnastro, bacche…', r, 'items', draw), toggle('field', 'Campo casuale', 'Meteo o terreno a sorte', r, 'field', draw)),
			h('div.rfoot', null, h('span', null, `${n} Pokémon disponibili`), h('button.btn.red', { onclick: () => { Object.assign(opts, r); close(); done(); } }, 'Applica')));
		if (box.parentNode) { box.parentNode.scrollTop = y; if (at >= 0) box.querySelectorAll('button')[at]?.focus({ preventScroll: true }); }
	};
	draw(); const close = modal(box);
}

// ---------- PokéArena ----------
function arena() {
	st.view = 'home'; const inv = hashCode(), saveOpts = () => { store.set('opts', opts); hint.textContent = modeHint(); };
	const modeHint = () => opts.full ? 'Configuri tutto: mosse, abilità, strumento, natura, EV e teratipo.' : 'Ricevi set già pronti e, se vuoi, cambi solo le mosse.';
	const name = h('input', { id: 'name', maxLength: 16, placeholder: 'Il tuo nome', autocomplete: 'nickname', value: store.get('name', ''), oninput: e => store.set('name', e.target.value.trim()) });
	const code = h('input', { placeholder: 'Codice', maxLength: 5, 'aria-label': 'Codice della stanza', autocomplete: 'off', autocapitalize: 'characters' });
	const hint = h('p.hint', null, modeHint());
	const rl = h('small'), rn = h('b'), showRules = () => { rn.textContent = presetOf(opts)?.[0] || 'Personalizzate'; rl.textContent = [`Max ${opts.size} Pokémon`, ...rulesText(opts)].join(' · '); }; showRules();
	const make = cpu => net.send({ t: 'create', opts, cpu, name: myName() });
	const enter = c => { if (!/^[A-Z0-9]{5}$/.test(c)) return toast('Il codice ha 5 caratteri.'); st.code = c; net.send({ t: 'join', code: c, name: myName() }); };
	app.replaceChildren(h('main.home', null,
		h('header.logo', null, h('button.backb', { 'aria-label': 'Torna alla scelta della modalità', onclick: () => go('#/') }, '‹'), h('h1', null, 'PokéArena'), gear()),
		h('label.namef', { htmlFor: 'name' }, h('span', null, 'Allenatore'), name),
		inv ? h('section.card.inv', null, h('p', null, 'Sei stato sfidato! Stanza ', h('b', null, inv)), h('button.btn.red.wide', { onclick: () => enter(inv) }, 'Accetta la sfida'), h('button.btn.ghost.wide', { onclick: () => { history.replaceState(null, '', location.pathname + '#/arena'); arena(); } }, 'No, crea la mia lotta')) : [
			h('section.card', null, h('h2', null, 'Nuova lotta'),
				seg('Formato', opts, 'double', [[false, 'Singolo'], [true, 'Doppio']], () => { if (opts.double && opts.size < 2) opts.size = 2; saveOpts(); showRules(); }),
				seg('Squadra', opts, 'full', [[false, 'Rapida'], [true, 'Completa']], saveOpts), hint,
				h('button.rulesb', { type: 'button', onclick: () => rulesModal(() => { saveOpts(); showRules(); }) }, h('span', null, 'Regole'), h('span.rtx', null, rn, rl), h('i', { 'aria-hidden': 'true' }, '›')),
				h('div.go', null, h('button.btn.red', { onclick: () => make(false) }, 'Sfida un amico'), h('button.btn.blue', { onclick: () => make(true) }, 'Contro la CPU'))),
			h('form.card.join', { onsubmit: e => { e.preventDefault(); enter(code.value.trim().toUpperCase()); } }, h('span', null, 'Hai un codice?'), code, h('button.btn', null, 'Entra'))],
		legal()));
}

// ---------- stanza e squadra ----------
async function share() {
	const url = `${location.origin}/#${st.code}`;
	if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ title: 'PokéArena', text: 'Ti sfido a una lotta Pokémon!', url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
	try { await navigator.clipboard.writeText(url); toast('Link copiato: mandalo al tuo amico.'); } catch { modal(h('div.insp', null, h('h2', null, 'Link della stanza'), h('input', { readOnly: true, value: url, onfocus: e => e.target.select() }))); }
}
function lobby() {
	st.view = 'lobby'; const r = st.room, o = r.opts;
	st.players = h('div.players'); st.ready = h('button.btn.red.readyb', { onclick: () => { const me = st.room.players[st.room.me]; if (me.ready) return net.send({ t: 'unready' }); const p = st.builder.problem(); if (p) return toast(p); net.send({ t: 'ready', team: st.builder.payload() }); } }); st.why = h('span.why');
	st.builder = new Builder(o, () => { if (st.room?.players[st.room.me]?.ready) net.send({ t: 'unready' }); lobbyState(); });
	app.replaceChildren(h('main.lobby', null,
		h('header.lhd', null, h('button.btn.ghost.sm', { onclick: () => confirmBox('Vuoi uscire dalla stanza?', 'Esci', leaveRoom) }, '‹ Esci'),
			h('div.rules', null, [o.double ? 'Doppio' : 'Singolo', o.full ? 'Squadra completa' : 'Squadra rapida', `Max ${o.size}`, ...rulesText(o)].map(x => h('span', null, x))),
			!r.cpu && h('button.btn.blue.sm', { onclick: share }, `Invita · ${r.code}`)), st.players, st.builder.el,
		h('footer.lft', null, h('button.btn.sm', { onclick: () => st.builder.teams() }, 'Salvate'), h('button.btn.sm', { onclick: () => st.builder.random() }, 'Casuale'), h('button.btn.sm', { onclick: () => st.builder.clear() }, 'Svuota'), st.why, st.ready)));
	lobbyState();
}
function lobbyState() {
	const r = st.room; if (st.view !== 'lobby' || !r || !st.builder) return; const me = r.players[r.me], foe = r.players[1 - r.me], p = st.builder.problem();
	const tag = (x, mine) => h('div.pl', { class: (mine ? 'me' : 'foe') + (x?.ready ? ' ok' : '') }, h('b', null, x ? x.name : 'In attesa…'), h('small', null, !x ? 'Manda il link a un amico' : !x.on ? 'Disconnesso' : x.ready ? 'Pronto' : 'Prepara la squadra'), x?.wins > 0 && h('span.wins', null, `${x.wins} ${x.wins === 1 ? 'vittoria' : 'vittorie'}`));
	st.players.replaceChildren(tag(me, true), h('span', null, 'VS'), tag(foe));
	st.ready.textContent = me.ready ? 'Annulla' : r.cpu ? 'Lotta!' : 'Pronto!'; st.ready.classList.toggle('dim', !!p && !me.ready); st.why.textContent = me.ready ? (foe ? `In attesa di ${foe.name}` : 'In attesa di un avversario') : p;
}

// ---------- lotta ----------
function battle(bid) {
	const r = st.room; st.bv?.destroy(); document.getElementById('layer').replaceChildren(); st.view = 'battle'; st.bvId = bid;
	st.bv = new BattleView(app, { me: r.me, names: r.players.map(p => p?.name || '???'), double: r.opts.double, cpu: r.cpu, seed: [...r.code].reduce((a, c) => a + c.charCodeAt(0), bid), send, exit: leaveRoom, rematch: () => { st.bv.destroy(); st.bv = null; if (st.room.state === 'end') net.send({ t: 'rematch' }); lobby(); } });
}
const on = {
	room(m) {
		const old = st.room; st.room = m; st.code = m.code; store.set('last', m.code); history.replaceState(null, '', '#' + m.code);
		const foe = m.players[1 - m.me], was = old?.code === m.code ? old.players[1 - m.me] : null;
		if (was && !m.cpu) { if (!foe) toast(`${was.name} è uscito dalla stanza.`); else if (was.on && !foe.on) toast(`${foe.name} si è disconnesso. Può rientrare con lo stesso link.`); else if (!was.on && foe.on) toast(`${foe.name} è tornato!`); }
		if (foe && !was && old && !m.cpu) toast(`${foe.name} è entrato nella stanza!`);
		if (st.view === 'battle') { if (old?.state === 'end' && m.state === 'lobby' && foe) toast(`${foe.name} vuole la rivincita!`); return; }
		if (m.state !== 'lobby' && !(m.state === 'end' && st.view === 'lobby')) return; // seguirà un pacchetto "b" con la lotta
		if (st.view !== 'lobby') lobby(); else lobbyState();
	},
	b(m) { if (!st.bv || st.bvId !== m.bid) battle(m.bid); st.bv.receive(m); },
	undone(m) { st.bv?.undone(m); }, oppdone() { st.bv?.oppDone(); }, badchoice(m) { st.bv?.badChoice(m); }, emote(m) { st.bv?.emote(m.e, false); },
	err(m) { toast(m.m); },
	noroom(m) { const had = st.view !== 'home'; reset(); arena(); toast(had ? 'La stanza non esiste più: il server potrebbe essersi riavviato.' : m.m); },
};
addEventListener('hashchange', () => {
	if (!st.code) return route();
	if (hashCode() === st.code) return; // in stanza il tasto Indietro non deve far perdere la partita
	const to = location.hash; history.replaceState(null, '', '#' + st.code); if (st.view === 'home') return;
	confirmBox(st.view === 'battle' && st.room?.state === 'battle' ? 'Vuoi uscire? La lotta è persa.' : 'Vuoi uscire dalla stanza?', 'Esci', () => { net.send({ t: 'leave' }); reset(); go(/^#\//.test(to) ? to : '#/arena'); });
});
Promise.all([dexReady, setsReady, document.fonts.load('16px Jersey').catch(() => {})]).then(() => {
	const c = hashCode(); if (c && c === store.get('last', '')) st.code = c;
	if (!st.code) route();
	net.start(m => on[m.t]?.(m), () => st.code ? joinMsg() : null);
}).catch(e => { console.error(e); app.replaceChildren(h('div.boot', null, h('p', null, 'Non riesco a caricare i dati di gioco.'), h('button.btn.red', { onclick: () => location.reload() }, 'Riprova'))); });
