# Estribos de punzonamiento en la losa sin vigas

Fuente: NSR-10 Título C (ACI 318-08), leída por Claude. Páginas del PDF. Notación de `calcularSinVigas`. `d` es `dPunzonamiento`.

## Datos

`diametroEstribo` (mm), `fyEstribo` (MPa), `ramasEstribo` (ramas verticales por fila en cada brazo, par), `separacionRamas` (mm, entre ramas de una fila) y `sEstribo` (mm, entre filas y de la cara de la columna a la primera).

El armado es el de la fig. CR11.11.3(d) y (e), pp. 219–220: un brazo de estribos cerrados por cada cara interior de la columna. Cuatro en una columna interior y tres en una de borde.

## Recubrimiento

El estribo abraza las barras de la losa (C.11.11.3.4), así que el recubrimiento ingresado queda sobre el estribo. Toda la losa se calcula con `recubrimiento + diametroEstribo` sobre las barras: baja un poco su canto útil. Lo demás de la losa no cambia.

## Dónde se ponen

Solo en la columna interior y en las de borde que no pasan con el hormigón solo. Si una pasa, no se le ponen: con estribos el aporte del hormigón baja de 0.33 a 0.17·√f'c (C.11.11.3.1).

La columna de esquina no lleva estribos. Su límite en el proyecto es `Vu ≤ 0.50·φVc` con `γf = 1` (C.13.5.3.3(a)) y no se analiza la excentricidad en dos ejes. Si no pasa, se pide más espesor o más columna.

## Límites que se rechazan

| Límite | Cita |
| --- | --- |
| `d ≥ 150 mm` y `d ≥ 16·diametroEstribo` | C.11.11.3, p. 218 |
| `sEstribo ≤ d/2` | C.11.11.3.3 |
| `separacionRamas ≤ 2·d` | C.11.11.3.3 |
| `diametroEstribo ≤ 16 mm`, gancho estándar sobre una barra longitudinal | C.12.13.2.1 |
| `fyEstribo ≤ 420 MPa` | C.11.4.2 |
| `(ramasEstribo − 1)·separacionRamas ≤ mín(c1; c2)` | Los estribos pasan dentro del ancho de la columna (fig. CR11.11.3) |
| `ramasEstribo` entero par, 2 o más | Estribos cerrados |
| Estribos y ábaco a la vez | Fuera del alcance |

## Sección junto a la columna (C.11.11.3.1, C.11.11.3.2 y C.11.11.7.2(b), pp. 218 y 226)

En esfuerzos, sobre el mismo perímetro `bo` a `d/2` de la cara y con el mismo `vu` de la losa sin estribos:

- `φvc = 0.75·mín(0.17·√f'c; vc sin estribos)`, con `√f'c ≤ 8.3`.
- `φvs = 0.75·Av·fyEstribo/(bo·sEstribo)`, `Av = brazos·ramasEstribo·área de una rama`.
- `φvn = mín(φvc + φvs; 0.75·0.5·√f'c)`. Se pide `vu ≤ φvn`.

El `vu` máximo se aplica a todo el perímetro. C.11.11.7.2 pide considerar que el esfuerzo varía; así queda del lado seguro y los brazos salen iguales (CR11.11.3 recomienda un patrón simétrico).

## Sección fuera de los estribos (C.11.11.7.2, pp. 225–226)

A `d/2` de la última fila, `vu ≤ 0.75·0.17·√f'c`. Con `n` filas, `g = (ramasEstribo − 1)·separacionRamas/2` y `a_i = c_i/2 + n·sEstribo + d/2`, la línea es (coordenadas desde el eje de la columna):

- Interior: octógono `(a1, ±g), (±g, a2), (−a1, ±g), (±g, −a2)`.
- Borde, con `i` la dirección del borde y `o = −c_i/2` la cara libre: línea abierta `(o, a_j), (g, a_j), (a_i, g), (a_i, −g), (g, −a_j), (o, −a_j)`.

El tramo recto mide lo que ocupan las ramas, algo menos que en la figura: del lado seguro.

- `Vu = qu·(área aferente − área encerrada) + reacción adicional`, con el área encerrada hasta el borde libre.
- `bo` es el largo de la línea. Centroide y `J = d·Σ L/3·(xa² + xa·xb + xb²)` por tramos, con `xa` y `xb` desde el centroide. Es la distribución lineal de C.11.11.7.2; se omite el término `b·d³/6`, del lado seguro.
- `vu = Vu/(bo·d) + γv·M·e/J`, con `M` el de la columna, `e` la mayor distancia del centroide a la línea y `γv = 1 − 1/(1 + 2/3·√(b1/b2))` con los anchos totales de la línea. Si en la columna la transferencia es por flexión (`γf = 1`), `γv = 0`.

## Número de filas

El menor `n` que cumple la sección de fuera, entre:

- Mínimo `⌈d/sEstribo⌉`: la grieta a 45° cruza `d` y `φvs` cuenta con las filas de ese tramo.
- Máximo `⌊0.30·ln menor/sEstribo⌋`: hasta donde llegan las barras superiores largas que el estribo debe abrazar (C.11.11.3.4 y fig. C.13.3.8). Criterio del proyecto.

Si ni el máximo alcanza, la columna no cumple y se informa con el máximo.

## Despiece

- Estribo cerrado de dos ramas: `L = 2·(separacionRamas + diametroEstribo + h − 2·recubrimiento) + 12·diametroEstribo`, con dos ganchos de 6 diámetros (C.7.1.3). Por columna, `brazos·n·ramasEstribo/2`.
- Cada esquina del estribo abraza una barra (C.12.13.2.1). Las de la losa no coinciden con las ramas, así que se agregan portaestribos del diámetro de la losa: `2·ramasEstribo` por brazo, de largo `c_i/2 + (n + 1)·sEstribo` desde el eje. No se cuentan en la flexión.
- La planilla trae el juego completo de las cuatro columnas dibujadas. Por m² de losa, cada columna aporta al panel un medio por cada dirección en la que lo comparte: un cuarto la interior y un medio la de borde.

## Límites

Sin pernos con cabeza, estribos junto con ábaco, esquinas con estribos, aberturas ni sismo. CR11.11.3 advierte que en losas de menos de 250 mm el anclaje del estribo puede ser difícil: se avisa.
