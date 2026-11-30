# Visor de credenciales

## Qué hace

Lector OCR de credenciales en el navegador. Muestra la cámara con dos recuadros arrastrables (`#roiID` y `#roiDorsal`) sobre el ID y el dorsal, reconoce ambos números con Tesseract.js, comprueba que el par exista en `equipos.json` y, si coincide, pregunta al usuario si quiere registrar la asistencia. Un registro repetido no se guarda dos veces: muestra un aviso de «asistencia ya tomada».

## Estado

- Rama activa al crear este archivo: `mejoras-visor-credenciales`, creada desde `main`.
- No hacer commit salvo que el usuario lo pida explícitamente.
- Los cambios de esta rama estaban sin commitear cuando se escribió este resumen.

## Archivos

- `camara2.html`: única página de entrada. Contiene el vídeo, los recuadros, las miniaturas, el modal de confirmación y el aviso flotante de duplicado.
- `css/estilos.css`: tema oscuro, estilos de los recuadros, modal y aviso. `#roiDorsal` está en `left: 159px; top: 167px`.
- `js/ocr.js`: worker de Tesseract (PSM 7 y whitelist de dígitos), `obtenerZona()` recorta y escala cada número a 160 px de alto, aplica gris con contraste 1,4, invierte solo si el brillo medio baja de `UMBRAL_INVERSION` (60), calcula el umbral de Otsu y añade 16 px de borde blanco. También implementa el arrastre de los recuadros.
- `js/detector.js`: extracción de ID y dorsal, votación de las últimas 5 lecturas, verificación contra `equipos.json`, asistencias en `localStorage` (`visor_asistencias`) y rechazos temporales en memoria.
- `js/camara.js`: orquestación: cámara, miniaturas, confianza del OCR, modal Confirmar/Negar, aviso de duplicado (visible mientras la credencial siga delante; se oculta 3 s después de retirarla) y ciclo de vida del stream.
- `equipos.json`: registros `{ id, dorsal, equipo }`. Entrada real conocida: `1619 / 12 / Leipzig`; las otras dos son de prueba.
- `prueba.html`: página sintética para probar Tesseract sin cámara.
- `tesseract.min.js`, `worker.min.js`, `tesseract-core*.wasm.js`, `eng.traineddata.gz`: assets locales de Tesseract.js.

## Decisiones

- Blanco/negro fijo con Otsu; se eliminó el botón para alternar a gris.
- Los dígitos de la credencial miden unos 0,5 cm de alto. La referencia original situaba el ID a 4 cm de la izquierda y 2 cm de arriba, y el dorsal centrado a 4 cm / 3 cm; ahora se ajusta visualmente con los recuadros arrastrables.
- Coincidencia = mismo `id` y mismo `dorsal` en una entrada del JSON.
- El duplicado se decide por la clave `id-dorsal`; se guarda la fecha y hora en ISO.
- Negar descarta esa lectura hasta que dejen de leerse ID o dorsal, o se detenga la cámara.
- Votación: se acepta el valor más repetido de las últimas 5 lecturas si aparece al menos 2 veces.

## Cómo probar

1. Ejecutar `python3 -m http.server` en la raíz del proyecto.
2. Abrir `http://localhost:8000/camara2.html`.
3. Colocar los recuadros sobre los números y comprobar `1619 / 12 / Leipzig`.
4. Para reiniciar las asistencias: `localStorage.removeItem('visor_asistencias')` en la consola y recargar.

## Pendientes o ajustes probables

- Calibrar `UMBRAL_INVERSION` y las posiciones de los recuadros según la iluminación real.
- Reemplazar las entradas de prueba de `equipos.json`.
- Posible exportación de las asistencias registradas.
