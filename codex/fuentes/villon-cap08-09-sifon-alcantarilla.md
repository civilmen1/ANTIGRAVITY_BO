# Extracción técnica — Villón Béjar, *Diseño de Estructuras Hidráulicas*, Cap. 8 (Sifones invertidos) y Cap. 9 (Alcantarillas)

Fuente: PDF `93e26a98-...-2_P3.pdf`. Correspondencia verificada: PDF pág. 9 = libro pp. 132|133; PDF 10 = 134|135; PDF 11 = 136|137; PDF 12 = 138|139; PDF 13 = 140|141; PDF 14 = 142|143; PDF 15 = 144|145; PDF 16 = 146|147; PDF 17 = 148|149; PDF 18 = 150|151; PDF 19 = 152|153; PDF 20 = 154(en blanco)|155; PDF 21 = 156|157; PDF 22 = 158|159; PDF 23 = 160|161; PDF 24 = 162|163; PDF 25 = 164|165; PDF 26 = 166|167; PDF 27 = 168(en blanco)|169 (inicio Cap. 10).

Todas las ecuaciones y tablas se verificaron contra la imagen de la página (la capa de texto del PDF está deformada en las ecuaciones). Convención: `g` = 9.81 m/s² (el libro no fija valor; ver nota sobre 0.0828 en Cap. 9). `tg` = tangente.

> **AVISO IMPORTANTE PARA QUIEN PROGRAME:** en ninguno de los dos capítulos el libro imprime la solución del ejemplo. El ejemplo del sifón (p. 153) y el de la alcantarilla (p. 167) consisten solo en el enunciado y los datos; el capítulo siguiente comienza enseguida (p. 155 y p. 169). Por eso **no hay valores de referencia impresos** para pruebas. En §8.6 y §9.6 se dan los datos exactos y, aparte y marcados como "NO DEL LIBRO", algunos valores intermedios que calculé yo, solo como orientación.

---

# CAPÍTULO 8 — SIFONES INVERTIDOS (pp. 133–153)

## 8.1 Definición y partes

**Definición (p. 133, "Estructuras de cruce"):** "Los sifones invertidos son conductos cerrados que trabajan a presión, se utilizan para conducir el agua en el cruce de un canal con una depresión topográfica en la que está ubicado un camino, una vía de ferrocarril, un dren o incluso otro canal."

**Partes (p. 133, figura 8.1):**
1. Desarenador
2. Desagüe de excedencias
3. Compuerta de emergencia y rejilla de entrada
4. Transición de entrada
5. Conducto o barril
6. Registros para limpieza y válvulas de purga
7. Transición de salida

"No siempre son necesarias todas las partes indicadas pudiendo suprimirse algunas de ellas." (p. 134)

**Figura 8.1 "Elementos de un sifón invertido" (p. 134)** — rótulos: obra de excedencia, compuerta para desarenador, transición de entrada, compuerta de emergencia, caja de azolves, conducto o barril, registro (en el punto más bajo del barril), Σpérd. (desnivel de la superficie de agua entre entrada y salida), transición salida, ángulo Δ (ángulo del tramo inclinado del barril con la horizontal). Secciones numeradas ① ② (inicio y fin de la transición de entrada, en sentido del flujo) y ③ ④ (inicio y fin de la transición de salida). **Atención:** esta numeración es distinta de la de la figura 8.2 (ver §8.8).

**Descripción de cada parte (pp. 134–137):**

1. **Desarenador (p. 134):** una o varias compuertas deslizantes en una de las partes laterales, que descargan a un canal con pendiente superior a la del propio canal. Sirven también para desalojar el agua del sifón cuando por reparaciones se cierren las compuertas o agujas de emergencia; se recomienda dimensionarlas para que pase el caudal por desalojar y unirlas al canal colector de la obra de excedencias. Conviene localizarlo antes de la transición de entrada.
2. **Desagüe de excedencias (p. 134):** evita que el nivel del agua suba más de lo tolerable en el canal de llegada, evacuando el caudal que no pueda pasar por el sifón. Generalmente es un **vertedor lateral** construido en una de las paredes del canal. **Para el caudal normal, la cresta del vertedor estará al nivel de la superficie libre del agua.**
3. **Compuerta de emergencia y rejilla de entrada (p. 135):** se localizan a la entrada del conducto, al finalizar la transición de entrada. La compuerta de emergencia: una o varias compuertas deslizantes o agujas de madera que corren sobre ranuras en las paredes laterales o en viguetas de hierro. **Rejilla:** varillas de 3/8" de diámetro o varillas cuadradas de 0.95 × 0.95 cm (3/8" × 3/8"), colocadas a cada 10 cm, soldadas a un marco de 2.54 × 1.27 cm (1" × 1/2"). Objeto: impedir/disminuir la entrada de basuras y proteger a personas.
4. **Transiciones de entrada y salida (pp. 135–136):** necesarias porque la sección del canal difiere de la del conducto. Longitud según criterio de la **Comisión Nacional de Irrigación de México** (ec. 8-a abajo). Se aconseja que la abertura superior del sifón quede un poco más abajo de la superficie normal del agua para minimizar la entrada de aire; **la sumergencia de la abertura superior se recomienda entre 1.1 hv (mínimo) y 1.5 hv (máximo)**, hv = carga de velocidad (p. 136).
5. **Conducto o barril (p. 136):** la parte más importante. Se recomienda profundizarlo dejando un **colchón mínimo de 1 m en las laderas y de 1.5 m en el cruce del cauce**. Secciones transversales posibles: 1. Cuadradas; 2. Rectangulares con **H/B = 1.5**; 3. Circulares.
6. **Registro para limpieza y válvula de purga (p. 137):** en la parte más baja del barril; válvulas de compuerta deslizante dimensionadas según el caudal a desalojar; si no pueden ponerse en el punto más bajo (fondo del cauce) se usa bomba. Se protegen con un registro de tabique o concreto que llega hasta la superficie del terreno. Deben abrirse gradualmente.

**Funcionamiento (pp. 136–137):** el sifón siempre funciona a presión; debe estar ahogado a la entrada y a la salida. Figura p. 137 (sin número): en la cara de la entrada, `H` = altura desde la superficie del agua hasta el fondo (invertido) de la abertura en el muro; `h` = altura vertical de la abertura del conducto en el muro; `D` = diámetro medido perpendicular al eje del conducto inclinado.

    ahogamiento = (H − h)/h × 100          [%]      (p. 137)
    ahogamiento ≥ 10 %;  "puede tenerse ahogamiento < 50 %"

