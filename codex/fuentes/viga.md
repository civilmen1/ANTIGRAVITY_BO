# Ficha de fuentes verificadas — Viga de hormigón armado a flexión y corte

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

## 2. Flexión: hipótesis y resistencia nominal

**NSR §C.10.2 (PDF p. 149-150):** εcu = 0.003 (C.10.2.3); `fs = Es·εs ≤ fy` (C.10.2.4); sin tracción del concreto (C.10.2.5); bloque rectangular `0.85·f'c` con `a = β1·c` (C.10.2.7.1);
β1 = 0.85 para 17 ≤ f'c ≤ 28 MPa, baja 0.05 por cada 7 MPa sobre 28, mínimo 0.65 (C.10.2.7.3).

**McC §2.4 (libro p. 50), procedimiento literal para Mn de viga con acero de tracción:** «1. Calcular la fuerza total de tensión T = As fy. 2. Igualar la fuerza total de compresión C = 0.85f'c·ab
a la expresión As fy y despeje a. … 3. Calcular la distancia entre los centros de gravedad de T y C. (Para una viga rectangular … es igual a d − a/2.) 4. Determinar Mn, que es igual a T o C veces la distancia…»
```
Simplemente armada, rectangular:   a = As·fy/(0.85·f'c·b) ;   Mn = As·fy·(d − a/2) ;   c = a/β1 ;   εt = 0.003·(dt − c)/c
Sección no rectangular (McC Ej. 2.9):  Ac = As·fy/(0.85·f'c) ;  Mn = As·fy·(d − ȳ),  ȳ = centro de gravedad del área comprimida Ac medida desde arriba
```
- **Viga doblemente armada por resistencia (acero de compresión que fluye o no) y viga T por resistencia (a > hf): las ecuaciones de diseño NO están escritas en ninguna fuente leída** —
  NSR-10 sólo da las hipótesis (de las que se deducen) y McCormac las trata en caps. 4–5, fuera de las 80 páginas legibles. → ver «NO ENCONTRADO». Lo que sí hay de viga T: ancho efectivo (abajo)
  y análisis elástico agrietado de T y de doblemente armada (McC Ej. 2.6 y 2.7).
- **Ancho efectivo del ala, NSR §C.8.12 (PDF p. 129-130):** C.8.12.2: b ≤ 1/4 de la luz de la viga; el ala efectiva que sobresale a cada lado del alma ≤ 8·hf y ≤ 1/2 de la distancia libre a la
  siguiente alma. C.8.12.3 (losa a un solo lado): sobresale ≤ 1/12 de la luz, ≤ 6·hf, ≤ 1/2 de la distancia libre a la siguiente alma. C.8.12.4 (vigas T aisladas): hf ≥ bw/2 y ancho efectivo ≤ 4·bw.

## 3. Límites de deformación y de cuantía (NSR, PDF p. 151-155)

- §C.10.3.4: controlada por tracción si εt ≥ 0.005 (φ = 0.90). §C.10.3.3: controlada por compresión si εt ≤ εy (0.002 para Grado 420) (φ = 0.65 con estribos); transición lineal (C.9.3.2.2):
  `φ = 0.65 + (εt − εty)·0.25/(0.005 − εty)`.
- **§C.10.3.5: en elementos a flexión con Pu < 0.10·f'c·Ag, εt en resistencia nominal ≥ 0.004** (límite de cuantía máxima). ⚠ ACI 318-19 cambió este límite; ese texto no está en Drive.
- **Acero mínimo §C.10.5.1:**
```
As,mín = [0.25·√f'c/fy]·bw·d  ≥  1.4·bw·d/fy          (C.10-3)  [MPa, mm]       mks: [0.8·√f'c/fy]·bw·d ≥ 14·bw·d/fy  [kgf/cm², cm]
```
  §C.10.5.2: en elementos estáticamente determinados con el ala en tracción, bw se reemplaza por el menor de 2·bw y el ancho del ala. §C.10.5.3: no se exige lo anterior si el As provisto
  es al menos 1/3 mayor que el requerido por análisis. §C.10.5.4: losas y zapatas → cuantía de C.7.12.2.1.

