# Ficha de fuentes verificadas — Losa en dos direcciones (método de coeficientes y método directo)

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

## 2. Método de coeficientes — «Método 3» del ACI 318-63, tal como lo reproduce NSR-10 §C.13.9 (PDF p. 283-289; SI)

Origen declarado en la propia norma (§C.13.9, comentario): «Este procedimiento proviene del Reglamento ACI 318 de 1963» (losas en dos direcciones apoyadas sobre muros o vigas rígidas).
Es la **única** tabla de coeficientes de losas en Drive. Tablas de **Marcus** y de **Czerny: NO ENCONTRADAS**.

### 2.1 Reglas (NSR §C.13.9.1 a C.13.9.10, columna REGLAMENTO, PDF p. 283-285)

- §C.13.9.1: «sólo es aplicable a losas cuyos paneles están apoyados en sus cuatro bordes sobre muros o sobre vigas rígidas ante deflexiones verticales».
  §C.13.9.1.1: viga rígida «cuando el parámetro αf es mayor o igual a 2, o en losas macizas cuando la altura de la viga es mayor o igual a tres veces el espesor de la losa».
  §C.13.9.1.2: en losas nervadas, mínimo **cinco nervaduras** en cada dirección.
- §C.13.9.2: franjas de columnas y franjas centrales según C.13.2.1 y C.13.2.2.
- `m = ℓna/ℓnb`, con **ℓna = luz libre corta** y ℓnb = luz libre larga (cabecera de las tablas). §C.13.9.3: si **m < 0.5** la losa se puede considerar en una dirección y diseñarse con C.13.5.5,
  «excepto que el refuerzo negativo paralelo a la luz larga debe ser el correspondiente a un panel con m = 0.5».
- §C.13.9.4: borde con viga suficientemente rígida a torsión = apoyo continuo; con rigidez torsional despreciable = apoyo no continuo, y entonces
  **«el momento negativo de diseño de la losa en el borde debe ser igual a un tercio del momento positivo de diseño»**.
- §C.13.9.5: secciones críticas: momentos negativos en los bordes del panel, en las caras de los apoyos; momento positivo en el centro del panel.
- §C.13.9.6: momentos de diseño **en la franja central** (por unidad de ancho):
```
Mas = Ca,j·qj·ℓna²        (C.13-8)      dirección corta
Mbs = Cb,j·qj·ℓnb²        (C.13-9)      dirección larga
   «qj corresponde a qLu, qDu o qu según se indica en cada una de las tablas»:
   tabla C.13.9-1 (momento negativo):               qj = qu   (carga mayorada total)
   tabla C.13.9-2 (momento positivo, carga muerta): qj = qDu  (carga muerta mayorada)
   tabla C.13.9-3 (momento positivo, carga viva):   qj = qLu  (carga viva mayorada)
   M+ total = M+(D) + M+(L)
```
- §C.13.9.7: en la **franja de columnas** el momento se reduce gradualmente desde Mas o Mbs en el límite de la franja central hasta **1/3** de esos valores en el borde del panel.
- §C.13.9.8: si el momento negativo a un lado del apoyo es **menos del 80 %** del del otro lado, la diferencia se distribuye en proporción a la rigidez a flexión relativa de las losas.
- §C.13.9.9: cortantes en la losa: la carga del panel se distribuye a los apoyos en la proporción de la **tabla C.13.9-4** (qa = fracción de qu en la dirección ℓna; qb en la dirección ℓnb).
- §C.13.9.10: cargas sobre las vigas de apoyo: con las proporciones de la tabla C.13.9-4, como carga uniformemente distribuida en toda la longitud de la viga.
  §C.13.9.10.1: la carga sobre la viga que salva la luz corta no puede ser menor que la del área limitada por la viga y dos líneas a 45° desde las esquinas del panel,
  «y la carga equivalente uniformemente repartida sobre la viga debe ser qu·ℓna/3».
- Espesor: el de §C.9.5.3 (sección 4 de esta ficha).

### 2.2 Casos de borde (figura de cabecera de las tablas, PDF p. 286; borde achurado = continuo o restringido a momento)

