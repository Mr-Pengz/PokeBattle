'use strict';
const out = module.exports = {};
for (const l of require('fs').readFileSync(require('path').join(__dirname, 'moves-it.txt'), 'utf8').split(/\r?\n/)) {
	if (!l || l[0] === '#') continue;
	const [ids, text] = l.split('|'); for (const id of ids.split(' ')) out[id] = text;
}
