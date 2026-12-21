# Ficha de fuentes verificadas — Muros de contención (voladizo, gravedad, gaviones) y estabilidad de taludes

Preparada a partir de los archivos de Google Drive del usuario (sólo lectura). Cada ítem indica **archivo + página del PDF**.
Las transcripciones entre comillas o en bloques `texto` son copia literal del texto extraído (`pdftotext -layout`) o, cuando la
ecuación es imagen, de la página renderizada (`pdftoppm`, se indica «[imagen]»). Las fórmulas se reescriben en notación lineal
sin cambiar coeficientes. Lo que no aparece en las fuentes se marca **«NO ENCONTRADO»**. Las comprobaciones numéricas propias
(«Verificación») se hicieron en Python con las mismas ecuaciones y no forman parte de las fuentes.

**Advertencia de calidad.** En Drive **no hay ningún libro de texto** (ni Braja Das, ni manual Maccaferri, ni Terzaghi/Peck, ni
AASHTO LRFD sección 11). Todo sale de memorias de proyectos, de un manual mexicano de conservación de suelos, de la ayuda
teórica de GEO5 incluida en un anexo y de unas diapositivas de J. Suárez. Las memorias COR-024 / EST-017 / GEO-004 (Coroico,
2026) y A13-7 (Yunkataqui) parecen redactadas con asistencia de IA por el propio usuario: sirven como criterio de proyecto, **no**
como fuente normativa primaria.

## 0. Fuentes usadas

| Abrev. | Archivo (Drive fileId) | Págs. | Autor / naturaleza |
|---|---|---|---|
| **MAN-4** | «manual-parte4.PDF» (1SqiCvH8YNfqG0bIH3BLN1o4doe1nqn5q) | 26 | Manual mexicano de conservación de suelos, cap. «5. MUROS DE RETENCION» (gaviones). Ref. p26: Maccaferri «Estructuras flexíveis em gabiões»; Mendoza 1992 (CNA); SOP Antioquia «Gaviones Metálicos». |
| **GEO5-Y** | «ANXEO A M_Calculo_medidas estructurales_GAVIONES.pdf» (1dxGZ97SX7SWbEj5QHcp7ftALc_WOXAcf) | 53 | Informe GEO5 «Muro de gaviones» v5.2024, EDTP Presa Yunkataqui (Cochabamba), oct-2025. Pp. 26–42: teoría de la ayuda de GEO5 (ecuaciones en imagen; leídas renderizando). |
| **A13-7** | «A13-7 MEMORIA DE CALCULO MED ESTRUCTURALES-COMPLETO.pdf» (18HLo6c-5m35BXdJBmgBsBOt-RnEyKFjl) | 96 | Memoria de gaviones, Yunkataqui (SERCONSUR). Citas normativas dudosas (p. ej. «NB 1225001» para gaviones). |
| **MI-IZQ** | «Anexo 1.3. Estabilidad Muro Izquierdo.pdf» (1HS-z1O9Q6WE7RPiTi9vhcsO4R2VVMxHX) | 10 | PH Miguillas, obra de toma Chaka Jahuira, 2021. Muros de H 8,15 y 14,15 m. |
| **MI-DER** | «E1-L2.4-OCU1-EST-ID-001-R2 Anexo 3.1 Estabilidad Muro Derecho.pdf» (1VzcO5uH-RBVy36eDOqzTZU_nKHzQ7QbL) | 16 | PH Miguillas. Fórmulas M-O completas y criterios USACE EM 1110-2-2100. |
| **MI-CIC** | «ANEXO 1.9 Estabilidad ciclopeo.pdf» (1xROgSsge3rOtsqG6NSotfTMNJZn17NhO) | 5 | PH Miguillas, muro ciclópeo. |
| **MI-VE** | «E1-L2.5-ANEXO 2 Diseño y Estabilidad.pdf» (1hWxpN2quTtjJhH_5MQDdJTztDcAJkRqZ) | 6 | PH Miguillas. Rankine/Coulomb con relleno inclinado. |
| **MI-CP** | «ANEXO 2.1- Capacidad portante_Presa-vertedero.pdf» (11a2iVGouGgJcppOVs2ER0LinWEER_J79) | 3 | PH Miguillas, planilla «CAPACIDAD PORTANTE (VESIC)», 04/02/2019. Similar: «ANEXO 2.4-Capacidad portante_Desarenador R3.pdf» (1Rfv28iZBBxctdSO6Ja0Bc-TIdzS01ORC). |
| **MI-T** | «ANEXO 5.1 - Analisis de Estabilidad.pdf» (13-CxYMd8nkNDQXfCOQEzHGYlxV7ESa1A); «ANEXO 5.3 - Análisis de estabilidad_Carabuco_R0.pdf» (16y6BX15vaKq-TNOqDw8LEDT3szYyU_DE) | 6+6 | PH Miguillas, salidas gráficas de taludes (sólo figuras y FS). |
| **SUA-1/2** | «01 ESTABILIDAD DE TALUDES.pdf» (1UMhcHIwXKRt9XFeF85c0tSTHYIq810Pc, 29 MB); «02 …» (1pFjGnaH4gZv56DLyAr6HScRh20PB6XXh, 13 MB) | ~80 c/u (read_file_content) | Diapositivas Ing. Jaime Suárez Díaz (erosion.com.co). Texto muy desordenado; ecuaciones en imagen. |
| **TESA-7** | «cap 07 DISEÑO DE OBRAS DE ARTE MAYOR - FINAL ABRIL.doc» (15x5d9rJSmzZU_02f4prLuuHbQrui0_F8) | (.doc) | TESA Guayaramerín – Puente Mamoré (AASHTO 2002 Standard). Citado por sección. |
| **COR-024** | AAHECB-EDTP-COR-EST-024 Memoria Muro MC-4 (PDF 1BQ8Ar9AJlw4LOm_B2D9Hwnc4MDFb72VK) | 33 | PTAR Coroico, nov-2026. Criterio EF-01. |
| **EST-017** | AAHECB-EDTP-COR-EST-017 Memoria estructural muros tipo 1 (16tSYmnwRGCY-68iaFTdsEHTRfq-rBl2z) | 43 | Ídem; combinaciones ACI 318-19 / ASCE 7-16. |
| **GEO-004** | docx GEO-004 (1nrcKYBnc4GIlgu88bhHnW9H1PA1zYqHG) | (.docx) | Ídem; criterios geotécnicos. |
| **FOL** | «gavion-folleto.pdf» (1Fy8ZA5NZkP3hoNDvk8izBcuBgeq2jH72) | 4 | Folleto de instalación LEMAC. |
| **ANX-B** | «ANEXO B GAVIONES.pdf» (1LrnypxzVpvVAumjxKPWdFFt0xZFOYuTq) | 3 | Planilla de metrados de gaviones (Yunkataqui). |

