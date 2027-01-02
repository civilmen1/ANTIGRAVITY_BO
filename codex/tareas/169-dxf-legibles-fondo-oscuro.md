# 169 · DXF legibles sobre fondo oscuro y sobre papel
Agente: codex
Archivos: apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-*/src/draw/, apps/frava-*/test/
Depende de: 168 (integrada).
Pruebas: `codex/tareas/169.pruebas.sh`

## Problema

En AutoCAD el espacio modelo tiene fondo oscuro. Los textos, cotas y contornos de los DXF salen casi negros y no se leen: `plantilla_dxf.py` pone el true color `#0E1B26` a cada capa y ese color no se adapta al fondo. `tools/validar_color_dxf.py` lo mide: hoy fallan 158 de 159 archivos en las nueve apps con planos. Lee ese validador y `tools/captura_dxf.js`; no los cambies.

## Qué hacer

1. **Capas.** En `plantilla_dxf.py`, las capas cuya tinta es la oscura quedan en color 7 sin true color; AutoCAD lo muestra blanco sobre fondo oscuro y negro sobre papel. Incluye `C-ANNO-DIMS` y `C-TOPO-SLIP`, que hoy tienen color 1 bajo el true color: no deben salir rojas. Las capas con color propio (acero, agua, terreno) no cambian. Regenera `plantillaLamina.js` con el script.
2. **Entidades.** Una polilínea o un texto con tinta oscura se emite sin true color (por capa) en `dxfLamina.js` y donde las apps reescriban el DXF. Si el tono oscuro es una variante (`#243D4C`, por ejemplo), también.
3. **Sobre rellenos.** El color 7 sería blanco sobre un relleno claro y no se leería. Un texto o una línea que quede dentro de un relleno claro lleva tinta oscura explícita. Resuélvelo una vez en `dxfLamina.js`, con los rellenos de la vista y su orden de dibujo; no en cada plano. Los números dentro de círculos blancos son un caso.
4. **Capas sin declarar.** Pavimento usa `C-ROAD-RBAR` y `C-ROAD-JOIN` sin que existan en la tabla de capas. Decláralas con su grosor ISO y su color; el acero en rojo como `S-CONC-RBAR`.
5. **Cajetín y papel.** El cajetín, los cuadros y las notas siguen leyéndose sobre blanco. El bloque de la marca FRAVA conserva fondo oscuro y letra blanca.

Los PDF, SVG, vistas 3D y la geometría, textos, grosores y capas del DXF no cambian: solo el color.

## Pruebas nuevas

- La plantilla no tiene true color en capas de tinta oscura.
- Un texto fuera de relleno va sin true color; dentro de relleno claro, con tinta oscura; dentro de relleno oscuro, sin él.
- Todas las capas usadas por las apps están declaradas.
- La salida PDF/SVG de un caso por app es idéntica a la anterior.

## Fuera de alcance

`src/calc/`, `src/ui/`, `tools/` de la raíz, `tools/validar_*.py`, exportaciones que no son láminas (Civil 3D, Plant 3D, EPANET), dependencias y `web/`.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/169.pruebas.sh` termina con código 0. Pega su salida, con la línea de cada app de `validar_color_dxf.py`.
