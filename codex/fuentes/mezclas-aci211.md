# Ficha de fuentes verificadas — Diseño de mezclas de hormigón (ACI 211.1)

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
> **RESULTADO PRINCIPAL DE ESTA FICHA:** el documento **ACI 211.1 no está en Drive**, ni ningún libro o apunte que reproduzca sus tablas
> (búsquedas por título y por texto completo: «ACI 211», «211.1», «diseño de mezclas», «dosificación», «agua de mezclado», «aire incorporado», «asentamiento» + «tamaño máximo»,
> «volumen de agregado grueso», «módulo de fineza/finura», «resistencia promedio requerida», «volumen absoluto»). Por tanto **las tablas de ACI 211.1 NO se transcriben aquí**
> (no se completan de memoria). Lo que sí hay: (a) el **procedimiento de cálculo** por volumen absoluto y la corrección por humedad/absorción, en una planilla boliviana (CHARCAS) con un
> ejemplo numérico completo cuyos valores de tabla fueron tecleados a mano; (b) en NSR-10 (ACI 318-08): **resistencia promedio requerida f'cr** y **límites por durabilidad** (a/mc máx., f'c mín., aire).

## 1. Procedimiento ACI 211.1 según CHARCAS (hoja «Metodo ACI»)

Encabezado literal (celdas B7-B8): «DOSIFICACION DE HORMIGON — METODO DE LA A.C.I. (Del Comité 211.1)». Comentarios (A103-A104): «Terminología según CBH - 87 (Codigo Boliviano del Hormigon)»,
«Calculado a partir del Metodo ACI 211.1». Unidades: pesos específicos relativos (adimensionales), pesos unitarios en kg/m³, agua en l/m³, resistencias en kg/cm², humedad y absorción en %.

Pasos y fórmulas (transcripción de las fórmulas de celda; nombres de la planilla):

```
Datos: P.e. (peso específico), % Hum., % Abs., P.U.c (peso unitario compactado), P.U.s (suelto) de grava y arena; P.e. de agua y cemento;
       Tipo de hormigón Hº [MPa]; Mfar (módulo de fineza de la arena); TMN; Asent. [cm]
       Aviso de celda G18: =IF(Mf<=3.2, IF(Mf>=2.4,"","Arena Fina"), "Arena Gruesa")      -> rango admitido de Mf: 2.4 a 3.2

1. RESISTENCIA MEDIA NECESARIA EN LABORATORIO
   fck = Hº·10.2                 [kg/cm²]                     (C23)
   fcm = 1.35·fck + 15           [kg/cm²]  «Condiciones de Ejecución: Buenas»   (C29)   <- criterio CBH-87, NO es la f'cr de ACI
2. VOLUMEN DE AGUA     A  [lt/m³ Hº]  = f(TMN, Asent.)        (C35, valor tecleado; la tabla no está en la planilla)
   Aire incorporado [%]                                        (C37, valor tecleado)
3. RELACION AGUA/CEMENTO   a/c = f(fcm)                        (C43, valor tecleado)
4. CANTIDAD DE CEMENTO     C = A/(a/c)                         (F47)  [kg/m³]
5. CANTIDAD DE GRAVA       VG = f(Mfar, TMN)                   (C54, valor tecleado; volumen de grava compactada por m³ de hormigón)
                           PG = VG·P.U.c_grava                 (C56)  [kg/m³]
6. CANTIDAD DE ARENA (volumen absoluto)
   VAr = 1 − [ A/(Pe_agua·1000) + Aire/100 + PG/(Pe_grava·1000) + C/(Pe_cemento·1000) ]     (C60)  [m³/m³]
   PAr = VAr·Pe_arena·1000                                     (C62)  [kg/m³]
7. CORRECCION POR HUMEDAD Y ABSORCION
   PH2O = A − [ PAr·(Hum_ar − Abs_ar)/100 + PG·(Hum_g − Abs_g)/100 ]                       (C68)  [l/m³]
8. PESOS HUMEDOS
   PhAr = PAr·(1 + Hum_ar/100)      (C72)          PhG = PG·(1 + Hum_g/100)      (C74)
9. TABLA RESUMEN: relación en peso = peso húmedo / peso de cemento; por bolsa = relación · 50 kg; por volumen = peso / (Pe·1000)
```

### 1.1 Ejemplo numérico completo (CHARCAS) — caso de prueba

