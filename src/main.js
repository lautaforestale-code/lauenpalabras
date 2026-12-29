import '@fontsource/alfa-slab-one/latin-400.css';
import '@fontsource/cutive-mono/latin-400.css';
import '@fontsource/courier-prime/latin-400.css';
import '@fontsource/courier-prime/latin-700.css';
import '@fontsource/courier-prime/latin-400-italic.css';
import '@fontsource/courier-prime/latin-700-italic.css';
import '@fontsource/sofia-sans-extra-condensed/latin-500.css';
import '@fontsource/sofia-sans-extra-condensed/latin-700.css';
import '@fontsource/sofia-sans-extra-condensed/latin-900.css';
import './literata.css';
import './estilo.css';
import { ofrecer } from './instalar.js';
import * as D from './datos.js';
import { $, el, boton, dialogo, aviso } from './ui.js';
import * as H from './hoja.js';
import * as VI from './vistas.js';
import * as sonido from './sonido.js';
import { enWeb, conectar, alCerrarPieza, estadoNube } from './nube.js';
import { ponerLlave } from './respaldo.js';
import { GRANO, ruido } from './texturas.js';
import { PLANTILLAS } from './plantillas.js';
import { prepararCelular, seguir, marcarNav, entrada } from './celular.js';
import './nuevo.css';

const quieto = matchMedia('(prefers-reduced-motion: reduce)'); let volando = false, pared = null, volver = null;
const frenado = () => D.ajustes.frenado ?? quieto.matches; D.ajustes.frenado = undefined; D.ajustes.respaldo = 0; D.ajustes.playlist = ''; D.ajustes.sembrado = false;

export function abrir(p) {
  if (!p || volando) return; if (p.tipo === 'Ficha') return VI.editarFicha(p); if (p.tipo === 'Tablero') { H.cerrar(); return VI.ir('tablero', p.id); } if (!D.esTexto(p)) return;
  if (H.actual() === p) return; const vista = VI.enVista(); if (H.actual()) { H.cerrar(true); H.abrir(p); return; } volver = vista; $('#pista').style.opacity = 0; volando = true; const fin = () => { volando = false; document.body.classList.add('escribiendo'); H.abrir(p); }; pared && !vista ? pared.abrir(p, fin) : fin();
}
function alCerrarHoja(p) {
  document.body.classList.remove('escribiendo'); if (!p.texto.trim() && !p.titulo.trim() && !JSON.stringify(p.doc || '').includes('archivo') && Date.now() - Date.parse(p.creada) < 864e5) { D.destruir(p.id); pared?.sacar(p.id); pared?.poner(); } else pared?.cerrar(p);
  alCerrarPieza(p.id); if (volver) { const v = volver; volver = null; VI.ir(v === 'tablero' ? 'tableros' : v); } else $('#escena').focus({ preventScroll: true }); seguir(); marcarNav(); recordar();
}
function crearDe(t, proyecto) {
  const doc = t.c ? { type: 'doc', content: structuredClone(t.c) } : null, tx = (n) => (n.type === 'text' ? n.text : (n.content || []).map(tx).join(n.type === 'paragraph' || n.type === 'heading' ? '' : '\n'));
  const p = D.crear({ tipo: t.tipo, titulo: t.titulo || '', proyecto, doc, texto: doc ? doc.content.map(tx).join('\n') : '' }); if (pared && !VI.enVista()) pared.poner(); abrir(p);
}
async function hojaNueva(proyecto = D.ajustes.proyecto) { const prs = D.proyectos(), arte = D.piezas.get(proyecto)?.arte, pre = { poemario: 0, inventario: 1, cronica: 1, salida: 3 }[arte] ?? 2; const r = await dialogo({ titulo: 'Hoja nueva', campos: [{ k: 't', nombre: 'Empezar con', opciones: PLANTILLAS.map((x, i) => [i, x.n]), valor: pre }, { k: 'p', nombre: 'Proyecto', opciones: [...prs.map((x) => [x.id, x.titulo]), ['ideas', 'Ideas']], valor: proyecto }], ok: 'Empezar' }); if (r) crearDe(PLANTILLAS[r.t], r.p); }
const tirarIdea = (t) => { const p = D.crear({ tipo: 'Idea', proyecto: 'ideas', texto: t, doc: { type: 'doc', content: t.split('\n').map((l) => ({ type: 'paragraph', ...(l ? { content: [{ type: 'text', text: l }] } : {}) })) } }); D.contarDia(D.palabras(t)); return p; };