Nota literal de la tabla: «Un borde achurado indica que la losa continúa a través, o esta restringida a momento por la rigidez, del apoyo. Un borde sin achurar indica que hay apoyo vertical,
pero que este apoyo da una restricción a momento despreciable.» En el dibujo ℓnb es el lado horizontal (largo) y ℓna el vertical (corto). Lectura de la figura (hecha sobre la imagen de la página):
```
caso;bordes_continuos
1;ninguno (cuatro bordes discontinuos)
2;los cuatro
3;los dos bordes cortos (de longitud ℓna)            -> sólo hay Cb,neg
4;un borde corto y un borde largo adyacentes (dos bordes contiguos)
5;los dos bordes largos (de longitud ℓnb)            -> sólo hay Ca,neg
6;un borde largo                                     -> sólo hay Ca,neg
7;un borde corto                                     -> sólo hay Cb,neg
8;los dos bordes cortos y un borde largo (tres bordes)
9;los dos bordes largos y un borde corto (tres bordes)
```
(Coherente con las casillas vacías de la tabla C.13.9-1: hay Ca,neg donde hay algún borde **largo** continuo y Cb,neg donde hay algún borde **corto** continuo.)

### 2.3 Tablas C.13.9-1 a C.13.9-4 completas (legibles por programa)

