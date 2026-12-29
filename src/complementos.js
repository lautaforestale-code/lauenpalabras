/* Comportamientos del editor que dibujan sobre el texto sin tocarlo. */
import { Extension } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { closeHistory } from '@tiptap/pm/history';
import { computePosition, flip, shift, offset } from '@floating-ui/dom';
import { clasificar } from './fountain.js';
import { revisar } from './gramatica.js';
import { AUTO } from './lexico.js';
import { ajustes } from './datos.js';

/* ---- Trabajador de lengua ---- */
let obrero, n = 0; const esperas = new Map();
export function lengua(m) {
  if (!obrero) obrero = import('./corrector.worker.js?worker&inline').then(({ default: W }) => { const w = new W(); w.onmessage = ({ data: { id, r } }) => { esperas.get(id)?.(r); esperas.delete(id); }; w.postMessage({ dicc: ajustes.dicc }); return w; });
  return obrero.then((w) => new Promise((ok) => { if (m.dicc) { w.postMessage(m); return ok(); } const id = ++n; esperas.set(id, ok); w.postMessage({ id, ...m }); }));
}

/* ---- Bloques de texto con su mapa de posiciones (los átomos cuentan como un carácter) ---- */
const textoDe = (b) => b.textBetween(0, b.content.size, '\ufffc', '\ufffc');
const bloques = (doc) => { const r = []; doc.descendants((b, pos) => { if (b.isTextblock) { r.push([b, pos + 1]); return false; } }); return r; };
export const lineas = (doc) => { const r = []; doc.forEach((b, pos) => r.push([b.isTextblock ? textoDe(b) : '', pos, b])); return r; };

/* ---- Guion: formato Fountain en vivo ---- */
export const kGuion = new PluginKey('guion');
export const Guion = Extension.create({
  name: 'guion', addOptions: () => ({ activo: () => false }),
  addProseMirrorPlugins() {
    const hacer = (doc) => { if (!this.options.activo()) return DecorationSet.empty; const ls = lineas(doc), ts = clasificar(ls.map((l) => l[0])); return DecorationSet.create(doc, ls.map(([, pos, b], i) => Decoration.node(pos, pos + b.nodeSize, { class: 'f-' + ts[i] }))); };
    return [new Plugin({ key: kGuion, state: { init: (_, s) => hacer(s.doc), apply: (tr, v) => (tr.docChanged || tr.getMeta('repintar') ? hacer(tr.doc) : v) }, props: { decorations: (s) => kGuion.getState(s) } })];
  }
});

