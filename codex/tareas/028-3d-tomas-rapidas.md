# 028 · Vistas 3D de obras de toma y rápidas, y en sus memorias
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/draw/memoriaToma.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/test/vista3d.test.js
Depende de: 025 y 026 (integradas). Corre en paralelo con la 027: no comparten archivos. La 029 (pantallas) va después.

Pruebas: `codex/tareas/028.pruebas.sh`

## Objetivo
El usuario pidió tener presentes las vistas 3D. Esta tarea agrega `vista3dToma(r, opciones)` y `vista3dRapida(r, opciones)` al
motor isométrico SVG de `vista3d.js`, y pone la figura en las memorias de toma y rápida. Usa el mismo motor (`escena`, `cara`,
`extruir`), la paleta, los rótulos y la flecha `flujo` que las demás vistas. No agregues dependencias.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/vista3d.js`: el motor, `vista3dAforo`, `perfilCimacio`, `perfilCrestaAncha`, `perfilLateral` y
  `figuraIsometrica`;
- `src/calc/tomas.js` y `src/calc/rapidas.js`: los campos de los resultados;
- `src/draw/memoriaToma.js` y `memoriaRapida.js`: dónde va la figura (sección 3. Resultados);
- `codex/revisiones/020.md`: los defectos 3D ya corregidos (tubo, legibilidad y flecha). No los repitas.

## Qué implementar
### `vista3dToma(r)` por `r.tipo`
- **`lateral`:** tramo de río con el azud Creager extruido (perfil del motor) y el agua a H0 sobre la cresta; muro de la toma
  con la ventana y sus barrotes (a lo sumo 20 dibujados; si hay más, esquemáticos) y el canal saliendo con el ángulo α.
- **`tirolesa`:** azud transversal al río con la rejilla inclinada (barrotes) en la cresta y la galería colectora debajo
  saliendo hacia un costado, con el agua cayendo a través de la rejilla.
- **`galeria`:** bloque de suelo cortado con el dren (tubo o caja) y la superficie freática curva de Dupuit hacia los dos
  lados.

### `vista3dRapida(r)` por `r.tipo`
- **`rapida`:** canal rectangular inclinado con la superficie del agua según `perfil[].d`, la poza al pie con bloques y umbral
  (con la cantidad y la posición de `r.poza`) y el agua de la poza. Si la longitud lo exige, exageración vertical rotulada
  (`Esc. V = k × H`).
- **`escalonada`:** escalones extruidos al ancho b, con la lámina de agua (do o y90) siguiendo las narices de los escalones.
- **`caida`:** muro de caída, lámina vertiente y poza con el escalón final.

Cada vista lleva rótulos de las cotas principales y la flecha `flujo`.

### Memorias
Agrega `figuraIsometrica(vista3dToma(r))` y `figuraIsometrica(vista3dRapida(r))` en la sección 3 de cada memoria, con el pie
estándar. No cambies nada más de esas memorias.

## Pruebas (`test/vista3d.test.js`)
- Para los 6 casos de 025 y 026, el SVG:
  - contiene `<svg`, `viewBox` y al menos 6 polígonos;
  - contiene la flecha `flujo`;
  - no contiene `NaN`, `undefined`, `null` ni `Infinity`.
- La memoria de toma y la de rápida contienen `vista isométrica`.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `planos.js` (027) y `src/ui/` (029).
- No agregar dependencias.
