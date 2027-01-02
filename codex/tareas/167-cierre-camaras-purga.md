# 167 · Cierre de las cámaras de purga: planos legibles y dos reglas de cálculo
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/calc/camarasPurga.js, apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-agua/tools/casos_agua.js
Depende de: 166 (no integrada: se parte de su rama).
Pruebas: `codex/tareas/167.pruebas.sh`

## Antes de empezar

`git fetch origin codex/166-camaras-purga-agua && git checkout FETCH_HEAD -- apps/frava-agua`. El vaciado, la memoria y la conexión con la aducción de la 166 están bien: no los rehagas. Lee `codex/ESTANDAR-ENTREGABLES.md`, `src/draw/{planoPurga,modeloPurga,planosAgua,laminaCamara,vista3dAgua,vista3dCamara}.js` y mira cómo se ve la lámina de la cámara rompe-presión.

## Cálculo

1. **Holgura bajo el tubo.** La 166 pedía `De/2 + 0,15` para los dos tipos, y eso contradecía la cámara de referencia (eje a 0,20 m con DE 160): fue un error de la especificación. La regla es `De/2 + 0,10` en aire y `De/2 + 0,15` en lodos, sin excepciones. Quita el caso especial de `De === .16` y su aviso.
2. **Válvulas de corte.** Las distancias de corte y su aviso salen solo cuando el tiempo pasa de 30 min aun con el diámetro D. Hoy también salen por velocidad, con el largo completo del ramal, y no ayudan. Si solo falla la velocidad, queda el incumplimiento.
3. **Altura del equipo.** Sin dato, la memoria no dice «0.0000 m · Criterio del proyectista»: dice «Por confirmar con el catálogo». En la cámara de aire agrega la nota «Confirma con el catálogo que la válvula de cierre y la ventosa caben en la altura interior». La fila «Cámara» dice «VA-01 · Purga de aire» o «VP-01 · Purga de lodos». Un `De` no escrito lleva en «Fuente» «Igual al diámetro interior».

## Lámina A3 y DXF

La lámina actual dibuja la cámara a 1:50 en una esquina de cada recuadro: no sirve para construir.

4. **Escala.** Usa la mayor escala normalizada que entre en los recuadros, 1:20 o 1:25 en las cámaras habituales. La descarga de lodos va cortada con línea de rotura y su longitud acotada; no debe obligar a reducir la escala.
5. **Corte A-A.** Hormigón achurado, hormigón pobre con otro tramado y línea de terreno. Niveles con su marca y su valor en Terreno, Eje, Piso y, en lodos, Boca de salida; hoy están en un renglón debajo.
6. **Cotas.** En corte: altura interior, tapa, losa, hormigón pobre, eje sobre piso, recubrimiento y ventilación sobre el terreno. En planta: interior, muros, exterior y boca de la tapa.
7. **Llamadas.** Números en círculo sobre cada accesorio, en planta y corte, que coincidan con una columna «N.º» del cuadro de accesorios. El cuadro incluye el tubo de ventilación con su diámetro (no menor que el de la válvula) y el texto «Esc. 1:50» debajo del cuadro desaparece.
8. **Títulos.** «PLANTA» y «CORTE A-A» no tocan la línea del encabezado. Queda un solo título, «CUADRO DE CANTIDADES», sin «CUADRO DE DATOS HIDRÁULICOS» encima.
9. **Isometría y 3D.** Hoy la tapa oculta la ventosa y la compuerta. Muestra la cubierta levantada o cortada para que se vean todas las piezas, con la ventosa y la válvula reconocibles.

Las láminas de Tanque, Cámara rompe-presión y las demás no cambian.

## Pruebas nuevas

- Holgura de los dos tipos con De 0,1016, 0,16 y 0,40.
- Un caso que falla solo por velocidad, sin distancias de corte.
- Lámina de los dos tipos con D de 76,2, 152,4 y 254 mm: escala no menor que 1:25, o la mayor que entra; textos dentro del marco y sin superposición; cada número del cuadro aparece en planta o corte; niveles y cotas pedidos con su valor.
- DXF: mismas cotas y llamadas, y capas de achurado.

## Fuera de alcance

Los demás archivos de `src/calc/`, `tools/validar_*.py`, las demás apps, dependencias y `web/`.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/167.pruebas.sh` termina con código 0. Pega su salida.
