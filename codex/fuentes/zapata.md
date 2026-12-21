# Ficha de fuentes verificadas — Zapata aislada y combinada (hormigón armado)

Preparada a partir de los archivos de Google Drive del usuario (sólo lectura; no se modificó nada en Drive). Cada ítem indica **archivo + página del PDF**.
Las fórmulas se reescriben en notación lineal sin cambiar coeficientes; las citas entre « » son literales. Lo que no aparece en las fuentes se marca **«NO ENCONTRADO»**.
Las comprobaciones propias (marcadas «Verificación») se hicieron en Python con las mismas ecuaciones transcritas; no son parte de las fuentes.

> **AVISO DE EDICIÓN DE NORMA (leer antes de programar).** En Drive **no está** el texto de ACI 318-19, ACI 318-14 ni NB 1225001 (búsquedas por título y
> texto completo: «ACI 318», «1225001», «CBH», «hormigón armado», «concreto reforzado», autores Nilson, Harmsen, Morales, Romo, Ortega, Jiménez Montoya: sin resultado).
> La única norma completa de hormigón armado en Drive es **NSR-10 Título C** (Colombia, Decreto 926 de 2010), que es la adaptación al español del **ACI 318-08**
> en unidades **SI (MPa, mm, N)**, con equivalencias mks (kgf/cm², cm) y US en su Apéndice C-F («1 MPa = 10 kgf/cm²» según ese apéndice).
> Todo lo marcado **NSR** abajo es, por tanto, **ACI 318-08 / NSR-10**, no ACI 318-19 ni NB 1225001. Las memorias bolivianas del proyecto citan
> «NB 1225001:2020 (ACI 318-19)» pero sólo dan resultados, no el texto. Antes de declarar que la app «cumple NB 1225001 / ACI 318-19» hay que conseguir esa norma
> y contrastar cada coeficiente (advertencia del redactor: ACI 318-19 cambió, entre otras cosas, Vc en una dirección y el límite de εt; esos textos **no están en Drive**).

## 0. Fuentes usadas

| Abrev. | Archivo (Drive fileId) | Págs. | Naturaleza / edición / unidades |
|---|---|---|---|
| **NSR** | «3. Título C NSR-10 del Decreto 926.pdf» (1TlmeNCBjo3ZPO5rlXJN97ezzFyMLblpK) | 590 | Reglamento NSR-10 Título C «Concreto estructural» = ACI 318-08 adaptado. SI (MPa, mm, N). Página impresa «C-n» = página PDF n+12. Se cita la **página PDF**. Columna izquierda = REGLAMENTO, derecha = COMENTARIO. |
| **McC** | «Diseño de concreto reforzado, 10ma Edición - Jack C. McCormac.pdf» (18w-vI7CyVTbdv4hZrkRzUw2xtCByl7xw) | 12,8 MB | McCormac y Brown, 10.ª ed., Alfaomega 2018, «Edición 318-14 del Código ACI». **Sólo se pudieron leer las primeras 80 páginas** (el archivo supera 10 MB y no se descarga): caps. 1–2 y comienzo del 3. Unidades US (lb, plg) y un ejemplo SI. |
| **EST-016** | «AAHECB-EDTP-COR-EST-016_V0_Memoria_Calculo_Estructural_Escaleras.pdf» (1de_gJ0QImi5vbbltdUdmx63H-WGow9HD) | 60 | Memoria de proyecto boliviano (PTAR Coroico). Declara NB 1225001:2020 / ACI 318-19. SI. Sólo resultados (modelo FEM + comprobaciones a mano). |
| **CIM-CAS** | «MEMORIA DE CALCULO CIMIENTOS CASETA.pdf» (1hQqdOGIje-qWP4W02jPoW9VQpYbuFoIY) | 17 | Listado CYPE de zapatas aisladas, «norma NB 1225001». Unidades kp/cm², t, t·m. Sin cargas de entrada. |
| **CHARCAS** | «Dosificaciones empresa charcas EXCEL2003.xls» (1c0r0tcmrRnqSorH6c1mR27V1ys9XkczJ) | 2 hojas | Planilla de dosificación «METODO DE LA A.C.I. (Del Comité 211.1)», «Terminología según CBH-87». kg, l, kg/cm². |
| **DOSIF** | «Dosificacion Mezclas de H°.PDF» (1EZrXU9FXRVsjhIOoAg61APRmZwpio4iJ; duplicado 19Qkky-3I1XjIZ-c6_1xmAfkvbq6YBFa7) | 23 | Informe de dosificaciones PTAR Puchukollo (El Alto), 20-sep-2021, laboratorio LABOMAT; cita CBH-87. Anexos escaneados (sin texto). |
| **OPTIM** | «OptimizacionesEnElDisenoDeMezclasDeConcreto.pdf» (1EPSEHInc2pvIa1xTuCXZKTiXxBuRf8Ui) | 22 | Artículo, Revista Hábitat Sustentable 14(1), 2024 (Colombia). Usa «metodología ACI 211» pero no reproduce sus tablas. |
| **ETABS** | «Manual de uso del software ETABS para el análisis y diseño de edificaciones de concreto reforzado.pdf» (1JmL85CGum8C5OlZkjRb4lEaOe6c07gmA) | 87 | Trabajo de grado, U. Católica de Colombia, nov-2022; NSR-10. Sólo repite fórmulas de NSR-10. |

