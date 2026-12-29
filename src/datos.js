/* Datos: todo vive en memoria y se escribe al instante en la base del navegador (IndexedDB). */
import Dexie from 'dexie';

/* Cada espacio tiene su propia base en el navegador. La de Lau conserva el nombre de siempre. */
const leerEspacio = () => { try { return JSON.parse(localStorage.getItem('lep-espacio')) || null; } catch { return null; } };
export const espacio = leerEspacio() || { id: 'lau', nombre: 'Lau' }, esLau = espacio.id === 'lau', BASE = esLau ? 'lauenpalabras' : 'lauenpalabras-' + espacio.id;
export const firma = () => ajustes.firma || espacio.nombre;
export const db = new Dexie(BASE);
db.version(1).stores({ piezas: 'id, proyecto, tipo', versiones: 'id, pieza, creada', archivos: 'id', meta: 'k' });

export const TIPOS = ['Poema', 'Relato', 'Libre', 'Guion', 'Canción', 'Idea'];
export const esVerso = (p) => p?.tipo === 'Poema' || p?.tipo === 'Canción';
export const ESTADOS = ['Idea', 'Borrador', 'En revisión', 'Terminado', 'Entregado'];
export const piezas = new Map();
export const ajustes = { luz: false, sonido: false, ambiente: false, proyecto: 'poesia', dicc: [], corrector: true, gramatica: true, autocorregir: true, ltUrl: '', metaDia: 0, dias: {}, zoom: 1, paginas: true, rimas: false, paredViva: true, firma: '', ultimo: null, tironHora: '', letraLectura: 34, bajada: null, tijera: null };
const oyentes = new Set();
export const alCambiar = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
const avisar = (p, que) => oyentes.forEach((f) => f(p, que));
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ahora = () => new Date().toISOString();
export const hoy = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export let falloGuardado = null;
export const alFallar = (f) => { falloGuardado = f; };
const alEsc = new Set(); export const alEscribir = (f) => alEsc.add(f);
/* Archivos que están en la nube pero todavía no en este aparato: se bajan al pedirlos. */
export const remotos = new Map();
const escribir = (tabla, x, mudo) => (mudo || alEsc.forEach((f) => f(tabla, x)), db[tabla].put(x)).catch((e) => { console.error(e); falloGuardado?.(e); });

export async function iniciar() {
  await db.open();
  for (const p of await db.piezas.toArray()) piezas.set(p.id, p);
  for (const m of await db.meta.toArray()) if (m.k in ajustes) ajustes[m.k] = m.v;
  navigator.storage?.persist?.().catch(() => {});
  const limite = Date.now() - 30 * 864e5;
  for (const p of [...piezas.values()]) if (p.borrada && Date.parse(p.borrada) < limite) await destruir(p.id);
}
export function ajustar(k, v, mudo) { ajustes[k] = v; escribir('meta', { k, v }, mudo); }

export const vivas = (f = () => true) => [...piezas.values()].filter((p) => !p.borrada && f(p));
export const orden = (a, b) => (a.orden ?? 0) - (b.orden ?? 0) || a.creada.localeCompare(b.creada);
export const proyectos = () => vivas((p) => p.tipo === 'Proyecto').sort(orden);
export const textosDe = (id) => vivas((p) => p.proyecto === id && TIPOS.includes(p.tipo)).sort(orden);
export const esTexto = (p) => TIPOS.includes(p.tipo);
export const nombreDe = (p) => p.titulo || (p.texto || '').split('\n').find((l) => l.trim() && !/^\s*\[.*\]\s*$/.test(l))?.trim().slice(0, 80) || (p.tipo === 'Idea' ? 'Idea vacía' : 'Sin título');

export function crear(campos) {
  const p = { id: nuevoId(), titulo: '', texto: '', doc: null, tipo: 'Libre', proyecto: 'ideas', estado: campos.tipo === 'Idea' ? 'Idea' : 'Borrador', etiquetas: [], creada: ahora(), editada: ahora(), borrada: null, orden: Date.now(), ...campos };
  piezas.set(p.id, p); escribir('piezas', p); avisar(p, 'crear'); return p;
}
export function guardar(p, campos = {}, callado = false) {
  Object.assign(p, campos, { editada: ahora() }); escribir('piezas', p); if (!callado) avisar(p, 'guardar'); return p;
}
export function borrar(p) { guardar(p, { borrada: ahora() }, true); avisar(p, 'borrar'); }
export function recuperar(p) {
  if (p.proyecto !== 'ideas' && p.tipo !== 'Proyecto' && (!piezas.has(p.proyecto) || piezas.get(p.proyecto).borrada)) { const pr = piezas.get(p.proyecto); if (pr) { guardar(pr, { borrada: null }, true); avisar(pr, 'crear'); } else p.proyecto = proyectos()[0]?.id || 'ideas'; }
  guardar(p, { borrada: null }, true); avisar(p, 'crear');
}
export async function destruir(id) { piezas.delete(id); alEsc.forEach((f) => f('piezas', { id })); await db.piezas.delete(id); await db.versiones.where('pieza').equals(id).delete(); }

/* Versiones */
export function versionar(p, motivo = 'manual', de = p) { const v = { id: nuevoId(), pieza: p.id, titulo: de.titulo, texto: de.texto, doc: structuredClone(de.doc), motivo, creada: ahora() }; escribir('versiones', v); return v; }
export const versionesDe = (id) => db.versiones.where('pieza').equals(id).reverse().sortBy('creada');

