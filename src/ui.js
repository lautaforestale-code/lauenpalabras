/* Ayudas chicas de interfaz: elementos, diálogos, avisos y menús. */
import { enWeb, guardarEnAparato } from './nube.js';
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'data') Object.assign(e.dataset, v); else if (k === 'css') e.style.cssText = v; else if (k in e && !k.startsWith('aria') && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...hijos.flat().filter((h) => h != null && h !== false)); return e;
}
export const boton = (texto, onclick, props = {}) => el('button', { type: 'button', onclick, ...props }, texto);

/* dialogo({titulo, texto, campos:[{k, nombre, tipo, valor, opciones}], ok}) devuelve los valores o null */
export function dialogo({ titulo, texto, campos = [], antes, ok = 'Listo', cancelar = 'Cancelar', cuerpo, ancho }) {
  return new Promise((fin) => {
    const d = el('dialog', { class: 'papel', 'aria-label': titulo, css: ancho ? `width:min(${ancho}px,94vw)` : '' }), f = el('form', { method: 'dialog' }); const ent = {};
    f.append(el('h2', {}, titulo)); if (texto) f.append(el('p', {}, texto)); if (antes) f.append(antes);
    for (const c of campos) {
      let e; if (c.opciones) e = el('select', {}, c.opciones.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v, selected: String(v) === String(c.valor) }, t); }));
      else if (c.tipo === 'area') e = el('textarea', { rows: c.filas || 4, value: c.valor || '' }); else if (c.tipo === 'si') e = el('input', { type: 'checkbox', checked: !!c.valor }); else e = el('input', { type: c.tipo || 'text', value: c.valor ?? '', placeholder: c.ayuda || '', step: c.paso || 'any', autocomplete: { email: 'email', password: 'current-password' }[c.tipo] || 'off' });
      ent[c.k] = e; f.append(el('label', { class: c.tipo === 'si' ? 'si' : '' }, c.tipo === 'si' ? [e, c.nombre] : [c.nombre, e]));
    }
    if (cuerpo) f.append(cuerpo);
    f.append(el('div', { class: 'pie-d' }, cancelar && boton(cancelar, () => d.close('')), ok && el('button', { value: 'ok', class: 'fuerte' }, ok)));
    d.append(f); document.body.append(d); d.onclose = () => { d.remove(); fin(d.returnValue === 'ok' ? Object.fromEntries(Object.entries(ent).map(([k, e]) => [k, e.type === 'checkbox' ? e.checked : e.type === 'number' ? +e.value : e.value])) : null); };
    d.onclick = (e) => { if (e.target === d) d.close(''); }; d.showModal(); (Object.values(ent)[0] || d.querySelector('.fuerte'))?.focus(); ent[campos[0]?.k]?.select?.();
  });
}
let reloj;
export function aviso(texto, accion, hacer) {
  $('#aviso')?.remove(); const a = el('div', { id: 'aviso', role: 'status' }, el('span', {}, texto), accion && boton(accion, () => { a.remove(); hacer(); })); document.body.append(a); clearTimeout(reloj); reloj = setTimeout(() => a.remove(), accion ? 9000 : 4200);
}
/* Menú flotante: items [{n, a, h, on, no}] o '-' */
export function menu(x, y, items, cab) {
  $('.menu')?.remove(); const m = el('div', { class: 'menu', role: 'menu' }); if (cab) m.append(el('div', { class: 'cab' }, cab));
  for (const it of items.filter(Boolean)) {
    if (it === '-') { m.append(el('hr')); continue; }
    m.append(el('button', { type: 'button', role: 'menuitem', disabled: it.no?.(), class: (it.on?.() ? 'puesto ' : '') + (it.fuerte ? 'fuerte' : ''), onclick: () => { cerrar(); it.h(); } }, it.color && el('i', { class: 'muestra', css: `background:${it.color}` }), el('span', {}, it.n), it.a && el('kbd', {}, it.a)));
  }
  document.body.append(m); const r = m.getBoundingClientRect(); m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px'; m.style.top = (y + r.height > innerHeight - 8 ? Math.max(8, y - r.height) : y) + 'px';
  const fuera = (e) => { if (!m.contains(e.target)) cerrar(); }, tecla = (e) => { const bs = [...m.querySelectorAll('button:not(:disabled)')], i = bs.indexOf(document.activeElement); if (e.key === 'Escape') { e.stopPropagation(); cerrar(); } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); bs[(i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length]?.focus(); } };
  function cerrar() { m.remove(); removeEventListener('pointerdown', fuera, true); removeEventListener('keydown', tecla, true); }
  setTimeout(() => addEventListener('pointerdown', fuera, true)); addEventListener('keydown', tecla, true); return m;
}
/* Hoja que sube desde abajo: para el celular. */
export function hojita(titulo, ...n) { const cuerpo = el('div'), h = el('h2', {}, titulo), d = el('dialog', { class: 'hojita', 'aria-label': titulo || 'Más opciones' }, el('header', {}, h, boton('Cerrar', () => d.close())), cuerpo); d.onclick = (e) => { if (e.target === d) d.close(); }; d.onclose = () => d.remove(); cuerpo.append(...n); document.body.append(d); d.showModal(); return { cerrar: () => d.close(), poner(t, ...x) { h.textContent = t; cuerpo.replaceChildren(...x.filter(Boolean)); d.scrollTop = 0; } }; }
export const bajo = (b, items) => { const r = b.getBoundingClientRect(); return menu(r.left, r.bottom + 4, items); };
export function bajar(blob, nombre) { if (enWeb) return void guardarEnAparato(blob, nombre).catch((e) => e?.code !== 'cancelled' && e?.code !== 'declined' && aviso('No se bajó el archivo. Probá de nuevo y aceptá la descarga.')); const u = URL.createObjectURL(blob), a = el('a', { href: u, download: nombre }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4); }
export const archivoSeguro = (s) => s.replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Sin título';
export function elegirArchivo(accept, multiple) { return new Promise((ok) => { const i = el('input', { type: 'file', accept, multiple }); i.onchange = () => ok([...i.files]); i.oncancel = () => ok([]); i.click(); }); }
export const fecha = (iso, o = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) => new Date(iso).toLocaleString('es-AR', o);

/* En un buscador dentro de una ventana, Escape cierra la ventana (el navegador solo borraría lo escrito). */
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !e.target.matches?.('dialog input[type=search]')) return; e.preventDefault(); e.stopPropagation(); e.target.closest('dialog').close(); }, true);