Otros archivos revisados sin contenido útil para estas fichas: «MEMORIA DE CALCULO CASETA.pdf» (1R2JKOq5kc1HQAfUbAxkeGEostX2wz0QG), «EspTec Hormigon acorde con NB1225001.pdf»
(1xv7tZQQ1z6Cy9NS5Kd3iImdeXB5mrh99), «losas.pdf» (1iHSqwfkWdVkgmOrezzyGg3xXsNMLOPfr, plano), «LOSAS NERVADAS.pdf» (18t4VxYqaFDI0JvapZ-pvWx_ERRb2b_JL, diapositivas),
«curso aplicacion para diseños de losas y cimentaciones safe.pdf» (1r9GYMGy-recIthjPt-Lz6wAMn2eNcDnc, folleto), nota EST-030 de fundaciones de postes
(1MVDU9wIrw6tEhTbQdUcHQaGY1uhaaY95, dado enterrado tipo Broms, no zapata), memoria de piscina (1bLIhnL3CexdzSuDi1OalOsiXoutUxtIX).

---
## 1. Datos comunes (NSR = ACI 318-08, SI: MPa, mm, N)

- **Combinaciones de carga, NSR §C.9.2.1 (PDF p. 133):** `U = 1.4(D+F)` (C.9-1); `U = 1.2(D+F+T) + 1.6(L+H) + 0.5(Lr ó G ó Le)` (C.9-2);
  `U = 1.2D + 1.6(Lr ó G ó Le) + (1.0L ó 0.8W)` (C.9-3); `U = 1.2D + 1.6W + 1.0L + 0.5(Lr ó G ó Le)` (C.9-4); `U = 1.2D + 1.0E + 1.0L` (C.9-5);
  `U = 0.9D + 1.6W + 1.6H` (C.9-6); `U = 0.9D + 1.0E + 1.6H` (C.9-7). (Son las de ACI 318-08; G = granizo, Le = empozamiento, propios de NSR-10.)
- **Factores φ, NSR §C.9.3.2 (PDF p. 135-137):** secciones controladas por tracción 0.90; controladas por compresión 0.75 (espiral) / 0.65 (otros), con
  interpolación lineal en εt entre el límite de compresión y 0.005; **cortante y torsión 0.75** (C.9.3.2.3); **aplastamiento 0.65** (C.9.3.2.4).
- **Materiales:** `Ec = wc^1.5 · 0.043·√f'c` (wc 1440–2560 kg/m³); peso normal `Ec = 4700·√f'c` MPa (mks: `15100·√f'c` kgf/cm²) — NSR §C.8.5.1 (PDF p. 124).
  `Es = 200 000 MPa` — NSR §C.8.5.2. EST-016 (Bolivia) usa lo mismo: «f'c = 25 MPa; Ec = 4 700 √f'c = 23 500 MPa», «fy = 420 MPa, Es = 200 000 MPa» (Verificación: 4700·√25 = 23 500 ✔).
- **Recubrimientos, NSR §C.7.7.1 (PDF p. 108-109):** contra el suelo y expuesto permanentemente 75 mm; expuesto a suelo o intemperie: barras No.6/20M a No.18/55M 50 mm,
  No.5/16M y menores 40 mm; no expuesto: losas, muros, viguetas 20 mm (No.11/36M y menores), 40 mm (No.14 y No.18); vigas y columnas (armadura principal, estribos, espirales) 40 mm.
