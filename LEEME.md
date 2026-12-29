# LauEnPalabras

Tu página para escribir. Todo se guarda en el aparato al instante y, si está conectado con tu llave privada, también en tu nube.

## Abrirla

Doble clic en `LauEnPalabras.html`. Usá siempre el mismo navegador (Chrome o Edge) y dejá `mis-textos.js` en la misma carpeta: trae los textos de tu Google Doc la primera vez.

Arriba a la derecha dice “Guardado en la nube” cuando está respaldado. Si dice “Sin respaldo: conectar”, tocá ahí y pegá tu link privado. Igual conviene bajar un respaldo completo cada tanto desde Organizar, Ajustes.

## Atajos

| Tecla | Qué hace |
| --- | --- |
| Ctrl+B, Ctrl+I, Ctrl+U | Negrita, cursiva, subrayado |
| Ctrl+Z, Ctrl+Y | Deshacer, rehacer |
| Ctrl+K | Poner un enlace (fuera de la hoja, buscar en todo) |
| Ctrl+Shift+K | Buscar en todo |
| Ctrl+Shift+I | Tirar una idea desde cualquier lado |
| Ctrl+F | Buscar y reemplazar en la hoja |
| Ctrl+S | Guardar una versión (el texto se guarda solo) |
| Ctrl+P | Imprimir o guardar en PDF |
| Ctrl+Shift+V | Pegar sin formato |
| `/` al empezar una línea | Insertar título, tabla, imagen, cita |
| `[[` | Enlazar otro texto |
| Escape dos veces | Volver a la pared |

En un guion, escribí `INT.` o `EXT.` para una escena y el personaje en mayúsculas. La hoja acomoda el resto.

## Cambiar el código

El código está en la carpeta `codigo`. Hace falta Node.js 22 o más nuevo. En PowerShell:

```powershell
cd "$HOME\Documents\LauEnPalabras\codigo"
npm install
npm run dev      # la abre en http://localhost:3000 mientras la cambiás
npm run probar   # pruebas de gramática, autocorrección y guion
npm run local    # arma dist-local\index.html, el archivo de doble clic
```

La dirección `localhost:3000` guarda sus textos aparte del archivo de doble clic.
