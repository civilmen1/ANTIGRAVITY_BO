# 124 · FRAVA Columna versión 2: lámina y planilla de aceros de la columna circular
Agente: codex
Archivos: apps/frava-columna/src/draw/planosColumna.js, apps/frava-columna/src/draw/acerosColumna.js, apps/frava-columna/src/ui/pantallas/ (sólo las que ofrecen la lámina), apps/frava-columna/test/planosColumna.test.js
Depende de: 104, 117 y 118 (integradas).
Pruebas: `codex/tareas/124.pruebas.sh`

## Pedido del usuario

> «Columnas: tipos de secciones.» · «Recuerda el formato de 3D, la forma de presentar y la conexión con otros
> paquetes.»

La 117 y la 118 dejaron el cálculo y las memorias de la sección circular. La lámina y la planilla de aceros siguen
dibujando sólo la sección rectangular.

## Antes de escribir código

- Lee `apps/frava-columna/tools/validar_planos_columna_v2.py` (de Claude, **no se modifica**): geometría exacta,
  rótulos, planilla y los cuatro casos. El contrato de `tools/planos_columna.js` no cambia.
- Lee `apps/frava-columna/src/draw/planosColumna.js` y `acerosColumna.js`. **Reutiliza** el diagrama de
  interacción, el cuadro, el cajetín y la isométrica; sólo cambia lo que depende de la forma de la sección.

## Lámina con `datos.seccion = "circular"`

**Ventana «SECCIÓN»:**
- Contorno: `CIRCLE` en `S-CONC`, radio D/2.
- Refuerzo transversal: `CIRCLE` concéntrico en `S-CONC-RBAR`, radio D/2 − recubrimiento (cara exterior).
- Barras: un `CIRCLE` del diámetro real por barra en `S-CONC-RBAR`, con el centro a D/2 − recubrimiento − Ø
  transversal − Ø/2 del eje, a ángulos iguales y con la primera barra arriba, sobre el eje vertical (la convención
  del motor).
- Cota del diámetro con el texto `D = 0.50` (metros, dos decimales), rótulo `8 Ø20` y el del refuerzo transversal:
  `Espiral Ø10 paso 60 mm` o `Estribos circulares Ø10 c/300 mm` (el valor es `separacionEstribos` del caso).
- Con espiral, la nota «Anclaje de la espiral: 1,5 vueltas adicionales en cada extremo (C.7.10.4.4)».

**Diagrama de interacción** y **vista isométrica** (un cilindro con `vista3d`): como en la rectangular, con el
resultado del motor para la sección circular.

## Planilla de aceros (`<id>-aceros.csv`, mismas columnas)

- `Longitudinal`: `barras` piezas rectas de la altura.
- Con estribos: `Estribo`, ⌊altura/separación⌋ + 1 piezas de longitud π·(D − 2·recubrimiento − Ø transversal), por
  el eje de la barra, sin traslapo ni ganchos.
- Con espiral: `Espiral`, 1 pieza de longitud (altura/paso + 3)·√((π·Dc)² + paso²), con Dc = D − 2·recubrimiento −
  Ø transversal; las 3 vueltas son el anclaje de C.7.10.4.4.
- Fila `Total` como hoy.

## App

Las pantallas del diagrama y de la verificación ofrecen la lámina, el DXF y la planilla también cuando la sección
es circular (si hoy los ocultan en ese caso, vuelven a mostrarse).

## Fuera de alcance

- Los números del motor y las memorias. Traslapos, ganchos y longitudes comerciales de barra.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/124.pruebas.sh` debe terminar con código 0.
