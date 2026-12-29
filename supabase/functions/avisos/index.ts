/* Telegram y el tiron por dia. Telegram: lo que Lau le manda a su bot se guarda como idea en la pared. Tiron: una senal vacia al telefono;
   el texto del aviso lo arma el telefono. Las claves viven en ajustes_servidor y no salen de aca. */
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
const BASE = Deno.env.get('SUPABASE_URL')!, sb = createClient(BASE, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-llave', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Falla extends Error { constructor(public code: string) { super(code); } }
/* De quien es la llave: la de Lau se compara por su huella; las demas se buscan en la base. */
const LAU = '51e3d14bf33fc59a6041a692f4cc3f11e9021aee2d419ecc699adb2300f830d2';
const huella = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function quien(llave: string | null): Promise<string | null> { if (!llave || llave.length > 200) return null; const h = await huella(llave); if (h === LAU) return 'lau'; const { data, error } = await sb.rpc('espacio_de', { p_huella: h }); if (error) throw error; return data || null; }
const leer = async (k: string) => { const { data, error } = await sb.from('ajustes_servidor').select('v').eq('k', k).maybeSingle(); if (error) throw error; return data?.v as string | undefined; };
const poner = async (k: string, v: string) => { const { error } = await sb.from('ajustes_servidor').upsert({ k, v, cambiada: new Date().toISOString() }); if (error) throw error; };
const quitar = async (...ks: string[]) => { const { error } = await sb.from('ajustes_servidor').delete().in('k', ks); if (error) throw error; };
const azar = (n = 24) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
function b64(b: Uint8Array) { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); }
const url64 = (b: Uint8Array) => b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/* ---------- Telegram ---------- */
async function tg(clave: string, metodo: string, d: unknown = {}) { const r = await fetch(`https://api.telegram.org/bot${clave}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), signal: AbortSignal.timeout(15000) }), x = await r.json().catch(() => ({})); if (!x.ok) throw { status: r.status, message: String(x.description || r.status) }; return x.result; }
const guardar = async (id: string, e: string, x: unknown) => { const { error } = await sb.rpc('guardar_notas', { p: [{ id, e, cuerpo: { j: JSON.stringify(x) } }] }); if (error) throw error; };
async function traer(clave: string, file: string) { const f = await tg(clave, 'getFile', { file_id: file }), r = await fetch(`https://api.telegram.org/file/bot${clave}/${f.file_path}`, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('archivo ' + r.status); return new Uint8Array(await r.arrayBuffer()); }
async function archivo(id: string, b: Uint8Array, nombre: string, tipo: string, e: string) { const { error } = await sb.storage.from('archivos').upload('mio/' + id, b, { contentType: tipo, upsert: true }); if (error) throw error; await guardar('~a-' + id, e, { id, nombre, tipo, tam: b.length, creada: e, proyecto: 'ideas', asset: id, mini: null }); }
async function transcribir(b: Uint8Array, tipo: string) { const r = await fetch(BASE + '/functions/v1/musa', { method: 'POST', headers: { 'content-type': 'application/json', 'x-secreto': (await leer('secreto'))! }, body: JSON.stringify({ accion: 'pensar', nivel: 'bien', prompt: 'Escribí exactamente lo que se dice en este audio, en español rioplatense, con puntuación simple. No agregues, no corrijas y no comentes nada. Si no se entiende ninguna palabra, respondé solo con un guion.', medios: [{ tipo, base64: b64(b) }] }), signal: AbortSignal.timeout(90000) }); if (!r.ok) return ''; return String((await r.json()).text || '').trim().replace(/^-$/, ''); }
const parr = (t: string) => t.split('\n').map((l) => ({ type: 'paragraph', ...(l.trim() ? { content: [{ type: 'text', text: l }] } : {}) }));
async function mensaje(u: any) {
  const m = u.message; if (!m?.chat) return; const clave = await leer('telegram'); if (!clave) return; const chat = String(m.chat.id), mio = await leer('telegram_chat'), texto = String(m.text || m.caption || '').trim(), decir = (t: string) => tg(clave, 'sendMessage', { chat_id: chat, text: t, reply_parameters: { message_id: m.message_id, allow_sending_without_reply: true } }).catch(() => {});
  if (/^\/start\b/.test(texto)) { if (mio === chat) return void await decir('Ya estamos conectados. Mandame ideas, audios o fotos.'); const c = await leer('telegram_codigo'); if (m.chat.type !== 'private' || !c || texto.split(/\s+/)[1] !== c) return; await poner('telegram_chat', chat); await quitar('telegram_codigo'); return void await decir('Listo, Lau. Lo que me mandes aparece pegado en la pared: texto, audios o fotos.'); }
  if (!mio || mio !== chat) return;
  const e = new Date().toISOString(), id = 'tg' + u.update_id, doc: any[] = []; let t = texto, dijo = 'Pegada en la pared.';
  try {
    const voz = m.voice || m.audio, foto = m.photo?.at(-1) || (/^image\/(jpeg|png|webp)$/.test(m.document?.mime_type || '') ? m.document : null);
    if (voz) { if ((voz.file_size || 0) > 15e6) return void await decir('Ese audio es muy largo. Mandamelo en partes.'); const b = await traer(clave, voz.file_id), tipo = String(voz.mime_type || 'audio/ogg').split(';')[0]; await archivo(id + 'a', b, 'Audio de Telegram', tipo, e); const x = b.length < 1e7 ? await transcribir(b, tipo).catch(() => '') : ''; t = [t, x].filter(Boolean).join('\n'); doc.push(...parr(t || 'Audio de Telegram'), { type: 'adjunto', attrs: { archivo: id + 'a', nombre: 'Audio de Telegram', tipo } }); dijo = x ? 'Pegado en la pared: ' + (x.length > 300 ? x.slice(0, 300) + '…' : x) : 'Guardé el audio en la pared, pero no pude pasarlo a texto.'; t ||= 'Audio de Telegram'; }
    else if (foto) { if ((foto.file_size || 0) > 15e6) return void await decir('Esa foto es muy pesada.'); const tipo = foto.mime_type || 'image/jpeg'; await archivo(id + 'f', await traer(clave, foto.file_id), 'Foto de Telegram', tipo, e); t ||= 'Foto de Telegram'; doc.push({ type: 'imagen', attrs: { archivo: id + 'f' } }, ...parr(t)); }
    else if (t) doc.push(...parr(t)); else return void await decir('Eso todavía no lo sé guardar. Mandame texto, un audio o una foto.');
    doc.push({ type: 'paragraph' }); await guardar(id, e, { id, titulo: '', texto: t, doc: { type: 'doc', content: doc }, tipo: 'Idea', proyecto: 'ideas', estado: 'Idea', etiquetas: ['Telegram'], creada: e, editada: e, borrada: null, orden: Date.now() }); await decir(dijo);
  } catch (x) { console.error('telegram', String((x as any)?.message || x)); await decir('No lo pude guardar. Mandamelo de nuevo en un rato.'); }
}

/* ---------- Tiron por dia ---------- */
async function vapid() {
  let j = await leer('vapid'); if (!j) { const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); await sb.from('ajustes_servidor').upsert({ k: 'vapid', v: JSON.stringify(await crypto.subtle.exportKey('jwk', k.privateKey)) }, { onConflict: 'k', ignoreDuplicates: true }); j = (await leer('vapid'))!; }
  const w = JSON.parse(j), de = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), publica = url64(new Uint8Array([4, ...de(w.x), ...de(w.y)])); return { publica, clave: await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', x: w.x, y: w.y, d: w.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']) };
}
const AVISAN = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
async function empujar(punto: string) {
  const { publica, clave } = await vapid(), t = (x: unknown) => url64(new TextEncoder().encode(JSON.stringify(x))), cuerpo = t({ typ: 'JWT', alg: 'ES256' }) + '.' + t({ aud: new URL(punto).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: 'https://lautaforestale-code.github.io/lauenpalabras/' }), firma = url64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, clave, new TextEncoder().encode(cuerpo))));
  const r = await fetch(punto, { method: 'POST', headers: { Authorization: `vapid t=${cuerpo}.${firma}, k=${publica}`, TTL: '14400', Urgency: 'normal' }, signal: AbortSignal.timeout(15000) }); console.log('tiron', r.status); if (r.status === 404 || r.status === 410) await sb.from('suscripciones').delete().eq('punto', punto); else if (!r.ok) { console.warn((await r.text()).slice(0, 200)); return false; } return r.ok;
}
const esperar = (p: Promise<unknown>) => { (globalThis as any).EdgeRuntime?.waitUntil ? (globalThis as any).EdgeRuntime.waitUntil(p) : p.catch(console.error); };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS }); if (req.method !== 'POST') return json({ code: 'metodo' }, 405);
  try {
    const deTg = req.headers.get('x-telegram-bot-api-secret-token'); if (deTg) { if (deTg !== await leer('telegram_secreto')) return json({}, 401); esperar(mensaje(await req.json())); return json({}); }
    const s = req.headers.get('x-secreto'); if (s) { if (s !== await leer('secreto')) return json({}, 401); const { data, error } = await sb.rpc('tirones_pendientes'); if (error) throw error; for (const p of data || []) await empujar(p as string).catch(console.error); return json({ n: data?.length || 0 }); }
    const yo = await quien(req.headers.get('x-llave')); if (!yo) return json({ code: 'llave' }, 401);
    const a = await req.json(); if (yo !== 'lau' && String(a.accion || '').startsWith('telegram')) throw new Falla('pedido');
    if (a.accion === 'telegram_estado') { const [bot, chat, codigo] = await Promise.all([leer('telegram_bot'), leer('telegram_chat'), leer('telegram_codigo')]); return json({ bot: bot || null, listo: !!chat, codigo: chat ? null : codigo || null }); }
    if (a.accion === 'telegram_conectar') {
      const v = String(a.valor || '').trim(); if (!/^\d{5,16}:[\w-]{30,60}$/.test(v)) throw new Falla('clave'); let yo; try { yo = await tg(v, 'getMe'); } catch (e: any) { if ([401, 404].includes(e?.status)) throw new Falla('clave'); throw e; }
      const sec = azar(); await quitar('telegram_chat'); await poner('telegram_secreto', sec); await poner('telegram_codigo', azar(12)); await poner('telegram', v); await poner('telegram_bot', yo.username); await tg(v, 'setWebhook', { url: BASE.replace(/^http:/, 'https:') + '/functions/v1/avisos', secret_token: sec, allowed_updates: ['message'], drop_pending_updates: true }); return json({ bot: yo.username });
    }
    if (a.accion === 'telegram_soltar') { const v = await leer('telegram'); if (v) await tg(v, 'deleteWebhook').catch(() => {}); await quitar('telegram', 'telegram_bot', 'telegram_chat', 'telegram_codigo', 'telegram_secreto'); return json({}); }
    if (a.accion === 'clave_publica') return json({ clave: (await vapid()).publica });
    const punto = String(a.punto || ''); if (!URL.canParse(punto) || !AVISAN.test(new URL(punto).hostname) || !punto.startsWith('https://')) throw new Falla('pedido');
    if (a.accion === 'suscribir') { if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(a.hora || '')) throw new Falla('pedido'); let zona = 'America/Argentina/Buenos_Aires'; try { new Intl.DateTimeFormat('es', { timeZone: String(a.zona) }); zona = String(a.zona); } catch { /* queda la de Buenos Aires */ } const { error } = await sb.rpc('guardar_suscripcion', { p_punto: punto, p_hora: a.hora, p_zona: zona }); if (error) throw error; return json({}); }
    if (a.accion === 'desuscribir') { const { error } = await sb.from('suscripciones').delete().eq('punto', punto); if (error) throw error; return json({}); }
    if (a.accion === 'probar') { if (!(await empujar(punto))) throw new Falla('unavailable'); return json({}); }
    throw new Falla('pedido');
  } catch (e: any) { if (e instanceof Falla) return json({ code: e.code }, { clave: 400, pedido: 400 }[e.code] || 502); console.error(String(e?.message || e).slice(0, 300)); return json({ code: 'unavailable' }, 502); }
});
