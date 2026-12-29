# LauEnPalabras

Página personal de escritura de Lau (poemas, relatos, guiones). Hasta diez espacios, cada uno con su código. Costo cero.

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
- `src/nube.js` y `src/respaldo.js`: una sola nube privada para la web, el archivo de la compu y la versión de Claude. Cada aparato guarda una llave larga, que le da el servidor al entrar con el código. La llave nunca va en el código ni en el repositorio.
- En la nube gana lo más nuevo y queda una copia anterior por hora como mucho. Se ven en Historial de versiones.
- Fotos en la web: conector MCP "Fotos LauEnPalabras", función `fotos` de Supabase. La dirección lleva una llave: no publicarla.

## Celular
- Hasta 760 px: `#h-movil` (una barra sobre el teclado), `#m-nav` (navegación abajo) y todo lo demás en Más. Estilos en `src/nuevo.css`, lógica en `src/celular.js` y en `armarMovil`/`verMas` de `hoja.js`. Botones de 44 px o más. Con el teclado abierto tienen que quedar por lo menos 320 px de texto.
- Accesos del ícono: `?ir=idea|dictar|poema|foto|tiron&p=<id>`, los atiende `entrada`.

## Herramientas
- Verso: otras versiones en el atributo `caminos` del párrafo (`{i, l}`), panel `pintarVerso` en `hoja.js`. Rimas y partes de canción: `Rimas` y `Marcas` en `complementos.js`.
- Lo borrado pasa solo al cajón (piezas de tipo `Recorte`) al cerrar la hoja.
- `src/taller.js`, `taller2.js`, `fotos.js`: las mesas. Lau eligió quedarse solo con tijera, afiche, sin frenar, revelar, obsesiones, cajón y fanzine: no sumar otras sin preguntarle. `src/voz.js`: dictado, grabación y texto desde audio. `src/cine.js`: desglose, planos, clima y locaciones; se guarda en `p.rodaje` y nunca toca el guion.
- `mirar` en `ia.js` manda fotos o audio a la IA. No anda en la versión de Claude.
- La pared cambia con la hora y llueve algunos días: `clima` y `visitar` en `pared.js`.

## Espacios
- `src/espacio.js` (entrada y Ajustes) y `supabase/functions/espacios`. El código corto se cambia por una llave larga por aparato; en la base quedan solo huellas. Ocho intentos cada 15 minutos por conexión, con tope general.
- Lo de Lau sigue en `notas` y `copias`. Los demás, en `notas_de` y `copias_de`, siempre filtrados por espacio. En el navegador cada espacio tiene su base (`BASE` en `datos.js`).
- `modelo` es la cuenta de muestra: Mara, inventada, en `src/modelo.txt`. Se carga sola y se repone desde Ajustes. Su código no va escrito acá.
- Claves de la IA y Telegram: solo desde el espacio de Lau.

## PDF con diseño
- `src/bajada.js`: pdf-lib con las letras de `src/letras`. Seis diseños en `DISENOS`. La vista previa dibuja el mismo PDF que se baja. Siempre va el texto completo.

## Avisos
- `supabase/functions/avisos`: Telegram (webhook con secreto, solo el chat de Lau) y el tirón por día. El aviso viaja vacío: el verso lo elige `public/tiron.js` en el teléfono. Lo dispara `pg_cron` cada 5 minutos con `private.tirar()`.

## Pendiente
- IA: en la inspiración y cuando Lau le pide algo puntual. Nunca cambia un texto sola: siempre toca él “Cambiar”.
- LanguageTool: su API pública no admite pedidos automáticos. Se usa solo con botón y aviso.
