# Ficha de fuentes verificadas — Diseño de pavimentos AASHTO 1993 (flexible y rígido)

Preparada a partir de los archivos de Google Drive del usuario (sólo lectura). Cada ítem indica **archivo + página del PDF**.
Las transcripciones entre comillas o en bloques `texto` son copia literal del texto extraído (`pdftotext -layout`); las
fórmulas se reescriben en notación lineal sin cambiar coeficientes. Lo que no aparece en las fuentes se marca **«NO ENCONTRADO»**.
Las comprobaciones numéricas propias (marcadas «Verificación») se hicieron en Python con las mismas ecuaciones; no son parte de las fuentes.

## 0. Fuentes usadas

| Abrev. | Archivo (Drive fileId) | Págs. | Autor / naturaleza |
|---|---|---|---|
| **DAP-03** | «20230422 DAP-03 AASHTO 1993 Pavimentos flexibles.pdf» (1xSdm9EK1EDtAXoL08LGMWmlZs3r3_trp) | 81 | Diapositivas, Dr. Ing. Luis Ricardo Vásquez Varela, U. Nacional de Colombia (Manizales). Página PDF = n.º de diapositiva «n / 81». |
| **DAP-04** | «20230429 DAP-04 AASHTO 1993 Pavimentos rígidos.pdf» (1nAjGUdLZdFgH0W90UoDs1wSCmMW8D17m) | 47 | Ídem, rígidos. Página PDF = «n /47». |
| **FAC-F** | «Factores AASHTO Pavimento flexible.pdf» (1MJ89F1a5lP8IhkoCv-0AuOzCXUUrqvU0) | 9 | Tablas de LEF «Preparado por Luis Ricardo Vásquez Varela». |
| **FAC-R** | «Factores AASHTO Pavimento rígido.pdf» (1AGuhKPPm3QCfdBmNvWv3i-e-IMvi6NVz) | 9 | Ídem, rígidos. |
| **FHWA-97** | «Determinación de los módulos elásticos de capas para el diseño de pavimentos en la Guía AASHTO de 1993.pdf» (1bMnCYJLRTPu6gdojI7gz-3Mp6CVdhoRf) | 22 | Traducción libre (Vásquez Varela) de FHWA-RD-97-077 (Von Quintus y Killingsworth, 1997). |
| **CBR-26** | «20260529 Método basado en CBR y método AASHTO flexibles.pdf» (1oolx83w_jHvAjwyqn0hv_jQLbdykcH1l) | 2 | Sólo gráficos (sin texto extraíble salvo rótulos). |
| **GUAY** | «ANEXO 9.3 Diseño aashto93 GUAYARA tesa.pdf» (1VWTyvB5rXc2-889aqeFScrePhK71ahM-) | 2 | Planillas de cálculo, TESA «Carretera Guayaramerín – Puente sobre el río Mamoré», dic-2011 (Bolivia). |
| **TESA-9** | «cap 09 PAVIMENTOS - DISEÑO DEL PAQUETE ESTRUCTURAL - TESA.doc» (1vRP072K9o0HqnxNlbAyXu5AGNDJYkP7K) | (.doc) | Capítulo 9 del mismo TESA; hallado con search_files. Se cita por sección y por la página del índice («9-n»). Sus ecuaciones son objetos «EMBED Equation.3» y **no son legibles** en el texto. |

Búsquedas adicionales en Drive (`fullText contains` 'AASHTO 93', 'ESAL', 'número estructural', 'Suplemento 1998', 'ejes equivalentes', '25629',
'Decreto Supremo 25629', 'pesos y dimensiones', 'Manual de Carreteras' + 'pavimento', 'factor de carril'; `title contains` 'pavimento', 'AASHTO', 'ABC',
'Manual de Diseño'): sólo devolvieron los archivos de arriba y documentos no relacionados (memorias estructurales/PTAR del proyecto Coroico). No hay
en Drive ningún manual ABC ni el D.S. 25629.

---

## 1. Pavimento flexible

### 1.1 Ecuación de diseño (W18)
**DAP-03 p. 42** («Ecuación de comportamiento para pavimentos flexibles»), repetida en p. 73:

```
log10 W18 = Zr·So + 9.36·log10(SN + 1) − 0.20 + log10[(p0 − pt)/(4.2 − 1.5)] / [0.40 + 1094/(SN + 1)^5.19] + 2.32·log10(Mr) − 8.07
```
Definiciones literales (p. 42):
- «W18 : Número de repeticiones del eje sencillo estándar AASHTO de 18 kips (80 kN, 8.165 ton.), estimadas para el periodo de diseño estructural, en el carril y en la dirección de diseño con un 50% de confiabilidad.»
- «Zr: Desviación normal estándar correspondiente a la confiabilidad del diseño (Zr ≤ 0).»
- «So: Desviación estándar total (“overall”) del proceso de diseño.»
- «SN: Número estructural del pavimento o de cualquiera de sus capas con 50% de confiabilidad.»
- «p0 − pt = ∆PSI : Reducción del PSI considerada para el diseño con un 50% de probabilidad.»
- «Mr: Módulo resiliente **(psi)** de la fundación del pavimento o de la capa subyacente a aquella para la cual se determina el SN con el 50 % de confiabilidad.»

**TESA-9 §9.5.10 (pág. 9-13)**: la ecuación está embebida (ilegible), pero define: «MR : Módulo resiliente del suelo de fundación en libras de fuerza por pulgada al cuadrado (lbf/pulg2)»; «SN : Número estructural del pavimento en pulgadas».

Rutina de solución (DAP-03 p. 45, macro Excel, literal):
```
Function SN(NESE As Double, ZS As Double, Gt As Double, E As Double) As Double
    ' Input: NESE = Tránsito real; ZS = Zr * So; Gt = log (ΔPSI/(4.2-1.5)); y E: Módulo resiliente (psi)
    ...  SN = 0.001
         b = ZS + 9.36 * .Log10(SN + 1) - 0.2 + Gt / (0.4 + 1094 / (SN + 1) ^ 5.19) + 2.32 * .Log10(E) - 8.07
         While b < a  (a = Log10(NESE)):  SN = SN + 0.001 ... Wend
```

Forma de confiabilidad (DAP-03 p. 51): «log 𝑊18 − 𝑍𝑟 ∙ 𝑆𝑜 = 𝑓(𝑆𝑁, Δ𝑃𝑆𝐼, 𝑀𝑟)»; «𝑊18 ∙ 10^(−𝑍𝑟∙𝑆𝑜) = 10^𝑁𝑖». CBR-26 p. 2 rótulo: «Ejes sencillos equivalentes de 18 kips mayorados con la ecuación W18 = w18 x (10) Zr*So».

### 1.2 Número estructural
**DAP-03 p. 42**: «𝑆𝑁 = 𝑎1 ∙ 𝐷1 + 𝑎2 ∙ 𝐷2 ∙ 𝑚2 + 𝑎3 ∙ 𝐷3 ∙ 𝑚3 — Donde 𝑎𝑖 es el coeficiente estructural de capa y 𝐷𝑖 es el espesor de la capa en pulgadas.» (p. 46: «SN = Σ Di × ai × mi»).
**TESA-9 §9.5.8 (pág. 9-11)**: «SN = a1d1 + a2d2m2 + a3d3m3 + … + andnmn» y «para cualquier capa de este tipo, incluyendo la superficie del pavimento, mi = 1 debe introducirse».

### 1.3 Coeficientes estructurales de capa (correlaciones)
| Capa | Ecuación (literal) | Validez / unidades | Fuente |
|---|---|---|---|
| Concreto asfáltico (HMA) — módulo desde Marshall | E = 0.0428·StM² + 92.452·StM + 74,683 | E en psi a 20 °C; StM en libras a 60 °C; «Válido para módulos de 100 ksi a 450 ksi»; «Ecuación propuesta a partir del ábaco de Van Til et al. (1972) en Huang (2004)» | DAP-03 p. 60 |
| a1 (Ullidtz 1987) | a1 = 0.40 × log(E_HMA / 435 ksi) + 0.44 | «Para: 0.20 ≤ a1 ≤ 0.44» | DAP-03 p. 60 |
| a1 (Guía AASHTO según FHWA) | a1 = 0.40 · log(E_RT / 450) + 0.44 | «ERT es el módulo resiliente, en ksi, medido mediante el ensayo de carga cíclica en tracción indirecta de acuerdo con el método ASTM D4123»; medir a 68 °F (20 °C); «el valor promedio empleado por la mayoría de las agencias … es de 0.42» | FHWA-97 p. 14–15 (Ec. 11) |
| Base granular no tratada — módulo desde CBR | E_BGNT = 4,511 · CBR^0.4189 | psi; «Válido para módulos de 15 ksi a 30 ksi» | DAP-03 p. 61 |
| a2 (AASHTO 1993) | a2 = 0.249 × log(E_BG) − 0.977 | E en psi | DAP-03 p. 61; FHWA-97 p. 15 (Ec. 14, «MR … en psi») |
| a2 (Ullidtz 1987) | a2 = 0.25 × log(E_BG / 23 ksi) + 0.11 | «Para: 0.06 ≤ a2 ≤ 0.20» | DAP-03 p. 61 |
| Subbase granular no tratada — módulo desde CBR | E_SBGNT = 5,229 · CBR^0.2963 | psi; «Válido para módulos de 10 ksi a 20 ksi» | DAP-03 p. 64 |
| a3 (AASHTO 1993) | a3 = 0.227 × log(E_SBG) − 0.839 | E en psi | DAP-03 p. 64; FHWA-97 p. 17 nota 8 |
| a3 (Ullidtz 1987) | a3 = 0.23 × log(E_SBG / 23 ksi) + 0.15 | «Para: 0.06 ≤ a3 ≤ 0.20» | DAP-03 p. 64 |
| Base tratada con cemento | E_CTB = 452,689 · e^(0.0007·Qc); a2 = 0.52 × log(E_CTB/435 ksi) + 0.08 | Qc = compresión no confinada 7 días (psi); «Válido para módulos de 530 ksi a 940 ksi»; «0.10 ≤ a2 ≤ 0.28» | DAP-03 p. 67 |
| Base tratada con asfalto | E_BTB = 83,962 · e^(0.0009·StM); a2 = 0.30 × log(E_BTB/435 ksi) + 0.33 | «Válido para módulos de 100 ksi a 400 ksi»; «0.10 ≤ a2 ≤ 0.30» | DAP-03 p. 68 |

Modelo k-θ (DAP-03 p. 63 base, p. 65 subbase): E = k1 × θ^k2. Tablas literales:
- Base: Seca k1 6,000–10,000, k2 0.5–0.7; Húmeda 4,000–6,000, 0.5–0.7; Saturada 2,000–4,000, 0.5–0.7. θ (psi) según espesor de CA y Mr subrasante 3,000 / 7,500 / 15,000 psi: «Menos de 2» plg → 20 / 25 / 30; «2–4» → 10 / 15 / 20; «4–6» → 5 / 10 / 15; «Más de 6» → 5 / 5 / 5.
- Subbase: Seca 6,000–10,000, 0.4–0.6; Húmeda 4,000–6,000, 0.4–0.6; Saturada 1,500–4,000, 0.4–0.6. θ: CA «Menos de 2» → 10.0 psi; «2–4» → 7.5; «Más de 4» → 5.0 («para espesores de subbase entre 6 y 12 pulgadas»).
- Guía AASHTO (Parte I, 1.6), DAP-03 p. 66: θ (psi) 100 → Mr = 740 x CBR; 30 → 440 x CBR; 20 → 340 x CBR; 10 → 250 x CBR.

Valores usados en el proyecto boliviano (TESA-9 §9.5.9, Cuadro 9.6, pág. 9-12): «Concreto Asfáltico 0.42; Tratamiento Superficial 0.00; Base Granular 0.13; Sub base Granular 0.12; Mejoramiento de subrasante CBR<10% 0.08». Para pavimento antiguo (Cuadro 9.7, pág. 9-15, «en base a la Tabla 5.2 de la AASHTO»): Base granular 0.12, Subbase granular 0.11. Módulos elásticos (§9.5.7, pág. 9-11): «Concreto Asfáltico: 2,760,000 kPa; Capa Base Granular: 195,000 kPa; Capa base suelo cemento: 240,000 kPa; Sub base: 118,000 kPa».

### 1.4 Módulo resiliente de la subrasante a partir del CBR
**DAP-03 p. 59** (literal):
- «El módulo resiliente se puede estimar a partir del CBR (< 10) mediante la relación de Heukelom y Klomp (la constante oscila entre 750 y 3,000): **Mr (psi) = 1,500 × CBR**»
- «Otras correlaciones: TRRL: **Mr (psi) = 2,555 × CBR^0.64**; Georgia: **Mr (psi) = 3,116 × CBR^0.478**; Ohio: **Mr (psi) = 1,200 × CBR**». (Sin rango de validez indicado para estas tres.)

Módulo efectivo por daño estacional (DAP-03 p. 57): «uf = 1.18 × 10^8 × Mr^−2.32 … Mr: Módulo resiliente de la subrasante (psi) … se evalúa para el módulo resiliente de los 12 meses o las 24 quincenas del año. Se obtiene el daño relativo promedio y, mediante la misma ecuación, se obtiene el módulo resiliente efectivo para diseño.»

TESA-9 §9.5.6 (pág. 9-10): usa ecuaciones «de acuerdo a experiencia Sudafricana» (embebidas, **ilegibles**): «La primera ecuación se utiliza para valores de CBR entre 2 < CBR < 12, y la segunda ecuación para valores entre 12 < CBR < 80. El Método AASHTO, también provee una ecuación para el modulo Resiliente, para CBR’s, menores a 10% … Se adoptan los valores de MR dados por AASHTO; de no existir asumimos valores de la formula de Experiencia sudafricana.» CBR de diseño al 75 % de ocurrencia: «23.1% y 20.7%, para los tramo 1 y 2» (§9.5.5, pág. 9-8).
> Nota: los Mr de GUAY (18.641 ksi para CBR 23.1; 17.550 ksi para CBR 20.7; 37.05 ksi para CBR 80.55) **no** se reproducen con 1500·CBR, 2555·CBR^0.64 (19.06 / 17.77 / 42.39 ksi), 3116·CBR^0.478 ni 1200·CBR. La correlación «sudafricana» exacta: **NO ENCONTRADO** (ecuación embebida no legible).

Ajuste de módulos FWD → laboratorio (FHWA-97 p. 5–6): «MR(LAB) = C × E(FWD)»; CA a 41 °F (5 °C) C = 1.00, 77 °F (25 °C) 0.36, 104 °F (40 °C) 0.25; base/subbase bajo PCC 1.32, bajo CA 0.62, entre estabilizado y CA 1.43; terraplén bajo subbase estabilizada 1.32, sin base/subbase 0.52, con base/subbase 0.35.

### 1.5 Coeficientes de drenaje m (flexible)
**DAP-03 p. 70** (literal):

| Calidad del drenaje | El 50% del agua libre se remueve en… |
|---|---|
| Excelente | 2 horas |
| Buena | 1 día |
| Aceptable | 1 semana |
| Mala | 1 mes |
| Muy mala | El agua no drenará |

| Calidad | Menos del 1% | 1% - 5% | 5% - 25% | Más del 25% |
|---|---|---|---|---|
| Excelente | 1.40 – 1.35 | 1.35 – 1.30 | 1.30 – 1.20 | 1.20 |
| Buena | 1.35 – 1.25 | 1.25 – 1.15 | 1.15 – 1.00 | 1.00 |
| Aceptable | 1.25 – 1.15 | 1.15 – 1.05 | 1.00 – 0.80 | 0.80 |
| Mala | 1.15 – 1.05 | 1.05 – 0.80 | 0.80 – 0.60 | 0.60 |
| Muy mala | 1.05 – 0.95 | 0.95 – 0.75 | 0.75 – 0.40 | 0.40 |
(«% del tiempo en que la estructura del pavimento flexible está expuesta a humedades cercanas a la saturación»)

