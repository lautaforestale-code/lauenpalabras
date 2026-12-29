/* La mesa de hilos: ponés un texto en el medio y de ahí salen hilos a cosas que encontró. De cada cosa se puede volver a tirar. */
import * as D from './datos.js';
import { el, boton, aviso, menu } from './ui.js';
import { enWeb, salir, CONECTOR } from './nube.js';
import * as M from './musa.js';
import { papel, pegar } from './sonido.js';
import { hayIA, conectarIA } from './ia.js';

const NOMBRE = { foto: 'Mirá esto', dibujo: 'Salió esto', pregunta: 'Pregunta', giro: 'Dalo vuelta', prueba: 'Probá esto', sonido: 'Escuchá', palabra: 'Una palabra', musica: 'Para escuchar', colores: 'Colores', respuesta: 'Pediste', tuyo: 'Esto lo escribiste vos', afuera: 'Buscando afuera' };
const ANCHO = { foto: 290, dibujo: 260, afuera: 290, semilla: 330, musica: 270, respuesta: 360 };
const nuevo = () => ({ cartas: [], vistos: [], fotos: new Set(), lejos: 1, V: null, pieza: null, ocupada: null, charla: [] });
export const RAPIDOS = [['Decilo distinto', 'Decilo de otra manera'], ['Sinónimos', 'Dame sinónimos que entren bien acá'], ['Más corto', 'Decilo más corto, sin perder lo importante'], ['¿Qué se entiende?', '¿Qué se entiende de esto? Decime si algo no se entiende o sobra'], ['Traeme imágenes', 'Traeme imágenes, sonidos o colores para esto, no me escribas nada']];
/* Distintas personas leen lo mismo. Son inventadas a propósito: no imitan a nadie. */
export const LECTORES = [['Una editora exigente', 'Leelo como una editora exigente y honesta: decime lo que más funciona, lo que más lo debilita (con la frase exacta) y el único cambio que harías primero'], ['Alguien en el colectivo', 'Leelo como alguien que lo encuentra en el colectivo y no sabe nada de poesía ni de mí: qué entendió, qué sintió y en qué momento se distrajo'], ['Una directora de fotografía', 'Leelo como una directora de fotografía: qué se ve, con qué luz, qué lente y qué distancia, y qué parte no se puede filmar porque es pura idea'], ['Un músico', 'Leelo como un músico: dónde acelera, dónde respira, qué palabra suena mal y dónde pondrías un silencio'], ['Alguien que da un taller', 'Leelo como alguien que da un taller de escritura para principiantes: decime una sola cosa para aprender de este texto y dame un ejercicio de diez minutos para practicarla con él']];
const ESPERAN = ['foto', 'dibujo', 'afuera', 'musica', 'sonido'], yt = (c) => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${c.titulo} ${c.autor}`);
export const mesaGrande = nuevo();
const esp = (ms) => new Promise((r) => setTimeout(r, ms));

export function mesa(cont, S, op) {
  const NS = 'http://www.w3.org/2000/svg', columna = () => op.columna || cont.clientWidth < 760; let viva = true, tocada = false;
  const svg = document.createElementNS(NS, 'svg'), mundo = el('div', { class: 'h-mundo' }), estado = el('div', { class: 'h-estado', role: 'status' }), caja = el('div', { class: 'hilos' + (op.columna ? ' columna' : ''), tabIndex: 0, 'aria-label': 'Mesa de hilos' }, mundo, estado); mundo.append(svg); cont.append(caja);
  const ver = () => { if (columna()) { mundo.style.transform = ''; return; } const V = S.V; if (V) mundo.style.transform = `translate(${V.x}px,${V.y}px) scale(${V.z})`; };
  const tam = (c) => ({ w: c.nodo?.offsetWidth || ANCHO[c.tipo] || 250, h: Math.max(c.nodo?.offsetHeight || 220, c.espera ? { foto: 400, dibujo: 450, afuera: 340, musica: 520, sonido: 270 }[c.tipo] || 0 : 0) });
  /* Hilos: cuelgan un poco entre chinche y chinche. */
  function hilos() {
    svg.replaceChildren(); if (columna()) return;
    for (const c of S.cartas) { const p = c.padre && S.cartas.find((x) => x.id === c.padre); if (!p || !c.nodo) continue; const a = tam(p), b = tam(c), x1 = p.x + a.w / 2, y1 = p.y + 6, x2 = c.x + b.w / 2, y2 = c.y + 6, d = Math.hypot(x2 - x1, y2 - y1), q = document.createElementNS(NS, 'path'); q.setAttribute('d', `M${x1} ${y1}Q${(x1 + x2) / 2} ${(y1 + y2) / 2 + Math.min(120, d * .2)} ${x2} ${y2}`); if (c.nace) { q.style.strokeDasharray = d * 1.3; q.style.strokeDashoffset = d * 1.3; q.style.animation = 'tirar .7s ease-out forwards'; } svg.append(q); }
  }
  /* Busca un lugar libre alrededor, abriéndose hacia afuera. */
  function ubicar(c, p) {
    const { w, h } = tam(c), a = tam(p), cx = p.x + a.w / 2, cy = p.y + a.h / 2, abuelo = p.padre && S.cartas.find((x) => x.id === p.padre), base = abuelo ? Math.atan2(cy - abuelo.y - 100, cx - abuelo.x - 100) : -2.5;
    for (let r = Math.max(a.w, a.h) * .5 + 150; r < 3000; r += 45) for (let k = 0; k < 22; k++) { const g = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .29, x = cx + Math.cos(g) * r * 1.65 - w / 2, y = cy + Math.sin(g) * r * .74 - h / 2; if (!S.cartas.some((o) => { if (o === c || o.x == null) return false; const t = tam(o); return x < o.x + t.w + 26 && x + w + 26 > o.x && y < o.y + t.h + 30 && y + h + 30 > o.y; })) { c.x = Math.round(x); c.y = Math.round(y); return; } }
  }
  function encuadrar(cartas = S.cartas, todo) { if (columna() || !cartas.length) return; const t = cartas.filter((c) => c.x != null), a = Math.min(...t.map((c) => c.x)), b = Math.min(...t.map((c) => c.y)), c = Math.max(...t.map((q) => q.x + tam(q).w)), d = Math.max(...t.map((q) => q.y + tam(q).h)), W = caja.clientWidth, H = caja.clientHeight, z = Math.max(todo ? .3 : .6, Math.min(1, (W - 50) / (c - a), (H - 60) / (d - b))); S.V = { z, x: (W - (a + c) * z) / 2, y: (H - (b + d) * z) / 2 + 8 }; mundo.classList.add('suave'); ver(); setTimeout(() => mundo.classList.remove('suave'), 650); }

  const textoDe = (c) => ({ foto: `${c.dato?.titulo || c.busca}. ${c.porque || ''}`, dibujo: c.escena, afuera: `${c.dato?.titulo || ''} (${c.clase}). ${c.dato?.cuenta || c.porque}`, palabra: `${c.texto}: ${c.porque}`, musica: `${c.titulo}, ${c.autor}. ${c.porque || ''}`, colores: `${c.lista?.map((x) => x.nombre).join(', ')}. ${c.porque || ''}`, respuesta: [c.texto, ...(c.opciones || []).map((o) => o.t)].filter(Boolean).join('\n') }[c.tipo] || c.texto || '');
  async function imagenDe(c) { if (c.blob) return c.blob; if (/^data:/.test(c.dato.img)) { const [a, b] = c.dato.img.split(','); return new Blob([Uint8Array.from(atob(b), (x) => x.charCodeAt(0))], { type: a.slice(5).split(';')[0] }); } return (await fetch(c.dato.img)).blob(); }
  async function archivar(c) { if (c.archivo) return c.archivo; const b = c.tipo === 'dibujo' ? await aPng(c.blob) : await imagenDe(c); c.archivo = (await D.guardarArchivo(b, (c.dato?.titulo || c.escena || 'Imagen').slice(0, 60))).id; return c.archivo; }
  const tieneImagen = (c) => (c.tipo === 'foto' && c.dato?.img) || (c.tipo === 'dibujo' && c.blob);
  const pie = (c) => { const t = c.tipo === 'foto' ? [c.dato.titulo, c.dato.autor, c.dato.licencia, c.dato.fuente].filter(Boolean).join(', ').slice(0, 200) : ''; return t ? [{ type: 'text', text: t }] : []; };
  const parrafo = (t, marca) => ({ type: 'paragraph', content: [{ type: 'text', text: t, ...(marca ? { marks: [{ type: marca }] } : {}) }] });
  async function contenido(c) { const n = []; if (tieneImagen(c)) { try { n.push({ type: 'imagen', attrs: { archivo: await archivar(c) }, content: pie(c) }); } catch { aviso('Esa imagen no se dejó copiar. Te llevo el texto.'); } } if (!n.length || c.tipo === 'afuera') n.push({ type: 'blockquote', content: [parrafo(textoDe(c))] }); return n; }
  async function escribir(c) { const n = await contenido(c); op.abrir(D.crear({ tipo: 'Libre', proyecto: D.piezas.get(S.pieza)?.proyecto || D.ajustes.proyecto, texto: tieneImagen(c) ? '' : textoDe(c), doc: { type: 'doc', content: [...n, { type: 'paragraph' }] } })); }
  async function aLaPared(c) { const n = await contenido(c); D.crear({ tipo: 'Idea', proyecto: 'ideas', texto: textoDe(c).slice(0, 300), doc: { type: 'doc', content: [...n, { type: 'paragraph' }] } }); pegar(); aviso('Pegada en la pared, en Ideas.'); }
  async function comoTablero() {
    const nodes = [], edges = []; for (const c of S.cartas) { const t = tam(c), x = c.x ?? 0, y = c.y ?? nodes.length * 260, n = { id: c.id, x, y, width: Math.max(220, t.w), height: Math.max(120, t.h) }; if (tieneImagen(c)) { try { const a = await archivar(c); nodes.push({ ...n, type: 'file', file: 'archivos/imagen', archivo: a }); } catch { nodes.push({ ...n, type: 'text', text: textoDe(c) }); } } else nodes.push(c.tipo === 'semilla' && c.pieza ? { ...n, type: 'text', text: '', pieza: c.pieza } : { ...n, type: 'text', text: textoDe(c).slice(0, 1200), color: { pregunta: '6', giro: '2', prueba: '3', sonido: '5', palabra: '4' }[c.tipo] }); if (c.padre) edges.push({ id: D.nuevoId(), fromNode: c.padre, toNode: c.id }); }
    D.crear({ tipo: 'Tablero', titulo: 'Hilos de ' + (D.piezas.get(S.pieza) ? D.nombreDe(D.piezas.get(S.pieza)) : D.hoy()), proyecto: D.piezas.get(S.pieza)?.proyecto || D.ajustes.proyecto, lienzo: { nodes, edges } }); aviso('Guardado en Tableros.');
  }

  const audio = (u) => el('audio', { controls: true, preload: 'none', src: u, onplay: (e) => document.querySelectorAll('.h-carta audio').forEach((x) => x !== e.target && x.pause()) }), copiar = async (t) => { try { await navigator.clipboard.writeText(t); aviso('Copiado.'); } catch { aviso('No pude copiar. Seleccionalo a mano.'); } };
  function dibujarCarta(c) {
    const acc = el('footer', {}), d = el('article', { class: `h-carta t-${c.tipo}`, data: { id: c.id }, css: `--g:${((c.id.charCodeAt(c.id.length - 1) * 7) % 7 - 3) * .7}deg` }); c.nodo = d; const link = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, t);
    const cuerpo = {
      semilla: () => [el('div', { class: 'h-texto' }, c.texto.length > 420 ? c.texto.slice(0, 420).trimEnd() + ' …' : c.texto), c.lectura && el('p', { class: 'h-lectura' }, c.lectura)],
      foto: () => c.espera ? [el('div', { class: 'h-revela' }, 'Buscando una foto')] : c.dato?.img ? [el('img', { src: c.dato.img, alt: c.dato.titulo || c.busca, draggable: false, onload: () => { hilos(); }, onerror: () => { c.dato = { falta: true }; rehacer(c); } }), el('p', {}, c.porque), el('small', {}, [c.dato.titulo, c.dato.autor, c.dato.licencia].filter(Boolean).join(', ').slice(0, 130), ' ', c.dato.pagina && link('Ver original', c.dato.pagina))] : [el('p', { class: 'h-grande' }, c.porque), el('p', {}, link('Ver fotos de esto', `https://openverse.org/es/search/image?q=${encodeURIComponent(c.busca)}`)), enWeb && el('small', {}, `Para que las fotos aparezcan acá, falta agregar el conector “${CONECTOR}”.`)],
      dibujo: () => c.espera ? [el('div', { class: 'h-revela' }, 'Dibujando')] : c.dato?.img ? [el('img', { src: c.dato.img, alt: c.escena, draggable: false }), el('p', {}, c.porque)] : [el('p', { class: 'h-grande' }, c.escena)],
      afuera: () => c.espera ? [el('div', { class: 'h-revela' }, `Buscando: ${c.clase}`)] : [el('small', {}, c.clase), el('h3', {}, c.dato.titulo), el('small', {}, c.dato.autor), el('p', {}, c.dato.cuenta), el('p', { class: 'h-porque' }, c.porque), c.dato.url && link('Abrir', c.dato.url)],
      palabra: () => [el('h3', {}, c.texto), el('p', {}, c.porque), link('Buscarla en la RAE', 'https://dle.rae.es/' + encodeURIComponent(c.texto.toLowerCase()))],
      tuyo: () => [el('p', { class: 'h-grande' }, c.texto), el('small', {}, c.porque)],
      sonido: () => [el('p', { class: 'h-grande' }, c.texto), c.espera ? el('small', {}, 'Buscando el sonido') : c.dato?.audio && audio(c.dato.audio), c.dato?.audio && el('small', {}, [c.dato.titulo, c.dato.autor, c.dato.licencia].filter(Boolean).join(', ').slice(0, 110), ' ', c.dato.pagina && link('Ver original', c.dato.pagina))],
      musica: () => [c.dato?.img && el('img', { src: c.dato.img, alt: '', draggable: false, onload: hilos }), el('h3', {}, c.dato?.titulo || c.titulo), el('small', {}, [c.dato?.autor || c.autor, c.dato?.anio].filter(Boolean).join(', ')), c.espera ? el('small', {}, 'Buscando la canción') : c.dato?.audio && audio(c.dato.audio), el('p', {}, c.porque), link('Entera en YouTube', yt(c))],
      colores: () => [el('div', { class: 'h-tintas' }, c.lista.map((x) => el('button', { type: 'button', title: 'Copiar ' + x.hex, onclick: () => copiar(x.hex) }, el('i', { css: 'background:' + x.hex }), el('span', {}, x.nombre), el('small', {}, x.hex)))), c.porque && el('p', {}, c.porque)],
      respuesta: () => [el('p', { class: 'h-pedido' }, c.pedido, c.marcado && el('q', {}, c.marcado.t.length > 90 ? c.marcado.t.slice(0, 90) + '…' : c.marcado.t)), c.espera ? el('div', { class: 'h-revela' }, 'Pensando') : [c.texto && c.texto.split(/\n+/).map((x) => el('p', {}, x)), c.opciones?.length ? el('ul', { class: 'h-opciones' }, c.opciones.map((o) => el('li', {}, el('span', {}, o.t), o.nota && el('small', {}, o.nota), el('div', {}, op.insertar && (c.reemplaza && c.marcado ? boton('Cambiar', () => op.reemplazar(c.marcado, o.t), { class: 'h-tira' }) : boton('Poner en la hoja', () => op.insertar(o.t.split('\n').map((l) => ({ type: 'paragraph', content: l ? [{ type: 'text', text: l }] : [] }))), { class: 'h-tira' })), boton('Copiar', () => copiar(o.t)))))) : null, c.fuentes?.length ? el('p', { class: 'h-fuentes' }, 'De: ', c.fuentes.flatMap((f, i) => [i ? ', ' : '', link(f.titulo.slice(0, 60), f.url)])) : null]].flat(3)
    }[c.tipo]?.() || [el('p', { class: 'h-grande' }, c.texto)];
    if (c.tipo === 'respuesta' && !c.espera) acc.append(boton('Seguir con esto', () => op.enfocar?.(c), { class: 'h-tira' }), boton('Quitar', () => quitar(c)));
    d.append(el('i', { class: 'h-chinche' }), ...(c.tipo !== 'semilla' && c.tipo !== 'afuera' ? [el('h2', {}, NOMBRE[c.tipo])] : []), ...cuerpo.filter(Boolean), acc);
    if (c.tipo === 'semilla') acc.append(boton('Más hilos', () => tirar(c), { class: 'h-tira' }), c.pieza ? boton('Abrir el texto', () => op.abrir(D.piezas.get(c.pieza))) : ''); else if (c.tipo === 'respuesta') {} else if (!c.espera) acc.append(boton('Tirar de acá', () => tirar(c), { class: 'h-tira' }), op.insertar ? boton('Llevar al texto', async () => op.insertar(await contenido(c))) : c.tipo === 'tuyo' ? boton('Abrir', () => op.abrir(D.piezas.get(c.pieza))) : boton('Escribir', () => escribir(c)), boton('Más', (e) => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4, [{ n: 'Pegar en la pared', h: () => aLaPared(c) }, op.insertar && { n: 'Escribir en una hoja nueva', h: () => escribir(c) }, { n: 'No me sirve', h: () => quitar(c) }].filter(Boolean)); }, { 'aria-label': 'Más opciones' }));
    let mov = null; d.onpointerdown = (e) => { if (columna() || e.button || e.target.closest('button,a,audio,.h-opciones')) return; e.stopPropagation(); mov = { x: e.clientX, y: e.clientY, cx: c.x, cy: c.y, vx: 0 }; tocada = true; d.setPointerCapture(e.pointerId); mundo.append(d); };
    d.onpointermove = (e) => { if (!mov) return; const z = S.V.z, nx = mov.cx + (e.clientX - mov.x) / z; d.style.setProperty('--v', Math.max(-9, Math.min(9, (nx - c.x) * .5)) + 'deg'); c.x = nx; c.y = mov.cy + (e.clientY - mov.y) / z; d.style.left = c.x + 'px'; d.style.top = c.y + 'px'; c.nace = false; hilos(); }; d.onpointerup = d.onpointercancel = () => { mov = null; d.style.setProperty('--v', '0deg'); };
    return d;
  }
  const quitar = (c) => { const caen = [c]; for (const x of caen) caen.push(...S.cartas.filter((y) => y.padre === x.id)); S.cartas = S.cartas.filter((x) => !caen.includes(x)); caen.forEach((x) => x.nodo?.remove()); hilos(); };
  function poner(c, p) { c.id ||= D.nuevoId(); if (p) c.padre = p.id; S.cartas.push(c); if (!viva) return; const d = dibujarCarta(c); d.style.visibility = 'hidden'; mundo.append(d); if (p) ubicar(c, p); else if (c.x == null) { const o = S.cartas.filter((x) => x !== c && x.x != null); c.x = o.length ? Math.max(...o.map((x) => x.x)) + 900 : 0; c.y = 0; } d.style.left = c.x + 'px'; d.style.top = c.y + 'px'; d.style.visibility = ''; c.nace = true; d.classList.add('nace'); hilos(); setTimeout(() => { c.nace = false; d.classList.remove('nace'); }, 800); papel(); if (columna() && !p) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function rehacer(c) { if (!viva || !c.nodo?.isConnected) return; const v = c.nodo, n = dibujarCarta(c); n.style.left = c.x + 'px'; n.style.top = c.y + 'px'; v.replaceWith(n); n.classList.add('revelada'); hilos(); }

  /* Sale a buscar lo que cada carta promete. Lo que no aparece, se saca: no queda nada inventado. */
  async function completar(cartas, s, señal) {
    const fin = (c, x) => { c.espera = false; c.dato = x; if (c.tipo === 'dibujo' && x) c.blob = x.blob; if (c.tipo === 'afuera' && !x || c.tipo === 'musica' && x === null) quitar(c); else rehacer(c); }, de = (t) => cartas.filter((c) => c.tipo === t), va = (t, f) => de(t).map((c) => f(c).then((x) => fin(c, x), () => fin(c, undefined))), af = de('afuera');
    await Promise.all([...va('foto', (c) => M.foto(c, señal, S.fotos)), ...va('dibujo', (c) => M.dibujar(c, señal)), ...va('sonido', (c) => M.sonido(c, señal, S.fotos)), ...va('musica', (c) => M.musica(c, señal)), af.length && M.afuera(af, s, señal).then((l) => { af.forEach((c, i) => { fin(c, l[i]); if (l[i]) S.vistos.push(l[i].titulo); }); }, () => af.forEach((c) => fin(c, null)))].filter(Boolean));
  }
  /* Pedirle algo puntual. Contesta en una carta y, si trae imágenes o sonidos, cuelgan de ahí. */
  async function pedir(q, o = {}) {
    q = q.trim(); if (!q) return false; if (S.ocupada) { aviso('Esperá que termine lo anterior.'); return false; } if (!(await hayIA())) { if (!(await conectarIA())) return false; }
    const ctl = S.ocupada = new AbortController(), sem = S.cartas.findLast((x) => x.tipo === 'semilla'), p = S.cartas.includes(o.de) ? o.de : sem, nuevas = []; tocada = false; S.charla ||= [];
    const c = { tipo: 'respuesta', pedido: q, marcado: o.marcado || null, espera: true }; poner(c, p); if (columna()) c.nodo.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); else encuadrar(p ? [p, c] : [c]); decir('Pensando', () => ctl.abort());
    try {
      const s = { texto: o.texto ?? sem?.texto ?? '', marcado: o.marcado?.t, sobre: o.de && o.de.tipo !== 'semilla' ? textoDe(o.de) : '', charla: S.charla, vistos: S.vistos, lejos: S.lejos, avisar: (t) => decir(t, () => ctl.abort()) }, r = await M.pedir(q, s, ctl.signal);
      Object.assign(c, { espera: false, texto: r.texto, opciones: r.opciones, reemplaza: r.reemplaza, fuentes: r.fuentes }); rehacer(c); S.charla.push({ q: q + (o.marcado ? ` (sobre “${o.marcado.t.slice(0, 200)}”)` : ''), a: textoDe(c) }); if (columna()) c.nodo?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (r.medios.length) { decir('Saliendo a buscar', () => ctl.abort()); for (const m of r.medios) { if (ESPERAN.includes(m.tipo)) m.espera = true; poner(m, c); nuevas.push(m); await esp(150); } await completar(r.medios, s, ctl.signal); } return true;
    } catch (e) { quitar(c); if (e?.name !== 'AbortError' && e?.code !== 'cancelled') { console.warn(e?.code || e); aviso(M.MENSAJES[e?.code] || 'No pude contestarte. Fijate la conexión y probá otra vez.'); } return false; }
    finally { S.ocupada = null; decir(''); if (viva && !tocada) encuadrar([c, ...nuevas]); }
  }
  /* Tirar de una cosa: leer, colgar lo que ya está y salir a buscar el resto. */
  async function tirar(p) {
    if (S.ocupada) return aviso('Esperá que termine de tirar este hilo.'); const ctl = S.ocupada = new AbortController(), raiz = (x) => { while (x.padre) x = S.cartas.find((y) => y.id === x.padre) || { ...x, padre: null }; return x; }, sem = raiz(p); tocada = false; const nuevas = [];
    const s = { texto: sem.tipo === 'semilla' ? sem.texto : textoDe(sem), lejos: S.lejos, camino: p === sem ? '' : textoDe(p).slice(0, 600), vistos: S.vistos }; const pon = (c) => { poner(c, p); nuevas.push(c); };
    p.nodo?.classList.add('leyendo'); decir('Leyendo lo que escribiste', () => ctl.abort()); const lista = await hayIA();
    try {
      const pid = p === sem ? sem.pieza : p.pieza, r = await M.leer(p === sem ? s : lista ? s : { ...s, texto: textoDe(p) + '\n' + s.texto }, ctl.signal); if (r.lectura && p.tipo === 'semilla') { p.lectura = r.lectura; rehacer(p); }
      if (!r.cartas.length) { decir(''); return aviso(r.lectura || 'No encontré de dónde tirar. Probá con otro fragmento.'); }
      const mio = p === sem && !S.vistos.length ? M.tuyo(s.texto, pid) : null; if (mio) r.cartas.splice(3, 0, mio);
      for (const c of r.cartas) { S.vistos.push(textoDe(c).slice(0, 110)); if (ESPERAN.includes(c.tipo)) c.espera = true; pon(c); if (!tocada) encuadrar([p, ...nuevas]); await esp(150); }
      decir('Saliendo a buscar', () => ctl.abort());
      await completar(r.cartas, { ...s, lectura: r.lectura }, ctl.signal);
      decir('');
    } catch (e) { decir(''); if (e?.code !== 'cancelled' && e?.name !== 'AbortError') { console.warn(e); aviso(M.MENSAJES[e?.code] || 'No pude tirar de este hilo. Fijate la conexión y probá otra vez.'); } } finally { S.ocupada = null; p.nodo?.classList.remove('leyendo'); if (viva && !tocada) encuadrar([p, ...nuevas]); }
  }
  function decir(t, parar) { if (viva) estado.replaceChildren(...(t ? [el('span', {}, t), boton('Parar', parar)] : [])); }

  /* Mover y acercar la mesa */
  const dedos = new Map(); let pinza = 0; caja.onpointerdown = (e) => { if (columna() || e.target.closest('button,a,.h-estado') || !S.V) return; dedos.set(e.pointerId, e); const x = e.clientX - S.V.x, y = e.clientY - S.V.y; tocada = true; caja.setPointerCapture(e.pointerId); caja.onpointermove = (v) => { if (dedos.has(v.pointerId)) dedos.set(v.pointerId, v); if (dedos.size === 2) { const [a, b] = [...dedos.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinza) zoom(d / pinza, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); pinza = d; } else if (v.pointerId === e.pointerId) { S.V = { ...S.V, x: v.clientX - x, y: v.clientY - y }; ver(); } }; };
  caja.onpointerup = caja.onpointercancel = (e) => { dedos.delete(e.pointerId); pinza = 0; if (!dedos.size) caja.onpointermove = null; };
  const zoom = (k, cx, cy) => { const r = caja.getBoundingClientRect(), x = cx - r.left, y = cy - r.top, z = Math.max(.25, Math.min(1.8, S.V.z * k)); S.V = { x: x - (x - S.V.x) * z / S.V.z, y: y - (y - S.V.y) * z / S.V.z, z }; tocada = true; ver(); };
  caja.addEventListener('wheel', (e) => { if (columna() || !S.V) return; e.preventDefault(); if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { S.V = { ...S.V, x: S.V.x - (e.deltaX || e.deltaY) }; ver(); } else zoom(Math.exp(-e.deltaY * .0014), e.clientX, e.clientY); }, { passive: false });
  const ro = new ResizeObserver(() => { ver(); hilos(); }); ro.observe(caja);
  /* Lo que ya estaba en la mesa vuelve a su lugar. */
  for (const c of S.cartas) { const d = dibujarCarta(c); d.style.left = c.x + 'px'; d.style.top = c.y + 'px'; mundo.append(d); } hilos(); if (S.cartas.length) S.V ? ver() : encuadrar(); if (S.ocupada) decir('Saliendo a buscar', () => S.ocupada?.abort());
  return {
    empezar(texto, pieza) { texto = texto.trim(); if (D.palabras(texto) < 2) return aviso('Escribí o elegí un texto primero.'); if (S.ocupada) return aviso('Esperá que termine de tirar este hilo.'); S.pieza = pieza || null; if (S.cartas.length) limpiar(); const c = { tipo: 'semilla', texto, pieza: pieza || null }; poner(c); encuadrar([c]); return tirar(c); },
    pedir, limpiar, encuadrar, comoTablero, haySemilla: () => S.cartas.some((x) => x.tipo === 'semilla'), sembrar(texto, pieza) { if (D.palabras(texto) < 2) return; const c = { tipo: 'semilla', texto: texto.trim(), pieza: pieza || null }; S.pieza = pieza || null; poner(c); }, cerrar() { viva = false; ro.disconnect(); }
  };
  function limpiar() { S.cartas.forEach((c) => c.nodo?.remove()); S.cartas = []; S.vistos = []; S.charla = []; svg.replaceChildren(); }
}
async function aPng(blob) { const i = new Image(), u = URL.createObjectURL(blob); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 900; c.height = 1110; c.getContext('2d').drawImage(i, 0, 0, 900, 1110); URL.revokeObjectURL(u); return new Promise((r) => c.toBlob(r, 'image/png')); }