"El sifón funciona por diferencia de cargas; esta diferencia de cargas debe absorber todas las pérdidas en el sifón. La diferencia de carga ΔZ debe ser ≥ las pérdidas totales." (p. 137 y repetido p. 138)

## 8.2 Procedimiento de diseño (orden del libro, pp. 143–152)

Contexto (p. 138): con el plano topográfico y el perfil del terreno se traza el sifón y se diseña la forma y dimensiones de la sección más económica tras varios tanteos considerando las pérdidas. Si el desnivel disponible no alcanza con las velocidades recomendadas, se pueden reducir las pérdidas disminuyendo prudentemente la velocidad, aumentando el riesgo de azolvamiento.

**Procedimiento de cálculo (p. 143):** flujo subcrítico en el canal: el sifón causa efectos hacia aguas arriba; en el punto (1) de la figura 8.2 (canal aguas abajo, "sección de control") se tiene el tirante real = tirante normal: **y1 = yn**. El **sentido de cálculo es de aguas abajo hacia aguas arriba** (de ① a ⑥).

**Figura 8.2 "Perfil longitudinal" (p. 143)** — flujo Q de izquierda a derecha. Secciones: ⑥ canal aguas arriba, inicio de la transición de entrada; ⑤ fin de la transición de entrada, justo antes del muro de la entrada; ④ inicio del barril (dentro del conducto, en la entrada); ③ fin del barril (dentro del conducto, en la salida); ② justo después del muro de salida (inicio de la transición de salida); ① fin de la transición de salida, canal aguas abajo, y1 = yn, "sección de control".

Pasos:

1. **Calcular las dimensiones del canal** (p. 144): con caudal, forma, rugosidad y pendiente (tirante normal yn, velocidad, espejo T).
2. **Calcular las dimensiones de los conductos** (pp. 144–145):
   - 2.1 Suponer una velocidad, p. ej. v = 2 m/s; A = Q/v.
   - 2.2 Definir tipo de sección: circular (D), cuadrada (lado L), rectangular (H/B = 1.5).
   - 2.3 Calcular dimensiones; para circular: A = πD²/4 → D = √(4A/π). "El diámetro que debe tomarse debe ser lo más cercano posible al calculado, pero que esté disponible en el mercado." Recalcular A con el diámetro real.
   - 2.4 Recalcular v = Q/A (A con el diámetro real).
3. **Calcular las transiciones** (p. 145):
   - 3.1 Longitud de la transición exterior (trapezoidal a rectangular): Le = (T − t)/(2 tg 22.5°).
   - 3.2 Longitud de la transición interior (rectangular a circular): Li = 1.5 D.
4. **Calcular la carga disponible** (pp. 145–146):
   - 4.1 ΔZ = cota(6) − cota(1).
   - 4.2 Pérdidas totales aproximadas: Σht ≈ 1.25 hf, con hf por Manning (tubería llena).
   - 4.3 Si Σht < ΔZ, continuar.
5. **Cálculos en el sifón** (pp. 146–152), de aguas abajo a aguas arriba:
   - 5.1 y2 y hts: Bernoulli entre (2) y (1), ec. (8.1), resolver por tanteos y2; luego hts (verificar que sea positiva).
   - 5.2 % de ahogamiento a la salida = (y2 − d)/d × 100 ≥ 10 %.
   - 5.3 p3/γ y hs: Bernoulli entre (3) y (2) (pérdida por ampliación a la salida, Archer con exponente 2 en esta página — ver §8.8).
   - 5.4 p4/γ, hf4-3, hcodos: Bernoulli entre (4) y (3).
   - 5.5 y5 y he: Bernoulli entre (5) y (4).
   - 5.6 % de ahogamiento a la entrada = (y5 − d)/d × 100 ≥ 10 %.
   - 5.7 y6 y hte: Bernoulli entre (6) y (5) (verificar hte positiva).
   - 5.8 hT = hte + he + hf + hcodos + hs + hts (puede agregarse p. ej. pérdida en rejilla).
   - 5.9 Comparar hT con ΔZ de 4.1: si hT ≤ ΔZ, las pérdidas se absorben; si hT > ΔZ: aumentar dimensiones del conducto, o variar el desnivel entre canal de entrada y salida. Verificar y6 + v6²/2g + ΔZ = y1 + v1²/2g + hT.

## 8.3 Ecuaciones

Unidades: longitudes en m, velocidades en m/s, Q en m³/s, A en m², pérdidas en m, g en m/s².

**(8-a) Longitud de transición, criterio Comisión Nacional de Irrigación de México (p. 135):**

    L = (T1 − T2) / (2 tg 22.5°)

T1, T2 = anchos (espejos) de las dos secciones extremas. Repetida en p. 145 como:

    Le = (T − t) / (2 tg 22.5°)
    Le = longitud transición exterior (trapezoidal a rectangular)
    T  = espejo de agua en el canal
    t  = D = diámetro del conducto

**(8-b) Transición interior rectangular a circular (p. 145):** `Li = 1.5 D`  (D = diámetro del conducto).

**(8-c) Ahogamiento entrada (p. 137):** `ahogamiento = (H − h)/h × 100`, ≥ 10 %, < 50 % admisible.

**Pérdidas en el sifón invertido (lista, p. 138):** 1. por transición de entrada y salida; 2. en la rejilla; 3. de entrada; 4. por fricción en el conducto o barril; 5. por cambio de dirección o codos; 6. por válvulas de limpieza; 7. por ampliación.

**1. Pérdidas por transición (p. 139):**

    h1e = 0.1 (v2² − v1²) / (2g)        pérdida por transición de entrada
    h1s = 0.2 (v3² − v4²) / (2g)        pérdida por transición de salida

v1, v2 = velocidades en secciones 1 y 2 de la transición de entrada; v3, v4 = secciones 3 y 4 de la transición de salida (numeración de la figura 8.1, en sentido del flujo). Notas del libro: en flujo subcrítico la sección (4) de la figura 8.1 tiene tirante real = tirante normal; para la transición de salida aplicar Bernoulli entre (3) y (4); para la de entrada entre (1) y (2). "El tubo a la entrada y salida, conviene que quede ahogado de un 10 % a un 50 % de hv para evitar la entrada de aire" (p. 139).
Fuente de los coeficientes 0.1 y 0.2: el libro no la cita.

**2. Pérdidas por rejillas (pp. 139–140):**

    h2 = K · vn² / (2g)
    K  = 1.45 − 0.45 (An/Ag) − (An/Ag)²

h2 = pérdida por rejillas; K = coeficiente de pérdidas en la rejilla; An = área neta de paso entre rejillas; Ag = área bruta de la estructura y su soporte, que quede dentro del área hidráulica; vn = velocidad a través del área neta de la rejilla dentro del área hidráulica. Fuente: no citada.

