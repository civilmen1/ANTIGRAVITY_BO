# Ficha de fuentes verificadas — Columna de hormigón armado con diagrama de interacción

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

## 2. Hipótesis de diseño (NSR §C.10.2, PDF p. 149-150; SI)

- §C.10.2.2: las deformaciones unitarias en el refuerzo y en el concreto son directamente proporcionales a la distancia al eje neutro (compatibilidad plana).
- §C.10.2.3: **deformación unitaria máxima utilizable en la fibra extrema a compresión del concreto = 0.003**.
- §C.10.2.4: `fs = Es·εs` si εs < εy; `fs = fy` si εs ≥ εy (Es = 200 000 MPa).
- §C.10.2.5: se desprecia la resistencia a tracción del concreto.
- §C.10.2.7.1: bloque rectangular equivalente de esfuerzo `0.85·f'c` sobre una zona limitada por una recta paralela al eje neutro a `a = β1·c` de la fibra más comprimida.
- §C.10.2.7.3: **β1 = 0.85 para f'c entre 17 y 28 MPa; para f'c > 28 MPa disminuye linealmente 0.05 por cada 7 MPa por encima de 28 MPa; β1 ≥ 0.65.**
  Forma programable: `β1 = max(0.65, 0.85 − 0.05·(f'c − 28)/7)` para f'c > 28.

Punto genérico del diagrama (deducido directamente de las hipótesis anteriores para sección rectangular b×h, con capas de acero i a profundidad di desde la fibra comprimida):
```
a = β1·c (≤ h) ;  Cc = 0.85·f'c·a·b ;  εsi = 0.003·(c − di)/c ;  fsi = clip(Es·εsi, −fy, +fy)
Pn = Cc + Σ fsi·Asi ;   Mn = Cc·(h/2 − a/2) + Σ fsi·Asi·(h/2 − di)        (momento respecto al centro geométrico)
εt = 0.003·(dt − c)/c     (dt = profundidad de la capa extrema en tracción)
```
⚠ La fuente no dice si debe descontarse el concreto desplazado por las barras comprimidas (`fsi − 0.85·f'c`); es decisión de implementación, hay que documentarla.

## 3. Estados límite de la sección y φ variable (NSR §C.10.3 y §C.9.3.2, PDF p. 135-136 y 151-152)

- §C.10.3.2: **condición balanceada**: el refuerzo en tracción alcanza εy = fy/Es al mismo tiempo que el concreto alcanza 0.003.
- §C.10.3.3: sección **controlada por compresión** si εt ≤ límite de compresión = εy; para Grado 420 «se permite fijar el límite … en 0.002».
- §C.10.3.4: sección **controlada por tracción** si εt ≥ 0.005. Entre ambos límites: región de transición.
- §C.10.3.5: elementos a flexión con Pu < 0.10·f'c·Ag: εt ≥ 0.004 (ver `viga.md`).
- §C.9.3.2.1: controlada por tracción φ = 0.90. §C.9.3.2.2: controlada por compresión: con refuerzo en espiral (C.10.9.3) φ = 0.75; otros elementos reforzados φ = 0.65.
  «Para las secciones en las que εt se encuentra entre los límites para secciones controladas por compresión y las secciones controladas por tracción, se permite que φ aumente
  linealmente desde el valor correspondiente a una sección controlada por compresión hasta 0.90, en la medida que εt aumente desde el límite de deformación unitaria controlado por compresión hasta 0.005».
```
estribos:  φ = 0.65 + (εt − εty)·0.25/(0.005 − εty)      espiral:  φ = 0.75 + (εt − εty)·0.15/(0.005 − εty)        (εty = fy/Es, o 0.002 para Grado 420)
```
(La figura CR9.3.2 del comentario, PDF p. 136, da las ecuaciones cerradas para Grado 420; es imagen y no se pudo leer como texto.)

## 4. Resistencia axial máxima (NSR §C.10.3.6, PDF p. 152-153)

```
espiral (C.10.9.3 o compuestos C.10.13):   φ·Pn,máx = 0.80·φ·[0.85·f'c·(Ag − Ast) + fy·Ast]       (C.10-1)
estribos (C.7.10.5):                        φ·Pn,máx = 0.75·φ·[0.85·f'c·(Ag − Ast) + fy·Ast]       (C.10-2)
Po = 0.85·f'c·(Ag − Ast) + fy·Ast
```
⚠ **DISCREPANCIA CON LO PEDIDO.** La tarea pide «Pn,máx con factores 0.80 y 0.85» (ACI 318: 0.85 espiral / 0.80 estribos). En la única norma disponible en Drive (NSR-10) los factores son
**0.80 (espiral) y 0.75 (estribos)**: es una modificación colombiana respecto de ACI 318-08. Los factores 0.85/0.80 de ACI 318 / NB 1225001 **NO ENCONTRADOS** en ningún texto de Drive;
no programarlos sin tener la norma boliviana a la vista (dejar el factor como parámetro de norma).

## 5. Cuantías y número mínimo de barras (NSR §C.10.9, PDF p. 160)

