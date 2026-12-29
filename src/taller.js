/* El taller: herramientas para trabajar un texto con las manos. Ninguna toca el original: lo que sale es siempre una pieza nueva. */
import Sortable from 'sortablejs';
import * as D from './datos.js';
import { el, boton, aviso, bajar, archivoSeguro, elegirArchivo, dialogo } from './ui.js';
import { papel } from './sonido.js';
import { CONSIGNAS } from './inspiracion.js';
import { FORMATOS, ESTILOS, pintarAfiche } from './afiches.js';
import { lienzo } from './texturas.js';
import { cajon, obsesiones, fanzine } from './taller2.js';
import { revelar } from './fotos.js';

export const MESAS = { tijera: ['Tijera', 'Cortá un texto en tiras, mezclalo con otros y armá uno nuevo.'], afiche: ['Afiche', 'Hacé un afiche con un fragmento, para guardar o compartir.'], frenar: ['Sin frenar', 'Escribí contra el reloj. Si parás, se apaga la luz.'], foto: ['Revelar', 'Una foto tuya vuelve con preguntas.'], obsesiones: ['Obsesiones', 'Las palabras a las que siempre volvés.'], cajon: ['Cajón', 'Todo lo que sacaste de tus textos, para reusar.'], fanzine: ['Fanzine', 'Armá un librito de ocho páginas con una sola hoja.'] };
/* Las que no trabajan sobre un texto en particular. */
export const SUELTAS = ['frenar', 'foto', 'obsesiones', 'cajon', 'fanzine'];
const S = { mesa: null, id: null, frag: '' };
const al = (l) => l[Math.random() * l.length | 0], mezclar = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const guardarNuevo = (texto, op, x = {}) => { const p = D.crear({ tipo: 'Poema', proyecto: D.piezas.get(S.id)?.proyecto || D.ajustes.proyecto, texto, ...x }); papel(); aviso('Guardado como texto nuevo.', 'Abrir', () => op.abrir(p)); return p; };
const textos = () => D.vivas((p) => D.esTexto(p) && D.palabras(p.texto || '') > 7).sort((a, b) => b.editada.localeCompare(a.editada));