/* Buscador general */
const COMANDOS = [['Ir a la pared', () => { H.cerrar(); VI.cerrarVista(); pared?.poner(); }], ...Object.entries(VI.VISTAS).map(([k, n]) => ['Ver ' + n.toLowerCase(), () => { H.cerrar(); VI.ir(k); }]), ['Hoja nueva', () => hojaNueva()], ['Proyecto nuevo', () => VI.editarProyecto()], ['Bajar respaldo completo', () => respaldo()], ['Prender o apagar la luz', () => luz(!D.ajustes.luz)], ['Importar archivos', () => importar()]];
function buscarTodo() {
  if ($('#paleta')) return; const q = el('input', { type: 'search', placeholder: 'Buscá en todo lo que escribiste', 'aria-label': 'Buscar en todo' }), l = el('div', { role: 'listbox' }), d = el('dialog', { id: 'paleta', class: 'papel' }, q, l); let i = 0, items = [], turno = 0;
  const ver = async () => {
    const t = ++turno, s = q.value.trim(), h = D.plano(s); items = s ? [...D.buscar(s).slice(0, 24).map(({ p, trozo }) => [D.nombreDe(p), `${p.tipo}. ${trozo}`, () => (p.tipo === 'Proyecto' ? (H.cerrar(), VI.cerrarVista(), pared?.proyecto(p.id), pared?.ir(p.id)) : p.tipo === 'Fecha' ? VI.ir('calendario') : p.tipo === 'Cita' ? VI.ir('inspiracion') : abrir(p))]), ...COMANDOS.filter(([n]) => D.plano(n).includes(h)).map(([n, f]) => [n, 'Acción', f])] : [...D.vivas(D.esTexto).sort((a, b) => b.editada.localeCompare(a.editada)).slice(0, 7).map((p) => [D.nombreDe(p), 'Lo último que tocaste', () => abrir(p)]), ...COMANDOS.map(([n, f]) => [n, 'Acción', f])]; i = 0; pintar();
    if (h.length > 2) { const a = await D.db.archivos.filter((x) => D.plano(x.nombre).includes(h) || (x.textoPdf || []).some((y) => D.plano(y).includes(h))).toArray(); if (t === turno && a.length) { items.push(...a.map((x) => { const n = (x.textoPdf || []).findIndex((y) => D.plano(y).includes(h)); return [x.nombre, n >= 0 ? `PDF, página ${n + 1}` : 'Archivo', () => verArchivo(x.id)]; })); pintar(); } }
  }, pintar = () => { l.replaceChildren(...(items.length ? items.map(([n, s, f], k) => el('button', { type: 'button', role: 'option', 'aria-selected': String(k === i), onclick: () => { d.close(); f(); } }, el('strong', {}, n), el('span', {}, s))) : [el('p', {}, 'Nada con esas palabras.')])); };
  q.oninput = ver; d.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); i = (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length; pintar(); l.children[i]?.scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter' && items[i]) { e.preventDefault(); d.close(); items[i][2](); } }; d.onclick = (e) => { if (e.target === d) d.close(); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal(); ver();
}