- **Cuantía mínima de retracción y temperatura, NSR §C.7.12.2.1 (PDF p. 116):** ≥ 0.0014 en todo caso; 0.0020 (barras Grado 280 ó 350); 0.0018 (Grado 420 o malla);
  `0.0018·420/fy` (fy > 420 MPa medido a 0.35 %). Separación ≤ 5h y ≤ 450 mm (C.7.12.2.2).

## 2. Dimensionamiento en planta (área y presiones)

**NSR §C.15.2.2 (PDF p. 299):** el área de la base de la zapata (o el número y distribución de pilotes) se determina con las **fuerzas y momentos no mayorados**
transmitidos al suelo y con la **resistencia admisible del suelo** (de la mecánica de suelos). §C.15.2.1: la zapata se diseña (cortante, flexión) para las cargas **mayoradas** y las reacciones inducidas.

- Fórmula de presión con excentricidad uniaxial o biaxial (`q = P/A ± M·c/I`, caso e > L/6 con despegue, núcleo central): **NO ENCONTRADO** en ninguna fuente de Drive como ecuación.
- Único criterio escrito hallado (proyecto, no norma) — **EST-016 §2.11 (PDF p. 32)**: «no hay vuelco de las escaleras (excentricidad ≤ L/6 en servicio y ≤ L/4 con sismo en las zapatas aisladas, criterio de GEO-004)».
  Presiones admisibles del mismo proyecto: «Presión admisible estática 196 kPa», «Presión admisible con [sismo] 261 kPa» (Cuadro 4, PDF p. 10; 261/196 = 1.33).
- CIM-CAS (CYPE, NB 1225001) comprueba tres presiones, en kp/cm²: «Tensión media en situaciones persistentes: Máximo 2 kp/cm²», «Tensión máxima en situaciones persistentes sin viento:
  Máximo 2.5 kp/cm²», «…con viento: Máximo 2.5 kp/cm²» (es decir, σmáx admisible = 1.25·σadm). No da la fórmula.

## 3. Cortante en una dirección (acción de viga)

NSR, SI. **§C.15.5.1 (PDF p. 301):** la resistencia a cortante de zapatas cumple §C.11.11; **§C.15.5.2:** la sección crítica se mide desde la cara de la columna, pedestal o muro
(para columnas con platina de acero: desde el punto medio entre la cara de la columna y el borde de la platina, C.15.4.2(c)).
**§C.11.11.1.1 (PDF p. 215):** comportamiento como viga: sección crítica en un plano a través de todo el ancho, a una distancia **d** de la cara (C.11.1.3.1), diseñada con C.11.1 a C.11.4.

```
φ·Vn ≥ Vu                      (C.11-1)   φ = 0.75
Vn = Vc + Vs                   (C.11-2)
Vc = 0.17·λ·√f'c·bw·d          (C.11-3)   [N, MPa, mm]    mks: Vc = 0.53·λ·√f'c·bw·d [kgf, kgf/cm², cm]   US: 2·λ·√f'c·bw·d
```
(NSR PDF p. 177 y 180; equivalencias en Apéndice C-F.) En zapatas y losas macizas **no se exige Av,mín** aunque Vu > 0.5·φ·Vc (excepción literal de §C.11.4.6.1: «(a) Zapatas y losas sólidas», PDF p. 188-189).

## 4. Punzonamiento (cortante en dos direcciones)

**NSR §C.11.11.1.2 (PDF p. 215):** sección crítica perpendicular al plano de la losa, con perímetro **bo** mínimo, a no menos de **d/2** de los bordes o esquinas de la columna, carga concentrada o
área de reacción (para columnas cuadradas o rectangulares se permite sección crítica de cuatro lados rectos, C.11.11.1.3).
**§C.11.11.2.1 (PDF p. 216-217):** sin refuerzo de cortante, Vc es el **menor** de:

```
(a) Vc = 0.17·(1 + 2/β)·λ·√f'c·bo·d          (C.11-31)   β = lado largo / lado corto de la columna
(b) Vc = 0.083·(αs·d/bo + 2)·λ·√f'c·bo·d     (C.11-32)   αs = 40 columnas interiores, 30 de borde, 20 de esquina
(c) Vc = 0.33·λ·√f'c·bo·d                    (C.11-33)
mks: 0.53·(1+2/β) ; 0.27·(αs·d/bo+2) ; 1.0      US: (2+4/β) ; (αs·d/bo+2) ; 4       φ = 0.75
```

