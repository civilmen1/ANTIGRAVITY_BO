# 127 · FRAVA Zapata versión 2: lámina y planilla de aceros de la zapata combinada y del cabezal de pilotes
Agente: codex
Archivos: apps/frava-zapata/src/draw/planosZapata.js, apps/frava-zapata/src/draw/planoCombinada.js (nuevo), apps/frava-zapata/src/draw/planoCabezal.js (nuevo), apps/frava-zapata/src/draw/acerosZapata.js, apps/frava-zapata/tools/planos_zapata.js, apps/frava-zapata/src/ui/pantallas/ (las de las dos obras), apps/frava-zapata/src/ui/menu.js, apps/frava-zapata/test/planosZapataV2.test.js (nuevo)
Depende de: 101, 115 y 116 (integradas).
Pruebas: `codex/tareas/127.pruebas.sh`

## Pedido del usuario

> «Tipología: todas las disponibles en el mercado, con y sin pilotes.» · «Recuerda el formato de 3D, la forma de
> presentar y la conexión con otros paquetes.»

La versión 2 calcula la zapata combinada y el cabezal de pilotes, con memoria. Les falta la lámina y la planilla.

## Antes de escribir código

- Lee `apps/frava-zapata/tools/validar_planos_zapata_v2.py` (de Claude, **no se modifica**): contrato, convención
  de planta y corte, rótulos exactos, planilla y los siete casos.
- Lee `apps/frava-zapata/src/draw/planosZapata.js` y `acerosZapata.js`. **Reutiliza** la mecánica de lámina
  (planta, corte, cuadro, cajetín «Indicadas», `vista3d`); no la copies.

## Contrato

`node tools/planos_zapata.js entrada.json carpeta` acepta además `tipo` = `combinada` o `cabezal`, con `datos` =
la entrada de ese cálculo. Escribe `<id>-zapata.dxf` y `<id>-aceros.csv`.

## Zapata combinada

- **PLANTA** `L × B` con L horizontal; las dos columnas con su centro en `a1` y `a1 + s` desde el borde izquierdo,
  sobre el eje longitudinal. Barras representativas en `S-CONC-RBAR`: longitudinal inferior (línea continua),
  longitudinal superior (trazo discontinuo) y las franjas transversales bajo cada columna, con su ancho acotado.
- **CORTE A-A** longitudinal `L × h`, con el acero inferior y el superior en su cara (recubrimiento + Ø/2) y las
  columnas esquemáticas encima.
- **Rótulos:** `Longitudinal inferior: 10 Ø20`, `Longitudinal superior: 15 Ø20`,
  `Transversal columna 1: 4 Ø20 en 0.75 m`, `Transversal columna 2: 5 Ø20 en 1.11 m` (el ancho de la franja, dos
  decimales), `Transversal en el resto: As ≥ 1260 mm²/m`, cotas L, B, h y `s`, y el veredicto.
- **Nota:** «El cálculo da el área del acero transversal fuera de las franjas; el calculista elige las barras.»
- **Planilla:** `Longitudinal inferior` y `Longitudinal superior` (barras de `L − 2·recubrimiento`),
  `Transversal columna 1` y `Transversal columna 2` (barras de `B − 2·recubrimiento`) y `Total`.

## Cabezal de pilotes

- **PLANTA** `B × L` con B horizontal (dirección X), columna centrada y un `CIRCLE` en `S-CONC` por pilote, de su
  diámetro, en la retícula centrada (`nx` × `ny`, separaciones `sx` y `sy`). Barras representativas en X y en Y.
- **CORTE A-A** `B × h`, con el acero inferior sobre la cabeza de los pilotes (empotramiento + recubrimiento) y los
  pilotes esquemáticos debajo.
- **Rótulos:** `en X: 12 Ø20 c/166 mm` y `en Y: …` (como en la zapata aislada), `4 pilotes Ø0.40 m`,
  `Empotramiento del pilote 100 mm`, `Reacción máxima 497 kN`, cotas B, L y h, y el veredicto.
- **Nota:** «La capacidad geotécnica del pilote (Radm) es dato del estudio de suelos; el programa no la calcula.»
- **Planilla:** `X` (barras de `B − 2·recubrimiento`), `Y` (barras de `L − 2·recubrimiento`) y `Total`.

Ambas con **VISTA ISOMÉTRICA** (`vista3d`); la del cabezal muestra los pilotes.

## App

Las obras `combinada` y `cabezal` pasan a tener los entregables por omisión (`Memoria`, `Plano`, `DXF`, `Aceros`)
y sus pantallas ofrecen los archivos con los mismos componentes que la pantalla de la zapata aislada.

## Fuera de alcance

- Los números de los motores y las memorias. Ganchos, anclaje del acero del pilote, estribos, viga de rigidez.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/127.pruebas.sh` debe terminar con código 0.