/* ---- Buscar y reemplazar ---- */
export const kBuscar = new PluginKey('buscar');
export const Buscar = Extension.create({
  name: 'buscar',
  addStorage: () => ({ q: '', caja: false, entera: false, i: 0, r: [] }),
  addCommands() {
    const st = () => this.storage;
    const ir = (ed, d) => { const s = st(); if (!s.r.length) return false; s.i = (s.i + d + s.r.length) % s.r.length; const [a, b] = s.r[s.i]; ed.view.dispatch(ed.state.tr.setSelection(TextSelection.create(ed.state.doc, a, b)).setMeta(kBuscar, 1)); const el = ed.view.domAtPos(a).node; (el.nodeType === 1 ? el : el.parentElement)?.scrollIntoView({ block: 'center' }); return true; };
    return {
      buscarTexto: (o) => ({ editor: ed }) => { Object.assign(st(), o, { i: 0 }); setTimeout(() => ed.view.dispatch(ed.state.tr.setMeta(kBuscar, 1))); return true; },
      siguiente: (d = 1) => ({ editor: ed }) => { setTimeout(() => ir(ed, d)); return true; },
      reemplazar: (x) => ({ tr, dispatch, editor: ed }) => { const s = st(), m = s.r[s.i]; if (!m) return false; if (dispatch) { x ? tr.insertText(x, m[0], m[1]) : tr.delete(m[0], m[1]); setTimeout(() => { s.i = Math.max(0, s.i - 1); ir(ed, s.i || s.r.length < 2 ? 0 : 0); }); } return true; },
      reemplazarTodo: (x) => ({ tr, dispatch }) => { const s = st(); if (!s.r.length) return false; if (dispatch) for (const [a, b] of [...s.r].reverse()) x ? tr.insertText(x, a, b) : tr.delete(a, b); return true; }
    };
  },
  addProseMirrorPlugins() {
    const s = this.storage;
    const hacer = (doc) => {
      s.r = []; if (!s.q) return DecorationSet.empty; const q = s.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), re = new RegExp(s.entera ? `(?<![\\p{L}\\p{N}])${q}(?![\\p{L}\\p{N}])` : q, s.caja ? 'gu' : 'giu');
      for (const [b, ini] of bloques(doc)) for (const m of textoDe(b).matchAll(re)) if (m[0]) s.r.push([ini + m.index, ini + m.index + m[0].length]);
      s.i = Math.min(s.i, Math.max(0, s.r.length - 1)); return DecorationSet.create(doc, s.r.map(([a, b], i) => Decoration.inline(a, b, { class: i === s.i ? 'hallado actual' : 'hallado' })));
    };
    return [new Plugin({ key: kBuscar, state: { init: () => DecorationSet.empty, apply: (tr, v) => (tr.getMeta(kBuscar) || (tr.docChanged && s.q) ? hacer(tr.doc) : v) }, props: { decorations: (e) => kBuscar.getState(e) } })];
  }
});