**3. Pérdida por entrada al conducto (p. 140):**

    h3 = Ke · v² / (2g)

h3 = pérdida por entrada; v = velocidad del agua en el barril; Ke = coeficiente según la forma de la entrada (Tabla 8-T1).

**4. Pérdidas por fricción, Manning (p. 141):**

    v  = (1/n) R^(2/3) S^(1/2)
    hf = S·L = ( v n / R^(2/3) )² · L
    Conducto circular lleno: R = d/4
    v  = (0.3969/n) d^(2/3) S^(1/2)
    hf = S·L = ( v n / (0.3969 d^(2/3)) )² · L

hf = pérdidas por fricción; n = coeficiente de rugosidad; S = pendiente de la línea de energía; v = velocidad en el conducto; R = radio hidráulico; L = longitud total del conducto; d = diámetro. (0.3969 = (1/4)^(2/3) = 0.39685.)

**5. Pérdidas por cambio de dirección o codos (p. 142):**

    h5 = kc · √(Δ/90°) · v²/(2g)
    kc = 0.25 (codos comunes)

Δ = ángulo de deflexión (grados). En el paso 5.4 (p. 149) se escribe `hcodos = 0.25 √(Δ/90°) v²/(2g)`. El libro no dice si se suma por cada codo (en la figura 8.1/8.2 hay al menos 2 quiebres en el barril) — ver §8.8.

**6. Pérdidas por válvulas de limpieza (p. 142):** se consideran como pérdidas por bifurcación de tuberías; existen aun con la válvula cerrada (turbulencias), "pero en vista de que se considera muy pequeña y no se ha podido evaluar se olvida". → **No se calcula (h6 = 0).**

**7. Pérdidas por ampliación (pérdidas por salida) (pp. 142–143):** cuando no se puede poner transición de salida y se descarga a una caja. Fórmula de **Borda**:

    h7 = (v1 − v2)² / (2g)

h7 = pérdida por ampliación brusca; v1 = velocidad en el sifón; v2 = velocidad aproximada en la caja.

Según **Archer** (p. 143):

    hs = 0.997 (v1 − v2)^1.919 / (2g) = 0.0508 (v1 − v2)^1.919

(0.997/19.62 = 0.0508 ✔.)

"Forma práctica" (p. 143), transcrito literal:

    hs = 2 he
    donde: hs = pérdida por entrada; he = pérdida por salida

(¡Definiciones aparentemente invertidas! ver §8.8.)

**Ecuaciones del procedimiento (pp. 144–152):**

- Continuidad: `A = Q/v`; circular `A = πD²/4 → D = √(4A/π)`; `v = Q/A` (p. 144–145).
- ΔZ = cota(6) − cota(1) (p. 145). (El libro no aclara si "cota" es de fondo o de superficie de agua; en la verificación 5.9 aparece ΔZ junto con y1 e y6, por lo que ΔZ es diferencia de **cotas de fondo** entre 6 y 1 — "ΔZ = diferencia de cotas entre 1 y 6", p. 152.)
- Pérdidas totales aproximadas (p. 146):

      Σht ≈ 1.25 hf
      hf = SE · L
      SE = ( v n / R^(2/3) )²,  tubería llena R = D/4
      SE = ( v n / (0.3969 D^(2/3)) )²
      hf = ( v n / (0.3969 D^(2/3)) )² · L

- **Ec. (8.1)**, Bernoulli entre (2) y (1) (p. 147):

      Z2 + y2 + v2²/(2g) = Z1 + y1 + v1²/(2g) + hts           (8.1)
      hts = Ks · (v2² − v1²)/(2g)  = pérdidas por transición de salida
      y2 = tirante a la salida del sifón;  y1 = tirante en el canal = yn
      "Nota: verificar que esta pérdida sea positiva"

  Ks no se define numéricamente en esta página (por la p. 139 correspondería 0.2). Resolver (8.1) por tanteos → y2; luego hts.

- % ahogamiento salida (p. 147): `= (y2 − d)/d × 100`, verificar ≥ 10 %. En la figura de p. 148: `d` = altura vertical de la abertura en el muro (medida en vertical), `D` = diámetro perpendicular al eje inclinado (geométricamente d = D / cos θ, θ = inclinación del tubo; esta relación no está escrita en el libro, solo se deduce del dibujo).

- 5.3 Bernoulli entre (3) y (2) (p. 148–149):

      Z3 + y3 + p3/γ + v3²/(2g) = Z2 + y2 + v2²/(2g) + hs
      y3 ≈ D;  Z3 = Z2
      hs = 0.997 (v3 − v2)² / (2g)         ← exponente 2 aquí (ver §8.8)

  Nota: en esta ecuación aparecen a la vez y3 y p3/γ (tirante + presión) — así está impreso.

- 5.4 Bernoulli entre (4) y (3) (p. 149), NR = nivel de referencia:

      Z4 + y4 + p4/γ + v4²/(2g) = Z3 + y3 + v3²/(2g) + hcodos + hf4-3
      Z4 − Z3 = diferencia de cotas de los puntos (4) y (3)
      y4 = y3 = D
      v4 = v3 = v = velocidad en el conducto
      hf4-3 = ( v n / (0.3969 D^(2/3)) )² · L
      hcodos = 0.25 √(Δ/90°) · v²/(2g)

  (Nota: en el miembro derecho de la ecuación impresa no aparece p3/γ, aunque sí en la de 5.3; ver §8.8.)

- 5.5 Bernoulli entre (5) y (4) (p. 150):

      Z5 + y5 + v5²/(2g) = Z4 + y4 + P4/γ + v4²/(2g) + he
      Z5 = Z4;  y4 = D
      he = Ke · v4²/(2g)

- 5.6 % ahogamiento entrada (p. 150): `= (y5 − d)/d × 100`, ≥ 10 %.

- 5.7 Bernoulli entre (6) y (5) (p. 151):

      Z6 + y6 + v6²/(2g) = Z5 + y5 + v5²/(2g) + hte
      Z6 − Z5 = diferencia de cotas entre estos dos puntos
      hte = Ke · (v5² − v6²)/(2g)
      "Nota: verificar que hte sea positivo"

  (Coeficiente impreso Ke; por la p. 139 debería ser 0.1 — ver §8.8.)

- 5.8 (p. 152):

      hT = hte + he + hf + hcodos + hs + hts

  hT = pérdidas totales; hte = por transición de entrada; he = en la entrada (reducción); hf = fricción en el conducto; hcodos = codos; hs = a la salida (ampliación); hts = transición de salida. Puede agregarse la pérdida en la rejilla.

