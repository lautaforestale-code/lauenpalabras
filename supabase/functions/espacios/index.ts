/* Entrar, crear y cuidar los espacios. El codigo corto solo sirve para pedir una llave larga; con esa llave trabaja cada aparato.
   Ocho intentos cada quince minutos por conexion, y un tope general, para que nadie pueda adivinar codigos. */
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-llave', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
/* De quien es la llave: la de Lau se compara por su huella; las demas se buscan en la base. */
const LAU = '51e3d14bf33fc59a6041a692f4cc3f11e9021aee2d419ecc699adb2300f830d2';
const huella = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function quien(llave: string | null): Promise<string | null> { if (!llave || llave.length > 200) return null; const h = await huella(llave); if (h === LAU) return 'lau'; const { data, error } = await sb.rpc('espacio_de', { p_huella: h }); if (error) throw error; return data || null; }
const ESTADO: Record<string, number> = { espera: 429, codigo: 403, usado: 409, lleno: 409, puerta: 403, formato: 400, pedido: 400, llave: 401, solo_lau: 403 };
const mal = (code: string) => json({ code }, ESTADO[code] || 400);
const nueva = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
/* Entre 4 y 20 letras o numeros. Los que prueba todo el mundo no se aceptan. */
const OBVIOS = /^(\d)\1+$|^(0?1234(5(6(7(8(9(0)?)?)?)?)?)?|4321|9876|abcd|qwerty|codigo|clave|hola)$/;
const codigo = (v: unknown, estricto = true) => { const c = String(v ?? '').normalize('NFC').trim().toLowerCase(); return /^[\p{L}\d]{4,20}$/u.test(c) && !(estricto && OBVIOS.test(c)) ? c : null; };
const nombre = (v: unknown) => { const n = String(v ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(); return /^[\p{L}\d][\p{L}\d .'-]{0,23}$/u.test(n) ? n : null; };
const rpc = async (f: string, d: unknown) => { const { data, error } = await sb.rpc(f, d as any); if (error) throw error; return data as any; };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS }); if (req.method !== 'POST') return json({ code: 'pedido' }, 405);
  try {
    const a = await req.json(), de = (await huella((req.headers.get('x-forwarded-for') || 'sin').split(',')[0].trim())).slice(0, 24);
    if (a.accion === 'entrar') { const c = codigo(a.codigo, false); if (!c) return mal('codigo'); const k = nueva(), r = await rpc('entrar_espacio', { p_codigo: c, p_huella: await huella(k), p_de: de }); return r.code ? mal(r.code) : json({ llave: k, espacio: r }); }
    if (a.accion === 'crear') { const c = codigo(a.codigo), n = nombre(a.nombre); if (!c || !n) return json({ code: 'formato', cual: n ? 'codigo' : 'nombre' }, 400); const k = nueva(), r = await rpc('crear_espacio', { p_nombre: n, p_codigo: c, p_huella: await huella(k), p_de: de }); return r.code ? mal(r.code) : json({ llave: k, espacio: r }); }
    const llave = req.headers.get('x-llave'), yo = await quien(llave); if (!yo) return mal('llave');
    if (a.accion === 'mio') { const { data, error } = await sb.from('espacios').select('id,nombre,codigo').eq('id', yo).maybeSingle(); if (error) throw error; return json({ id: yo, nombre: data?.nombre, codigo: !!data?.codigo }); }
    if (a.accion === 'cambiar') { if (yo === 'modelo') return mal('pedido'); const c = a.codigo ? codigo(a.codigo) : null, n = a.nombre ? nombre(a.nombre) : null; if (a.codigo && !c || a.nombre && !n || !c && !n) return json({ code: 'formato', cual: a.codigo && !c ? 'codigo' : 'nombre' }, 400); const r = await rpc('poner_codigo', { p_espacio: yo, p_nombre: n, p_codigo: c, p_de: de }); return r.code ? mal(r.code) : json(r); }
    /* Los demas aparatos de este espacio tienen que volver a poner el codigo. */
    if (a.accion === 'sacar_otros') { const { error } = await sb.from('llaves_espacio').delete().eq('espacio', yo).neq('huella', await huella(llave!)); if (error) throw error; return json({}); }
    if (a.accion === 'salir') { const { error } = await sb.from('llaves_espacio').delete().eq('huella', await huella(llave!)); if (error) throw error; return json({}); }
    if (yo !== 'lau') return mal('solo_lau');
    const puerta = async () => { const { data, error } = await sb.from('ajustes_servidor').select('v').eq('k', 'puerta').maybeSingle(); if (error) throw error; return data?.v !== 'cerrada'; };
    if (a.accion === 'lista') { const { data, error } = await sb.from('espacios').select('id,nombre,creado').is('cerrado', null).order('creado'); if (error) throw error; return json({ espacios: data, abierta: await puerta() }); }
    if (a.accion === 'puerta') { const { error } = await sb.from('ajustes_servidor').upsert({ k: 'puerta', v: a.abierta ? 'abierta' : 'cerrada', cambiada: new Date().toISOString() }); if (error) throw error; return json({ abierta: !!a.abierta }); }
    /* Cerrar libera el lugar y el codigo. Los textos quedan guardados en el servidor: no se borra nada. */
    if (a.accion === 'cerrar') { const id = String(a.id || ''); if (['lau', 'modelo', ''].includes(id)) return mal('pedido'); const { error } = await sb.from('espacios').update({ cerrado: new Date().toISOString(), codigo: null }).eq('id', id); if (error) throw error; return json({}); }
    return mal('pedido');
  } catch (e) { console.error(String((e as any)?.message || e).slice(0, 300)); return json({ code: 'unavailable' }, 502); }
});
