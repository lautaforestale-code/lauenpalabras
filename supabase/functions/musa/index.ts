/* La cabeza de LauEnPalabras: piensa con Gemini (uso gratuito) y busca en la web con Tavily; sin clave de Tavily, usa Wikipedia.
   Las claves viven en la tabla ajustes_servidor y no salen nunca de aca. Solo responde a quien trae la llave de un espacio. */
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-llave', 'Access-Control-Allow-Methods': 'POST,OPTIONS', 'Access-Control-Max-Age': '86400' };
const json = (x: unknown, status = 200) => new Response(JSON.stringify(x), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Falla extends Error { constructor(public code: string, m = '') { super(m || code); } }
/* De quien es la llave: la de Lau se compara por su huella; las demas se buscan en la base. */
const LAU = '51e3d14bf33fc59a6041a692f4cc3f11e9021aee2d419ecc699adb2300f830d2';
const huella = async (t: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].map((b) => b.toString(16).padStart(2, '0')).join('');
async function quien(llave: string | null): Promise<string | null> { if (!llave || llave.length > 200) return null; const h = await huella(llave); if (h === LAU) return 'lau'; const { data, error } = await sb.rpc('espacio_de', { p_huella: h }); if (error) throw error; return data || null; }

/* ---------- Clave ---------- */
const leerClave = async (k = 'gemini') => { const { data, error } = await sb.from('ajustes_servidor').select('v').eq('k', k).maybeSingle(); if (error) throw error; return data?.v as string | undefined; };

/* ---------- Pensar ---------- */
const BIEN = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'], RAPIDO = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.6-flash'];
const descanso = new Map<string, number>();
async function gemini(clave: string, modelo: string, prompt: string, enJson: boolean, corte: AbortSignal, medios: any[] = []) {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': clave }, signal: AbortSignal.any([corte, AbortSignal.timeout(50000)]), body: JSON.stringify({ contents: [{ role: 'user', parts: [...medios, { text: prompt }] }], generationConfig: { maxOutputTokens: 12000, thinkingConfig: { thinkingLevel: 'low' }, ...(enJson ? { responseMimeType: 'application/json' } : {}) } }) });
  const d = await r.json().catch(() => ({})); if (!r.ok) throw { status: r.status, message: String(d?.error?.message || r.status).slice(0, 300) };
  const c = d.candidates?.[0], text = (c?.content?.parts || []).filter((p: any) => !p.thought).map((p: any) => p.text || '').join('');
  if (!text) throw d.promptFeedback?.blockReason || /SAFETY|PROHIBITED|BLOCK|RECITATION/.test(c?.finishReason || '') ? new Falla('refused') : { status: 502, message: 'sin texto: ' + c?.finishReason }; return text;
}
async function pensar(a: any, clave?: string) {
  clave ||= await leerClave(); if (!clave) throw new Falla('sin_ia'); const prompt = String(a.prompt || '').slice(0, 60000); if (!prompt) throw new Falla('pedido');
  const todos = a.nivel === 'rapido' ? RAPIDO : BIEN, medios = (Array.isArray(a.medios) ? a.medios : []).slice(0, 6).filter((m: any) => /^(image\/(jpeg|png|webp)|audio\/(wav|ogg|mpeg|mp3|aac|flac))$/.test(m?.tipo) && typeof m.base64 === 'string' && m.base64.length < 15e6).map((m: any) => ({ inlineData: { mimeType: m.tipo, data: m.base64 } })), listos = todos.filter((m) => (descanso.get(m) || 0) < Date.now()), modelos = listos.length ? listos : todos, corte = new AbortController(), t0 = Date.now();
  /* Arranca con el mejor. Si falla, o si pasan unos segundos sin respuesta, larga el siguiente sin cortar al anterior: gana el primero que conteste. */
  return await new Promise((bien, mal) => {
    let i = 0, vivos = 0, tope = 0, reloj = 0, fin = false; const cerrar = () => { fin = true; clearTimeout(reloj); corte.abort(); };
    const larga = () => {
      clearTimeout(reloj); if (fin || i >= modelos.length) return; const m = modelos[i++]; vivos++; if (i < modelos.length) reloj = setTimeout(larga, (i === 1 ? 5000 : 3000) + (medios.length ? 6000 : 0));
      gemini(clave!, m, prompt, !!a.json, corte.signal, medios).then((text) => { if (fin) return; console.log('contesto', m, Date.now() - t0); for (const x of modelos.slice(0, modelos.indexOf(m))) if ((descanso.get(x) || 0) < Date.now()) descanso.set(x, Date.now() + 60000); cerrar(); bien({ text, modelo: m }); }, (e: any) => {
        vivos--; if (fin) return; console.warn(m, Date.now() - t0, e?.status || e?.code || '', e?.message || String(e));
        if (e instanceof Falla) { cerrar(); return mal(e); }
        if (e?.status === 401 || e?.status === 403 || (e?.status === 400 && /api.?key/i.test(e.message))) { cerrar(); return mal(new Falla('clave', e.message)); }
        if (e?.status === 429) { tope++; descanso.set(m, Date.now() + 45000); } else if (e?.status === 503) descanso.set(m, Date.now() + 120000);
        if (i < modelos.length) larga(); else if (!vivos) { cerrar(); mal(new Falla(tope === modelos.length ? 'rate_limited' : 'unavailable')); }
      });
    }; larga();
  });
}