/* ---------- Tijera ---------- */
function cortar(t, largo) {
  if (largo === 'verso') return t.split(/\n|(?<=[.!?…])\s+/).map((x) => x.trim()).filter(Boolean); if (largo === 'palabra') return t.split(/\s+/).map((x) => x.replace(/^[^\p{L}\d¿¡]+|[^\p{L}\d?!]+$/gu, '')).filter(Boolean); const max = largo === 'chico' ? 3 : 6, r = [];
  for (const f of t.split(/\n|(?<=[,.;:!?…])\s+/)) { const w = f.trim().split(/\s+/).filter(Boolean); while (w.length) { const n = w.length <= max + 1 ? w.length : Math.max(2, Math.round(max * (.6 + Math.random() * .4))); r.push(w.splice(0, n).join(' ')); } } return r;
}
/* Lo que hay en la mesa queda como estaba si te vas y volvés. */
let T = null;
function tijera(c, op) {
  const gr = D.ajustes.tijera; if (!T || T.de !== S.id) T = !T && gr?.de === S.id ? gr : { de: S.id, largo: 'medio', fuentes: [S.id], mesa: [], hoja: T?.hoja || [] };
  let toca = null, parte = false, n = 0; const pasado = [], mesa = el('div', { class: 't-mesa', 'aria-label': 'Tiras cortadas' }), hoja = el('div', { class: 't-hoja', 'aria-label': 'Tu texto nuevo' }), nota = el('p', { class: 't-ayuda', role: 'status' });
  const guardarMesa = () => D.ajustar('tijera', T, true), antes = () => { pasado.push(JSON.stringify([T.mesa, T.hoja])); if (pasado.length > 40) pasado.shift(); }, nueva = (t, k) => ({ id: D.nuevoId() + n++, t, k, g: +((Math.random() - .5) * 5).toFixed(1), f: Math.random() * 4 | 0 });
  const fuente = (id) => (id === '~cajon' ? D.vivas((x) => x.tipo === 'Recorte').map((x) => x.texto).join('\n') : D.piezas.get(id)?.texto || '');
  const cortarMesa = () => { antes(); const l = T.fuentes.flatMap((id, k) => { const t = cortar(fuente(id), T.largo), i = t.length > 60 ? Math.random() * (t.length - 60) | 0 : 0; return mezclar(t.slice(i, i + 60)).slice(0, Math.ceil(34 / T.fuentes.length)).map((x) => nueva(x, k)); }); T.mesa = mezclar(l); toca = null; ver(); };
  const pasar = (x, a, b) => { antes(); a.splice(a.indexOf(x), 1); b.push(x); papel(); };
  const tira = (x, enHoja) => boton(x.t, () => { if (enHoja) { toca = toca === x.id ? null : x.id; parte = false; } else pasar(x, T.mesa, T.hoja); ver(); }, { class: `tira f${x.f} p${x.k % 3}${toca === x.id ? ' toca' : ''}${x.aire ? ' aire' : ''}`, css: `--g:${x.g}deg`, data: { id: x.id }, 'aria-pressed': enHoja ? String(toca === x.id) : null });
  /* Lo que se le puede hacer a una tira que ya está en la hoja. */
  const mandos = (x) => { const i = T.hoja.indexOf(x), ws = x.t.split(/\s+/); if (parte) return el('div', { class: 't-partir', role: 'group', 'aria-label': 'Elegí por dónde cortar' }, ws.flatMap((w, j) => [j ? boton('✂', () => { antes(); T.hoja.splice(i, 1, { ...nueva(ws.slice(0, j).join(' '), x.k) }, { ...nueva(ws.slice(j).join(' '), x.k), aire: x.aire }); toca = null; parte = false; papel(); ver(); }, { 'aria-label': `Cortar antes de ${w}` }) : '', el('span', {}, w)]));
    return el('div', { class: 't-acciones' }, ws.length > 1 && boton('Cortarla', () => { parte = true; ver(); }), T.hoja[i + 1] && boton('Pegar con la de abajo', () => { antes(); const y = T.hoja[i + 1]; T.hoja.splice(i, 2, { ...x, t: x.t + ' ' + y.t, aire: y.aire }); papel(); ver(); }), boton(x.aire ? 'Sacar el aire' : 'Dejar aire abajo', () => { antes(); x.aire = !x.aire; ver(); }), boton('Cambiar las palabras', async () => { const r = await dialogo({ titulo: 'Cambiar la tira', campos: [{ k: 't', nombre: 'Lo que dice', valor: x.t }], ok: 'Cambiar' }); if (r?.t.trim()) { antes(); x.t = r.t.trim(); ver(); } }), boton('Devolver a la mesa', () => { pasar(x, T.hoja, T.mesa); x.aire = false; toca = null; ver(); })); };
  function ver() {
    mesa.replaceChildren(...(T.mesa.length ? T.mesa.map((x) => tira(x)) : [el('p', { class: 't-vacio' }, 'No quedan tiras. Cortá de nuevo.')])); hoja.replaceChildren(...(T.hoja.length ? T.hoja.flatMap((x) => [tira(x, true), toca === x.id ? mandos(x) : '']).filter(Boolean) : [el('p', { class: 't-vacio' }, 'Tocá una tira y viene para acá. También podés arrastrarla.')]));
    nota.textContent = T.hoja.length ? `${T.hoja.length} ${T.hoja.length === 1 ? 'verso' : 'versos'}. Tocá uno para cortarlo, pegarlo con otro o darle aire.` : ''; des.disabled = !pasado.length; for (const b of [gu, im, va]) b.disabled = !T.hoja.length; guardarMesa();
  }
  const mover = (e) => { const x = [...T.mesa, ...T.hoja].find((q) => q.id === e.item.dataset.id); if (!x) return; antes(); for (const l of [T.mesa, T.hoja]) { const i = l.indexOf(x); if (i >= 0) l.splice(i, 1); } const a = e.to === hoja ? T.hoja : T.mesa, orden = [...e.to.querySelectorAll('.tira')].map((q) => q.dataset.id); a.splice(Math.max(0, orden.indexOf(x.id)), 0, x); papel(); setTimeout(ver); };
  for (const q of [mesa, hoja]) new Sortable(q, { group: 'tijera', draggable: '.tira', animation: 160, delay: 120, delayOnTouchOnly: true, onEnd: mover });
  const texto = () => T.hoja.map((x) => x.t + (x.aire ? '\n' : '')).join('\n').trimEnd(), azarLos = () => { if (!T.mesa.length) return; antes(); const cant = Math.min(T.mesa.length, 5 + Math.random() * 4 | 0); for (let i = 0; i < cant; i++) { const x = T.mesa.splice(Math.random() * T.mesa.length | 0, 1)[0]; x.aire = i < cant - 1 && Math.random() < .22; T.hoja.push(x); } toca = null; papel(); ver(); };
  const des = boton('Deshacer', () => { const a = pasado.pop(); if (!a) return; [T.mesa, T.hoja] = JSON.parse(a); toca = null; ver(); }), gu = boton('Guardar como poema', () => { guardarNuevo(texto(), op); antes(); T.hoja = []; toca = null; ver(); }, { class: 'fuerte' }), im = boton('Bajar el collage', () => collage(T.hoja).toBlob((b) => sacar(b, 'Collage'))), va = boton('Vaciar la hoja', () => { antes(); T.mesa.push(...T.hoja.map((x) => ({ ...x, aire: false }))); T.hoja = []; toca = null; ver(); });
  const elegir = (i) => el('select', { 'aria-label': i === 1 ? 'Mezclar con otro texto' : 'Sumar un tercero', onchange: (e) => { const l = [S.id, i === 1 ? e.target.value : T.fuentes[1], i === 2 ? e.target.value : T.fuentes[2]].filter(Boolean); T.fuentes = [...new Set(l)]; cortarMesa(); armarSel(); } }, el('option', { value: '' }, i === 1 ? 'Mezclar con otro texto' : 'Y con otro más'), D.vivas((x) => x.tipo === 'Recorte').length ? el('option', { value: '~cajon', selected: T.fuentes[i] === '~cajon' }, 'El cajón de recortes') : '', textos().filter((p) => p.id !== S.id).map((p) => el('option', { value: p.id, selected: T.fuentes[i] === p.id }, D.nombreDe(p).slice(0, 40)))), sels = el('span', { class: 't-sels' }), armarSel = () => sels.replaceChildren(...[elegir(1), T.fuentes[1] && elegir(2)].filter(Boolean)); armarSel();
  c.append(el('div', { class: 't-mandos' }, el('select', { 'aria-label': 'Tamaño del corte', onchange: (e) => { T.largo = e.target.value; cortarMesa(); } }, [['medio', 'Corte mediano'], ['chico', 'Corte chico'], ['palabra', 'Palabra por palabra'], ['verso', 'Frases enteras']].map(([v, t]) => el('option', { value: v, selected: v === T.largo }, t))), sels, boton('Cortar de nuevo', cortarMesa), boton('Que decida el azar', azarLos)), el('div', { class: 't-dos' }, mesa, el('div', {}, hoja, nota, el('div', { class: 't-mandos' }, gu, des, im, va))));
  if (T.mesa.length) ver(); else { cortarMesa(); pasado.length = 0; ver(); }
}
/* El collage, como quedó en la mesa, en una imagen. */
function collage(l) {
  const W = 1080, letras = ['400 44px "Courier Prime", monospace', '400 46px "Literata Variable", Literata, serif', '400 42px "Alfa Slab One", serif', '400 42px "Cutive Mono", monospace'], papeles = ['#fffaf0', '#ffe07a', '#ffc4d8'], [, m] = lienzo(8, 8), filas = l.map((x) => { m.font = letras[x.f]; const r = []; let a = ''; for (const w of x.t.split(/\s+/)) { const b = a ? a + ' ' + w : w; if (a && m.measureText(b).width > W - 260) { r.push(a); a = w; } else a = b; } r.push(a); return { x, r, w: Math.max(...r.map((q) => m.measureText(q).width)) + 56, h: r.length * 60 + 34 }; }), H = Math.max(1080, filas.reduce((a, q) => a + q.h + 18 + (q.x.aire ? 60 : 0), 200)), [cv, g] = lienzo(W, H); g.fillStyle = '#2b1a17'; g.fillRect(0, 0, W, H); let y = (H - filas.reduce((a, q) => a + q.h + 18 + (q.x.aire ? 60 : 0), 0)) / 2;
  filas.forEach((q, i) => { g.save(); const corre = ((i * 37) % 5) * 22; g.translate(70 + corre + q.w / 2, y + q.h / 2); g.rotate(q.x.g * Math.PI / 260); g.shadowColor = '#0009'; g.shadowBlur = 18; g.shadowOffsetY = 8; g.fillStyle = papeles[q.x.k % 3]; g.beginPath(); g.moveTo(-q.w / 2, -q.h / 2 + 4); g.lineTo(q.w / 2, -q.h / 2 - 2); g.lineTo(q.w / 2 - 5, q.h / 2 - 3); g.lineTo(-q.w / 2 + 4, q.h / 2 + 2); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#1b1412'; g.font = letras[q.x.f]; g.textBaseline = 'middle'; q.r.forEach((t, k) => g.fillText(t, -q.w / 2 + 28, -q.h / 2 + 17 + 30 + k * 60)); g.restore(); y += q.h + 18 + (q.x.aire ? 60 : 0); }); return cv;
}
async function sacar(blob, nombre) { const f = new File([blob], archivoSeguro(nombre) + '.png', { type: 'image/png' }); if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } } bajar(blob, f.name); }

