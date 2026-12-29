/* Piezas propias del editor: estilos de párrafo, imagen, adjunto, reproductor, salto de página, nota al pie, comentario, enlace interno. */
import { Extension, Node, Mark, mergeAttributes } from '@tiptap/core';
import { urlDe, db, piezas, nombreDe } from './datos.js';

const num = (n) => ({ default: n, parseHTML: () => n });
export const Parrafos = Extension.create({
  name: 'parrafos',
  addGlobalAttributes() {
    const estilo = (k, css) => ({ default: null, parseHTML: (el) => el.getAttribute('data-' + k), renderHTML: (a) => (a[k] == null ? {} : { ['data-' + k]: a[k], style: css(a[k]) }) });
    return [{ types: ['paragraph', 'heading'], attributes: {
      sangria: estilo('sangria', (v) => `margin-left:${v * 36}px`), primera: estilo('primera', (v) => `text-indent:${v}px`),
      interlinea: estilo('interlinea', (v) => `line-height:${v}`), antes: estilo('antes', (v) => `margin-top:${v}px`), despues: estilo('despues', (v) => `margin-bottom:${v}px`),
      /* Otras maneras de decir el mismo verso: { i: cuál está puesta, l: [contenidos] }. El lugar de la puesta va en null. */
      caminos: { default: null, keepOnSplit: false, parseHTML: (el) => { try { return JSON.parse(el.getAttribute('data-caminos')); } catch { return null; } }, renderHTML: (a) => (a.caminos?.l?.length > 1 ? { 'data-caminos': JSON.stringify(a.caminos), 'data-n': `${a.caminos.i + 1} de ${a.caminos.l.length}` } : {}) },
      variante: { default: null, parseHTML: (el) => el.getAttribute('data-variante'), renderHTML: (a) => (a.variante ? { 'data-variante': a.variante } : {}) }
    } }];
  },
  addCommands() {
    const cada = (fn) => ({ tr, state, dispatch }) => {
      const { from, to } = state.selection; let toco = false;
      state.doc.nodesBetween(from, to, (n, pos) => { if (n.type.name === 'paragraph' || n.type.name === 'heading') { const a = fn(n.attrs); if (a) { tr.setNodeMarkup(pos, undefined, { ...n.attrs, ...a }); toco = true; } } });
      if (toco && dispatch) dispatch(tr); return toco;
    };
    return { parrafo: (a) => cada(() => a), sangrar: (d) => cada((x) => { const v = Math.max(0, Math.min(8, (+x.sangria || 0) + d)); return v === (+x.sangria || 0) ? null : { sangria: v || null }; }) };
  }
});