> ⚠ Discrepancia: TESA-9 Cuadro 9.5 (pág. 9-12) presenta como «coeficientes de drenaje mi» para el flexible los valores 1.25-1.20 … 0.70, que coinciden con la tabla **Cd de rígidos** de DAP-04 p. 34, no con la tabla m de DAP-03. El TESA adoptó «calidad de drenaje … regular … entre 5% y 25% … mi = 1,1».

Tiempo de drenaje (DAP-03 p. 71): T_N = n_e·L_R / (α·i_R·k); α = 2.0 para 50 % y 1.0 para 85 %; n_e = 1 − [γd/(Gs·γw)]·(1 + Gs·We); «La porosidad efectiva de materiales de base y subbase bien gradados no supera 0.15». Ejemplo p. 75: n_e 0.15, k 20 m/día, bombeo 2 %, pendiente 4 %, carril 4.0 m → i_R = 4.47 %, L_R = 8.94 m, «T50% = 0.75 días».

### 1.6 Espesores mínimos
**DAP-03 p. 73** («Espesores mínimos (plg.)»; tránsito NESE o W18):

| Tránsito | Concreto asfáltico | Base granular |
|---|---|---|
| Menos de 50,000 | 1.0 o T.S. | 4.0 |
| 50,001 – 150,000 | 2.0 | 4.0 |
| 150,001 – 500,000 | 2.5 | 4.0 |
| 500,001 – 2,000,000 | 3.0 | 6.0 |
| 2,000,001 – 7,000,000 | 3.5 | 6.0 |
| Más de 7,000,000 | 4.0 | 6.0 |

Subbase (DAP-03 p. 77): «Opcional, comparar con un mínimo constructivo de 4.0 pulgadas (AASHTO) o 6.0 pulgadas (INVÍAS).» TESA-9 §9.5.10 cita «Sección II-35; AASHTO/93».

### 1.7 Procedimiento por capas
**DAP-03 p. 72–73** («Método de capas para materiales de base con Mr ≤ 40,000 psi»):

| Capa | Espesor real D* | SN real SN* | Módulo empleado para obtener el SN |
|---|---|---|---|
| 1 | D1* ≥ SN1/a1 | SN1* = a1·D1* ≥ SN1 | EBG o ECTB o EBTB |
| 2 | D2* ≥ (SN2 − SN1*)/(a2·m2) | SN2* = a2·m2·D2*; SN1* + SN2* ≥ SN2 | ESBG |
| 3 | D3* ≥ (SN3 − SN1* − SN2*)/(a3·m3) | — | Mr |

Literal: «Un asterisco (*) en los valores de D o SN indica que son los valores realmente empleados y que deben ser mayores que los valores requeridos.» «Este procedimiento es válido para bases y subbases con módulos resilientes hasta 40 ksi, para valores superiores se emplean espesores constructivos mínimos.»
TESA-9 §9.5.10 (pág. 9-13/14): «Determinación de los números estructurales necesarios sobre la subrasante (SN3), sobre la sub-base (SN2) y sobre la base (SN1) … en caso de que los espesores obtenidos … resulten inferiores a los espesores mínimos … dichos mínimos deberán ser adoptados, lo que obliga a la definición de nuevos valores de SN1 y SN2».
Refuerzo (TESA-9 §9.6, pág. 9-15): «SNol = aolDol = SNf − SNef».

---

## 2. Pavimento rígido

### 2.1 Ecuación AASHTO 1993
**DAP-04 p. 11** (y p. 41):
```
log W18 = Zr·So + 7.35·log(D + 1) − 0.06 + log[ΔPSI/(4.5 − 1.5)] / [1.0 + 1.624×10^7/(D + 1)^8.46]
          + (4.22 − 0.32·pt) · log{ S'c·Cd·(D^0.75 − 1.132) / [215.63·J·(D^0.75 − 18.42/(Ec/k)^0.25)] }
```
Definiciones (p. 11, literal): «W18: Número de repeticiones del eje sencillo estándar AASHTO de 18 kips para pavimentos rígidos, estimado para el periodo de diseño estructural con 50 % de confiabilidad.» «D: Espesor del pavimento de concreto hidráulico (plg.).» «S’c: Módulo de rotura promedio del concreto (psi).» «Cd: Coeficiente de drenaje.» «J: Coeficiente de transferencia de carga.» «Ec: Módulo de Young promedio del concreto (psi).» «k: Módulo de reacción promedio de la subrasante (psi/plg.).» «pt: Funcionalidad final del pavimento.»
p. 41: «El rango del espesor varía entre 5.0 y 14.0 pulgadas.» «Si las condiciones de construcción lo permiten, se debe reportar el espesor de diseño redondeado a 0.5 pulgadas.» «… los valores de cada variable deben ser promedios …». p. 14: «S’c ≠ MR: módulo de rotura de la especificación».

### 2.2 Suplemento AASHTO 1998
Sólo mención (DAP-03 p. 39; DAP-04 p. 2): «1998: Suplemento a la cuarta edición: Procedimiento alternativo de diseño para pavimentos rígidos y juntas de pavimentos rígidos.» **Ecuación del Suplemento 1998: NO ENCONTRADO.**

### 2.3 Coeficiente de transferencia de carga J
**DAP-04 p. 37** (literal):

| Tipo de berma | Concreto asfáltico (sin berma anclada) — Sí | — No | Anclada y de concreto de cemento Pórtland — Sí | — No |
|---|---|---|---|---|
| Pavimentos con juntas: concreto simple o reforzado | 3.2 | 3.8 – 4.4 | 2.5 – 3.1 | 3.6 – 4.2 |
| Pavimento de concreto continuamente reforzado | 2.9 – 3.2 | NA | 2.3 – 2.9 | NA |
(«Dispositivos de transmisión de carga Sí / No»). Notas: «Con dovelas: J = 3.2. Representa el AASHO Road Test (sin berma anclada).» Continuamente reforzado con bermas ancladas: «J = 2.3 a 2.9. Se sugiere J = 2.6.»

DAP-04 p. 38 («Apéndice KK, Volumen 2»), J calculados, D (in) / k = 100 / k = 600 psi/in:
- Simple/reforzado con juntas, berma asfáltica, CON transferencia: 7, 10, 13 → 3.2 / 3.2 en todos. SIN transferencia: 7 → 4.5/5.2; 10 → 4.1/4.8; 13 → 3.9/4.5.
- Ídem, berma anclada rígida, CON: 7 → 2.8/3.0; 10 → 2.7/2.9; 13 → 2.7/2.8. SIN: 7 → 3.7/4.0; 10 → 3.6/3.8; 13 → 3.6/3.7.
- Continuamente reforzado, berma asfáltica CON: 7 → 2.9/2.6; 10 → 3.0/2.8; 13 → 3.1/2.9. Berma anclada CON: 7 → 2.5/2.3; 10 → 2.6/2.4; 13 → 2.6/2.5. SIN: «No aplica».

### 2.4 Coeficiente de drenaje Cd
**DAP-04 p. 34** (literal; mismas definiciones de calidad que 1.5):

| Calidad | Menos del 1% | 1% - 5% | 5% - 25% | Más del 25% |
|---|---|---|---|---|
| Excelente | 1.25 – 1.20 | 1.20 – 1.15 | 1.15 – 1.10 | 1.10 |
| Buena | 1.20 – 1.15 | 1.15 – 1.10 | 1.10 – 1.00 | 1.00 |
| Aceptable | 1.15 – 1.10 | 1.10 – 1.00 | 1.00 – 0.90 | 0.90 |
| Mala | 1.10 – 1.00 | 1.00 – 0.90 | 0.90 – 0.80 | 0.80 |
| Muy mala | 1.00 – 0.90 | 0.90 – 0.80 | 0.80 – 0.70 | 0.70 |

### 2.5 Módulo de reacción: compuesto, capa rígida, efectivo y pérdida de soporte LS
- Sin subbase (DAP-04 p. 23): «k (psi/plg.) = Mr (psi) / 19.4».
- k compuesto, fundación semi-infinita (p. 24, «125 análisis … Apéndice LL»):
  `ln k∞ = −2.807 + 0.1253·(ln DSB)² + 1.062·ln Mr + 0.1282·ln DSB·ln ESB − 0.4114·ln DSB − 0.0581·ln ESB − 0.1317·ln DSB·ln Mr`
  «k∞ … (máximo 1500 psi / plg.). R² = 0.961»; DSB espesor de subbase (pulgadas), ESB módulo de la subbase (psi), Mr (psi). p. 22: «ESB / Mr ≤ 4.0».
- Capa rígida a < 10 pies (p. 25–26, «375 análisis … Apéndice LL»):
  `ln krf = 5.303 + 0.0710·ln DSG·ln Mr + 1.366·ln k∞ − 0.9187·ln DSG − 0.6837·ln Mr`  (DSG en pulgadas; «10 pies = 120 pulgadas»).
- Daño relativo y k efectivo (p. 27):
  `ur_i = [D^0.75 − 18.42/(Ec/k_i)^0.25]^(4.22−0.32·pt)`; `keff = Ec / [18.42 / (D^0.75 − ūr^(1/(4.22−0.32·pt)))]^4`.
  Simplificación «Ec = 5 x 10^6 psi y … funcionalidad final de 2.5»: `ur_i = (D^0.75 − 0.39·k_i^0.25)^3.42`; `keff = 43.23·(D^0.75 − ūr^0.2924)^4`.
- Pérdida de soporte (p. 29 y 45, tabla literal):

| Tipo de material | Rango de E (ksi) | LS |
|---|---|---|
| Base granular tratada con cemento | 1,000 a 2,000 | 0.0 a 1.0 |
| Mezclas de grava - cemento | 500 a 1,000 | 0.0 a 1.0 |
| Base tratada con asfalto | 350 a 1,000 | 0.0 a 1.0 |
| Mezclas estabilizadas con asfalto | 40 a 300 | 0.0 a 1.0 |
| Estabilización con cal | 20 a 70 | 1.0 a 3.0 |
| Materiales granulares no tratados | 15 a 45 | 1.0 a 3.0 |
| Materiales de suelo fino o subrasante natural | 3 a 40 | 2.0 a 3.0 |

  Ajuste (p. 30): LS = 0.0 → k_LS = keff; LS = 1.0 → k_LS = 0.8545·keff^0.8363; LS = 2.0 → k_LS = 0.8414·keff^0.6391; LS = 3.0 → k_LS = 0.6801·keff^0.5335.

