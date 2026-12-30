'use strict';
const crypto = require('crypto');
const { Battle, extractChannelMessages } = require('pokemon-showdown/dist/sim/battle');
const { buildTeam, randomTeam, bst, TeamError } = require('./teams');
const ai = require('./ai');
const { cleanRules } = require('../public/js/rules.js');

const FORMAT = { s: 'gen9nationaldexag@@@Species Clause,Sleep Clause Mod', d: 'gen9nationaldexdoublesubers' };
const FIELDS = [...['raindance', 'sunnyday', 'sandstorm', 'snowscape'].map(x => ['weather', x]), ...['electricterrain', 'grassyterrain', 'mistyterrain', 'psychicterrain'].map(x => ['terrain', x]), ['pseudo', 'trickroom']];
const OFFLINE_CLAIM = 60e3, IDLE_CLAIM = 150e3, EMPTY_TTL = 15 * 60e3, MAX_ROOMS = 300;
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rooms = new Map();
const cleanName = n => String(n || '').replace(/[^\p{L}\p{N} _.!-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Allenatore';

class Room {
	constructor(opts, cpu) {
		do this.code = Array.from({ length: 5 }, () => ALPHA[crypto.randomInt(ALPHA.length)]).join(''); while (rooms.has(this.code));
		this.opts = { double: !!opts.double, ...cleanRules(opts), full: !!opts.full, size: Math.min(6, Math.max(opts.double ? 2 : 1, opts.size | 0 || 6)) };
		this.cpu = !!cpu; this.players = [null, null]; this.state = 'lobby'; this.battle = null; this.bid = 0; this.emptySince = Date.now();
		if (this.cpu) this.players[1] = { cpu: true, name: 'CPU', ready: true, wins: 0 };
		rooms.set(this.code, this);
	}
	slot(token) { return this.players.findIndex(p => p && !p.cpu && p.token === token); }
	send(i, msg) { const p = this.players[i]; if (p?.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(msg)); }
	info(i) {
		return { t: 'room', code: this.code, opts: this.opts, cpu: this.cpu, state: this.state, me: i, bid: this.bid,
			players: this.players.map(p => p && { name: p.name, ready: !!p.ready, on: !!(p.cpu || p.ws), wins: p.wins }) };
	}
	sync() { this.players.forEach((p, i) => this.send(i, this.info(i))); }
	join(token, name, ws) {
		let i = this.slot(token);
		if (i < 0) {
			i = this.players.indexOf(null);
			if (i < 0 || this.state === 'battle') return -1;
			this.players[i] = { token, wins: 0 };
		}
		const p = this.players[i];
		if (p.ws && p.ws !== ws) { const old = p.ws; old.room = null; try { old.send('{"t":"replaced"}'); old.close(); } catch {} }
		let n = cleanName(name);
		const other = this.players[1 - i];
		if (this.state !== 'battle') p.name = other && other.name.toLowerCase() === n.toLowerCase() ? n.slice(0, 14) + ' 2' : n;
		p.ws = ws; p.offSince = 0; ws.room = this; ws.slot = i; this.emptySince = 0;
		this.sync();
		return i;
	}
	drop(ws) {
		const p = this.players[ws.slot];
		if (!p || p.ws !== ws) return;
		p.ws = null; p.offSince = Date.now(); if (this.state === 'lobby') p.ready = false;
		if (!this.players.some(q => q && q.ws)) this.emptySince = Date.now();
		this.sync();
	}
	leave(i) {
		if (this.state === 'battle') this.finish(1 - i);
		const p = this.players[i]; if (p?.ws) p.ws.room = null;
		this.players[i] = null;
		if (this.state === 'end') { this.state = 'lobby'; this.players.forEach(q => { if (q && !q.cpu) q.ready = false; }); }
		if (!this.players.some(q => q && !q.cpu)) return rooms.delete(this.code);
		if (!this.players.some(q => q && q.ws)) this.emptySince = Date.now();
		this.sync();
	}
	ready(i, team) {
		if (this.state === 'battle') return;
		if (this.state === 'end') this.toLobby();
		const p = this.players[i];
		try { p.team = buildTeam(team, this.opts); } catch (e) {
			if (!(e instanceof TeamError)) console.error(e);
			p.ready = false; this.sync();
			return this.send(i, { t: 'err', m: e instanceof TeamError ? e.message : 'Squadra non valida.' });
		}
		p.ready = true;
		if (this.cpu) {
			const avg = team.reduce((a, x) => a + bst(x.id), 0) / team.length;
			this.players[1].team = buildTeam(randomTeam(this.opts, team.length, avg), { ...this.opts, full: false });
		}
		if (this.players.every(q => q?.ready && (q.cpu || q.ws))) this.start(); else this.sync();
	}
	unready(i) { if (this.state === 'lobby') { this.players[i].ready = false; this.sync(); } }
	toLobby() { this.state = 'lobby'; this.battle = null; this.players.forEach(p => { if (p) p.ready = !!p.cpu; }); }
	rematch() { if (this.state === 'end') { this.toLobby(); this.sync(); } }

	start() {
		this.state = 'battle'; this.bid++; this.logs = [[], []]; this.reqs = [null, null]; this.rqid = 0; this.chosen = [false, false]; this.askedAt = Date.now(); this.ended = false; this.fieldDone = !this.opts.field;
		this.sync();
		const b = this.battle = new Battle({ formatid: (this.opts.double ? FORMAT.d : FORMAT.s) + (this.opts.tera ? '' : (this.opts.double ? '@@@' : ',') + 'Terastal Clause'), send: (t, d) => this.onSend(t, Array.isArray(d) ? d.join('\n') : d) });
		this.players.forEach((p, i) => b.setPlayer('p' + (i + 1), { name: p.name, team: p.team }));
		this.pump();
	}
	onSend(type, data) {
		if (type === 'update') {
			const ch = extractChannelMessages(data, [1, 2]);
			for (const i of [0, 1]) { const lines = ch[i + 1].filter(l => l && l !== '|' && !l.startsWith('|t:|')); this.out[i].push(...lines); }
		} else if (type === 'sideupdate') {
			const i = +data[1] - 1, body = data.slice(3);
			if (body.startsWith('|request|')) {
				const r = JSON.parse(body.slice(9)); r.rqid = ++this.rqid;
				this.reqs[i] = r; this.fresh[i] = true; this.chosen[i] = false; this.askedAt = Date.now();
			} else if (body.startsWith('|error|')) this.lastErr[i] = body.slice(7);
		} else if (type === 'end') this.ended = true;
	}
	// Esegue fn sul motore, poi invia a ciascun giocatore un unico pacchetto con righe nuove e richiesta.
	pump(fn) {
		this.out = [[], []]; this.fresh = [false, false]; this.lastErr = [null, null];
		const b = this.battle;
		try {
			if (fn) fn(b);
			if (!this.fieldDone && b.turn > 0 && !b.ended) this.randomField(b);
			b.sendUpdates();
			for (let guard = 0; this.cpu && !b.ended && guard < 50; guard++) {
				const side = b.sides[1];
				if (!side.requestState || side.isChoiceDone()) break;
				let c; try { c = ai.choose(b, side); } catch (e) { console.error('ai', e); c = 'default'; }
				if (!c) break;
				if (!b.choose('p2', c) && !b.choose('p2', 'default')) break;
				b.sendUpdates();
			}
		} catch (e) {
			console.error('Errore del motore', e); this.crashed = true;
			this.out.forEach(o => o.push('|tie')); this.ended = true;
		}
		if (this.ended && this.state === 'battle') {
			this.state = 'end';
			const w = this.players.findIndex(p => p && p.name === b.winner);
			if (w >= 0) this.players[w].wins++;
			this.players.forEach(p => { if (p) p.ready = !!p.cpu; });
		}
		for (const i of [0, 1]) {
			const from = this.logs[i].length; this.logs[i].push(...this.out[i]);
			if (this.ended) this.reqs[i] = null;
			if (this.out[i].length || this.fresh[i]) this.send(i, { t: 'b', bid: this.bid, from, lines: this.out[i], req: this.reqs[i], done: this.chosen[i] });
		}
		if (this.state === 'end') this.sync();
	}
	// Regola "campo casuale": un effetto a sorte per 5 turni, senza coprire quelli creati dalle abilità.
	randomField(b) {
		this.fieldDone = true;
		const l = FIELDS.filter(([k]) => !(k === 'weather' && b.field.weather) && !(k === 'terrain' && b.field.terrain)), [k, id] = l[crypto.randomInt(l.length)], src = b.sides[0].active[0];
		b.add('-message', 'Il campo di lotta si trasforma!');
		if (k === 'weather') b.field.setWeather(id, src, b.dex.moves.get(id)); else if (k === 'terrain') b.field.setTerrain(id, src, b.dex.moves.get(id)); else b.field.addPseudoWeather(id, src, b.dex.moves.get(id));
		const s = k === 'weather' ? b.field.weatherState : k === 'terrain' ? b.field.terrainState : b.field.pseudoWeather[id]; if (s?.duration) s.duration = 5; // lo strumento di un giocatore non deve allungarlo
	}
	choose(i, c, rqid) {
		if (this.state !== 'battle' || typeof c !== 'string' || c.length > 120 || !/^[a-z0-9 ,-]+$/.test(c)) return;
		const r = this.reqs[i];
		if (!r || r.wait || r.rqid !== rqid) return;
		let ok = false;
		this.chosen[i] = true;
		this.pump(b => { ok = b.choose('p' + (i + 1), c); if (!ok) this.chosen[i] = false; });
		if (!ok) return this.send(i, { t: 'badchoice', m: this.lastErr[i] || '', req: this.reqs[i] });
		if (!this.cpu && this.state === 'battle' && this.chosen[i]) this.send(1 - i, { t: 'oppdone' });
	}
	undo(i, rqid) {
		if (this.state !== 'battle' || this.reqs[i]?.rqid !== rqid || !this.chosen[i]) return;
		this.pump(b => b.undoChoice('p' + (i + 1)));
		if (this.lastErr[i]) return this.send(i, { t: 'err', m: 'Non puoi più cambiare scelta.' });
		this.chosen[i] = false;
		this.send(i, { t: 'undone', req: this.reqs[i] });
	}
	finish(winner) { if (this.state === 'battle') this.pump(b => { b.win('p' + (winner + 1)); }); }
	claim(i) {
		if (this.state !== 'battle' || this.cpu) return;
		const o = this.players[1 - i], now = Date.now();
		const r = this.reqs[1 - i], idle = r && !r.wait && !this.chosen[1 - i] && now - this.askedAt > IDLE_CLAIM;
		if ((!o.ws && now - o.offSince > OFFLINE_CLAIM) || idle) this.finish(i);
		else this.send(i, { t: 'err', m: 'Puoi reclamare la vittoria solo se l’avversario è offline da 1 minuto o fermo da 2 minuti e mezzo.' });
	}
	resume(i, bid, n) {
		if (!this.logs) return;
		const from = bid === this.bid && n > 0 && n <= this.logs[i].length ? n : 0;
		this.send(i, { t: 'b', bid: this.bid, from, lines: this.logs[i].slice(from), req: this.reqs[i], done: this.chosen[i], catchup: true });
	}
}
setInterval(() => { const now = Date.now(); for (const [c, r] of rooms) if (r.emptySince && now - r.emptySince > EMPTY_TTL) rooms.delete(c); }, 60e3).unref();
module.exports = { rooms, Room, MAX_ROOMS, cleanName };
