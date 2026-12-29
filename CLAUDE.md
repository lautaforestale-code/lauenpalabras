# LauEnPalabras

Página personal de escritura de Lau (poemas, relatos, guiones). Una sola persona, costo cero, todo local.

## Reglas
- Nada se publica ni se sube sin el sí de Lau.
- Sus textos (`mis-textos.js`) nunca entran al repositorio.
- Interfaz en español rioplatense con voseo. Sin guiones largos en los textos. Palabras simples.
- Nunca perder texto: guardado inmediato, versiones, papelera de 30 días, respaldo ZIP.
- Solo librerías gratis y abiertas. Ninguna clave en el navegador.
- Marco salvaje, hoja calma: la pared es llamativa, la hoja es tranquila.

## Capas
- `src/datos.js`: Dexie. Todo es una "pieza" con `tipo`.
- `src/hoja.js`, `nodos.js`, `complementos.js`: editor (Tiptap), paginado, corrector.
- `src/fountain.js`: guion en español. `src/gramatica.js`, `lexico.js`, `corrector.worker.js`: lengua.
- `src/exportar.js`: Word, PDF, Markdown, Fountain, FDX, ZIP.
- `src/pared.js`, `texturas.js`: pared 3D (three.js). `src/vistas.js`, `tablero.js`, `mapa.js`: organizar.
- `src/estilo.css`: diseño. Se puede rehacer sin tocar los textos.

## Comandos (PowerShell)
`npm run dev`, `npm run probar`, `npm run local` (un archivo para abrir con doble clic), `npm run build`.

## Inspiración
- `src/musa.js`: lee el texto y busca. Con Claude (`claude.use('sample')`) en la web; con un lector propio y archivos abiertos (Openverse, Wikimedia) en el archivo local.
- `src/ia.js`: elige quién piensa. En claude.ai, Claude. En la web y el archivo local, Gemini gratis por la función `supabase/functions/musa`, que guarda las claves en `ajustes_servidor` y busca en la web con Tavily (o Wikipedia si no hay clave). Las claves nunca llegan al navegador.
- Pedidos puntuales: `pedir` en `musa.js` y `pedidor` en `inspirar.js`. Sin IA conectada, la inspiración sigue andando con el lector propio.
- `src/inspirar.js`: la mesa de hilos. Grande en la vista Inspirarme, en columna al lado de la hoja.
- Regla: nunca escribe versos ni continúa el texto de Lau. Pregunta, muestra y propone ejercicios.

## Versión web
- `npm run web` arma `dist-web/index.html`. Vive como artifact privado en claude.ai (enlace guardado aparte). Nunca incluir `mis-textos.js`.
- `src/nube.js` y `src/respaldo.js`: una sola nube privada para la web, el archivo de la compu y la versión de Claude. Sin cuentas: cada aparato guarda una llave que llega en el link (`#llave=...`) o en `mis-textos.js`. La llave nunca va en el código ni en el repositorio.
- En la nube gana lo más nuevo y queda una copia anterior por hora como mucho. Se ven en Historial de versiones.
- Fotos en la web: conector MCP "Fotos LauEnPalabras", función `fotos` de Supabase. La dirección lleva una llave: no publicarla.

## Pendiente
- IA: en la inspiración y cuando Lau le pide algo puntual. Nunca cambia un texto sola: siempre toca él “Cambiar”.
- LanguageTool: su API pública no admite pedidos automáticos. Se usa solo con botón y aviso.