Formato: separador `;`, una fila por línea; `dir = a` → coeficiente Ca (o qa), `dir = b` → Cb (o qb); `-` = casilla vacía en la norma (no hay borde continuo en esa dirección).
Mismo contenido en el archivo `/tmp/claude-0/s/593870126472/scratchpad/fuentes/losa_metodo3_nsr10.csv`. Extraídas por posición de columna de `pdftotext -layout` (PDF p. 286-289) con
`ha/tools/m3.py`; controles automáticos pasados: 11 valores de m × 2 filas en cada tabla; 9 valores por fila en C.13.9-2/3/4; `qa + qb = 1.00` en las 99 parejas de C.13.9-4;
en m = 1.00 las tablas C.13.9-2/3/4 son exactamente simétricas entre casos espejo (3↔5, 6↔7, 8↔9); en C.13.9-1 también, salvo que la norma imprime Cb,neg = 0.076 (caso 3) frente a Ca,neg = 0.075 (caso 5): se respeta lo impreso.
```
tabla;m;dir;caso1;caso2;caso3;caso4;caso5;caso6;caso7;caso8;caso9
C.13.9-1;1.00;a;-;0.045;-;0.050;0.075;0.071;-;0.033;0.061
C.13.9-1;1.00;b;-;0.045;0.076;0.050;-;-;0.071;0.061;0.033
C.13.9-1;0.95;a;-;0.050;-;0.055;0.079;0.075;-;0.038;0.065
C.13.9-1;0.95;b;-;0.041;0.072;0.045;-;-;0.067;0.056;0.029
C.13.9-1;0.90;a;-;0.055;-;0.060;0.080;0.079;-;0.043;0.068
C.13.9-1;0.90;b;-;0.037;0.070;0.040;-;-;0.062;0.052;0.025
C.13.9-1;0.85;a;-;0.060;-;0.066;0.082;0.083;-;0.049;0.072
C.13.9-1;0.85;b;-;0.031;0.065;0.034;-;-;0.057;0.046;0.021
C.13.9-1;0.80;a;-;0.065;-;0.071;0.083;0.086;-;0.055;0.075
C.13.9-1;0.80;b;-;0.027;0.061;0.029;-;-;0.051;0.041;0.017
C.13.9-1;0.75;a;-;0.069;-;0.076;0.085;0.088;-;0.061;0.078
C.13.9-1;0.75;b;-;0.022;0.056;0.024;-;-;0.044;0.036;0.014
C.13.9-1;0.70;a;-;0.074;-;0.081;0.086;0.091;-;0.068;0.081
C.13.9-1;0.70;b;-;0.017;0.050;0.019;-;-;0.038;0.029;0.011
C.13.9-1;0.65;a;-;0.077;-;0.085;0.087;0.093;-;0.074;0.083
C.13.9-1;0.65;b;-;0.014;0.043;0.015;-;-;0.031;0.024;0.008
C.13.9-1;0.60;a;-;0.081;-;0.089;0.088;0.095;-;0.080;0.085
C.13.9-1;0.60;b;-;0.010;0.035;0.011;-;-;0.024;0.018;0.006
C.13.9-1;0.55;a;-;0.084;-;0.092;0.089;0.096;-;0.085;0.086
C.13.9-1;0.55;b;-;0.007;0.028;0.008;-;-;0.019;0.014;0.005
C.13.9-1;0.50;a;-;0.086;-;0.094;0.090;0.097;-;0.089;0.088
C.13.9-1;0.50;b;-;0.006;0.022;0.006;-;-;0.014;0.010;0.003
C.13.9-2;1.00;a;0.036;0.018;0.018;0.027;0.027;0.033;0.027;0.020;0.023
C.13.9-2;1.00;b;0.036;0.018;0.027;0.027;0.018;0.027;0.033;0.023;0.020
C.13.9-2;0.95;a;0.040;0.020;0.021;0.030;0.028;0.036;0.031;0.022;0.024
C.13.9-2;0.95;b;0.033;0.016;0.025;0.024;0.015;0.024;0.031;0.021;0.017
C.13.9-2;0.90;a;0.045;0.022;0.025;0.033;0.029;0.039;0.035;0.025;0.026
C.13.9-2;0.90;b;0.029;0.014;0.024;0.022;0.013;0.021;0.028;0.019;0.015
C.13.9-2;0.85;a;0.050;0.024;0.029;0.036;0.031;0.042;0.040;0.029;0.028
C.13.9-2;0.85;b;0.026;0.012;0.022;0.019;0.011;0.017;0.025;0.017;0.013
C.13.9-2;0.80;a;0.056;0.026;0.034;0.039;0.032;0.045;0.045;0.032;0.029
C.13.9-2;0.80;b;0.023;0.011;0.020;0.016;0.009;0.015;0.022;0.015;0.010
C.13.9-2;0.75;a;0.061;0.028;0.040;0.043;0.033;0.048;0.051;0.036;0.031
C.13.9-2;0.75;b;0.019;0.009;0.018;0.013;0.007;0.012;0.020;0.013;0.007
C.13.9-2;0.70;a;0.068;0.030;0.046;0.046;0.035;0.051;0.058;0.040;0.033
C.13.9-2;0.70;b;0.016;0.007;0.016;0.011;0.005;0.009;0.017;0.011;0.006
C.13.9-2;0.65;a;0.074;0.032;0.054;0.050;0.036;0.054;0.065;0.044;0.034
C.13.9-2;0.65;b;0.013;0.006;0.014;0.009;0.004;0.007;0.014;0.009;0.005
C.13.9-2;0.60;a;0.081;0.034;0.062;0.053;0.037;0.056;0.073;0.048;0.036
C.13.9-2;0.60;b;0.010;0.004;0.011;0.007;0.003;0.006;0.012;0.007;0.004
C.13.9-2;0.55;a;0.088;0.035;0.071;0.056;0.038;0.058;0.081;0.052;0.037
C.13.9-2;0.55;b;0.008;0.003;0.009;0.005;0.002;0.004;0.009;0.005;0.003
C.13.9-2;0.50;a;0.095;0.037;0.080;0.059;0.039;0.061;0.089;0.056;0.038
C.13.9-2;0.50;b;0.006;0.002;0.007;0.004;0.001;0.003;0.007;0.004;0.002
C.13.9-3;1.00;a;0.036;0.027;0.027;0.032;0.032;0.035;0.032;0.028;0.030
C.13.9-3;1.00;b;0.036;0.027;0.032;0.032;0.027;0.032;0.035;0.030;0.028
C.13.9-3;0.95;a;0.040;0.030;0.031;0.035;0.034;0.038;0.036;0.031;0.032
C.13.9-3;0.95;b;0.033;0.025;0.029;0.029;0.024;0.029;0.032;0.027;0.025
C.13.9-3;0.90;a;0.045;0.034;0.035;0.039;0.037;0.042;0.040;0.035;0.036
C.13.9-3;0.90;b;0.029;0.022;0.027;0.026;0.021;0.025;0.029;0.024;0.022
C.13.9-3;0.85;a;0.050;0.037;0.040;0.043;0.041;0.046;0.045;0.040;0.039
C.13.9-3;0.85;b;0.026;0.019;0.024;0.023;0.019;0.022;0.026;0.022;0.020
C.13.9-3;0.80;a;0.056;0.041;0.045;0.048;0.044;0.051;0.051;0.044;0.042
C.13.9-3;0.80;b;0.023;0.017;0.022;0.020;0.016;0.019;0.023;0.019;0.017
C.13.9-3;0.75;a;0.061;0.045;0.051;0.052;0.047;0.055;0.056;0.049;0.046
C.13.9-3;0.75;b;0.019;0.014;0.019;0.016;0.013;0.016;0.020;0.016;0.013
C.13.9-3;0.70;a;0.068;0.049;0.057;0.057;0.051;0.060;0.063;0.054;0.050
C.13.9-3;0.70;b;0.016;0.012;0.016;0.014;0.011;0.013;0.017;0.014;0.011
C.13.9-3;0.65;a;0.074;0.053;0.064;0.062;0.055;0.064;0.070;0.059;0.054
C.13.9-3;0.65;b;0.013;0.010;0.014;0.011;0.009;0.010;0.014;0.011;0.009
C.13.9-3;0.60;a;0.081;0.058;0.071;0.067;0.059;0.068;0.077;0.065;0.059
C.13.9-3;0.60;b;0.010;0.007;0.011;0.009;0.007;0.008;0.011;0.009;0.007
C.13.9-3;0.55;a;0.088;0.062;0.080;0.072;0.063;0.073;0.085;0.070;0.063
C.13.9-3;0.55;b;0.008;0.006;0.009;0.007;0.005;0.006;0.009;0.007;0.006
C.13.9-3;0.50;a;0.095;0.066;0.088;0.077;0.067;0.078;0.092;0.076;0.067
C.13.9-3;0.50;b;0.006;0.004;0.007;0.005;0.004;0.005;0.007;0.005;0.004
C.13.9-4;1.00;a;0.50;0.50;0.17;0.50;0.83;0.71;0.29;0.33;0.67
C.13.9-4;1.00;b;0.50;0.50;0.83;0.50;0.17;0.29;0.71;0.67;0.33
C.13.9-4;0.95;a;0.55;0.55;0.20;0.55;0.86;0.75;0.33;0.38;0.71
C.13.9-4;0.95;b;0.45;0.45;0.80;0.45;0.14;0.25;0.67;0.62;0.29
C.13.9-4;0.90;a;0.60;0.60;0.23;0.60;0.88;0.79;0.38;0.43;0.75
C.13.9-4;0.90;b;0.40;0.40;0.77;0.40;0.12;0.21;0.62;0.57;0.25
C.13.9-4;0.85;a;0.66;0.66;0.28;0.66;0.90;0.83;0.43;0.49;0.79
C.13.9-4;0.85;b;0.34;0.34;0.72;0.34;0.10;0.17;0.57;0.51;0.21
C.13.9-4;0.80;a;0.71;0.71;0.33;0.71;0.92;0.86;0.49;0.55;0.83
C.13.9-4;0.80;b;0.29;0.29;0.67;0.29;0.08;0.14;0.51;0.45;0.17
C.13.9-4;0.75;a;0.76;0.76;0.39;0.76;0.94;0.88;0.56;0.61;0.86
C.13.9-4;0.75;b;0.24;0.24;0.61;0.24;0.06;0.12;0.44;0.39;0.14
C.13.9-4;0.70;a;0.81;0.81;0.45;0.81;0.95;0.91;0.62;0.68;0.89
C.13.9-4;0.70;b;0.19;0.19;0.55;0.19;0.05;0.09;0.38;0.32;0.11
C.13.9-4;0.65;a;0.85;0.85;0.53;0.85;0.96;0.93;0.69;0.74;0.92
C.13.9-4;0.65;b;0.15;0.15;0.47;0.15;0.04;0.07;0.31;0.26;0.08
C.13.9-4;0.60;a;0.89;0.89;0.61;0.89;0.97;0.95;0.76;0.80;0.94
C.13.9-4;0.60;b;0.11;0.11;0.39;0.11;0.03;0.05;0.24;0.20;0.06
C.13.9-4;0.55;a;0.92;0.92;0.69;0.92;0.98;0.96;0.81;0.85;0.95
C.13.9-4;0.55;b;0.08;0.08;0.31;0.08;0.02;0.04;0.19;0.15;0.05
C.13.9-4;0.50;a;0.94;0.94;0.76;0.94;0.99;0.97;0.86;0.89;0.97
C.13.9-4;0.50;b;0.06;0.06;0.24;0.06;0.01;0.03;0.14;0.11;0.03
```
Para valores intermedios de m la norma no escribe regla; lo usual es interpolar linealmente (criterio no escrito en la fuente → documentarlo en la app).

