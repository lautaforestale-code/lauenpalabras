/* Servidor de LauEnPalabras: busca fotos libres y guarda los textos.
   Habla MCP (conector de Claude) y tambien JSON simple con la cabecera x-llave. Sin llave no responde nada. */
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
/* La direccion del conector de Claude lleva una clave propia, que se compara por su huella para no escribirla aca. */
const CONECTOR = '8cb9a3ac85fd760a4bc6ea2fc908b62dddb8ebc0cc9d80fd7f589c4c1a559784';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
/* De quien es la llave: la de Lau se compara por su huella; las demas se buscan en la base. */
const LAU = '51e3d14bf33fc59a6041a692f4cc3f11e9021aee2d419ecc699adb2300f830d2';
const huella = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function quien(llave: string | null): Promise<string | null> { if (!llave || llave.length > 200) return null; const h = await huella(llave); if (h === LAU) return 'lau'; const { data, error } = await sb.rpc('espacio_de', { p_huella: h }); if (error) throw error; return data || null; }
const UA = { 'User-Agent': 'LauEnPalabras/1.0 (pagina personal de escritura)' };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-llave, mcp-protocol-version', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ---------- Nube ---------- */
const ID = /^[\w~.-]{1,80}$/;
async function nube(a: any, yo: string, chico = false) {
  /* Lau usa las tablas de siempre. Los demas espacios, las suyas, siempre filtradas por espacio. */
  const mio = yo === 'lau', carpeta = mio ? 'mio/' : `e/${yo}/`;
  if (a.accion === 'leer') { const n = chico ? 25 : 100, { data, error } = await (mio ? sb.from('notas').select('id,e,cuerpo,rev') : sb.from('notas_de').select('id,e,cuerpo,rev').eq('espacio', yo)).gt('rev', Number(a.desde) || 0).order('rev').limit(n); if (error) throw error; return { filas: data, mas: data.length === n }; }
  if (a.accion === 'guardar') { const docs = typeof a.docs === 'string' ? JSON.parse(a.docs) : a.docs; if (!Array.isArray(docs) || !docs.length || docs.length > 60 || docs.some((d: any) => !ID.test(d?.id || '') || typeof d.e !== 'string' || typeof d.cuerpo !== 'object')) throw new Error('docs mal formados'); const p = docs.map((d: any) => ({ id: d.id, e: d.e, cuerpo: d.cuerpo })), { data, error } = await (mio ? sb.rpc('guardar_notas', { p }) : sb.rpc('guardar_notas_de', { p_espacio: yo, p })); if (error) throw error; return { rechazadas: data }; }
  if (a.accion === 'historia') { const { data, error } = await (mio ? sb.from('copias').select('e,cuerpo,guardada') : sb.from('copias_de').select('e,cuerpo,guardada').eq('espacio', yo)).eq('id', String(a.id)).order('guardada', { ascending: false }).limit(40); if (error) throw error; return { copias: data }; }
  if (!ID.test(a.id || '')) throw new Error('falta id');
  if (a.accion === 'subir_archivo') { const b = Uint8Array.from(atob(a.base64), (c) => c.charCodeAt(0)), { error } = await sb.storage.from('archivos').upload(carpeta + a.id, b, { contentType: String(a.tipo || 'application/octet-stream'), upsert: false }); if (error && !/exists|duplicate/i.test(error.message)) throw error; return { ok: true }; }
  if (a.accion === 'bajar_archivo') { const { data, error } = await sb.storage.from('archivos').download(carpeta + a.id); if (error) throw error; return { base64: b64(new Uint8Array(await data.arrayBuffer())) }; }
  throw new Error('accion desconocida');
}
function b64(b: Uint8Array) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }

/* ---------- Fotos ---------- */
type Foto = { titulo: string; autor: string; licencia: string; pagina: string; mini: string; fuente: string };
const traer = async (u: string) => { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error(`${new URL(u).hostname} ${r.status}`); return r.json(); };
const limpio = (t: unknown) => String(t ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, 140);
async function openverse(q: string): Promise<Foto[]> {
  const d = await traer(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=16&mature=false`);
  return (d.results || []).map((x: any) => ({ titulo: limpio(x.title), autor: limpio(x.creator), licencia: `${x.license === 'cc0' || x.license === 'pdm' ? '' : 'CC '}${String(x.license || '').toUpperCase()} ${x.license_version || ''}`.trim(), pagina: x.foreign_landing_url, mini: x.thumbnail || x.url, fuente: 'Openverse' }));
}
async function commons(q: string): Promise<Foto[]> {
  const d = await traer(`https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent('filetype:bitmap ' + q)}&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=500`);
  return Object.values(d.query?.pages || {}).map((x: any) => { const i = x.imageinfo?.[0] || {}, m = i.extmetadata || {}; return { titulo: limpio(m.ObjectName?.value || x.title.replace(/^File:|\.\w+$/g, '')), autor: limpio(m.Artist?.value), licencia: limpio(m.LicenseShortName?.value), pagina: i.descriptionurl, mini: i.thumburl, fuente: 'Wikimedia Commons' }; }).filter((f) => f.mini);
}
async function chicago(q: string): Promise<Foto[]> {
  const d = await traer(`https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(q)}&query[term][is_public_domain]=true&limit=10&fields=id,title,artist_title,image_id,date_display`);
  return (d.data || []).filter((x: any) => x.image_id).map((x: any) => ({ titulo: limpio(`${x.title}${x.date_display ? ', ' + x.date_display : ''}`), autor: limpio(x.artist_title), licencia: 'Dominio publico', pagina: `https://www.artic.edu/artworks/${x.id}`, mini: `https://www.artic.edu/iiif/2/${x.image_id}/full/400,/0/default.jpg`, fuente: 'Art Institute of Chicago' }));
}
const HOSTS = /(^|\.)(openverse\.org|wikimedia\.org|artic\.edu)$/;
async function aData(u: string) {
  if (!HOSTS.test(new URL(u).hostname)) return null;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(12000) }), t = r.headers.get('content-type') || ''; if (!r.ok || !/^image\/(jpeg|png|webp|gif)/.test(t)) return null;
  const b = new Uint8Array(await r.arrayBuffer()); if (b.length > 400000) return null; return `data:${t.split(';')[0]};base64,${b64(b)}`;
}
async function buscar(q: string, tipo: string, cantidad: number, conImagen: boolean) {
  q = q.trim().slice(0, 120); if (!q) return [];
  const orden = tipo === 'pintura' ? [chicago, commons, openverse] : [openverse, commons, chicago]; let l: Foto[] = [];
  for (const f of orden) { try { l = l.concat(await f(q)); } catch (e) { console.warn(String(e)); } if (l.length >= cantidad * 3) break; }
  l = l.slice(0, 10).sort(() => Math.random() - .5); const r: any[] = [];
  for (const f of l) { if (r.length >= cantidad) break; if (!conImagen) { r.push(f); continue; } try { const img = await aData(f.mini); if (img) r.push({ ...f, img }); } catch (e) { console.warn(String(e)); } }
  return r;
}

