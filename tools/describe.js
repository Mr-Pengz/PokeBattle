// Descrizione italiana di una mossa ricavata dai suoi dati; null se l'effetto è troppo particolare.
'use strict';
const ST = { brn: 'scottare', par: 'paralizzare', psn: 'avvelenare', tox: 'iperavvelenare', slp: 'addormentare', frz: 'congelare' };
const SN = { atk: 'Attacco', def: 'Difesa', spa: 'Att. Speciale', spd: 'Dif. Speciale', spe: 'Velocità', accuracy: 'precisione', evasion: 'elusione' };
const VOL = { confusion: 'confondere il bersaglio', flinch: 'far tentennare il bersaglio' };
const W = { RainDance: 'Fa piovere per 5 turni', sunnyday: 'Intensifica il sole per 5 turni', Sandstorm: 'Scatena una tempesta di sabbia per 5 turni', snowscape: 'Fa nevicare per 5 turni', hail: 'Fa nevicare per 5 turni' };
const boosts = b => { const g = {}; for (const k in b) (g[b[k]] ||= []).push(SN[k]); return Object.entries(g).map(([n, l]) => `${n > 0 ? '+' + n : '−' + -n} ${l.join(' e ')}`).join(', '); };
module.exports = function describe(m) {
	const p = [], fn = Object.keys(m).filter(k => typeof m[k] === 'function' && !/^(toString|onTryHit|onPrepareHit|onHitSide)$/.test(k));
	if (fn.length || m.self?.onHit || m.condition && !m.flags.charge && !m.sideCondition && !m.weather && !m.terrain) return null;
	if (/^no additional effect/i.test(m.shortDesc)) return 'Nessun effetto aggiuntivo.';
	if (m.ohko) return 'Manda KO il bersaglio con un colpo solo, se va a segno.';
	if (m.damage === 'level') p.push('Infligge danni pari al livello di chi la usa');
	if (m.priority > 0) p.push('Colpisce per prima'); if (m.priority < 0) p.push('Agisce per ultima');
	if (m.multihit) p.push(Array.isArray(m.multihit) ? `Colpisce da ${m.multihit[0]} a ${m.multihit[1]} volte` : `Colpisce ${m.multihit} volte`);
	if (m.willCrit) p.push('Brutto colpo garantito'); else if (m.critRatio > 1) p.push('Brutto colpo più probabile');
	if (m.status) p.push(`Serve ad ${ST[m.status]} il bersaglio`.replace('ad scottare', 'a scottare').replace('ad paralizzare', 'a paralizzare').replace('ad congelare', 'a congelare'));
	if (VOL[m.volatileStatus]) p.push(`Serve a ${VOL[m.volatileStatus]}`); else if (m.volatileStatus === 'partiallytrapped') p.push('Intrappola e ferisce il bersaglio per 4-5 turni'); else if (m.volatileStatus) return null;
	if (m.boosts) p.push(`${boosts(m.boosts)} ${m.target === 'self' ? 'a chi la usa' : 'al bersaglio'}`);
	const self = { ...m.self?.boosts, ...m.selfBoost?.boosts }; if (Object.keys(self).length) p.push(`${boosts(self)} a chi la usa`);
	for (const s of m.secondaries || []) {
		if (s.onHit) return null; const c = s.chance ? `${s.chance}%: ` : '';
		if (s.status) p.push(`${c}può ${ST[s.status]}`); if (VOL[s.volatileStatus]) p.push(`${c}può ${VOL[s.volatileStatus]}`); if (s.boosts) p.push(`${c}${boosts(s.boosts)} al bersaglio`); if (s.self?.boosts) p.push(`${c}${boosts(s.self.boosts)} a chi la usa`);
	}
	if (m.drain) p.push(`Recupera il ${Math.round(m.drain[0] / m.drain[1] * 100)}% del danno inflitto`);
	if (m.recoil) p.push(`Contraccolpo del ${Math.round(m.recoil[0] / m.recoil[1] * 100)}% del danno`);
	if (m.heal) p.push(`Recupera il ${Math.round(m.heal[0] / m.heal[1] * 100)}% dei PS`);
	if (m.selfSwitch === true) p.push('Poi chi la usa viene sostituito'); if (m.forceSwitch) p.push('Costringe il bersaglio a essere sostituito');
	if (m.selfdestruct) p.push('Chi la usa va KO'); if (m.flags.recharge) p.push('Il turno dopo bisogna riposare'); if (m.flags.charge) p.push('Si carica al primo turno e colpisce al secondo');
	if (m.weather) p.push(W[m.weather] || 'Cambia il meteo'); if (m.breaksProtect) p.push('Supera le protezioni'); if (m.ignoreDefensive) p.push('Ignora gli aumenti di difesa');
	const SIDE = { stealthrock: 'Rocce che feriscono chi entra in campo', spikes: 'Punte che feriscono chi entra in campo', toxicspikes: 'Punte che avvelenano chi entra in campo', stickyweb: 'Rete che riduce la Velocità di chi entra in campo', reflect: 'Dimezza i danni fisici per 5 turni', lightscreen: 'Dimezza i danni speciali per 5 turni', tailwind: 'Raddoppia la Velocità della squadra per 4 turni', safeguard: 'Protegge dai problemi di stato per 5 turni' };
	if (m.sideCondition) { if (!SIDE[m.sideCondition]) return null; p.push(SIDE[m.sideCondition]); }
	if (m.terrain || m.pseudoWeather || m.slotCondition || m.stealsBoosts || m.selfSwitch && m.selfSwitch !== true) return null;
	return p.length ? p.map((x, i) => i ? x : x[0].toUpperCase() + x.slice(1)).join('. ') + '.' : null;
};
