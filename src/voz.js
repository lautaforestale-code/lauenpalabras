/* La voz: dictar, grabar y pasar a texto. Donde el navegador no sabe dictar, se graba y lo escucha la IA. */
import { el, boton, aviso } from './ui.js';
import { hayIA, cabeza, mirar } from './ia.js';

const Reco = () => window.SpeechRecognition || window.webkitSpeechRecognition, androide = /Android/i.test(navigator.userAgent);
const cortes = (t) => t.replace(/[ ,.]*\b(nueva l[ií]nea|otro verso|punto y aparte)\b[ ,.]*/gi, '\n').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();
/* Los navegadores graban en formatos que la IA no siempre lee: se pasa a WAV liviano. */
export async function aWav(blob) {
  const x = new AudioContext(), b = await x.decodeAudioData(await blob.arrayBuffer()); x.close(); const n = Math.min(Math.ceil(b.duration * 16000), 16000 * 240), o = new OfflineAudioContext(1, Math.max(1, n), 16000), s = o.createBufferSource(); s.buffer = b; s.connect(o.destination); s.start();
  const d = (await o.startRendering()).getChannelData(0), v = new DataView(new ArrayBuffer(44 + d.length * 2)), t = (p, q) => [...q].forEach((c, i) => v.setUint8(p + i, c.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, d.length * 2, true);
  d.forEach((m, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, m)) * 32767, true)); return new Blob([v], { type: 'audio/wav' });
}
export const transcribir = async (blob) => (await mirar('Escribí exactamente lo que se dice en este audio, en español rioplatense, con puntuación simple. No agregues, no corrijas y no comentes nada. Si no se entiende ninguna palabra, respondé solo con un guion.', [await aWav(blob)])).trim().replace(/^-$/, '');
export async function limpiar(t) {
  const c = await cabeza(); if (!c) return null; const { text } = await c(`Esto lo dictó un escritor caminando. Sacá solo las muletillas ("eh", "este", "o sea", "digamos" cuando no dicen nada), las palabras repetidas por error y los arrepentimientos ("no, mejor..."), y poné la puntuación. Dejá sus palabras, su orden y su manera de hablar: no embellezcas, no resumas, no agregues. Respetá los saltos de línea. Respondé solo con el texto.\n<dictado>\n${t.slice(0, 12000)}\n</dictado>`); return text.trim().replace(/[ \t]*—[ \t]*/g, ', ');
}
export async function grabador() {
  if (!navigator.mediaDevices?.getUserMedia) { aviso('Este navegador no deja grabar desde acá.'); return null; } let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { aviso('Falta el permiso del micrófono.'); return null; }
  const r = new MediaRecorder(s), t = []; r.ondataavailable = (e) => t.push(e.data); r.start(400); return () => new Promise((f) => { r.onstop = () => { s.getTracks().forEach((x) => x.stop()); f(new Blob(t, { type: r.mimeType.split(';')[0] || 'audio/webm' })); }; r.stop(); });
}
/* Abre la tira de dictado. Devuelve el texto elegido, o null. */
let abierto = null;
export function dictar() {
  if (abierto) { abierto(); return Promise.resolve(null); }
  return new Promise(async (fin) => {
    let hecho = '', parcial = '', sigue = true, reco = null, parar = null, fallo = 0; const ver = el('p', { class: 'd-texto', 'aria-live': 'polite' }, 'Hablá. Te escucho.'), pie = el('div', { class: 'd-pie' }), caja = el('div', { class: 'dictado', role: 'dialog', 'aria-label': 'Dictado' }, el('i', { class: 'd-luz' }), ver, pie);
    const cerrar = (x) => { sigue = false; try { reco?.abort(); } catch {} caja.remove(); abierto = null; fin(x); }, muestra = () => { ver.textContent = cortes(hecho + ' ' + parcial) || 'Hablá. Te escucho.'; ver.scrollTop = 1e6; };
    async function terminar() {
      sigue = false; caja.classList.add('quieta'); let t = cortes(hecho + ' ' + parcial); try { reco?.stop(); } catch {}
      if (parar) { ver.textContent = 'Pasando tu voz a texto.'; pie.replaceChildren(boton('Cancelar', () => cerrar(null))); const b = await parar(); parar = null; try { t = cortes(await transcribir(b)); } catch (e) { aviso(e?.code === 'rate_limited' ? 'Se terminó el uso gratis de la IA por ahora.' : 'No pude pasar el audio a texto. Probá otra vez.'); return cerrar(null); } }
      if (!caja.isConnected) return; if (!t) { aviso('No escuché nada.'); return cerrar(null); }
      const op = el('div', { class: 'd-dos' }), una = (n, x) => el('button', { type: 'button', onclick: () => cerrar(x) }, el('strong', {}, n), el('span', {}, x)); op.append(una('Como lo dijiste', t)); ver.replaceWith(op); pie.replaceChildren(boton('Descartar', () => cerrar(null)));
      if (t.split(/\s+/).length < 4 || !(await hayIA().catch(() => false))) return; const e = el('p', { class: 'd-espera' }, 'Sacando las muletillas'); op.append(e); const l = await limpiar(t).catch(() => null); if (!caja.isConnected) return; e.remove(); if (l && l !== t) op.append(una('Limpio', l)); else op.append(el('p', { class: 'd-espera' }, l ? 'Ya estaba limpio.' : 'No pude limpiarlo ahora.'));
    }
    pie.append(boton('Descartar', () => cerrar(null)), boton('Terminar', terminar, { class: 'fuerte' })); document.body.append(caja); abierto = terminar; const R = Reco();
    if (R) {
      const arrancar = () => { reco = new R(); reco.lang = 'es-AR'; reco.continuous = !androide; reco.interimResults = true; reco.onresult = (e) => { parcial = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i][0].transcript.trim(); if (e.results[i].isFinal) hecho += ' ' + x; else parcial += ' ' + x; } muestra(); };
        reco.onerror = (e) => { if (e.error === 'no-speech' || e.error === 'aborted') return; fallo++; if (e.error === 'not-allowed') { aviso('Falta el permiso del micrófono.'); cerrar(null); } else if (fallo > 2) { aviso('El dictado se cortó.'); sigue = false; if (hecho) terminar(); else cerrar(null); } }; reco.onend = () => { if (sigue && caja.isConnected) { if (parcial) { hecho += parcial; parcial = ''; } setTimeout(() => sigue && arrancar(), 60); } }; try { reco.start(); } catch {} }; arrancar();
    } else if (await hayIA().catch(() => false)) { parar = await grabador(); if (!parar) return cerrar(null); if (!caja.isConnected) return void parar(); ver.textContent = 'Grabando. Cuando toques Terminar lo paso a texto.'; } else { aviso('Este navegador no sabe dictar. Conectá la IA en Ajustes y se lo dictás a ella.'); cerrar(null); }
  });
}
/* Que la pantalla no se apague mientras se lee. */
export async function despierta() { let w = null, viva = true; const f = async () => { if (!viva || document.hidden) return; try { w = await navigator.wakeLock?.request('screen'); } catch {} }; await f(); document.addEventListener('visibilitychange', f); return () => { viva = false; document.removeEventListener('visibilitychange', f); w?.release().catch(() => {}); }; }
export const toque = (n = 8) => { try { navigator.vibrate?.(n); } catch {} };