Entradas (legibles por programa, `clave;valor`):
```
Pe_agua;1
Pe_cemento;3.04
Pe_grava;2.547
Hum_grava_pct;2.8
Abs_grava_pct;2.6
PUc_grava_kg_m3;1629
PUs_grava_kg_m3;1523
Pe_arena;2.611
Hum_arena_pct;4.8
Abs_arena_pct;1.0
PUc_arena_kg_m3;1631
PUs_arena_kg_m3;1494
tipo_hormigon_MPa;21
Mf_arena;2.7
TMN;1/2"
asentamiento_cm;7
agua_A_l_m3;200            (tecleado en la planilla)
aire_pct;2.5               (tecleado)
a_c;0.464285714285714      (tecleado)
VG;0.57                    (tecleado)
```
Salidas de la planilla y **Verificación** en Python con las fórmulas de arriba (todas coinciden):
```
resultado;planilla;python
fck_kg_cm2;214.2;214.2
fcm_kg_cm2;304.17;304.17
cemento_C_kg_m3;430.769;430.769
PG_grava_seca_kg_m3;928.53;928.53
VAr_m3;0.268741;0.268741
PAr_arena_seca_kg_m3;701.6835;701.6835
agua_corregida_l_m3;171.479;171.479
PhAr_arena_humeda_kg_m3;735.364;735.364
PhG_grava_humeda_kg_m3;954.529;954.529
relacion_agua;0.398;0.3981
relacion_grava;2.2159;2.2159
relacion_arena;1.7071;1.7071
bolsa50_agua_l;19.90;19.90
bolsa50_grava_kg;110.79;110.79
bolsa50_arena_kg;85.35;85.35
```
⚠ Los cuatro valores «de tabla» (A = 200 l/m³ para TMN 1/2" y asentamiento 7 cm; aire 2.5 %; a/c = 0.4643 para fcm = 304 kg/cm²; VG = 0.57 para Mf 2.7 y TMN 1/2")
son **un solo punto** de cada tabla ACI 211.1 y están tecleados sin fuente en la planilla; sirven como caso de prueba, no como tabla.
⚠ La planilla calcula la resistencia media con CBH-87 (`fcm = 1.35·fck + 15`, control «Buenas»), no con ACI 318.

## 2. Resistencia promedio requerida f'cr (NSR-10 §C.5.3 = ACI 318-08 §5.3; SI, MPa) — PDF p. 82-84

Tabla C.5.3.1.2, factor de modificación de la desviación estándar con menos de 30 ensayos (interpolar):
```
n_ensayos;factor
15;1.16
20;1.08
25;1.03
30;1.00
```
(«Menos de 15: emplee la tabla C.5.3.2.2».)

Tabla C.5.3.2.1 (con desviación estándar ss):
```
f'c ≤ 35 MPa:  f'cr = mayor de   f'c + 1.34·ss   (C.5-1)   y   f'c + 2.33·ss − 3.5    (C.5-2)
f'c > 35 MPa:  f'cr = mayor de   f'c + 1.34·ss   (C.5-1)   y   0.90·f'c + 2.33·ss     (C.5-3)
mks (Apéndice C-F): (C.5-2) f'cr = f'c + 2.33·ss − 35  [kgf/cm²]
```
Tabla C.5.3.2.2 (sin datos para establecer ss):
```
rango_fc_MPa;fcr_MPa;fcr_mks_kgf_cm2
f'c < 21;f'c + 7.0;f'c + 70
21 ≤ f'c ≤ 35;f'c + 8.3;f'c + 84
f'c > 35;1.10·f'c + 5.0;1.10·f'c + 50
```
Verificación de coherencia: para Hº 21 MPa, NSR/ACI 318-08 da f'cr = 21 + 8.3 = 29.3 MPa; CHARCAS (CBH-87) usa fcm = 304.17 kg/cm² (≈ 29.8 MPa con 10.2 kg/cm² por MPa). Son criterios distintos; no mezclar.

## 3. Límites por durabilidad (NSR-10 §C.4 = ACI 318-08 cap. 4) — PDF p. 72-75

Tabla C.4.2.1 (clases de exposición), resumida literalmente: F0 no expuesto a congelamiento-deshielo; F1 expuesto con humedad ocasional; F2 en contacto continuo con humedad;
F3 ídem y con químicos descongelantes. S0 sulfato soluble en suelo SO4 < 0.10 % en peso (agua < 150 ppm); S1 0.10 ≤ SO4 < 0.20 % (150 ≤ SO4 < 1500 ppm, agua marina);
S2 0.20 ≤ SO4 ≤ 2.00 % (1500 a 10000 ppm); S3 SO4 > 2.00 % (> 10000 ppm). P0 sin requisito de baja permeabilidad; P1 con requisito. C0 seco o protegido de la humedad;
C1 expuesto a humedad sin cloruros externos; C2 expuesto a humedad y a cloruros externos (descongelantes, sal, agua salobre o de mar).

