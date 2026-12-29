/* Los espacios: hasta diez personas, cada una con su código y sus textos aparte. El código se pone una vez en cada aparato. */
import * as D from './datos.js';
import { el, boton, dialogo, aviso, $ } from './ui.js';
import { enWeb, estadoNube, apurarNube } from './nube.js';
import { llave, hayLlave, quedar, salir, llamarEspacios } from './respaldo.js';

const DICE = { codigo: 'Ese código no es de ningún espacio. Fijate y probá de nuevo.', espera: 'Hubo muchos intentos seguidos. Esperá un rato y probá otra vez.', usado: 'Ese código no se puede usar. Elegí otro.', lleno: 'Ya están los diez espacios ocupados.', puerta: 'Por ahora no se pueden crear espacios nuevos.', formato: 'Usá entre 4 y 20 letras o números, sin espacios. Los más comunes, como 1234, no valen.', unavailable: 'No me pude conectar. Fijate internet y probá otra vez.' };
const dice = (e) => (e?.code === 'formato' && e.cual === 'nombre' ? 'Poné un nombre de hasta 24 letras.' : DICE[e?.code] || DICE.unavailable);
const campo = (nombre, x) => { const i = el('input', { autocapitalize: 'off', autocorrect: 'off', spellcheck: false, ...x }); return { i, n: el('label', {}, nombre, i) }; };

/* La puerta de entrada. Se ve solo si este aparato todavía no entró a ningún espacio. */
function portada(cerrable) {
  return new Promise((fin) => {
    const caja = el('section', { id: 'portada', 'aria-label': 'Entrar' }), hoja = el('div', { class: 'e-hoja' }), aviso2 = el('p', { class: 'e-aviso', role: 'alert' }); caja.append(hoja); let yendo = false;
    const hacer = async (b, f) => { if (yendo) return; yendo = true; aviso2.textContent = ''; const t = b.textContent; b.textContent = 'Entrando'; try { const r = await f(); quedar(r.llave, r.espacio); location.reload(); } catch (e) { b.textContent = t; aviso2.textContent = dice(e); yendo = false; } };
    const entrar = () => {
      const c = campo('Tu código', { type: 'password', name: 'codigo', autocomplete: 'current-password', maxLength: 20 }), b = el('button', { class: 'fuerte' }, 'Entrar'), ver = boton('Ver', () => { const v = c.i.type === 'password'; c.i.type = v ? 'text' : 'password'; ver.textContent = v ? 'Tapar' : 'Ver'; });
      hoja.replaceChildren(el('h1', {}, 'LauEn', el('br'), 'Palabras'), el('form', { onsubmit: (e) => { e.preventDefault(); if (!c.i.value.trim()) return c.i.focus(); hacer(b, () => llamarEspacios('entrar', { codigo: c.i.value })); } }, el('div', { class: 'e-codigo' }, c.n, ver), aviso2, b), el('footer', {}, boton('Crear mi espacio', crear), cerrable && boton('Volver', () => { caja.remove(); fin(); }))); setTimeout(() => c.i.focus(), 60);
    };
    const crear = () => {
      const n = campo('Cómo te llamás', { type: 'text', name: 'nombre', autocomplete: 'nickname', autocapitalize: 'words', maxLength: 24 }), c = campo('Inventá un código', { type: 'text', name: 'codigo', autocomplete: 'new-password', maxLength: 20 }), b = el('button', { class: 'fuerte' }, 'Crear mi espacio'); aviso2.textContent = '';
      hoja.replaceChildren(el('h2', {}, 'Un espacio tuyo'), el('form', { onsubmit: (e) => { e.preventDefault(); if (!n.i.value.trim()) return n.i.focus(); if (!c.i.value.trim()) return c.i.focus(); hacer(b, () => llamarEspacios('crear', { nombre: n.i.value, codigo: c.i.value })); } }, n.n, c.n, el('p', { class: 'e-ayuda' }, 'Con ese código entrás desde cualquier aparato. Cuatro letras o números alcanzan, pero uno más largo es más difícil de adivinar. Anotalo: no se puede recuperar.'), aviso2, b), el('footer', {}, boton('Ya tengo un código', () => { aviso2.textContent = ''; entrar(); }))); setTimeout(() => n.i.focus(), 60);
    };
    entrar(); document.body.append(caja);
  });
}
/* Se llama antes de abrir los textos. */
export async function pasar() {
  if (enWeb) return; const k = llave(); if (k === 'recargar') { location.reload(); return new Promise(() => {}); } if (k) return; $('#pista').textContent = ''; await portada(false);
}
export const reentrar = () => portada(true);