## 3. Método directo de diseño (NSR §C.13.6, PDF p. 271-278; SI)

**Limitaciones (§C.13.6.1):** mínimo 3 vanos continuos en cada dirección; paneles rectangulares con relación luz larga/corta (centro a centro) ≤ 2; luces sucesivas que no difieran en más de 1/3
de la mayor; columnas desalineadas ≤ 10 % de la luz; sólo cargas gravitacionales uniformes, con carga viva no mayorada ≤ 2 veces la muerta no mayorada; y, con vigas entre apoyos en todos los lados:
```
0.2 ≤ αf1·ℓ2² / (αf2·ℓ1²) ≤ 5.0        (C.13-2)          αf = Ecb·Ib/(Ecs·Is)        (C.13-3)
```
**Momento estático total (§C.13.6.2):**
```
Mo = qu·ℓ2·ℓn²/8        (C.13-4)       ℓn = luz libre en la dirección del análisis, ℓn ≥ 0.65·ℓ1 ;  ℓ2 = ancho transversal de la franja
```
**Reparto longitudinal (§C.13.6.3):** vano interior: M− = 0.65·Mo, M+ = 0.35·Mo. Vano extremo (tabla de §C.13.6.3.3):
```
momento;borde_ext_no_restringido;losa_con_vigas_entre_todos_los_apoyos;sin_vigas_interiores_sin_viga_de_borde;sin_vigas_interiores_con_viga_de_borde;borde_ext_totalmente_restringido
negativo_interior;0.75;0.70;0.70;0.70;0.65
positivo;0.63;0.57;0.52;0.50;0.35
negativo_exterior;0;0.16;0.26;0.30;0.65
```
§C.13.6.3.6: el momento por carga gravitacional a transferir entre losa y columna de borde es 0.3·Mo.