## 4. Cortante (NSR Cap. C.11, PDF p. 177-191; SI)

```
φ·Vn ≥ Vu   (C.11-1)   φ = 0.75 ;    Vn = Vc + Vs   (C.11-2) ;    sección crítica a d de la cara del apoyo (C.11.1.3.1) ;   √f'c ≤ 8.3 MPa (C.11.1.2)
Vc = 0.17·λ·√f'c·bw·d                                       (C.11-3)    mks 0.53 ; US 2
Vc = 0.17·(1 + Nu/(14·Ag))·λ·√f'c·bw·d                      (C.11-4)    compresión axial, Nu/Ag en MPa
Vc = (0.16·λ·√f'c + 17·ρw·Vu·d/Mu)·bw·d ≤ 0.29·λ·√f'c·bw·d  (C.11-5)    con Vu·d/Mu ≤ 1.0        (mks del límite: 0.93)
Vc = 0.17·(1 + 0.29·Nu/Ag)·λ·√f'c·bw·d ≥ 0                  (C.11-8)    tracción axial (Nu negativo)
Vs = Av·fyt·d/s                                             (C.11-15)   estribos perpendiculares ;  fyt ≤ 420 MPa (C.11.4.2)
Vs ≤ 0.66·√f'c·bw·d                                         (C.11.4.7.9)
Separación máxima (C.11.4.5.1):  s ≤ d/2  y  s ≤ 600 mm ;   si Vs > 0.33·√f'c·bw·d  → la mitad (d/4 y 300 mm)   (C.11.4.5.3)
Refuerzo mínimo (C.11.4.6.1): obligatorio donde Vu > 0.5·φ·Vc, excepto: (a) zapatas y losas sólidas; … vigas con h ≤ 250 mm; … (lista completa en PDF p. 188-189)
Av,mín = 0.062·√f'c·bw·s/fyt  ≥  0.35·bw·s/fyt              (C.11-13)   mks: ≥ 3.5·bw·s/fyt
```
ETABS §12.14 (PDF p. 67-68) repite: «∅Vc = ∅0.17 (f'c)^1/2 bw d», «∅ = 0.75», «Av mín = 0.062 (f'c)^1/2 bw·s/fyt >= 0.35 bw·s/fyt».
§C.11.1.2 (PDF p. 177): «Los valores de √f'c usados en este Capítulo no deben exceder 8.3 MPa», salvo lo permitido en C.11.1.2.1. Los equivalentes mks de 0.062, 0.33 y 0.66 no se leyeron en el Apéndice C-F → **NO ENCONTRADO**.

## 5. Deflexiones (NSR §C.9.5, PDF p. 140-146)

Tabla C.9.5(a), altura o espesor mínimo si no se calculan deflexiones (concreto de peso normal, fy = 420 MPa; para otro fy multiplicar por `(0.4 + fy/700)`):
```
elemento;simplemente_apoyado;un_extremo_continuo;ambos_extremos_continuos;voladizo
losas macizas en una dirección;l/20;l/24;l/28;l/10
vigas o losas nervadas en una dirección;l/16;l/18.5;l/21;l/8
```
```
Ie = (Mcr/Ma)³·Ig + [1 − (Mcr/Ma)³]·Icr ≤ Ig          (C.9-8)   (Branson)
Mcr = fr·Ig/yt                                        (C.9-9)
fr = 0.62·λ·√f'c  [MPa]                               (C.9-10)   mks: 2·λ·√f'c [kgf/cm²]    US: 7.5·λ·√f'c [psi]
λΔ = ξ/(1 + 50·ρ')                                    (C.9-11)   ξ = 2.0 (5 años o más), 1.4 (12 meses), 1.2 (6 meses), 1.0 (3 meses); ρ' = As'/(b·d) en el centro de la luz (apoyo en voladizos)
```
Tabla C.9.5(b), deflexión máxima admisible: ℓ/180 (cubiertas planas sin elementos no estructurales susceptibles, inmediata por L); ℓ/360 (entrepisos ídem, inmediata por L);
ℓ/480 (elementos que soportan o están ligados a elementos no estructurales susceptibles de daño: parte de la deflexión total posterior a su colocación); ℓ/240 (ídem, no susceptibles).
- ⚠ McC §2.2 (libro p. 40) escribe «en unidades SI … fr = 0.7λ√f'c»; NSR-10/ACI 318-08 dicen **0.62**. Usar 0.62 (norma); el 0.7 del libro es redondeo de la conversión de 7.5 psi.
- **Ie de Bischoff (ACI 318-19): NO ENCONTRADO** en Drive.
- Sección agrietada transformada (McC §2.3, libro p. 43-49): n = Es/Ec; eje neutro por momentos de área: `b·x²/2 = n·As·(d − x)`; `Icr = b·x³/3 + n·As·(d − x)²`; `fc = M·x/Icr`; `fs = n·M·(d − x)/Icr`;
  con acero de compresión se usa `(2n − 1)·As'` (McC: los esfuerzos del acero comprimido se duplican por flujo plástico) y `fs' = 2n·M·(x − d')/I`.