/* Archivos: imágenes, PDF, audios. Se guardan enteros en la base; las piezas llevan solo el id. */
const urls = new Map();
export async function guardarArchivo(blob, nombre, extra = {}) {
  const a = { id: nuevoId(), nombre, tipo: blob.type || 'application/octet-stream', tam: blob.size, blob, creada: ahora(), proyecto: null, ...extra };
  await db.archivos.put(a); alEsc.forEach((f) => f('archivos', a)); return a;
}
export async function urlDe(id) { if (urls.has(id)) return urls.get(id); const a = await db.archivos.get(id); if (!a) return remotos.has(id) && !bajador.f ? '/_blob/' + remotos.get(id).asset : null; const u = URL.createObjectURL(a.blob); urls.set(id, u); return u; }
export async function achicar(blob, max = 2000) {
  if (!/^image\/(jpeg|png|webp|bmp)/.test(blob.type)) return blob;
  try {
    const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(b.width, b.height));
    if (k === 1 && blob.size < 7e5) return blob;
    const c = document.createElement('canvas'); c.width = b.width * k; c.height = b.height * k; c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
    const r = await new Promise((f) => c.toBlob(f, 'image/webp', .86)); return r && r.size < blob.size ? r : blob;
  } catch { return blob; }
}

/* El cajón de recortes: lo que sale de un texto y vale la pena no perder. */
export function recortar(t, p) { t = t.trim(); if (palabras(t) < 3) return null; const k = plano(t); if (vivas((x) => x.tipo === 'Recorte').some((x) => plano(x.texto) === k)) return null; return crear({ tipo: 'Recorte', proyecto: p?.proyecto || 'ideas', de: p?.id || null, texto: t.slice(0, 4000) }); }

/* Diario: palabras escritas por día */
export function contarDia(delta) { if (delta <= 0) return; const d = ajustes.dias, h = hoy(); d[h] = (d[h] || 0) + delta; ajustar('dias', d); }
export const palabras = (t) => (t.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) || []).length;
export const plano = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC');
const FIJAS = { titulo: 3, etiquetas: 2 };
export function buscar(q, f = () => true) {
  const t = plano(q).split(/\s+/).filter(Boolean); if (!t.length) return [];
  const r = [];
  for (const p of vivas(f)) {
    const ti = plano(nombreDe(p)), tx = plano(p.texto || ''), et = plano((p.etiquetas || []).join(' ')); let s = 0;
    for (const w of t) { const k = (ti.includes(w) ? FIJAS.titulo + (ti.startsWith(w) ? 2 : 0) : 0) + (et.includes(w) ? FIJAS.etiquetas : 0) + (tx.includes(w) ? 1 : 0); if (!k) { s = 0; break; } s += k; }
    if (!s) continue; const i = tx.indexOf(t[0]); r.push({ p, s, trozo: i >= 0 ? (i > 30 ? '…' : '') + (p.texto || '').slice(Math.max(0, i - 30), i + 90).replace(/\n+/g, ' / ') : '' });
  }
  return r.sort((a, b) => b.s - a.s);
}
/* Enlaces: referencias internas guardadas en el documento + @menciones y nombres de fichas en el texto. */
export function enlacesDe(p) {
  const ids = new Set(); const ver = (n) => { if (!n) return; if (n.type === 'ref' && n.attrs?.id) ids.add(n.attrs.id); n.content?.forEach(ver); }; ver(p.doc);
  if (p.tipo === 'Tablero') p.lienzo?.nodes.forEach((n) => n.pieza && ids.add(n.pieza));
  if (esTexto(p)) { const tx = plano(p.texto || ''); for (const f of vivas((x) => x.tipo === 'Ficha' && x.titulo.length > 2)) if (new RegExp(`(^|[^\\p{L}])${plano(f.titulo).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'u').test(tx)) ids.add(f.id); }
  ids.delete(p.id); return [...ids].filter((i) => piezas.get(i) && !piezas.get(i).borrada);
}
export const quienEnlaza = (id) => vivas((p) => p.id !== id && enlacesDe(p).includes(id));

/* Textos agrupados: primero los sueltos, después cada carpeta. */
export function enCarpetas(ts) { const g = new Map([['', []]]); for (const p of ts) { const n = p.carpeta || ''; if (!g.has(n)) g.set(n, []); g.get(n).push(p); } return [...g].filter(([n, l]) => n || l.length); }

/* Entra una pieza o un archivo que viene de un respaldo. */
export const meter = (x) => { piezas.set(x.id, x); return escribir('piezas', x); };
export const meterArchivo = (a) => escribir('archivos', a);
/* Baja de la nube un archivo que este aparato todavía no tiene. */
export const bajador = { f: null };
export async function traerRemotos() { for (const [id, a] of remotos) try { let b = null; if (bajador.f) b = await bajador.f(a); else { const r = await fetch('/_blob/' + a.asset); if (r.ok) b = await r.arrayBuffer(); } if (!b) continue; const { asset, ...d } = a; await db.archivos.put({ ...d, blob: new Blob([b], { type: a.tipo }) }); remotos.delete(id); } catch (e) { console.warn('archivo', e); } }
