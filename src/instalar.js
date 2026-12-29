/* Instalar la página como aplicación. En Android el navegador abre su propio cartel; en iPhone no existe ese botón y se explica el camino. */
import { el, boton, dialogo, aviso, $ } from './ui.js';
import { enWeb } from './nube.js';
import { linkPrivado } from './respaldo.js';

const K = 'lep-instalar', leer = () => { try { return localStorage.getItem(K); } catch { return null; } }, poner = (v) => { try { localStorage.setItem(K, v); } catch {} };
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const comoApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const sePuede = () => !enWeb && /^https?:$/.test(location.protocol) && !comoApp();
const tira = () => $('#instalar'), esconder = () => { if (tira()) tira().hidden = true; };

export async function instalar() {
  const e = window.__instalar;
  if (e) { window.__instalar = null; e.prompt(); const { outcome } = await e.userChoice; if (outcome === 'accepted') { poner('si'); esconder(); aviso('Instalando. En unos segundos aparece con tus otras apps.'); } return; }
  const link = linkPrivado(), copiar = link && boton('Copiar mi link', async () => { try { await navigator.clipboard.writeText(link); aviso('Copiado.'); } catch { aviso('No pude copiarlo.'); } });
  if (iphone) {
    /* El ícono del iPhone guarda la dirección que está a la vista y arranca con la memoria vacía: por eso, mientras el cartel está abierto, la dirección lleva la llave. */
    const m = document.querySelector('link[rel=manifest]'), antes = location.href; m?.remove(); if (link) history.replaceState(null, '', link);
    await dialogo({ titulo: 'Instalar en el iPhone', texto: 'Dejá este cartel abierto y hacé esto:', ok: 'Listo', cancelar: null, cuerpo: el('div', { class: 'pasos' }, el('ol', {}, el('li', {}, 'Tocá Compartir, el cuadrado con la flecha para arriba. Si no lo ves, está adentro de los tres puntitos.'), el('li', {}, 'Bajá y elegí “Agregar a inicio”.'), el('li', {}, 'Tocá Agregar.')), link && el('p', {}, 'Si la app te pide conectar tu nube la primera vez, pegá tu link privado.'), copiar) });
    history.replaceState(null, '', antes); if (m) document.head.append(m); return;
  }
  await dialogo({ titulo: 'Instalar la app', texto: 'Este navegador no me deja abrir el cartel de instalar. Se hace desde su menú:', ok: 'Listo', cancelar: null, cuerpo: el('div', { class: 'pasos' }, el('ol', {}, el('li', {}, 'Tocá los tres puntitos del navegador.'), el('li', {}, 'Elegí “Instalar aplicación” o “Agregar a pantalla principal”.')), el('p', {}, 'Si no aparece ninguna de las dos, puede que ya esté instalada, o que tengas que abrir la página en Chrome.')) });
}
/* La tira de la pantalla de inicio: solo en el celular y hasta que la instales o digas que no. */
export function ofrecer() {
  const t = tira(); if (!t || !sePuede() || leer() || !matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) > 820) return;
  t.replaceChildren(boton('Instalar la app en el celu', instalar, { class: 'fuerte' }), boton('Ahora no', () => { poner('no'); esconder(); aviso('Queda en Organizar, Ajustes, por si después la querés.'); })); t.hidden = false;
}
addEventListener('appinstalled', () => { poner('si'); esconder(); });