- §C.10.9.1: **0.01·Ag ≤ Ast ≤ 0.04·Ag**. ⚠ El máximo de ACI 318 (0.08·Ag) **NO ENCONTRADO** en Drive; NSR-10 usa 0.04.
- §C.10.9.2: mínimo de barras longitudinales: 4 dentro de estribos rectangulares o circulares, 3 dentro de estribos triangulares, 6 en columnas con espiral.

## 6. Esbeltez — magnificación de momentos (NSR §C.10.10, PDF p. 162-170; SI)

```
Se pueden ignorar los efectos de esbeltez si:
   no arriostrado contra desplazamiento lateral:  k·ℓu/r ≤ 22                                   (C.10-6)
   arriostrado:                                   k·ℓu/r ≤ 34 − 12·(M1/M2) ≤ 40                 (C.10-7)   M1/M2 positivo en curvatura simple, negativo en doble
   r = 0.30·h (rectangular, dirección de estudio) ; r = 0.25·D (circular)                          (C.10.10.1.2)
C.10.10.2.1: los momentos totales con efectos de segundo orden no deben exceder 1.4 veces los de primer orden.
Rigideces para análisis elástico (C.10.10.4.1): columnas 0.70·Ig ; muros no agrietados 0.70·Ig, agrietados 0.35·Ig ; vigas 0.35·Ig ; placas y losas planas 0.25·Ig ; área 1.0·Ag
   alternativas:  I = (0.80 + 25·Ast/Ag)·(1 − Mu/(Pu·h) − 0.5·Pu/Po)·Ig ≤ 0.875·Ig   (C.10-8)  [elementos a compresión; no menor que 0.35·Ig]
                  I = (0.10 + 25·ρ)·(1.2 − 0.2·bw/d)·Ig ≤ 0.5·Ig                    (C.10-9)  [elementos a flexión]
Índice de estabilidad:  Q = ΣPu·Δo/(Vus·ℓc)   (C.10-10)  ; el piso es «sin desplazamiento lateral» si Q ≤ 0.05

Estructuras SIN desplazamiento lateral (C.10.10.6):
   Mc = δ·M2                                                    (C.10-11)
   δ = Cm/(1 − Pu/(0.75·Pc)) ≥ 1.0                              (C.10-12)
   Pc = π²·EI/(k·ℓu)²                                           (C.10-13)
   EI = (0.2·Ec·Ig + Es·Ise)/(1 + βdns)                         (C.10-14)      ó      EI = 0.4·Ec·Ig/(1 + βdns)        (C.10-15)
   k puede tomarse 1.0
   Cm = 0.6 + 0.4·(M1/M2)   (sin cargas transversales entre apoyos; Cm = 1.0 con cargas transversales)        (C.10-16)
   M2,mín = Pu·(15 + 0.03·h)   [h en mm]      mks: Pu·(1.5 + 0.03·h) [cm]     US: Pu·(0.6 + 0.03·h) [plg]       (C.10-17)

Estructuras CON desplazamiento lateral (C.10.10.7):
   M1 = M1ns + δs·M1s   (C.10-18)        M2 = M2ns + δs·M2s   (C.10-19)
   δs = 1/(1 − Q) ≥ 1       (C.10-20)   (si δs > 1.5 debe usarse análisis de segundo orden o (C.10-21))
   δs = 1/(1 − ΣPu/(0.75·ΣPc)) ≥ 1      (C.10-21)
```
⚠ En (C.10-16) NSR-10 (ACI 318-08) escribe `Cm = 0.6 + 0.4·M1/M2` con M1/M2 **positivo en curvatura simple**; otras ediciones de ACI invierten el signo. No cambiar el signo sin la norma objetivo a la vista.
§C.10.10.6.2 (literal): «El término βdns es la relación entre la máxima carga axial sostenida mayorada dentro de un piso y la máxima carga axial mayorada asociada con la misma combinación de carga, pero no debe ser mayor de 1.0.»

## 7. Flexión biaxial — Bresler (sólo en el COMENTARIO de NSR-10, CR10.3.6-CR10.3.7, PDF p. 153-154)

```
1/Pni = 1/Pnx + 1/Pny − 1/Po          (método de la carga recíproca)
```
Pni = resistencia nominal a carga axial con excentricidad en ambos ejes; Pnx, Pny = resistencias con la excentricidad en un solo eje; Po = resistencia a carga axial centrada.
Literal: «Esta relación es más adecuada cuando los valores Pnx y Pny son mayores que la fuerza axial balanceada Pb para el eje en cuestión.»
Método del contorno de carga (exponente α): mencionado en el comentario sin fórmula utilizable → **NO ENCONTRADO**.

## 8. Ejemplos / casos de prueba

**No hay en Drive ningún ejemplo resuelto de columna** (diagrama de interacción, esbeltez o biaxial): McCormac sólo se pudo leer hasta la p. 80 (caps. 1–2), y las memorias sólo dan resultados.
Comprobaciones parciales reproducibles:

