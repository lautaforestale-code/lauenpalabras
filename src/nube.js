/* Versión web (privada, dentro de Claude): sincroniza los textos entre aparatos, baja archivos y presta a Claude y al buscador de fotos.
   En el archivo local nada de esto existe y la página funciona igual. */
import { gzipSync, gunzipSync, strToU8, strFromU8 } from 'fflate';
import * as D from './datos.js';
import * as R from './respaldo.js';

export const enWeb = !!globalThis.claude?.use;
const usar = async (n) => { if (!enWeb) return null; try { return await claude.use(n); } catch { return null; } };
export const pedirClaude = () => usar('sample');
export const CONECTOR = 'Fotos LauEnPalabras';
async function conector(herramienta, datos) {
  const m = await usar('mcp'); if (!m) throw { code: 'sin conector' }; const r = await m.callTool(CONECTOR, herramienta, datos); if (r?.result?.isError) throw { code: 'unavailable' }; let x = r?.payload;
  if (!x || typeof x !== 'object' || Array.isArray(x)) { const t = r?.result?.content?.find((c) => c.type === 'text')?.text ?? (typeof x === 'string' ? x : null); if (t) x = JSON.parse(t); } return x;
}
export const fotosConector = async (consulta, tipo, cantidad = 1) => ((await conector('buscar_fotos', { consulta, tipo, cantidad }))?.fotos || []).filter((f) => /^data:image\/(jpeg|png|webp|gif);base64,/.test(f.img || ''));
export async function guardarEnAparato(blob, nombre) { const d = await usar('downloads'); if (!d) throw new Error('sin descargas'); await d.save({ filename: nombre, data: blob }); }
/* Abre una dirección afuera. Un enlace de verdad funciona donde window.open está bloqueado. */
export function salir(url) { if (!/^https?:/.test(url)) return; const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; document.body.append(a); a.click(); a.remove(); }

/* ---------- Sincronizar ---------- */
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const empacar = (x) => { const t = JSON.stringify(x); return t.length < 40000 ? { j: t } : { z: b64(gzipSync(strToU8(t))) }; };
const abrirDoc = (d) => { try { return JSON.parse(d.j ?? strFromU8(gunzipSync(Uint8Array.from(atob(d.z), (c) => c.charCodeAt(0))))); } catch { return null; } };
let historia = null, comun = false; export const nubeComun = () => comun;
/* Copias que guardó la nube, como mucho una por hora, con el mismo formato que las versiones de acá. */
export async function copiasDe(id) { if (!historia) return []; try { return (await historia(id)).map((c) => { const p = abrirDoc(c.cuerpo); return p && { id: 'nube-' + c.e, pieza: id, titulo: p.titulo, texto: p.texto || '', doc: p.doc, motivo: 'nube', creada: c.e }; }).filter(Boolean); } catch { return []; } }
let col = null, assets = null, estado = 'local', oyente = () => {}, abierta = () => null, refrescar = () => {}, espera = new Map(), subiendo = new Map(), vistas = new Map(), pendientes = new Map();
export const estadoNube = () => estado; const poner = (e) => { estado = e; oyente(e); };
const AJ = ['dicc', 'dias', 'playlist', 'metaDia'];

async function subir(id) {
  if (!col) return; if (subiendo.has(id)) { subiendo.set(id, true); return; } subiendo.set(id, false);
  try {
    const p = D.piezas.get(id); let doc;
    if (id === '~ajustes') doc = { e: new Date().toISOString(), ...empacar(Object.fromEntries(AJ.map((k) => [k, D.ajustes[k]]))) };
    else if (!p) doc = { e: new Date().toISOString(), fin: true }; else doc = { e: p.editada, ...empacar(p) };
    if ((doc.z || doc.j || '').length > (comun ? 3500000 : 250000)) { poner('grande'); return; }
    vistas.set(id, doc.e); await col.doc(id).set(doc); if (![...subiendo.values()].some(Boolean) && !espera.size) poner('al día');
  } catch (e) { vistas.delete(id); if (e?.code === 'viejo') return; console.warn('nube', e); poner(e?.code === 'quota_exceeded' ? 'llena' : 'sin conexión'); if (e?.code !== 'quota_exceeded') setTimeout(() => programar(id), 8000 + Math.random() * 8000); }
  finally { const otra = subiendo.get(id); subiendo.delete(id); if (otra) programar(id); }
}
function programar(id, t = 1200) { if (!col) return; clearTimeout(espera.get(id)); poner('subiendo'); espera.set(id, setTimeout(() => { espera.delete(id); subir(id); }, t)); }
function apurar() { for (const [id, t] of espera) { clearTimeout(t); espera.delete(id); subir(id); } }

/* Sube ya lo que falta y espera hasta ocho segundos. */
export async function apurarNube() { apurar(); for (let i = 0; i < 40 && (espera.size || subiendo.size); i++) await new Promise((r) => setTimeout(r, 200)); }