/* ---- Corrector: ortografía (obrero) y gramática (local). Revisa solo los párrafos que cambiaron. ---- */
export const kCorr = new PluginKey('corrector');
export const Corrector = Extension.create({
  name: 'corrector', addOptions: () => ({ modo: () => 'Libre', activo: () => true, alPedirMenu: () => {} }),
  addStorage: () => ({ cache: new Map(), ajenos: new Map() }),
  addProseMirrorPlugins() {
    const o = this.options, st = this.storage; let reloj;
    const correr = async (view) => {
      if (view.isDestroyed) return; const m = o.modo(), orto = o.activo('corrector'), gram = o.activo('gramatica');
      const bs = bloques(view.state.doc), tipos = m === 'Guion' ? clasificar(bs.map(([b]) => textoDe(b))) : null;
      const salta = (i) => tipos && !['accion', 'dialogo', 'centrado', 'sinopsis'].includes(tipos[i]), clave = (t) => (m === 'Poema' || m === 'Canción' ? 'P' : 'R') + orto + gram + t;
      const falta = [...new Set(bs.filter(([b], i) => !salta(i) && !st.cache.has(clave(textoDe(b)))).map(([b]) => textoDe(b)))];
      if (falta.length) { const r = orto ? await lengua({ revisar: falta }) : falta.map(() => []); falta.forEach((t, i) => st.cache.set(clave(t), { orto: r[i], gram: gram ? revisar(t, m === 'Poema' || m === 'Canción') : [] })); if (st.cache.size > 4000) st.cache.clear(); }
      if (view.isDestroyed) return; const doc = view.state.doc, sel = view.state.selection, D = [];
      bloques(doc).forEach(([b, ini], i) => {
        if (salta(i)) return; const t = textoDe(b), c = st.cache.get(clave(t)); if (!c) return; const usado = [];
        const en = (a, z) => sel.empty && view.hasFocus() && sel.from === ini + z && a >= 0;
        for (const [a, z] of c.orto) { if (en(a, z)) continue; usado.push([a, z]); D.push(Decoration.inline(ini + a, ini + z, { class: 'falta orto' }, { orto: t.slice(a, z) })); }
        for (const e of [...c.gram, ...(st.ajenos.get(t) || [])]) if (e.f > e.i && !en(e.i, e.f) && !usado.some(([a, z]) => a < e.f && z > e.i) && !ajustes.dicc.includes('!' + t.slice(e.i, e.f))) D.push(Decoration.inline(ini + e.i, ini + e.f, { class: 'falta gram' }, { gram: e }));
      });
      view.dispatch(view.state.tr.setMeta(kCorr, DecorationSet.create(doc, D)).setMeta('addToHistory', false));
    };
    this.storage.ya = (view) => correr(view);
    const pedir = (view, ms = 350) => { clearTimeout(reloj); reloj = setTimeout(() => correr(view).catch(console.error), ms); };
    return [new Plugin({
      key: kCorr,
      state: { init: () => DecorationSet.empty, apply: (tr, v) => tr.getMeta(kCorr) || (tr.docChanged ? v.map(tr.mapping, tr.doc) : v) },
      view: (view) => { pedir(view, 50); return { update: (v, prev) => { if (!prev.doc.eq(v.state.doc) || v.state.selection.from !== prev.selection.from) pedir(v); }, destroy: () => clearTimeout(reloj) }; },
      props: {
        decorations: (s) => kCorr.getState(s),
        handleTextInput(view, from, to, texto) {
          if (!ajustes.autocorregir || !/^[\s.,;:!?)»”]$/.test(texto) || from !== to || o.modo() === 'Guion') return false;
          const $f = view.state.doc.resolve(from); if (!$f.parent.isTextblock) return false; const w = $f.parent.textBetween(0, $f.parentOffset, '\ufffc', '\ufffc').match(/[\p{L}]+$/u)?.[0]; if (!w) return false;
          let c = AUTO[w.toLowerCase()]; if (!c || ajustes.dicc.includes(w.toLowerCase())) return false; if (/^\p{Lu}/u.test(w)) c = c[0].toUpperCase() + c.slice(1);
          view.dispatch(view.state.tr.insertText(texto, from)); view.dispatch(closeHistory(view.state.tr).insertText(c, from - w.length, from)); return true;
        },
        handleDOMEvents: {
          contextmenu(view, e) { if (matchMedia('(pointer:coarse)').matches) return false; const p = view.posAtCoords({ left: e.clientX, top: e.clientY }); if (!p) return false; e.preventDefault(); o.alPedirMenu(view, p.pos, e.clientX, e.clientY, false); return true; },
          click(view, e) { const f = e.target.closest?.('.falta'); if (!f || !view.state.selection.empty) return false; const p = view.posAtCoords({ left: e.clientX, top: e.clientY }); if (p) o.alPedirMenu(view, p.pos, e.clientX, e.clientY, true); return false; }
        }
      }
    })];
  }
});
export const faltaEn = (state, pos) => kCorr.getState(state)?.find(pos, pos)[0];

/* ---- Sílabas por verso ---- */
export const kSil = new PluginKey('silabas');
export const Silabas = Extension.create({
  name: 'silabas', addOptions: () => ({ activo: () => false }),
  addProseMirrorPlugins() {
    const o = this.options; let reloj, eran = false; const cache = new Map();
    const correr = async (v) => {
      if (v.isDestroyed) return; if (!o.activo()) { if (eran) { eran = false; v.dispatch(v.state.tr.setMeta(kSil, DecorationSet.empty)); } return; } eran = true;
      const falta = [...new Set(bloques(v.state.doc).map(([b]) => b.textContent).filter((t) => !cache.has(t)))]; if (falta.length) (await lengua({ silabas: falta })).forEach((x, i) => cache.set(falta[i], x));
      if (v.isDestroyed) return; v.dispatch(v.state.tr.setMeta('addToHistory', false).setMeta(kSil, DecorationSet.create(v.state.doc, bloques(v.state.doc).filter(([b]) => cache.get(b.textContent) && !esParte(b.textContent)).map(([b, i]) => Decoration.node(i - 1, i - 1 + b.nodeSize, { 'data-silabas': String(cache.get(b.textContent)) })))));
    };
    this.storage.ya = correr;
    return [new Plugin({ key: kSil, state: { init: () => DecorationSet.empty, apply: (tr, v) => tr.getMeta(kSil) || (tr.docChanged ? v.map(tr.mapping, tr.doc) : v) }, view: (v) => { reloj = setTimeout(() => correr(v), 60); return { update: (w, p) => { if (!p.doc.eq(w.state.doc)) { clearTimeout(reloj); reloj = setTimeout(() => correr(w), 250); } }, destroy: () => clearTimeout(reloj) }; }, props: { decorations: (s) => kSil.getState(s) } })];
  }
});