**Reparto transversal a la franja de columna (§C.13.6.4), porcentaje del momento (interpolación lineal entre valores):**
```
momento;alfa_f1_l2_l1;beta_t;l2_l1_0.5;l2_l1_1.0;l2_l1_2.0
negativo_interior;0;-;75;75;75
negativo_interior;>=1.0;-;90;75;45
negativo_exterior;0;0;100;100;100
negativo_exterior;0;>=2.5;75;75;75
negativo_exterior;>=1.0;0;100;100;100
negativo_exterior;>=1.0;>=2.5;90;75;45
positivo;0;-;60;60;60
positivo;>=1.0;-;90;75;45
```
```
βt = Ecb·C/(2·Ecs·Is)        (C.13-5)          C = Σ (1 − 0.63·x/y)·x³·y/3        (C.13-6)   (x = lado corto, y = lado largo de cada rectángulo de la sección de la viga de borde)
```
**Vigas (§C.13.6.5):** toman el 85 % del momento de la franja de columna si αf1·ℓ2/ℓ1 ≥ 1.0; interpolación lineal entre 85 % y 0 % para valores entre 1.0 y 0.
**Franja de columna (§C.13.2.1):** ancho a cada lado del eje de columnas = 0.25·ℓ2 ó 0.25·ℓ1, el menor. La franja central toma el resto del momento.
Factores de las columnas (C.13.6.9) y cortante en losas con vigas (C.13.6.8): no transcritos (PDF p. 277-278).

**Losas en una dirección / vigas continuas — coeficientes aproximados (NSR §C.13.5.5, PDF p. 270-271):**
```
momento;coeficiente (por wu·ℓn²)
positivo vano extremo, extremo discontinuo no restringido;1/11
positivo vano extremo, extremo discontinuo monolítico con el apoyo;1/14
positivo vanos interiores;1/16
negativo cara exterior del primer apoyo interior, dos vanos;1/9
negativo cara exterior del primer apoyo interior, más de dos vanos;1/10
negativo demás caras de apoyos interiores;1/11
negativo en todos los apoyos para losas con luz ≤ 3 m (y vigas con columnas muy rígidas);1/12
negativo cara interior del apoyo exterior, apoyo = viga de borde;1/24
negativo cara interior del apoyo exterior, apoyo = columna;1/16
cortante en la cara del primer apoyo interior;1.15·wu·ℓn/2
cortante en los demás apoyos;wu·ℓn/2
```
(EST-016 PDF p. 16 usa «ACI 6.5.2 (1/14, 1/9, 1/16)» para una losa de dos vanos: mismos coeficientes.)

