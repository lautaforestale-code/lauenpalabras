import { nombreDe } from './datos.js';
/* ---------- Texturas dibujadas a mano, sin imágenes externas ---------- */
export const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export const azar = (a = 1, b = 0) => b + Math.random() * (a - b);
export function ruido(n, fuerza) {
  const [c, g] = lienzo(n, n), d = g.createImageData(n, n);
  for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (Math.random() - .5) * 255 * fuerza; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0); return c;
}
export const GRANO = ruido(256, 1);
function envejecer(g, w, h, a = .16, pliegues = true) {
  g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = a;
  g.fillStyle = g.createPattern(GRANO, 'repeat'); g.fillRect(0, 0, w, h);
  g.globalAlpha = a * 1.3; g.scale(7, 7); g.fillStyle = g.createPattern(GRANO, 'repeat'); g.fillRect(0, 0, w / 7, h / 7); g.restore();
  if (!pliegues) return;
  for (const [x0, y0, x1, y1] of [[w / 2, 0, w / 2 + azar(8, -8), h], [0, h / 2, w, h / 2 + azar(8, -8)]]) {
    for (const [d, c] of [[0, 'rgba(255,255,255,.34)'], [3, 'rgba(0,0,0,.26)']]) { g.strokeStyle = c; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x0 + d, y0 + d); g.lineTo(x1 + d, y1 + d); g.stroke(); }
  }
}
function roto(g, w, h, m, amp) {
  g.beginPath();
  const lado = (x0, y0, x1, y1, nx, ny) => { const L = Math.hypot(x1 - x0, y1 - y0); let r = 0; for (let s = 0; s < L; s += azar(16, 5)) { r = r * .7 + azar(amp, 0) * .5; g.lineTo(x0 + (x1 - x0) * s / L + nx * r, y0 + (y1 - y0) * s / L + ny * r); } };
  lado(m, m, w - m, m, 0, 1); lado(w - m, m, w - m, h - m, -1, 0); lado(w - m, h - m, m, h - m, 0, -1); lado(m, h - m, m, m, 1, 0); g.closePath();
}
function renglones(g, texto, x, y, ancho, alto, max) {
  let n = 0;
  for (const par of texto.split('\n')) {
    let l = '';
    for (const pal of par.split(' ')) { const t = l ? l + ' ' + pal : pal; if (g.measureText(t).width > ancho && l) { g.fillText(l, x, y + n * alto); l = pal; if (++n >= max) return n; } else l = t; }
    g.fillText(l, x, y + n * alto); if (++n >= max) return n;
  }
  return n;
}
/* Impresión corrida: el rosa sale unos píxeles al costado del negro, como en un afiche barato. */
/* Achica la letra hasta que el nombre entra; si es largo lo parte en renglones. */
function rotulo(g, t, x, y, ancho, px, tinta, sombra, max = 3, arriba) {
  let ls; for (; px > 40; px -= 6) { g.font = `400 ${px}px "Alfa Slab One", serif`; ls = []; let l = ''; for (const w of t.split(/\s+/)) { const q = l ? l + ' ' + w : w; if (l && g.measureText(q).width > ancho) { ls.push(l); l = w; } else l = q; } ls.push(l); if (ls.length <= max && ls.every((q) => g.measureText(q).width <= ancho)) break; }
  ls = ls.slice(0, max); const y0 = arriba ? y + px * .8 : y - (ls.length - 1) * px * .96; ls.forEach((l, i) => titular(g, l, x, y0 + i * px * .96, px, tinta, sombra)); return ls.length * px * .96;
}
function titular(g, t, x, y, px, tinta, sombra) { g.font = `400 ${px}px "Alfa Slab One", serif`; g.fillStyle = sombra; g.fillText(t, x + 9, y + 7); g.fillStyle = tinta; g.fillText(t, x, y); }
export function afiche(p, foto) {
  const id = foto ? 'foto' : p.arte, T = p.titulo;
  const w = 768, h = 1000, [c, g] = lienzo(w, h);
  roto(g, w, h, 6, 22); g.fillStyle = '#f3efe6'; g.fill();
  roto(g, w, h, 13, 20); g.save(); g.clip();
  if (id === 'poemario') {
    g.fillStyle = '#ffcf1a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff4d8d'; g.beginPath(); g.arc(560, 210, 118, 0, 7); g.fill();
    g.fillStyle = '#17110f'; g.fillRect(70, 270, 400, 520); g.fillRect(500, 420, 210, 370); g.fillRect(300, 200, 60, 80); g.fillRect(110, 236, 90, 40);
    for (let f = 0; f < 7; f++) for (let k = 0; k < 5; k++) { const on = [2, 9, 16, 18, 27, 31].includes(f * 5 + k); g.fillStyle = on ? (f * 5 + k === 18 ? '#ff4d8d' : '#ffe989') : '#3a2f22'; g.fillRect(100 + k * 72, 304 + f * 68, 44, 44); }
    for (let f = 0; f < 5; f++) for (let k = 0; k < 3; k++) { g.fillStyle = f === 1 && k === 2 ? '#ffe989' : '#3a2f22'; g.fillRect(524 + k * 60, 452 + f * 66, 36, 40); }
    g.fillStyle = '#ffcf1a'; g.fillRect(0, 790, w, 220); rotulo(g, T, 44, 930, 680, 170, '#17110f', '#ff4d8d', 1);
  } else if (id === 'inventario') {
    g.fillStyle = '#1f3bdb'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 9; k++) { const x = 40 + k * 78, y = 960 - k * 62; g.fillStyle = k === 6 ? '#ff6a3d' : '#f6f1e6'; g.fillRect(x, y - 62, 780, 26); g.fillStyle = '#122590'; g.fillRect(x, y - 36, 780, 36); }
    g.fillStyle = '#ffcf1a'; g.beginPath(); g.arc(664, 372, 30, 0, 7); g.fill(); g.fillRect(650, 372, 28, 78);
    rotulo(g, T, 42, 40, 660, 150, '#f6f1e6', '#ff6a3d', 3, true);
  } else if (id === 'cronica') {
    g.fillStyle = '#ff6a3d'; g.fillRect(0, 0, w, h); g.fillStyle = '#17110f'; g.fillRect(0, 700, w, 300);
    g.fillStyle = '#ffdf6b'; g.beginPath(); g.moveTo(520, 250); g.lineTo(330, 700); g.lineTo(760, 700); g.lineTo(620, 250); g.fill(); g.fillStyle = '#17110f'; g.fillRect(612, 190, 22, 520); g.fillRect(500, 190, 134, 20); g.beginPath(); g.moveTo(486, 256); g.lineTo(520, 208); g.lineTo(600, 208); g.lineTo(634, 256); g.fill();
    for (const [x, y, k] of [[90, 470, 230], [300, 540, 160], [190, 400, 300]]) { g.fillRect(x, y, 90, k); g.fillStyle = '#ffdf6b'; for (let q = 0; q < 3; q++) if ((q + x) % 2) g.fillRect(x + 22, y + 30 + q * 52, 18, 24); g.fillStyle = '#17110f'; }
    g.beginPath(); g.arc(470, 590, 24, 0, 7); g.fill(); g.fillRect(446, 614, 48, 86); g.save(); g.fillStyle = '#f6f1e6'; g.beginPath(); g.moveTo(470, 596); g.bezierCurveTo(478, 588, 494, 592, 498, 604); g.bezierCurveTo(488, 600, 480, 606, 470, 602); g.bezierCurveTo(460, 606, 452, 600, 442, 604); g.bezierCurveTo(446, 592, 462, 588, 470, 596); g.fill(); g.restore();
    rotulo(g, T, 44, 920, 680, 170, '#f6f1e6', '#1f3bdb', 2);
  } else if (id === 'collage') {
    g.fillStyle = '#f4e3cf'; g.fillRect(0, 0, w, h); const q = (x, y, a, b, c, r2) => { g.save(); g.translate(x, y); g.rotate(r2); g.fillStyle = c; g.fillRect(-a / 2, -b / 2, a, b); g.restore(); };
    q(240, 330, 330, 400, '#1f3bdb', -.12); q(520, 420, 340, 300, '#ff4d8d', .1); q(400, 590, 420, 170, '#ffcf1a', -.05); q(600, 220, 160, 210, '#0f8a58', .2); g.fillStyle = '#f6f1e6'; g.beginPath(); g.arc(250, 320, 100, 0, 7); g.fill(); g.fillStyle = '#17110f'; g.beginPath(); g.arc(250, 320, 48, 0, 7); g.fill(); g.fillStyle = '#f6f1e6'; g.beginPath(); g.arc(268, 304, 14, 0, 7); g.fill(); g.strokeStyle = '#17110f'; g.lineWidth = 9; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(420, 370 + k * 26); g.lineTo(640 - (k % 2) * 60, 370 + k * 26); g.stroke(); }
    rotulo(g, T, 44, 920, 680, 180, '#17110f', '#ff6a3d', 2);
  } else if (id === 'foto') {
    const k = Math.max(w / foto.width, h / foto.height), a = foto.width * k, b = foto.height * k; g.drawImage(foto, (w - a) / 2, (h - b) / 2, a, b); const d = g.createLinearGradient(0, h * .55, 0, h); d.addColorStop(0, '#0000'); d.addColorStop(1, '#000d'); g.fillStyle = d; g.fillRect(0, h * .55, w, h * .45); rotulo(g, T, 44, 930, 680, 150, '#fffaf0', p.color || '#ff4d8d', 3);
  } else if (id === 'libre') {
    const s = p.semilla || 1, PAL = [['#ff4d8d', '#17110f', '#ffcf1a', '#f6f1e6'], ['#1f3bdb', '#f6f1e6', '#ff6a3d', '#ffcf1a'], ['#ffcf1a', '#17110f', '#1f3bdb', '#ff4d8d'], ['#0f8a58', '#f6f1e6', '#ffcf1a', '#17110f'], ['#6b3fd4', '#f6f1e6', '#ffcf1a', '#ff6a3d'], ['#17110f', '#f6f1e6', '#ff4d8d', '#ffcf1a']][s % 6], [f, t, a2, b2] = PAL; g.fillStyle = f; g.fillRect(0, 0, w, h); const m = (s / 6 | 0) % 5;
    if (m === 0) for (let k = 7; k > 0; k--) { g.fillStyle = k % 2 ? a2 : f; g.beginPath(); g.arc(384, 700, k * 78, Math.PI, 0); g.fill(); }
    if (m === 1) for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? a2 : b2; g.beginPath(); g.moveTo(0, 420 + k * 58); for (let x = 0; x <= w; x += 24) g.lineTo(x, 420 + k * 58 + Math.sin(x / 74 + k * 1.3) * 30); g.lineTo(w, h); g.lineTo(0, h); g.fill(); }
    if (m === 2) { g.fillStyle = a2; g.beginPath(); g.arc(400, 560, 220, 0, 7); g.fill(); g.fillStyle = f; g.beginPath(); g.arc(490, 500, 195, 0, 7); g.fill(); g.fillStyle = b2; for (const [x, y] of [[600, 420], [660, 600], [540, 690], [180, 380], [620, 800]]) { g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 7, y - 7); g.lineTo(x + 26, y); g.lineTo(x + 7, y + 7); g.lineTo(x, y + 26); g.lineTo(x - 7, y + 7); g.lineTo(x - 26, y); g.lineTo(x - 7, y - 7); g.fill(); } }
    if (m === 3) for (let y = 0; y < 6; y++) for (let x = 0; x < 7; x++) { const q = Math.sin(s + x * 12.9 + y * 78.2) * 43758; g.fillStyle = [a2, b2, t, f][Math.abs(q | 0) % 4]; g.beginPath(); g.arc(70 + x * 104, 400 + y * 100, 46, 0, 7); g.fill(); }
    if (m === 4) { g.fillStyle = a2; g.fillRect(120, 380, 528, 500); g.fillStyle = b2; g.fillRect(150, 410, 224, 210); g.fillRect(394, 410, 224, 210); g.fillRect(150, 640, 224, 210); g.fillStyle = t; g.fillRect(394, 640, 224, 210); }
    rotulo(g, T, 42, 40, 670, 150, t, m === 1 ? '#0005' : a2, 3, true);
  } else {
    g.fillStyle = '#0f8a58'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffdf6b'; g.beginPath(); g.moveTo(300, 610); g.lineTo(500, 610); g.lineTo(770, 1000); g.lineTo(60, 1000); g.fill();
    g.fillStyle = '#0a2e22'; g.fillRect(272, 226, 256, 384); g.fillStyle = '#ffdf6b'; g.fillRect(300, 254, 200, 356);
    g.fillStyle = '#f4487f'; g.beginPath(); g.moveTo(300, 254); g.lineTo(402, 296); g.lineTo(402, 664); g.lineTo(300, 610); g.fill();
    g.fillStyle = '#0a2e22'; g.beginPath(); g.arc(452, 420, 25, 0, 7); g.fill(); g.fillRect(428, 446, 48, 104); g.fillRect(430, 548, 17, 62); g.fillRect(457, 548, 17, 62);
    g.beginPath(); g.moveTo(430, 610); g.lineTo(474, 610); g.lineTo(560, 900); g.lineTo(440, 900); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1;
    rotulo(g, T, 46, 186, 670, 176, '#f6f1e6', '#0a2e22', 1);
  }
  envejecer(g, w, h, .13);
  g.fillStyle = 'rgba(246,241,230,.5)'; for (let k = 0; k < 90; k++) g.fillRect(azar(w), azar(h), azar(7, 1), azar(4, 1));
  g.restore(); return c;
}
const PAPELES = ['#f4ecdd', '#ffd9e4', '#f4ecdd', '#e4ecf4', '#fff0b8'];
export function dibujarHoja(p, k, c) {
  const w = 560, h = 680, g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  roto(g, w, h, 4, 9); g.save(); g.clip(); g.fillStyle = PAPELES[k % 5]; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1412'; g.font = '900 66px "Sofia Sans Extra Condensed", sans-serif'; const n = renglones(g, nombreDe(p), 38, 96, w - 70, 62, 2);
  g.font = '400 34px "Courier Prime", "Cutive Mono", monospace'; renglones(g, p.titulo ? p.texto : '', 38, 96 + n * 62 + 8, w - 70, 45, 11 - n);
  envejecer(g, w, h, .07); g.restore();
}
const NOTAS = ['#ffd21f', '#ff7fae', '#7fd0c2', '#fffaf0', '#ff9a5c'];
export function dibujarNota(p, k, c) {
  const w = 440, h = 400, g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  roto(g, w, h, 5, 14); g.save(); g.clip(); g.fillStyle = p.tipo === 'Cita' ? '#fffaf0' : NOTAS[k % 5]; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1b1412'; g.font = '700 47px "Sofia Sans Extra Condensed", sans-serif'; renglones(g, (p.texto || nombreDe(p)).trim(), 34, 88, w - 64, 50, 6); if (p.autor) { g.font = '500 32px "Sofia Sans Extra Condensed", sans-serif'; g.fillText(p.autor, 34, h - 26); }
  envejecer(g, w, h, .09); g.restore();
}
/* La pared: pintura vieja en dos tonos, revoque a la vista y restos de afiches. Devuelve color y relieve. */
export function revoque() {
  const w = 2048, h = 930, [c, g] = lienzo(w, h), [r, b] = lienzo(w, h);
  g.fillStyle = '#7d4a43'; g.fillRect(0, 0, w, h); g.fillStyle = '#3f6266'; g.fillRect(0, h * .6, w, h);
  g.fillStyle = '#d9c9a8'; g.fillRect(0, h * .6 - 7, w, 12);
  b.fillStyle = '#9a9a9a'; b.fillRect(0, 0, w, h);
  const mancha = (x, y, R, f1, f2) => { const pts = [], f = [azar(6.28), azar(6.28), azar(6.28)]; for (let a = 0; a < 6.28; a += .07) { const o = R * (1 + .28 * Math.sin(a * 2 + f[0]) + .16 * Math.sin(a * 5 + f[1]) + .09 * Math.sin(a * 11 + f[2]) + azar(.07, -.07)); pts.push([x + Math.cos(a) * o * 1.4, y + Math.sin(a) * o]); } for (const [q, f] of [[g, f1], [b, f2]]) { q.fillStyle = f; q.beginPath(); pts.forEach((p) => q.lineTo(...p)); q.fill(); } };
  for (let k = 0; k < 30; k++) { const x = azar(w), y = azar(h), R = azar(62, 10); mancha(x, y, R, '#a89a8b', '#5c5c5c'); if (R > 34) mancha(x, y, R * .55, '#8a5a45', '#3c3c3c'); }
  const COL = ['#ff4d8d', '#ffcf1a', '#1f3bdb', '#f3efe6', '#ff6a3d', '#0f8a58'];
  const RESTOS = ['LA', '22 HS', 'NO', 'HOY', 'VOS', 'SÍ', '8', 'RÍO'];
  for (let k = 0; k < 26; k++) {
    const W = azar(250, 90), H = azar(210, 70), m = azar(4) | 0; g.save(); g.translate(k / 26 * w + azar(40, -40), azar(h * .86, h * .06)); g.rotate(azar(.24, -.24));
    roto(g, W, H, 2, 26); g.fillStyle = '#ddd3c0'; g.fill(); roto(g, W, H, 9, 30); g.clip(); g.fillStyle = COL[k % 6]; g.fillRect(0, 0, W, H);
    if (m) { g.font = '400 ' + H * .95 + 'px "Alfa Slab One", serif'; g.fillStyle = k % 6 === 3 ? '#1b1412' : m > 2 ? '#f3efe6' : '#1b1412'; g.fillText(RESTOS[k % 8], -azar(40), H * .85); }
    g.fillStyle = 'rgba(40,24,20,.28)'; g.fillRect(0, 0, W, H); g.restore();
  }
  g.globalAlpha = .5; for (let k = 0; k < 60; k++) { g.fillStyle = 'rgba(20,12,10,.35)'; g.fillRect(azar(w), azar(h * .8), azar(4, 1), azar(230, 40)); } g.globalAlpha = 1;
  b.strokeStyle = '#2b2b2b'; b.lineWidth = 2; g.strokeStyle = '#2a1c18'; g.lineWidth = 1.6;
  for (let k = 0; k < 16; k++) { let x = azar(w), y = azar(h); for (const q of [g, b]) { q.beginPath(); q.moveTo(x, y); } for (let s = 0; s < 22; s++) { x += azar(22, -14); y += azar(20, -6); g.lineTo(x, y); b.lineTo(x, y); } g.stroke(); b.stroke(); }
  envejecer(g, w, h, .18, false);
  b.globalCompositeOperation = 'overlay'; b.fillStyle = b.createPattern(GRANO, 'repeat'); b.globalAlpha = .22; b.fillRect(0, 0, w, h); b.scale(3, 3); b.fillStyle = b.createPattern(GRANO, 'repeat'); b.fillRect(0, 0, w / 3, h / 3);
  return [c, r];
}

