// Versi dei Pokémon e piccoli effetti sintetizzati.
import { CDN, settings } from './data.js';
let ctx;
addEventListener('pointerdown', () => { if (!ctx) try { ctx = new AudioContext(); } catch {} ctx?.resume(); }, { capture: true });
export function cry(sp, fainted) {
	if (!settings.sound || !ctx) return;
	const play = (s, next) => { const a = new Audio(`${CDN}/audio/cries/${s}.mp3`); a.volume = .22; if (fainted) { a.preservesPitch = false; a.playbackRate = .75; } a.onerror = () => next?.(); a.play().catch(() => {}); };
	play(sp.s, sp.s.includes('-') ? () => play(sp.s.split('-')[0]) : null);
}
function tone(f0, f1, dur, type = 'square', vol = .05, delay = 0) {
	const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
	o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
	g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
	o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur);
}
let nb;
function noise(dur, freq, vol) {
	if (!nb) { nb = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
	const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
	s.buffer = nb; f.type = 'lowpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(120, t + dur);
	g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(ctx.destination); s.start(t); s.stop(t + dur);
}
const FX = {
	tap: () => tone(880, 990, .05, 'square', .025), hit: () => noise(.18, 1800, .22), weak: () => noise(.12, 700, .16),
	super: () => { noise(.3, 4200, .32); tone(220, 60, .25, 'square', .06); }, faint: () => tone(420, 60, .55, 'triangle', .1),
	up: () => [0, 1, 2].forEach(i => tone(440 + i * 160, 620 + i * 160, .1, 'square', .03, i * .07)), down: () => [0, 1, 2].forEach(i => tone(620 - i * 130, 420 - i * 120, .1, 'square', .03, i * .07)),
	heal: () => [523, 659, 784].forEach((f, i) => tone(f, f * 1.01, .14, 'triangle', .07, i * .08)), send: () => { noise(.12, 5000, .1); tone(300, 900, .16, 'square', .03); },
	mega: () => { tone(110, 1400, .7, 'sawtooth', .04); noise(.7, 6000, .12); }, status: () => tone(300, 180, .22, 'sawtooth', .035),
	win: () => [523, 523, 523, 698, 880, 784, 880, 1046].forEach((f, i) => tone(f, f, .16, 'square', .04, i * .13)), lose: () => [440, 392, 349, 294].forEach((f, i) => tone(f, f * .98, .28, 'triangle', .07, i * .22)),
};
export function sfx(n) { if (settings.sound && ctx) try { FX[n]?.(); } catch {} }