async function elegirCodigo(tiene, antes) {
  const x = await dialogo({ titulo: tiene ? 'Cambiar tu código' : 'Elegí tu código', texto: antes || 'Entre 4 y 20 letras o números. Con ese código entrás desde cualquier aparato.', campos: [{ k: 'c', nombre: 'Código nuevo' }], ok: 'Guardar', cancelar: tiene ? 'Cancelar' : 'Ahora no' });
  if (!x?.c.trim()) return false; try { await llamarEspacios('cambiar', { codigo: x.c }); aviso('Listo. Desde ahora entrás con ese código.'); return true; } catch (e) { aviso(dice(e)); return elegirCodigo(tiene, dice(e)); }
}
/* La primera vez, a Lau le falta crear su código: su aparato ya estaba adentro. */
export async function invitarCodigo() { if (enWeb || !hayLlave() || !D.esLau) return; try { if (localStorage.getItem('lep-codigo')) return; const m = await llamarEspacios('mio'); if (m.codigo) return localStorage.setItem('lep-codigo', '1'); if (document.querySelector('dialog[open]') || document.body.classList.contains('escribiendo')) return; localStorage.setItem('lep-codigo', '1'); await elegirCodigo(false, 'Ahora entrás a tus textos con un código tuyo, sin el link largo. Entre 4 y 20 letras o números. Un año o una fecha son fáciles de adivinar: mejor algo más tuyo.'); } catch (e) { console.warn('espacio', e?.code || e); } }

export async function espacioSeccion(pintar) {
  if (enWeb || !hayLlave()) return ''; const s = el('section', { class: 'papelon' }, el('h2', {}, 'Tu espacio')); let m = null; try { m = await llamarEspacios('mio'); } catch {}
  if (!m) { s.append(el('p', {}, `Estás en el espacio de ${D.espacio.nombre}. Ahora no me puedo conectar para ver el resto.`)); return s; } const demo = m.id === 'modelo';
  const irse = async () => { if (!m.codigo && !demo) return aviso('Primero creá tu código: es lo que te deja volver a entrar.'); await apurarNube(); if (estadoNube() !== 'al día' && !(await dialogo({ titulo: 'Todavía falta subir algo', texto: 'Hay cambios que no llegaron a la nube. Si salís ahora, quedan guardados en este aparato y suben cuando vuelvas a entrar.', ok: 'Salir igual' }))) return; await llamarEspacios('salir').catch(() => {}); salir(); location.reload(); };
  s.append(el('p', {}, demo ? 'Esta es la cuenta modelo: un año de escritura inventada para probar todo. Lo que cambies acá no toca los textos de nadie.' : `Estás en el espacio de ${m.nombre}. ${m.codigo ? 'Entrás con tu código en cualquier aparato.' : 'Todavía no creaste tu código.'}`));
  if (!demo) s.append(boton(m.codigo ? 'Cambiar mi código' : 'Crear mi código', async () => { if (await elegirCodigo(m.codigo)) pintar(); }, { class: m.codigo ? '' : 'fuerte' })); if (demo) s.append(boton('Dejarla como nueva', async () => { if (!(await dialogo({ titulo: 'Dejar la cuenta modelo como nueva', texto: 'Vuelven los textos de ejemplo como estaban. Lo que se haya escrito de más va a la papelera.', ok: 'Dejarla como nueva' }))) return; await (await import('./modelo.js')).reponer(); aviso('Lista, como el primer día.'); pintar(); }));
  s.append(boton('Entrar a otro espacio', irse)); if (!demo && m.codigo) s.append(boton('Sacar los otros aparatos', async () => { if (!(await dialogo({ titulo: 'Sacar los otros aparatos', texto: 'Van a tener que poner el código de nuevo. Sirve si entraste en una compu ajena, y conviene cambiar el código antes.', ok: 'Sacarlos' }))) return; try { await llamarEspacios('sacar_otros'); aviso('Listo. Solo queda adentro este aparato.'); } catch (e) { aviso(dice(e)); } }));
  if (D.esLau) try { const l = await llamarEspacios('lista'), otros = l.espacios.filter((x) => x.id !== 'modelo'); s.append(el('h3', {}, `Espacios: ${otros.length} de 10`), el('ul', { class: 'e-lista' }, l.espacios.map((x) => el('li', {}, el('span', {}, x.nombre), !['lau', 'modelo'].includes(x.id) && boton('Cerrar', async () => { if (!(await dialogo({ titulo: `Cerrar el espacio de ${x.nombre}`, texto: 'Deja de poder entrar y se libera el lugar. Sus textos no se borran: quedan guardados en tu servidor.', ok: 'Cerrarlo' }))) return; try { await llamarEspacios('cerrar', { id: x.id }); pintar(); } catch (e) { aviso(dice(e)); } }, { 'aria-label': 'Cerrar el espacio de ' + x.nombre })))), el('label', { class: 'si' }, el('input', { type: 'checkbox', checked: l.abierta, onchange: async (e) => { try { await llamarEspacios('puerta', { abierta: e.target.checked }); aviso(e.target.checked ? 'Se pueden crear espacios nuevos.' : 'Nadie más puede crear un espacio.'); } catch { e.target.checked = !e.target.checked; } } }), 'Que se puedan crear espacios nuevos')); } catch (e) { console.warn('lista', e?.code || e); }
  return s;
}
