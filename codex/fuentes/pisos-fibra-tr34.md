# Pisos industriales sobre suelo con hormigón y macrofibra (TR34)

Pedido: «Losas apoyadas en suelos», «pavimento rígido con todo», y el archivo «Pavimentos y losas: fibras y MEF».

## Documentos leídos

| Clave | Documento | Uso |
|---|---|---|
| BAR | BarChip Inc., «Macro Synthetic Fibre Reinforced Ground Slabs», revisión 5, abril de 2022, que aplica TR34, 4.ª ed. (Concrete Society, 2013) | Ecuaciones 4-1 a 4-27 (págs. 17 a 34) y ejemplos resueltos (págs. 39 a 51) |
| v2-pavimento | Ficha del proyecto, láminas de U. Nacional de Colombia | Fricción losa-soporte: γ 22,5 kN/m³ y f 1,5 |

TR34 y ACI 360R no se abrieron: se cita «TR34, según la guía de BarChip». BAR es de un fabricante; la app no recomienda marcas ni dosis: fR1 y fR4 los
da el ensayo EN 14651 de la fibra y la dosis del proyecto.

## Reglas (MPa, mm)

- fcm = fck + 8; fctm = 0,3·fck^(2/3); Ecm = 22 000·(fcm/10)^0,3; ν = 0,20; γm = 1,5. fck de 20 a 50 MPa (cilindro). Espesor mínimo 150 mm.
- fctd,fl = fctm·(1,6 − h/1000)/γm. Para h > 600 el factor no baja de 1; aquí h ≤ 400.
- l = [Ecm·h³/(12(1 − ν²)k)]^0,25; λ = [3k/(Ecm·h³)]^0,25.
- Mn = fctd,fl·h²/6. Mp = h²/γm·(0,29·0,37·fR4 + 0,16·0,45·fR1).
- Carga puntual, con a el radio equivalente de la placa (lado + 4·espesor de placa) y M = Mp + Mn; entre a/l = 0 y 0,2 se interpola, y desde 0,2 vale la segunda:

| Posición | a/l = 0 | a/l ≥ 0,2 |
|---|---|---|
| Interior | 2πM | 4πM/(1 − a/3l) |
| Borde libre | πM/2 + 2Mn | (πM + 4Mn)/(1 − 2a/3l) |
| Esquina libre | 2Mn | 4Mn/(1 − a/l) |
| Doble, interior | (2π + 1,8x/l)·M | (4π/(1 − a/3l) + 1,8x/(l − a/2))·M |
| Cuádruple, interior | (2π + 1,8(x + y)/l)·M | (4π/(1 − a/3l) + 1,8(x + y)/(l − a/2))·M |

- Doble: si x ≤ 2h, una sola carga sobre el área conjunta πa² + 2a·x. En borde: la interior por la relación borde/interior de una carga (≤ 1). No pasa del doble
  de una carga. Cuádruple: el menor entre su fórmula, 4 simples y 2 dobles (con la separación menor).
- **Junta:** X = capacidad de borde libre. Junta serrada: X/0,85 + Y, con Y la de un pasador. Junta de dilatación: X + Y·(1,8·l/separación). Nunca más que la
  capacidad interior, ni más que 2X, porque BAR dice que una junta no transfiere más del 50 %.
- **Pasador** (fyk 500, γs 1,15): el menor de 0,6·fyd·0,9·πd²/4; d²·√(fcd·fyd)·(√(1 + α²) − α) con α = 3e·√(fcd/fyd)/d; y 0,035·ks^1,5·√fck·u1·d1 con
  u1 = 8d + 0,5πh y d1 = h/2.
- **Punzonamiento:** d* = 0,75h; vmax = 0,5·fcd·0,6·(1 − fck/250) en el contorno de la placa (reproduce la tabla 4-8); 0,035·ks^1,5·√fck en el perímetro a 2d*, con
  ks = 1 + √(200/d*) ≤ 2. Perímetros: interior 4b y 4b + 4πd*; borde 3b y 3b + 2πd*; esquina 2b y 2b + πd*. La fibra no aumenta el cortante.
- **Reacción del suelo** que descuenta al punzonamiento: interior 1,4(d*/l)²P + 0,47·2b·d*P/l²; borde 2,4(d*/l)²P + 0,8·3b·d*P/l². Con a/l ≥ 0,2, solo el
  primer término. Esquina: cero.
- Carga lineal: 4λMn interior y 3λMn en borde o junta. Uniforme: 5,95·λ²·Mn.
- Factores de carga: estantería definida 1,2; otras 1,5; dinámicas 1,6.
- Acero de retracción equivalente (informativo): As = f·γ·h·L/(2·0,75·fy).

## Contraste con el ejemplo de BAR (h 150, fck 32, k 0,05 N/mm³, fR1 2,0, fR4 2,2, placa 100 mm)

l 665,7 mm; Mp 5,7 y Mn 10,9 kN·m/m; interior 151,2; borde 70,7; doble a 400 mm 169,5; cuádruple a 1,0 × 2,5 m 311,3; punzonamiento 114,3 / 63,4 / 34,8;
pasador de 16 mm 15,3; junta serrada 98,4 kN; dilatación 132,9 kN; lineal 46,7 y 35 kN/m; uniforme 74,3 kN/m².
Errata de BAR: en la esquina multiplica por 100 mm en lugar de los 200 mm de u0; no cambia el resultado.

## No incluye

Retracción y alabeo combinados con carga, fisuración en servicio, losas sobre pilotes, malla o barras como refuerzo de flexión, dosificación de fibra, y
elementos finitos. BAR advierte que k debe salir de un estudio geotécnico.
