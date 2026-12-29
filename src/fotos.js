/* Fotos que se vuelven texto: el cuaderno escrito a mano, y revelar una foto para escribir desde ahí. */
import * as D from './datos.js';
import { el, boton, dialogo, aviso, elegirArchivo } from './ui.js';
import { mirar, hayIA, conectarIA } from './ia.js';
import { enWeb } from './nube.js';

const lista = async () => { if (enWeb) { aviso('Esto funciona en tu página web, no en la versión de Claude.'); return false; } if (await hayIA().catch(() => false)) return true; return conectarIA(); };
const parr = (t) => t.split('\n').map((l) => ({ type: 'paragraph', ...(l.trim() ? { content: [{ type: 'text', text: l }] } : {}) }));
const falla = (e) => aviso(e?.code === 'rate_limited' ? 'Se terminó el uso gratis de la IA por ahora. Probá en un rato.' : 'No pude mirar esa foto. Probá otra vez.');
export async function cuaderno(op) {
  if (!(await lista())) return; const fs = await elegirArchivo('image/*', true); if (!fs.length) return; aviso('Leyendo tu letra.');
  try {
    const fotos = []; for (const f of fs.slice(0, 4)) fotos.push(await D.achicar(f, 1800)); const t = (await mirar('Estas fotos son de un cuaderno escrito a mano, en español rioplatense. Transcribí todo el texto tal cual, respetando los saltos de línea y los versos, en el orden de las fotos. No corrijas, no completes y no comentes. Si una palabra no se lee, poné [?]. Lo tachado no va. Si no hay texto, respondé solo con un guion.', fotos)).trim();
    if (!t || t === '-') return aviso('No encontré texto en la foto.'); const r = await dialogo({ titulo: 'Esto leí', texto: t.includes('[?]') ? 'Donde dice [?] no llegué a entender la letra.' : 'Revisalo antes de guardar.', campos: [{ k: 't', nombre: 'Texto', tipo: 'area', filas: 12, valor: t }, { k: 'q', nombre: 'Guardarlo como', opciones: ['Poema', 'Relato', 'Libre', 'Idea'], valor: 'Poema' }], ok: 'Guardar', ancho: 620 }); if (!r?.t.trim()) return;
    const ar = []; for (const f of fotos) ar.push(await D.guardarArchivo(f, 'Cuaderno ' + D.hoy())); const x = r.t.trim(); op.abrir(D.crear({ tipo: r.q, proyecto: r.q === 'Idea' ? 'ideas' : D.ajustes.proyecto, texto: x, doc: { type: 'doc', content: [...parr(x), { type: 'paragraph' }, ...ar.map((a) => ({ type: 'imagen', attrs: { archivo: a.id } })), { type: 'paragraph' }] } }));
  } catch (e) { console.warn('cuaderno', e); falla(e); }
}
/* Revelar: la foto aparece de a poco y trae preguntas. Nunca trae versos. */
export function revelar(c, _p, op) {
  const lugar = el('div', { class: 'r-lugar' }), elegir = async () => {
    if (!(await lista())) return; const [f] = await elegirArchivo('image/*'); if (!f) return; const foto = await D.achicar(f, 1600), u = URL.createObjectURL(foto), im = el('img', { src: u, alt: 'Tu foto' }), der = el('div', { class: 'r-notas' }, el('p', { class: 't-ayuda' }, 'Revelando.')), ban = el('div', { class: 'r-bandeja' }, im); lugar.replaceChildren(ban, der);
    try {
      const r = await mirar(`Sos la compañera de escritura de ${D.espacio.nombre}, que escribe poemas, relatos y guiones en Buenos Aires. Mirá esta foto suya con atención, como quien revela en un cuarto oscuro. No describas lo obvio, no elogies, no escribas versos ni un texto por él. Si hay personas, no adivines quiénes son. Español rioplatense con voseo, sin rayas largas. Respondé solo este JSON:
{"detalle":"el detalle chico que casi no se ve y que más dice, en una frase","preguntas":["cuatro preguntas concretas sobre lo que se ve, cada una abre una historia distinta"],"falta":"una pregunta sobre lo que no está en la foto: quién la sacó, qué quedó afuera, qué pasó un minuto después","palabras":["seis palabras precisas que salen de la foto, no abstractas"]}`, [foto], true);
      if (!im.isConnected) return; ban.classList.add('lista'); const qs = [...(r.preguntas || []).slice(0, 5), r.falta].filter((x) => typeof x === 'string' && x.trim()); let guardada = null;
      const escribir = async (q) => { guardada ||= await D.guardarArchivo(foto, f.name || 'Foto'); op.abrir(D.crear({ tipo: 'Libre', proyecto: D.ajustes.proyecto, texto: q, doc: { type: 'doc', content: [{ type: 'imagen', attrs: { archivo: guardada.id } }, { type: 'blockquote', content: parr(q) }, { type: 'paragraph' }] } })); };
      der.replaceChildren(r.detalle ? el('p', { class: 'r-detalle' }, String(r.detalle)) : '', ...qs.map((q, i) => el('button', { type: 'button', class: 'r-pregunta' + (i === qs.length - 1 && r.falta ? ' falta-ahi' : ''), css: `--i:${i}`, onclick: () => escribir(q) }, q)), el('p', { class: 'r-palabras' }, (r.palabras || []).slice(0, 8).join(', ')), el('p', { class: 't-ayuda' }, 'Tocá una pregunta para escribir desde ahí.'), boton('Otra foto', elegir));
    } catch (e) { console.warn('revelar', e); der.replaceChildren(boton('Probar otra vez', elegir, { class: 'fuerte' })); ban.classList.add('lista'); falla(e); }
  };
  lugar.append(el('div', { class: 'r-inicio' }, el('p', {}, 'Elegí una foto tuya o sacá una ahora. Vuelve con preguntas para escribir desde lo que se ve, y desde lo que falta.'), boton('Elegir una foto', elegir, { class: 'fuerte' }))); c.append(lugar);
}