Búsquedas en Drive: por título «muro», «talud», «gavion», «contención», «Maccaferri», «Das», «cimentaciones», «geotecnia»,
«MCAL», «suelos», «Mecanica», «Fundamentos», «Foundation», «Geotechnical», «Retaining», «Slope», «estabilidad»; y por texto
completo «Mononobe», «Bishop» + «talud», «Maccaferri», «Braja», «MCAL EST», «Fellenius», «Rankine» + «Coulomb», «empuje activo»,
«capacidad portante», «Meyerhof». Las carpetas MASTER / MAESTRIA GEOTECNIA sólo tienen subcarpetas vacías. Hallados y no
útiles: «06 DIPLOMADO GEOTECNIA.pdf» (sólo imagen), instalador GAWACWIN (Maccaferri, zip), MAN-2/MAN-3 (diques y defensas),
«MCAL EST ALCANTARILLAS» (alcantarillas).

---

## 1. Empuje de tierras

### 1.1 Rankine (relleno horizontal) y reposo
- MI-DER p5: «ka = (1 − sen φ)/(1 + sen φ)» → 0,307 para φ = 32°; «ko = 1 − sen φ» → 0,470.
- GEO5-Y p27 [imagen]: `Kr = 1 − sin φd` (reposo) ; `Ka = tan²(45 − φd/2)`.
- A13-7 p14 (pág. doc. 13): «Ka = tan²(45 − φ/2)», con φ' = 27° → 0,371 (ver la Verificación en 6.3).
- MI-CIC p1–2: Ko 0,34 ; Ka 0,21 ; **Kp 4,81** (son los valores de φ = 41°). MI-CP p1: «Coeficiente de empuje pasivo (Kp) 4.81» con φ 41°.
- COR-024 p10: «el de Rankine con terreno horizontal (Ka = 0,333)» para φ 30°.
- **Kp de Rankine** (fórmula explícita tan²(45+φ/2)): **NO ENCONTRADO** como ecuación; sólo el valor 4,81 (Verificación: tan²(65,5°) = 4,815 ✓).

### 1.2 Rankine con relleno inclinado (i)
MI-DER p7–8, literal en notación lineal:
```
Kam = cos i · (cos i − √(cos² i − cos² φ)) / (cos i + √(cos² i − cos² φ))
```
MI-VE p2–3: con relleno a 34° = φ 34° → Ka Rankine 0,83 ; segundo muro φ 34°, i 25° → 0,39 / 0,38.
**Verificación:** 0,8290 y 0,3847 ✓.

### 1.3 Coulomb general (δ, inclinación del paramento, i)
MAN-4 p3, ec. (5.3), literal en notación lineal (β = ángulo del paramento con la horizontal, ε = inclinación del relleno):
```
Ka = sen²(β + φ) / { sen²β · sen(β − δ) · [1 + √( sen(φ + δ)·sen(φ − ε) / (sen(β − δ)·sen(β + ε)) )]² }
```
- «Para gaviones δ = φ»; con geotextil en el trasdós «δ = 0.9 φ» (MAN-4 p3).
- MAN-4 p2, ec. (5.1): `Ea = ½ Ka γs H² − 2 Ka^½ C H` (texto desordenado en el PDF).
- MI-VE p2–3: Coulomb con δ = φ/2 (17°) y 2φ/3 (22,67°), φ 34°, i 34° → 0,72 y 0,74 ; i 25°, δ 12,5 / 16,67 → 0,38 / 0,38.

**Verificación (MAN-4 5.3 con β = 90° para MI-VE):** 0,7187 / 0,7449 ; 0,3817 / 0,3804 ✓. Ejemplo MAN-4: φ 30, β 69,43, δ 30,
ε 0 → 0,5088 (fuente 0,51 ✓) ; β 77,565 → 0,4098 (fuente 0,410 ✓).

### 1.4 Sobrecarga uniforme
- MAN-4 p4: `hs = q/γs` (5.3a) ; `E = ½ Ka γs H² (1 + 2hs/H) − 2 Ka^½ C H` (5.4) ; punto de aplicación
  `d = H/3 · (H + 3hs)/(H + 2hs) − B sen α` (5.5) ; sin sobrecarga `d = H/3 − B sen α` (5.6).
  «sobrecarga por vehículos q = 1.5 a 2.0 t/m²». Cohesión normalmente despreciada.