export const Imagen = Node.create({
  name: 'imagen', group: 'block', content: 'inline*', draggable: true, isolating: true,
  addAttributes() { return { archivo: { default: null, parseHTML: (e) => e.getAttribute('data-archivo') }, src: { default: null, parseHTML: (e) => e.querySelector('img')?.getAttribute('src') }, ancho: { default: 70, parseHTML: (e) => +e.getAttribute('data-ancho') || 70 }, lado: { default: 'center', parseHTML: (e) => e.getAttribute('data-lado') || 'center' }, alt: { default: '', parseHTML: (e) => e.querySelector('img')?.alt || '' } }; },
  parseHTML() { return [{ tag: 'figure[data-imagen]', contentElement: 'figcaption' }]; },
  renderHTML({ node: { attrs: a } }) { return ['figure', { 'data-imagen': '', 'data-archivo': a.archivo, 'data-ancho': a.ancho, 'data-lado': a.lado }, ['img', { src: a.src, alt: a.alt }], ['figcaption', 0]]; },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement('figure'), marco = document.createElement('div'), img = document.createElement('img'), pie = document.createElement('figcaption'), barra = document.createElement('div'), tirador = document.createElement('span');
      marco.className = 'marco'; marco.contentEditable = 'false'; barra.className = 'barra-img'; tirador.className = 'tirador'; tirador.title = 'Arrastrá para cambiar el tamaño';
      marco.append(img, tirador, barra); dom.append(marco, pie); let n = node;
      const poner = (a) => editor.chain().command(({ tr }) => { tr.setNodeMarkup(getPos(), undefined, { ...n.attrs, ...a }); return true; }).run();
      for (const [t, f] of [['Izquierda', () => poner({ lado: 'left' })], ['Centro', () => poner({ lado: 'center' })], ['Derecha', () => poner({ lado: 'right' })], ['Todo el ancho', () => poner({ ancho: 100, lado: 'center' })], ['Quitar', () => editor.chain().command(({ tr }) => { tr.delete(getPos(), getPos() + n.nodeSize); return true; }).run()]]) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = f; barra.append(b); }
      const pintar = () => { dom.dataset.lado = n.attrs.lado; dom.style.width = n.attrs.ancho + '%'; img.alt = n.attrs.alt || ''; pie.dataset.vacio = n.content.size ? '' : 'Pie de foto'; };
      const cargar = async () => { img.src = (n.attrs.archivo && await urlDe(n.attrs.archivo)) || n.attrs.src || ''; }; cargar(); pintar();
      tirador.onpointerdown = (e) => { e.preventDefault(); tirador.setPointerCapture(e.pointerId); const x0 = e.clientX, w0 = dom.getBoundingClientRect().width, W = w0 / n.attrs.ancho * 100; let a = n.attrs.ancho; tirador.onpointermove = (v) => { a = Math.round(Math.max(12, Math.min(100, (w0 + (v.clientX - x0) * (n.attrs.lado === 'center' ? 2 : 1)) / W * 100))); dom.style.width = a + '%'; }; tirador.onpointerup = () => { tirador.onpointermove = tirador.onpointerup = null; poner({ ancho: a }); }; };
      return { dom, contentDOM: pie, update(m) { if (m.type !== n.type) return false; const otra = m.attrs.archivo !== n.attrs.archivo; n = m; pintar(); if (otra) cargar(); return true; }, ignoreMutation: (m) => !pie.contains(m.target) || m.target === pie && m.type === 'attributes', stopEvent: (e) => marco.contains(e.target) && !/^drag/.test(e.type) };
    };
  }
});

export const Adjunto = Node.create({
  name: 'adjunto', group: 'block', atom: true, draggable: true,
  addAttributes() { return { archivo: num(null), nombre: num(''), tipo: num('') }; },
  parseHTML() { return [{ tag: 'div[data-adjunto]', getAttrs: (e) => ({ archivo: e.dataset.adjunto, nombre: e.dataset.nombre, tipo: e.dataset.tipo }) }]; },
  renderHTML({ node: { attrs: a } }) { return ['div', { 'data-adjunto': a.archivo, 'data-nombre': a.nombre, 'data-tipo': a.tipo }, a.nombre]; },
  addNodeView() {
    return ({ node }) => {
      const a = node.attrs, dom = document.createElement('div'); dom.className = 'adjunto'; dom.contentEditable = 'false';
      const t = document.createElement('strong'); t.textContent = a.nombre; dom.append(t);
      if (a.tipo.startsWith('audio')) { const s = document.createElement('audio'); s.controls = true; urlDe(a.archivo).then((u) => { if (u) s.src = u; }); dom.append(s); }
      else { const b = document.createElement('button'); b.type = 'button'; b.textContent = a.tipo.includes('pdf') ? 'Abrir al costado' : 'Descargar'; b.onclick = () => document.dispatchEvent(new CustomEvent('abrir-archivo', { detail: a.archivo })); dom.append(b); if (a.tipo.includes('pdf')) db.archivos.get(a.archivo).then((x) => { if (x?.mini) { const i = document.createElement('img'); i.src = x.mini; i.alt = ''; dom.prepend(i); } }); }
      return { dom, stopEvent: (e) => !/^drag/.test(e.type) && e.target !== dom };
    };
  }
});