## 4. Espesor mínimo (NSR §C.9.5.3, PDF p. 143-145)

**Losas sin vigas interiores — tabla C.9.5(c)** (ℓn = luz libre en la dirección larga, cara a cara de apoyos):
```
fy_MPa;sin_abacos_ext_sin_viga_borde;sin_abacos_ext_con_viga_borde;sin_abacos_interior;con_abacos_ext_sin_viga_borde;con_abacos_ext_con_viga_borde;con_abacos_interior
280;ln/33;ln/36;ln/36;ln/36;ln/40;ln/40
420;ln/30;ln/33;ln/33;ln/33;ln/36;ln/36
520;ln/28;ln/31;ln/31;ln/31;ln/34;ln/34
```
Mínimos absolutos: 125 mm sin ábacos; 100 mm con ábacos (C.9.5.3.2).

**Losas con vigas entre los apoyos en todos los lados (§C.9.5.3.3):**
```
αfm ≤ 0.2:           se aplica la tabla C.9.5(c) (C.9.5.3.2)
0.2 < αfm ≤ 2.0:     h = ℓn·(0.8 + fy/1400) / [36 + 5·β·(αfm − 0.2)]  ≥ 125 mm        (C.9-12)
αfm > 2.0:           h = ℓn·(0.8 + fy/1400) / (36 + 9·β)             ≥  90 mm        (C.9-13)
mks: fy/14000 [kgf/cm²], mínimos 12.5 cm y 9 cm
```
β = relación luz libre larga / luz libre corta; αfm = promedio de αf de las vigas en los bordes del panel. En bordes discontinuos: viga de borde con αf ≥ 0.80, o aumentar el espesor 10 % en ese panel.
**Losas en una dirección:** tabla C.9.5(a): ℓ/20, ℓ/24, ℓ/28, ℓ/10 (ver `viga.md` §5).

## 5. Acero mínimo y separaciones

- NSR §C.13.3.1 (PDF p. 263): el área de refuerzo en cada dirección ≥ la de §C.7.12.2.1 (retracción y temperatura): **0.0018·b·h** para Grado 420 (0.0020 para Grado 280/350), nunca < 0.0014.
- §C.13.3.2: separación en secciones críticas ≤ **2·h** (losas macizas en dos direcciones); retracción y temperatura: ≤ 5h y 450 mm (C.7.12.2.2).
- Losas en una dirección (§C.10.5.4): mismo As,mín; separación ≤ 3h y 450 mm.
- Cortante: como viga ancha `Vc = 0.17·λ·√f'c·b·d` (C.11-3) con φ = 0.75; no se exige Av,mín en losas sólidas (C.11.4.6.1(a)); punzonamiento en losas sobre columnas: (C.11-31/32/33), ver `zapata.md` §4.

## 6. Ejemplos / casos de prueba