- TESA-7 §7.4.13: «…sobrecarga de 10 kN/m2 que corresponde al relleno 0.6 m con pesos especifico de 21.60 kN/m3.»
- EST-017 p13: «EA: empuje activo de Rankine Ka(γz + q permanente) sobre la pantalla».
- COR-024 p8: «Cobertura de 0,60 m (18 kN/m³) y volqueta de 10 kPa».

### 1.5 Presión de agua
- MAN-4 p4: la presión hidrostática se omite para gaviones permeables.
- MI-VE p4–5: agua a 70 % H o 50 % H según el caso.
- MI-DER p10–16 (EM 1110-2-2100): flotación `FS = (Ws + Wc + S)/(U − WG)`.
- EST-017 p13: «HW: caso accidental de drenaje obstruido (freático a 1,0 m bajo la plataforma: empuje hidrostático y subpresión)».
- GEO5-Y p6: incluye «Presión del agua» y «Presión dinámica del agua» (Westergaard; la fórmula **NO ENCONTRADO** en texto).
- **Fórmula hidrostática explícita ½γw hw²: NO ENCONTRADO** (implícita en las tablas).

### 1.6 Mononobe-Okabe
MI-DER p7–8, literal en notación lineal:
```
θ   = arctan( KH / (1 − Kv) )
Ψ   = [ 1 + √( sin(φ + δ)·sin(φ − θ − i) / ( cos(δ + β + θ)·cos(i − β) ) ) ]²
K_AE = cos²(φ − θ − β) / [ Ψ · cos θ · cos² β · cos(δ + β + θ) ]
E_AE = ½ γ (1 − Kv) K_AE H²          E_A = ½ γ K_A H²
```
(β = inclinación del paramento respecto de la vertical; i = inclinación del relleno.)

- MI-DER p1 (coeficientes): «aH = (2/3) aDis» = 0,13 g para MDE 0,20 g ; «aV = 0.3·½·(2/3) aDis» = 0,02.
- MI-CIC p1: «Ch = 2/3 PGA = 0.13 ; Cv = 1/3 Ch = 0.02» (así impreso).
- COR-024 p8: «kh = 0,5 × PGA = 0,5 × SDS / 2,5 = 0,5 × 0,192 = 0,096 g ≈ 0,10 g … Componente vertical 0,2 SDS = 0,096 g.»
- GEO5-Y p38: kh = 0,5·PGA ; PGA 0,20 g → kh 0,10, kv ±0,05. GEO5-Y p6: «Kh = 0.10, Kv = −0.05».
- A13-7 p15–16: `θ = arctan(Kh/(1 − Kv))`.

**Punto de aplicación del incremento sísmico:**
- MI-DER p8: ΔAE 89,22 kN aplicado a 5,05 m sobre la base, en un muro de 7,57 m (≈ 2/3 H).
- MI-IZQ p2: ΔEAE 14,65 kN aplicado a 2,33 m en H 3,70 (≈ 0,63 H).
- COR-024 p8: «resultante a 0,6 H». EST-017 p13: `ΔPae = ½γHv²(Kae − Ka) + (Kae − Ka)q Hv` aplicado «a 0,6 Hv».
- GEO5-Y p37: resultante sísmica en 0,33–0,7 H, valor predeterminado 0,66 H. GEO5-Y p6: «coeficiente del punto de aplicación 0.66».
- A13-7 p15: fuerza inercial del gavión HW = kh·W aplicada a H/2.

| Caso (fuente) | φ | kh | kv | θ fuente | Ψ fuente | KAE fuente | Python θ / Ψ / KAE | ¿Coincide? |
|---|---|---|---|---|---|---|---|---|
| MI-DER p8 | 32 | 0,133 | 0,02 | 7,75° | 2,157 | 0,393 | 7,73° / 2,158 / 0,3923 | ✓ |
| COR-024 p10 | 30 | 0,10 | 0 | — | — | 0,397 | 5,71° / 2,116 / 0,3966 | ✓ |
| MI-IZQ p2, sedimentos | 32 | 0,13 | 0,07 | 0,139 rad | 2,15 | 0,40 | 7,96° / 2,152 / 0,3952 | ✓ |
| MI-IZQ p2, relleno | 41 | 0,13 | 0,07 | 0,139 rad | 2,56 | **0,33** | 7,96° / 2,563 / **0,2795** | **✗** (Ψ sí coincide; KAE no. Error de la fuente) |
| MI-CIC p1–2 | 41 (relleno declarado 34) | 0,13 | 0,02 | 7,77° | 2,57 | 0,28 | 7,56° / 2,573 / 0,2754 | ≈ con φ 41; con φ 34 da 0,362. Incoherencia φ en la fuente |
| MI-VE p3 | 34, i 34 | 0,13 | 0,089 | 8,04 / 8,297 | — | 0,73 | (no reproducido: geometría incompleta) | — |

---

## 2. Estabilidad externa del muro

### 2.1 Factores de seguridad mínimos