/* ---- Rimas de colores ---- */
export const kRim = new PluginKey('rimas');
export const Rimas = Extension.create({
  name: 'rimas', addOptions: () => ({ activo: () => false }),
  addProseMirrorPlugins() {
    const o = this.options; let reloj, eran = false, turno = 0;
    const correr = async (v) => {
      if (v.isDestroyed) return; if (!o.activo()) { if (eran) { eran = false; v.dispatch(v.state.tr.setMeta(kRim, DecorationSet.empty).setMeta('addToHistory', false)); } return; } eran = true;
      const t = ++turno, bs = bloques(v.state.doc), doc = v.state.doc, r = await lengua({ rimas: bs.map(([b]) => textoDe(b)) }); if (v.isDestroyed || t !== turno || !v.state.doc.eq(doc)) return;
      v.dispatch(v.state.tr.setMeta('addToHistory', false).setMeta(kRim, DecorationSet.create(doc, bs.flatMap(([, ini], i) => r[i].map(([a, z, g, m]) => Decoration.inline(ini + a, ini + z, { class: `rima r${g}${m ? ' media' : ''}` }))))));
    };
    this.storage.ya = correr; const pedir = (v, ms) => { clearTimeout(reloj); reloj = setTimeout(() => correr(v).catch(console.error), ms); };
    return [new Plugin({ key: kRim, state: { init: () => DecorationSet.empty, apply: (tr, v) => tr.getMeta(kRim) || (tr.docChanged ? v.map(tr.mapping, tr.doc) : v) }, view: (v) => { pedir(v, 60); return { update: (w, p) => { if (!p.doc.eq(w.state.doc)) pedir(w, 220); }, destroy: () => clearTimeout(reloj) }; }, props: { decorations: (s) => kRim.getState(s) } })];
  }
});
/* ---- El verso elegido, y las partes de una canción: [Estribillo] ---- */
export const esParte = (t) => /^\s*\[.{1,40}\]\s*$/.test(t);
export const versoEn = (s) => { const f = s.selection.$from; for (let d = f.depth; d > 0; d--) if (f.node(d).isTextblock) return { pos: f.before(d), nodo: f.node(d), suelto: d === 1, n: f.index(0) }; return null; };
export const Marcas = Extension.create({
  name: 'marcas', addOptions: () => ({ elegido: () => false, cancion: () => false }),
  addProseMirrorPlugins() { const o = this.options; return [new Plugin({ props: { decorations: (s) => { const d = []; if (o.elegido()) { const v = versoEn(s); if (v) d.push(Decoration.node(v.pos, v.pos + v.nodo.nodeSize, { class: 'elegido' })); } if (o.cancion()) s.doc.forEach((b, pos) => { if (b.isTextblock && esParte(b.textContent)) d.push(Decoration.node(pos, pos + b.nodeSize, { class: 'parte' })); }); return DecorationSet.create(s.doc, d); } } })]; }
});