## 5. Flexión

**NSR §C.15.4 (PDF p. 300-301).** §C.15.4.1: el momento externo en una sección se determina pasando un plano vertical a través de la zapata y calculando el momento de las fuerzas
que actúan sobre el área total de zapata a un lado del plano. §C.15.4.2: sección crítica del momento máximo mayorado:
(a) en la **cara** de la columna, pedestal o muro de concreto; (b) en el **punto medio entre el eje central y el borde** del muro, para muros de albañilería;
(c) en el punto medio entre la cara de la columna y el borde de la platina de base de acero.
§C.15.4.3: zapatas en una dirección y zapatas **cuadradas** en dos direcciones: refuerzo distribuido uniformemente en todo el ancho.
§C.15.4.4: zapatas **rectangulares** en dos direcciones: el refuerzo en la dirección larga se distribuye uniformemente; en la dirección corta, una fracción `γs·As` se coloca
uniformemente en una franja central de ancho igual al lado corto, y el resto `(1 − γs)·As` fuera de ella:
```
γs = 2/(β + 1)        (15-1)     β = lado largo / lado corto de la zapata
```
Resistencia a flexión de la sección: bloque rectangular §C.10.2.7 (`a = As·fy/(0.85·f'c·b)`, `Mn = As·fy·(d − a/2)`; ver ficha `viga.md`).

**Acero mínimo en zapatas (NSR §C.10.5.4, PDF p. 155):** en losas estructurales y **zapatas de espesor uniforme**, As,mín en la dirección de la luz es el de §C.7.12.2.1
(0.0018·b·h para Grado 420; ver §1), con separación máxima ≤ 3h y ≤ 450 mm.
**Altura mínima (NSR §C.15.7, PDF p. 302):** altura sobre el refuerzo inferior ≥ 150 mm (zapatas sobre el suelo) y ≥ 300 mm (sobre pilotes).
CIM-CAS cita lo mismo como NB: «Canto mínimo … Capítulo 15.7 (norma NB 1225001)» con mínimo 21 cm y «Cuantía geométrica mínima … Capítulo 7.12.2.1 (norma NB 1225001): Mínimo 0.0018».

## 6. Longitud de desarrollo (NSR §C.12, PDF p. 230-236; SI)

§C.15.6: el desarrollo del refuerzo de la zapata sigue el Cap. C.12; secciones críticas = las de momento (C.15.4.2).
```
Tracción, tabla C.12.2.2 (ℓd ≥ 300 mm):
  caso favorable (espaciamiento libre ≥ db y recubrimiento ≥ db con estribos mínimos, o espaciamiento libre ≥ 2db y recubrimiento ≥ db):
     barras No.6 (20M) y menores:  ℓd = [fy·ψt·ψe/(2.1·λ·√f'c)]·db
     barras No.7 (22M) y mayores:  ℓd = [fy·ψt·ψe/(1.7·λ·√f'c)]·db        (mks: 5.3 en lugar de 1.7)
  otros casos:  ℓd = [fy·ψt·ψe/(1.4·λ·√f'c)]·db   y   ℓd = [fy·ψt·ψe/(1.1·λ·√f'c)]·db     (mks: 3.5 en lugar de 1.1)
General:  ℓd = { fy·ψt·ψe·ψs / [1.1·λ·√f'c·((cb + Ktr)/db)] }·db     (C.12-1)   con (cb+Ktr)/db ≤ 2.5 ;  Ktr = 40·Atr/(s·n)   (C.12-2)
  ψt = 1.3 si hay más de 300 mm de concreto fresco bajo la barra (1.0 otros); ψe = 1.5 / 1.2 / 1.0 (epóxico); ψt·ψe ≤ 1.7; ψs = 0.8 (No.6/20M y menores) ó 1.0.
Compresión (C.12.3):  ℓdc = mayor de [0.24·fy/(λ·√f'c)]·db  y  0.043·fy·db ;  ℓdc ≥ 200 mm
Gancho estándar (C.12.5):  ℓdh = [0.24·ψe·fy/(λ·√f'c)]·db ≥ mayor de 8·db y 150 mm ; factores 0.7 (recubrimiento), 0.8 (estribos), As requerido/As provisto.
```
Los equivalentes mks de 2.1 y 1.4 no se leyeron en el Apéndice C-F (PDF p. ≈570): **NO ENCONTRADO** (derivar con 1 MPa = 10 kgf/cm² no es transcripción).

