# 126 · FRAVA Losa versión 2: lámina y planilla de aceros de la losa en una dirección y de la losa nervada
Agente: codex
Archivos: apps/frava-losa/src/draw/planosLosa.js, apps/frava-losa/src/draw/planoUnaDireccion.js (nuevo), apps/frava-losa/src/draw/planoNervada.js (nuevo), apps/frava-losa/src/draw/acerosLosa.js, apps/frava-losa/tools/planos_losa.js, apps/frava-losa/src/ui/pantallas/ (las de las dos obras), apps/frava-losa/src/ui/menu.js, apps/frava-losa/test/planosLosaV2.test.js (nuevo)
Depende de: 110, 113 y 114 (integradas).
Pruebas: `codex/tareas/126.pruebas.sh`

## Pedido del usuario

> «Todo tipo de losas: nervadas, aligeradas, macizas, apoyadas en vigas perimetrales o en voladizo.» · «Recuerda el
> formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La versión 2 calcula la losa maciza en una dirección y la losa nervada, con memoria. Les falta la lámina y la
planilla de aceros.

## Antes de escribir código

- Lee `apps/frava-losa/tools/validar_planos_losa_v2.py` (de Claude, **no se modifica**): contrato, convención de
  cada sección, posición de las barras, rótulos exactos, planilla y los siete casos.
- Lee `apps/frava-losa/src/draw/planosLosa.js` y `acerosLosa.js`. **Reutiliza** la mecánica de lámina (ventanas,
  cajetín «Indicadas», cuadro, `vista3d`); no la copies.

## Contrato

`node tools/planos_losa.js entrada.json carpeta` acepta, además de los paneles de la versión 1, casos
`{id, proyecto, tipo, ancho, extensionSuperior, datos}` con `tipo` = `unaDireccion` o `nervada`. Escribe
`<id>-losa.dxf` y `<id>-aceros.csv`.

## Losa maciza en una dirección

**Ventana «SECCIÓN»** por la luz, contorno `ln × h` en `S-CONC`. Apoyo exterior (o empotramiento del voladizo) a
la izquierda y apoyo interior a la derecha; el tramo interior tiene apoyo interior en los dos extremos. Dibuja los
apoyos de forma esquemática fuera del contorno.

En `S-CONC-RBAR`, con el eje a recubrimiento + Ø/2 de su cara:
- inferior, de apoyo a apoyo;
- superior interior y superior exterior, de largo `extensionSuperior` desde su apoyo;
- en voladizo, la superior en todo el vuelo;
- el acero de temperatura en corte, como círculos del diámetro real a su separación, sobre el acero inferior (o
  bajo el superior en el voladizo).

Rótulos: `Inferior: Ø10 c/240 mm`, `Superior interior: …`, `Superior exterior: …`, `Temperatura: …`, `h = 180 mm`,
la luz y `extensionSuperior` acotadas, y el veredicto. Notas: «La longitud de las barras superiores es dato del
calculista» y, en voladizo, «La barra superior se ancla en el tramo vecino».

**Planilla:** `Inferior` (⌊ancho/s⌋ + 1 piezas de `ln`), `Superior interior` y `Superior exterior` (por cada
extremo, ⌊ancho/s⌋ + 1 piezas de `extensionSuperior`; en voladizo, de `ln + extensionSuperior`), `Temperatura`
(⌊ln/s⌋ + 1 piezas de `ancho`) y `Total`.

## Losa nervada

**Ventana «SECCIÓN»** transversal de tres módulos: un solo contorno cerrado en `S-CONC` de ancho `3·s`, con la
loseta de `hf` y un nervio de `bw` centrado en cada módulo. Barras inferiores de cada nervio como círculos a
recubrimiento + Ø/2 del fondo, dentro del recubrimiento lateral. Acota `h`, `hf`, `bw` y `s`.

Rótulos: `h = 250 mm`, `hf = 50 mm`, `bw = 100 mm`, `s = 600 mm`, la luz, `Nervio: 2 Ø12`,
`Superior interior: As ≥ 160 mm² por nervio`, `Superior exterior: As ≥ …`, `Loseta: As ≥ 90 mm²/m, s ≤ 250 mm`,
`Riostras: 1` cuando las hay, y el veredicto. Nota: «El cálculo da el área del acero superior y de la loseta; el
calculista elige las barras.»

**Planilla:** `Nervio inferior` (nervios × barras, de `ln`; nervios = `ancho`/`s` redondeado) y `Total`.

## App

Las obras `unaDireccion` y `nervada` pasan a tener entregables `['Memoria', 'Plano', 'DXF', 'Aceros']`. Sus
pantallas piden `ancho` y `extensionSuperior` para la lámina (con valores iniciales razonables y la etiqueta «dato
del calculista») y ofrecen los tres archivos con los mismos componentes que la pantalla del plano del panel.

## Fuera de alcance

- Los números de los motores y las memorias. Ganchos, traslapos, bastones por cortante y longitudes comerciales.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/126.pruebas.sh` debe terminar con código 0.