async function recibirDoc(id, d) {
  if (id === '~ajustes') { const a = abrirDoc(d); if (!a) return; const dias = { ...D.ajustes.dias }; for (const [k, v] of Object.entries(a.dias || {})) dias[k] = Math.max(dias[k] || 0, v); D.ajustar('dias', dias, true); D.ajustar('dicc', [...new Set([...D.ajustes.dicc, ...(a.dicc || [])])], true); if (a.playlist) D.ajustar('playlist', a.playlist, true); if (a.metaDia) D.ajustar('metaDia', a.metaDia, true); return; }
  if (id.startsWith('~a-')) { const a = abrirDoc(d); if (a && !(await D.db.archivos.get(a.id))) D.remotos.set(a.id, a); return; }
  const mia = D.piezas.get(id); if (vistas.get(id) === d.e) return;
  if (d.fin) { if (mia && mia.editada <= d.e) { D.piezas.delete(id); D.db.piezas.delete(id); } return true; }
  if (mia && mia.editada >= d.e) return; const p = abrirDoc(d); if (!p || p.id !== id) return;
  if (abierta() === id) { pendientes.set(id, d); return; }
  if (mia && mia.texto !== p.texto && (vistas.get(id) || '') < mia.editada && mia.texto.trim()) D.versionar(mia, 'conflicto');
  vistas.set(id, d.e); D.piezas.set(id, p); D.db.piezas.put(p); return true;
}
/* Al cerrar una hoja: si mientras tanto llegó algo más nuevo de otro aparato, entra ahora; lo de acá queda como versión. */
export async function alCerrarPieza(id) { const d = pendientes.get(id); if (!d) return; pendientes.delete(id); const mia = D.piezas.get(id); if (mia && mia.editada > d.e) { const p = abrirDoc(d); if (p && p.texto !== mia.texto) D.versionar(mia, 'conflicto', p); return; } if (await recibirDoc(id, d)) refrescar(); }

async function subirArchivo(a) {
  if (!assets || !col || !comun && !/^(image|video)\/|pdf$/.test(a.tipo) || a.blob.size > (comun ? 15e6 : 30e6)) return;
  try { const r = await assets.upload(a.blob, a.id), { blob, textoPdf, mini, ...datos } = a; await col.doc('~a-' + a.id).set({ e: a.creada, ...empacar({ ...datos, asset: r.id, mini: mini && mini.length < 60000 ? mini : null }) }); } catch (e) { console.warn('archivo', e); }
}
/* Devuelve true si la nube ya tenía textos. Espera como mucho 12 segundos. */
export async function conectar(o) {
  oyente = o.alEstado; abierta = o.abierta; refrescar = o.refrescar; let c = null, primera = true; const usarComun = (n) => { c = n.col; assets = n.archivos; D.bajador.f = n.bajar; historia = n.historia; comun = true; };
  if (enWeb) {
    poner('conectando'); const puente = (d) => conector('sincronizar', d); let anda = false; try { anda = !!(await Promise.race([puente({ accion: 'leer', desde: 9e15 }), new Promise((_, x) => setTimeout(x, 20000))]))?.filas; } catch (e) { console.warn('nube común', e?.code || e); }
    if (anda) usarComun(R.nube(puente, { cada: 60000, tope: 2.5e6 }));
    else { const [db, user] = await Promise.all([usar('db'), usar('user')]), yo = await user?.id?.().catch(() => null); if (!db || !yo) { poner('solo acá'); return false; } assets = await usar('assets'); c = db.collection('data/users/' + yo); }
  } else { if (!R.llave()) { poner('sin llave'); return false; } poner('conectando'); usarComun(R.nube(R.porInternet())); }
  return new Promise((fin) => {
    const reloj = setTimeout(() => { poner('sin conexión'); fin(false); }, 12000);
    const llega = async (s) => {
      if (s.metadata.fromCache) return; let cambio = false; const docs = primera ? s.docs : s.docChanges().filter((x) => x.type !== 'removed' && !x.doc.metadata.hasPendingWrites).map((x) => x.doc);
      for (const x of docs) if (await recibirDoc(x.id, x.data())) cambio = true;
      if (primera) {
        primera = false; clearTimeout(reloj); col = c; const hay = new Map(s.docs.map((x) => [x.id, x.data().e]));
        for (const p of D.piezas.values()) if (!hay.has(p.id) || hay.get(p.id) < p.editada) programar(p.id, 50 + Math.random() * 1500);
        for (const a of await D.db.archivos.toArray()) if (!hay.has('~a-' + a.id)) subirArchivo(a);
        D.alEscribir((t, x) => { if (t === 'piezas') programar(x.id); else if (t === 'archivos') subirArchivo(x); else if (t === 'meta' && AJ.includes(x.k)) programar('~ajustes', 5000); });
        if (!espera.size) poner('al día'); fin([...hay.keys()].some((k) => !k.startsWith('~'))); if (cambio) refrescar();
      } else { if (estado === 'sin conexión') { poner(espera.size ? 'subiendo' : 'al día'); } if (cambio) refrescar(); }
    }; llega.vivo = () => { if (estado === 'sin conexión' && !espera.size && !subiendo.size) poner('al día'); };
    c.onSnapshot(llega, (e) => { clearTimeout(reloj); if (e?.code === 'llave') poner('mala llave'); else poner('sin conexión'); if (!comun) col = null; fin(false); });
    addEventListener('visibilitychange', () => document.hidden && apurar()); addEventListener('pagehide', apurar);
  });
}
