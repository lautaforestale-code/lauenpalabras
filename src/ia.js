/* La cabeza de la página. Dentro de Claude piensa Claude; en la web y en el archivo de la compu, la IA gratuita que Lau conecta una vez.
   Las claves se guardan en el servidor: acá no quedan. */
import { pedirClaude, enWeb } from './nube.js';
import { llamarMusa, hayLlave } from './respaldo.js';
import { dialogo, aviso, el } from './ui.js';
import * as D from './datos.js';

let estado = null, web = false;
export async function hayIA(otra) { if (enWeb) return !!(await pedirClaude()); if (!hayLlave()) return false; if (estado === null || otra) { try { const r = await llamarMusa('estado'); estado = r.ia; web = r.web; } catch { return false; } } return estado; }
const leerJson = (t) => { const a = t.replace(/^\s*```(?:json)?|```\s*$/g, '').trim(); try { return JSON.parse(a); } catch { const m = a.match(/[[{][\s\S]*[\]}]/); if (m) try { return JSON.parse(m[0]); } catch {} throw { code: 'unavailable', message: 'respuesta rota' }; } };
const llamar = async (d, señal) => { try { return await llamarMusa('pensar', d, señal); } catch (e) { if (e?.code === 'sin_ia' || e?.code === 'clave') estado = false; throw e; } };
const propia = async (prompt, o = {}) => ({ text: (await llamar({ prompt, nivel: o.nivel || 'rapido' }, o.signal)).text });
propia.json = async (prompt, o = {}) => leerJson((await llamar({ prompt, json: true, nivel: o.nivel || 'bien' }, o.signal)).text);
propia.limits = async () => ({}); propia.propia = true;
const aB64 = (b) => new Promise((r, x) => { const l = new FileReader(); l.onload = () => r(l.result.split(',')[1]); l.onerror = x; l.readAsDataURL(b); });
/* Manda fotos o audio junto con el pedido. Solo con la IA propia. */
export async function mirar(prompt, medios, json) { if (enWeb) throw { code: 'aca_no' }; const m = []; for (const b of medios) m.push({ tipo: b.type, base64: await aB64(b) }); const { text } = await llamar({ prompt, json: !!json, nivel: 'bien', medios: m }); return json ? leerJson(text) : text; }
export async function cabeza() { if (enWeb) return pedirClaude(); return (await hayIA()) ? propia : null; }

/* Buscar afuera por el servidor. En la versión de Claude no hace falta: Claude busca solo. */
export async function buscarWeb(q, señal) { if (enWeb || !hayLlave()) return []; try { return (await llamarMusa('web', { q }, señal)).resultados || []; } catch (e) { if (señal?.aborted) throw e; console.warn('web', e?.code || e); return []; } }
export async function buscarMusica(c, señal) { if (enWeb || !hayLlave()) return undefined; try { return (await llamarMusa('musica', c, señal)).cancion; } catch (e) { if (señal?.aborted) throw e; return undefined; } }

const paso = (...x) => el('li', {}, ...x), link = (t, u) => el('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, t);
const CLAVES = {
  gemini: { titulo: 'Conectar la IA', texto: 'Es la de Google, gratis y sin tarjeta. Se hace una sola vez y queda en todos tus aparatos.', pasos: () => [paso('Entrá a ', link('Google AI Studio', 'https://aistudio.google.com/apikey'), ' con tu cuenta de Google.'), paso('Tocá “Create API key” (Crear clave) y copiala.'), paso('Pegala acá abajo y tocá Conectar.')], ojo: 'En la versión gratis, Google puede usar lo que le mandes para mejorar sus productos, y puede leerlo una persona. Se manda solo el texto con el que pidas ayuda.', bien: 'IA conectada. Ya podés pedirle lo que quieras.', mal: 'Google no aceptó esa clave. Copiala entera y probá otra vez.' },
  tavily: { titulo: 'Buscar en toda la web', texto: 'Sin esto, la IA busca en Wikipedia. Con Tavily busca en todo internet: son 1000 búsquedas gratis por mes, sin tarjeta.', pasos: () => [paso('Entrá a ', link('Tavily', 'https://app.tavily.com'), ' y creá una cuenta.'), paso('Copiá la clave que aparece en la primera pantalla (empieza con tvly).'), paso('Pegala acá abajo y tocá Conectar.')], ojo: 'A Tavily le llegan solo las búsquedas, nunca tu texto.', bien: 'Listo. Ahora busca en toda la web.', mal: 'Tavily no aceptó esa clave. Copiala entera y probá otra vez.' }
};
/* Devuelve true si quedó conectada. */
export async function conectarIA(cual = 'gemini') {
  if (enWeb) { aviso('Acá piensa Claude. Aceptá el permiso cuando lo pregunte.'); return false; } if (!hayLlave()) { aviso('Primero entrá a tu espacio.'); return false; } if (!D.esLau) { aviso('La IA la conecta Lau desde su espacio.'); return false; }
  const k = CLAVES[cual], x = await dialogo({ titulo: k.titulo, texto: k.texto, ancho: 560, antes: el('div', { class: 'pasos' }, el('ol', {}, k.pasos()), el('p', {}, k.ojo)), campos: [{ k: 'v', nombre: 'Clave', tipo: 'password', ayuda: 'Pegala acá' }], ok: 'Conectar' });
  if (!x?.v.trim()) return false; aviso('Probando la clave.');
  try { const r = await llamarMusa('clave', { cual, valor: x.v.trim() }); estado = r.ia; web = r.web; aviso(k.bien); return true; }
  catch (e) { aviso(e?.code === 'clave' ? k.mal : 'No pude probar la clave. Esperá un minuto y probá otra vez.'); return false; }
}
export const hayWeb = () => web;
export async function desconectarIA() { for (const cual of ['gemini', 'tavily']) await llamarMusa('clave', { cual, valor: '' }); estado = web = false; }
