// WebSocket con riconnessione automatica: alla riapertura chiede solo le righe di battaglia mancanti.
import { store } from './data.js';
let ws, tries = 0, timer, pongT, queue = [], ready = false, onmsg = () => {}, resume = () => null;
let token = store.get('token', null);
if (!token) { token = [...crypto.getRandomValues(new Uint8Array(18))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('token', token); }
// Dati tecnici che il browser espone senza permessi, per il registro degli accessi.
const info = { first: true, tz: Intl.DateTimeFormat().resolvedOptions().timeZone, lang: navigator.language, scr: `${screen.width}x${screen.height}` };
const infoReady = Promise.race([navigator.userAgentData?.getHighEntropyValues?.(['model', 'platformVersion']).then(v => { info.model = v.model; info.osv = v.platformVersion; }).catch(() => {}), new Promise(r => setTimeout(r, 300))]);
const bar = () => document.getElementById('netbar');
let barT;
function connect() {
	clearTimeout(timer); ready = false;
	const s = ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
	s.onopen = () => s.send(JSON.stringify({ t: 'hello', token, info: { ...info, name: store.get('name', '') } }));
	s.onmessage = e => {
		if (s !== ws) return;
		const m = JSON.parse(e.data);
		if (m.t === 'pong') { clearTimeout(pongT); return; }
		if (m.t === 'replaced') { s.onclose = null; ws = null; bar().textContent = 'Partita aperta in un’altra scheda. Ricarica per continuare qui.'; bar().hidden = false; return; }
		if (m.t === 'hi') {
			ready = true; tries = 0; info.first = false; clearTimeout(barT); bar().hidden = true;
			const r = resume(); if (r) s.send(JSON.stringify(r));
			for (const q of queue.splice(0)) s.send(q);
			return;
		}
		onmsg(m);
	};
	s.onclose = () => { if (s !== ws) return; ready = false; clearTimeout(pongT); clearTimeout(barT); barT = setTimeout(() => { if (!ready) bar().hidden = false; }, 900); timer = setTimeout(connect, Math.min(6000, 250 * 2 ** tries++)); };
}
function check() { if (!ws) return; if (!ready) { if (ws.readyState > 1) connect(); return; } ws.send('{"t":"ping"}'); clearTimeout(pongT); const s = ws; pongT = setTimeout(() => { if (s === ws) { s.onclose = null; s.close(); connect(); } }, 5000); }
setInterval(check, 20000);
addEventListener('online', check);
document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
export const net = {
	start(handler, resumeFn) { onmsg = handler; resume = resumeFn; infoReady.then(connect); },
	// keep=false: azioni di battaglia, che dopo una riconnessione vengono riproposte dall'interfaccia
	send(m, keep = true) { const d = JSON.stringify(m); if (ready) ws.send(d); else if (keep) queue.push(d); return ready; },
};
