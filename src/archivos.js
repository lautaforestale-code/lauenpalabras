/* Archivos: PDF con visor, notas de voz, adjuntos. */
import * as pdfjs from 'pdfjs-dist';
import PdfObrero from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&inline';
import * as D from './datos.js';
import { el, boton, dialogo, aviso, bajar } from './ui.js';
let puerto; const abrirPdf = async (blob) => { puerto ||= new pdfjs.PDFWorker({ port: new PdfObrero() }); return pdfjs.getDocument({ data: await blob.arrayBuffer(), worker: puerto, isEvalSupported: false }).promise; };

/* Vista previa: dibuja las primeras páginas de un PDF. */
export async function verPaginas(bytes, caja, max, sigue) { const d = await abrirPdf(new Blob([bytes])), l = []; try { for (let i = 1; i <= Math.min(d.numPages, max); i++) { const g = await d.getPage(i), v0 = g.getViewport({ scale: 1 }), v = g.getViewport({ scale: 560 / v0.width }), c = el('canvas', { width: v.width, height: v.height, role: 'img', 'aria-label': 'Página ' + i }); await g.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; if (!sigue()) return; l.push(c); if (i === 1) caja.replaceChildren(c); else caja.append(c); } } finally { d.loadingTask.destroy(); } }

export async function recibirArchivo(f, proyecto = null) {
  if (f.type.startsWith('image/')) return D.guardarArchivo(await D.achicar(f), f.name || 'Imagen', { proyecto });
  const extra = { proyecto };
  if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) try {
    const d = await abrirPdf(f), pg = await d.getPage(1), v0 = pg.getViewport({ scale: 1 }), v = pg.getViewport({ scale: 260 / v0.width }), c = el('canvas', { width: v.width, height: v.height }); await pg.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise; extra.mini = c.toDataURL('image/jpeg', .7); extra.paginas = d.numPages;
    const t = []; for (let i = 1; i <= Math.min(d.numPages, 400); i++) t.push((await (await d.getPage(i)).getTextContent()).items.map((x) => x.str + (x.hasEOL ? '\n' : '')).join('')); extra.textoPdf = t; extra.tipo = 'application/pdf'; d.loadingTask.destroy();
  } catch (e) { console.warn(e); aviso('Guardé el PDF, pero no pude leer su contenido.'); }
  return D.guardarArchivo(f, f.name || 'Archivo', extra);
}
export async function grabar(proyecto, nombre = 'Nota de voz') {
  if (!navigator.mediaDevices?.getUserMedia) { aviso('Este navegador no deja grabar desde acá.'); return null; }
  let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { aviso('Falta el permiso del micrófono.'); return null; }
  const r = new MediaRecorder(s), t = [], ini = Date.now(), reloj = el('p', { class: 'reloj' }, '0:00'); r.ondataavailable = (e) => t.push(e.data); r.start(500); const i = setInterval(() => { const n = Math.floor((Date.now() - ini) / 1000); reloj.textContent = Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); }, 300);
  const ok = await dialogo({ titulo: 'Grabando', cuerpo: reloj, ok: 'Terminar y guardar', cancelar: 'Descartar' }); clearInterval(i); await new Promise((f) => { r.onstop = f; r.stop(); }); s.getTracks().forEach((x) => x.stop());
  return ok ? D.guardarArchivo(new Blob(t, { type: r.mimeType.split(';')[0] || 'audio/webm' }), nombre + ' ' + D.hoy(), { proyecto }) : null;
}
/* Visor: devuelve el nodo; citar(texto, página) se llama al copiar una cita. */
export async function verPdf(id, citar) {
  const a = await D.db.archivos.get(id); if (!a) return null; const d = await abrirPdf(a.blob); let n = 1, z = 1, vuelta = 0, hallados = [], k = -1;
  const hoja = el('div', { class: 'pdf-hoja' }), c = el('canvas'), capa = el('div', { class: 'textLayer' }), num = el('input', { type: 'number', min: 1, max: d.numPages, 'aria-label': 'Página' }), q = el('input', { type: 'search', placeholder: 'Buscar en el PDF', 'aria-label': 'Buscar en el PDF' }), r = el('span', { role: 'status' }); hoja.append(c, capa);
  const caja = el('div', { class: 'pdf' }), rollo = el('div', { class: 'pdf-rollo' }, hoja);
  const ver = async () => { const v = ++vuelta, pg = await d.getPage(n); if (v !== vuelta) return; const b = pg.getViewport({ scale: 1 }), e = (rollo.clientWidth - 16) / b.width * z, vp = pg.getViewport({ scale: e }), dp = Math.min(2, devicePixelRatio); const l = el('canvas', { width: vp.width * dp, height: vp.height * dp }); await pg.render({ canvas: l, canvasContext: l.getContext('2d'), viewport: vp, transform: [dp, 0, 0, dp, 0, 0] }).promise; if (v !== vuelta) return; c.width = l.width; c.height = l.height; c.style.cssText = `width:${vp.width}px;height:${vp.height}px`; c.getContext('2d').drawImage(l, 0, 0); hoja.style.cssText = `width:${vp.width}px;height:${vp.height}px;--scale-factor:${e};--total-scale-factor:${e}`; capa.replaceChildren(); await new pdfjs.TextLayer({ textContentSource: pg.streamTextContent(), container: capa, viewport: vp }).render(); if (q.value) for (const s of capa.querySelectorAll('span')) if (D.plano(s.textContent).includes(D.plano(q.value))) s.classList.add('hallado'); num.value = n; };
  const ir = (x) => { n = Math.max(1, Math.min(d.numPages, x)); ver(); }; num.onchange = () => ir(+num.value); q.oninput = () => { const t = D.plano(q.value); hallados = t ? (a.textoPdf || []).flatMap((x, i) => (D.plano(x).includes(t) ? [i + 1] : [])) : []; k = -1; r.textContent = t ? (hallados.length ? `En ${hallados.length} ${hallados.length === 1 ? 'página' : 'páginas'}` : 'Nada') : ''; if (hallados.length) { k = 0; ir(hallados[0]); } }; q.onkeydown = (e) => { if (e.key === 'Enter' && hallados.length) { e.preventDefault(); k = (k + 1) % hallados.length; ir(hallados[k]); } };
  caja.append(el('div', { class: 'pdf-barra' }, boton('Anterior', () => ir(n - 1)), num, el('span', {}, 'de ' + d.numPages), boton('Siguiente', () => ir(n + 1)), boton('−', () => { z = Math.max(.5, z - .25); ver(); }, { 'aria-label': 'Alejar' }), boton('+', () => { z = Math.min(4, z + .25); ver(); }, { 'aria-label': 'Acercar' }), q, r, citar && boton('Citar lo seleccionado', () => { const s = getSelection().toString().trim(); s ? citar(s.replace(/\s+/g, ' '), n, a.nombre) : aviso('Seleccioná un fragmento del PDF.'); })), rollo); setTimeout(ver, 30); caja.cerrar = () => d.loadingTask.destroy(); return caja;
}
export async function descargarArchivo(id) { const a = await D.db.archivos.get(id); if (a) bajar(a.blob, a.nombre); }
