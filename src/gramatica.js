/* Gramática que corre en tu compu. Pocas reglas y seguras: mejor callar que marcar de más.
   Cada regla: [expresión, mensaje, reemplazos(m), grupo marcado, solo fuera de poemas] */
const con = (...x) => () => x, W = '[\\p{L}]+';
const R = (s, f = 'giu') => new RegExp(s.replaceAll('<', '(?<![\\p{L}])').replaceAll('>', '(?![\\p{L}])'), f);
const ACENTO = { que: 'qué', como: 'cómo', donde: 'dónde', adonde: 'adónde', cuando: 'cuándo', quien: 'quién', quienes: 'quiénes', cual: 'cuál', cuales: 'cuáles', cuanto: 'cuánto', cuanta: 'cuánta', cuantos: 'cuántos', cuantas: 'cuántas' };
const M = (m, t) => (/^\p{Lu}/u.test(m) ? t[0].toUpperCase() + t.slice(1) : t);
const S_FIJA = /^(crisis|tesis|dosis|síntesis|análisis|hipótesis|génesis|caries|lunes|martes|miércoles|jueves|viernes|paraguas|cumpleaños|tocadiscos|rascacielos|cosmos|caos|virus|pies|dos|tres|seis|través|menos|más|entonces|antes|después|chasis|oasis|énfasis|éxtasis|apocalipsis|metamorfosis|atlas|ellas|ellos|demás|mes|país|interés|francés|inglés|portugués|estrés|gas|dios|adiós|autobús|ómnibus|campus|versus|jamás|detrás|atrás|compás|quizás|nos|les|los|las|es|ves|das|vas)$/i;
export const REGLAS = [
  [R('<(he|has|ha|hemos|han|había|habían|haya|hayan|habías|habré|hubiera)\\s+(echo)>'), 'De “hacer” va con h.', con('hecho'), 2],
  [R('<(hecho)\\s+de\\s+menos>'), '“Echar de menos” va sin h.', con('echo'), 1],
  [R('<(haber)\\s+(?:si|qué|que|cuándo|cómo|quién|cuánto)>'), 'Para expresar expectativa es “a ver”.', (m) => [M(m[1], 'a ver')], 1],
  [R('<(hubieron|habían|habrán|habrían)\\s+(?:muchos|muchas|varios|varias|algunos|algunas|pocos|pocas|tantos|tantas|dos|tres|cuatro|cinco|días|noches|personas|cosas)>'), '“Haber” impersonal va en singular.', (m) => [M(m[1], { hubieron: 'hubo', habían: 'había', habrán: 'habrá', habrían: 'habría' }[m[1].toLowerCase()])], 1],
  [R('<(?:que|me|te|se|nos|le|ojalá)\\s+(valla|vallan|vallas)>'), 'Del verbo “ir” es con y.', (m) => [m[1].toLowerCase().replace('valla', 'vaya')], 1],
  [R('<(\\p{L}+(?:a|i)stes)>'), 'La segunda persona del pasado no lleva s final.', (m) => [m[1].slice(0, -1)], 1, false, (m) => /^(tristes|chistes|contrastes|desgastes|embistes|quistes|alpistes|despistes|existes|insistes|resistes|consistes|asistes|desistes|vistes|revistes|gastes|bastes|aplastes|arrastres|envistes|partes|celestes)$/i.test(m[1])],
  [R('<(?:mucho|muchos|muchas|mucha|nada|nadie|algo|poco|no|cada vez|aun|aún|una vez|nunca|lo|el|la|los|las|quiero|es|son)\\s+(mas)>'), 'Con sentido de cantidad lleva tilde.', con('más'), 1],
  [R('<(mas)\\s+(?:que|de|allá|acá|grande|chico|fuerte|lejos|cerca|tarde|temprano|bien|o menos|y más)>'), 'Con sentido de cantidad lleva tilde.', (m) => [M(m[1], 'más')], 1],
  [R('(?:^|[.,;:¿¡]\\s*|\\bque\\s+|\\by\\s+)(el)\\s+(?:es|era|fue|dijo|tiene|tenía|está|estaba|sabe|sabía|quiere|quería|puede|podía|hizo|hace|vino|viene|va|iba|me|te|se|nos|le|lo|no)>'), 'Si es la persona, “él” lleva tilde.', (m) => [M(m[1], 'él')], 1],
  [R('<a\\s+(mi)\\s+(?:me|no|nadie|también|tampoco)>'), 'Pronombre: lleva tilde.', con('mí'), 1],
  [R('<(?:para|de|por|sin|hacia|sobre|en|contra)\\s+(mi)(?=\\s*(?:[.,;:!?…]|$))'), 'Pronombre: lleva tilde.', con('mí'), 1],
  [R('<(?:no|yo|ya)\\s+(se)\\s+(?:que|qué|si|cómo|como|dónde|donde|nada|cuándo|cuando|quién|quien|por|bien|lo que|cuál)>'), 'Del verbo “saber” lleva tilde.', con('sé'), 1],
  [R('(?:^|[.!?…]\\s+)(si)(?=\\s*[,.!…])'), 'Afirmación: lleva tilde.', (m) => [M(m[1], 'sí')], 1],
  [R('¿\\s*(?:(?:a|de|en|con|por|para|y|pero|desde|hasta)\\s+)?(que|como|donde|adonde|cuando|quien|quienes|cual|cuales|cuanto|cuanta|cuantos|cuantas)>'), 'En una pregunta lleva tilde.', (m) => [M(m[1], ACENTO[m[1].toLowerCase()])], 1, false, (m, t) => /^como\s+(si|para)\b/i.test(t.slice(m.index + m[0].length - 4))],
  [R('¡\\s*(que|como|cuanto|cuanta|cuantos|cuantas)>'), 'En una exclamación lleva tilde.', (m) => [M(m[1], ACENTO[m[1].toLowerCase()])], 1, false, (m, t) => /^que\s+(te|se|me|nos|vuelva|venga|viva|vivan)\b/i.test(t.slice(m.index + m[0].length - 3))],
  [R('<(está)\\s+(?:vez|noche|tarde|mañana|semana|historia|casa|canción|calle|ciudad|vida|gente)>'), 'Delante de un sustantivo es “esta”, sin tilde.', (m) => [M(m[1], 'esta')], 1],
  [R('<(ay)\\s+(?:que|un|una|unos|unas|muchos|muchas|mucho|mucha|algo|gente|alguien|días|veces|cosas)>'), 'Del verbo “haber” es “hay”.', (m) => [M(m[1], 'hay')], 1],
  [R('<(hay)\\s+(?:está|están|estaba|viene|vienen|va|van|voy|vamos)>'), 'Si es un lugar, es “ahí”.', (m) => [M(m[1], 'ahí')], 1],
  [R('<(asta)\\s+(?:que|el|la|los|las|ahora|mañana|luego|acá|siempre|donde|cuando)>'), 'La preposición va con h.', (m) => [M(m[1], 'hasta')], 1],
  [R('<(iva|ivan|ivas|ívamos)>'), 'Del verbo “ir” va con b.', (m) => [m[1].toLowerCase().replace('v', 'b')], 1],
  [R('<(pienso|creo|opino|dijo|dice|dijeron|parece|supongo|imagino|espero|considero|pensé|creía)\\s+(de)\\s+que>'), 'Sobra “de”.', con(''), 2],
  [R('<(?:me|te|se|nos)\\s+(?:di|dio|diste|dimos|doy|da|das|dieron)\\s+(cuenta)\\s+que>'), 'Es “darse cuenta de que”.', con('cuenta de'), 1],
  [R('<(?:estoy|está|estás|estaba|estamos)\\s+(segur[oa]s?|convencid[oa]s?)\\s+que>'), 'Falta “de”: “seguro de que”.', (m) => [m[1] + ' de'], 1],
  [R('<(a\\s+el)>(?=\\s+\\p{Ll})'), 'Se contrae.', con('al'), 1, false, (m, t) => /^\s+(le|lo|se|no|me|te|también|tampoco|solo|mismo|que)\b/i.test(t.slice(m.index + m[0].length))],
  [R('<(de\\s+el)>(?=\\s+\\p{Ll})'), 'Se contrae.', con('del'), 1, false, (m, t) => /^\s+(le|lo|se|no|me|te|también|tampoco|solo|mismo|que)\b/i.test(t.slice(m.index + m[0].length))],
  [R('<(el|un|este|ese)\\s+\\p{L}+(?:ción|sión|dad|tad|tud)>'), 'No concuerda: el sustantivo es femenino.', (m) => [M(m[1], { el: 'la', un: 'una', este: 'esta', ese: 'esa' }[m[1].toLowerCase()])], 1, false, (m) => /\s(abad|ataúd|laúd|alud|talud)$/i.test(m[0])],
  [R('<(la|una|esta|esa)\\s+(?:problema|sistema|tema|clima|idioma|programa|drama|poema|mapa|planeta|día|sofá|fantasma|esquema|dilema|trauma|síntoma)>'), 'No concuerda: el sustantivo es masculino.', (m) => [M(m[1], { la: 'el', una: 'un', esta: 'este', esa: 'ese' }[m[1].toLowerCase()])], 1],
  [R('<(?:de|en|con|por|sobre|entre|hacia|desde|bajo|contra)\\s+(la|una|esta|esa)\\s+(\\p{L}+[aeo]s)>'), 'No concuerda en número.', (m) => [{ la: 'las', una: 'unas', esta: 'estas', esa: 'esas' }[m[1].toLowerCase()]], 1, false, (m) => S_FIJA.test(m[2])],
  [R('<(?:de|en|con|por|sobre|entre|hacia|desde|bajo|contra)\\s+(las|unas|estas|esas|los|unos|estos|esos)\\s+(\\p{Ll}+[aeo])>'), 'No concuerda en número.', (m) => [{ las: 'la', unas: 'una', estas: 'esta', esas: 'esa', los: 'el', unos: 'un', estos: 'este', esos: 'ese' }[m[1].toLowerCase()]], 1, false, (m) => /^(que|de|cuatro|cinco|siete|ocho|nueve|once|doce|trece|catorce|quince|veinte|treinta|cuarenta|cincuenta|cada|sobre|entre|donde|cuando|como|para|cero|uno|hace)$/i.test(m[2])],
  [R('<(sobretodo)>(?!\\s+(?:gris|negro|largo|viejo|puesto))'), 'Con sentido de “especialmente” va separado.', (m) => [M(m[1], 'sobre todo')], 1],
  [R(`<(${W})(\\s+)\\1>`), 'Palabra repetida.', (m) => [m[1]], 0, true, (m) => /^(muy|no|sí|ya|casi|bien|poco|solo|tan|más|ja|je|nos|lo)$/i.test(m[1])],
  [/( +)(?=[,;:.!?…)»”](?!\.))/gu, 'Sobra un espacio.', con(''), 1, true],
  [/(?<=\S)( {2,})(?=\S)/gu, 'Hay espacios de más.', con(' '), 1, true],
  [/(,)(?=\p{L})/gu, 'Falta un espacio.', con(', '), 1, true]
];
export function revisar(t, poema) {
  const r = [];
  for (const [re, msg, op, g, prosa, salvo] of REGLAS) {
    if (prosa && poema) continue; re.lastIndex = 0;
    for (const m of t.matchAll(re)) { if (salvo?.(m, t)) continue; const i = m.index + (g ? m[0].indexOf(m[g], g === 1 ? 0 : m[0].indexOf(m[1]) + m[1].length) : 0); if (i < m.index) continue; r.push({ i, f: i + (g ? m[g] : m[0]).length, msg, op: op(m) }); }
  }
  if (!poema) for (const m of t.matchAll(/(?:^|(?<=[.!?…]\s+))([^¿?!¡.…]{2,140})\?/gu)) { const k = m.index + m[1].length - m[1].trimStart().length; const p = m[1].trim().match(/^\p{L}+/u)?.[0]; if (p) r.push({ i: k, f: k + p.length, msg: 'Falta abrir la pregunta con ¿.', op: ['¿' + p] }); }
  return r.sort((a, b) => a.i - b.i).filter((x, i, a) => !i || x.i >= a[i - 1].f);
}
