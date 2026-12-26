# 021 · Pulir los planos RH-01, RM-01 y AF-01 tras la revisión visual
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 017 (integrada). Corre en paralelo con la 020: no comparten archivos.

Pruebas: `codex/tareas/021.pruebas.sh`

## Objetivo
Claude revisó los PNG de `tools/validar_dxf.py` y los PDF de las 3 láminas nuevas. La lámina común, el cuadro, el
cajetín, las escalas y la auditoría están bien. Hay que corregir el dibujo de 4 defectos. **No** cambies los números
del cuadro, las escalas elegidas, la plantilla ni la lámina del canal (CR-01).

## Defectos y corrección (en el PDF y en el DXF por igual)
1. **RH-01, "CORTE EN y₂".** Hoy es un rectángulo vacío.
   - Dibuja la sección real del resalto: en rectangular, trapezoidal y triangular, con b y z; en circular, con D; en
     parabólica, con p;
   - agua hasta y₂ con relleno `aguaClara` y línea de superficie `agua`;
   - cotas de y₂ y del ancho (b o D) y el símbolo de nivel de agua;
   - misma escala que el perfil. Si no cabe, usa una escala propia, rotulada debajo (`Esc. 1:n`).
   - Reutiliza `geometria`/`anotarSeccion` de `seccion.js` si sirven con un objeto adaptado. Si no, usa `propiedades`;
     **no** copies las fórmulas de la sección.
2. **RM-01, estaciones.**
   - Hoy los rótulos `x -1280.39 / y 1.300 m` cuelgan de líneas inclinadas largas que se cruzan. Pon el rótulo **pegado
     debajo del fondo**, en cada estación, vertical o a 90°, sin líneas guía inclinadas.
   - Usa progresivas positivas desde aguas abajo: `0+000`, `0+305`, `0+613`… (km+m redondeado al metro), con el
     tirante debajo: `y = 2.20 m`.
   - Agrega al pie del perfil la leyenda `Progresivas desde la sección de control (aguas abajo)`.
3. **AF-01, compuerta.**
   - Hoy la superficie baja en diagonal **antes** de la compuerta, lo que es físicamente incorrecto. La superficie aguas
     arriba es **horizontal a y₁ hasta la cara de la compuerta**. El chorro sale por debajo del labio, a la altura a, y se
     contrae hasta `Cc·a` a una distancia de alrededor de `a/Cc` (rotulada `esquemático`).
   - Dibuja la hoja de la compuerta como rectángulo con espesor, desde a hasta por encima de y₁.
   - La cota `a` es vertical y está pegada al labio, sin línea guía inclinada.
4. **AF-01, vertederos y orificio.**
   - Dibuja el nivel de agua aguas arriba con su símbolo de nivel a la altura cresta + h.
   - Cota vertical de h entre la cresta y la superficie.
   - En la elevación de la placa Francis, la lámina vertiente se ve como banda de agua sobre la cresta, de ancho L (o
     L′ con contracciones).
   - En el Thomson, el agua llena la V hasta h.
   - En el orificio, el nivel queda a h sobre el centro.

## Pruebas
- `test/planos.test.js`:
  - RM-01 contiene `0+000` y no contiene `x -`;
  - RH-01 contiene la cota `y₂` dentro del corte y un polígono de agua en el corte. Compruébalo con un id o clase
    `corte-agua`;
  - AF-01 compuerta: la superficie aguas arriba es horizontal. Las dos primeras coordenadas de la polilínea con id o clase
    `superficie-arriba` tienen la misma y.
- `tools/validar_dxf.py`: agrega los casos de compuerta y Thomson. Revisa los PNG: sin textos encimados y nada fuera del
  marco.
- Las pruebas existentes pasan sin cambiar tolerancias.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `laminaA3.js`, `seccion.js`, `dxfLamina.js`, la plantilla, `vista3d.js`, `App.js` y `src/ui/`. No agregar dependencias.