export function leerEnlace(u) {
  let m;
  try { const x = new URL(u); if (!/^https?:$/.test(x.protocol)) return null; } catch { return null; }
  if ((m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})/))) return { src: 'https://www.youtube-nocookie.com/embed/' + m[1], alto: 56.25 };
  if ((m = u.match(/vimeo\.com\/(\d+)/))) return { src: 'https://player.vimeo.com/video/' + m[1], alto: 56.25 };
  if ((m = u.match(/open\.spotify\.com\/(?:intl-\w+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/))) return { src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, px: m[1] === 'track' || m[1] === 'episode' ? 152 : 352 };
  return { src: null };
}
export const Reproductor = Node.create({
  name: 'reproductor', group: 'block', atom: true, draggable: true,
  addAttributes() { return { url: num('') }; },
  parseHTML() { return [{ tag: 'div[data-reproductor]', getAttrs: (e) => ({ url: e.dataset.reproductor }) }]; },
  renderHTML({ node }) { return ['div', { 'data-reproductor': node.attrs.url }, ['a', { href: node.attrs.url }, node.attrs.url]]; },
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('div'), l = leerEnlace(node.attrs.url), a = document.createElement('a'); dom.className = 'reproductor'; dom.contentEditable = 'false';
      if (l?.src && !globalThis.claude?.use) { const f = document.createElement('iframe'); f.src = l.src; f.allow = 'encrypted-media; fullscreen; picture-in-picture'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'Reproductor'; f.style.cssText = l.px ? `height:${l.px}px` : 'aspect-ratio:16/9'; dom.append(f); }
      a.href = node.attrs.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = node.attrs.url; dom.append(a); return { dom };
    };
  }
});

export const SaltoPagina = Node.create({ name: 'saltoPagina', group: 'block', atom: true, selectable: true, parseHTML: () => [{ tag: 'div[data-salto]' }], renderHTML: () => ['div', { 'data-salto': '', class: 'salto' }], addCommands() { return { saltar: () => ({ chain }) => chain().insertContent([{ type: 'saltoPagina' }, { type: 'paragraph' }]).run() }; }, addKeyboardShortcuts() { return { 'Mod-Enter': () => this.editor.commands.saltar() }; } });

export const NotaPie = Node.create({
  name: 'notaPie', group: 'inline', inline: true, atom: true, marks: '',
  addAttributes() { return { texto: num('') }; },
  parseHTML: () => [{ tag: 'sup[data-nota]', getAttrs: (e) => ({ texto: e.dataset.nota }) }],
  renderHTML: ({ node }) => ['sup', { 'data-nota': node.attrs.texto, class: 'nota-pie', title: node.attrs.texto }]
});

export const Ref = Node.create({
  name: 'ref', group: 'inline', inline: true, atom: true,
  addAttributes() { return { id: num(null), nombre: num('') }; },
  parseHTML: () => [{ tag: 'a[data-ref]', getAttrs: (e) => ({ id: e.dataset.ref, nombre: e.textContent }) }],
  renderHTML: ({ node }) => { const p = piezas.get(node.attrs.id); return ['a', { 'data-ref': node.attrs.id, class: 'ref' + (p && !p.borrada ? '' : ' rota') }, p ? nombreDe(p) : node.attrs.nombre]; },
  renderText: ({ node }) => { const p = piezas.get(node.attrs.id); return p ? nombreDe(p) : node.attrs.nombre; }
});

export const Comentario = Mark.create({
  name: 'comentario', inclusive: false, excludes: '',
  addAttributes() { return { id: num(null), texto: num('') }; },
  parseHTML: () => [{ tag: 'span[data-comentario]', getAttrs: (e) => ({ id: e.dataset.comentario, texto: e.dataset.texto }) }],
  renderHTML: ({ HTMLAttributes: a }) => ['span', { 'data-comentario': a.id, 'data-texto': a.texto, class: 'comentario', title: a.texto }, 0]
});
export { mergeAttributes };
