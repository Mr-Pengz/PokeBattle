// Righe trasparenti sotto lo sprite in un PNG: serve per appoggiare gli sprite statici sulla pedana.
'use strict';
const zlib = require('zlib');
module.exports = function bottomPad(buf) {
	let o = 8, w, h, bd, ct, trns = null; const idat = [];
	while (o < buf.length) {
		const len = buf.readUInt32BE(o), type = buf.toString('latin1', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + len);
		if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); bd = d[8]; ct = d[9]; if (d[12]) return 0; }
		if (type === 'tRNS') trns = d;
		if (type === 'IDAT') idat.push(d);
		o += 12 + len;
	}
	const ch = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[ct], bpp = Math.max(1, ch * bd >> 3), stride = Math.ceil(w * ch * bd / 8), raw = zlib.inflateSync(Buffer.concat(idat));
	let prev = Buffer.alloc(stride), last = -1;
	for (let y = 0, p = 0; y < h; y++) {
		const f = raw[p++], row = Buffer.from(raw.subarray(p, p + stride)); p += stride;
		for (let i = 0; i < stride; i++) {
			const a = i >= bpp ? row[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
			let v = 0;
			if (f === 1) v = a; else if (f === 2) v = b; else if (f === 3) v = a + b >> 1; else if (f === 4) { const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c); v = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
			row[i] = row[i] + v & 255;
		}
		prev = row;
		for (let x = 0; x < w; x++) {
			let vis = true;
			if (ct === 3) { const bit = x * bd, idx = row[bit >> 3] >> (8 - bd - (bit & 7)) & (1 << bd) - 1; vis = !trns || idx >= trns.length || trns[idx] > 20; }
			else if (ct === 6 && bd === 8) vis = row[x * 4 + 3] > 20;
			else if (ct === 4 && bd === 8) vis = row[x * 2 + 1] > 20;
			if (vis) { last = y; break; }
		}
	}
	return last < 0 ? 0 : h - 1 - last;
};