/* Archivos: soltar en cualquier lado */
async function verArchivo(id) { const a = await D.db.archivos.get(id); if (!a) return; if (a.tipo === 'application/pdf') { const { verPdf } = await import('./archivos.js'); const citar = (t, n, nom) => { const ed = H.editor(); if (ed) { ed.chain().focus().insertContent([{ type: 'blockquote', content: [{ type: 'paragraph', content: [{ type: 'text', text: t }] }, { type: 'paragraph', content: [{ type: 'text', text: `${nom.replace(/\.pdf$/i, '')}, p. ${n}`, marks: [{ type: 'italic' }] }] }] }, { type: 'paragraph' }]).run(); } else { D.crear({ tipo: 'Cita', texto: t, autor: '', obra: `${nom.replace(/\.pdf$/i, '')}, p. ${n}`, proyecto: 'ideas' }); aviso('Quedó en tu cuaderno de citas.'); } }, v = await verPdf(id, citar); if (H.actual()) H.alLado(v, a.nombre, v.cerrar); else { await dialogo({ titulo: a.nombre, cuerpo: v, ok: null, cancelar: 'Cerrar', ancho: 1000 }); v.cerrar(); } } else if (a.tipo.startsWith('image')) dialogo({ titulo: a.nombre, cuerpo: el('img', { src: await D.urlDe(id), alt: a.nombre, class: 'grande' }), ok: null, cancelar: 'Cerrar', ancho: 1000 }); else { const { descargarArchivo } = await import('./archivos.js'); descargarArchivo(id); } }
const TEXTO = /\.(docx|md|markdown|txt|fountain|fdx|html?|zip)$/i;
async function recibir(files) {
  if (!files.length) return; const { importar: imp } = await import('./exportar.js'), t = files.filter((f) => TEXTO.test(f.name)), o = files.filter((f) => !TEXTO.test(f.name)); aviso('Guardando lo que soltaste.'); const h = t.length ? await imp(t, D.ajustes.proyecto) : [];
  if (o.length) { const { recibirArchivo } = await import('./archivos.js'); for (const f of o) { const a = await recibirArchivo(f); if (!VI.enVista() && a.tipo.startsWith('image')) { const p = D.crear({ tipo: 'Idea', proyecto: 'ideas', titulo: '', texto: a.nombre, doc: { type: 'doc', content: [{ type: 'imagen', attrs: { archivo: a.id } }, { type: 'paragraph' }] } }); pared?.idea(p); } } }
  if (h.length) aviso(h.length === 1 ? `Importado: ${D.nombreDe(h[0])}` : `${h.length} textos importados.`, 'Abrir', () => abrir(h[0])); else if (o.length) aviso(o.length === 1 ? 'Guardado en Archivos.' : `${o.length} archivos guardados.`, 'Ver', () => VI.ir('archivos')); if (VI.enVista()) VI.pintar(); else pared?.poner();
}
async function importar() { const { TRAE } = await import('./exportar.js'), { elegirArchivo } = await import('./ui.js'); recibir(await elegirArchivo(TRAE, true)); }
const respaldo = async () => (await import('./exportar.js')).bajarRespaldo();
const NUBE = { conectando: 'Conectando', subiendo: 'Guardando en la nube', 'al día': 'Guardado en la nube', 'sin conexión': 'Sin conexión: guardado acá', 'solo acá': 'Guardado en este aparato', llena: 'La nube está llena', grande: 'Hay un texto muy grande para la nube' };
function marcarNube(e) { const n = $('#nube'); n.hidden = false; n.classList.toggle('ojo', ['sin llave', 'mala llave', 'solo acá'].includes(e)); n.replaceChildren(e === 'sin llave' || e === 'mala llave' ? boton('Sin respaldo: conectar', conectarNube) : NUBE[e] || ''); }
async function conectarNube() { const x = await dialogo({ titulo: 'Conectar tu nube', texto: 'Pegá tu link privado. Se hace una sola vez en cada aparato y desde ahí todo lo que escribas queda respaldado.', campos: [{ k: 'l', nombre: 'Link o llave' }], ok: 'Conectar' }); if (x?.l.trim()) { ponerLlave(x.l); location.reload(); } }
function bienvenida() { if (!enWeb || estadoNube() !== 'al día' && estadoNube() !== 'subiendo' || D.vivas(D.esTexto).length) return; dialogo({ titulo: 'Traé tus textos', texto: 'En la página de tu compu entrá a Organizar, Ajustes y tocá “Bajar respaldo completo”. Después elegí ese archivo acá. Se hace una sola vez: queda todo en tu nube privada y lo ves también en el celular.', ok: 'Elegir el respaldo', cancelar: 'Empezar de cero' }).then((x) => x && importar()); }
function recordar() { if (['al día', 'subiendo', 'conectando', 'sin conexión'].includes(estadoNube())) return; const u = D.ajustes.respaldo || 0, n = D.vivas(D.esTexto).length; if (n > 2 && Date.now() - u > 7 * 864e5 && !recordar.ya) { recordar.ya = true; setTimeout(() => aviso(u ? 'Hace más de una semana que no bajás un respaldo.' : 'Tus textos viven en este navegador. Conviene bajar un respaldo.', 'Bajar', respaldo), 1500); } }

function luz(v) { D.ajustar('luz', v); document.body.classList.toggle('dia', v); for (const b of [$('#b-luz'), $('#h-luz')]) { b.textContent = v ? 'Apagar la luz' : 'Prender la luz'; b.setAttribute('aria-pressed', v); } }
function lugares() { const act = $('#lugares [aria-current=true]')?.dataset.id; $('#lugares').replaceChildren(...[...D.proyectos(), { id: 'ideas', titulo: 'Ideas' }].map((p) => boton(p.titulo, () => { if (p.id !== 'ideas') pared?.proyecto(p.id); pared?.ir(p.id); marcarLugar(p.id); if (!pared) VI.ir('textos'); }, { data: { id: p.id } })), boton('Proyecto nuevo', () => VI.editarProyecto(), { class: 'suave' })); marcarLugar(act || D.ajustes.proyecto); }
const marcarLugar = (id) => { for (const b of $('#lugares').children) b.setAttribute('aria-current', b.dataset.id === id); };

