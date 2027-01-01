# 209 · Zapata: losa de cimentación
Agente: codex
Archivos: apps/frava-zapata/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/209.pruebas.sh`

Lee antes: `codex/fuentes/losa-cimentacion.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7), `apps/frava-zapata/tools/validar_zapata_losa.py`; en Zapata `src/calc/{armado,union,corrida,combinada}.js`, `src/ui/`, `src/draw/`, `tools/`, `App.js`; en Viga `src/calc/detalle.js`; en Losa `src/calc/sinVigas.js` (`inerciaCritica`, solo lectura). No modifiques los validadores, los cálculos que ya existen ni otras apps.

## 1. Objetivo

Obra nueva `losaCimentacion`, «Losa de cimentación», después de la corrida en el menú. Losa rectangular con columnas en cuadrícula, calculada como placa sobre resortes. Cálculo, 3D, planta, perfil, mapas, memoria, lámina, DXF, planilla y paso a la comparación económica. Lo demás no cambia.

## 2. Cálculo

`src/calc/placaResortes.js`: la placa de la ficha §2, sin nada de diseño. `src/calc/losaCimentacion.js`: `calcularLosaCimentacion` y `sensibilidadBalasto`.

Entradas: `sx, sy` (luces entre ejes, de 1 a 7 cada una), `vx, vy` (voladizo desde el eje extremo), `h, cx, cy` en m; `PD, PL` en kN, como matrices `[eje y][eje x]`; `k` kN/m³; `qadm`; `sobrecarga` 0; `Df` (h); `gammaHormigon` 24; `fc` 21, `fy` 420, `fcColumna` (fc); `recubrimiento` 75, `recubrimientoSuperior` 50; `diametro` 16, `diametroSuperior` (diametro), `diametroPasador` 16; `largoBarra` 12 m; `malla` 0.5 m.

Errores con mensaje que diga qué cambiar: tabla que no coincide con los ejes, datos no positivos (`PL` y `sobrecarga` admiten 0), columna fuera de la losa o luz menor que la columna, `Df < h`, más de 2600 nodos («aumente la malla»), malla fuera de 0.1–1 m, materiales fuera de rango, barra comercial más corta que el empalme.

Salida, con estos nombres (el validador es la referencia exacta):

- `A, B, nodosX, nodosY, E` (kN/m²), `carga, peso, qmax, qmin, cumplePresion, contactoTotal, asientoMax, asientoMin` (mm), `rigida {ex, ey, qmax, qmin}`.
- `armado.{inferior, superior}.{X, Y}.{columnas, central}` con `Mu, d, AsReq, AsMin, As, separacion, AsProvisto, cumple`. `X` es el acero paralelo a x.
- `cortante.{X, Y}` con `Vu, phiVc, cumple`.
- `columnas`: lista en orden A1, B1, …, A2, B2, … (letra = eje x, número = eje y) con `columna, tipo, bo, Vu, Mx, My, vu, phivc` (MPa)`, Pu, cumple, cumpleAplastamiento`.
- `pasadores` (los de cada columna), `cumpleAltura`, `barras.{inferior, superior}.{X, Y}` con `empalme, cantidad, largo`.
- `mapa`: coordenadas de la malla y, por nodo, `q`, asiento y los momentos de diseño que necesitan los mapas.
- `cumple`, `avisos`, `notas` (criterios de la ficha §4).

`sensibilidadBalasto(datos)`: lista con `k/2`, `k` y `2k`, y en cada una `k, qmax, qmin, asientoMax, MuInferior, MuSuperior`. Solo se calcula al abrir o descargar la memoria.

La matriz es simétrica y en banda: numera los nodos por el lado con menos líneas y usa Cholesky en banda con `Float64Array`. El ejemplo debe resolverse en menos de 1 s en Node y 2600 nodos en menos de 5 s. Sin dependencias nuevas.

Reutiliza `armado.js`, `union.js` y `detalle.js` de Viga. No copies fórmulas que ya exporten. Los archivos de `src/calc` que ya existen no se tocan: la prueba compara su huella. El perímetro con momento en borde y esquina es nuevo aquí: Losa no lo resuelve con la excentricidad de la carga.

