// Registro degli accessi: CSV locale (separatore ";", si apre in Excel) e, se configurato, foglio Google.
// Non blocca mai il gioco: scritture asincrone e ogni errore viene solo segnalato in console.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const FILE = process.env.ACCESS_FILE || path.join(__dirname, '..', 'logs', 'accessi.csv'), URL_ = process.env.ACCESS_SHEET_URL || '';
const HEAD = ['Data', 'Ora', 'Evento', 'Nome', 'ID browser', 'Dispositivo', 'Sistema', 'Browser', 'Schermo', 'IP', 'Paese', 'Fuso orario', 'Lingua', 'Stanza'];
const SHEET = /^https:\/\/script\.google\.com\//.test(URL_) ? URL_ : '';
if (URL_ && !SHEET) console.warn('ACCESS_SHEET_URL non valido: deve iniziare con https://script.google.com/');
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome', dateStyle: 'short' }), hour = new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', timeStyle: 'medium' });
// Testo su una riga, corto e mai interpretabile come formula dal foglio di calcolo.
const clean = v => { const s = String(v ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 60); return /^[=+\-@]/.test(s) ? "'" + s : s; };

// Dietro il proxy di Render l'indirizzo vero sta nelle intestazioni; altrove non sono affidabili.
function address(req) {
	const h = req.headers, ip = process.env.RENDER ? h['cf-connecting-ip'] || String(h['x-forwarded-for'] || '').split(',')[0].trim() : '';
	return { ip: (ip || req.socket.remoteAddress || '').replace(/^::ffff:/, ''), country: process.env.RENDER ? h['cf-ipcountry'] : '' };
}
function device(ua, i) {
	const m = (re, k = 1) => (re.exec(ua) || [])[k] || '';
	const os = /iPhone|iPad/.test(ua) ? 'iOS ' + m(/OS ([\d_]+)/).replace(/_/g, '.') : /Android/.test(ua) ? 'Android ' + (parseInt(i.osv) || m(/Android ([\d.]+)/)) : /Windows/.test(ua) ? 'Windows' + (parseInt(i.osv) >= 13 ? ' 11' : '') : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : '';
	const br = [['Samsung Internet', /SamsungBrowser\/(\d+)/], ['Edge', /Edg\w*\/(\d+)/], ['Opera', /OPR\/(\d+)/], ['Instagram', /Instagram ([\d]+)/], ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/], ['Chrome', /(?:Chrome|CriOS)\/(\d+)/], ['Safari', /Version\/(\d+).*Safari/]].find(x => x[1].test(ua));
	const model = i.model || m(/Android [\d.]+; ([^;)]+)/).replace(/ Build.*/, '').replace(/^K$/, '');
	return [/iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : model || (/Mobile|Android/.test(ua) ? 'Telefono' : 'Computer'), os.trim(), br ? `${br[0]} ${m(br[1])}` : ''];
}
const queue = []; let sending = false, writing = Promise.resolve(), warned = false;
async function flush() {
	if (sending || !queue.length) return;
	sending = true; const rows = queue.slice(0, 50); let ok = false;
	try {
		const r = await fetch(SHEET, { method: 'POST', body: JSON.stringify({ head: HEAD, rows }), signal: AbortSignal.timeout(15e3) }), t = await r.text();
		ok = t.trim() === 'ok'; if (!ok && !warned) console.warn('Foglio Google: risposta inattesa, controlla la distribuzione dello script', r.status);
	} catch (e) { if (!warned) console.warn('Foglio Google non raggiungibile:', e.message); }
	warned = !ok; sending = false;
	if (ok) { queue.splice(0, rows.length); if (queue.length) flush(); } else setTimeout(flush, 30e3).unref();
}
function write(row) {
	const line = r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(';') + '\r\n';
	writing = writing.then(async () => {
		await fs.promises.mkdir(path.dirname(FILE), { recursive: true });
		const isNew = !await fs.promises.stat(FILE).catch(() => null);
		await fs.promises.appendFile(FILE, (isNew ? '\ufeff' + line(HEAD) : '') + line(row));
	}).catch(e => console.warn('Registro accessi:', e.message));
	if (SHEET && queue.length < 500) { queue.push(row); flush(); }
	return writing;
}
const seen = new Map(); // al massimo 30 righe al minuto per indirizzo
setInterval(() => seen.clear(), 60e3).unref();
function log(req, token, info, event, name, room) {
	const i = info && typeof info === 'object' ? info : {}, { ip, country } = address(req), n = (seen.get(ip) || 0) + 1;
	seen.set(ip, n); if (n > 30) return;
	const now = new Date(), id = crypto.createHash('sha256').update(token).digest('hex').slice(0, 8); // mai il token: vale come chiave della partita
	return write([day.format(now), hour.format(now), event, name, id, ...device(String(req.headers['user-agent'] || '').slice(0, 400), { model: clean(i.model), osv: clean(i.osv) }), i.scr, ip, country, i.tz, i.lang, room].map(clean));
}
module.exports = { log, device, clean };
