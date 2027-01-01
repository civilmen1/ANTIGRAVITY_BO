# Ábaco y descolgado para cortante en la losa sin vigas

Fuente: NSR-10 Título C (ACI 318-08), leída por Claude. Páginas del PDF. Notación de `calcularSinVigas`: dirección `i`, transversal `j`, `h` en mm, luces en m.

## Datos

`hAbaco`: proyección bajo la losa (mm). `lAbaco1`, `lAbaco2`: lados totales en planta, centrados en la columna (m). En una columna de borde el ábaco termina al ras de la losa.

`vuelo_i = (1000·lAbaco_i − c_i)/2`, de la cara de la columna al borde del ábaco.

## Qué es

| Condición | Cita | Efecto |
| --- | --- | --- |
| `hAbaco ≥ h/4` y `lAbaco_i ≥ l_i/3` en las dos direcciones | C.13.2.5, p. 263 | Ábaco: reduce el espesor mínimo y el acero negativo, y aumenta el cortante |
| No cumple lo anterior, pero `vuelo_i ≥ hAbaco` | C.13.2.6, p. 263 | Descolgado: solo aumenta el cortante |
| `vuelo_i < hAbaco` | C.13.2.6 | Se rechaza |

La extensión de C.13.2.5(b) se mide desde el eje: un sexto de la luz a cada lado, un tercio en total. «Descolgado» sale cuando falla cualquiera de las dos direcciones.

Se rechaza también si el ábaco no contiene su propia sección crítica, `vuelo_i < dPunzonamiento/2` con `dPunzonamiento = h + hAbaco − recubrimiento − db`, porque entonces no hay dos secciones que revisar; y si `lAbaco_i > l_i/2`, límite del proyecto para no invadir la franja central.

## Espesor mínimo (C.9.5.3.2 y tabla C.9.5(c), pp. 144–145)

Con ábaco: panel exterior sin viga de borde `ln/36, ln/33, ln/31`; interior `ln/40, ln/36, ln/34` para 280, 420 y 520 MPa. Mínimo 100 mm. Con descolgado valen los de la losa sin ábacos.

## Peso

`qw = factorMuerta·γ·hAbaco/1000`, en kN/m² de ábaco.

- Punzonamiento: peso real, solo donde hay ábaco.
- `Mo` y viga ancha: repartido en el panel, `qEquivalente = qw·lAbaco1·lAbaco2/(l1·l2)`. Criterio del proyecto: C.13.6.1.5 pide carga uniforme, y repartir un peso que está junto a los apoyos da un `Mo` mayor que el real.

El límite de carga viva de C.13.6.1 se compara sin el ábaco, del lado seguro.

## Flexión

- Solo cambia el negativo de la franja de columna, y solo con ábaco. Franja central y positivo siguen igual.
- `dNeg_i = d_i + mín(hAbaco; vuelo_i/4)` (C.13.3.7, p. 264).
- Ancho comprimido: el menor entre la franja y el ábaco, porque la compresión está abajo. El acero se reparte en toda la franja.
- Acero mínimo: cuantía de C.7.12.2.1 por el área bruta, `h·franja + hAbaco·ancho comprimido`.
- **Borde del ábaco.** Allí la losa vuelve a `h`. Con `t = vuelo/ln`, momentos de extremo `Mi` (este apoyo) y `Mj` (el otro): `M = máx(0; reparto·(Mi + (Mj − Mi)·t − 4·Mo·t·(1 − t)))`, equilibrio del vano. Acero que llega: las barras largas completas y las cortas por la fracción desarrollada, `mín(1; (0.20·ln − vuelo)/ld)`, no menos de cero. `ld = máx(300; fy·db/(K·√f'c))`, K 2.1 hasta 20 mm y 1.7 por encima (C.12.2.2). Se pide `φMn ≥ M` y `εt ≥ 0.004` con `d_i` y la franja completa.
- Longitudes con ábaco: 0.33·ln y 0.20·ln (fig. C.13.3.8, p. 266). Con descolgado, 0.30 y 0.20.

## Viga ancha (C.11.11.1.1)

Dos secciones; rige la de mayor `Vu/φVc`.

1. A `mín(d + hAbaco; vuelo)` de la cara, con el área real: `1000·l_j·d + 1000·lAbaco_j·hAbaco`.
2. A `vuelo + d` de la cara, con la losa sola.

## Punzonamiento (C.11.11.1.2(a) y (b), p. 215)

Dos perímetros, los dos con las mismas expresiones de la losa sin ábaco:

1. A `dp/2` de la columna, con `dp = h + hAbaco − recubrimiento − db`.
2. A `dp/2` del borde del ábaco, con el `dp` de la losa. La huella es el ábaco, recortado al ras en los bordes libres; `β` y `αs` son los de esa huella y posición. En este perímetro todo el peso del ábaco queda dentro.

Los dos llevan el mismo momento transferido, con `γf` y `J` de cada perímetro. El permiso `γf = 1` de C.13.5.3.3(a) y el límite de esquina se aplican a cada uno por separado.

El acero de transferencia se calcula una vez, en la columna, con el mayor `γf` de los dos perímetros. Ancho: `c + 3·(h + hAbaco)`, o `c + 1.5·(h + hAbaco)` junto a un borde paralelo, sin pasar del ancho del ábaco (C.13.5.3.2 cita «la losa o el ábaco»). Canto `dNeg`. Con descolgado: `c + 3h` o `c + 1.5h` y el `d` de la losa.

## Cantidades por m² de losa

Con `a_i = lAbaco_i + c_i/2000` si la dirección tiene vano extremo y `lAbaco_i` si no, y `p_i` el largo del panel con la misma regla: hormigón adicional `hAbaco·a1·a2/(p1·p2)`; encofrado lateral `2·hAbaco·(a1 + a2)/(p1·p2)`. Los costados al ras no se cuentan, como el canto de la losa.

## Límites

Sin capiteles, estribos ni pernos de punzonamiento, ábacos contiguos, aberturas ni sismo. El ábaco no lleva armadura inferior propia en el cálculo.