## 7. Aplastamiento columna–zapata y pasadores

**NSR §C.15.8.1.1 (PDF p. 302):** el aplastamiento del concreto en la superficie de contacto no debe exceder la resistencia de §C.10.14, para ambos elementos.
**§C.10.14.1 (PDF p. 174):**
```
φ·Pnb = φ·(0.85·f'c·A1)                         φ = 0.65 (C.9.3.2.4)
si la superficie de apoyo es más ancha en todos los lados que el área cargada:  φ·(0.85·f'c·A1)·√(A2/A1) ,  con √(A2/A1) ≤ 2
```
**§C.15.8.2.1:** área de refuerzo a través de la interfaz (pasadores o barras prolongadas) ≥ **0.005·Ag** del elemento soportado.
Verificación con proyecto: EST-016 (PDF p. 16) «φ·0,85 f'c = 13,8 MPa» → 0.65·0.85·25 = 13.81 MPa ✔.

## 8. Zapata combinada

**NSR §C.15.10.1 (PDF p. 304-305):** sólo una cláusula general: «Las zapatas que soporten más de una columna, pedestal o muro (zapatas combinadas y losas de cimentación) deben diseñarse para resistir las cargas
mayoradas y las reacciones inducidas, de acuerdo con los requisitos de diseño apropiados de este Reglamento.» Comentario CR15.10.1: se puede emplear cualquier suposición razonable de distribución de
esfuerzos en el suelo; el área de la base se determina con fuerzas y momentos **no mayorados** y presiones admisibles (igual que C.15.2.2).
§C.15.10.2: «El Método Directo de Diseño del Capítulo C.13 no debe utilizarse para el diseño de zapatas [combinadas y losas de cimentación]».
Comentario CR15.2 (PDF p. 299-300): con cargas excéntricas o momentos, «el esfuerzo extremo sobre el suelo … debe estar dentro de valores admisibles». **Procedimiento de dimensionamiento (resultante en el centroide, longitud L, diagramas de V y M como viga invertida): NO ENCONTRADO en Drive.**

## 9. Ejemplos / casos de prueba

No hay en Drive ningún ejemplo resuelto completo (con cargas de entrada) de zapata aislada ni combinada. Sólo hay comprobaciones parciales reproducibles:

| # | Fuente | Dato de la fuente | Verificación (Python, ecuaciones de arriba) |
|---|---|---|---|
| Z1 | EST-016 p. 17 «Zapata aislada del dado de arranque (A) (2,40 × 1,20 × 0,40 m…) Vu = 45,3 kN/m frente a φVc = 203» | f'c = 25 MPa, h = 400 mm, Ø12, rec. 75 mm | φVc = 0.75·0.17·√25·1000·d = 203 kN/m ⇒ d = 318.4 mm ≈ 400 − 75 − 6 = 319 mm ✔ (d no está escrito en la memoria; se deduce) |
| Z2 | EST-016 «mínimo ACI 0,0018 = 720 mm²/m» | h = 400 mm | 0.0018·1000·400 = 720 mm²/m ✔ |
| Z3 | EST-016 «φ·0,85 f'c = 13,8 MPa» | f'c = 25 | 0.65·0.85·25 = 13.81 ✔ |
| Z4 | CIM-CAS: zapata 75×75×30 cm «Cortante de agotamiento 12.89 t»; zapata 105×105×30 cm «18.05 t» (H-25, AH-420, Ø12) | — | 18.05/12.89 = 1.4003 = 105/75 ✔ (proporcional al ancho). Con φ·0.17·√25·B·d: d = 264.4 mm en ambas (≈ 300 − 30 − 6) ✔ coherente con (C.11-3) y φ = 0.75; el recubrimiento no figura en el listado (hipótesis). |
| Z5 | CIM-CAS C1 (75×75×30): tensiones calculadas 1.034 / 1.438 / 1.98 kp/cm²; M = 0.44 y 0.29 t·m; V = 0.19 y 0.12 t; armado 4Ø12 c/18 | sin axil ni momentos de entrada | No reproducible (faltan las cargas). Sirve sólo como orden de magnitud. |

