# 030 · Vista 3D como datos para las láminas (PDF y DXF)
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/vista3d.test.js
Depende de: 028 (integrada). Corre en paralelo con la 031: no comparten archivos. Las láminas (032 y 033) la usan después.

Pruebas: `codex/tareas/030.pruebas.sh`

## Objetivo
El usuario pidió: **todos los planos deben tener la vista 3D, una planta, al menos dos cortes (longitudinal y los
transversales necesarios), y la altura de los muros clara**.

Hoy la vista 3D solo existe como texto SVG para la pantalla y las memorias. Para ponerla en una lámina A3, y sobre todo en el
DXF, `planos.js` necesita la geometría ya proyectada, no un SVG. Esta tarea agrega esa salida **sin duplicar** el motor: la
proyección, el orden por profundidad, el sombreado y el encaje siguen en `escena`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/vista3d.js`: `escena`, `isometrica`, `sombrear`, `flechaFlujo` y todas las `vista3d…`;
- `test/vista3d.test.js`;
- `src/draw/planos.js`: `vista`, `componer` y el formato de `trazos` (`{ puntos, capa, trazo, relleno }`) y de `rotulos`,
  para que los datos que devuelvas se puedan convertir sin cálculo extra.

## Qué implementar
1. **`escenaDatos(caras, opciones)`.** Hace todo lo que hace hoy `escena` hasta el encaje, y devuelve datos en lugar de
   texto:
   ```js
   { ancho, alto,
     poligonos: [{ puntos: [[u, v], …], relleno, trazo, opacidad, guiones }],
     rotulos: [{ p: [u, v], texto }],
     flecha: { puntos: [[u, v], …], rotulo: { p, texto } } | null }
   ```
   - Los puntos están en unidades de la ventana `ancho × alto`, con `v` hacia abajo.
   - `relleno` es el color ya sombreado.
   - El orden de `poligonos` es el de dibujo (de atrás hacia adelante).
2. **`escena` se reescribe** como `svg(escenaDatos(caras, opciones))`. El SVG que sale debe ser **idéntico** al de hoy:
   compáralo en la prueba con el de la versión anterior para los 6 casos de tomas y rápidas, un canal, un resalto, un remanso y
   un aforo.
3. **Cada `vista3d…`** (`vista3dCanal`, `vista3dResalto`, `vista3dRemanso`, `vista3dAforo`, `vista3dToma`,
   `vista3dRapida`) acepta `opciones.datos === true` y entonces devuelve el objeto de `escenaDatos` en lugar del SVG. No
   cambies las firmas ni lo que devuelven sin esa opción.
4. **Exporta `escenaDatos`.**

## Pruebas (`test/vista3d.test.js`)
- El SVG sin la opción `datos` es idéntico al de antes para los casos del punto 2. Guarda el de antes como texto esperado o
  compáralo con un hash calculado antes del cambio.
- Con `datos: true`, para cada `vista3d…`:
  - al menos 6 polígonos;
  - todos los puntos son finitos y caen dentro de `[0, ancho] × [0, alto]`;
  - la flecha existe donde hoy existe la flecha `flujo`.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `planos.js`, `src/calc/`, `src/ui/` y las memorias.
- No agregar dependencias.