/* El renglón para pedir. `leer` dice sobre qué se pide en ese momento. */
export function pedidor(m, leer, antes, op) {
  let de = null; const i = el('textarea', { rows: 1, class: 'h-pide', placeholder: op?.angosto || innerWidth < 760 ? 'Pedile algo' : 'Pedile algo: otra forma de decirlo, un dato, imágenes', 'aria-label': 'Pedile algo a la IA' }), sobre = el('div', { class: 'h-sobre' }), poner = () => { sobre.replaceChildren(...(de ? [el('span', {}, 'Sigue de: ' + (de.pedido || '').slice(0, 60)), boton('Soltar', () => { de = null; poner(); })] : [])); };
  const alto = () => { i.style.height = 'auto'; i.style.height = Math.min(140, i.scrollHeight) + 'px'; }; i.oninput = alto;
  const ir = async (q) => { const t = q || i.value; if (!t.trim()) return i.focus(); const o = leer(); antes?.(); if (!q) { i.value = ''; alto(); } const d = de; de = null; poner(); if (!(await m.pedir(t, { ...o, ...(d ? { de: d, marcado: o.marcado || d.marcado } : {}) })) && !q && !i.value) { i.value = t; alto(); } }; i.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ir(); } };
  const nodo = el('div', { class: 'h-pedidor' }, sobre, el('div', { class: 'h-renglon' }, i, boton('Pedir', () => ir(), { class: 'fuerte' })), el('div', { class: 'h-rapidos' }, RAPIDOS.map(([n, q]) => boton(n, () => ir(q))), boton('Que lo lea alguien', (e) => { const r = e.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4, LECTORES.map(([n, q]) => ({ n, h: () => ir(q) })), '¿Quién lo lee?'); })));
  return { nodo, ir, enfocar(c) { de = c || null; poner(); i.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); i.focus(); } };
}
/* La página entera: arriba le das el texto, abajo la mesa. */
export function pagina(c, op) {
  const S = mesaGrande, ts = D.vivas((p) => D.esTexto(p) && D.palabras(p.texto || '') > 7).sort((a, b) => b.editada.localeCompare(a.editada)); let pieza = S.pieza;
  const area = el('textarea', { rows: 3, placeholder: 'Tirá acá lo que estás escribiendo: un verso, una escena, una idea a medias', 'aria-label': 'Lo que estás escribiendo', value: S.borrador || '' }); area.oninput = () => { S.borrador = area.value; pieza = null; sel.value = ''; }; area.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ir(); } };
  const elegir = (p) => { area.value = S.borrador = p.texto.trim(); pieza = p.id; }, sel = el('select', { 'aria-label': 'Usar un texto mío', onchange: (e) => { const p = D.piezas.get(e.target.value); if (p) elegir(p); } }, el('option', { value: '' }, 'Usar un texto mío'), ts.map((p) => el('option', { value: p.id, selected: p.id === pieza }, D.nombreDe(p).slice(0, 50))));
  const grado = el('input', { type: 'range', min: 0, max: 2, step: 1, value: S.lejos, 'aria-label': 'Qué tan lejos busca' }), dice = el('output', {}, M.LEJOS[S.lejos]); grado.oninput = () => { S.lejos = +grado.value; dice.textContent = M.LEJOS[S.lejos]; };
  const cab = el('div', { class: 'h-cab' }), lugar = el('div', { class: 'h-lugar' }), ir = () => { cab.classList.add('chica'); c.classList.add('con-mesa'); return m.empezar(area.value, pieza); };
  cab.append(area, el('div', { class: 'h-mandos' }, sel, el('label', { class: 'h-lejos' }, grado, dice), boton('Tirar del hilo', ir, { class: 'fuerte h-ir' }), ts.length ? boton('Sorprendeme', () => { elegir(ts[Math.random() * ts.length | 0]); sel.value = pieza; ir(); }) : ''), el('div', { class: 'h-mandos h-despues' }, boton('Ver todo', () => m.encuadrar(undefined, true)), boton('Guardar como tablero', () => m.comoTablero()), boton('Limpiar la mesa', () => { if (S.ocupada) return; m.limpiar(); c.classList.remove('con-mesa'); })));
  let pide; op.enfocar = (x) => pide.enfocar(x); const m = mesa(lugar, S, op);
  const conMesa = () => { cab.classList.add('chica'); c.classList.add('con-mesa'); const t = area.value.trim(), u = S.cartas.findLast((x) => x.tipo === 'semilla'); if (t && u?.texto !== t) m.sembrar(t, pieza); }; pide = pedidor(m, () => ({ texto: area.value }), conMesa);
  const ia = el('div', { class: 'h-ia', hidden: true }, el('p', {}, 'Para que lea de verdad y le puedas pedir cosas, conectá la IA. Es gratis y se hace una sola vez.'), boton('Conectar la IA', async () => { if (await conectarIA()) ia.hidden = true; }, { class: 'fuerte' })); hayIA().then((x) => { ia.hidden = x || enWeb; });
  c.append(ia, cab, pide.nodo, lugar); if (S.cartas.length) c.classList.add('con-mesa');
  if (op.semilla) { const { texto, pieza: q } = op.semilla; area.value = S.borrador = texto; pieza = q; sel.value = q || ''; setTimeout(ir, 60); }
  return () => m.cerrar();
}