**Caso de regresión calculado por el redactor (NO proviene de Drive; sólo aplica (C.11-31/32/33)):** columna interior 400×400 mm, d = 400 mm, f'c = 25 MPa, λ = 1 →
bo = 4·(400+400) = 3200 mm; Vc(a) = 3264.0 kN, Vc(b) = 3718.4 kN, Vc(c) = 2112.0 kN ⇒ Vc = 2112.0 kN; φVc = 1584.0 kN.
ℓd (tabla C.12.2.2, caso favorable, fy 420, f'c 25, ψ = 1): Ø16 → 640 mm; Ø25 → 1235 mm; ℓdc Ø20 = 403 mm; ℓdh Ø16 = 323 mm.

## 10. NO ENCONTRADO (zapatas)

1. Texto de **NB 1225001** y de **ACI 318-19/-14** (capítulo 13 «Cimentaciones»). Sólo NSR-10 (= ACI 318-08).
2. Ecuaciones de **presión de contacto con excentricidad** uniaxial/biaxial, núcleo central, distribución triangular con despegue; y dimensionamiento del área por tanteo.
3. **Zapata combinada**: procedimiento (resultante en el centroide, longitud, diagramas V y M), zapata trapecial o con viga de enlace.
4. **Ejemplo resuelto completo** de zapata aislada o combinada con datos de entrada y salida (ni en libro ni en memoria).
5. Libros de cimentaciones (Calavera «Cálculo de Estructuras de Cimentación» es citado por CYPE en CIM-CAS, pero el libro no está en Drive); Braja Das/Bowles no se buscaron por título de capítulo y no aparecieron en las búsquedas de «zapata».
6. Equivalentes mks de los coeficientes 2.1 y 1.4 de la tabla C.12.2.2.
7. Cortante en una dirección de ACI 318-19 (con efecto de tamaño y cuantía): no está en Drive.

---

## 11. Decisiones de Claude para FRAVA Zapata (tarea 099)

No es fuente: es cómo se combinan las ecuaciones de esta ficha en la app. Todo queda a la vista en la memoria.

1. **Norma declarada:** «ACI 318-08, según el texto de NSR-10 Título C». La app no dice que cumple NB 1225001 ni ACI 318-19
   mientras esas normas no estén en la biblioteca.
2. **Alcance:** zapata aislada rectangular con columna rectangular centrada, cargas muerta y viva. Sin sismo ni viento
   (no hay combinación de servicio con sismo en la biblioteca) y sin zapata combinada (§8, §10.3).
3. **Presión de servicio:** `Ptotal = PD + PL + peso de la zapata + peso del suelo sobre ella`, contra `qadm` bruto.
   Distribución lineal `q = P/A·(1 ± 6ex/B ± 6ey/L)` si `ex/B + ey/L ≤ 1/6`; triangular `2P/(3·L·(B/2 − ex))` si la
   excentricidad es en una sola dirección (`codex/fuentes/muros-taludes.md` §2.2, MAN-4 p6–7 y MI-CIC p3). El despegue con
   excentricidad en dos direcciones queda fuera: la app lo rechaza.
4. **Contacto total en servicio** (`e ≤ L/6`): criterio de proyecto de EST-016 §2.11, no de norma. Entra en `cumple`.
5. **Presión de diseño:** para cada combinación (C.9-1 y C.9-2, solo D y L) se calcula la presión máxima con las cargas
   mayoradas de la columna, sin peso propio, con las mismas fórmulas del punto 3. La mayor se aplica **uniforme** en toda
   la zapata para cortante, punzonamiento y flexión. Queda del lado seguro.
6. **Cantos útiles:** las barras paralelas a `x` van abajo: `dx = h − rec − db/2`, `dy = h − rec − 1,5·db`; para
   punzonamiento, `d = h − rec − db`.
7. **Flexión:** `φ = 0,90` (sección controlada por tracción, que es lo normal con la cuantía de una zapata).
8. **Aplastamiento:** `A2` es el área concéntrica y semejante a la columna que cabe en la planta de la zapata.
9. **Desarrollo:** caso favorable de la tabla C.12.2.2 con `ψ = 1`. Si la longitud disponible (`vuelo − rec`) no alcanza,
   la app avisa que hace falta gancho; no entra en `cumple`.
10. **Dimensionado automático:** tanteo de 5 en 5 cm, descrito en la tarea 099.