### 2.6 Concreto: Ec y S'c
DAP-04 p. 31: «Ec = 57,000 · √(f'c [psi])» («propuesta por el American Concrete Institute»). «Módulo de rotura S’c (psi): Valor promedio obtenido en especímenes curados durante 28 días y cargados en el tercio medio (ASTM C78). No debe emplearse el valor de la especificación de construcción…». p. 32: Vm = Vmín / [1 − (1.10, 1.24)·CV]; ej.: 4.2 MPa espec., CV 15 % → «4.79 y 4.91 MPa (695 a 712 psi). Se podría aproximar S’c = 704 psi.» (INVÍAS, Colombia: NT1 3.8, NT2 4.0, NT3 4.2 MPa.)

### 2.7 Relación ESAL flexible ↔ rígido
DAP-04 p. 40 (cita de la Guía, Parte III, 5.2.3): «La conversión de los ESE para pavimento rígido en ESE para pavimento flexible requiere multiplicar el primer valor por 0.67. Por ejemplo, 15 millones de ESE para pavimento rígido equivalen a 10 millones de ESE para pavimento flexible».

---

## 3. Parámetros comunes

### 3.1 Confiabilidad R → Zr
**DAP-03 p. 53** (= DAP-04 p. 18): R (%) → Zr: 50 → 0.0000; 60 → −0.2533; 70 → −0.5244; 75 → −0.6745; 80 → −0.8416; 85 → −1.0364; 87.5 → −1.1503; 90 → −1.2816; 91 → −1.3408; 92 → −1.4051; 93 → −1.4758; 94 → −1.5548; 95 → −1.6449; 96 → −1.7507; 97 → −1.8808; 98 → −2.0537; 99 → −2.3263; 99.9 → −3.0902; 99.99 → −3.7190; 99.999 → −4.2649.

Confiabilidad recomendada (misma página), Urbano / Rural: Interestatales y otras autopistas 85 – 99.9 / 80 – 99.9; Arterias principales 80 – 99 / 75 – 95; Colectoras 80 – 95 / 75 – 95; Locales 50 – 80 / 50 – 80.
Periodo de análisis (años): Altos volúmenes urbano 30 – 50; rural 20 – 50; bajos volúmenes pavimentado 15 – 25; afirmado 10 – 20.
TESA-9 §9.5.4 (pág. 9-8): «R = 80 % (ZR = -0,841) indicado para arterias colectoras y una desviación estándar combinado de S0 = 0,49».

### 3.2 Desviación estándar So
DAP-03 p. 52 / DAP-04 p. 17: So = √(SN² + Sw²) («la expresión no es igual a So = SN + Sw»).

| Tipo | Rango So | So con varianza del tránsito | So SIN varianza del tránsito |
|---|---|---|---|
| Flexible | 0.40 – 0.50 | 0.49 | 0.44 |
| Rígido | 0.30 – 0.40 | 0.39 | 0.34 |
Sw sugerido: flexible «Sw = 0.216» (DAP-03 p. 52); rígido «𝑆𝑤 = 0.191» (DAP-04 p. 17).

### 3.3 Serviciabilidad
DAP-03 p. 55 / DAP-04 p. 20: Flexible PSI inicial 4.2; Rígido PSI inicial 4.5. PSI final: Vías principales 2.5; Vías secundarias 2.0; Condición de falla 1.5. Usuarios que encuentran inaceptable: 3.0 → 12 %; 2.5 → 55 %; 2.0 → 85 %; 1.5 → ≈100 %.
TESA-9 §9.5.3: «Pi = 4,2 … Pf = 2,5».

### 3.4 Factores de equivalencia de carga (LEF)
**Flexible — DAP-03 p. 46** (literal en notación lineal):
```
log(Wtx/Wt18) = log(1/Fx) = 4.79·log(18 + 1) − 4.79·log(Lx + L2) + 4.33·log(L2) + Gt/βx − Gt/β18
Gt  = log[(po − pt)/(4.2 − 1.5)]
βx  = 0.40 + 0.081·(Lx + L2)^3.23 / [(SN + 1)^5.19 · L2^3.23]
β18 = 0.40 + 0.081·(18 + 1)^3.23 / [(SN + 1)^5.19 · 1^3.23] = 0.40 + 1094/(SN + 1)^5.19
```
«Lx: Carga aplicada sobre el eje a convertir (kips). L2: Código que representa el tipo de eje a convertir. Sencillo = 1, Tándem = 2 y Tridem = 3.»

**Rígido — DAP-04 p. 12**:
```
log(Wtx/Wt18) = log(1/Fx) = 4.62·log(18 + 1) − 4.62·log(Lx + L2) + 3.28·log(L2) + Gt/βx − Gt/β18
Gt  = log[(po − pt)/(4.5 − 1.5)]
βx  = 1.0 + 3.63·(Lx + L2)^5.20 / [(D + 1)^8.46 · L2^3.52]
β18 = 1.0 + 3.63·(18 + 1)^5.20 / [(D + 1)^8.46 · 1^3.52] = 1.0 + 1.624×10^7/(D + 1)^8.46
```
Tablas: FAC-F (SN 1.0–6.0, pt 2.0/2.5/3.0; sencillo 2–50 kips, tándem y tridem 2–90 kips) y FAC-R (D 4–14 plg, mismos pt). Transcripción literal completa en el **Anexo A**.
Verificación: con las ecuaciones de arriba se reproducen los valores tabulados (p. ej. flexible SN 3, pt 2.5: sencillo 22 kips 2.17; tándem 36 kips 1.38; tridem 54 kips 1.66; SN 5, pt 2.0, sencillo 30 kips 8.7; rígido D 8, pt 2.0, sencillo 22 kips 2.35; D 10, sencillo 50 kips 83.0).

### 3.5 Distribución direccional, por carril y crecimiento
- TESA-9 §9.5.2 (pág. 9-7): «DS = Distribución de trafico por sentido = 0.5; DP = Distribución de trafico por pista = 1; TMDA = Tráfico medio diario anual (sin vehículos livianos); FeG = Factor de equivalencia global (cargas)». Luego: «Generalmente el Factor de Distribución por Sentido es 50%, pero por seguridad … se adoptará un valor igual al 60% por sentido.» La ecuación de EE8,2 anual está embebida: **NO legible**.
- **Tabla de factor de distribución por carril DL (AASHTO): NO ENCONTRADO.**
- **Fórmula del factor de crecimiento: NO ENCONTRADO** (TESA usa proyecciones de tráfico del estudio de demanda, Cuadro 9.1, no legible).
- Criterio TESA para FEC (§9.5.1, pág. 9-6): «Número estructural SN = 3 y Serviciabilidad final PSI = 2,5»; «80% de los vehículos transitaran completamente cargados y el 20% descargados».

---

## 4. Especificidades bolivianas
- **Límites de carga por eje del D.S. 25629: NO ENCONTRADO** (no existe el documento en Drive).
- **Manual ABC de diseño de pavimentos / carreteras: NO ENCONTRADO.** Única mención (TESA-9 §9.8): «se tomó también como referencia el Estudio proporcionado … por el ABC, del tramo Riberalta - Guayaramerín».
- Pesos por eje usados en el TESA Guayaramerín (TESA-9 Cuadro 9.2, pág. 9-6) — son **supuestos de proyecto**, no límites legales:

| Vehículo | Ejes | Cargado | Vacío |
|---|---|---|---|
| 1. Vehículo liviano | ES(RS) + ES(RS) | 0.6 + 0.6 ton | 0.6 + 0.6 ton |
| 2. Utilitario | ES(RS) + ES(RS) | 2.5 + 4.0 ton | 2.0 + 2.0 ton |
| 4. Mini Bus y Micro Bus | ES(RS) + ES(RS) | 3 + 6 | 2 + 4 |
| 5. Buses Medianos | ES(RS) + ES(RS) | 4 + 9 ton | 2 + 4 ton |
| 6. Buses Grandes | ES(RS) + ES(RD) | 6 + 11 ton | 3 + 9 ton |
| 7. Camión mediano | ES(RS) + ES(RD) | 6 + 11 ton | 3 + 8 ton |
| 8. Camión grande 2 ejes | ES(RS) + ET(RD) | 6 + 18 ton | 3 + 10 ton |
| 9. Camión grande 3 ejes | ES(RS) + ET(RD) + ET(RD) | 7 + 15 + 18 ton | 3 + 10 + 11 ton |
| Camión articulado | ES(RS) + ET(RD) + Etr(RD) | 7 + 15 + 23 ton | 3 + 10 + 11 ton |
«(RS) Ruedas Simples; (RD) Ruedas dobles». (El texto lista «Camión Grande 2 ejes» con ET, tal cual.)

---

## 5. Ejemplos resueltos (benchmarks)

### B1 — GUAY Tramo 1 (página 1/2) — Bolivia, dic-2011
Literal (GUAY p. 1): W18 = **2,139,916**; R = 80 %; Zr = **−0.841**; So = **0.49**; CBR subrasante 23.1 %; Mr subrasante = **18.641 ksi**; pi = 4.2; pt = 2.5; periodo 20 años; CBR base y subbase 80.55 %; Mr base = Mr subbase = **37.05 ksi**; Mr carpeta 0.00; a1 = 0.42, a2 = 0.12, a3 = 0.11; m2 = m3 = 1.10.
Salida literal:
```
                                                     SN       SN*     SN*
NUMERO ESTRUCTURAL REQUERIDO TOTAL (SNREQ)          2.610
NUMERO ESTRUCTURAL CARPETA (SNCA)                   2.000    1.16
NUMERO ESTRUCTURAL BASE GRANULAR (SNBG)             0.843    0.78
NUMERO ESTRUCTURAL SUB BASE (SNSB)                  0.673    1.43    3.37
ESPESOR DE LAS CAPAS            TEORICO   ADOPTADO
ESPESOR CARPETA RODADURA (cm)    12.10      7.00   TSD
ESPESOR BASE GRANULAR (cm)       16.21     15.00
ESPESOR SUB BASE GRANULAR (cm)   14.13     30.00
ESPESOR TOTAL (cm)               42.4      52.0
```
Verificación: SN(W18, Zr·So, ΔPSI 1.7, Mr 18,641 psi) = 2.608 ≈ **2.610** ✓; SN con Mr 37,050 psi = 1.997 ≈ **SNCA 2.000** ✓; espesores teóricos = SN/(a·m) × 2.54 (12.10, 16.21, 14.13 cm ✓); SN* = a·m·D/2.54 (7 cm → 1.16; 15 cm → 0.78; 30 cm → 1.43; Σ 3.37 ✓). SNBG 0.843 y SNSB 0.673 no se derivan de forma evidente del procedimiento por capas (SNCA+SNBG+SNSB = 3.516 ≠ 2.610): usar sólo SNREQ, SNCA y SN* como benchmark.

### B2 — GUAY Tramo 2 (página 2/2)
Igual a B1 salvo: W18 = **1,942,922**; CBR 20.7 %; Mr subrasante = **17.550 ksi**. Salida: SNREQ **2.630**; SNCA **1.965** / 1.16; SNBG 0.808 / 0.78; SNSB 0.693 / 1.43 / 3.37; teórico 11.88 / 15.54 / 14.55 cm (total 42.0); adoptado 7.00 TSD / 15.00 / 30.00 (52.0).
Verificación: 2.627 ≈ 2.630 ✓; 1.965 ✓.

### B3 — DAP-03 Ejemplo 1, flexible (p. 74, 76–77)
Datos (p. 74): CBR = 3.0 → «Mr = 4,500 psi / 5,161 psi / 9,090 psi» (1,500×CBR; 2,555×CBR^0.64; «K × CBR^0.64»); «NESE = W18 = 4’000,000»; «Sw = 0.04»; «SN = 0.44»; «Confiabilidad = 90 %»; PSI 4.2 → 1.5; m2 = m3 = 1.0; HMA EHMA = 435,000 psi, a1 = 0.44; base CBR 80, EBG = 28,000 psi, a2 = 0.13; subbase CBR 30, ESBG = 15,000 psi, a3 = 0.11.
Resultados (p. 76–77, literal): «So = √(0.44² + 0.04²) = 0.442»; «∆PSI = 2.7»; «SN1 = 2.524 … D1 = 2.524 / 0.44 = 5.74 pulgadas … D1* = 6.0 pulgadas»; «SN1* = 2.640»; «SN2 = 3.114 … D2 = (3.114 – 2.640) / (0.13 x 1.0) … = 3.65 pulgadas … D2* = 6.0 pulgadas»; «SN2* = 0.780 … 3.420 ≥ 3.114»; «SN3 = 4.545 (con función de Excel, Mr = 4,500 psi) … D3 = 10.3 pulgadas … D3* = 10.5 pulgadas»; «SN3* = 1.155 … 4.575 ≥ 4.545».
Diseños: Mr 4,500 psi → CA 6.0 / BG 6.0 / SBG 10.5 plg; Mr 5,161 → 6.0 / 6.0 / 9.0; Mr 9,090 → 6.0 / 6.0 / 6.0 plg.
Verificación (Zr −1.2816, So 0.442): SN(28,000) = 2.525; SN(15,000) = 3.114; SN(4,500) = 4.545 ✓.

### B4 — DAP-03 Ejemplo 2, flexible (p. 79, tabla en imagen, leída visualmente)
Mismo tránsito/confiabilidad; CA 435,000 psi, a 0.440. Caso Mr subrasante **5,161 psi**: base 26,308 psi, a2 0.124, m 1.00, SN 2.939, D 2.42 → 6.00, SN* 0.742, θ 7.272; subbase 17,889 psi, a3 0.126, SN 4.360, D 7.74 → 8.00, SN* 1.011; capa 1: SN 2.580, D 5.86 → 6.00, SN* 2.640; Σ SN* 4.392.
Caso Mr **9,090 psi**: capa 1 SN 2.391, D 5.43 → 5.50, SN* 2.420; base 32,754 psi, a2 0.147, SN 2.939, D 3.52 → 6.00, SN* 0.884, θ 10.478; subbase 17,889 psi, a3 0.126, SN 3.659, D 2.81 → 6.00, SN* 0.758; Σ 4.062.
Verificación: SN(26,308) = 2.580; SN(17,889) = 2.939; SN(5,161) = 4.360; SN(32,754) = 2.390; SN(9,090) = 3.658 ✓; a2 = 0.249·log(26,308) − 0.977 = 0.124 ✓; a3 = 0.227·log(17,889) − 0.839 = 0.126 ✓.

### B5 — DAP-04 Ejemplo 1, rígido (p. 42–43)
Datos (p. 42): Mr = 5,161 psi; lecho rocoso a 1.50 m; 6 plg de subbase granular; «Sw = 0.04 y SN = 0.34. So = 0.342»; R 90 %; po 4.5, pt 1.5, ΔPSI 3.0; S’c = 650 psi; Cd = 1.0; J = 3.2; Ec = 4,000,000 psi; W18 = 4,000,000/0.67 = **5,970,149**.
Resultados (p. 43, literal): «DSG = 1.50 m = 59.05 plg.»; «ESB = 15,000 psi a 20,644 psi»; «k∞ = 300 psi/in (pci) [262 pci con la fórmula]»; «krf = 400 psi/in (pci) [329 pci con la fórmula]»; «LS = 1.0»; «keff = 105 psi/in (pci) [109 pci con la fórmula]»; «D = 8.5 pulgadas [9.0 pulgadas en Excel]».
Verificación: k∞(ESB 15,000) = 262.4; krf = 328.7; 0.8545·329^0.8363 = 108.8; D (k 109) = 8.81 plg → 9.0 (redondeo a 0.5) ✓.

### B6 — FHWA-97 (p. 19–21), módulo de base granular in situ
k1 = 1,561, k2 = 0.82, k3 = −0.03, pa = 14.7 psi, θ = 13.0 psi, σd = 10.7 psi → «MR = 20,932 psi»; iteración converge a «20,882 psi»; módulo de diseño por fatiga (9 meses 20,882; 2 meses 15,662; 1 mes 10,441 psi; Uf = 1.885×10³·MR^−0.721) → «18,589 psi».

### Otros
- DAP-03 p. 81 / CBR-26: nomogramas (ejemplo de la Guía «W18 = 5 x 10^6, R = 95 %») — sólo gráficos, sin valores numéricos completos de salida.
- CBR-26: gráfico «Confiabilidad: 50 %; Pérdida de serviciabilidad: 1.7; HMA/BG/SBG E (ksi) 435/30/15; a 0.44/0.14/0.11; m 1.00/1.00» y curvas «SBG. Mr=1,5 / 3,0 / 6,0 ksi» — sin tabla de valores: no usable como benchmark numérico.

---

## 6. Resumen de faltantes («NO ENCONTRADO»)
1. Ecuación y procedimiento del Suplemento AASHTO 1998 (rígidos).
2. Tabla de factor de distribución por carril (DL) de AASHTO.
3. Fórmula del factor de crecimiento de tránsito.
4. Límites legales de carga por eje (D.S. 25629) y cualquier manual ABC.
5. Correlación CBR→Mr «sudafricana» usada en el TESA (ecuación embebida ilegible) y, por tanto, el origen exacto de Mr 18.641 / 17.550 / 37.05 ksi en GUAY.
6. Ecuaciones del TESA-9 (EE8,2 anual, espesores por capa): embebidas, ilegibles.

---

## Anexo A — Tablas LEF literales (FAC-F y FAC-R)
Texto extraído tal cual (`pdftotext -layout`), una página por bloque. Columnas: número estructural SN (FAC-F) o espesor de losa D en pulgadas (FAC-R); filas: carga del eje Lx (kips).

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 1
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                    Funcionalidad final                   2.0
                                                        Número estructural
Carga del eje
                1.0      1.5        2.0      2.5       3.0      3.5       4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.0002   0.0002    0.0002    0.0002    0.0002   0.0002    0.0002   0.0002   0.0002   0.0002   0.0002
      4          0.002    0.002     0.003     0.002     0.002    0.002     0.002    0.002    0.002    0.002    0.002
      6          0.009    0.011     0.012     0.012     0.011    0.011     0.010    0.010    0.009    0.009    0.009
      8          0.030    0.032     0.035     0.037     0.036    0.035     0.033    0.032    0.031    0.030    0.029
     10          0.075    0.079     0.085     0.089     0.090    0.088     0.085    0.082    0.079    0.077    0.076
     12          0.165    0.170     0.177     0.185     0.189    0.187     0.183    0.178    0.174    0.171    0.168
     14          0.325    0.329     0.338     0.348     0.354    0.354     0.350    0.344    0.338    0.334    0.331
     16          0.589    0.592     0.598     0.606     0.613    0.614     0.612    0.607    0.603    0.599    0.596
     18           1.00     1.00      1.00      1.00      1.00     1.00      1.00     1.00     1.00     1.00     1.00
     20           1.61     1.61      1.59      1.58      1.56     1.55      1.55     1.56     1.57     1.58     1.59
     22           2.49     2.47      2.44      2.40      2.35     2.32      2.31     2.33     2.35     2.38     2.41
     24           3.71     3.68      3.62      3.53      3.43     3.36      3.33     3.35     3.40     3.46     3.51
     26           5.36     5.31      5.21      5.05      4.88     4.74      4.68     4.69     4.77     4.86     4.96
     28           7.54     7.46      7.31      7.06      6.78     6.54      6.42     6.42     6.52     6.67     6.83
     30           10.4     10.3      10.0       9.7       9.2      8.9       8.6      8.6      8.7      8.9      9.2
     32           14.0     13.8      13.5      13.0      12.4     11.8      11.5     11.4     11.5     11.7     12.1
     34           18.5     18.3      17.9      17.2      16.3     15.5      15.0     14.8     14.9     15.2     15.6
     36           24.2     23.9      23.3      22.3      21.2     20.1      19.3     18.9     19.0     19.4     19.9
     38           31.1     30.7      29.9      28.7      27.1     25.6      24.6     24.0     24.0     24.4     25.1
     40           39.6     39.1      38.0      36.4      34.3     32.4      30.9     30.2     30.0     30.5     31.2
     42           49.7     49.1      47.7      45.6      43.0     40.5      38.6     37.5     37.2     37.6     38.5
     44           61.8     61.0      59.3      56.7      53.4     50.1      47.6     46.2     45.7     46.1     47.1
     46           76.1     75.1      73.0      69.7      65.6     61.5      58.3     56.4     55.7     56.0     57.0
     48           92.9     91.7      89.1      85.1      80.0     74.9      70.9     68.4     67.3     67.5     68.6
     50          112.5    111.0     107.9     103.0      96.7     90.5      85.5     82.3     80.8     80.8     82.0

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 2
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                    Funcionalidad final                  2.0
                                                         Número estructural
Carga del eje
                 1.0      1.5        2.0      2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00005 0.00005 0.00005 0.00004 0.00004 0.00004 0.00003 0.00003 0.00003 0.00003 0.00003
      4          0.0003   0.0003    0.0003   0.0003     0.0003   0.0003   0.0002   0.0002   0.0002   0.0002   0.0002
      6           0.001    0.001     0.001    0.001      0.001    0.001    0.001    0.001    0.001    0.001    0.001
      8           0.003    0.003     0.003    0.003      0.003    0.003    0.003    0.003    0.003    0.002    0.002
     10           0.007    0.007     0.008    0.008      0.008    0.007    0.007    0.006    0.006    0.006    0.006
     12           0.013    0.015     0.016    0.016      0.016    0.015    0.014    0.013    0.013    0.012    0.012
     14           0.024    0.026     0.029    0.030      0.029    0.028    0.026    0.025    0.024    0.023    0.023
     16           0.041    0.044     0.048    0.050      0.050    0.048    0.046    0.044    0.042    0.041    0.040
     18           0.066    0.071     0.077    0.081      0.081    0.078    0.075    0.072    0.069    0.068    0.066
     20           0.103    0.109     0.117    0.123      0.124    0.121    0.117    0.112    0.109    0.106    0.105
     22           0.156    0.162     0.171    0.180      0.183    0.180    0.174    0.169    0.164    0.161    0.158
     24           0.227    0.233     0.244    0.255      0.260    0.258    0.252    0.245    0.239    0.235    0.231
     26           0.322    0.329     0.340    0.353      0.360    0.359    0.353    0.345    0.338    0.333    0.329
     28           0.447    0.453     0.465    0.478      0.487    0.487    0.481    0.473    0.466    0.460    0.455
     30           0.607    0.613     0.623    0.636      0.646    0.648    0.643    0.635    0.627    0.621    0.617
     32           0.810    0.814     0.823    0.834      0.843    0.845    0.842    0.836    0.829    0.823    0.819
     34            1.06     1.07      1.07     1.08       1.08     1.09     1.08     1.08     1.08     1.07     1.07
     36            1.38     1.38      1.38     1.38       1.38     1.38     1.38     1.38     1.38     1.38     1.38
     38            1.76     1.75      1.75     1.74       1.73     1.72     1.72     1.73     1.73     1.74     1.74
     40            2.22     2.21      2.19     2.17       2.15     2.13     2.13     2.14     2.16     2.17     2.18
     42            2.77     2.75      2.73     2.69       2.64     2.62     2.62     2.63     2.66     2.68     2.70
     44            3.42     3.40      3.36     3.30       3.23     3.19     3.18     3.20     3.24     3.28     3.31
     46            4.20     4.17      4.11     4.02       3.92     3.85     3.83     3.85     3.91     3.96     4.02
     48            5.10     5.06      4.98     4.85       4.72     4.62     4.58     4.61     4.68     4.76     4.83
     50            6.15     6.10      5.99     5.83       5.64     5.50     5.44     5.47     5.56     5.66     5.77
     52            7.37     7.30      7.16     6.95       6.71     6.52     6.43     6.45     6.56     6.69     6.83
     54            8.77     8.68      8.51     8.24       7.93     7.68     7.55     7.57     7.69     7.86     8.03
     56            10.4     10.3      10.1      9.7        9.3      9.0      8.8      8.8      9.0      9.2      9.4
     58            12.2     12.1      11.8     11.4       10.9     10.5     10.3     10.3     10.4     10.6     10.9
     60            14.3     14.1      13.8     13.3       12.7     12.2     11.9     11.8     12.0     12.3     12.6
     62            16.6     16.4      16.0     15.5       14.7     14.1     13.7     13.6     13.8     14.1     14.5
     64            19.3     19.0      18.6     17.9       17.0     16.3     15.8     15.6     15.8     16.2     16.6
     66            22.2     21.9      21.4     20.6       19.6     18.6     18.0     17.8     18.0     18.4     18.9
     68            25.5     25.2      24.6     23.6       22.4     21.3     20.6     20.3     20.5     20.9     21.5
     70            29.2     28.8      28.1     27.0       25.6     24.3     23.4     23.0     23.2     23.6     24.3
     72            33.3     32.9      32.0     30.7       29.1     27.6     26.5     26.1     26.2     26.7     27.4
     74            37.8     37.4      36.4     34.9       33.0     31.2     30.0     29.4     29.4     30.0     30.8
     76            42.8     42.3      41.2     39.5       37.3     35.3     33.8     33.1     33.1     33.6     34.5
     78            48.4     47.7      46.5     44.5       42.0     39.7     38.0     37.1     37.0     37.6     38.6
     80            54.4     53.7      52.3     50.0       47.2     44.5     42.5     41.5     41.3     41.9     43.0
     82            61.1     60.3      58.7     56.1       52.9     49.9     47.6     46.3     46.0     46.6     47.8
     84            68.4     67.5      65.7     62.8       59.2     55.7     53.0     51.5     51.2     51.7     53.0
     86            76.3     75.3      73.3     70.0       66.0     62.0     59.0     57.3     56.8     57.3     58.6
     88            85.0     83.9      81.6     78.0       73.4     69.0     65.5     63.5     62.8     63.4     64.7
     90            94.4     93.2      90.6     86.6       81.5     76.5     72.6     70.2     69.4     69.9     71.3

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 3
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                    Funcionalidad final                  2.0
                                                         Número estructural
Carga del eje
                 1.0      1.5       2.0       2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00002 0.00002 0.00002 0.00002 0.00002 0.00002 0.00002 0.00002 0.00002 0.00002 0.00002
      4          0.0001   0.0001    0.0001   0.0001     0.0001   0.0001   0.0001   0.0001   0.0001   0.0001   0.0001
      6          0.0004   0.0004    0.0004   0.0004     0.0003   0.0003   0.0003   0.0003   0.0003   0.0003   0.0003
      8          0.0009   0.0010    0.0010   0.0009     0.0009   0.0008   0.0008   0.0007   0.0007   0.0007   0.0007
     10          0.0019   0.0021    0.0021   0.0021     0.0020   0.0018   0.0017   0.0016   0.0015   0.0015   0.0015
     12          0.0036   0.0040    0.0042   0.0041     0.0039   0.0036   0.0034   0.0032   0.0031   0.0030   0.0029
     14          0.0061   0.0070    0.0074   0.0073     0.0070   0.0065   0.0061   0.0058   0.0056   0.0054   0.0053
     16           0.010    0.011     0.012    0.012      0.012    0.011    0.010    0.010    0.009    0.009    0.009
     18           0.016    0.018     0.019    0.019      0.019    0.018    0.017    0.016    0.015    0.015    0.015
     20           0.024    0.026     0.029    0.030      0.029    0.027    0.026    0.025    0.024    0.023    0.023
     22           0.034    0.038     0.042    0.043      0.042    0.040    0.038    0.036    0.035    0.034    0.034
     24           0.049    0.053     0.058    0.061      0.060    0.058    0.055    0.053    0.051    0.049    0.048
     26           0.068    0.073     0.080    0.084      0.083    0.081    0.077    0.074    0.071    0.069    0.068
     28           0.093    0.099     0.107    0.112      0.113    0.110    0.105    0.101    0.098    0.095    0.094
     30           0.125    0.131     0.140    0.148      0.149    0.146    0.140    0.135    0.131    0.128    0.126
     32           0.164    0.171     0.182    0.191      0.194    0.191    0.184    0.178    0.173    0.169    0.167
     34           0.213    0.221     0.233    0.244      0.248    0.245    0.238    0.231    0.225    0.220    0.217
     36           0.273    0.281     0.294    0.307      0.313    0.311    0.303    0.295    0.288    0.283    0.279
     38           0.346    0.354     0.368    0.382      0.390    0.389    0.381    0.372    0.364    0.358    0.353
     40           0.434    0.442     0.456    0.471      0.481    0.480    0.473    0.463    0.454    0.448    0.443
     42           0.538    0.546     0.560    0.576      0.587    0.587    0.580    0.570    0.561    0.554    0.548
     44           0.662    0.669     0.682    0.698      0.710    0.712    0.705    0.695    0.686    0.679    0.673
     46           0.807    0.813     0.825    0.840      0.852    0.855    0.849    0.840    0.831    0.824    0.818
     48           0.976    0.981     0.992    1.005      1.015    1.019    1.014    1.007    0.999    0.992    0.987
     50            1.17     1.18      1.18     1.19       1.20     1.21     1.20     1.20     1.19     1.19     1.18
     52            1.40     1.40      1.40     1.41       1.42     1.42     1.42     1.41     1.41     1.41     1.40
     54            1.66     1.66      1.66     1.66       1.66     1.66     1.66     1.66     1.66     1.66     1.66
     56            1.95     1.95      1.95     1.94       1.93     1.93     1.93     1.93     1.94     1.94     1.94
     58            2.29     2.28      2.27     2.26       2.24     2.23     2.23     2.24     2.25     2.26     2.27
     60            2.67     2.66      2.64     2.61       2.59     2.57     2.57     2.58     2.60     2.62     2.63
     62            3.10     3.09      3.06     3.02       2.98     2.95     2.95     2.96     2.99     3.02     3.04
     64            3.59     3.57      3.53     3.47       3.41     3.37     3.37     3.39     3.42     3.46     3.49
     66            4.13     4.10      4.05     3.97       3.89     3.84     3.83     3.85     3.90     3.95     3.99
     68            4.73     4.70      4.63     4.54       4.43     4.36     4.34     4.37     4.42     4.49     4.54
     70            5.40     5.36      5.28     5.16       5.03     4.93     4.90     4.93     5.00     5.08     5.15
     72            6.15     6.10      6.00     5.85       5.68     5.56     5.52     5.55     5.63     5.73     5.82
     74            6.97     6.91      6.79     6.61       6.41     6.26     6.20     6.23     6.33     6.44     6.56
     76            7.88     7.81      7.67     7.45       7.21     7.02     6.94     6.97     7.08     7.22     7.36
     78            8.88     8.80      8.63     8.38       8.09     7.85     7.75     7.78     7.90     8.06     8.23
     80            9.98     9.88      9.69     9.39       9.05     8.77     8.63     8.66     8.79     8.98     9.18
     82            11.2     11.1      10.8     10.5       10.1      9.8      9.6      9.6      9.8     10.0     10.2
     84            12.5     12.4      12.1     11.7       11.2     10.8     10.6     10.6     10.8     11.0     11.3
     86            13.9     13.8      13.5     13.0       12.5     12.0     11.8     11.8     11.9     12.2     12.5
     88            15.5     15.3      15.0     14.5       13.8     13.3     13.0     13.0     13.2     13.5     13.8
     90            17.2     17.0      16.6     16.0       15.3     14.7     14.3     14.3     14.5     14.8     15.2

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 4
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                    Funcionalidad final                   2.5
                                                        Número estructural
Carga del eje
                1.0      1.5        2.0      2.5       3.0      3.5       4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.0004   0.0004    0.0004    0.0004    0.0003   0.0003    0.0002   0.0002   0.0002   0.0002   0.0002
      4          0.003    0.004     0.004     0.004     0.004    0.003     0.003    0.002    0.002    0.002    0.002
      6          0.011    0.015     0.017     0.018     0.017    0.015     0.013    0.011    0.010    0.010    0.009
      8          0.032    0.039     0.047     0.052     0.051    0.046     0.041    0.037    0.034    0.032    0.031
     10          0.078    0.088     0.102     0.115     0.118    0.111     0.102    0.094    0.088    0.083    0.080
     12          0.168    0.179     0.198     0.219     0.229    0.225     0.213    0.200    0.189    0.181    0.176
     14          0.328    0.339     0.358     0.382     0.399    0.399     0.388    0.373    0.360    0.350    0.342
     16          0.591    0.598     0.613     0.631     0.646    0.651     0.645    0.634    0.623    0.614    0.606
     18           1.00     1.00      1.00      1.00      1.00     1.00      1.00     1.00     1.00     1.00     1.00
     20           1.61     1.59      1.57      1.53      1.49     1.47      1.47     1.49     1.51     1.53     1.55
     22           2.48     2.44      2.38      2.28      2.17     2.11      2.09     2.13     2.18     2.24     2.30
     24           3.69     3.62      3.49      3.30      3.09     2.94      2.89     2.93     3.03     3.15     3.27
     26           5.33     5.22      4.99      4.67      4.31     4.04      3.91     3.95     4.09     4.28     4.48
     28           7.49     7.32      6.98      6.47      5.90     5.44      5.21     5.21     5.39     5.67     5.98
     30           10.3     10.1        9.5      8.8       7.9      7.2       6.8      6.8      7.0      7.3      7.8
     32           13.9     13.5      12.8      11.7      10.5      9.5       8.8      8.7      8.9      9.3     10.0
     34           18.4     17.9      16.9      15.4      13.7     12.3      11.3     11.0     11.2     11.7     12.5
     36           24.0     23.4      22.0      20.0      17.7     15.7      14.4     13.8     13.9     14.5     15.5
     38           30.9     30.0      28.3      25.7      22.6     19.9      18.1     17.2     17.2     17.9     19.0
     40           39.3     38.1      35.9      32.5      28.5     25.0      22.5     21.2     21.1     21.7     23.0
     42           49.3     47.9      45.0      40.7      35.6     31.0      27.8     26.1     25.6     26.3     27.7
     44           61.3     59.5      55.9      50.4      44.0     38.2      34.0     31.7     31.0     31.6     33.1
     46           75.5     73.2      68.8      62.0      54.0     46.7      41.4     38.4     37.2     37.7     39.3
     48           92.2     89.4      83.9      75.5      65.7     56.7      50.1     46.1     44.5     44.7     46.5
     50          111.6    108.2     101.6      91.3      79.3     68.3      60.1     55.1     52.9     52.9     54.6

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 5
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                    Funcionalidad final                  2.5
                                                         Número estructural
Carga del eje
                 1.0      1.5        2.0      2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00008 0.00008 0.00008 0.00007 0.00006 0.00005 0.00004 0.00004 0.00004 0.00003 0.00003
      4          0.0005   0.0006    0.0005   0.0005     0.0004   0.0004   0.0003   0.0003   0.0003   0.0002   0.0002
      6           0.002    0.002     0.002    0.002      0.002    0.001    0.001    0.001    0.001    0.001    0.001
      8           0.004    0.005     0.006    0.005      0.005    0.004    0.004    0.003    0.003    0.003    0.003
     10           0.008    0.011     0.013    0.013      0.011    0.010    0.009    0.008    0.007    0.006    0.006
     12           0.015    0.020     0.024    0.025      0.023    0.020    0.018    0.016    0.014    0.013    0.013
     14           0.026    0.033     0.041    0.044      0.042    0.037    0.033    0.029    0.027    0.025    0.024
     16           0.044    0.053     0.065    0.071      0.070    0.064    0.057    0.051    0.047    0.044    0.043
     18           0.070    0.081     0.097    0.109      0.109    0.101    0.092    0.083    0.077    0.073    0.070
     20           0.107    0.120     0.141    0.158      0.162    0.153    0.141    0.129    0.121    0.115    0.110
     22           0.160    0.174     0.198    0.221      0.229    0.222    0.207    0.192    0.180    0.172    0.166
     24           0.231    0.247     0.273    0.301      0.315    0.309    0.292    0.275    0.260    0.249    0.242
     26           0.327    0.342     0.370    0.401      0.420    0.417    0.401    0.381    0.364    0.351    0.342
     28           0.451    0.466     0.493    0.526      0.548    0.549    0.534    0.514    0.495    0.481    0.470
     30           0.611    0.624     0.648    0.680      0.703    0.708    0.695    0.676    0.658    0.644    0.633
     32           0.813    0.823     0.843    0.868      0.889    0.895    0.887    0.872    0.857    0.844    0.834
     34            1.06     1.07      1.08     1.10       1.11     1.12     1.11     1.10     1.09     1.09     1.08
     36            1.38     1.38      1.38     1.38       1.38     1.38     1.38     1.38     1.38     1.38     1.38
     38            1.75     1.75      1.73     1.71       1.69     1.68     1.68     1.69     1.70     1.72     1.73
     40            2.21     2.19      2.16     2.11       2.06     2.03     2.03     2.05     2.08     2.11     2.14
     42            2.76     2.73      2.67     2.58       2.49     2.43     2.43     2.46     2.51     2.57     2.61
     44            3.41     3.36      3.27     3.13       2.99     2.90     2.88     2.92     3.00     3.09     3.16
     46            4.18     4.11      3.98     3.78       3.58     3.44     3.40     3.45     3.55     3.67     3.79
     48            5.08     4.98      4.80     4.54       4.25     4.05     3.98     4.04     4.17     4.33     4.49
     50            6.12     6.00      5.76     5.41       5.03     4.75     4.64     4.69     4.86     5.07     5.28
     52            7.33     7.17      6.87     6.42       5.93     5.55     5.38     5.43     5.63     5.89     6.17
     54            8.72     8.52      8.14     7.58       6.95     6.46     6.22     6.25     6.47     6.80     7.15
     56            10.3     10.1       9.6      8.9        8.1      7.5      7.2      7.2      7.4      7.8      8.2
     58            12.1     11.8      11.3     10.4        9.4      8.6      8.2      8.2      8.4      8.9      9.4
     60            14.2     13.8      13.1     12.1       10.9      9.9      9.4      9.3      9.6     10.1     10.7
     62            16.5     16.1      15.3     14.0       12.6     11.4     10.7     10.6     10.8     11.4     12.1
     64            19.1     18.6      17.6     16.2       14.5     13.0     12.2     11.9     12.2     12.9     13.7
     66            22.1     21.5      20.3     18.6       16.6     14.9     13.8     13.5     13.7     14.4     15.4
     68            25.3     24.6      23.3     21.2       18.9     16.9     15.6     15.1     15.4     16.1     17.2
     70            29.0     28.2      26.6     24.2       21.5     19.1     17.6     17.0     17.2     18.0     19.2
     72            33.0     32.1      30.3     27.6       24.4     21.6     19.8     19.0     19.2     20.0     21.3
     74            37.5     36.5      34.4     31.2       27.6     24.4     22.2     21.2     21.3     22.2     23.6
     76            42.5     41.3      38.9     35.3       31.1     27.4     24.8     23.7     23.7     24.6     26.1
     78            48.0     46.6      43.9     39.8       35.0     30.7     27.8     26.3     26.2     27.1     28.8
     80            54.0     52.5      49.4     44.7       39.2     34.3     30.9     29.2     29.0     29.9     31.7
     82            60.6     58.9      55.4     50.1       43.9     38.3     34.4     32.4     32.0     32.9     34.8
     84            67.8     65.9      61.9     55.9       49.0     42.7     38.2     35.8     35.3     36.2     38.1
     86            75.7     73.5      69.1     62.4       54.5     47.4     42.3     39.6     38.8     39.7     41.7
     88            84.3     81.8      76.9     69.4       60.6     52.6     46.8     43.6     42.6     43.4     45.6
     90            93.7     90.9      85.4     77.0       67.1     58.2     51.7     48.0     46.8     47.5     49.7

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 6
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                    Funcionalidad final                  2.5
                                                         Número estructural
Carga del eje
                 1.0      1.5       2.0       2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00004 0.00004 0.00004 0.00004 0.00003 0.00003 0.00002 0.00002 0.00002 0.00002 0.00002
      4          0.0002   0.0002    0.0002   0.0002     0.0002   0.0001   0.0001   0.0001   0.0001   0.0001   0.0001
      6          0.0006   0.0007    0.0007   0.0006     0.0005   0.0004   0.0004   0.0003   0.0003   0.0003   0.0003
      8          0.0014   0.0017    0.0017   0.0016     0.0013   0.0011   0.0010   0.0009   0.0008   0.0007   0.0007
     10          0.0028   0.0035    0.0036   0.0034     0.0030   0.0025   0.0022   0.0019   0.0018   0.0016   0.0016
     12          0.0049   0.0064    0.0069   0.0066     0.0058   0.0050   0.0043   0.0038   0.0035   0.0033   0.0031
     14          0.0079   0.0106    0.0120   0.0117     0.0105   0.0090   0.0078   0.0069   0.0063   0.0059   0.0057
     16           0.012    0.016     0.019    0.019      0.018    0.015    0.013    0.012    0.011    0.010    0.010
     18           0.018    0.024     0.029    0.030      0.028    0.024    0.021    0.019    0.017    0.016    0.016
     20           0.027    0.034     0.042    0.044      0.042    0.037    0.032    0.029    0.027    0.025    0.024
     22           0.038    0.047     0.058    0.063      0.060    0.054    0.048    0.043    0.040    0.037    0.036
     24           0.053    0.064     0.078    0.086      0.084    0.077    0.068    0.062    0.057    0.054    0.051
     26           0.072    0.085     0.103    0.114      0.114    0.105    0.095    0.086    0.080    0.075    0.072
     28           0.098    0.112     0.133    0.149      0.151    0.141    0.128    0.117    0.109    0.103    0.099
     30           0.129    0.145     0.169    0.190      0.195    0.185    0.170    0.156    0.145    0.138    0.133
     32           0.169    0.186     0.213    0.239      0.247    0.237    0.220    0.204    0.191    0.182    0.175
     34           0.219    0.236     0.266    0.296      0.308    0.300    0.281    0.262    0.246    0.235    0.228
     36           0.279    0.297     0.329    0.363      0.379    0.372    0.352    0.331    0.313    0.301    0.292
     38           0.352    0.370     0.403    0.440      0.461    0.456    0.436    0.413    0.393    0.379    0.368
     40           0.439    0.458     0.491    0.530      0.554    0.553    0.533    0.508    0.487    0.471    0.459
     42           0.543    0.561     0.594    0.634      0.661    0.662    0.644    0.619    0.597    0.579    0.567
     44           0.666    0.683     0.714    0.753      0.781    0.785    0.769    0.746    0.723    0.706    0.692
     46           0.811    0.826     0.854    0.890      0.918    0.924    0.911    0.889    0.868    0.851    0.838
     48           0.979    0.992     1.015    1.046      1.072    1.079    1.069    1.051    1.033    1.017    1.005
     50            1.17     1.18      1.20     1.22       1.24     1.25     1.25     1.23     1.22     1.21     1.20
     52            1.40     1.40      1.41     1.43       1.44     1.44     1.44     1.43     1.43     1.42     1.41
     54            1.66     1.66      1.66     1.66       1.66     1.66     1.66     1.66     1.66     1.66     1.66
     56            1.95     1.95      1.93     1.92       1.90     1.89     1.90     1.90     1.91     1.92     1.93
     58            2.29     2.27      2.25     2.21       2.17     2.15     2.16     2.17     2.20     2.22     2.24
     60            2.67     2.64      2.60     2.54       2.48     2.44     2.44     2.47     2.51     2.54     2.58
     62            3.09     3.06      3.00     2.91       2.82     2.76     2.76     2.79     2.85     2.90     2.95
     64            3.57     3.53      3.44     3.32       3.19     3.11     3.10     3.14     3.22     3.29     3.36
     66            4.11     4.05      3.94     3.77       3.61     3.49     3.47     3.52     3.62     3.72     3.81
     68            4.71     4.64      4.49     4.28       4.06     3.91     3.88     3.94     4.05     4.18     4.30
     70            5.38     5.29      5.11     4.85       4.57     4.38     4.32     4.38     4.52     4.68     4.84
     72            6.12     6.01      5.79     5.47       5.13     4.88     4.80     4.86     5.03     5.22     5.41
     74            6.93     6.80      6.54     6.15       5.74     5.43     5.32     5.38     5.57     5.80     6.04
     76            7.84     7.68      7.37     6.91       6.41     6.03     5.88     5.94     6.15     6.43     6.71
     78            8.83     8.65      8.28     7.74       7.14     6.69     6.49     6.54     6.78     7.10     7.43
     80            9.92     9.71      9.28     8.64       7.95     7.40     7.15     7.19     7.45     7.82     8.21
     82            11.1     10.9      10.4      9.6        8.8      8.2      7.9      7.9      8.2      8.6      9.0
     84            12.4     12.1      11.6     10.7        9.8      9.0      8.6      8.6      8.9      9.4      9.9
     86            13.8     13.5      12.9     11.9       10.8      9.9      9.5      9.4      9.8     10.3     10.9
     88            15.4     15.0      14.3     13.2       11.9     10.9     10.4     10.3     10.6     11.2     11.9
     90            17.1     16.7      15.8     14.6       13.2     12.0     11.3     11.2     11.6     12.2     12.9

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 7
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                    Funcionalidad final                   3.0
                                                        Número estructural
Carga del eje
                1.0      1.5        2.0      2.5       3.0      3.5       4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.0008   0.0009    0.0009    0.0007    0.0006   0.0004    0.0003   0.0003   0.0002   0.0002   0.0002
      4          0.004    0.007     0.008     0.008     0.006    0.005     0.004    0.003    0.002    0.002    0.002
      6          0.014    0.022     0.030     0.032     0.028    0.022     0.018    0.014    0.012    0.011    0.010
      8          0.035    0.049     0.070     0.083     0.080    0.068     0.055    0.046    0.040    0.036    0.034
     10          0.082    0.101     0.132     0.161     0.168    0.153     0.132    0.114    0.101    0.092    0.086
     12          0.173    0.193     0.231     0.274     0.296    0.287     0.260    0.233    0.212    0.197    0.187
     14          0.332    0.352     0.388     0.435     0.468    0.469     0.447    0.417    0.391    0.372    0.358
     16          0.594    0.607     0.633     0.667     0.695    0.704     0.693    0.672    0.651    0.634    0.622
     18           1.00     1.00      1.00      1.00      1.00     1.00      1.00     1.00     1.00     1.00     1.00
     20           1.60     1.58      1.53      1.47      1.41     1.38      1.38     1.40     1.44     1.48     1.51
     22           2.47     2.41      2.29      2.12      1.96     1.85      1.83     1.88     1.97     2.07     2.16
     24           3.67     3.55      3.33      3.01      2.69     2.47      2.39     2.45     2.60     2.78     2.96
     26           5.29     5.09      4.72      4.19      3.65     3.25      3.08     3.13     3.33     3.61     3.91
     28           7.43     7.13      6.56      5.74      4.88     4.24      3.93     3.93     4.17     4.56     5.00
     30           10.2      9.8        8.9      7.7       6.5      5.5       5.0      4.9      5.1      5.6      6.3
     32           13.8     13.1      12.0      10.2       8.4      7.0       6.2      6.0      6.3      6.9      7.7
     34           18.2     17.4      15.7      13.4      10.9      9.0       7.8      7.4      7.6      8.3      9.3
     36           23.8     22.6      20.4      17.3      14.0     11.3       9.7      9.0      9.1      9.9     11.0
     38           30.6     29.1      26.2      22.1      17.7     14.1      11.9     11.0     11.0     11.7     13.0
     40           38.8     36.9      33.2      27.9      22.2     17.6      14.6     13.2     13.1     13.8     15.3
     42           48.8     46.3      41.6      34.8      27.6     21.7      17.8     15.9     15.5     16.2     17.8
     44           60.6     57.6      51.6      43.1      34.0     26.5      21.6     19.1     18.4     18.9     20.6
     46           74.7     70.8      63.4      52.8      41.5     32.2      26.1     22.8     21.6     22.1     23.8
     48           91.2     86.4      77.3      64.3      50.3     38.9      31.3     27.1     25.4     25.7     27.4
     50          110.4    104.6      93.6      77.7      60.7     46.6      37.3     32.0     29.8     29.8     31.5

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 8
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                    Funcionalidad final                  3.0
                                                         Número estructural
Carga del eje
                 1.0      1.5        2.0      2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00019 0.00019 0.00018 0.00014 0.00011 0.00008 0.00006 0.00005 0.00004 0.00004 0.00003
      4          0.0011   0.0012    0.0012   0.0010     0.0008   0.0006   0.0004   0.0004   0.0003   0.0003   0.0002
      6           0.003    0.004     0.004    0.004      0.003    0.002    0.002    0.001    0.001    0.001    0.001
      8           0.006    0.010     0.011    0.011      0.009    0.006    0.005    0.004    0.003    0.003    0.003
     10           0.011    0.018     0.024    0.023      0.020    0.015    0.012    0.010    0.008    0.007    0.007
     12           0.019    0.030     0.042    0.044      0.039    0.031    0.024    0.020    0.017    0.015    0.014
     14           0.031    0.046     0.066    0.074      0.068    0.056    0.045    0.037    0.032    0.029    0.026
     16           0.049    0.068     0.096    0.114      0.109    0.093    0.076    0.063    0.055    0.050    0.046
     18           0.075    0.098     0.134    0.163      0.164    0.144    0.121    0.102    0.090    0.081    0.076
     20           0.113    0.138     0.181    0.222      0.232    0.211    0.182    0.156    0.139    0.127    0.119
     22           0.166    0.193     0.241    0.293      0.313    0.294    0.260    0.229    0.205    0.189    0.178
     24           0.238    0.266     0.317    0.377      0.407    0.394    0.358    0.321    0.292    0.271    0.257
     26           0.333    0.361     0.413    0.477      0.517    0.511    0.476    0.436    0.402    0.377    0.360
     28           0.457    0.484     0.534    0.598      0.643    0.645    0.614    0.574    0.538    0.511    0.492
     30           0.616    0.639     0.684    0.743      0.788    0.797    0.773    0.737    0.702    0.675    0.656
     32           0.817    0.835     0.870    0.917      0.956    0.968    0.953    0.925    0.896    0.873    0.855
     34            1.07     1.08      1.10     1.13       1.15     1.16     1.15     1.14     1.12     1.11     1.09
     36            1.38     1.38      1.38     1.38       1.38     1.38     1.38     1.38     1.38     1.38     1.38
     38            1.75     1.74      1.71     1.67       1.64     1.62     1.62     1.64     1.66     1.68     1.70
     40            2.21     2.17      2.11     2.02       1.94     1.89     1.89     1.93     1.98     2.03     2.08
     42            2.75     2.69      2.59     2.44       2.29     2.20     2.19     2.24     2.33     2.42     2.50
     44            3.39     3.31      3.15     2.92       2.70     2.55     2.52     2.59     2.71     2.85     2.97
     46            4.15     4.03      3.81     3.49       3.16     2.95     2.89     2.96     3.13     3.31     3.50
     48            5.04     4.88      4.58     4.14       3.70     3.39     3.29     3.37     3.57     3.82     4.07
     50            6.08     5.87      5.47     4.90       4.31     3.90     3.74     3.82     4.05     4.37     4.70
     52            7.27     7.01      6.49     5.77       5.01     4.47     4.24     4.30     4.57     4.96     5.37
     54            8.65     8.31      7.67     6.76       5.81     5.11     4.79     4.83     5.13     5.59     6.10
     56            10.2      9.8       9.0      7.9        6.7      5.8      5.4      5.4      5.7      6.3      6.9
     58            12.0     11.5      10.6      9.2        7.7      6.6      6.1      6.0      6.4      7.0      7.7
     60            14.1     13.4      12.3     10.6        8.9      7.5      6.8      6.7      7.1      7.8      8.6
     62            16.3     15.6      14.2     12.3       10.2      8.6      7.7      7.5      7.8      8.6      9.5
     64            18.9     18.1      16.4     14.1       11.6      9.7      8.6      8.3      8.6      9.4     10.5
     66            21.8     20.8      18.9     16.1       13.2     10.9      9.6      9.2      9.5     10.4     11.6
     68            25.1     23.9      21.7     18.4       15.0     12.3     10.7     10.2     10.5     11.4     12.7
     70            28.7     27.3      24.7     21.0       17.0     13.8     12.0     11.2     11.5     12.4     13.9
     72            32.7     31.1      28.1     23.8       19.2     15.5     13.3     12.4     12.6     13.6     15.2
     74            37.2     35.4      31.9     26.9       21.6     17.4     14.8     13.7     13.8     14.8     16.5
     76            42.1     40.0      36.0     30.4       24.3     19.5     16.4     15.1     15.1     16.1     17.9
     78            47.5     45.1      40.6     34.2       27.3     21.7     18.2     16.6     16.5     17.5     19.4
     80            53.4     50.8      45.7     38.3       30.5     24.2     20.1     18.2     18.0     19.0     21.0
     82            60.0     57.0      51.2     42.9       34.0     26.9     22.2     20.0     19.6     20.6     22.7
     84            67.1     63.7      57.2     47.9       37.9     29.8     24.6     21.9     21.3     22.3     24.5
     86            74.9     71.1      63.8     53.3       42.1     33.0     27.1     24.0     23.2     24.1     26.4
     88            83.4     79.2      71.0     59.2       46.7     36.5     29.8     26.3     25.2     26.1     28.4
     90            92.7     87.9      78.8     65.7       51.7     40.2     32.7     28.7     27.4     28.2     30.5

                                             Factores AASHTO - Flexible
```

### FAC-F «Factores AASHTO Pavimento flexible.pdf» — p. 9
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                    Funcionalidad final                  3.0
                                                         Número estructural
Carga del eje
                 1.0      1.5       2.0       2.5       3.0      3.5      4.0      4.5      5.0      5.5      6.0
 Lx (kips)
     2          0.00010 0.00010 0.00009 0.00007 0.00006 0.00004 0.00003 0.00003 0.00002 0.00002 0.00002
      4          0.0005   0.0005    0.0004   0.0004     0.0003   0.0002   0.0002   0.0001   0.0001   0.0001   0.0001
      6          0.0013   0.0015    0.0014   0.0012     0.0009   0.0007   0.0005   0.0004   0.0004   0.0003   0.0003
      8          0.0027   0.0036    0.0036   0.0031     0.0024   0.0018   0.0014   0.0011   0.0009   0.0008   0.0008
     10          0.0047   0.0070    0.0075   0.0067     0.0053   0.0040   0.0031   0.0025   0.0021   0.0019   0.0017
     12          0.0074   0.0119    0.0138   0.0127     0.0102   0.0078   0.0060   0.0049   0.0041   0.0037   0.0034
     14          0.0110   0.0184    0.0229   0.0221     0.0182   0.0140   0.0109   0.0088   0.0075   0.0067   0.0062
     16           0.016    0.027     0.035    0.035      0.030    0.023    0.018    0.015    0.013    0.011    0.010
     18           0.022    0.036     0.050    0.053      0.047    0.037    0.029    0.024    0.020    0.018    0.017
     20           0.031    0.049     0.069    0.076      0.069    0.056    0.044    0.036    0.031    0.028    0.026
     22           0.043    0.063     0.090    0.104      0.097    0.080    0.065    0.054    0.046    0.042    0.039
     24           0.059    0.082     0.116    0.137      0.132    0.112    0.092    0.076    0.066    0.060    0.056
     26           0.079    0.104     0.145    0.175      0.174    0.151    0.126    0.106    0.092    0.084    0.078
     28           0.104    0.132     0.179    0.218      0.223    0.198    0.168    0.143    0.126    0.114    0.107
     30           0.136    0.167     0.218    0.267      0.279    0.254    0.219    0.189    0.167    0.152    0.143
     32           0.176    0.208     0.265    0.323      0.342    0.319    0.279    0.244    0.218    0.200    0.188
     34           0.226    0.259     0.319    0.384      0.413    0.393    0.350    0.310    0.279    0.257    0.243
     36           0.286    0.320     0.382    0.454      0.491    0.475    0.432    0.387    0.352    0.327    0.310
     38           0.359    0.393     0.456    0.532      0.577    0.567    0.524    0.476    0.437    0.409    0.389
     40           0.447    0.480     0.543    0.621      0.671    0.668    0.626    0.577    0.536    0.505    0.483
     42           0.550    0.583     0.643    0.720      0.775    0.778    0.740    0.692    0.649    0.616    0.593
     44           0.673    0.703     0.760    0.833      0.889    0.897    0.865    0.819    0.777    0.744    0.720
     46           0.817    0.843     0.894    0.961      1.014    1.027    1.001    0.960    0.920    0.888    0.865
     48           0.984    1.006     1.049    1.105      1.152    1.166    1.148    1.114    1.080    1.052    1.030
     50            1.18     1.19      1.23     1.27       1.30     1.32     1.31     1.28     1.26     1.23     1.22
     52            1.40     1.41      1.43     1.45       1.47     1.48     1.48     1.46     1.45     1.44     1.43
     54            1.66     1.66      1.66     1.66       1.66     1.66     1.66     1.66     1.66     1.66     1.66
     56            1.95     1.94      1.92     1.89       1.86     1.85     1.85     1.87     1.88     1.90     1.91
     58            2.28     2.26      2.21     2.15       2.09     2.06     2.06     2.09     2.13     2.16     2.20
     60            2.66     2.62      2.54     2.44       2.34     2.28     2.28     2.32     2.39     2.45     2.50
     62            3.08     3.02      2.92     2.76       2.61     2.52     2.52     2.57     2.66     2.75     2.84
     64            3.56     3.48      3.33     3.12       2.92     2.79     2.77     2.84     2.96     3.08     3.19
     66            4.09     3.99      3.79     3.52       3.25     3.07     3.04     3.12     3.27     3.43     3.58
     68            4.68     4.56      4.31     3.96       3.62     3.39     3.33     3.42     3.60     3.80     4.00
     70            5.34     5.19      4.88     4.45       4.02     3.72     3.64     3.73     3.94     4.19     4.44
     72            6.08     5.88      5.51     4.99       4.46     4.09     3.97     4.06     4.31     4.61     4.91
     74            6.89     6.66      6.21     5.58       4.94     4.49     4.32     4.42     4.69     5.04     5.40
     76            7.78     7.51      6.98     6.24       5.47     4.92     4.70     4.79     5.09     5.50     5.93
     78            8.76     8.44      7.83     6.95       6.04     5.38     5.11     5.18     5.51     5.98     6.48
     80            9.84     9.47      8.75     7.73       6.67     5.89     5.54     5.60     5.96     6.48     7.06
     82            11.0     10.6       9.8      8.6        7.4      6.4      6.0      6.0      6.4      7.0      7.7
     84            12.3     11.8      10.9      9.5        8.1      7.0      6.5      6.5      6.9      7.6      8.3
     86            13.7     13.2      12.1     10.5        8.9      7.7      7.0      7.0      7.4      8.1      9.0
     88            15.3     14.6      13.4     11.6        9.8      8.3      7.6      7.5      8.0      8.7      9.6
     90            16.9     16.2      14.8     12.8       10.7      9.1      8.2      8.1      8.5      9.3     10.4

                                             Factores AASHTO - Flexible
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 1
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                         Funcionalidad final                  2.0
                                                       Espesor de losa (pulgadas)
Carga del eje
                4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0        13.0     14.0
 Lx (kips)
     2          0.0002   0.0002    0.0002    0.0002     0.0002    0.0002   0.0002   0.0002   0.0002      0.0002   0.0002
      4          0.002    0.002     0.002     0.002      0.002     0.002    0.002    0.002    0.002       0.002    0.002
      6          0.012    0.011     0.011     0.010      0.010     0.010    0.010    0.010    0.010       0.010    0.010
      8          0.036    0.036     0.035     0.033      0.032     0.032    0.032    0.032    0.032       0.032    0.032
     10          0.086    0.089     0.087     0.084      0.082     0.081    0.080    0.080    0.080       0.080    0.080
     12          0.180    0.188     0.186     0.180      0.176     0.175    0.174    0.174    0.173       0.173    0.173
     14          0.342    0.352     0.353     0.346      0.341     0.338    0.337    0.336    0.336       0.336    0.336
     16          0.602    0.610     0.614     0.609      0.604     0.601    0.599    0.599    0.598       0.598    0.598
     18           1.00     1.00      1.00      1.00       1.00      1.00     1.00     1.00     1.00        1.00     1.00
     20           1.58     1.57      1.55      1.56       1.57      1.58     1.58     1.59     1.59        1.59     1.59
     22           2.40     2.37      2.32      2.32       2.35      2.38     2.40     2.41     2.41        2.41     2.42
     24           3.53     3.47      3.37      3.34       3.40      3.47     3.51     3.53     3.54        3.55     3.55
     26           5.03     4.93      4.76      4.69       4.77      4.88     4.97     5.02     5.04        5.06     5.06
     28           7.00     6.84      6.58      6.44       6.52      6.70     6.85     6.94     7.00        7.02     7.04
     30            9.5      9.3        8.9      8.7         8.7      9.0      9.2      9.4         9.5      9.5      9.6
     32           12.7     12.4      11.9      11.5       11.5      11.8     12.2     12.4     12.6        12.7     12.7
     34           16.7     16.3      15.5      15.0       14.9      15.3     15.8     16.2     16.4        16.6     16.7
     36           21.6     21.0      20.1      19.3       19.2      19.5     20.1     20.7     21.1        21.4     21.5
     38           27.5     26.8      25.6      24.5       24.3      24.6     25.4     26.1     26.7        27.1     27.4
     40           34.6     33.8      32.2      30.8       30.4      30.7     31.6     32.6     33.4        34.0     34.4
     42           43.2     42.1      40.1      38.4       37.7      38.0     38.9     40.1     41.3        42.1     42.7
     44           53.2     51.9      49.4      47.3       46.4      46.6     47.6     49.0     50.4        51.6     52.4
     46           65.1     63.4      60.4      57.7       56.6      56.7     57.7     59.3     61.1        62.6     63.7
     48           78.9     76.9      73.2      69.9       68.4      68.4     69.4     71.2     73.3        75.3     76.8
     50           94.9     92.5      88.0      84.1       82.2      82.0     83.0     84.9     87.4        89.8     91.7

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 2
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                         Funcionalidad final               2.0
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00009 0.00009 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008
      4          0.0006   0.0006    0.0006   0.0005      0.0005   0.0005   0.0005    0.0005   0.0005   0.0005   0.0005
      6           0.002    0.002     0.002    0.002       0.002    0.002    0.002     0.002    0.002    0.002    0.002
      8           0.006    0.006     0.006    0.006       0.005    0.005    0.005     0.005    0.005    0.005    0.005
     10           0.014    0.014     0.014    0.013       0.013    0.012    0.012     0.012    0.012    0.012    0.012
     12           0.028    0.029     0.028    0.026       0.026    0.025    0.025     0.025    0.025    0.025    0.025
     14           0.051    0.053     0.051    0.049       0.048    0.047    0.047     0.047    0.047    0.047    0.047
     16           0.086    0.089     0.087    0.084       0.082    0.081    0.081     0.080    0.080    0.080    0.080
     18           0.137    0.143     0.141    0.136       0.133    0.132    0.131     0.131    0.131    0.131    0.131
     20           0.209    0.217     0.216    0.210       0.206    0.204    0.203     0.203    0.203    0.203    0.203
     22           0.308    0.317     0.319    0.313       0.307    0.305    0.304     0.303    0.303    0.303    0.303
     24           0.443    0.451     0.454    0.449       0.444    0.441    0.440     0.439    0.439    0.439    0.439
     26           0.620    0.626     0.629    0.626       0.622    0.620    0.618     0.618    0.618    0.618    0.618
     28           0.850    0.851     0.852    0.851       0.850    0.850    0.850     0.849    0.849    0.849    0.849
     30           1.142    1.136     1.131    1.133       1.138    1.141    1.143     1.144    1.144    1.144    1.144
     32           1.509    1.494     1.476    1.479       1.493    1.504    1.509     1.512    1.513    1.514    1.514
     34            1.96     1.94      1.90     1.90        1.93     1.95      1.96     1.97     1.97     1.97     1.97
     36            2.52     2.48      2.42     2.41        2.45     2.49      2.51     2.52     2.53     2.53     2.53
     38            3.19     3.13      3.04     3.02        3.07     3.13      3.17     3.19     3.20     3.20     3.21
     40            3.99     3.91      3.79     3.74        3.80     3.89      3.95     3.98     4.00     4.01     4.01
     42            4.95     4.84      4.67     4.59        4.66     4.78      4.87     4.93     4.95     4.97     4.97
     44            6.07     5.94      5.72     5.59        5.67     5.82      5.95     6.03     6.07     6.09     6.10
     46            7.39     7.22      6.94     6.76        6.83     7.02      7.20     7.31     7.37     7.41     7.43
     48            8.92     8.71      8.36     8.12        8.17     8.40      8.63     8.79     8.88     8.93     8.96
     50           10.69    10.44     10.00     9.69        9.72     9.98    10.27     10.49    10.62    10.69    10.73
     52           12.73    12.42     11.88    11.48       11.48    11.77    12.13     12.42    12.60    12.70    12.76
     54           15.06    14.69     14.04    13.54       13.50    13.81    14.24     14.61    14.85    14.99    15.07
     56            17.7     17.3      16.5     15.9        15.8     16.1      16.6     17.1     17.4     17.6     17.7
     58            20.7     20.2      19.3     18.5        18.4     18.7      19.3     19.8     20.3     20.5     20.7
     60            24.1     23.5      22.4     21.5        21.3     21.6      22.3     22.9     23.5     23.8     24.0
     62            27.9     27.2      25.9     24.9        24.6     24.9      25.6     26.4     27.0     27.5     27.7
     64            32.2     31.4      29.9     28.6        28.2     28.5      29.3     30.2     31.0     31.6     31.9
     66            36.9     36.0      34.3     32.8        32.3     32.6      33.4     34.4     35.4     36.1     36.5
     68            42.2     41.1      39.2     37.5        36.8     37.1      37.9     39.1     40.2     41.1     41.6
     70            48.1     46.9      44.6     42.7        41.9     42.1      42.9     44.2     45.5     46.6     47.3
     72            54.6     53.2      50.6     48.4        47.5     47.6      48.5     49.9     51.4     52.6     53.5
     74            61.7     60.1      57.3     54.7        53.6     53.6      54.6     56.1     57.7     59.2     60.3
     76            69.6     67.8      64.6     61.7        60.4     60.3      61.2     62.8     64.7     66.4     67.7
     78            78.2     76.2      72.5     69.3        67.8     67.7      68.6     70.2     72.3     74.3     75.8
     80            87.7     85.4      81.3     77.6        75.9     75.7      76.6     78.3     80.6     82.8     84.7
     82            98.0     95.5      90.9     86.7        84.7     84.4      85.3     87.1     89.6     92.1     94.2
     84           109.2    106.4     101.3     96.7        94.4     94.0      94.8     96.7     99.3    102.1    104.6
     86           121.5    118.4     112.6    107.5       104.9    104.4    105.2     107.1    109.8    112.9    115.8
     88           134.8    131.3     125.0    119.2       116.3    115.6    116.4     118.3    121.2    124.6    127.8
     90           149.2    145.3     138.3    131.9       128.7    127.9    128.5     130.5    133.6    137.2    140.8

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 3
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                         Funcionalidad final               2.0
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0       6.0       7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00007 0.00007 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006
      4          0.0003   0.0003    0.0003   0.0003      0.0003   0.0003   0.0003    0.0003   0.0003   0.0003   0.0003
      6          0.0010   0.0010    0.0010   0.0009      0.0009   0.0009   0.0009    0.0009   0.0009   0.0009   0.0009
      8          0.0026   0.0025    0.0024   0.0023      0.0022   0.0022   0.0022    0.0022   0.0022   0.0022   0.0022
     10          0.0056   0.0055    0.0052   0.0050      0.0048   0.0048   0.0047    0.0047   0.0047   0.0047   0.0047
     12          0.0107   0.0105    0.0101   0.0096      0.0093   0.0092   0.0092    0.0092   0.0091   0.0091   0.0091
     14          0.0187   0.0187    0.0179   0.0171      0.0166   0.0164   0.0164    0.0163   0.0163   0.0163   0.0163
     16           0.031    0.031     0.030    0.029       0.028    0.027    0.027     0.027    0.027    0.027    0.027
     18           0.048    0.049     0.047    0.045       0.044    0.044    0.043     0.043    0.043    0.043    0.043
     20           0.071    0.074     0.072    0.069       0.067    0.066    0.066     0.066    0.066    0.066    0.066
     22           0.103    0.107     0.105    0.101       0.099    0.098    0.097     0.097    0.097    0.097    0.097
     24           0.144    0.150     0.149    0.144       0.141    0.139    0.139     0.138    0.138    0.138    0.138
     26           0.198    0.205     0.205    0.199       0.195    0.194    0.193     0.192    0.192    0.192    0.192
     28           0.267    0.275     0.276    0.270       0.265    0.263    0.262     0.262    0.262    0.262    0.261
     30           0.354    0.362     0.364    0.359       0.354    0.351    0.350     0.349    0.349    0.349    0.349
     32           0.462    0.469     0.472    0.468       0.463    0.460    0.459     0.458    0.458    0.458    0.458
     34           0.594    0.600     0.603    0.600       0.596    0.594    0.593     0.592    0.592    0.592    0.592
     36           0.756    0.758     0.759    0.758       0.757    0.756    0.755     0.755    0.755    0.755    0.755
     38           0.950    0.948     0.946    0.947       0.949    0.950    0.951     0.951    0.951    0.951    0.951
     40           1.182    1.174     1.166    1.168       1.175    1.180    1.183     1.184    1.185    1.185    1.185
     42           1.457    1.442     1.424    1.426       1.441    1.451    1.457     1.460    1.461    1.462    1.462
     44           1.779    1.756     1.726    1.726       1.749    1.768    1.778     1.783    1.785    1.786    1.787
     46           2.155    2.122     2.077    2.072       2.104    2.133    2.150     2.159    2.163    2.165    2.166
     48           2.591    2.547     2.483    2.469       2.511    2.554    2.580     2.593    2.600    2.603    2.605
     50            3.09     3.04      2.95     2.92        2.97     3.03      3.07     3.09     3.10     3.11     3.11
     52            3.67     3.60      3.48     3.44        3.50     3.58      3.63     3.66     3.68     3.69     3.69
     54            4.33     4.24      4.09     4.03        4.09     4.20      4.27     4.31     4.33     4.35     4.35
     56            5.07     4.96      4.78     4.69        4.76     4.89      4.99     5.05     5.08     5.09     5.10
     58            5.92     5.79      5.57     5.44        5.51     5.66      5.79     5.87     5.91     5.94     5.95
     60            6.87     6.71      6.45     6.29        6.35     6.53      6.69     6.79     6.85     6.88     6.90
     62            7.93     7.75      7.43     7.23        7.28     7.49      7.69     7.82     7.90     7.94     7.97
     64            9.12     8.91      8.54     8.28        8.32     8.55      8.80     8.97     9.07     9.13     9.16
     66           10.45    10.20      9.76     9.46        9.48     9.73    10.02     10.24    10.37    10.44    10.48
     68           11.92    11.64     11.13    10.76       10.76    11.03    11.37     11.63    11.80    11.90    11.95
     70           13.56    13.23     12.64    12.20       12.17    12.46    12.85     13.17    13.38    13.51    13.57
     72           15.36    14.98     14.31    13.79       13.72    14.03    14.47     14.85    15.12    15.27    15.36
     74           17.34    16.91     16.15    15.54       15.44    15.75    16.24     16.70    17.02    17.22    17.33
     76           19.52    19.04     18.17    17.47       17.31    17.63    18.17     18.70    19.10    19.34    19.48
     78           21.91    21.37     20.38    19.58       19.37    19.68    20.28     20.89    21.36    21.66    21.84
     80           24.53    23.91     22.80    21.88       21.62    21.92    22.57     23.26    23.82    24.18    24.41
     82            27.4     26.7      25.4     24.4        24.1     24.4      25.0     25.8     26.5     26.9     27.2
     84            30.5     29.7      28.3     27.1        26.7     27.0      27.7     28.6     29.4     29.9     30.2
     86            33.9     33.0      31.4     30.1        29.6     29.9      30.7     31.6     32.5     33.1     33.5
     88            37.5     36.6      34.8     33.3        32.8     33.0      33.8     34.8     35.8     36.6     37.1
     90            41.5     40.4      38.5     36.8        36.2     36.4      37.2     38.3     39.4     40.3     40.9

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 4
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                         Funcionalidad final                  2.5
                                                       Espesor de losa (pulgadas)
Carga del eje
                4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0        13.0     14.0
 Lx (kips)
     2          0.0003   0.0003    0.0002    0.0002     0.0002    0.0002   0.0002   0.0002   0.0002      0.0002   0.0002
      4          0.003    0.003     0.003     0.002      0.002     0.002    0.002    0.002    0.002       0.002    0.002
      6          0.014    0.014     0.012     0.011      0.010     0.010    0.010    0.010    0.010       0.010    0.010
      8          0.041    0.043     0.039     0.035      0.033     0.032    0.032    0.032    0.032       0.032    0.032
     10          0.095    0.103     0.097     0.089      0.084     0.082    0.081    0.080    0.080       0.080    0.080
     12          0.189    0.207     0.203     0.189      0.181     0.176    0.175    0.174    0.174       0.173    0.173
     14          0.349    0.372     0.376     0.360      0.347     0.341    0.338    0.337    0.336       0.336    0.336
     16          0.607    0.624     0.634     0.623      0.610     0.604    0.601    0.599    0.599       0.599    0.598
     18           1.00     1.00      1.00      1.00       1.00      1.00     1.00     1.00     1.00        1.00     1.00
     20           1.58     1.54      1.51      1.52       1.55      1.57     1.58     1.58     1.59        1.59     1.59
     22           2.39     2.31      2.21      2.20       2.28      2.34     2.38     2.40     2.41        2.41     2.41
     24           3.50     3.36      3.16      3.10       3.22      3.36     3.45     3.50     3.53        3.54     3.55
     26           4.99     4.76      4.41      4.26       4.42      4.67     4.85     4.95     5.01        5.04     5.05
     28           6.93     6.60      6.05      5.76       5.92      6.29     6.61     6.81     6.92        6.98     7.01
     30            9.4      8.9        8.2      7.7         7.8      8.3      8.8      9.1         9.3      9.5      9.5
     32           12.6     11.9      10.8      10.1       10.1      10.7     11.4     12.0     12.3        12.6     12.7
     34           16.5     15.6      14.1      13.0       12.9      13.6     14.6     15.4     16.0        16.4     16.5
     36           21.3     20.2      18.2      16.7       16.4      17.1     18.3     19.5     20.4        21.0     21.3
     38           27.2     25.7      23.1      21.1       20.6      21.3     22.7     24.3     25.6        26.4     27.0
     40           34.3     32.4      29.1      26.5       25.7      26.3     27.9     29.9     31.6        32.9     33.7
     42           42.7     40.3      36.2      32.9       31.7      32.2     34.0     36.3     38.7        40.4     41.6
     44           52.7     49.8      44.6      40.4       38.8      39.2     41.0     43.8     46.7        49.1     50.8
     46           64.4     60.8      54.5      49.3       47.1      47.3     49.2     52.3     55.9        59.0     61.4
     48           78.1     73.7      66.1      59.7       56.9      56.8     58.7     62.1     66.3        70.3     73.4
     50           93.9     88.7      79.4      71.7       68.2      67.8     69.6     73.3     78.1        83.0     87.1

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 5
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                         Funcionalidad final               2.5
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00011 0.00011 0.00010 0.00009 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008
      4          0.0007   0.0007    0.0006   0.0006      0.0005   0.0005   0.0005    0.0005   0.0005   0.0005   0.0005
      6           0.003    0.003     0.002    0.002       0.002    0.002    0.002     0.002    0.002    0.002    0.002
      8           0.008    0.007     0.007    0.006       0.006    0.005    0.005     0.005    0.005    0.005    0.005
     10           0.017    0.017     0.015    0.014       0.013    0.013    0.012     0.012    0.012    0.012    0.012
     12           0.033    0.034     0.031    0.028       0.026    0.026    0.025     0.025    0.025    0.025    0.025
     14           0.058    0.061     0.057    0.052       0.049    0.048    0.047     0.047    0.047    0.047    0.047
     16           0.094    0.102     0.097    0.089       0.084    0.082    0.081     0.081    0.080    0.080    0.080
     18           0.145    0.159     0.155    0.143       0.136    0.133    0.132     0.131    0.131    0.131    0.131
     20           0.217    0.235     0.234    0.220       0.211    0.206    0.204     0.203    0.203    0.203    0.203
     22           0.315    0.336     0.340    0.325       0.313    0.308    0.305     0.304    0.303    0.303    0.303
     24           0.448    0.467     0.475    0.462       0.450    0.444    0.441     0.440    0.439    0.439    0.439
     26           0.623    0.636     0.644    0.637       0.627    0.622    0.620     0.619    0.618    0.618    0.618
     28           0.850    0.853     0.855    0.854       0.852    0.850    0.850     0.850    0.849    0.849    0.849
     30           1.139    1.127     1.114    1.118       1.130    1.137    1.141     1.143    1.144    1.144    1.144
     32           1.502    1.469     1.431    1.437       1.468    1.491    1.503     1.509    1.511    1.513    1.513
     34            1.95     1.89      1.82     1.82        1.87     1.92      1.95     1.96     1.97     1.97     1.97
     36            2.50     2.41      2.29     2.27        2.35     2.43      2.48     2.51     2.52     2.52     2.53
     38            3.16     3.03      2.85     2.80        2.91     3.03      3.12     3.16     3.18     3.20     3.20
     40            3.96     3.78      3.52     3.42        3.55     3.74      3.87     3.94     3.98     4.00     4.01
     42            4.90     4.67      4.32     4.16        4.30     4.55      4.74     4.86     4.91     4.95     4.96
     44            6.02     5.72      5.26     5.01        5.16     5.48      5.75     5.92     6.01     6.06     6.09
     46            7.32     6.95      6.36     6.01        6.14     6.53      6.90     7.14     7.28     7.36     7.40
     48            8.84     8.38      7.64     7.16        7.27     7.73      8.21     8.55     8.75     8.86     8.92
     50           10.59    10.04      9.11     8.50        8.55     9.07      9.68    10.14    10.42    10.58    10.66
     52           12.60    11.94     10.81    10.02       10.02    10.59    11.33     11.93    12.31    12.54    12.66
     54           14.90    14.11     12.75    11.77       11.68    12.29    13.17     13.93    14.45    14.76    14.94
     56            17.5     16.6      15.0     13.8        13.6     14.2      15.2     16.2     16.8     17.3     17.5
     58            20.5     19.4      17.5     16.0        15.7     16.3      17.5     18.6     19.5     20.1     20.4
     60            23.8     22.5      20.3     18.5        18.1     18.7      20.0     21.4     22.5     23.2     23.6
     62            27.6     26.1      23.5     21.4        20.8     21.4      22.8     24.4     25.7     26.7     27.3
     64            31.8     30.1      27.0     24.6        23.8     24.4      25.8     27.7     29.3     30.5     31.3
     66            36.5     34.5      31.0     28.1        27.1     27.6      29.2     31.3     33.2     34.7     35.7
     68            41.8     39.4      35.4     32.1        30.9     31.3      32.9     35.2     37.5     39.3     40.5
     70            47.6     44.9      40.3     36.5        35.0     35.3      37.0     39.5     42.1     44.3     45.9
     72            54.0     51.0      45.7     41.4        39.6     39.8      41.5     44.2     47.2     49.8     51.7
     74            61.1     57.7      51.7     46.7        44.6     44.7      46.4     49.3     52.7     55.7     58.0
     76            68.8     65.0      58.3     52.6        50.2     50.1      51.8     54.9     58.6     62.1     64.8
     78            77.4     73.1      65.5     59.1        56.3     56.1      57.7     60.9     65.0     69.0     72.3
     80            86.7     81.9      73.4     66.2        62.9     62.5      64.2     67.5     71.9     76.4     80.2
     82            96.9     91.5      82.0     73.9        70.2     69.6      71.2     74.7     79.4     84.4     88.8
     84           108.1    102.0      91.4     82.4        78.1     77.3      78.9     82.4     87.4     93.0     98.1
     86           120.2    113.4     101.6     91.6        86.8     85.7      87.2     90.8     96.1    102.2    107.9
     88           133.3    125.8     112.7    101.5        96.1     94.9      96.2     99.8    105.4    112.0    118.5
     90           147.6    139.3     124.7    112.3       106.3    104.7    106.0     109.7    115.4    122.6    129.8

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 6
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                         Funcionalidad final               2.5
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0       6.0       7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00008 0.00008 0.00007 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006
      4          0.0004   0.0004    0.0003   0.0003      0.0003   0.0003   0.0003    0.0003   0.0003   0.0003   0.0003
      6          0.0013   0.0012    0.0011   0.0010      0.0009   0.0009   0.0009    0.0009   0.0009   0.0009   0.0009
      8          0.0032   0.0030    0.0027   0.0024      0.0023   0.0022   0.0022    0.0022   0.0022   0.0022   0.0022
     10          0.0068   0.0065    0.0058   0.0053      0.0050   0.0048   0.0048    0.0047   0.0047   0.0047   0.0047
     12          0.0129   0.0126    0.0113   0.0102      0.0096   0.0093   0.0092    0.0092   0.0092   0.0091   0.0091
     14          0.0222   0.0222    0.0201   0.0181      0.0171   0.0166   0.0164    0.0164   0.0163   0.0163   0.0163
     16           0.036    0.037     0.033    0.030       0.029    0.028    0.027     0.027    0.027    0.027    0.027
     18           0.054    0.057     0.053    0.048       0.045    0.044    0.044     0.043    0.043    0.043    0.043
     20           0.078    0.084     0.080    0.073       0.069    0.067    0.066     0.066    0.066    0.066    0.066
     22           0.110    0.120     0.116    0.107       0.101    0.099    0.098     0.097    0.097    0.097    0.097
     24           0.152    0.166     0.163    0.151       0.144    0.141    0.139     0.139    0.138    0.138    0.138
     26           0.205    0.223     0.222    0.209       0.200    0.195    0.194     0.193    0.192    0.192    0.192
     28           0.273    0.293     0.295    0.281       0.271    0.265    0.263     0.262    0.262    0.262    0.262
     30           0.359    0.378     0.384    0.371       0.359    0.354    0.351     0.350    0.349    0.349    0.349
     32           0.466    0.483     0.490    0.480       0.468    0.463    0.460     0.459    0.458    0.458    0.458
     34           0.597    0.609     0.616    0.609       0.601    0.596    0.594     0.593    0.592    0.592    0.592
     36           0.757    0.761     0.765    0.762       0.759    0.757    0.756     0.755    0.755    0.755    0.755
     38           0.949    0.944     0.939    0.941       0.946    0.948    0.950     0.951    0.951    0.951    0.951
     40           1.178    1.161     1.142    1.147       1.163    1.174    1.180     1.183    1.184    1.185    1.185
     42           1.450    1.417     1.378    1.383       1.415    1.438    1.451     1.456    1.459    1.461    1.461
     44           1.768    1.717     1.653    1.654       1.702    1.743    1.766     1.777    1.782    1.785    1.786
     46           2.140    2.068     1.971    1.961       2.029    2.093    2.130     2.148    2.157    2.162    2.164
     48           2.571    2.475     2.338    2.311       2.398    2.490    2.547     2.577    2.591    2.599    2.602
     50            3.07     2.94      2.76     2.71        2.81     2.94      3.02     3.07     3.09     3.10     3.11
     52            3.64     3.48      3.24     3.15        3.27     3.44      3.56     3.62     3.66     3.68     3.68
     54            4.29     4.09      3.79     3.66        3.79     4.00      4.16     4.26     4.30     4.33     4.34
     56            5.03     4.79      4.41     4.23        4.37     4.63      4.84     4.97     5.03     5.07     5.09
     58            5.86     5.58      5.12     4.87        5.00     5.32      5.59     5.76     5.85     5.90     5.93
     60            6.80     6.46      5.91     5.59        5.71     6.08      6.42     6.64     6.77     6.84     6.87
     62            7.85     7.45      6.80     6.39        6.50     6.91      7.33     7.62     7.79     7.88     7.93
     64            9.03     8.57      7.79     7.29        7.37     7.82      8.33     8.70     8.92     9.04     9.11
     66           10.34     9.80      8.90     8.28        8.33     8.83      9.42     9.88    10.17    10.33    10.42
     68           11.80    11.18     10.13     9.39        9.39     9.92    10.61     11.17    11.54    11.75    11.86
     70           13.42    12.70     11.49    10.61       10.55    11.12    11.91     12.58    13.04    13.31    13.46
     72           15.20    14.38     12.99    11.96       11.84    12.42    13.31     14.12    14.68    15.02    15.21
     74           17.16    16.24     14.65    13.45       13.25    13.85    14.83     15.77    16.46    16.89    17.14
     76           19.32    18.27     16.47    15.08       14.79    15.39    16.47     17.57    18.39    18.92    19.24
     78           21.68    20.50     18.46    16.87       16.48    17.08    18.25     19.50    20.48    21.13    21.53
     80           24.27    22.94     20.64    18.83       18.33    18.91    20.16     21.57    22.73    23.52    24.01
     82            27.1     25.6      23.0     21.0        20.3     20.9      22.2     23.8     25.2     26.1     26.7
     84            30.2     28.5      25.6     23.3        22.5     23.1      24.5     26.2     27.8     28.9     29.6
     86            33.5     31.6      28.4     25.8        24.9     25.4      26.9     28.8     30.5     31.9     32.8
     88            37.1     35.1      31.5     28.6        27.5     27.9      29.4     31.5     33.5     35.1     36.1
     90            41.0     38.8      34.8     31.5        30.3     30.7      32.2     34.4     36.7     38.5     39.8

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 7
```
                                     Preparado por Luis Ricardo Vásquez Varela

                 Tipo de eje      Sencillo         1                         Funcionalidad final                  3.0
                                                       Espesor de losa (pulgadas)
Carga del eje
                4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0        13.0     14.0
 Lx (kips)
     2          0.0004   0.0003    0.0003    0.0002     0.0002    0.0002   0.0002   0.0002   0.0002      0.0002   0.0002
      4          0.004    0.004     0.003     0.003      0.002     0.002    0.002    0.002    0.002       0.002    0.002
      6          0.018    0.017     0.014     0.012      0.011     0.010    0.010    0.010    0.010       0.010    0.010
      8          0.050    0.053     0.045     0.038      0.034     0.033    0.032    0.032    0.032       0.032    0.032
     10          0.107    0.122     0.111     0.095      0.087     0.083    0.081    0.081    0.080       0.080    0.080
     12          0.202    0.235     0.228     0.202      0.186     0.179    0.176    0.174    0.174       0.174    0.173
     14          0.359    0.401     0.408     0.378      0.355     0.344    0.340    0.337    0.337       0.336    0.336
     16          0.613    0.643     0.660     0.640      0.619     0.608    0.603    0.600    0.599       0.599    0.599
     18           1.00     1.00      1.00      1.00       1.00      1.00     1.00     1.00     1.00        1.00     1.00
     20           1.57     1.51      1.46      1.47       1.52      1.55     1.57     1.58     1.58        1.59     1.59
     22           2.37     2.24      2.07      2.06       2.18      2.29     2.35     2.38     2.40        2.41     2.41
     24           3.47     3.23      2.90      2.81       3.00      3.23     3.38     3.47     3.51        3.53     3.54
     26           4.93     4.56      4.00      3.77       4.01      4.40     4.70     4.87     4.96        5.01     5.04
     28           6.85     6.29      5.43      4.99       5.23      5.80     6.31     6.65     6.83        6.93     6.98
     30            9.3      8.5        7.3      6.5         6.7      7.5      8.3      8.8         9.2      9.4      9.5
     32           12.4     11.3        9.6      8.5         8.5      9.4     10.5     11.4     12.0        12.4     12.6
     34           16.3     14.8      12.5      10.9       10.7      11.7     13.2     14.5     15.5        16.0     16.4
     36           21.0     19.1      16.0      13.8       13.4      14.4     16.2     18.1     19.5        20.4     21.0
     38           26.8     24.4      20.4      17.4       16.7      17.7     19.8     22.2     24.2        25.6     26.4
     40           33.8     30.7      25.6      21.8       20.6      21.5     23.8     26.8     29.5        31.5     32.9
     42           42.1     38.2      31.8      26.9       25.3      26.0     28.5     32.0     35.5        38.4     40.3
     44           52.0     47.1      39.2      33.1       30.8      31.3     33.9     37.9     42.3        46.1     48.8
     46           63.5     57.6      47.8      40.3       37.2      37.5     40.1     44.5     49.8        54.7     58.5
     48           77.0     69.8      57.9      48.6       44.8      44.7     47.3     52.1     58.2        64.3     69.4
     50           92.6     83.9      69.6      58.4       53.6      53.1     55.6     60.6     67.6        75.0     81.4

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 8
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tándem           2                         Funcionalidad final               3.0
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0        6.0      7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00015 0.00013 0.00011 0.00009 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008 0.00008
      4          0.0010   0.0009    0.0007   0.0006      0.0005   0.0005   0.0005    0.0005   0.0005   0.0005   0.0005
      6           0.004    0.003     0.003    0.002       0.002    0.002    0.002     0.002    0.002    0.002    0.002
      8           0.010    0.009     0.008    0.006       0.006    0.006    0.005     0.005    0.005    0.005    0.005
     10           0.022    0.021     0.018    0.015       0.013    0.013    0.013     0.012    0.012    0.012    0.012
     12           0.041    0.042     0.036    0.030       0.027    0.026    0.026     0.025    0.025    0.025    0.025
     14           0.068    0.074     0.066    0.056       0.050    0.048    0.047     0.047    0.047    0.047    0.047
     16           0.105    0.121     0.111    0.095       0.087    0.083    0.081     0.081    0.081    0.080    0.080
     18           0.156    0.182     0.174    0.153       0.140    0.135    0.132     0.131    0.131    0.131    0.131
     20           0.227    0.261     0.260    0.234       0.217    0.209    0.205     0.204    0.203    0.203    0.203
     22           0.324    0.361     0.368    0.341       0.321    0.311    0.307     0.305    0.304    0.303    0.303
     24           0.455    0.488     0.502    0.479       0.458    0.447    0.443     0.440    0.440    0.439    0.439
     26           0.628    0.650     0.664    0.651       0.634    0.625    0.621     0.619    0.618    0.618    0.618
     28           0.851    0.855     0.859    0.857       0.853    0.851    0.850     0.850    0.850    0.849    0.849
     30           1.136    1.114     1.093    1.100       1.119    1.132    1.139     1.142    1.143    1.144    1.144
     32           1.493    1.438     1.375    1.384       1.436    1.474    1.495     1.505    1.509    1.512    1.513
     34            1.93     1.84      1.72     1.71        1.80     1.88      1.93     1.95     1.96     1.97     1.97
     36            2.47     2.33      2.13     2.10        2.23     2.36      2.45     2.49     2.51     2.52     2.52
     38            3.13     2.92      2.62     2.54        2.71     2.92      3.06     3.13     3.17     3.19     3.20
     40            3.91     3.62      3.21     3.05        3.26     3.55      3.76     3.89     3.95     3.98     4.00
     42            4.84     4.47      3.90     3.65        3.87     4.26      4.58     4.77     4.87     4.92     4.95
     44            5.94     5.46      4.72     4.35        4.57     5.06      5.50     5.78     5.94     6.02     6.06
     46            7.23     6.62      5.68     5.16        5.36     5.95      6.54     6.94     7.17     7.29     7.36
     48            8.72     7.97      6.80     6.10        6.25     6.93      7.69     8.24     8.57     8.76     8.86
     50           10.45     9.54      8.09     7.17        7.26     8.03      8.96     9.70    10.17    10.43    10.58
     52           12.44    11.33      9.57     8.41        8.40     9.24    10.36     11.32    11.96    12.33    12.54
     54           14.71    13.39     11.27     9.82        9.70    10.58    11.90     13.11    13.95    14.47    14.77
     56            17.3     15.7      13.2     11.4        11.2     12.1      13.6     15.1     16.2     16.9     17.3
     58            20.2     18.4      15.4     13.2        12.8     13.7      15.4     17.2     18.6     19.5     20.1
     60            23.5     21.4      17.9     15.3        14.7     15.6      17.4     19.5     21.3     22.5     23.2
     62            27.2     24.7      20.6     17.6        16.8     17.6      19.6     22.0     24.1     25.7     26.6
     64            31.4     28.5      23.7     20.2        19.1     19.9      22.0     24.7     27.3     29.2     30.4
     66            36.0     32.7      27.2     23.1        21.7     22.4      24.6     27.6     30.6     33.0     34.6
     68            41.2     37.4      31.1     26.3        24.6     25.2      27.4     30.8     34.3     37.1     39.2
     70            46.9     42.5      35.4     29.8        27.8     28.2      30.6     34.2     38.2     41.6     44.1
     72            53.2     48.3      40.1     33.8        31.3     31.6      34.0     37.9     42.3     46.4     49.4
     74            60.2     54.6      45.3     38.1        35.2     35.4      37.7     41.8     46.8     51.5     55.2
     76            67.9     61.5      51.1     42.9        39.5     39.5      41.8     46.1     51.5     56.9     61.3
     78            76.3     69.2      57.4     48.2        44.3     44.0      46.3     50.7     56.6     62.7     67.9
     80            85.5     77.5      64.3     53.9        49.4     48.9      51.1     55.8     62.1     68.9     74.9
     82            95.6     86.6      71.8     60.2        55.1     54.3      56.5     61.2     67.9     75.5     82.4
     84           106.6     96.6      80.0     67.0        61.2     60.2      62.2     67.0     74.2     82.4     90.3
     86           118.5    107.4      89.0     74.5        67.9     66.5      68.5     73.4     80.8     89.8     98.7
     88           131.5    119.1      98.7     82.5        75.2     73.5      75.3     80.2     88.0     97.7    107.5
     90           145.6    131.9     109.2     91.3        83.1     81.0      82.7     87.6     95.6    106.0    116.9

                                             Factores AASHTO - Rígidos
```

### FAC-R «Factores AASHTO Pavimento rígido.pdf» — p. 9
```
                                      Preparado por Luis Ricardo Vásquez Varela

                  Tipo de eje      Tridem           3                         Funcionalidad final               3.0
                                                        Espesor de losa (pulgadas)
Carga del eje
                 4.0      5.0       6.0       7.0         8.0      9.0      10.0     11.0     12.0     13.0     14.0
 Lx (kips)
     2          0.00011 0.00010 0.00008 0.00007 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006 0.00006
      4          0.0005   0.0005    0.0004   0.0003      0.0003   0.0003   0.0003    0.0003   0.0003   0.0003   0.0003
      6          0.0017   0.0015    0.0012   0.0010      0.0009   0.0009   0.0009    0.0009   0.0009   0.0009   0.0009
      8          0.0041   0.0038    0.0032   0.0026      0.0024   0.0023   0.0022    0.0022   0.0022   0.0022   0.0022
     10          0.0088   0.0082    0.0068   0.0057      0.0051   0.0049   0.0048    0.0048   0.0047   0.0047   0.0047
     12          0.0164   0.0157    0.0132   0.0110      0.0099   0.0095   0.0093    0.0092   0.0092   0.0092   0.0091
     14          0.0277   0.0276    0.0234   0.0196      0.0177   0.0169   0.0166    0.0164   0.0164   0.0163   0.0163
     16           0.043    0.045     0.039    0.033       0.030    0.028    0.028     0.027    0.027    0.027    0.027
     18           0.063    0.069     0.061    0.052       0.047    0.045    0.044     0.044    0.043    0.043    0.043
     20           0.088    0.101     0.091    0.078       0.071    0.068    0.067     0.066    0.066    0.066    0.066
     22           0.121    0.141     0.132    0.114       0.104    0.100    0.098     0.097    0.097    0.097    0.097
     24           0.162    0.189     0.183    0.161       0.148    0.143    0.140     0.139    0.139    0.138    0.138
     26           0.215    0.247     0.246    0.221       0.205    0.198    0.195     0.193    0.193    0.192    0.192
     28           0.282    0.317     0.322    0.296       0.277    0.268    0.265     0.263    0.262    0.262    0.262
     30           0.367    0.401     0.411    0.387       0.367    0.357    0.353     0.351    0.350    0.349    0.349
     32           0.472    0.501     0.515    0.495       0.476    0.466    0.462     0.460    0.459    0.458    0.458
     34           0.601    0.621     0.634    0.622       0.607    0.599    0.595     0.594    0.593    0.592    0.592
     36           0.758    0.766     0.772    0.768       0.762    0.758    0.756     0.756    0.755    0.755    0.755
     38           0.947    0.938     0.930    0.934       0.942    0.947    0.949     0.950    0.951    0.951    0.951
     40           1.173    1.143     1.112    1.120       1.148    1.167    1.176     1.181    1.183    1.184    1.185
     42           1.441    1.385     1.322    1.330       1.382    1.421    1.442     1.452    1.457    1.460    1.461
     44           1.755    1.669     1.564    1.565       1.644    1.712    1.750     1.769    1.778    1.782    1.785
     46           2.121    2.001     1.843    1.827       1.936    2.042    2.104     2.135    2.150    2.158    2.162
     48           2.546    2.385     2.164    2.121       2.259    2.411    2.506     2.555    2.580    2.592    2.599
     50            3.04     2.83      2.53     2.45        2.61     2.82      2.96     3.03     3.07     3.09     3.10
     52            3.60     3.33      2.95     2.82        3.01     3.27      3.47     3.58     3.63     3.66     3.68
     54            4.24     3.91      3.43     3.23        3.43     3.77      4.03     4.18     4.27     4.31     4.33
     56            4.97     4.57      3.98     3.70        3.90     4.31      4.65     4.86     4.98     5.04     5.07
     58            5.79     5.32      4.59     4.22        4.42     4.90      5.34     5.62     5.78     5.86     5.90
     60            6.72     6.15      5.28     4.80        4.99     5.54      6.08     6.45     6.66     6.78     6.84
     62            7.75     7.09      6.06     5.45        5.61     6.23      6.89     7.36     7.64     7.80     7.88
     64            8.92     8.14      6.92     6.18        6.29     6.98      7.76     8.36     8.72     8.93     9.04
     66           10.21     9.32      7.89     6.98        7.05     7.78      8.70     9.44     9.91    10.18    10.33
     68           11.65    10.62      8.96     7.88        7.87     8.66      9.71    10.61    11.20    11.55    11.75
     70           13.24    12.06     10.15     8.87        8.78     9.60    10.80     11.87    12.61    13.06    13.31
     72           15.00    13.65     11.47     9.96        9.78    10.62    11.95     13.22    14.13    14.69    15.02
     74           16.94    15.40     12.91    11.16       10.88    11.73    13.19     14.66    15.77    16.47    16.89
     76           19.06    17.33     14.50    12.49       12.08    12.93    14.52     16.20    17.52    18.40    18.92
     78           21.39    19.44     16.25    13.94       13.39    14.23    15.93     17.84    19.41    20.47    21.13
     80           23.94    21.74     18.15    15.52       14.82    15.63    17.44     19.58    21.41    22.70    23.51
     82            26.7     24.3      20.2     17.2        16.4     17.2      19.1     21.4     23.5     25.1     26.1
     84            29.8     27.0      22.5     19.1        18.1     18.8      20.8     23.4     25.8     27.6     28.8
     86            33.0     30.0      25.0     21.2        19.9     20.6      22.6     25.5     28.2     30.4     31.8
     88            36.6     33.2      27.6     23.4        21.9     22.5      24.6     27.7     30.7     33.2     35.0
     90            40.5     36.7      30.5     25.8        24.1     24.6      26.8     30.0     33.4     36.3     38.3

                                             Factores AASHTO - Rígidos
```