| Fuente | Vuelco | Deslizamiento | Capacidad portante | Excentricidad / base comprimida |
|---|---|---|---|---|
| MAN-4 p5–6 (gaviones) | Cv ≥ 1,5 | CD ≥ 1,5 | qadm del suelo (ej. 2 kg/cm²) | σ2 en tracción < 2 t/m² |
| MAN-4 p13 (gráficas) | ≥ 2 | — | 10 t/m² | resultante en el tercio medio |
| A13-7 p18 (pág. 17) | 1,50 est / 1,10 sism | 1,50 / 1,10 | — | e/B ≤ 1/6 est, ≤ 1/3 sism ; juntas y malla FS ≥ 2,0 / 1,5 |
| A13-7 p9 | FS mín 1,5 est / 1,1 sism, «NB 1225001 / HELVETAS» | μ 0,50–0,55 | — | — |
| GEO5-Y p3 (sísmico) | SFo 1,10 | SF 1,10 | SFb 1,10 | excentricidad admisible 0,333 ; SFn (malla) 1,10 |
| MI-IZQ p5 (EM 1110-2-2100) usual / inusual / extremo | — | sin cohesión 1,5 / 1,3 / 1,0 ; con cohesión 2,0 / 1,7 / 1,1 | — | base comprimida 100 % / 75 % / 50 % ; e < L/6, L/4, L/3 ; flotación 1,3 / 1,2 / 1,1 |
| MI-DER p10–16 (EM 1110-2-2100) | — | 2,0 / 1,7 / 1,3 | — | > 75 % de la base comprimida |
| MI-CIC p3–5 | — | 1,5 / 1,3 / 1,1 | — | e < L/6 usual, < L/2 extremo (así impreso) ; flotación 1,3 / 1,2 / 1,1 |
| MI-VE p5 | FSV 2 usual / 1,3 extremo | FSD 2 / 1,3 | — | «70% de la base en compresión» ; subpresión 1,3 / 1,1 |
| COR-024 p10 / GEO-004 | 2,0 est / 1,5 sism | 1,5 / 1,1 (μ 0,55 + ½ pasivo frente al dentellón) | qadm 196 kPa (261 sism) ; Vesic FS 3,0 (2,25 sism) | e ≤ B/6 est, B/4 sism |
| MI-CP p1 | — | — | FS 3,0 estático, 2,0 sismo | — |

### 2.2 Excentricidad y presiones
- MAN-4 p6–7: `σ1,2 = N/B (1 ± 6e/B)` ; `N = (W + Ev) cos α + Eh sen α` ; `e = B/2 − (Mr − Mv)/N`.
  Para `e > B/6`: `e' = B/2 − e`, `σ1 = 2N/(3e')`, `σ2 = σ1 (B − 3e')/(3e')`.
- MI-CIC p3: «σ = N/(L b)(1 ± 6e/L)» si e ≤ L/6 ; si no, `σ = 2N/(3 u b)` con `u = L/2 − e`.
- GEO5-Y p30 [imagen]: `e = (Movr − Mres + N·d/2) / N` (d = ancho del talón/base).
- Deslizamiento de base GEO5-Y p31 [imagen]: `[N tan φ + c (d − 2e)/μ + Fres] / H > SFs`.
- Vuelco GEO5-Y p31: `Mres / Movr > SFo`.

### 2.3 Capacidad portante (Vesic / Meyerhof)
MI-CP p1, literal:
```
qult = c Nc sc dc ic + q Nq sq dq iq + 0.5 γ B Nγ sγ dγ iγ
```
La planilla lista además factores de inclinación de la base (bc, bq, bγ) y de base en talud (gc, gq, gγ), y el factor rγ.
**Las expresiones de los factores NO están en el texto** (sólo los valores) → **NO ENCONTRADO** como fórmula.
Tampoco hay ecuación de Terzaghi en Drive.

Benchmark MI-CP p1–2. Entrada: D 0,78 m ; γ' 21 kN/m³ ; q 16,38 kPa ; c' 22 kPa ; φ 41° ; B 13,60 m ; L 40,50 m ; terreno
inclinado 13° ; carga vertical (i = 1). Salida:

| Magnitud | Fuente | Python (fórmulas estándar de Vesic/Meyerhof, **no transcritas de Drive**) |
|---|---|---|
| Nq | 73,90 | e^(π tanφ)·tan²(45+φ/2) = 73,897 |
| Nc | 83,86 | (Nq−1)/tanφ = 83,858 |
| Nγ (Vesic) | 130,21 | 2(Nq+1)tanφ = 130,214 |
| sc / sq / sγ | 1,30 / 1,29 / 0,87 | 1+(B/L)(Nq/Nc)=1,296 ; 1+(B/L)tanφ=1,292 ; 1−0,4B/L=0,866 |
| rγ | 0,79 | 1−0,25 log10(B/2)=0,792 |
| dc / dq / dγ | 1,02 / 1,01 / 1,00 | 1+0,4D/B=1,023 ; 1+2tanφ(1−senφ)²D/B=1,012 ; 1 |
| gq = gγ | 0,59 | (1−tan 13°)² = 0,592 |
| Términos | 2445,7 / 936,0 / 7540,5 | 2445,65 / 935,98 / 7540,48 |
| qu | **10 922,1 kPa** | **10 922,11 kPa ✓** |
| qa (FS 3) | 3641 | 3640,7 ✓ |

(gc = 1,00 en la fuente.) La reproducción exacta confirma qué variantes usa la planilla, pero las fórmulas de factores van
como **referencia externa** porque no están escritas en Drive.