async function empezar() {
  $('#grano').style.backgroundImage = `url(${GRANO.toDataURL()})`; document.documentElement.style.setProperty('--fibra', `url(${ruido(180, .22).toDataURL()})`); document.documentElement.style.setProperty('--grano', `url(${GRANO.toDataURL()})`);
  try { await D.iniciar(); } catch (e) { console.error(e); $('#pista').textContent = 'Este navegador no me deja guardar. Probá con Chrome, fuera de una ventana de incógnito.'; }
  D.alFallar(() => aviso('No pude guardar el último cambio. Copiá el texto y bajá un respaldo.', 'Bajar', respaldo));
  const conexion = conectar({ alEstado: marcarNube, abierta: () => H.actual()?.id, refrescar: () => { D.traerRemotos(); lugares(); seguir(); if (VI.enVista()) { if (!['inspiracion', 'tablero'].includes(VI.enVista())) VI.pintar(); } else if (!H.actual()) pared?.poner(); } }); conexion.then(() => D.traerRemotos()); const hayNube = !D.ajustes.sembrado && await conexion;
  if (!D.ajustes.sembrado) {
    const { fundir } = await import('./exportar.js'); if (window.__misTextos) await fundir(window.__misTextos);
    if (!D.proyectos().length && !hayNube) [['poesia', 'Poemario', 'poemario'], ['relatos', 'Relatos', 'inventario'], ['cine', 'Cine', 'salida']].forEach(([id, titulo, arte], i) => D.crear({ id, tipo: 'Proyecto', proyecto: id, titulo, arte, orden: i, editada: '2020-01-01T00:00:00.000Z' }));
    D.ajustar('proyecto', D.proyectos()[0]?.id); D.ajustar('sembrado', true);
  }
  if (!D.proyectos().some((p) => p.id === D.ajustes.proyecto)) D.ajustes.proyecto = D.proyectos()[0]?.id;
  H.montar({ alCerrar: alCerrarHoja, alTeclear: () => { pared?.tecla(); sonido.tecla(); } });
  VI.prepararVistas({ abrir, nueva: hojaNueva, alCerrar: () => { pared?.poner(); seguir(); }, paredViva: () => pared?.clima(), festejar: () => { sonido.papel(); fiesta = true; }, respaldo, recibir, verArchivo, ambiente: sonido.ambiente, frenar: () => {} });
  $('#b-org').onclick = () => VI.ir('textos'); $('#b-insp').onclick = () => VI.ir('inspiracion'); $('#b-buscar').onclick = $('#v-buscar').onclick = buscarTodo; $('#b-luz').onclick = $('#h-luz').onclick = () => luz(!D.ajustes.luz); $('#b-nueva').onclick = () => hojaNueva();
  $('#idea-f').onsubmit = (e) => { e.preventDefault(); const t = $('#idea').value.trim(); if (!t) return $('#idea').focus(); $('#idea').value = ''; const p = tirarIdea(t); pared?.idea(p); marcarLugar('ideas'); if (!pared) aviso('Idea guardada.'); };
  prepararCelular({ abrir, hojaNueva: () => hojaNueva(), buscar: buscarTodo, pared: () => pared, cancion: () => crearDe(PLANTILLAS.find((x) => x.tipo === 'Canción'), D.ajustes.proyecto), texto: (tipo, t = '') => { const l = t.trim(); abrir(D.crear({ tipo, proyecto: D.ajustes.proyecto, texto: l, doc: l ? { type: 'doc', content: l.split('\n').map((x) => ({ type: 'paragraph', ...(x ? { content: [{ type: 'text', text: x }] } : {}) })) } : null })); }, tirarIdea: (t) => { const p = tirarIdea(t); if (VI.enVista() || H.actual()) aviso('Pegada en la pared.'); else { pared?.idea(p); marcarLugar('ideas'); if (!pared) aviso('Idea guardada.'); } } }); seguir();
  navigator.serviceWorker?.addEventListener('message', (e) => { if (!e.data?.tiron) return; const q = new URL(e.data.tiron).searchParams; H.cerrar(); VI.cerrarVista(); entrada(q.get('ir'), q.get('p')); });
  document.addEventListener('abrir-archivo', (e) => verArchivo(e.detail)); document.addEventListener('ir-a', (e) => abrir(D.piezas.get(e.detail))); document.addEventListener('importar', importar); document.addEventListener('taller', (e) => { H.cerrar(); VI.ir('taller', e.detail); }); document.addEventListener('hoja-nueva', () => { const pr = H.actual()?.proyecto; hojaNueva(pr); });
  addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); }); addEventListener('drop', (e) => { if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); recibir([...e.dataTransfer.files]); });
  let ultimoEsc = 0;
  addEventListener('keydown', async (e) => { const m = e.ctrlKey || e.metaKey; if (m && !e.shiftKey && e.key.toLowerCase() === 'k' && !document.activeElement?.closest?.('.ProseMirror')) { e.preventDefault(); buscarTodo(); } if (m && e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); buscarTodo(); } if (m && e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); const r = await dialogo({ titulo: 'Tirá una idea', campos: [{ k: 't', nombre: 'Después la ordenás', tipo: 'area' }], ok: 'Pegar' }); if (r?.t.trim()) { tirarIdea(r.t.trim()); if (!H.actual() && !VI.enVista()) pared?.poner(); aviso('Pegada en la pared.'); } } if (e.key === 'Escape' && !document.querySelector('dialog[open],.menu,.sugerencias')) { if (H.actual()) { const ya = Date.now() - ultimoEsc < 600; ultimoEsc = Date.now(); if (ya || !document.activeElement?.closest?.('.ProseMirror,#h-titulo')) H.cerrar(); } else if (VI.cerrarVista()) pared?.poner(); } });
  D.alCambiar((p) => { if (p.tipo === 'Proyecto') { lugares(); if (!VI.enVista() && !H.actual()) pared?.poner(); } }); luz(!!D.ajustes.luz); lugares(); ofrecer();
  if (D.ajustes.ambiente) addEventListener('pointerdown', () => D.ajustes.ambiente && sonido.ambiente(true), { once: true });
  try {
    await Promise.race([Promise.all(['400 40px "Alfa Slab One"', '900 40px "Sofia Sans Extra Condensed"', '700 40px "Sofia Sans Extra Condensed"', '500 40px "Sofia Sans Extra Condensed"', '400 30px "Courier Prime"'].map((f) => document.fonts.load(f, 'aéñ'))), new Promise((r) => setTimeout(r, 4000))]);
    const { crearPared } = await import('./pared.js'); pared = await crearPared({ frenado, abrir, escribiendo: () => !!H.actual(), tapada: () => !!VI.enVista(), alElegir: marcarLugar, tocar: () => { $('#pista').style.opacity = 0; } }); setInterval(() => { if (fiesta && !VI.enVista() && !H.actual()) { fiesta = false; pared.festejar(); } }, 400);
    setTimeout(bienvenida, 900); const hot = globalThis.claude?.hot; hot?.snapshot?.(() => ({ hoja: H.actual()?.id || null })); const antes = hot?.data?.hoja; if (antes && D.piezas.get(antes)) setTimeout(() => abrir(D.piezas.get(antes)), 300);
  } catch (e) { console.error(e); $('#escena').hidden = true; VI.ir('textos'); aviso('Este navegador no pudo dibujar la pared en 3D. Todo lo demás funciona.'); }
  window.__app = { D, H, VI, abrir, recibir, pared: () => pared }; const c = new URLSearchParams(location.search), comp = [c.get('titulo'), c.get('texto'), c.get('url')].filter(Boolean).join('\n'); const que = c.get('ir'); if (que) { const pz = c.get('p'); history.replaceState(null, '', location.pathname); entrada(que, pz); } if (comp) { pared?.idea(tirarIdea(comp)); history.replaceState(null, '', location.pathname); }
}
let fiesta = false;
/* Cuando se publica una versión nueva, entra sola apenas no haya una hoja abierta. */
/* Al abrir la página y al volver a ella, pregunta si hay una versión nueva. */
if (navigator.serviceWorker) { const f = () => { if (!document.hidden) navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {}); }; setTimeout(f, 4000); document.addEventListener('visibilitychange', f); }
if (navigator.serviceWorker?.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { const i = setInterval(() => { if (!H.actual() && !document.querySelector('dialog[open]')) { clearInterval(i); location.reload(); } }, 1500); });
empezar();