Tabla C.4.3.1 (requisitos; a/mc = agua/material cementante):
```
clase;a_mc_max;fc_min_MPa;requisito_adicional
F0;N/A;17;N/A
F1;0.45;31;aire según tabla C.4.4.1
F2;0.45;31;aire según tabla C.4.4.1
F3;0.45;31;aire según tabla C.4.4.1 y límites de cementantes tabla C.4.4.2
S0;N/A;17;sin restricción de tipo de cemento
S1;0.50;28;ASTM C150 tipo II; C595 IP(MS), IS(<70)(MS); C1157 MS
S2;0.45;31;ASTM C150 tipo V; C595 IP(HS), IS(<70)(HS); C1157 HS; no se permite cloruro de calcio
S3;0.45;31;tipo V + puzolanas o escoria; IP(HS) o IS(<70)(HS) + puzolanas o escoria; HS + puzolanas o escoria; no se permite cloruro de calcio
P0;N/A;17;ninguno
P1;0.50;28;ninguno
C0;N/A;17;cloruro soluble máx. 1.00 % (reforzado) / 0.06 % (preesforzado), en peso de cemento
C1;0.50;17;cloruro soluble máx. 0.30 % / 0.06 %
C2;0.40;35;cloruro soluble máx. 0.15 % / 0.06 %; C.7.7.6 y C.18.16
```
⚠ En la extracción de texto el valor «0.20» del límite S1/S2 aparece truncado («0.10 ≤ SO4 < 0», «0.20 ≤ SO4 ≤ 2»); se completó con el encabezado de S3 («> 2.00») y la continuidad de rangos. Revisar en el PDF p. 73 antes de usar.

Tabla C.4.4.1, contenido total de aire para concreto expuesto a congelamiento y deshielo (PDF p. 75):
```
TMN_mm;aire_F1_pct;aire_F2_F3_pct
9.5;6;7.5
12.5;5.5;7
19.0;5;6
25.0;4.5;6
37.5;4.5;5.5
50;4;5
75;3.5;4.5
```
(§C.4.4.1: tolerancia y reducciones no transcritas; ver PDF p. 75.) No hay en Drive una tabla de durabilidad de CBH-87 ni de NB 1225001.

### 3.1 Aire, cementantes y cloruros (NSR-10, PDF p. 73-78, leídas en imagen)

- **Límite S1/S2 en suelo.** El PDF de Drive corta la celda («0.10 ≤ SO4 < 0»). El 0.20 se deduce de la fila S2, que empieza en 0.20.
- **C.4.4.1 (p. 77).** Tolerancia del aire incorporado ±1.5 %. Con f'c > 35 MPa se puede reducir el aire de la tabla en 1 %. Los contenidos valen para la mezcla total.
- **Tabla C.4.4.2 (p. 78), solo F3.** Máximos en % del total de cementantes, contando lo que ya trae el cemento adicionado: ceniza u otras puzolanas 25; escoria 50; humo de sílice 10; suma de las tres 50; puzolanas más humo de sílice 35.
- **Sulfatos, tabla C.4.3.1 (p. 74).** S1: II, IP(MS), IS(<70)(MS), MS. S2: V, IP(HS), IS(<70)(HS), HS. S3: los de S2 **y además** puzolana o escoria, en cantidad no menor que la probada por experiencia o ensayada según C.4.5.1.
  - Nota ‡: tipo I o III u otro, si su C3A es menor que 8 % (S1) o 5 % (S2).
  - Nota †: en agua marina, otros pórtland con C3A de hasta 10 % si a/mc ≤ 0.40.
  - Cloruro de calcio: no se permite en S2 ni S3.
  - Inferencia propia, no dicha por la tabla: un cemento apto para S2 se acepta también en S1.