### 2.4 Pasivo y fricción en la base
- COR-024 p10: «μ 0,55 y la mitad del pasivo frente al dentellón (mínimos 1,5 y 1,1)».
- MAN-4 p6: fricción de base suelo–gavión 0,7–0,75 (cohesivo) ; concreto–gavión 0,64 ; se adopta tan φ.
- MI-CP p1: «Angulo de fricción entre la base y el suelo 20.50» (= φ/2) ; «Adhesion de la base (Ca) 13.20» (= 0,6c).
- GEO5-Y p29: el salto/dentellón puede contarse «en la forma de presión activa en la parte frontal»; GEO5-Y p6–7 incluye
  «Dyn. presión de agua en la parte delantera».
- A13-7: el deslizamiento se calcula `FS = μ W / Pa`, sin pasivo y **sin la componente Ev** (ver 6.3).
- Regla general de despreciar el pasivo por socavación: **NO ENCONTRADO** como texto normativo.

---

## 3. Diseño estructural de pantalla y zapata
- EST-017 p13, Cuadro 7, «Combinaciones de diseño de T1-M3 (NB 1225001 / ASCE 7-16)», literal (extracto):
  ```
  C01  U = 1,2 D + 1,6 H + 1,6 L
  C02  U = 1,4 D
  C03  U = 0,9 D + 1,6 H + 1,6 L
  C04  U = 1,2 D + 1,6 H + 1,0 L
  C05  U = 0,9 D + 1,0 E + 1,6 H + L   (EV −1,0)
  C06  U = 1,2 D + 1,0 E + 1,6 H + L   (EV +1,0)
  C07  U = 0,9 D + 1,0 E + 1,6 H
  C08  U = 1,2 D + 1,0 E + 1,6 H + 0,5L
  ```
  Empuje «permanente: H con factor 1,6».
- EST-017 p21: flexión φ = 0,90 ; «pantallas, vertical 0,0012 Ag (la mitad por cara)» ; separación ≤ 0,25 m por fisuración
  (ACI 318-19 24.3.2). COR-024 p17: Cuadro 13 «Combinaciones (ACI 318-19 5.3.1 con H = 1,6…)» y cortante sin estribos
  ACI 318-19 22.5.5.1.