## 3. Pantalla

Datos iniciales: `BASE` del validador. Grupos: Ejes (luces en x y en y, editables en lista, con agregar y quitar eje; voladizos), Cargas por columna, Losa (`h`, columna, malla), Suelo («del estudio geotécnico» bajo `qadm` y `k`; `k` dice «para el ancho real de la losa»), Materiales y barras.

- **Cargas:** una fila por columna, con nombre A1, B1, …, `PD` y `PL`. Un cuadro de texto permite pegar desde Excel las columnas `Columna`, `PD`, `PL` separadas por tabulador, punto y coma o varios espacios, con coma o punto decimal y con o sin encabezado. Si falta o sobra una columna, o un dato no es número, dice la fila y no cambia la tabla. Al cambiar los ejes se conservan las cargas de las columnas que siguen.
- Si una edición tarda, la pantalla no se bloquea al escribir: recalcula al dejar de escribir.
- Cada «No cumple» dice qué dato cambiar. Un veredicto por columna en punzonamiento.

Mapas sobre la planta, con sus decimales, isolíneas, columnas dibujadas y máximo y mínimo señalados: presión de servicio (con la línea de `qadm` si la corta), asiento, momento inferior y superior en X y en Y. Reutiliza el dibujo de isovalores que ya existe.

## 4. Documentos

- **Memoria** con el formato de las demás: datos, cuadro de cargas por columna, método e hipótesis, placa (malla, `D`, `l`, equilibrio), presión y asientos comparados con la hipótesis rígida, sensibilidad a `k`, momentos y acero por faja con desarrollo numérico del caso que rige, cortante, tabla de punzonamiento de todas las columnas con desarrollo de la que rige, pasadores, empalmes, mapas, verificaciones y notas. Citas: C.9.2.1, C.15.2.2, C.15.10.1 a C.15.10.4, C.11.2.1.1, C.11.11.2.1, C.11.11.7, C.13.5.3.2, C.8.5.1, C.12.15.1, C.12.2.4, C.15.8.2.1.
- **Lámina y DXF:** PLANTA con ejes rotulados en globos, columnas, límites de faja y barras representativas de cada cara y dirección con diámetro y separación; CORTE A-A por una línea de columnas con terreno, niveles, las dos parrillas y pasadores; VISTA ISOMÉTRICA con columnas y una zona con las dos parrillas; cuadro de armado por faja; planilla. Cotas de luces, voladizos, `A`, `B` y `h` con dos decimales. Las barras del eje X van por fuera: abajo debajo de las de Y, arriba encima. Nada se monta y las barras quedan dentro del hormigón.
- **Planilla** (mismo CSV): `Inferior · X`, `Inferior · Y`, `Superior · X`, `Superior · Y` y `Pasadores` (total de todas las columnas). En cada cara y dirección, la cantidad es la suma por faja de `⌈ancho/separación⌉`, más una de cierre. El largo incluye empalmes.
- **Costos:** origen `losaCimentacion`; condiciones: carga total, `qadm` y dimensiones. Hormigón `A·B·h`, encofrado `2(A + B)·h`, excavación `A·B·Df`, acero de la planilla.
- Todo resultado escrito lleva dos decimales como máximo.

## 5. Herramientas y pruebas

- `tools/casos_zapata.js` y `tools/planos_zapata.js`: tipo `losaCimentacion`. `tools/memorias_zapata.js`: `losa-base`, `losa-cuatro`, `losa-no-cumple`; el JSON agrega `sensibilidad`.
- `test/`: Westergaard, equilibrio, losa rígida, simetría de un caso simétrico, perímetro de borde y esquina a mano, pegado desde Excel con sus errores, kilos de planilla iguales a los del costo, tiempo del ejemplo y ruta completa de la pantalla.

## Fuera de alcance

Columnas con momento o sismo, cargas de muros, losas con huecos, espesor variable, capiteles, estribos de punzonamiento, pilotes, despegue, consolidación y tracción en la unión. Dependencias nuevas.
