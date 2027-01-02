# 125 · FRAVA Viga versión 2: lámina y planilla de aceros de la viga T, L y de dos capas
Agente: codex
Archivos: apps/frava-viga/src/draw/planosViga.js, apps/frava-viga/src/draw/acerosViga.js, apps/frava-viga/tools/planos_viga.js, apps/frava-viga/src/ui/pantallas/ (sólo la del plano), apps/frava-viga/src/ui/menu.js, apps/frava-viga/test/planosViga.test.js
Depende de: 107, 111 y 112 (integradas).
Pruebas: `codex/tareas/125.pruebas.sh`

## Pedido del usuario

> «Incluye un montón de soluciones para vigas de más luz, hasta 15 metros, distintas secciones.» · «Recuerda el
> formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La versión 2 calcula vigas T, L, T aisladas y acero en dos capas, pero la lámina sólo dibuja la viga rectangular
con una capa.

## Antes de escribir código

- Lee `apps/frava-viga/tools/validar_planos_viga_v2.py` (de Claude, **no se modifica**): contrato, convención de la
  sección, posición de las barras, rótulos, planilla y los cinco casos.
- Lee `apps/frava-viga/src/draw/planosViga.js` y `acerosViga.js`. **Reutiliza** el alzado, el cajetín, el cuadro y
  la isométrica; sólo cambia lo que depende de la forma y de las capas.
- Lee `apps/frava-viga/src/calc/` para el motor `flexionT` (tarea 111): de ahí salen `bf` efectivo y `barras`.

## Contrato

`node tools/planos_viga.js entrada.json carpeta` acepta, además de los casos de la versión 1, casos
`{id, proyecto, luz, flexionT, cortante}`:
- `flexionT`: la entrada del cálculo `flexionT`;
- `cortante`: `{Vu}` y, opcionales, `fyt` y `ramas`.

Escribe `<id>-viga.dxf` y `<id>-aceros.csv`.

**Cortante.** Se calcula con el motor de cortante existente sobre el alma (`b = bw`) y con la altura útil del
centroide del acero que da `flexionT`. Para eso se le pasa la altura equivalente `h − (d1 − d)`, donde `d1` es la
altura útil de la capa inferior; con una sola capa es `h`. No dupliques el motor.

## Lámina

**Ventana «SECCIÓN»:**
- Contorno cerrado en `S-CONC` con el ancho de ala **efectivo** `bf` del cálculo: T y T aislada con el ala centrada
  sobre el alma; L con el ala hacia la derecha; rectangular como hoy.
- Estribo cerrado del alma en `S-CONC-RBAR` (cara exterior, `bw − 2·rec` × `h − 2·rec`).
- Barras: capa inferior con el eje a `rec + estribo + Ø/2` del fondo, repartidas de esquina a esquina del estribo;
  segunda capa con el eje `Ø + separacionCapas` más arriba, alineada con barras de la primera, empezando por las
  esquinas.
- Cotas y rótulos: `bf = 1.90`, `bw = 0.30`, `hf = 0.10`, h, `5 Ø25` y, si hay segunda capa, `4 + 1 en dos capas`.
  En la rectangular, el ancho como en la versión 1.
- Nota: «Ancho de ala efectivo según C.8.12» (no en la rectangular).

**Ventana «ALZADO»** y **«VISTA ISOMÉTRICA»:** como en la versión 1; la isométrica muestra la forma real de la
sección.

## Planilla de aceros

`Inferior`: todas las barras (las dos capas), rectas, de la luz. `Estribo`: como en la versión 1, con el perímetro
del alma. Fila `Total`.

## App

La obra `plano` permite elegir el origen de la sección: «Flexión» (como hoy) o «Flexión en T, L y dos capas», y
entonces usa los datos y el resultado de esa pantalla.

## Fuera de alcance

- Los números de los motores. Acero superior, acero del ala, bastones, ganchos, traslapos y longitudes comerciales.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/125.pruebas.sh` debe terminar con código 0.