- COR-024 p8: H-25 (f'c 25 MPa, Ec 23 500 MPa) ; fy 420 MPa ; recubrimiento 75 mm contra el terreno.
- TESA-7 §7.4.13: «Las estructuras destinadas a soportar rellenos pueden ser diseñadas aplicado las fórmulas de Ranking u otras
  fórmulas, artículo 3.20.» ; «Para estructuras rígidas, las presiones puede reducirse a la mitad K?0 = Kp0 = 0.50.» ;
  §7.4.5: impacto no se aplica a «Estribos, muros de contención». Tablas de grupos AASHTO 2002 en imagen → ilegibles.
- **Ecuaciones de armado (Mu, As, Vc) de un libro o norma y factores AASHTO LRFD (EH 1,50 / 0,90, etc.): NO ENCONTRADO.**

---

## 4. Gaviones

### 4.1 Material
- MAN-4 p5, ec. (5.8): `γg = γs' (1 − n)`, `n = 0.3`. MAN-4 p10–11: piedra 10–20 cm ; porosidad 30 % ; inclinación α = 6°
  recomendada (hasta 10°). MAN-4 p13: γ gavión 1760 kg/m³ en las gráficas.
- A13-7 p9: γ_g = 17,0 kN/m³. A13-7 p18: piedra 100–250 mm ; densidad «en cesta» ≥ 1,55 t/m³ ; malla 8×10, alambre 2,7–3,0 mm.
- GEO5-Y p4: relleno del gavión γ 18 kN/m³, φ 30° ; malla Rt 40 kN/m.
- FOL p2–3: piedra «sana, no intemperizable y con una granulometria de 4 a 8 pulgadas» ; tensores «a 1/3 y a 2/3 de la altura» ;
  grapas «a cada 30 cms».
- ANX-B: 1770 m³ de gavión ↔ «2920.5 ton de Piedra» y «21240 kg de Alambre» (implícito: 1,65 t/m³ y 12 kg/m³).

### 4.2 Medidas de cajas
- A13-7 (texto, línea ≈999): módulos «1.0 × 1.0 × 2.0 m». GEO5-Y p4: bloques 2,0×1,0 y 1,0×1,0 m, retranqueo 0,5 m.
  ANX-B: colchoneta 0,3 m de espesor.
- **Catálogo estándar de cajas (largos 1,5/2/3/4 m; alturas 0,5/1,0 m; colchonetas 0,17/0,23/0,30 m): NO ENCONTRADO.**

### 4.3 Verificación por hilada (estabilidad interna). GEO5-Y p27–32 [imagen]
```
σ = N/(B − 2e) + γ h cos α / 2        e = M/N                       (p27)
T = 0.5 Tr + 0.5 Ta ;  Tr = σ Kr ;  Ta = σ Ka − 2 cd √Ka              (p27)
Kr = 1 − sin φd ;  Ka = tan²(45 − φd/2)                               (p27)
Dupp = 1 ;  Dtotal = h/v + 1      (v = separación de mallas verticales)  (p28)
Vuelco en junta:        Mres/Movr > SFo                               (p31)
Deslizamiento en junta: (N tan φd + cd B)/Q > SFs                     (p31)
Presión lateral:        Rs/Fs > SFn ;  Fs = T b h / Dtotal            (p32)
Junta entre bloques:    Rt/Ft > SFn ;  Ft = T b h/Dtotal + max(0, Q − Qtr)/Dupp ;  Qtr = (N tan φd + cd B)/γf   (p32)
```
Las mallas dobles exigen el doble de Rt (p28).

Ejemplo de salida GEO5-Y p7–8, etapa 1, muro de 2 m:
- Muro completo: Mres 35,13, Movr 12,76 → FS 2,75 ; deslizamiento 27,36 / 15,11 → 1,81.
- Base: M 11,13, N 33,51, V 15,11, «Excentricidad 0.166», «Estrés 25.09 kPa».
- Junta sobre el bloque 1: vuelco 7,13 / 1,89 → 3,78 ; deslizamiento 8,13 / 4,28 → 1,90 ; presión máxima 18,91 kPa ;
  T 4,81 kPa ; Qtr 5,42 kN/m ; capacidad de la junta 40,00 / 2,40 → 16,65.

Datos de entrada por bloque incompletos en el texto, así que no se recalculó.

MAN-4 p7–10, sección intermedia (método Maccaferri):
`σmax = N/(0.8 X)` ; `τmax = T/B` ; `T = Eh cos α − (W + Ev) sen α` ; `X = 0.5B − e/0.4` (así impreso; el ejemplo de p24 lo
evalúa como (0,5B − e)/0,4) ; `σadm = 50 γG − 30` (t/m²) ; `τadm = (N/B) tan φ* + Cg` ; `φ* = 25 γG − 10` ;
`Cg = 10 (0.03 Pu − 0.05)` ; Pu = 8,6–12 kgf/m³ para h = 1,0–0,5 m.
A13-7 p17 (pág. 16): junta FS = 40/7,3 ≈ 5,5.

### 4.4 Estabilidad externa del gavión (MAN-4 p5–6)
```
Ev = Ea sen(90 + δ − β) ;  Eh = Ea cos(90 + δ − β)                           (5.6a/b)
CD = [((W + Ev) cos α + Eh sen α) tan φ + (W + Ev) sen α + C·B] / (Eh cos α) ≥ 1.5   (5.7)
Mv = Eh·d ;  Mr = W·S' + Ev·S'' (así impreso) ;  Cv = Mr/Mv ≥ 1.5
S' = B cos α − H/3·(H + 3hs)/(H + 2hs)·1/tan β ;  S'' = Xg cos α + Yg sen α
H = [h + (B − a) tan α] cos α   (5.2)
```

---

## 5. Taludes

### 5.1 Fellenius (ordinario). GEO5-Y p41 [imagen]
```
FS = [1 / Σ(Wi sin αi)] · Σ[ ci li + (Ni − ui li) tan φi ]
```
Ni es la normal en la base de la dovela; el texto no da Ni = Wi cos αi explícito. Referencia: Petterson (1955).

### 5.2 Bishop simplificado. GEO5-Y p42 [imagen]
```
FS = [1 / Σ(Wi sin αi)] · Σ[ (ci bi + (Wi − ui bi) tan φi) / (cos αi + tan φi sin αi / FS) ]
```
«El factor de seguridad SF se encuentra entre la iteración sucesiva» (p41). Bishop (1955), Géotechnique 5(1):7–17.

**Con término sísmico** (COR-024 p11, literal):
```
FS = Σ[(c·b + (W − u·b)·tanφ)/mα] / Σ[W·sinα + kh·W·(yc − yg)/R],  con mα = cosα + sinα·tanφ/FS
```
- La iteración arranca con un FS supuesto y recalcula mα hasta converger. El criterio de convergencia **NO ENCONTRADO**.
- SUA-1: «Fellenius sólo satisface momentos, es conservador; Bishop requiere iteración». Fellenius da un FS 5–30 % menor.

### 5.3 Otros (SUA-1/2)
- Falla planar: `FS = (c A + W cos θ tan φ)/(W sin θ)`.
- Bloques: `FS = (Pp + c'L + (W − u) tan φ')/Pa`.
- Grieta de tracción: `zc = (2c/γ) tan(45 + φ/2)` ; `hc = 2c/γ`.
- Talud infinito en arena seca: «El FS depende solo de ϕ y de β», con γ' en condición saturada.
- **La ecuación del talud infinito (FS = tanφ/tanβ, y su forma con c y flujo) es imagen → NO ENCONTRADO en texto.**
- Pesos unitarios típicos (texto desordenado): agua 9,81 ; suelo seco 15–17 ; húmedo 16–20 / 17–22 ; saturado 20–23 ;
  roca 22–26 kN/m³.

Comparación de métodos (SUA-1):

| Método | Caso 1 | Caso 2 | Caso 3 | Caso 4 |
|---|---|---|---|---|
| Bishop | 2,08 | 1,38 | 1,83 | 1,25 |
| Spencer | 2,07 | 1,37 | 1,83 | 1,25 |
| Janbú | 2,04 | 1,45 | 1,83 | 1,33 |
| M-P | 2,08 | 1,38 | 1,83 | 1,25 |
| Ordinario | 1,93 | 1,29 | 1,69 | 1,17 |

Sin geometría de entrada, así que no es reproducible.

### 5.4 FS mínimos de taludes
- COR-024 p8/p11 (EF-01): FS ≥ 1,5 estático y ≥ 1,1 con kh = 0,10.
- GEO-004: 1,50 estático y 1,10 sísmico en seco ; 1,30 / 1,00 saturado.
- MI-T (salidas gráficas): casos «Final de construcción», «Operación», «Desembalse rápido».
  - Carabuco: FS 1,34–1,59 ; desembalse 1,14 / 1,19.
  - Parámetros Qfg γ 21, c 22, φ 41 ; relleno γ 20, c 5, φ 30.
  - El criterio de mínimos **no** está impreso.
- **Tabla normativa de FS mínimos de taludes (p. ej. USACE EM 1110-2-1902, GEO5/CEN): NO ENCONTRADO.**

---

## 6. Ejemplos resueltos y benchmarks

### 6.1 MAN-4 p16–18, gavión base

**Entrada:**
- Piedra γ 2,43 t/m³ ; γs 1,8 ; φ 30 ; C 0
- Cimiento: arcilla, qadm 2 kg/cm², φ 27
- Geometría: α 6° ; h 4,0 ; B 3,0 ; a 1,0 ; ε 0
- Sobrecarga q 3,0 t/m²

| Magnitud | Fuente | Python | Nota |
|---|---|---|---|
| β | 69,45 | 69,435 | ✓ |
| Ka | 0,51 | 0,5088 | ✓ |
| H | 4,40 | 4,396 con (B + a) ; 4,187 con (B − a) de ec. 5.2 | el ejemplo usa B + a, contradice 5.2 |
| hs / E | 1,67 / 15,56 | 1,667 / 15,561 | ✓ |
| d | 1,47 | 1,468 | ✓ |
| Ev / Eh | 12,02 / 9,89 | 12,019 / 9,884 | ✓ |
| γg / W | 1,70 / 12,75 | 1,701 / 12,758 | ✓ |
| CD | 1,77 | 1,771 | ✓ |
| Mv | 14,52 | 14,508 | ✓ |
| S' / S'' | 2,32 / 1,24 | 2,315 / 1,237 | ✓ |
| Mr | 44,45 = W·S' + Ev·S'' | 44,41 con brazos de la fuente ; **43,61** con brazos físicos (W·S'' + Ev·S') | **la fuente intercambia brazos** |
| Cv | 3,06 | 3,06 / **3,006** | ídem |
| N | 25,67 | 25,674 | ✓ |
| e | 0,33 | 0,334 (fuente) ; **0,367** (correcto) | |
| σ1 / σ2 (t/m²) | 14,27 / 2,84 | 14,27 / 2,84 (fuente) ; **14,83 / 2,28** (correcto) | cumple qadm 20 t/m² igual |