| # | Fuente | Dato | Verificación |
|---|---|---|---|
| C1 | EST-016 PDF p. 17: «Pantalla intermedia (B) (0,30 × 1,20 m; h libre 2,93 m): … e mín. = 24 mm, esbeltez 33,8, δns = 1,01» | h = 300 mm, ℓu = 2.93 m | e mín = 15 + 0.03·300 = 24 mm ✔ (C.10-17). Esbeltez 33.8 = 2930/(300/√12) ✔ → la memoria usa **r = h/√12 = 0.289·h** y k = 1, no r = 0.30·h (con 0.30·h daría 32.6). δns = 1.01 no reproducible (faltan EI y Cm). |
| C2 | EST-016 PDF p. 17: «Dado de arranque (A) (0,30 × 1,20 m; h libre 0,46 m) … esbeltez 5,3» | | 460/(300/√12) = 5.31 ✔ |

**Caso de regresión calculado por el redactor (NO proviene de Drive; aplica sólo §2-§4 de esta ficha, SIN descontar concreto desplazado):**
sección 400×400 mm, f'c = 25 MPa (β1 = 0.85), fy = 420 MPa, Es = 200 000 MPa, estribos; tres capas de acero: (d = 60 mm, As = 942 mm²), (200 mm, 628 mm²), (340 mm, 942 mm²).
```
punto;c_mm;Pn_kN;Mn_kNm;et;phi;phiPn_kN;phiMn_kNm
compresion_pura;-;4401.66;0;-;0.65;2861.08;0
Pn_max_NSR(0.75·phi·Po);-;-;-;-;-;2145.81;-
c=h;400.00;3558.8;130.22;-0.00045;0.65;2313.2;84.64
balanceada;200.00;1445.0;276.95;0.00210;0.65;939.2;180.02
et=0.005;127.50;610.5;231.60;0.00500;0.90;549.5;208.44
c=100;100.00;289.2;200.83;0.00720;0.90;260.3;180.75
```
(Ast = 2512 mm², ρ = 0.0157, dentro de 0.01–0.04. Con factor 0.80 tipo ACI —no documentado en Drive— φPn,máx sería 2288.86 kN.)

## 9. NO ENCONTRADO (columnas)

1. Texto de **ACI 318-19/-14** y **NB 1225001** para columnas: factores de Pn,máx **0.85/0.80**, cuantía máxima **0.08**, límite de εt de 318-19, tabla de φ de 318-19.
2. **Ejemplo resuelto** de diagrama de interacción (con valores Pn–Mn de referencia), de magnificación de momentos y de flexión biaxial.
3. Ábacos o diagramas adimensionales de interacción (tipo Apéndice de McCormac/Nilson) y método del contorno de carga (PCA).
4. Requisitos de estribos/espiral de columnas (C.7.10) y disposiciones sísmicas (C.21): no se transcribieron (fuera del alcance pedido); están en NSR PDF p. 112-115 y cap. C.21.
5. Capítulos de columnas de McCormac (caps. 9–11): el PDF pesa 12,8 MB y sólo se leen sus primeras 80 páginas.

---

## 10. Decisiones de Claude para FRAVA Columna (tarea 102)

No es fuente: es cómo se combinan las ecuaciones de esta ficha en la app. Todo queda a la vista en la memoria.

1. **Norma declarada:** «ACI 318-08, según el texto de NSR-10 Título C». La app no dice que cumple NB 1225001 ni ACI 318-19.
2. **Parámetros de norma, editables:** `factorPnMax` (0,75 con estribos y 0,80 con espiral, que es lo que imprime NSR-10,
   §4) y `cuantiaMax` (0,04, §5). Quien tenga a la vista otra norma puede cambiarlos; la memoria imprime el valor usado y
   su origen.
3. **Sección:** rectangular `b × h`, con armado perimetral simétrico. La flexión principal es en la dirección de `h`.
4. **Diagrama:** hipótesis de §2, sin descontar el hormigón desplazado por las barras comprimidas (igual que el caso de
   control de §8). `εty = fy/Es`. `φ` según §3.
5. **Verificación de un par (Pu, Mu):** se busca el punto del diagrama con la misma excentricidad `e = Mu/Pu` y se compara
   `Pu` con `φPn` de ese punto, limitado por `φPn,máx`. Solo compresión (`Pu > 0`).
6. **Flexión en dos direcciones:** carga recíproca de Bresler (§7) con resistencias de diseño:
   `1/φPni = 1/φPnx + 1/φPny − 1/φPo`, con `φPo = φc·Po`. Si `φPnx` o `φPny` queda por debajo del punto balanceado, la app
   avisa que la fórmula pierde precisión (§7, cita literal).
7. **Esbeltez:** solo pórticos sin desplazamiento lateral (§6, C.10.10.6), con `EI = 0,4·Ec·Ig/(1 + βdns)` (C.10-15) y
   `r = 0,30·h`. Si `M2 = 0`, `Cm = 1`. La app marca «No cumple» si `δ > 1,4` (C.10.10.2.1).
