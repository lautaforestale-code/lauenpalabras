/* Sonidos sintetizados: papel, tecla, lluvia. No usa archivos. Arranca siempre apagado. */
import { ajustes } from './datos.js';
let x, ruido, lluvia;
const ctx = () => { x ||= new AudioContext(); if (x.state === 'suspended') x.resume(); if (!ruido) { ruido = x.createBuffer(1, x.sampleRate * 2, x.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return x; };
function soplo(f, q, dur, vol, hacia = f) { const c = ctx(), s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = ruido; s.loop = true; b.type = 'bandpass'; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(hacia, t + dur); b.Q.value = q; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur); }
const si = (f) => (...a) => { if (ajustes.sonido) try { f(...a); } catch {} };
export const papel = si(() => { soplo(2600, .8, .32, .1, 900); setTimeout(() => soplo(4200, 1.2, .12, .05), 90); });
export const tecla = si(() => { soplo(1500 + Math.random() * 700, 3, .035, .07); soplo(220, 2, .05, .05); });
export const pegar = si(() => { soplo(320, 1.4, .09, .22); soplo(3200, 1, .1, .06); });
export function ambiente(v) { if (!v) { if (lluvia) { lluvia.g.gain.linearRampToValueAtTime(0, x.currentTime + 1); const l = lluvia; setTimeout(() => { l.s.stop(); l.s2.stop(); }, 1200); lluvia = null; } return; } if (lluvia) return; const c = ctx(), s = c.createBufferSource(), s2 = c.createBufferSource(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), g2 = c.createGain(); s.buffer = s2.buffer = ruido; s.loop = s2.loop = true; s2.playbackRate.value = .37; a.type = 'highpass'; a.frequency.value = 1400; b.type = 'lowpass'; b.frequency.value = 170; g2.gain.value = 1.9; g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(.05, c.currentTime + 2.5); s.connect(a).connect(g); s2.connect(b).connect(g2).connect(g); g.connect(c.destination); s.start(); s2.start(); lluvia = { s, s2, g }; }

/* Toca una lista de golpes {fuerte, d} y avisa en cada uno. Suena aunque los sonidos de la página estén apagados: lo pidió Lau. */
export function compas(ev, ms, ver, fin) {
  const c = ctx(), t0 = c.currentTime + .12, rel = []; let t = 0, viva = true; const g0 = c.createGain(); g0.connect(c.destination);
  for (const e of ev) { const en = t0 + t / 1000; if (e.nodo) { const o = c.createOscillator(), g = c.createGain(); o.type = e.fuerte ? 'sine' : 'triangle'; o.frequency.setValueAtTime(e.fuerte ? 170 : 420, en); if (e.fuerte) o.frequency.exponentialRampToValueAtTime(62, en + .11); g.gain.setValueAtTime(e.fuerte ? .55 : .1, en); g.gain.exponentialRampToValueAtTime(.0001, en + (e.fuerte ? .2 : .05)); o.connect(g).connect(g0); o.start(en); o.stop(en + .25); rel.push(setTimeout(() => viva && ver(e), 120 + t)); } t += ms * e.d; }
  rel.push(setTimeout(() => viva && fin(), 160 + t)); return () => { viva = false; rel.forEach(clearTimeout); g0.disconnect(); };
}