Por la geometría, S' es el brazo de Ev (cara trasera) y S'' el del peso (centroide).

### 6.2 MAN-4 p19–25, sección intermedia
- Coinciden:
  - Ka 0,410 ✓ (0,4098)
  - φ* = 25·1,7 − 10 = 32,5 ✓
  - Cg = 10(0,03·8,6 − 0,05) = 2,08 ✓
  - σadm = 50·1,7 − 30 = 55 ✓
  - τadm = 13,61/2·tan 32,5 + 2,08 = 6,41 ✓
  - τmax = 4,53/2 = 2,26 ✓
  - X = (0,5·2 − 0,39)/0,4 = 1,525 ✓, sólo con paréntesis; tal como está impreso da 0,025
- No coincide:
  - **σmax: la fuente escribe 13,61/0,8(1,525) = 25,94**, que es 13,61/0,8 × 1,525.
  - Con N/(0,8X) el valor correcto es **11,16 t/m²**.
  - Ambos son menores que σadm = 55, así que la conclusión no cambia.

### 6.3 A13-7 p14–18, gavión H 2,0 m, B 2,0 m, γ 19,5, φ' 27, γg 17, área 3,0 m², μ 0,50

| Magnitud | Fuente | Python | Nota |
|---|---|---|---|
| Ka | 0,371 | 0,3755 | ≈ ; diferencia de redondeo de la fuente |
| Pa | 14,5 kN/m | 14,65 | ≈ |
| W | 51 | 51 | ✓ |
| FS deslizamiento | 1,76 | 1,74 | ≈ |
| Mo / FS vuelco | 9,67 / 4,75 | 9,76 / 4,70 | ≈ |
| xR / e / e/B | 0,711 / 0,289 / 0,145 | 0,709 / 0,291 / 0,146 | ≈ |
| qmax / qmin | 47,6 / 3,4 kPa | 47,8 / 3,2 | ≈ |
| Sísmico: HW = 0,10·51 a H/2 | 5,1 | 5,1 | ✓ |
| FS desl. / Mo / FS vuelco | 1,30 / 14,77 / 3,11 | 1,29 / 14,86 / 3,09 | ≈ |
| e / qmax | 0,390 / 55,7 | 0,391 / 55,4 | ≈ |

En el caso sísmico no se suma el incremento M-O sobre el empuje, sólo la inercia del muro. El deslizamiento ignora Ev.

### 6.4 Otros benchmarks numéricos verificados
- **M-O:** la tabla de §1.6 (MI-DER 0,393 ✓ ; COR-024 0,397 ✓ ; MI-IZQ 0,40 ✓ y **0,33 ✗**).
- **Rankine inclinado y Coulomb (MI-VE):** 0,83 / 0,385 / 0,72 / 0,745 / 0,38 ✓.
- **Ka y Kp (φ 41):** Ka 0,2077 ✓ ; Ko 0,344 ✓ ; Kp 4,815 ✓ ; MI-DER Ka 0,307 / Ko 0,470 ✓.
- **Vesic (MI-CP):** qu 10 922,1 kPa ✓ exacto.
- **Bishop / Fellenius:** no hay en Drive ningún ejemplo con datos de dovelas, así que **no hay benchmark de taludes reproducible**.
  Las salidas gráficas (SUA, MI-T, COR-024 Cuadros 7–8) no dan la geometría completa.