- **Tabla C.4.5.1 (p. 78).** Expansión máxima por ASTM C1012 de otra combinación de cementantes. S1: 0.10 % a 6 meses. S2: 0.05 % a 6 meses, o 0.10 % a 12 meses si no se alcanza el primero. S3: 0.10 % a 18 meses. Es la vía para un cemento boliviano IP sin designación MS o HS.
- **Cloruros (p. 74 y 76).** Ion cloruro soluble en agua, en % del peso de cemento, medido entre 28 y 42 días: C0 1.00, C1 0.30, C2 0.15; preesforzado 0.06 siempre. CR4.3.1: se puede estimar primero el total sumando los componentes. Si excede el límite, puede hacer falta el ensayo, porque una parte es insoluble o queda fijada en el cemento.

### 3.2 Mezclas de prueba (NSR-10 C.5.3.3.2 y C.5.4, PDF p. 85-86)

- Materiales de la obra. Varias dosificaciones que **abarquen f'cr** y cumplan C.4.
- Asentamiento dentro del rango especificado; con aire incorporado, dentro de su tolerancia.
- Por mezcla, al menos **dos** cilindros de 150 × 300 mm o **tres** de 100 × 200 mm, a 28 días o a la edad fijada para f'c.
- CR5.3.3.2(e): los resultados se analizan con gráfica o regresión para obtener la a/mc.
- CR5.3.3: con f'c > 35 MPa y mezclas de laboratorio, puede ser adecuado aumentar f'cr.
- C.5.4.1: sin registros ni mezclas de prueba, f'cr ≥ f'c + 8.3 MPa, con aprobación del diseñador y nunca con f'c > 35 MPa.

## 4. Dosificaciones reales de proyecto (para contraste, no son el método)

**DOSIF (PTAR Puchukollo, LABOMAT, 2021), PDF p. 5** — cemento Viacha Especial IP-40, asentamiento 9 cm (p. 4), control «Buenas» CBH, sin aditivos; dosificación en peso por 50 kg de cemento:
```
tabla;hormigon;cemento_kg;agua_l;arena_kg;grava_3_4_kg;origen_aridos
1;H-25;50.0;24.0;131.7;34.8;Vilaque, Nueva Esperanza
1;H-21;50.0;26.0;150.4;29.8;Vilaque, Nueva Esperanza
1;H-12.5;50.0;35.5;201.7;63.9;Vilaque, Nueva Esperanza
2;H-25;50.0;37.5;294.8;74.9;Vilaque, Torrez
2;H-10;50.0;26.0;150.4;29.8;Vilaque, Torrez
```
⚠ Valores tal como salen del PDF; son poco verosímiles (arena/cemento de 2.6 a 5.9 con muy poca grava; la Tabla 2 H-10 repite la fila H-21 de la Tabla 1). Las planillas del laboratorio
están escaneadas (PDF p. 11-23, sin texto) y no se pudieron leer. **No usar como caso de prueba.**

**OPTIM, Tabla 8 (PDF p. 12)** — mezclas de 21 MPa, no aireadas, asentamiento 50 mm, «metodología ACI 211», cemento 266 kg/m³ en todas; fila 1 (3F1G): partes 1 : 4.408 : 4.057,
a/c 0.555, agregado fino 1172.6 kg, grueso 1079.3 kg, agua 147.7 l (266·0.555 = 147.6 ✔). El artículo no publica las propiedades de áridos necesarias para reproducir el cálculo.

## 5. NO ENCONTRADO (diseño de mezclas)

1. **ACI 211.1** (cualquier edición) y cualquier libro/apunte con sus tablas.
2. **Tabla de agua de mezclado y aire atrapado** por asentamiento y tamaño máximo (con y sin aire incorporado). Sólo un punto tecleado: TMN 1/2", asentamiento 7 cm → 200 l/m³, aire 2.5 %.
3. **Tabla a/c vs resistencia** (con y sin aire incorporado). Sólo un punto tecleado: fcm 304 kg/cm² → a/c 0.4643.
4. **Tabla de volumen de agregado grueso** (varillado en seco) por TMN y módulo de fineza. Sólo un punto: TMN 1/2", Mf 2.7 → 0.57.
5. Asentamientos recomendados por tipo de obra; primera estimación del peso del hormigón fresco (método por peso); ajuste de mezclas de prueba.
6. Límites de durabilidad de ACI 211.1 (a/c máximo por exposición) y de CBH-87 / NB 1225001. Sólo los de NSR-10 (ACI 318-08) de §3.
7. Texto de CBH-87 (origen de `fcm = 1.35·fck + 15` y de las «condiciones de ejecución»): sólo aparece la fórmula en la planilla, sin la tabla de las demás condiciones.
