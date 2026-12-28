'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { rooms, Room, MAX_ROOMS, cleanName } = require('./rooms'), access = require('./access');
const PORT = +process.env.PORT || 3000, PUB = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; img-src 'self' https://play.pokemonshowdown.com data:; media-src https://play.pokemonshowdown.com; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'none'";

// File statici precompressi in memoria: nessun accesso al disco durante il gioco.
const files = new Map(), DEV = process.env.DEV === '1';
function load(dir) {
	for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, f.name);
		if (f.isDirectory()) load(p);
		else { const raw = fs.readFileSync(p); files.set('/' + path.relative(PUB, p).replace(/\\/g, '/'), { raw, gz: zlib.gzipSync(raw), br: DEV ? null : zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }), type: TYPES[path.extname(p)] || 'application/octet-stream', etag: '"' + crypto.createHash('sha1').update(raw).digest('base64url').slice(0, 16) + '"' }); }
	}
}
load(PUB);
const server = http.createServer((req, res) => {
	const url = req.url.split('?')[0];
	if (url === '/healthz') return res.end('ok');
	if (DEV) load(PUB);
	const f = files.get(url === '/' ? '/index.html' : url);
	if (!f || (req.method !== 'GET' && req.method !== 'HEAD')) { res.statusCode = f ? 405 : 404; return res.end('Non trovato'); }
	const h = { 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': CSP };
	if (req.headers['if-none-match'] === f.etag) { res.writeHead(304, h); return res.end(); }
	const ae = req.headers['accept-encoding'] || '';
	let body = f.raw;
	if (f.br && /\bbr\b/.test(ae)) { body = f.br; h['Content-Encoding'] = 'br'; } else if (/\bgzip\b/.test(ae)) { body = f.gz; h['Content-Encoding'] = 'gzip'; }
	h['Content-Length'] = body.length;
	res.writeHead(200, h); res.end(req.method === 'HEAD' ? undefined : body);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 1024, serverNoContextTakeover: true, clientNoContextTakeover: true },
	verifyClient: ({ origin, req }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } } });
const EMOTES = new Set(['👍', '😂', '😮', '😭', '😡', '🔥', '👋', 'GG']);
wss.on('connection', (ws, req) => {
	req.socket.setNoDelay(true);
	ws.alive = true; ws.budget = 30; ws.last = Date.now();
	const send = m => ws.readyState === 1 && ws.send(JSON.stringify(m));
	const enter = (room, m) => {
		if (ws.room && ws.room !== room) ws.room.leave(ws.slot);
		const back = room.slot(ws.token) >= 0, i = room.join(ws.token, m.name, ws);
		if (i < 0) return send({ t: 'noroom', m: 'La stanza è già al completo.' });
		if (!back) access.log(req, ws.token, ws.info, m.t === 'create' ? room.cpu ? 'Lotta contro CPU' : 'Crea stanza' : 'Entra in stanza', cleanName(m.name), room.code);
		if (room.state !== 'lobby') room.resume(i, m.bid, m.n | 0);
	};
	const H = {
		hello(m) { if (typeof m.token !== 'string' || !/^[\w-]{16,64}$/.test(m.token)) return ws.close(); const first = !ws.token; ws.token = m.token; ws.info = m.info; send({ t: 'hi' }); if (first && m.info?.first) access.log(req, ws.token, m.info, 'Apre il sito', m.info.name, ''); },
		create(m) { if (rooms.size >= MAX_ROOMS) return send({ t: 'err', m: 'Server pieno, riprova tra poco.' }); enter(new Room(m.opts && typeof m.opts === 'object' ? m.opts : {}, m.cpu), m); },
		join(m) { const r = rooms.get(String(m.code || '').toUpperCase()); if (!r) return send({ t: 'noroom', m: 'Stanza non trovata: potrebbe essere scaduta.' }); enter(r, m); },
	};
	const R = {
		ready: (r, i, m) => r.ready(i, m.team), unready: (r, i) => r.unready(i), choose: (r, i, m) => r.choose(i, m.c, m.rqid), undo: (r, i, m) => r.undo(i, m.rqid),
		forfeit: (r, i) => r.finish(1 - i), claim: (r, i) => r.claim(i), rematch: r => r.rematch(), leave: (r, i) => r.leave(i),
		emote: (r, i, m) => { const now = Date.now(); if (EMOTES.has(m.e) && now - (ws.lastEmote || 0) > 1200) { ws.lastEmote = now; r.send(1 - i, { t: 'emote', e: m.e }); } },
	};
	ws.on('message', data => {
		const now = Date.now(); ws.budget = Math.min(30, ws.budget + (now - ws.last) / 100); ws.last = now;
		if (--ws.budget < 0) return ws.close(1008);
		let m; try { m = JSON.parse(data); } catch { return; }
		if (!m || typeof m !== 'object') return;
		if (m.t === 'ping') return send({ t: 'pong' });
		try {
			if (m.t === 'hello') return H.hello(m);
			if (!ws.token) return;
			if (Object.hasOwn(H, m.t)) return H[m.t](m);
			if (Object.hasOwn(R, m.t) && ws.room) R[m.t](ws.room, ws.slot, m);
		} catch (e) { console.error(e); send({ t: 'err', m: 'Errore del server.' }); }
	});
	ws.on('pong', () => { ws.alive = true; });
	ws.on('close', () => ws.room?.drop(ws));
	ws.on('error', () => {});
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 25e3).unref();
server.listen(PORT, () => console.log(`PokéArena pronto su http://localhost:${PORT}`));