---

## 7. Lista «NO ENCONTRADO»
1. Libros de texto: Braja Das, Terzaghi/Peck, Bowles, manual técnico Maccaferri / catálogo de gaviones.
2. Ecuaciones de factores de capacidad portante (Terzaghi; Meyerhof/Vesic de forma, profundidad, inclinación, base inclinada y
   talud). Sólo hay valores; se reprodujeron con fórmulas externas.
3. Fórmula explícita de Kp de Rankine / Coulomb pasivo (sólo valores 4,81).
4. Fórmula de presión hidrostática y Westergaard escritas (sólo aplicadas en tablas o GEO5).
5. Diseño estructural de pantalla y zapata con ecuaciones de libro o norma: Mu, As, cortante, longitud de desarrollo,
   factores AASHTO LRFD (EH, EV, LS). Sólo combinaciones ACI 318-19 / ASCE 7-16 de EST-017 / COR-024 y menciones AASHTO 2002
   de TESA-7.
6. Catálogo estándar de medidas de cajas de gavión y colchonetas (sólo 1×1×2 m y 2×1 m de proyectos).
7. Ecuación del talud infinito (seco, saturado, con flujo y cohesión); está en imagen en SUA-1/2.
8. Criterio de convergencia de la iteración de Bishop.
9. Tabla normativa de FS mínimos de taludes estáticos y pseudoestáticos (USACE EM 1110-2-1902, Eurocódigo, NB). Sólo criterios
   de proyecto: 1,5 / 1,1 (EF-01, GEO-004) y 1,3 / 1,0 saturado.
10. Ejemplo resuelto de taludes con datos de dovelas para usar como benchmark.
11. Regla normativa sobre descontar el pasivo frontal (sólo «½ del pasivo frente al dentellón», COR-024).

---

## 8. Decisiones de Claude para FRAVA Muro (tarea 096)

Lo que sigue no es fuente: es cómo se combinan las ecuaciones de esta ficha en la app. Cada punto queda a la vista en la
memoria de cálculo para que el proyectista lo revise.

1. **Capacidad portante:** `qadm` es dato del estudio geotécnico (estático y sísmico). La app no calcula Vesic ni Terzaghi
   porque las expresiones de los factores no están en la biblioteca (§2.3, §7.2).
2. **Pasivo frontal:** no se cuenta (queda del lado seguro; §7.11). Tampoco el peso del suelo sobre la puntera.
3. **Diseño estructural (armado de pantalla y zapata):** fuera de la 096 (§3, §7.5).
4. **Muro en voladizo:** empuje de Rankine (§1.1, §1.2) sobre el plano vertical que pasa por el extremo del talón; el relleno
   sobre el talón cuenta como peso; la sobrecarga sobre el talón no cuenta como peso. Sobrecarga según §1.4.
5. **Muro de gravedad y gavión:** Coulomb (§1.3) sobre el plano que une el talón con la arista superior del trasdós, y
   estabilidad según MAN-4 (§4.4) con dos correcciones demostradas en §6.1: `H` con `(B − a)` como dice la ec. 5.2, y los
   brazos físicos `Mr = W·S'' + Ev·S'`. En la ec. 5.7 se usa `μ` (dato) en lugar de `tan φ` y `C = 0`.
6. **Sismo:** KAE de Mononobe-Okabe (§1.6). El incremento `ΔE = E_AE − E_A`, más `(KAE − Ka)·q·H` de la sobrecarga
   (EST-017), se aplica a `puntoSismo·H` sobre el talón (dato; 0,6 por defecto, COR-024 / EST-017; las fuentes dan de 0,6 a
   0,66) con la misma inclinación que el empuje estático. Se suma la inercia `kh·W` del muro en su centro de gravedad; en el
   voladizo, también la del relleno sobre el talón si `inerciaRelleno` es verdadero (dato; verdadero por defecto).
   `kv` solo entra en M-O.
7. **Factores de seguridad mínimos:** son datos con valores por defecto de proyecto, no de norma (§2.1, §5.4):
   voladizo y gravedad 2,0 / 1,5 al vuelco y 1,5 / 1,1 al deslizamiento, `e ≤ B/6` y `B/4` (COR-024); gavión 1,5 / 1,1 y
   1,5 / 1,1, `e ≤ B/6` y `B/3` (MAN-4, A13-7); taludes 1,5 / 1,1 (COR-024, GEO-004).
8. **Juntas del gavión:** método de MAN-4 (§4.3, última parte) con `X = (0,5B − e)/0,4`, que es como lo evalúa el ejemplo.
   Las fórmulas empíricas están en t/m² y t/m³; la app convierte con 9,80665 kN/t.
9. **Taludes:** talud homogéneo con círculo; Bishop simplificado con el término sísmico de COR-024 (§5.2) y Fellenius (§5.1)
   solo sin sismo, con `N = W·cos α` (equilibrio de la dovela sin fuerzas entre dovelas). La presión de poros entra como
   `u = ru·γ·h`, donde `ru` es un dato del proyectista (0 por defecto). La iteración de Bishop termina con `|ΔFS| < 1e-6`
   (tolerancia numérica). No hay ejemplo de taludes reproducible en la biblioteca (§6.4): el validador comprueba la
   aritmética y que con φ = 0 Bishop y Fellenius coinciden, no un resultado publicado.