## 6. Control de fisuración (NSR §C.10.6.4, PDF p. 156-157)

```
s = 380·(280/fs) − 2.5·cc  ≤  300·(280/fs)        (C.10-4)  [mm, MPa]     mks: s = 38·(2800/fs) − 2.5·cc ≤ 30·(2800/fs)  [cm, kgf/cm²]
```
s = separación centro a centro del refuerzo más cercano a la cara en tracción; cc = recubrimiento libre a esa cara; fs = esfuerzo en servicio, que «se puede tomar como 2/3·fy».
§C.10.6.7: si h > 900 mm debe colocarse refuerzo superficial longitudinal en ambas caras hasta h/2 desde la cara en tracción.

## 7. Longitud de desarrollo (NSR §C.12, PDF p. 230-236)

Idéntica a la sección 6 de `zapata.md` (tabla C.12.2.2: divisores 2.1 / 1.7 / 1.4 / 1.1; ecuación (C.12-1) con (cb+Ktr)/db ≤ 2.5 y Ktr = 40·Atr/(s·n); ψt = 1.3, ψe = 1.5/1.2/1.0, ψt·ψe ≤ 1.7,
ψs = 0.8/1.0; ℓd ≥ 300 mm; compresión ℓdc = máx(0.24·fy/(λ√f'c), 0.043·fy)·db ≥ 200 mm; gancho ℓdh = 0.24·ψe·fy/(λ√f'c)·db ≥ 8db y 150 mm).

## 8. Ejemplos resueltos (casos de prueba) — McCormac 10.ª ed., cap. 2 (libro p. 41-55)

Unidades US salvo el 2.10. Todos recalculados en Python (`ha/tools/verif.py`).

| # | Enunciado (datos) | Resultado del libro | Verificación |
|---|---|---|---|
| **2.1** Mcr | b = 12 plg, h = 18 plg, f'c = 4000 psi, fr = 7.5√4000, M = 25 pie-klb | Ig = 5 832 plg⁴; fr = 474 psi; f = 463 psi; Mcr = 307 152 plg-lb = 25.6 pie-klb (la hoja de cálculo del Ej. 2.11 da 307 373) | fr = 474.3; f = 463.0; Mcr = 307 373 plg-lb (25.61 pie-klb) ✔ (307 152 sale de redondear fr a 474) |
| **2.2** viga T sin agrietar | bf = 60, hf = 5, bw = 12, h = 32 plg, f'c = 3000 psi, M = 80 pie-klb, claro 24 pies | ȳ = 10.81 plg; Ig = 60 185 plg⁴; f inf = 338 psi; f sup = 172 psi; fr = 411 psi; Mcr = 97.28 pie-klb; w = 1.351 klb/pie; invertida: Mcr = 190.69 pie-klb, w = 2.648 klb/pie | 10.81; 60 185; 338; 172; 410.8; 97.22 (97.27 con fr = 411); 1.350; 190.63 (190.73); 2.648 ✔ (diferencias de redondeo ≤ 0.06 %) |
| **2.3** sección agrietada | b = 12, d = 17 plg, As = 3.00 plg², n = 9, M = 70 pie-klb | x = 6.780 plg; I = 4 067 plg⁴; fc = 1 400 psi; fs = 18 998 psi (hoja Ej. 2.12: 1 401 y 18 996) | 6.781; 4 067; 1 401; 18 996 ✔ |
| **2.4** momento admisible | misma viga; fc adm = 1 350, fs adm = 20 000 psi | Mc = 67.5 pie-klb (rige); Ms = 73.7 pie-klb | 67.5; 73.7 ✔ |
| **2.6** viga T agrietada | bf = 60, hf = 5, bw = 12, d = 28 plg, As = 4.71 plg² (6 #8), n = 9, M = 250 pie-klb | x = 5.65 plg; Icr = 24 778 plg⁴; fc = 684 psi; fs = 24 354 psi | 5.650; 24 778; 684; 24 355 ✔ |
| **2.7** doblemente armada (elástico) | b = 14, d = 17.5, d' = 2.5 plg, As = 4.00, As' = 2.00 plg², n = 10, M = 118 pie-klb; área transformada de compresión (2n − 1)·As' | x = 6.45 plg; I = 6 729 plg⁴; fc = 1 357 psi; fs' = 16 624 psi; fs = 23 253 psi | 6.454; 6 729; 1 358; 16 641; 23 243 ✔ (≤ 0.1 %: el libro redondea x a 6.45) |
| **2.8** Mn | b = 14, d = 21 plg, As = 3.00 plg², fy = 60 000, f'c = 3 000 psi | a = 5.04 plg; Mn = 3 326.4 plg-klb = 277.2 pie-klb | 5.042; 3 326.2; 277.2 ✔ |
| **2.9** Mn sección con muescas | As = 4.00 plg², fy = 60, f'c = 3 ksi, d = 21 plg; zona comprimida: 6 plg de ancho en los 6 plg superiores (36 plg²) y 18 plg de ancho debajo | Ac = 94.12 plg²; profundidad 9.23 plg; ȳ = 5.85 plg; Mn = 3 636 plg-klb = 303 pie-klb | 94.12; 9.23; 5.85; 3 636; 303.0 ✔ |
| **2.10** Mn en SI | b = 300 mm, d = 430 mm, As = 1 530 mm² (3 #25), f'c = 28 MPa, fy = 420 MPa | a = 90 mm; Mn = 2.474·10⁸ N·mm = 247.4 kN·m | 90.0; 247.4 ✔ |
| Probl. 2.49 / 2.51 / 2.53 (sólo respuestas) | b×d = 320×600, 3 #36, 28/350 MPa → 560.5 kN·m; 400×660, 3 #32, 42/420 → 644 kN·m; 300×600, 4 #36, 35/350 → 734 kN·m | — | 560.5; 643.8; 733.9 ✔ **suponiendo** As(#36) = 1006 mm² y As(#32) = 819 mm² (la Tabla B.4 del libro no está en las páginas leídas: áreas no verificadas en la fuente) |

Comprobaciones con memoria boliviana (EST-016, PDF p. 16; f'c = 25 MPa):
losa-viga de dos vanos de 4.08 m, wu = 19.0 kN/m: «con extremos articulados M−(B) = 39,4, M+ = 22,2 …; con extremos empotrados M−(B) = M−(extremo) = 26,3 y M+ = 13,1 kN·m/m» →
wu·ℓ²/8 = 39.5; 9·wu·ℓ²/128 = 22.2; wu·ℓ²/12 = 26.4; wu·ℓ²/24 = 13.2 ✔. «φVc = 98,2 kN/m» con «d = 154 mm» → 0.75·0.17·√25·1000·154 = 98.2 kN/m ✔ (y 66.3 con d = 104 ✔).
«límite ℓ/360 = 11,2 mm», «ℓ/240 = 16,9 mm» con luz libre 4.05 m → 11.25 y 16.9 ✔; flecha total con «λ = 2,0».

**Caso de regresión del redactor (no proviene de Drive):** viga bw = 300, d = 450 mm, f'c = 25, fy = 420 → As,mín = máx(0.25·5/420, 1.4/420)·300·450 = 450 mm² (rige 1.4/fy);
Vc = 0.17·5·300·450 = 114.75 kN; φVc = 86.06 kN.

## 9. NO ENCONTRADO (vigas)

1. Texto de **ACI 318-19 / NB 1225001** (Vc con efecto de tamaño y cuantía, límite de εt de 318-19, Ie de **Bischoff**, tabla 24.2.2 de deflexiones).
2. Ecuaciones y **ejemplos de diseño por resistencia** de viga **doblemente armada** (verificación de fluencia de As', As máx.) y de **viga T** (a > hf, descomposición ala/alma). Sólo hay análisis elástico (McC 2.6, 2.7) y Mn de sección no rectangular (McC 2.9).
3. Cuantía balanceada ρb y ρmáx como fórmula cerrada; tablas de ayuda (Rn, ρ).
4. **Ejemplo resuelto de cortante** (diseño de estribos) y de **deflexión** (Ie, flecha diferida) y de **fisuración** (C.10-4).
5. Ejemplo resuelto de longitud de desarrollo y empalmes; factores de empalme clase A/B (C.12.15, no leído).
6. Áreas nominales de barras SI (#25 = 510 mm² se deduce de «3 #25 = 1 530 mm²»; el resto de la Tabla B.4 de McCormac no se pudo leer).
7. Capítulos 3–8 de McCormac (diseño de vigas, T, doblemente armadas, cortante, deflexiones, adherencia): el PDF pesa 12,8 MB y sólo se leen 80 páginas.

---

## 10. Decisiones de Claude para FRAVA Viga (tarea 105)

No es fuente: es cómo se combinan las ecuaciones de esta ficha en la app. Todo queda a la vista en la memoria.

1. **Norma declarada:** «ACI 318-08, según el texto de NSR-10 Título C». La app no dice que cumple NB 1225001 ni ACI 318-19.
2. **Alcance:** viga rectangular con acero de tracción en una capa. La viga T y la doblemente armada por resistencia quedan
   fuera, porque sus ecuaciones de diseño no están en la biblioteca (§9.2).
3. **Canto útil:** `d = h − recubrimiento − estribo − diametro/2`.
4. **Flexión:** se dimensiona con `φ = 0,90` y se comprueba con las barras adoptadas: `φ` según `εt` (§3), `φMn ≥ Mu` y
   `εt ≥ 0,004` (C.10.3.5). Si no cumple, la app pide más sección; no agrega acero de compresión.
5. **Acero mínimo:** (C.10-3), con la dispensa de C.10.5.3: basta `4/3` del acero requerido si es menor que el mínimo.
6. **Fisuración:** (C.10-4) con `fs = 2/3·fy` y `cc = recubrimiento + estribo`, contra la separación entre ejes de las
   barras adoptadas.
7. **Cortante:** `Vc` de (C.11-3), estribos perpendiculares y `√f'c ≤ 8,3 MPa`. Sin estribos si `Vu ≤ 0,5·φVc`; mínimos
   si `Vu ≤ φVc`; calculados en otro caso. La separación adoptada se redondea hacia abajo a múltiplos de 10 mm. Si
   `Vs > 0,66·√f'c·bw·d`, no cumple.
8. **Flecha:** viga simplemente apoyada con carga uniforme, `δ = 5·w·L⁴/(384·Ec·Ie)` (resistencia de materiales; no es un
   criterio de norma). `Ie` de Branson (C.9-8) evaluado en cada nivel de carga, con la sección agrietada de McC §2.3 sin
   contar el acero de compresión. La flecha diferida es `λΔ` por la flecha de la carga sostenida (`wD` más la fracción
   sostenida de `wL`, 0 por defecto). Se compara la flecha inmediata por carga viva con `L/360` y la suma de la diferida
   y la de carga viva con `L/240` (límites editables, tabla C.9.5(b)).
9. **Longitud de desarrollo:** caso simplificado de la tabla C.12.2.2 para barras inferiores sin recubrimiento epóxico en
   hormigón de peso normal: `ld = fy·db/(2,1·√f'c)` hasta 20 mm y `fy·db/(1,7·√f'c)` para diámetros mayores, nunca menos
   de 300 mm. Vale con estribos al menos mínimos y separación libre no menor que `db`; la memoria lo dice.