/* ---------- Buscar ---------- */
const UA = { 'User-Agent': 'LauEnPalabras/1.0 (pagina personal de escritura)' };
const traer = async (u: string, o: RequestInit = {}) => { const r = await fetch(u, { ...o, headers: { ...UA, ...(o.headers || {}) }, signal: AbortSignal.timeout(14000) }); if (!r.ok) throw new Error(`${new URL(u).hostname} ${r.status}`); return r.json(); };
const limpio = (t: unknown, n = 900) => String(t ?? '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
async function tavily(q: string, clave?: string) {
  const r = await fetch('https://api.tavily.com/search', { method: 'POST', headers: { 'content-type': 'application/json', ...(clave ? { authorization: 'Bearer ' + clave } : { 'X-Tavily-Access-Mode': 'keyless' }) }, body: JSON.stringify({ query: q, max_results: 5 }), signal: AbortSignal.timeout(14000) });
  if (!r.ok) throw { status: r.status }; const d = await r.json(); return (d.results || []).filter((x: any) => /^https?:/.test(x.url || '')).map((x: any) => ({ titulo: limpio(x.title, 160), url: x.url, texto: limpio(x.content) }));
}
async function web(q: string) {
  q = q.trim().slice(0, 300); if (!q) return { resultados: [], de: '' };
  try { const l = await tavily(q, await leerClave('tavily')); if (l.length) return { resultados: l, de: 'web' }; } catch (e: any) { console.warn('web', e?.status || String(e)); }
  q = [...new Set(q.match(/[\p{L}\d]{4,}/gu) || [q])].slice(0, 8).join(' OR ');
  for (const h of ['es', 'en']) { try { const d = await traer(`https://${h}.wikipedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: q, gsrlimit: '5', prop: 'extracts', exintro: '1', explaintext: '1', exlimit: 'max' })}`), l = Object.values(d.query?.pages || {}).sort((a: any, b: any) => a.index - b.index).map((x: any) => ({ titulo: x.title, url: `https://${h}.wikipedia.org/?curid=${x.pageid}`, texto: limpio(x.extract) })).filter((x) => x.texto); if (l.length) return { resultados: l, de: 'wikipedia' }; } catch (e) { console.warn('wiki', String(e)); } }
  return { resultados: [], de: '' };
}
const plano = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
async function musica(titulo: string, autor: string) {
  const d = await traer(`https://itunes.apple.com/search?${new URLSearchParams({ term: `${titulo} ${autor}`.slice(0, 160), media: 'music', entity: 'song', limit: '10', country: 'AR' })}`), ps = plano(autor).split(/[^a-z0-9]+/).filter((x) => x.length > 2);
  const x = (d.results || []).find((y: any) => { const z = plano(y.artistName + ' ' + y.trackName); return y.previewUrl && ps.some((p) => z.includes(p)); });
  return { cancion: x ? { titulo: x.trackName, autor: x.artistName, anio: String(x.releaseDate || '').slice(0, 4), img: String(x.artworkUrl100 || '').replace('100x100', '400x400'), audio: x.previewUrl, pagina: x.trackViewUrl } : null };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS }); if (req.method !== 'POST') return json({ code: 'metodo' }, 405);
  const propio = req.headers.get('x-secreto'), interno = !!propio && propio === await leerClave('secreto').catch(() => undefined);
  try {
    const yo = interno ? 'lau' : await quien(req.headers.get('x-llave')); if (!yo) return json({ code: 'llave' }, 401); const a = await req.json();
    if (a.accion === 'estado') return json({ ia: !!(await leerClave()), web: !!(await leerClave('tavily')) });
    if (a.accion === 'clave') {
      if (yo !== 'lau') throw new Falla('pedido'); /* Las claves las pone solo Lau. */
      const k = a.cual === 'tavily' ? 'tavily' : 'gemini', v = String(a.valor || '').trim();
      if (!v) { const { error } = await sb.from('ajustes_servidor').delete().eq('k', k); if (error) throw error; }
      else {
        if (!/^[\w.-]{16,200}$/.test(v)) throw new Falla('clave');
        try { if (k === 'tavily') await tavily('Buenos Aires', v); else await pensar({ prompt: 'Respondé solo: hola', nivel: 'rapido' }, v); } catch (e: any) { if (e instanceof Falla) { if (e.code !== 'rate_limited') throw e; } else if ([400, 401, 403].includes(e?.status)) throw new Falla('clave'); else throw e; }
        const { error } = await sb.from('ajustes_servidor').upsert({ k, v, cambiada: new Date().toISOString() }); if (error) throw error;
      }
      return json({ ia: !!(await leerClave()), web: !!(await leerClave('tavily')) });
    }
    if (a.accion === 'pensar') return json(await pensar(a)); if (a.accion === 'web') return json(await web(String(a.q || ''))); if (a.accion === 'musica') return json(await musica(String(a.titulo || ''), String(a.autor || '')));
    throw new Falla('pedido');
  } catch (e: any) { if (e instanceof Falla) return json({ code: e.code }, { rate_limited: 429, clave: 400, pedido: 400, sin_ia: 409, refused: 422 }[e.code] || 502); console.error(e); return json({ code: 'unavailable' }, 502); }
});