/* ---------- Afiche ---------- */
function afiche(c) {
  const p = D.piezas.get(S.id), est = p.texto.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean), corto = (t) => { const w = t.split(/(?<=\s)/); return w.length > 45 ? (t.match(/^[\s\S]{20,260}?[.!?…\n]/)?.[0] || w.slice(0, 40).join('')).trim() : t; }; const o = { texto: S.frag || corto(al(est) || p.texto), firma: D.firma(), formato: 'historia', estilo: 'calle', semilla: Date.now() % 99999, foto: null }; S.frag = '';
  const cv = el('canvas', { class: 't-afiche', role: 'img', 'aria-label': 'Afiche' }); let reloj; const ver = (t = 0) => { clearTimeout(reloj); reloj = setTimeout(() => pintarAfiche(cv, o).catch((e) => { console.warn(e); aviso('No pude dibujar ese afiche.'); }), t); };
  const area = el('textarea', { rows: 6, value: o.texto, 'aria-label': 'Texto del afiche', oninput: (e) => { o.texto = e.target.value; ver(250); } }), grupo = (k, l, n) => el('div', { class: 't-grupo', role: 'group', 'aria-label': n }, Object.entries(l).map(([v, t]) => boton(Array.isArray(t) ? t[0] : t, (e) => { o[k] = v; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', b === e.currentTarget); ver(); }, { 'aria-pressed': String(o[k] === v) })));
  const sinFoto = boton('Sacar la foto', () => { o.foto = null; sinFoto.hidden = true; ver(); }, { hidden: true });
  c.append(el('div', { class: 't-dos' }, el('div', { class: 't-lado' }, grupo('estilo', ESTILOS, 'Estilo'), grupo('formato', FORMATOS, 'Formato'), el('label', {}, 'Texto', area), est.length > 1 && boton('Otro fragmento', () => { area.value = o.texto = corto(al(est)); ver(); }), el('label', {}, 'Firma', el('input', { value: o.firma, oninput: (e) => { o.firma = e.target.value; ver(250); }, onchange: (e) => D.ajustar('firma', e.target.value) })), el('div', { class: 't-mandos' }, boton('Otra versión', () => { o.semilla = Math.random() * 1e6 | 0; ver(); }), boton('Poner una foto mía', async () => { const [f] = await elegirArchivo('image/*'); if (!f) return; try { o.foto = await createImageBitmap(await D.achicar(f, 2000)); sinFoto.hidden = false; ver(); } catch { aviso('No pude abrir esa foto.'); } }), sinFoto), boton('Guardar o compartir', () => cv.toBlob((b) => sacar(b, 'Afiche ' + D.nombreDe(p)), 'image/png'), { class: 'fuerte' })), cv)); ver(); return () => clearTimeout(reloj);
}

/* ---------- Sin frenar ---------- */
function frenar(c, op) {
  let min = 5, con = al(CONSIGNAS); const q = el('p', { class: 't-consigna' }, con);
  c.append(el('div', { class: 't-antes' }, el('h2', {}, 'Escribí sin levantar la mano'), el('p', {}, 'Mientras escribas, la lámpara queda prendida. Si parás, se va apagando hasta que no se ve nada. No se borra ni una palabra: vuelve apenas seguís.'), q, el('div', { class: 't-mandos' }, boton('Otra consigna', () => { q.textContent = con = al(CONSIGNAS); }), boton('Sin consigna', () => { q.textContent = con = ''; })), el('div', { class: 't-grupo', role: 'group', 'aria-label': 'Tiempo' }, [3, 5, 10, 20].map((m) => boton(m + ' minutos', (e) => { min = m; for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', b === e.currentTarget); }, { 'aria-pressed': String(m === min) }))), boton('Empezar', () => correr(min, con, op), { class: 'fuerte' })));
}
function correr(min, con, op) {
  let p = null, ultima = Date.now(), fin = Date.now() + min * 6e4, listo = false, raf, pend = null; const a = el('textarea', { 'aria-label': 'Escribí sin frenar', placeholder: 'Empezá', spellcheck: false }), t = el('span', { role: 'timer' }), caja = el('div', { class: 't-frenar', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Sin frenar' }, el('header', {}, el('span', { class: 't-con' }, con), t, boton('Terminar', () => cerrar())), a);
  const guardar = () => { clearTimeout(pend); pend = null; if (!a.value.trim()) return; const x = { texto: a.value, doc: null }; if (p) D.guardar(p, x, true); else p = D.crear({ tipo: 'Libre', proyecto: D.ajustes.proyecto, titulo: 'Sin frenar, ' + new Date().toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }), texto: a.value }); };
  a.oninput = () => { ultima = Date.now(); pend ??= setTimeout(guardar, 1200); }; a.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') cerrar(); };
  const paso = () => { const q = (Date.now() - ultima) / 1000, luz = listo || !a.value ? 1 : Math.max(0, Math.min(1, 1 - (q - 3) / 6)), f = Math.max(0, fin - Date.now()); caja.style.setProperty('--l', luz.toFixed(3)); t.textContent = listo ? 'Tiempo cumplido' : `${f / 6e4 | 0}:${String(Math.ceil(f / 1000) % 60).padStart(2, '0')}`; if (!f && !listo) { listo = true; caja.classList.add('listo'); aviso(`Listo: ${D.palabras(a.value)} palabras sin frenar. Podés seguir o terminar.`); } raf = setTimeout(paso, 120); };
  function cerrar() { clearTimeout(raf); guardar(); caja.remove(); document.removeEventListener('visibilitychange', guardar); if (p) { D.contarDia(D.palabras(p.texto)); aviso(`Guardado: ${D.palabras(p.texto)} palabras.`, 'Abrir', () => op.abrir(p)); } } document.addEventListener('visibilitychange', guardar);
  document.body.append(caja); a.focus(); paso();
}

const con = (f) => (c, op) => f(c, S.id, op), HACER = { tijera, afiche, frenar, foto: con(revelar), obsesiones: con(obsesiones), cajon: con(cajon), fanzine: con(fanzine) };
/* La vista: elegís texto y mesa. */
export function taller(c, arg, op) {
  if (arg) { S.mesa = MESAS[arg.mesa] ? arg.mesa : null; if (arg.id) S.id = arg.id; S.frag = arg.frag || ''; } const ts = textos(); if (!ts.some((p) => p.id === S.id)) S.id = (ts.find((p) => p.tipo !== 'Idea' && D.palabras(p.texto) > 30) || ts[0])?.id || null; let apagar = null, turno = 0;
  const cuerpo = el('div', { class: 't-cuerpo' }), sel = el('select', { 'aria-label': 'Texto para trabajar', onchange: (e) => { S.id = e.target.value; S.frag = ''; ver(); } }, ts.map((p) => el('option', { value: p.id, selected: p.id === S.id }, D.nombreDe(p).slice(0, 50)))), pest = el('div', { class: 't-pestanas', role: 'group', 'aria-label': 'Herramientas' }, Object.entries(MESAS).map(([k, [n]]) => boton(n, () => { S.mesa = k; ver(); }, { data: { m: k } })));
  async function ver() {
    const t = ++turno; apagar?.(); apagar = null; for (const b of pest.children) { b.setAttribute('aria-pressed', b.dataset.m === S.mesa); if (b.dataset.m === S.mesa) setTimeout(() => { pest.scrollLeft = b.offsetLeft - pest.offsetLeft - 60; }); } pest.hidden = !S.mesa; sel.hidden = !S.mesa || SUELTAS.includes(S.mesa) || !ts.length; const n = el('div', { class: 't-' + (S.mesa || 'inicio') + 'v' }); cuerpo.replaceChildren(n);
    if (!S.mesa) return void n.append(el('div', { class: 't-puertas' }, Object.entries(MESAS).map(([k, [m, d]]) => el('button', { type: 'button', class: 'tp-' + k, onclick: () => { S.mesa = k; ver(); } }, el('strong', {}, m), el('span', {}, d)))));
    if (!S.id && !SUELTAS.includes(S.mesa)) return void n.append(el('p', { class: 'nada' }, 'Para esto hace falta un texto. Escribí uno y volvé.')); const f = await HACER[S.mesa](n, op); if (t === turno) apagar = f; else f?.();
  }
  c.append(el('div', { class: 't-cab' }, pest, sel), cuerpo); ver(); return () => { turno++; apagar?.(); };
}
