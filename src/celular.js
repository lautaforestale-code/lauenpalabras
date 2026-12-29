/* El celular: navegación abajo, captura rápida, seguir donde dejaste y que el teclado no tape la hoja. */
import * as D from './datos.js';
import { $, el, boton, aviso, hojita, fecha } from './ui.js';
import { dictar, toque } from './voz.js';
import { cuaderno } from './fotos.js';
import * as VI from './vistas.js';
import * as H from './hoja.js';

const I = (d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`; return s; };
let op = null;
/* Una idea sin nada más en la pantalla: abre con el teclado listo. */
export function captura(valor = '') {
  const d = el('dialog', { class: 'captura', 'aria-label': 'Anotar una idea' }), a = el('textarea', { placeholder: 'Anotá', 'aria-label': 'Tu idea', value: valor }); const cerrar = () => { d.close(); d.remove(); };
  const pegar = () => { const t = a.value.trim(); if (!t) return cerrar(); cerrar(); toque(12); op.tirarIdea(t); }; d.append(el('header', {}, boton('Cerrar', () => { if (a.value.trim()) { op.tirarIdea(a.value.trim()); aviso('La guardé igual, por las dudas.'); } cerrar(); }), boton('Dictar', async () => { d.close(); const t = await dictar(); if (t) a.value = (a.value.trim() ? a.value.trimEnd() + '\n' : '') + t; d.showModal(); a.focus(); }), boton('Pegar', pegar, { class: 'fuerte' })), a, el('footer', {}, boton('Seguir como poema', () => { const t = a.value; cerrar(); op.texto('Poema', t); }), boton('Seguir como relato', () => { const t = a.value; cerrar(); op.texto('Relato', t); })));
  d.oncancel = (e) => { e.preventDefault(); if (a.value.trim()) op.tirarIdea(a.value.trim()); cerrar(); }; a.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) pegar(); }; document.body.append(d); d.showModal(); a.focus(); a.setSelectionRange(1e6, 1e6);
}
export async function dictarIdea() { const t = await dictar(); if (t) captura(t); }
function nueva() {
  const h = hojita('Nueva'), b = (n, s, f, k) => el('button', { type: 'button', class: k || '', onclick: () => { h.cerrar(); f(); } }, el('strong', {}, n), s && el('span', {}, s)), tx = (t) => () => op.texto(t);
  h.poner('Nueva', el('div', { class: 'n-grilla' }, b('Idea', 'Se pega en la pared', () => captura(), 'a'), b('Poema', '', tx('Poema'), 'b'), b('Relato', '', tx('Relato'), 'c'), b('Guion', '', tx('Guion'), 'd'), b('Canción', '', () => op.cancion(), 'e'), b('Libre', '', tx('Libre'), 'c')), el('div', { class: 'm-lista' }, b('Dictar', 'Hablá y queda escrito', dictarIdea), b('Foto del cuaderno', 'Tu letra pasa a texto', () => cuaderno(op)), b('Revelar una foto', 'Vuelve con preguntas', () => VI.ir('taller', { mesa: 'foto' })), b('Escribir sin frenar', 'Contra el reloj', () => VI.ir('taller', { mesa: 'frenar' })), b('Con plantilla o en otro proyecto', '', op.hojaNueva)));
}
function mas() { const h = hojita('Todo'); h.poner('Todo', el('div', { class: 'm-grilla' }, Object.entries(VI.VISTAS).filter(([k]) => !['inspiracion', 'textos'].includes(k)).map(([k, n]) => boton(n, () => { h.cerrar(); VI.ir(k); }))), el('div', { class: 'm-lista' }, boton('Buscar en todo', () => { h.cerrar(); op.buscar(); }), boton(D.ajustes.luz ? 'Apagar la luz' : 'Prender la luz', () => { h.cerrar(); $('#b-luz').click(); }))); }
export function marcarNav() { const v = VI.enVista(); for (const b of $('#m-nav').children) b.setAttribute('aria-current', b.dataset.k === (v === null ? 'pared' : v) || (b.dataset.k === 'mas' && v && !['textos', 'inspiracion'].includes(v))); }
/* La tira para volver al último texto, en el renglón donde quedó. */
export function seguir() {
  const s = $('#seguir'), u = D.ajustes.ultimo, p = u && D.piezas.get(u.id); if (!s) return; if (!p || p.borrada || !D.esTexto(p) || !(p.texto || '').trim() || Date.now() - u.f > 45 * 864e5) { s.hidden = true; return; }
  const antes = p.texto.slice(0, Math.max(0, u.pos)).split('\n').filter((x) => x.trim()).at(-1) || p.texto.split('\n').find((x) => x.trim()); s.hidden = false; s.replaceChildren(el('button', { type: 'button', onclick: () => { op.abrir(p); const i = setInterval(() => { if (H.actual() === p) { clearInterval(i); H.volverA(u.pos); } }, 60); setTimeout(() => clearInterval(i), 6000); } }, el('strong', {}, 'Seguí con ' + D.nombreDe(p).slice(0, 34)), el('span', {}, '…' + antes.trim().slice(-52))));
}
export function prepararCelular(o) {
  op = o; const n = $('#m-nav'), b = (k, t, d, f) => el('button', { type: 'button', data: { k }, onclick: f }, I(d), el('span', {}, t));
  n.append(b('pared', 'Pared', 'M4 5l7-1v7l-7 1ZM13 4l7 1v6l-7-1ZM4 14l7-1v6l-7 1ZM13 13l7 1v5l-7 1Z', () => { VI.cerrarVista(); o.pared()?.poner(); marcarNav(); seguir(); }), b('textos', 'Textos', 'M6 3h9l4 4v14H6ZM9 11h7M9 15h7', () => VI.ir('textos')), b('nueva', 'Nueva', 'M12 5v14M5 12h14', nueva), b('inspiracion', 'Inspirarme', 'M12 3a6 6 0 0 1 3.500 10.900V17h-7v-3.100A6 6 0 0 1 12 3ZM10 21h4', () => VI.ir('inspiracion')), b('mas', 'Todo', 'M5 7h14M5 12h14M5 17h14', mas));
  VI.alIr(marcarNav); marcarNav(); $('#b-dictar').onclick = dictarIdea; $('#idea').addEventListener('focus', () => document.body.classList.add('anotando')); $('#idea').addEventListener('blur', () => setTimeout(() => document.body.classList.remove('anotando'), 120));
  /* En iPhone el teclado tapa la página en vez de achicarla: la hoja toma el alto que queda a la vista. */
  const v = window.visualViewport; if (v && matchMedia('(pointer:coarse)').matches) { const f = () => { const t = innerHeight - v.height > 90 && v.scale < 1.05; for (const x of [$('#hoja'), $('#abajo')]) { x.style.height = ''; x.style.top = ''; x.style.bottom = ''; } if (t) { $('#hoja').style.height = v.height + 'px'; $('#hoja').style.top = v.offsetTop + 'px'; $('#hoja').style.bottom = 'auto'; $('#abajo').style.bottom = innerHeight - v.height - v.offsetTop + 'px'; } document.documentElement.style.setProperty('--tapa', t ? innerHeight - v.height - v.offsetTop + 'px' : '0px'); }; v.addEventListener('resize', f); v.addEventListener('scroll', f); }
}
/* Entradas directas: los accesos del ícono y el aviso del día. */
export function entrada(que, pieza) { if (que === 'idea') captura(); else if (que === 'dictar') dictarIdea(); else if (que === 'poema') op.texto('Poema'); else if (que === 'foto') VI.ir('taller', { mesa: 'foto' }); else if (que === 'tiron' && D.piezas.get(pieza)) { op.abrir(D.piezas.get(pieza)); } }