- 5.9 Verificación (p. 152):

      y6 + v6²/(2g) + ΔZ = y1 + v1²/(2g) + hT

  y1 = tirante al inicio del canal, después del sifón; y6 = tirante al final del canal, antes de la transición; ΔZ = diferencia de cotas entre 1 y 6; hT = pérdidas totales en el sifón.

**Conteo de ecuaciones Cap. 8:** 30 expresiones distintas (incluyendo variantes de Manning y las 5 ecuaciones de Bernoulli).

## 8.4 Tablas de coeficientes

**Tabla 8-T1 "Valores de Ke" (p. 140, sin número en el libro; fuente no citada):**

| Tipo de entrada | Ke |
|---|---|
| Compuerta en pared delgada – contracción suprimida en los lados y en el fondo | 1.00 |
| Para entrada con arista en ángulo recto | 0.5 |
| Para entrada con arista ligeramente redondeada | 0.23 |
| Para entrada con arista completamente redondeada R/D = 0.15 | 0.10 |
| Para entrada abocinada circular | 0.004 |

(Impresión: en la fila "R/D = 0.15" el texto "0.15" salta a la línea siguiente del cuadro; el valor de Ke de esa fila es 0.10.)

Coeficientes sueltos (no tabulados): transición entrada 0.1, salida 0.2 (p. 139); kc = 0.25 codos (p. 142); Archer 0.997 / exponente 1.919 (p. 143); rejilla K = 1.45 − 0.45(An/Ag) − (An/Ag)² (p. 140).

## 8.5 Valores recomendados y criterios

| Criterio | Valor | Página |
|---|---|---|
| Ángulo de transición (Com. Nac. Irrigación México) | 22.5° (L = ΔT / (2 tg 22.5°)) | 135, 145 |
| Transición interior rectangular→circular | Li = 1.5 D | 145 |
| Sumergencia de la abertura superior del sifón | mín 1.1 hv, máx 1.5 hv | 136 |
| Ahogamiento del tubo a entrada y salida | 10 % a 50 % de hv | 139 |
| Ahogamiento (H − h)/h | ≥ 10 %; puede ser < 50 % | 137 |
| % ahogamiento salida (y2−d)/d y entrada (y5−d)/d | ≥ 10 % | 147, 150 |
| Colchón (relleno) sobre el barril | mín 1 m en laderas; 1.5 m en el cruce del cauce | 136 |
| Sección rectangular | H/B = 1.5 | 136, 144 |
| Velocidad de diseño, sifones grandes | 2 – 3 m/s | 136, 138 |
| Velocidad de diseño, sifones pequeños | 1.6 m/s | 136 |
| Velocidad supuesta inicial (ejemplo del procedimiento) | v = 2 m/s | 144 |
| Sifón "largo" | longitud > 500 veces el diámetro | 136 |
| Pérdidas totales aproximadas | Σht ≈ 1.25 hf | 146 |
| Condición de funcionamiento | hT ≤ ΔZ | 137, 152 |
| Rejilla | varillas Ø 3/8" ó cuadradas 0.95×0.95 cm, a cada 10 cm, marco 2.54×1.27 cm | 135 |
| Vertedor de excedencias | cresta al nivel de la superficie libre para Q normal | 134 |
| Desarenador | antes de la transición de entrada | 134 |
| Coeficiente de codos | kc = 0.25 | 142 |
| Pérdida en válvulas de limpieza | se desprecia | 142 |

## 8.6 Ejemplo (p. 153) — SOLO ENUNCIADO, SIN SOLUCIÓN IMPRESA

"Un canal trapezoidal de ancho de solera de 1 m, talud 1, en tierra (n = 0.025), está trazado con una pendiente de 0.5 ‰ y conduce un caudal de 1 m³/s. En cierto tramo de su perfil longitudinal como se muestra en la figura 8.3, se tiene que construir un sifón invertido. Realizar el diseño hidráulico del sifón invertido."

Datos:
- Q = 1 m³/s; b = 1 m; Z (talud) = 1; n = 0.025; S = 0.5 ‰ = 0.0005.
- **Figura 8.3 "Perfil longitudinal de un sifón invertido"**: Elev. 81.30 (fondo del canal aguas arriba, al inicio de la transición de entrada); Elev. 80.8 (fondo al final de la transición de entrada / entrada del barril); tramo inclinado del barril con pendiente 2:1; barril "sifón L = 80 m (barril)"; tramo de subida 2:1; Elev. 80.1 (fondo al inicio de la transición de salida / salida del barril); Elev. 80.6 (fondo del canal aguas abajo, al final de la transición de salida).
- No se dan: cota del fondo del barril (punto más bajo), ángulos explícitos (solo "2:1"), rugosidad del conducto, Ke, tipo de entrada, longitud de los tramos horizontales del barril. "L = 80 m" está acotado sobre el barril (no se indica si es longitud total inclinada+horizontal o en planta).

