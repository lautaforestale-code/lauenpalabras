/* Web propia: entrada con cuenta y nube en Supabase. Da la misma interfaz que usa nube.js.
   La clave de acá es pública a propósito: lo que protege los textos son las reglas de la base. */
import { createClient } from '@supabase/supabase-js';
const sb = createClient('https://ctsyueqfdyfmcglfakrl.supabase.co', 'sb_publishable_jHCM6gKWJOSIcJ5DVbzngw_XeZ8m5rn', { auth: { storageKey: 'lep-sesion' } });
export const sesion = async () => (await sb.auth.getSession()).data.session?.user || null;
export const entrar = (email, password) => sb.auth.signInWithPassword({ email, password });
export const crearCuenta = (email, password) => sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
export const salirCuenta = () => sb.auth.signOut();
const doc = (r) => ({ id: r.id, exists: true, data: () => ({ e: r.e, ...r.cuerpo }), metadata: { fromCache: false, hasPendingWrites: false } });
export function nube(yo) {
  const col = {
    doc: (id) => ({ async set({ e, ...cuerpo }) { const { data, error } = await sb.rpc('guardar_documento', { p_id: id, p_e: e, p_cuerpo: cuerpo }); if (error) throw { code: 'unavailable', message: error.message }; if (data === false) { mirar(); throw { code: 'viejo' }; } } }),
    onSnapshot(f, mal) {
      let rev = 0, primera = true, yendo = false; const paso = async () => {
        if (yendo || document.hidden && !primera) return; yendo = true;
        try { const filas = []; for (;;) { const { data, error } = await sb.from('documentos').select('id,e,cuerpo,rev').gt('rev', rev).order('rev').limit(200); if (error) throw error; filas.push(...data); if (data.length) rev = data.at(-1).rev; if (data.length < 200) break; }
          if (primera || filas.length) { const l = filas.map(doc), p = primera; primera = false; await f({ docs: l, docChanges: () => (p ? [] : l.map((d) => ({ type: 'modified', doc: d }))), metadata: { fromCache: false } }); } } catch (e) { console.warn('nube', e); if (e?.code === 'PGRST301' || e?.status === 401) mal?.(e); } finally { yendo = false; }
      }; mirar = paso; paso(); setInterval(paso, 20000); addEventListener('focus', paso); addEventListener('online', paso); document.addEventListener('visibilitychange', paso);
    }
  };
  const archivos = { async upload(blob, id) { const ruta = `${yo}/${id}`, { error } = await sb.storage.from('archivos').upload(ruta, blob, { contentType: blob.type }); if (error && !/exists/i.test(error.message)) throw error; return { id: ruta }; } };
  return { col, archivos };
}
let mirar = () => {};
export async function bajarArchivo(a) { const { data } = await sb.storage.from('archivos').download(a.asset); return data; }
