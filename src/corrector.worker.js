/* Ortografía rioplatense y rimas, en segundo plano para no trabar la escritura. */
import nspell from 'nspell';
import aff from './dic/es-ar.aff?raw';
import dic from './dic/es-ar.dic?raw';
import * as metrica from 'metrica-verso';
import { propias, conocida } from './lexico.js';

const s = nspell({ aff, dic }); propias.forEach((w) => s.add(w));
let mias = new Set();
const bien = (w) => conocida(w, (x) => s.correct(x), mias);
let rimas = null;
function clave(w) { try { const u = metrica.analyze(w).ultimaPalabra; return u && { c: u.rimaConsonante, a: u.rimaAsonante, n: u.silabas.length }; } catch { return null; } }
function armarRimas() {
  rimas = []; for (const l of dic.split('\n').slice(1)) { const w = l.split(/[/\t ]/)[0]; if (/^[a-záéíóúüñ]{3,14}$/.test(w)) rimas.push(w); }
}
/* Qué palabras riman entre sí: los finales de verso, y las de adentro que riman del todo con un final cercano. */
const claves = new Map(), cl = (w) => { const k = w.toLowerCase(); if (!claves.has(k)) claves.set(k, clave(k)); return claves.get(k); };
function rimasDe(ls) {
  const V = []; ls.forEach((t, n) => { if (/^\s*\[.*\]\s*$/.test(t)) return; const ws = [...t.matchAll(/[\p{L}]+/gu)].map((m) => ({ w: m[0].toLowerCase(), i: m.index, f: m.index + m[0].length, k: cl(m[0]) })).filter((x) => x.k); if (ws.length) V.push({ n, ws, fin: ws.at(-1) }); });
  const color = new Map(), r = ls.map(() => []), dar = (n, x, g, m) => { if (!color.has(g)) color.set(g, color.size); r[n].push([x.i, x.f, color.get(g) % 7, m]); };
  V.forEach((v, a) => { const cerca = V.slice(Math.max(0, a - 8), a + 9).filter((u) => u !== v && u.fin.w !== v.fin.w), k = v.fin.k; if (k.c.length > 1 && cerca.some((u) => u.fin.k.c === k.c)) dar(v.n, v.fin, 'c' + k.c, 0); else if (k.a.length > 1 && cerca.some((u) => u.fin.k.a === k.a)) dar(v.n, v.fin, 'a' + k.a, 1); });
  V.forEach((v, a) => { const fines = V.slice(Math.max(0, a - 3), a + 4); for (const x of v.ws) if (x !== v.fin && x.w.length > 3 && x.k.c.length > 2 && fines.some((u) => u.fin.k.c === x.k.c && u.fin.w !== x.w)) { dar(v.n, x, 'c' + x.k.c, 0); for (const u of fines) if (u.fin.k.c === x.k.c && !r[u.n].some((q) => q[0] === u.fin.i)) dar(u.n, u.fin, 'c' + x.k.c, 0); } });
  return r;
}
onmessage = ({ data: d }) => {
  if (d.dicc) { mias = new Set(d.dicc.map((w) => w.toLowerCase())); return; }
  let r = null;
  if (d.revisar) r = d.revisar.map((t) => {
    const f = [];
    for (const m of t.matchAll(/[\p{L}]+(?:['’][\p{L}]+)*/gu)) {
      const w = m[0], ini = m.index; if (w.length < 2 || /\d/.test(t[ini - 1] || '') || /[@#/\\.]/.test(t[ini - 1] || '') && /\S/.test(t[ini - 2] || ' ')) continue;
      if (bien(w)) continue;
      const comienzo = !t.slice(0, ini).trim() || /[.!?…:]["”»)]*\s*[¿¡"“«(]*$/.test(t.slice(0, ini)) || /^[\s¿¡"“«(—-]*$/.test(t.slice(0, ini));
      if (/^\p{Lu}/u.test(w) && !comienzo && w !== w.toUpperCase()) continue;
      f.push([ini, ini + w.length]);
    }
    return f;
  });
  if (d.sugerir) { const w = d.sugerir, x = s.suggest(w.toLowerCase()).filter((y) => y !== w).slice(0, 6), M = /^\p{Lu}/u.test(w); const sin = (z) => z.normalize('NFD').replace(/[\u0300\u0301]/g, '').normalize('NFC'); x.sort((a, b) => (sin(b) === sin(w.toLowerCase())) - (sin(a) === sin(w.toLowerCase()))); r = x.map((y) => (M ? y[0].toUpperCase() + y.slice(1) : y)); }
  if (d.rimar) {
    if (!rimas) armarRimas(); const k = clave(d.rimar), ult = k && (d.asonante ? null : k.c.slice(-2)); r = { palabras: [], clave: k };
    if (k) for (const w of rimas) { if (w === d.rimar.toLowerCase() || (ult && !w.endsWith(ult))) continue; const q = clave(w); if (q && (d.asonante ? q.a === k.a && q.c !== k.c : q.c === k.c)) { r.palabras.push([w, q.n]); if (r.palabras.length > 260) break; } }
  }
  if (d.silabas) r = d.silabas.map((v) => { try { return v.trim() ? metrica.analyze(v.replace(/[^\p{L}\s]/gu, ' ').trim()).metricaSilabas : 0; } catch { return 0; } });
  if (d.rimas) r = rimasDe(d.rimas);
  if (d.ritmo) r = d.ritmo.map((v) => [...v.matchAll(/([\p{L}]+)([^\p{L}]*)/gu)].map(([, w, resto]) => { let u = null; try { u = metrica.analyze(w).ultimaPalabra; } catch {} return { w, s: u?.silabas?.length ? u.silabas : [w], t: u?.tonica || 1, pausa: /[.!?…]/.test(resto) ? 2 : /[,;:—–]/.test(resto) ? 1 : 0 }; }));
  postMessage({ id: d.id, r });
};
