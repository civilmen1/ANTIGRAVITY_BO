# 138 · FRAVA Columna: lámina, DXF y materiales de las columnas de acero y de madera
Agente: codex
Archivos: apps/frava-columna/ (salvo los tools/validar_*.py); solo para las tres capas nuevas: apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-agua/src/draw/planosAgua.js
Depende de: 134 (integrada).
Pruebas: `codex/tareas/138.pruebas.sh`

## Pedido del usuario

> «Columnas: tipos de secciones, madera y acero, solo con perfiles armados con material disponible en Bolivia.» «Recuerda el formato de 3D, la forma de
> presentar y la conexión con otros paquetes.»

La 134 dejó el cálculo y la memoria. Faltan la lámina A3, el DXF y la planilla de materiales.

## Antes de escribir código

- **Contrato:** `apps/frava-columna/tools/validar_planos_columna_axial.py`, de Claude, **no se modifica**. Su encabezado y las funciones `contorno`, `reparto`,
  `materiales` y `revisar_dxf` definen geometría, rótulos, planilla y los nueve casos. Ante una diferencia, manda el validador.
- Lee `planosColumna.js`, `acerosColumna.js`, `croquisAxial.js`, `pantallas/CalculoColumna.js` y `codex/ESTANDAR-ENTREGABLES.md`. **Reutiliza** el cajetín, el cuadro,
  la vista isométrica, `elegirEscala` y los botones de lámina.

## 1. Capas nuevas

`S-STEL` (0,70 mm), `S-STEL-BRAC` (0,35 mm) y `S-WOOD` (0,70 mm) en el generador de la plantilla común, y regenera la plantilla como en las tareas 098 y 104.
Nada más cambia en `frava-canal` ni en `frava-agua`.

## 2. Lámina de los tipos `acero-armada` y `madera`

- **Sección** a escala con esquinas vivas, tamaño real en el modelo, acotada, con el rótulo de cada pieza y la separación entre dorsos o caras.
- **Elevación** de la columna completa y en vertical. Con celosía, una por cara distinta, con cordones, placas extremas, todas las diagonales, el ángulo
  real `θ = 60.6°`, el paso y el largo de las barras. Si la escala no deja leer las cotas de un tramo, agrega un detalle a escala mayor; sus trazos van en
  capas de anotación para no duplicar las diagonales.
- **Vista isométrica** sombreada con `vista3d`: la sección real extruida, también las diagonales y las placas.
- **Cuadro** con los datos y resultados que pide el validador. Si no cumple, la lámina dice «No cumple» y qué control falla.
- **Notas:** norma o fuente y que APNB 1225004-1 es un anteproyecto; compresión axial centrada; el espesor de las placas, las soldaduras, los pernos y la placa base los
  define el proyectista; las diagonales se miden entre líneas de unión, sin los extremos para soldar; en madera, cargas de servicio y grupo de la especie por ensayo.
- Si alguna pared no cumple B4.1 no hay resistencia calculada: no se genera la lámina y se dice por qué. Igual si la altura no alcanza para las dos placas.
- `Placa extrema ≥ 250 mm` es el largo mínimo de E.6.2; se dibuja con ese largo.

## 3. Materiales

`src/draw/materialesAxial.js` escribe `<id>-materiales.csv` con las filas del validador. El reparto de diagonales vive en una sola función que usan la elevación, la vista
isométrica y la planilla. `tools/planos_columna.js` elige según `tipo`; los demás casos no cambian.

## 4. App

- Las pantallas de acero y de madera ofrecen lámina, DXF y materiales, con el campo «Altura de la columna» en metros. Empieza con `L` (o con la mayor longitud libre) y
  el usuario puede cambiarla.
- `menu.js`: el entregable de los dos pasa a `['Memoria', 'Lámina', 'DXF', 'CSV']`, con los nombres que ya usa la app.
- Sin desbordes a 360 px.

## Fuera de alcance

- Los números del motor y las memorias. Diseño de placas, soldaduras, pernos y placa base.
- `.github/`, `web/`, los validadores de Claude, `codex/fuentes/` y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/138.pruebas.sh` debe terminar con código 0.