**No hay en Drive ningún ejemplo resuelto de losa en dos direcciones** (ni por coeficientes ni por método directo). Comprobaciones parciales con memoria (EST-016, losa en una dirección, f'c = 25 MPa):
φVc = 98.2 kN/m con d = 154 mm ✔; 66.3 kN/m con d = 104 mm ✔; armadura de reparto «ρ total = 0,0020»; flechas límite ℓ/360 y ℓ/240 ✔ (detalle en `viga.md` §8).

**Caso de regresión calculado por el redactor (NO proviene de Drive; sólo aplica las tablas y ecuaciones de §2):**
panel **caso 2** (cuatro bordes continuos), ℓna = 4.0 m, ℓnb = 5.0 m → m = 0.80; qDu = 6.0 kN/m², qLu = 8.0 kN/m², qu = 14.0 kN/m².
```
resultado;coeficiente;valor
Ma_neg_kNm_m;0.065;14.56
Mb_neg_kNm_m;0.027;9.45
Ma_pos_D_kNm_m;0.026;2.496
Ma_pos_L_kNm_m;0.041;5.248
Ma_pos_total_kNm_m;-;7.744
Mb_pos_D_kNm_m;0.011;1.650
Mb_pos_L_kNm_m;0.017;3.400
Mb_pos_total_kNm_m;-;5.050
carga_dir_a_kN_m2;0.71;9.94
carga_dir_b_kN_m2;0.29;4.06
```
Espesor (C.9-12) con ℓn = 5000 mm, fy = 420 MPa, β = 1.25, αfm = 1.0: h = 5000·1.1/(36 + 5·1.25·0.8) = 134.1 mm; (C.9-13) con αfm > 2: h = 5000·1.1/(36 + 11.25) = 116.4 mm.
Método directo: qu = 14 kN/m², ℓ2 = 5.0 m, ℓn = 4.6 m → Mo = 14·5·4.6²/8 = 185.15 kN·m; vano interior: M− = 120.35, M+ = 64.80 kN·m.

## 7. NO ENCONTRADO (losas)

1. Tablas de **Marcus** y de **Czerny** (y de Bares/Kalmanok): no están en Drive.
2. Texto original del **ACI 318-63** (Método 3): sólo su reproducción en NSR-10 §C.13.9 (que es la que se transcribe).
3. Texto de **ACI 318-19 / NB 1225001** cap. 8 (losas en dos direcciones): espesores mínimos y método directo sólo según NSR-10 = ACI 318-08.
4. **Ejemplo resuelto** de losa en dos direcciones por coeficientes o por método directo (con valores de referencia), y de losa nervada/reticular.
5. Regla escrita de interpolación de los coeficientes para m intermedio.
6. Método del pórtico equivalente (NSR §C.13.7) y transferencia de momento losa-columna (γf, γv; §C.13.5.3 y C.11.11.7): existen en NSR-10 pero no se transcribieron.
7. Los archivos «losas.pdf», «LOSAS NERVADAS.pdf» y el folleto del curso SAFE no contienen ecuaciones ni tablas utilizables.

---

## 8. Decisiones de Claude para FRAVA Losa (tarea 108)

No es fuente: es cómo se combinan las ecuaciones de esta ficha en la app. Todo queda a la vista en la memoria.

1. **Norma declarada:** «ACI 318-08, según el texto de NSR-10 Título C». La app no dice que cumple NB 1225001 ni ACI 318-19.
2. **Panel por coeficientes (§2):** losa maciza apoyada en sus cuatro bordes sobre muros o vigas rígidas (C.13.9.1). `la` es
   la luz libre corta y `lb` la larga. Con `la/lb < 0,5` la app lo rechaza y avisa que trabaja en una dirección.
3. **Interpolación:** lineal en `m` entre las filas de las tablas. La norma no escribe la regla (§7.5); la memoria lo dice.
4. **Cargas:** `qDu = factorMuerta·(peso propio + carga muerta)` y `qLu = factorViva·carga viva`, con 1,2 y 1,6 por defecto
   (C.9-2). El peso propio es `pesoHormigon·h`; `pesoHormigon` es un dato editable, 24 kN/m³ por defecto.
5. **Borde discontinuo:** el momento negativo es un tercio del positivo de esa dirección (C.13.9.4). Bordes continuos por
   caso según §2.2: en la dirección corta cuentan los bordes largos y viceversa.
6. **Armado por metro de ancho:** acero de la luz corta en la capa exterior, `dA = h − recubrimiento − diametro/2`, y el de
   la luz larga encima, `dB = dA − diametro`. Acero mínimo de C.7.12.2.1 según `fy`. Separación máxima `min(2h, 450 mm)`
   (C.13.3.2 y C.7.12.2.2), redondeada hacia abajo a múltiplos de 10 mm. Se comprueba `φMn ≥ M` y `εt ≥ 0,004`.
7. **Cortante:** la carga se reparte con la tabla C.13.9-4; `Vua = qa·qu·la/2` y `Vub = qb·qu·lb/2`, contra
   `φVc = 0,75·0,17·√f'c·1000·d` (C.11-3). Las mismas reacciones son la carga sobre las vigas de apoyo, por cada panel que
   llega a la viga; la de la viga corta no baja de `qu·la/3` (C.13.9.10.1).
8. **Espesor mínimo:** (C.9-13), porque el método exige apoyos rígidos (`αfm > 2`).
9. **Método directo (§3):** solo losa sin vigas interiores (`αf1 = 0`). Da `Mo`, el reparto longitudinal del vano interior
   o extremo y el reparto transversal: franja de columna 75 % del negativo interior, 60 % del positivo y, del negativo
   exterior, 100 % con `βt = 0` hasta 75 % con `βt ≥ 2,5`, interpolando linealmente. No arma ni revisa el punzonamiento.
