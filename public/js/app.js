import { D, h, store, settings, toast, modal, confirmBox, dexReady, setsReady } from './data.js';
import { net } from './net.js';
import { Builder } from './builder.js';
import { BattleView, settingsUI } from './battle.js';

const app = document.getElementById('app');
const st = { code: '', room: null, bv: null, bvId: 0, builder: null, view: '' };
const opts = Object.assign({ double: false, legends: true, full: false, size: 6 }, store.get('opts', {}));
const myName = () => store.get('name', '') || 'Allenatore';
const hashCode = () => (/^#([A-Za-z0-9]{5})$/.exec(location.hash) || [])[1]?.toUpperCase() || '';
const joinMsg = () => ({ t: 'join', code: st.code, name: myName(), bid: st.bvId, n: st.bv?.count || 0 });
const send = m => m.resync ? net.send(joinMsg()) : net.send(m, false);
const seg = (label, o, k, vals, cb) => h('div.set', null, h('span', null, label), h('div.seg', null, vals.map(([v, t]) => h('button', { type: 'button', 'aria-pressed': String(o[k] === v), onclick: e => { o[k] = v; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); cb(); } }, t))));

function leaveRoom() { if (st.code) net.send({ t: 'leave' }); reset(); home(); }
function reset() { st.bv?.destroy(); Object.assign(st, { code: '', room: null, bv: null, bvId: 0, builder: null }); store.set('last', ''); history.replaceState(null, '', location.pathname); }

// ---------- menu iniziale ----------
function home() {
	st.view = 'home'; const inv = hashCode(), saveOpts = () => { store.set('opts', opts); hint.textContent = modeHint(); };
	const modeHint = () => opts.full ? 'Configuri tutto: mosse, abilità, strumento, natura, EV e teratipo.' : 'Ricevi set già pronti e, se vuoi, cambi solo le mosse.';
	const name = h('input', { id: 'name', maxLength: 16, placeholder: 'Il tuo nome', autocomplete: 'nickname', value: store.get('name', ''), oninput: e => store.set('name', e.target.value.trim()) });
	const code = h('input', { placeholder: 'Codice', maxLength: 5, 'aria-label': 'Codice della stanza', autocomplete: 'off', autocapitalize: 'characters' });
	const hint = h('p.hint', null, modeHint());
	const make = cpu => net.send({ t: 'create', opts, cpu, name: myName() });
	const enter = c => { if (!/^[A-Z0-9]{5}$/.test(c)) return toast('Il codice ha 5 caratteri.'); st.code = c; net.send({ t: 'join', code: c, name: myName() }); };
	app.replaceChildren(h('main.home', null,
		h('header.logo', null, h('div.ball'), h('h1', null, 'PokéArena'), h('button.gear', { 'aria-label': 'Impostazioni', onclick: () => modal(h('div.insp', null, h('h2', null, 'Impostazioni'), settingsUI())) }, '⚙')),
		h('label.namef', { htmlFor: 'name' }, h('span', null, 'Allenatore'), name),
		inv ? h('section.card.inv', null, h('p', null, 'Sei stato sfidato! Stanza ', h('b', null, inv)), h('button.btn.red.wide', { onclick: () => enter(inv) }, 'Accetta la sfida'), h('button.btn.ghost.wide', { onclick: () => { history.replaceState(null, '', location.pathname); home(); } }, 'No, crea la mia lotta')) : [
			h('section.card', null, h('h2', null, 'Nuova lotta'),
				seg('Formato', opts, 'double', [[false, 'Singolo'], [true, 'Doppio']], saveOpts), seg('Leggendari', opts, 'legends', [[true, 'Ammessi'], [false, 'Esclusi']], saveOpts),
				seg('Squadra', opts, 'full', [[false, 'Rapida'], [true, 'Completa']], saveOpts), hint,
				seg('Massimo', opts, 'size', [1, 2, 3, 4, 5, 6].map(n => [n, n]), saveOpts),
				h('div.go', null, h('button.btn.red', { onclick: () => make(false) }, 'Sfida un amico'), h('button.btn.blue', { onclick: () => make(true) }, 'Contro la CPU'))),
			h('form.card.join', { onsubmit: e => { e.preventDefault(); enter(code.value.trim().toUpperCase()); } }, h('span', null, 'Hai un codice?'), code, h('button.btn', null, 'Entra'))],
		h('footer.legal', null, 'Progetto amatoriale non ufficiale, senza scopo di lucro. Motore e sprite: Pokémon Showdown. Nomi: PokéAPI. Pokémon è un marchio di Nintendo, Creatures e GAME FREAK.')));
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
			h('div.rules', null, [o.double ? 'Doppio' : 'Singolo', o.legends ? 'Leggendari sì' : 'Niente leggendari', o.full ? 'Squadra completa' : 'Squadra rapida', `Max ${o.size}`].map(x => h('span', null, x))),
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
	noroom(m) { const had = st.view !== 'home'; reset(); home(); toast(had ? 'La stanza non esiste più: il server potrebbe essersi riavviato.' : m.m); },
};
addEventListener('hashchange', () => { const c = hashCode(); if (c && c !== st.code && st.view === 'home') home(); });
Promise.all([dexReady, setsReady, document.fonts.load('16px Jersey').catch(() => {})]).then(() => {
	const c = hashCode(); if (c && c === store.get('last', '')) st.code = c;
	if (!st.code) home();
	net.start(m => on[m.t]?.(m), () => st.code ? joinMsg() : null);
}).catch(e => { console.error(e); app.replaceChildren(h('div.boot', null, h('p', null, 'Non riesco a caricare i dati di gioco.'), h('button.btn.red', { onclick: () => location.reload() }, 'Riprova'))); });
