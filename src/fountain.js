/* Fountain en español: clasifica cada línea de un guion. Regla de oro: el texto nunca se modifica. */
const ESCENA = /^(INT|EXT|EST|INT\.?\/EXT|EXT\.?\/INT|I\/E)[. ]/i;
const TRANS = /^(?:(CORTE|CORTA|FUNDIDO|FUNDE|DISOLVENCIA|DISUELVE|ENCADENADO|BARRIDO|CORTINILLA|TRANSICI[OÓ]N|SOBREIMPRESI[OÓ]N|FADE|CUT|DISSOLVE)\b[^a-záéíóúñü]*[:.]?|[^a-záéíóúñü]+ TO:)$/;
const mayus = (s) => { const t = s.replace(/\([^)]*\)/g, ''); return /\p{Lu}/u.test(t) && !/\p{Ll}/u.test(t); };
export function clasificar(lineas) {
  const r = []; let dialogo = false, bloque = false;
  for (let i = 0; i < lineas.length; i++) {
    const s = lineas[i].trim(), antes = (lineas[i - 1] ?? '').trim(), sig = (lineas[i + 1] ?? '').trim();
    if (bloque) { r.push('cementerio'); if (s.includes('*/')) bloque = false; continue; }
    if (!s) { r.push('vacia'); dialogo = false; continue; }
    if (s.startsWith('/*')) { r.push('cementerio'); bloque = !s.includes('*/'); continue; }
    if (/^===+$/.test(s)) { r.push('pagina'); continue; }
    if (/^#+ /.test(s)) { r.push('seccion'); continue; }
    if (/^= /.test(s)) { r.push('sinopsis'); continue; }
    if (/^\[\[.*\]\]$/.test(s)) { r.push('notaG'); continue; }
    if (dialogo) { r.push(/^\(.*\)$/.test(s) ? 'acotacion' : 'dialogo'); continue; }
    if (s[0] === '!') { r.push('accion'); continue; }
    if (s[0] === '>' && s.endsWith('<')) { r.push('centrado'); continue; }
    if (s[0] === '>') { r.push('transicion'); continue; }
    if ((s[0] === '.' && s[1] !== '.') || (ESCENA.test(s) && !antes)) { r.push('escena'); continue; }
    if (!antes && !sig && TRANS.test(s)) { r.push('transicion'); continue; }
    if (s[0] === '@' || (!antes && sig && mayus(s) && s.length < 60 && !/[:!?]$/.test(s))) { r.push('personaje'); dialogo = true; continue; }
    r.push('accion');
  }
  return r;
}
export const limpiarLinea = (s, t) => { const x = s.trim(); return t === 'escena' ? x.replace(/^\.(?!\.)/, '').toUpperCase() : t === 'personaje' ? x.replace(/^@/, '').replace(/\s*\^$/, '') : t === 'transicion' ? x.replace(/^>\s*/, '') : t === 'centrado' ? x.replace(/^>\s*|\s*<$/g, '') : t === 'accion' ? s.replace(/^!/, '') : x; };
export const nombrePersonaje = (s) => limpiarLinea(s, 'personaje').replace(/\s*\([^)]*\)/g, '').trim();
export function analizar(texto) {
  const ls = texto.split('\n'), ts = clasificar(ls), escenas = [], pers = new Map();
  ts.forEach((t, i) => {
    if (t === 'escena') escenas.push({ i, titulo: limpiarLinea(ls[i], t), n: escenas.length + 1, sinopsis: '', personajes: new Set() });
    if (t === 'sinopsis' && escenas.length) escenas.at(-1).sinopsis = ls[i].replace(/^=\s*/, '');
    if (t === 'personaje') { const n = nombrePersonaje(ls[i]); if (!pers.has(n)) pers.set(n, { nombre: n, dialogos: 0, escenas: new Set() }); const q = pers.get(n); q.dialogos++; if (escenas.length) { q.escenas.add(escenas.length); escenas.at(-1).personajes.add(n); } }
  });
  return { lineas: ls, tipos: ts, escenas, personajes: [...pers.values()].sort((a, b) => b.dialogos - a.dialogos) };
}
/* Final Draft (.fdx) */
const XT = { escena: 'Scene Heading', accion: 'Action', personaje: 'Character', acotacion: 'Parenthetical', dialogo: 'Dialogue', transicion: 'Transition', centrado: 'Action' };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function aFdx(texto) { const { lineas, tipos } = analizar(texto); return '<?xml version="1.0" encoding="UTF-8" standalone="no" ?>\n<FinalDraft DocumentType="Script" Template="No" Version="1">\n<Content>\n' + lineas.map((l, i) => (XT[tipos[i]] ? `<Paragraph Type="${XT[tipos[i]]}"${tipos[i] === 'centrado' ? ' Alignment="Center"' : ''}><Text>${esc(limpiarLinea(l, tipos[i]))}</Text></Paragraph>` : '')).filter(Boolean).join('\n') + '\n</Content>\n</FinalDraft>\n'; }
export function deFdx(xml) {
  const d = new DOMParser().parseFromString(xml, 'text/xml'); if (d.querySelector('parsererror') || !d.querySelector('FinalDraft')) throw new Error('No parece un archivo de Final Draft.');
  let r = '', ant = '';
  for (const p of d.querySelectorAll('Content > Paragraph')) {
    const t = p.getAttribute('Type'), s = [...p.querySelectorAll(':scope > Text')].map((x) => x.textContent).join('').trim(); if (!s) continue;
    const pega = ['Dialogue', 'Parenthetical'].includes(t) && ['Character', 'Dialogue', 'Parenthetical'].includes(ant);
    let l = s; if (t === 'Scene Heading') l = ESCENA.test(s) ? s.toUpperCase() : '.' + s.toUpperCase(); else if (t === 'Character') l = mayus(s) ? s : '@' + s; else if (t === 'Transition') l = TRANS.test(s) ? s : '> ' + s; else if (t === 'Parenthetical' && !s.startsWith('(')) l = `(${s})`; else if (t === 'Action' && mayus(s)) l = '!' + s;
    r += (r ? (pega ? '\n' : '\n\n') : '') + l; ant = t;
  }
  return r;
}