/* ---- Hojas: corta el texto en páginas reales, también a mitad de un párrafo ---- */
export const kPag = new PluginKey('paginas');
export const Paginas = Extension.create({
  name: 'paginas', addOptions: () => ({ medidas: () => null, alContar: () => {} }),
  addProseMirrorPlugins() {
    const o = this.options; let reloj, firma = '';
    const correr = (view) => {
      if (view.isDestroyed || !view.dom.isConnected) return; const m = o.medidas(); const poner = (d) => view.dispatch(view.state.tr.setMeta(kPag, d).setMeta('addToHistory', false));
      const habia = kPag.getState(view.state).find().length; if (!m) { if (habia) poner(DecorationSet.empty); firma = ''; o.alContar(0); return; }
      const arriba = view.dom.closest('[data-rollo]')?.scrollTop; if (habia) poner(DecorationSet.empty);
      const caja = view.dom.getBoundingClientRect(), z = caja.width / view.dom.offsetWidth || 1, y0 = caja.top + m.arriba * z, Y = (v) => (v - y0) / z, H = m.alto - m.arriba - m.abajo, cortes = []; let ini = 0, fin = 0;
      const cortar = (pos, y, linea, izq) => { cortes.push({ pos, linea, izq, libre: Math.max(0, H - (y - ini)) }); ini = y; };
      view.state.doc.forEach((b, pos) => {
        const el = view.nodeDOM(pos); if (!el?.getBoundingClientRect) return; const r = el.getBoundingClientRect(), top = Y(r.top), bot = Y(r.bottom);
        if (b.type.name === 'saltoPagina') { cortar(pos + b.nodeSize, bot, false, 0); fin = bot; return; }
        const izq = (r.left - caja.left) / z - m.izq;
        if (bot - ini > H + 1) {
          if (!b.isTextblock || !b.content.size) { if (top > ini + 1) cortar(pos, top, false, 0); }
          else {
            let desde = pos + 1; const hasta = pos + b.nodeSize - 1;
            for (let v = 0; v < 200 && bot - ini > H + 1; v++) {
              let lo = desde, hi = hasta; const pasa = (q) => Y(view.coordsAtPos(q, 1).bottom) - ini > H; if (!pasa(hi) && Y(view.coordsAtPos(hi, -1).bottom) - ini <= H) break;
              while (lo < hi) { const c = (lo + hi) >> 1; if (pasa(c)) hi = c; else lo = c + 1; }
              if (lo >= hasta) break; const yl = Y(view.coordsAtPos(lo, 1).top); if (lo <= pos + 1) { if (top <= ini + 1) break; cortar(pos, top, false, 0); } else { cortar(lo, yl, true, izq); desde = lo + 1; }
            }
          }
        }
        fin = bot;
      });
      const total = cortes.length + 1, G = 28;
      const hacer = (c, i) => () => {
        const s = document.createElement(c.linea ? 'span' : 'div'); s.className = 'corte'; s.contentEditable = 'false'; s.setAttribute('aria-hidden', 'true');
        s.style.cssText = `height:${c.libre + m.abajo + G + m.arriba}px;margin-left:${-(m.izq + c.izq)}px;width:${m.ancho}px;--libre:${c.libre}px;--abajo:${m.abajo}px;--arriba:${m.arriba}px;--g:${G}px;--izq:${m.izq}px;--der:${m.der}px`;
        const p = document.createElement('i'), g = document.createElement('b'), e = document.createElement('i'); p.className = 'pie-h'; e.className = 'enc-h'; p.textContent = m.pie(i + 1, total); e.textContent = m.encabezado(i + 2, total); s.append(p, g, e); return s;
      };
      const D = cortes.map((c, i) => Decoration.widget(c.pos, hacer(c, i), { side: -1, ignoreSelection: true, key: `c${i}-${Math.round(c.libre)}-${total}-${m.clave}`, marks: [] }));
      poner(DecorationSet.create(view.state.doc, D)); view.dom.style.setProperty('--resto', Math.max(0, H - (fin - ini)) + 'px'); view.dom.dataset.enc = m.encabezado(1, total); view.dom.dataset.pie = m.pie(total, total);
      const ro = view.dom.closest('[data-rollo]'); if (ro && arriba != null) ro.scrollTop = arriba; o.alContar(total);
    };
    const pedir = (v, ms = 280) => { clearTimeout(reloj); reloj = setTimeout(() => correr(v), ms); }; this.storage.ya = (v, ms = 0) => pedir(v, ms);
    return [new Plugin({ key: kPag, state: { init: () => DecorationSet.empty, apply: (tr, v) => tr.getMeta(kPag) || (tr.docChanged ? v.map(tr.mapping, tr.doc) : v) }, view: (v) => { pedir(v, 30); return { update: (w, p) => { if (!p.doc.eq(w.state.doc)) pedir(w); }, destroy: () => clearTimeout(reloj) }; }, props: { decorations: (s) => kPag.getState(s) } })];
  }
});