/* ---------- Conector ---------- */
const HERRAMIENTAS = [
  { name: 'buscar_fotos', title: 'Buscar fotos libres', description: 'Busca fotos y pinturas de uso libre en Openverse, Wikimedia Commons y el Art Institute of Chicago. Devuelve JSON con titulo, autor, licencia, pagina e imagen.', inputSchema: { type: 'object', properties: { consulta: { type: 'string', description: 'Que buscar, en ingles, 2 a 5 palabras concretas' }, tipo: { type: 'string', enum: ['foto', 'pintura'] }, cantidad: { type: 'integer', minimum: 1, maximum: 3 } }, required: ['consulta'] }, annotations: { readOnlyHint: true, openWorldHint: true } },
  { name: 'sincronizar', title: 'Guardar y traer los textos', description: 'Lo usa la pagina LauEnPalabras para respaldar los textos de Lau en su nube y traerlos en otro aparato. No borra nada.', inputSchema: { type: 'object', properties: { accion: { type: 'string', enum: ['leer', 'guardar', 'historia', 'subir_archivo', 'bajar_archivo'] }, desde: { type: 'integer' }, docs: { type: 'string', description: 'JSON: lista de {id, e, cuerpo}' }, id: { type: 'string' }, tipo: { type: 'string' }, base64: { type: 'string' } }, required: ['accion'] }, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false } }
];
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const u = new URL(req.url), cab = req.headers.get('x-llave');
  if (cab) {
    if (req.method !== 'POST') return json({ error: 'metodo' }, 405);
    try { const yo = await quien(cab); if (!yo) return json({ error: 'llave' }, 401); return json(await nube(await req.json(), yo)); } catch (e) { console.error(e); return json({ error: String((e as any)?.message || e).slice(0, 200) }, 500); }
  }
  if (await huella(u.pathname.split('/').filter(Boolean).at(-1) || '') !== CONECTOR) return json({ error: 'No encontrado' }, 404);
  if (req.method === 'GET') { const q = u.searchParams.get('q'); if (!q) return new Response(null, { status: 405, headers: CORS }); return json({ fotos: await buscar(q, u.searchParams.get('tipo') || 'foto', Math.min(3, +(u.searchParams.get('n') || 1)), u.searchParams.has('img')) }); }
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: CORS });
  let m: any; try { m = await req.json(); } catch { return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON invalido' } }, 400); }
  const ok = (result: unknown) => json({ jsonrpc: '2.0', id: m.id, result });
  if (m.id === undefined) return new Response(null, { status: 202, headers: CORS });
  if (m.method === 'initialize') return ok({ protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'Fotos LauEnPalabras', version: '1.1.0' } });
  if (m.method === 'ping') return ok({});
  if (m.method === 'tools/list') return ok({ tools: HERRAMIENTAS });
  if (m.method === 'tools/call') {
    const a = m.params?.arguments || {};
    try {
      if (m.params?.name === 'buscar_fotos') { const fotos = await buscar(String(a.consulta || ''), String(a.tipo || 'foto'), Math.max(1, Math.min(3, Number(a.cantidad) || 1)), true); return ok({ content: [{ type: 'text', text: JSON.stringify({ fotos }) }], isError: false }); }
      if (m.params?.name === 'sincronizar') return ok({ content: [{ type: 'text', text: JSON.stringify(await nube(a, 'lau', true)) }], isError: false });
    } catch (e) { console.error(e); return ok({ content: [{ type: 'text', text: String((e as any)?.message || e).slice(0, 200) }], isError: true }); }
    return json({ jsonrpc: '2.0', id: m.id, error: { code: -32602, message: 'No existe esa herramienta' } });
  }
  return json({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: 'Metodo desconocido' } });
});