Valores que calculé yo (**NO DEL LIBRO**, solo orientación, g = 9.81):
- Canal: yn ≈ 0.928 m; A ≈ 1.790 m²; v ≈ 0.559 m/s; T ≈ 2.856 m.
- ΔZ = cota(6) − cota(1) = 81.30 − 80.60 = 0.70 m.
- Con v = 2 m/s: A = 0.5 m², D = 0.798 m (≈ 31.4"). Si se toma D = 32" = 0.8128 m: A = 0.5189 m², v = 1.927 m/s, hv = 0.189 m. Le = (2.856 − 0.813)/(2 tg 22.5°) ≈ 2.47 m; Li = 1.5 D ≈ 1.22 m.

## 8.7 Geometría para dibujar

- **Perfil longitudinal (figs. 8.1, 8.2, 8.3):** canal aguas arriba → transición de entrada (en planta de T a D con ángulo 22.5° por lado, longitud Le; en perfil el fondo baja, en fig. 8.3 de 81.30 a 80.8) → muro de cabeza vertical con compuerta de emergencia y rejilla en la entrada (punto 5/4) → barril con tramo descendente (2:1 en fig. 8.3, ángulo Δ con la horizontal), tramo horizontal en el fondo con registro/válvula de purga en el punto más bajo, tramo ascendente (2:1) → muro de salida (punto 3/2) → transición de salida (en fig. 8.3 fondo de 80.1 sube a 80.6) → canal aguas abajo (punto 1, y1 = yn).
- Interior del conducto: transición interior rectangular→circular de longitud Li = 1.5D.
- El tubo entra al muro de cabeza con su eje inclinado; en el muro la abertura tiene altura vertical d (o h) > D. La superficie del agua en la entrada debe quedar por encima de la clave de la abertura entre 1.1 hv y 1.5 hv (≥10 % de ahogamiento).
- Recubrimiento sobre la clave del barril: ≥1.0 m en laderas, ≥1.5 m bajo el cauce.
- Elementos auxiliares en planta/perfil (fig. 8.1): caja de azolves y compuerta para desarenador antes de la transición de entrada; obra de excedencia (vertedor lateral) en la pared del canal aguas arriba; "Σpérd." como caída de la superficie de agua entre canal de entrada y salida.
- Secciones transversales del conducto: circular (D), cuadrada (L × L), rectangular (B × H con H = 1.5B).
- El libro no da espesores de muros ni de tubería para el sifón.

## 8.8 Problemas, ambigüedades y probables erratas (Cap. 8)

1. **Ejemplo sin solución:** p. 153 solo da el enunciado; no hay resultados impresos que sirvan de valores de referencia.
2. **Numeraciones contradictorias de secciones:** la fig. 8.1 y las ecuaciones de p. 139 numeran en sentido del flujo (1–2 transición de entrada, 3–4 transición de salida, (4) con tirante normal). La fig. 8.2 y todo el procedimiento (pp. 143–152) numeran al revés (① aguas abajo con yn, ⑥ aguas arriba). Por ello h1s = 0.2(v3² − v4²)/2g (p. 139) corresponde en el procedimiento a hts = Ks(v2² − v1²)/2g (p. 147). El código debe usar una sola convención.
3. **Coeficiente de transición de entrada en 5.7 (p. 151):** se imprime `hte = Ke (v5² − v6²)/2g` con **Ke** (símbolo del coeficiente de entrada al conducto, tabla p. 140). Según p. 139 el coeficiente de transición de entrada es **0.1**. Probable errata (debería ser un coeficiente de transición, Kte = 0.1). En p. 147 aparece `Ks` para la salida sin valor numérico (p. 139: 0.2).
4. **Archer con exponente distinto:** p. 143 `hs = 0.997 (v1 − v2)^1.919 / 2g`; p. 149 (paso 5.3) `hs = 0.997 (v3 − v2)² / 2g` (exponente 2). Inconsistencia; probablemente el paso 5.3 debía usar 1.919.
5. **Aplicación de pérdida por ampliación (Borda/Archer) en 5.3:** el libro la presenta (p. 142) para descarga a una caja *sin* transición, pero en el procedimiento la suma junto con hts (transición de salida). Doble conteo posible; se reporta tal cual.
6. **"Forma práctica hs = 2he" (p. 143):** el texto define hs = pérdida por **entrada** y he = pérdida por **salida**, lo que contradice la notación del resto del capítulo (he = entrada, hs = salida). Probablemente quiere decir "pérdida por salida = 2 × pérdida por entrada". No es claro.
7. **Sumergencia — tres criterios distintos:** p. 136 "entre 1.1 hv y 1.5 hv"; p. 139 "ahogado de un 10 % a un 50 % de hv"; p. 137 y pp. 147/150 "% ahogamiento = (H−h)/h o (y−d)/d ≥ 10 %" (porcentaje respecto a la altura de la abertura, no a hv). Además p. 137 "puede tenerse ahogamiento < 50 %" no es un criterio claro (¿máximo 50 %?).
8. **Presiones en Bernoulli:** en 5.3 aparecen simultáneamente y3 ≈ D y p3/γ en el mismo miembro; en 5.4 el miembro derecho tiene Z3 + y3 + v3²/2g sin p3/γ, mientras 5.3 sí calcula p3/γ. Inconsistencia de notación (probable omisión de p3/γ en 5.4). Interpretación razonable: carga piezométrica en la sección = Z + y + p/γ con y = D, pero el libro no lo explica.
9. **Codos:** no se especifica si hcodos se suma por cada quiebre ni cómo medir Δ (el ángulo Δ aparece en fig. 8.1 entre el tramo inclinado y la horizontal).
10. **ΔZ:** p. 145 "ΔZ = cota(6) − cota(1)" sin precisar si es fondo; por la ecuación de 5.9 se interpreta como cotas de fondo.
11. **Hf en 4.2** usa L "longitud total del conducto"; en el ejemplo "L = 80 m (barril)" sin aclarar si es longitud real del tubo.
12. Fuentes de coeficientes no citadas: tabla Ke, fórmula de rejilla K, coeficientes 0.1/0.2, kc = 0.25. Solo se citan: Comisión Nacional de Irrigación de México (transiciones), Borda, Archer.
13. Rejilla: "0.95 x 0.95 ( 3/8" x 3/8")" está en cm implícitamente (el libro no escribe la unidad tras 0.95; 3/8" = 0.9525 cm). Marco "2.54 x 1.27 (1" x 1/2")" idem.

---

# CAPÍTULO 9 — ALCANTARILLAS (pp. 155–167)

## 9.1 Definición y partes

**Definición (p. 155):** "Las alcantarillas son estructuras de cruce, que sirven para conducir agua de un canal o un dren, por debajo de un camino u otro canal (figuras 9.1, 9.2). Generalmente, la alcantarilla disminuye la sección transversal del cauce de la corriente, ocasionando un represamiento del agua a su entrada y un aumento de su velocidad dentro del conducto y a la salida." El diseño busca la alcantarilla más económica: la de menor sección que satisfaga los requerimientos.

**Partes (de figs. 9.2, 9.3; el libro no tiene una lista numerada):** transición de entrada (L1), tubería/conducto (L, pendiente So), transición de salida (L2), muros de cabeza (cabezal de concreto en la corona, "30" cm de espesor en fig. 9.2), enrocamiento al volteo en la entrada y salida, dentellones/uñas de concreto simple en los extremos del tubo, collares (consideración 8), relleno de cobertura bajo la corona del camino. Puntos de cota (fig. 9.3): **A** fondo del canal antes de la transición de entrada; **B** fondo de la tubería al inicio; **C** fondo al final de la tubería; **D** fondo del canal después de la alcantarilla; **E** corona (ancho de corona) del canal; **F** rasante de la carretera (o fondo del canal a atravesar).

**Consideraciones hidráulicas (p. 156)** — el escurrimiento queda regulado por: pendiente del lecho aguas arriba y abajo; pendiente del fondo de la alcantarilla; altura de ahogamiento permitido a la entrada; tipo de entrada; rugosidad de las paredes; altura del remanso de salida.

**El proyectista deberá fijar (p. 158):** caudal de diseño; altura de agua permisible a la entrada; altura de agua a la salida; pendiente del conducto; su longitud; tipo de entrada; longitud y tipo de transiciones; velocidad del flujo permisible a la salida.

## 9.2 Consideraciones de diseño (p. 158–161, "proporcionadas por el Bureau of Reclamation")

1. Diseñadas para una presión hidrostática interna mínima: el gradiente hidráulico está un poco por encima de la parte superior del tubo y a veces dentro del tubo.
2. Diámetro según caudal sin sobrepasar la velocidad admisible (tabla 9.1): **vmáx = 1.06 m/s (3.5 pies/s)** con transición en tierra (entrada y salida); **vmáx = 1.5 m/s (5 pies/s)** con transición de concreto (la tabla 9.1 dice 1.52 m/s).
3. Máxima elevación del agua a la entrada = diámetro + 1.5 carga de velocidad: **D + 1.5 hv**, hv = v²/2g.
4. Pendiente mínima de la alcantarilla **0.005 (So = 5 ‰)**.
5. Cobertura de tierra mínima entre la corona del camino y el tubo: carreteras principales y ferrocarriles **0.90 m (3 pies)**; carreteras de fincas (parcelas) **0.60 m (2 pies)**.
6. Talud a la orilla del camino: **1.5:1**.
7. Transiciones: reducen pérdidas y previenen erosión. Pueden ser de concreto, tierra y suelo-cemento. **Concreto necesarias en:** cruces de ferrocarriles y carreteras principales; alcantarillas con diámetro > 36 pulg (91.44 cm); velocidades > 1.06 m/s (3.5 pies/s). **Pendiente máxima de la transición: talud 4:1.**
8. Collares que incrementan la longitud del movimiento del agua a través del exterior del tubo.
9. Pérdidas asumidas = 1.5 veces la carga de velocidad en la tubería más las pérdidas por fricción: ec. (9.1).
10. Para pérdidas con alcantarilla funcionando llena: ec. (9.2), sistema métrico.

## 9.3 Procedimiento de cálculo (pp. 162–166, "procedimiento simplificado", fig. 9.3)

1. Calcular las dimensiones del canal (dimensiones y parámetros hidráulicos: y, v, b, Z, H con bordo libre, etc.).
2. Calcular las dimensiones de la alcantarilla: con el caudal, usando la tabla 9.1 determinar el diámetro; transición de tierra → v = 1.06 m/s; transición de concreto → v = 1.52 m/s.
3. Calcular el área A con el diámetro elegido: A = π D²/4.
4. Calcular la velocidad en el conducto: v = Q/A.
5. Calcular la carga de velocidad: hv = v²/2g.
6. Calcular la elevación del nivel de agua a la entrada: NAEA = Cota A + y.
7. Calcular cotas: Cota B = NAEA − 1.5 hv − D; Cota F = Cota B + D + cobertura; Cota E = Cota A + H.
8. Longitud total de la alcantarilla: L = 2 × Z × (Cota F − Cota E) + ancho del camino; se redondea a un múltiplo de la longitud de tuberías del mercado.
9. Caída en la tubería: ΔZ = L So (So mín = 0.005).
10. Cota C = Cota B − ΔZ.
11. Pendiente de la línea de energía SE (Manning).
12. hfE = L SE.
13. Pérdidas asumidas hT1 = 1.5 hv + hfE (ec. 9.1).
14. Nivel de agua a la salida: NASA = NAEA − hT1.
15. Cota D = NASA − y.
16. Longitudes de transiciones: L1 = 3D ó 5' mín; L2 = 4D ó 5' mín. Se puede utilizar también la ecuación de Hinds: L = (T − t)/(2 tg 22.5°).
17. Talud de la transición: Z = L/(Elev.A − Elev.B); verificar Z ≥ 4 (más tendido que 4:1).
18. Pérdidas reales hT2 con la ec. (9.2).
19. Verificar hT2 ≤ hT1.

## 9.4 Ecuaciones

- Carga de velocidad (p. 160, 163): `hv = v²/(2g)`  [m].
- Máximo nivel a la entrada (p. 159–160): `D + 1.5 hv`.
- **(9.1)** (p. 160, 165): `hT1 = 1.5 hv + hfE`  — pérdidas asumidas [m].
- **(9.2)** (p. 161 y 166):

      hT2 = Q² · [ 0.0828 (1 + Ke) / D⁴  +  10.2907 n² L / D^(16/3) ]        (9.2)

  hT2 = carga, m; Ke = coeficiente de pérdidas a la entrada (tabla 9-T2); D = diámetro de la tubería, m; n = coeficiente de rugosidad; L = longitud de la alcantarilla, m; Q = caudal, m³/s.
  Verificación: (1+Ke)·v²/2g con v = 4Q/(πD²) da 8/(π² g) = 0.08263 (g = 9.81) — el libro usa **0.0828** (equivale a g ≈ 9.79); término de fricción: 16/(π²·0.3969²) = 10.291 ✔ (coincide con 10.2907).
- Área (p. 163): `A = π D²/4`. Velocidad: `v = Q/A`.
- NAEA (p. 163): `NAEA = Cota A + y` — NAEA = elevación del nivel de agua en el canal a la entrada; Cota A = cota de fondo del canal antes de la transición; y = tirante en el canal.
- Cotas (p. 163): `Cota B = NAEA − 1.5 hv − D`; `Cota F = Cota B + D + cobertura`; `Cota E = Cota A + H`. Cota B = elevación del fondo de la tubería al inicio de la alcantarilla; Cota F = elevación de la carretera o fondo del canal a atravesar; Cota E = elevación del ancho de corona del canal; H = profundidad del canal (incluye bordo libre); cobertura = profundidad de cobertura de la alcantarilla.
- Longitud (p. 164): `L = 2 × Z × (Cota F − Cota E) + ancho del camino`; Z = talud del camino.
- Caída (p. 164): `ΔZ = L So` — ΔZ = diferencia de cotas al inicio y final; L = longitud de la tubería; So = pendiente; So mín = 0.005.
- `Cota C = Cota B − ΔZ` (p. 164) — Cota C = elevación del fondo al final de la alcantarilla.
- Pendiente de energía (p. 164): `SE = ( v n / R^(2/3) )²` (para tubo lleno R = D/4).
- (p. 165) `hfE = L SE`; `hT1 = 1.5 hv + hfE`; `NASA = NAEA − hT1`; `Cota D = NASA − y` (Cota D = elevación del fondo del canal después de la alcantarilla; y = tirante en el canal).
- Transiciones (p. 165): `L1 = 3D ó 5' mín`; `L2 = 4D ó 5' mín` (5' = 5 pies = 1.524 m); Hinds: `L = (T − t)/(2 tg 22.5°)`.
- Talud de la transición (p. 165): `Z = L / (Elev.A − Elev.B)`, verificar `Z ≥ 4`.
- Verificación final (p. 166): `hT2 ≤ hT1`.

**Conteo de ecuaciones Cap. 9:** 19 expresiones.

## 9.5 Tablas

**Tabla 9.1 "Datos para la selección del diámetro de tuberías" (p. 159; fuente: el texto la enmarca en las consideraciones "proporcionadas por el Bureau of Reclamation", p. 158):**

| Transición de tierra, vmáx = 1.06 m/s — Caudal (m³/s) | Transición concreto, vmáx = 1.52 m/s — Caudal (m³/s) | Diámetro (pulg) | Diámetro (cm) | Área (m²) |
|---|---|---|---|---|
| 0 – 0.076 | 0 – 0.110 | 12 | 30.48 | 0.073 |
| 0.077 – 0.112 | 0.111 – 0.173 | 15 | 38.10 | 0.114 |
| 0.123 – 0.176 | 0.174 – 0.249 | 18 | 45.72 | 0.164 |
| 0.177 – 0.238 | 0.250 – 0.340 | 21 | 53.34 | 0.223 |
| 0.239 – 0.311 | 0.341 – 0.445 | 24 | 60.96 | 0.292 |
| 0.312 – 0.393 | 0.446 – 0.564 | 27 | 68.58 | 0.369 |
| 0.394 – 0.487 | 0.565 – 0.694 | 30 | 76.20 | 0.456 |
| 0.488 – 0.589 | 0.695 – 0.841 | 33 | 83.82 | 0.552 |
| 0.590 – 0.699 | 0.842 – 1.000 | 36 | 91.44 | 0.656 |
| 0.700 – 0.821 | 1.001 – 1.175 | 39 | 99.06 | 0.771 |
| 0.822 – 0.954 | 1.176 – 1.362 | 42 | 106.68 | 0.894 |
| 0.955 – 1.096 | 1.363 – 1.563 | 45 | 114.30 | 1.026 |
| 1.097 – 1.246 | 1.564 – 1.778 | 48 | 121.92 | 1.167 |
| 1.247 – 1.407 | 1.779 – 2.008 | 51 | 129.54 | 1.318 |
| 1.408 – 1.578 | 2.009 – 2.251 | 54 | 137.16 | 1.478 |
| 1.579 – 1.756 | 2.252 – 2.509 | 57 | 144.78 | 1.646 |
| 1.757 – 1.946 | 2.510 – 2.781 | 60 | 152.40 | 1.824 |
| 1.947 – 2.146 | — | 63 | 160.02 | 2.011 |
| 2.147 – 2.356 | — | 66 | 167.64 | 2.207 |
| 2.357 – 2.574 | — | 69 | 175.26 | 2.412 |
| 2.575 – 2.803 | — | 72 | 182.88 | 2.626 |

(Las celdas "—" están en blanco en el libro. Primera celda de concreto "0 – 0.110" impresa tenue pero legible.)

**Tabla 9-T2 Valores experimentales de Ke (p. 161; sin número ni fuente en el libro):**

| Tipo de entrada | Variación | Promedio |
|---|---|---|
| Para entradas con aristas rectangulares instaladas al ras en los muros de cabeza verticales | 0.43 – 0.70 | 0.50 |
| Para entradas con aristas redondeadas instaladas al ras en muros de cabeza verticales r/D ≥ 0.15 | 0.08 – 0.27 | 0.10 |
| Para tubo de concreto de espiga o de campana instalado al ras en el muro de cabeza vertical | 0.10 – 0.33 | 0.15 |
| Para tubos de concreto salientes con extremos de espiga o e campana [sic] | ……….. (sin dato) | 0.20 |
| Para tubos de acero o de metal ondulado | 0.5 – 0.9 | 0.85 |

**Tabla dentro de la figura 9.2 (p. 157), "Canal tipo / φ / B":**

| Canal tipo | φ (pulg) | B (cm) |
|---|---|---|
| 1 | 30" | 60 |
| 2 | 36 | 60 |
| 3 | 42" | 80 |
| 4 | 52 (dudoso, ver §9.8) | 100 |

## 9.6 Valores recomendados y criterios

| Criterio | Valor | Página |
|---|---|---|
| Vmáx con transición de tierra | 1.06 m/s (3.5 pie/s) | 158, 159, 162 |
| Vmáx con transición de concreto | 1.5 m/s (5 pie/s) en texto; 1.52 m/s en tabla 9.1 y paso 2 | 159, 162 |
| Nivel máximo a la entrada | D + 1.5 hv | 159–160 |
| Pendiente mínima del tubo | So = 0.005 | 160, 164 |
| Cobertura mínima | 0.90 m carreteras principales/FFCC; 0.60 m caminos de fincas | 160 |
| Talud orilla del camino | 1.5:1 | 160 |
| Transición de concreto obligatoria | FFCC y carreteras principales; D > 36" (91.44 cm); v > 1.06 m/s | 160 |
| Pendiente máxima de transición | 4:1 (Z ≥ 4) | 160, 165 |
| Pérdidas asumidas | 1.5 hv + hfE | 160 |
| Longitud transición entrada | L1 = 3D ó 5' mínimo | 162, 165 |
| Longitud transición salida | L2 = 4D ó 5' mínimo | 162, 165 |
| Transición por Hinds | ángulo 22.5° | 165 |
| Fig. 9.2 | cobertura "Mín 60 cm"; "desnivel debido a pérdidas totales = 10 cm"; "colóquese tubos completos" | 157 |

## 9.7 Ejemplo (p. 167) — SOLO ENUNCIADO, SIN SOLUCIÓN IMPRESA

"Diseñar una alcantarilla similar a la que se muestra en la figura 9.4, que permita el cruce del canal, con un camino y cuyos parámetros se indican."

**Datos del canal:** Q = 0.50 m³/s; b = 0.80 m; Z = 1; n = 0.025; S = 0.0005.
**Datos de la alcantarilla para el cruce de un camino parcelario:** n = 0.014; S = 0.005 mínimo; L1 = 3D ó 5' mínimo; L2 = 4D ó 5' mínimo; Ancho del camino = 6.00 m; Pendiente a la orilla del camino = 1.5:1.
**Elevación en A = 105.50** (de acuerdo al plano topográfico).
**Figura 9.4:** ancho de camino 6.00 m; "Cobertura 0.60 m"; talud del terraplén 1:1.5; So = 0.005 min.

No se dan: H (profundidad del canal con bordo libre) ni bordo libre, tipo de transición (tierra o concreto), Ke. Sin H no puede calcularse Cota E ni L (paso 8).

Valores que calculé yo (**NO DEL LIBRO**, orientación; g = 9.81):
- Canal: yn ≈ 0.707 m; A ≈ 1.065 m²; v ≈ 0.470 m/s; T ≈ 2.213 m.
- Tabla 9.1 para Q = 0.50: transición de tierra → 33" (83.82 cm, A tabla 0.552 m²); transición de concreto → 27" (68.58 cm, 0.369 m²).
- Con 33": v = 0.50/0.552 = 0.906 m/s; hv ≈ 0.0418 m; NAEA ≈ 105.50 + 0.707 = 106.207; Cota B ≈ 106.207 − 0.063 − 0.838 = 105.306; Cota F ≈ 105.306 + 0.838 + 0.60 = 106.744.

## 9.8 Geometría para dibujar (figs. 9.2, 9.3, 9.4)

**Figura 9.2 "Alcantarilla para el cruce de un camino" (p. 157)** — "los dibujos están fuera de escala"; "Todas las dimensiones están expresadas en centímetros, excepto las marcadas en otra unidad".
- **Planta:** canal llega por la izquierda (ancho de fondo B entre líneas), transición de entrada de longitud 300 cm (aleros divergentes que van del ancho del canal al muro de cabeza), muro de cabeza (espesor 30), tubería (línea discontinua) bajo el camino, muro de cabeza de salida (30), transición de salida 300 cm, canal sale a la derecha ("canal →"). Taludes del canal 1.5:1. Enrocamiento al volteo en los extremos de los aleros y al pie del muro de cabeza; dentellones en extremos de aleros de 60 × 40 cm (marcas "60" y "40"). Cortes A-A (longitudinal por el eje) y B-B (transversal en la transición).
- **Corte A-A:** Elev (corona del canal) a la izquierda; e = bordo libre, d = tirante; muro de cabeza de 30 cm de ancho en la corona; "corona del camino"; "colóquese tubos completos"; cobertura "Mín 60 cm" sobre la clave del tubo; dentellón de concreto simple de 60 de profundidad × 40 de ancho al inicio de la transición; zapata/uña del muro de cabeza "40" de ancho con escalones "30"/"30"; "b"; Elev del fondo del tubo; enrocamiento en el fondo de la transición; a la salida "desnivel debido a pérdidas totales = 10 cm" (escalón de fondo entre canal de entrada y de salida).
- **Corte B-B:** sección de la transición con taludes 1.5:1, revestimiento de enrocamiento al volteo de 40 cm y 60 cm de borde, tubo circular en el fondo con base de 60.
- **Sección del canal:** trapecio con plantilla B, tirante d, bordo libre e, taludes 1.5:1, coronas de ancho C. "Datos hidráulicos: Q =, v =, A =, B =, d =, S =" (casillas vacías).
- **Fig. 9.3/9.4 (perfil):** punto A (fondo canal aguas arriba), transición de entrada de longitud L1 bajando hasta B (fondo del tubo al inicio), tubo de diámetro D y longitud L con pendiente So ≥ 0.005, punto C (fondo al final), transición de salida L2 subiendo hasta D (fondo canal aguas abajo). Agua: NAEA a la entrada (a altura y sobre A; la superficie queda 1.5 hv por encima de la clave del tubo en B), NASA a la salida, hT1 = caída entre NAEA y NASA. Terraplén del camino con corona F (ancho de camino), taludes 1:Z (1:1.5 en fig. 9.4) que llegan a la corona E del canal; cobertura entre clave del tubo y F. H = profundidad del canal (de A hasta E). Enrocado en el fondo de ambas transiciones. Muros de cabeza verticales en B y C con dentellón escalonado bajo el tubo.

## 9.9 Problemas, ambigüedades y probables erratas (Cap. 9)

1. **Ejemplo sin solución** (p. 167): solo enunciado y datos; además faltan H/bordo libre y el tipo de transición, necesarios para los pasos 2, 7 y 8.
2. **Tabla 9.1, hueco de caudales:** columna de tierra pasa de "0.077 – 0.112" a "0.123 – 0.176"; quedan sin asignar 0.113–0.122 m³/s. Probable errata (debería ser 0.113). Todos los demás rangos son contiguos.
3. **Vmáx concreto:** texto 1.5 m/s (5 pies/s, p. 159) vs tabla y paso 2: 1.52 m/s (5 pies/s = 1.524 m/s). Diferencia menor.
4. **Constante 0.0828 en (9.2):** el valor teórico 8/(π² g) con g = 9.81 es 0.0826; 0.0828 corresponde a g ≈ 9.79. Se transcribe tal cual; no corregir sin decisión.
5. **Tabla de la fig. 9.2:** el φ del canal tipo 4 se lee "52" pero la imagen es de baja resolución; la serie 30/36/42 sugeriría 48. Ilegible con certeza.
6. **Talud en el paso 8:** L = 2·Z·(Cota F − Cota E) + ancho del camino usa Z = talud del camino (1.5 en el ejemplo); en el paso 17 se usa otra vez el símbolo Z para el talud de la transición, y en los datos del canal Z = 1 es el talud del canal. Tres significados del mismo símbolo.
7. **Paso 17:** `Z = L/(Elev.A − Elev.B)` — L aquí es la longitud de la transición (L1), no la longitud de la alcantarilla del paso 8; el libro usa la misma letra. Para la salida sería presumiblemente L2/(Elev.D − Elev.C), no escrito.
8. **Paso 8:** la fórmula usa (Cota F − Cota E), diferencia entre rasante del camino y corona del canal; implícitamente supone que la alcantarilla se extiende hasta la corona del canal. No especifica qué hacer si Cota F < Cota E.
9. **Paso 11:** SE con R genérico; para tubo lleno R = D/4 (el libro no lo dice en este capítulo; sí en el Cap. 8).
10. **Tabla Ke p. 161:** fila "tubos de concreto salientes" sin rango de variación (puntos suspensivos en el original) y errata "espiga o e campana".
11. **Unidades mixtas:** L1/L2 en pies ("5' mín" = 1.524 m); diámetros en pulgadas.
12. **Fuentes:** solo se citan Bureau of Reclamation (consideraciones de diseño) y Hinds (longitud de transición). Las tablas de Ke y 9.1 no indican fuente explícita propia.

---

## Resumen de conteos
- Cap. 8: ~30 ecuaciones; 1 tabla (Ke, p. 140); 3 figuras numeradas (8.1, 8.2, 8.3) + figuras sin número (pp. 137, 147, 148, 149, 150, 151).
- Cap. 9: ~19 ecuaciones (2 numeradas: 9.1, 9.2); 3 tablas (9.1 p. 159; Ke p. 161; tabla tipo de canal en fig. 9.2 p. 157); 4 figuras (9.1 foto, 9.2, 9.3, 9.4).
