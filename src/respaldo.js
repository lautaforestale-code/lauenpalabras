/* La nube privada de Lau, la misma para la web, el archivo de la compu y la versión dentro de Claude.
   Cada aparato guarda una llave larga que el servidor le da cuando se entra con el código del espacio (ver espacio.js). Acá no va escrita nunca. */
const URL_NUBE = 'https://ctsyueqfdyfmcglfakrl.supabase.co/functions/v1/fotos', K = 'lep-llave';
const guardada = () => { try { return localStorage.getItem(K); } catch { return null; } };
const FUERA = 'lep-fuera', poner = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }, leer = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
/* El link viejo con #llave=... sigue andando y es siempre el espacio de Lau. Devuelve 'recargar' si este aparato estaba en otro espacio. */
export function llave() {
  const m = location.hash.match(/llave=([\w-]{10,})/); if (m) { const otro = !!leer('lep-espacio'); quedar(m[1], null); history.replaceState(null, '', location.pathname + location.search); return otro ? 'recargar' : m[1]; }
  if (globalThis.__llave && !guardada() && !leer(FUERA)) poner(K, globalThis.__llave); return guardada();
}
/* Este aparato queda adentro de un espacio. */
export function quedar(k, e) { poner(K, k); poner('lep-espacio', e && e.id !== 'lau' ? JSON.stringify({ id: e.id, nombre: e.nombre }) : null); poner(FUERA, null); try { caches.open('lep').then((c) => c.put('espacio', new Response(e?.id && e.id !== 'lau' ? 'lauenpalabras-' + e.id : 'lauenpalabras'))).catch(() => {}); } catch {} }
export function salir() { poner(K, null); poner('lep-espacio', null); poner(FUERA, '1'); }
export function porInternet() {
  return async (datos) => { const c = JSON.stringify(datos), r = await fetch(URL_NUBE, { method: 'POST', headers: { 'content-type': 'application/json', 'x-llave': guardada() || '' }, body: c, keepalive: c.length < 50000 }).catch(() => { throw { code: 'unavailable' }; }); if (r.status === 401) throw { code: 'llave' }; if (!r.ok) throw { code: 'unavailable', message: await r.text() }; return r.json(); };
}
const deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/* Misma interfaz que la base de Claude: una colección de documentos y un lugar para archivos. */
export function nube(llamar, { cada = 20000, tope = 15e6 } = {}) {
  let cola = [], reloj = null, mirar = () => {};
  const vaciar = async () => { reloj = null; const l = cola; cola = []; for (let i = 0; i < l.length;) { const g = []; let n = 0; while (i < l.length && g.length < 40 && (!g.length || n + l[i].t < 400000)) { n += l[i].t; g.push(l[i++]); } try { const { rechazadas = [] } = await llamar({ accion: 'guardar', docs: JSON.stringify(g.map((x) => x.d)) }); if (rechazadas.length) mirar(); g.forEach((x) => (rechazadas.includes(x.d.id) ? x.mal({ code: 'viejo' }) : x.bien())); } catch (e) { g.forEach((x) => x.mal(e)); } } };
  const col = {
    doc: (id) => ({ set: ({ e, ...cuerpo }) => new Promise((bien, mal) => { cola.push({ d: { id, e, cuerpo }, t: (cuerpo.j || cuerpo.z || '').length, bien, mal }); if (document.hidden) { clearTimeout(reloj); vaciar(); } else reloj ??= setTimeout(vaciar, 150); }) }),
    onSnapshot(f, mal) {
      let rev = 0, primera = true, yendo = false; const paso = async () => {
        if (yendo || document.hidden && !primera) return; yendo = true;
        try { const filas = []; for (;;) { const r = await llamar({ accion: 'leer', desde: rev }); filas.push(...r.filas); if (r.filas.length) rev = r.filas.at(-1).rev; if (!r.mas) break; }
          const l = filas.map((r) => ({ id: r.id, data: () => ({ e: r.e, ...r.cuerpo }), metadata: {} })), p = primera; primera = false; if (p || l.length) await f({ docs: l, docChanges: () => (p ? [] : l.map((d) => ({ type: 'modified', doc: d }))), metadata: { fromCache: false } }); else f.vivo?.();
        } catch (e) { console.warn('nube', e); mal?.(e, primera); } finally { yendo = false; }
      }; mirar = paso; paso(); setInterval(paso, cada); addEventListener('focus', paso); addEventListener('online', paso); document.addEventListener('visibilitychange', paso);
    }
  };
  const archivos = { async upload(blob, id) { if (blob.size > tope) throw new Error('archivo muy grande'); const base64 = await new Promise((r, x) => { const l = new FileReader(); l.onload = () => r(l.result.split(',')[1]); l.onerror = x; l.readAsDataURL(blob); }); await llamar({ accion: 'subir_archivo', id, tipo: blob.type, base64 }); return { id }; } };
  return { col, archivos, bajar: async (a) => deB64((await llamar({ accion: 'bajar_archivo', id: a.asset })).base64), historia: async (id) => (await llamar({ accion: 'historia', id })).copias };
}
/* La IA y los buscadores, por el mismo servidor y con la misma llave. */
export const hayLlave = () => !!guardada();
export const llamarAvisos = (accion, datos) => llamarMusa(accion, datos, undefined, 'avisos');
export async function llamarMusa(accion, datos = {}, signal, donde = 'musa') {
  let r; try { r = await fetch(URL_NUBE.replace(/fotos$/, donde), { method: 'POST', headers: { 'content-type': 'application/json', 'x-llave': guardada() || '' }, body: JSON.stringify({ accion, ...datos }), signal }); } catch (e) { if (signal?.aborted) throw e; throw { code: 'unavailable' }; }
  const d = await r.json().catch(() => ({})); if (!r.ok) throw { ...d, code: d.code || 'unavailable' }; return d;
}
export const llamarEspacios = (accion, datos) => llamarMusa(accion, datos, undefined, 'espacios');