/* ---- Menús que aparecen al escribir: "/", "[[", "@", personajes y escenas ---- */
export const Sugeridor = Extension.create({
  name: 'sugeridor', priority: 1000, addOptions: () => ({ fuentes: [] }),
  addProseMirrorPlugins() {
    const fuentes = this.options.fuentes, ed = this.editor; let caja, act = null, i = 0, cerrado = -1;
    const cerrar = () => { caja?.remove(); caja = null; act = null; };
    const elegir = (k) => { const it = act.items[k], { desde, hasta } = act; cerrar(); it.hacer(ed, { from: desde, to: hasta }); };
    const pintar = () => { [...caja.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); if (k === i) b.scrollIntoView({ block: 'nearest' }); }); };
    const ver = (view) => {
      const s = view.state.selection; if (!s.empty || !view.hasFocus() || !s.$from.parent.isTextblock) return cerrar(); if (s.from === cerrado) return;
      cerrado = -1; const antes = s.$from.parent.textBetween(0, s.$from.parentOffset, '\ufffc', '\ufffc');
      for (const f of fuentes) {
        const m = f.cuando(antes, s, view.state); if (!m) continue; const items = f.items(m.q).slice(0, 40); if (!items.length) continue;
        act = { items, desde: s.from - m.largo, hasta: s.from, suave: f.suave }; i = 0; if (!caja) { caja = document.createElement('div'); caja.className = 'sugerencias'; caja.setAttribute('role', 'listbox'); document.body.append(caja); }
        caja.replaceChildren(...items.map((it, k) => { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option'); b.innerHTML = '<strong></strong><span></span>'; b.firstChild.textContent = it.nombre; b.lastChild.textContent = it.nota || ''; b.onpointerdown = (e) => { e.preventDefault(); elegir(k); }; return b; })); pintar();
        const r = view.coordsAtPos(act.desde); computePosition({ getBoundingClientRect: () => ({ x: r.left, y: r.top, left: r.left, right: r.left, top: r.top, bottom: r.bottom, width: 0, height: r.bottom - r.top }) }, caja, { placement: 'bottom-start', strategy: 'fixed', middleware: [offset(6), flip(), shift({ padding: 8 })] }).then(({ x, y }) => { if (caja) Object.assign(caja.style, { left: x + 'px', top: y + 'px' }); }); return;
      } cerrar();
    };
    return [new Plugin({
      view: () => ({ update: (v, p) => { if (!p.doc.eq(v.state.doc)) ver(v); else if (act && !p.selection.eq(v.state.selection)) cerrar(); }, destroy: cerrar }),
      props: { handleKeyDown(v, e) { if (!act) return false; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (act.suave && i === 0 && e.key === 'ArrowUp') { cerrar(); return false; } i = (i + (e.key === 'ArrowDown' ? 1 : -1) + act.items.length) % act.items.length; pintar(); return true; } if (e.key === 'Tab' || (e.key === 'Enter' && !act.suave)) { elegir(i); return true; } if (e.key === 'Escape') { cerrado = v.state.selection.from; cerrar(); e.stopPropagation(); return true; } return false; }, handleDOMEvents: { blur: () => { setTimeout(cerrar, 150); return false; } } }
    })];
  }
});
