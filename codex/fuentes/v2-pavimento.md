# Ficha de fuentes — Pavimento v2: juntas, pasadores, barras de amarre, método CBR, análisis de losas y acero JRCP

Ficha para especificar la ampliación de FRAVA Pavimento. Complementa a `codex/fuentes/pavimentos-aashto93.md`
(no se repite lo ya extraído allí: ecuaciones AASHTO 93, J, Cd, k, LS, ZR, So, LEF).

Reglas de esta ficha:

- Todo lo transcrito está textualmente en documentos del Drive del usuario; se cita **archivo + página del PDF**.
- Lo que no está en el Drive se marca **NO ENCONTRADO**. No se rellenó nada con conocimiento general.
- «[imagen]» = la fórmula o tabla está como imagen en el PDF; se leyó renderizando la página (pdftoppm) y se
  transcribió a notación lineal sin cambiar coeficientes.
- Las comprobaciones hechas con Python van aparte, como «Verificación», y no son parte de la fuente.
- Unidades tal como las da la fuente (SI salvo donde se indica plg/lb/psi).

---

## 0. Fuentes usadas

| Abrev. | Archivo (Drive fileId) | Págs. | Autor / naturaleza |
|---|---|---|---|
| MAR | `20200506 Métodos de análisis Rígidos.pdf` (`1c_Vt2yvj_OxgQ08A-OI3d7X_0bGa76ZV`) | 66 | Láminas de clase, Prof. Luis Ricardo Vásquez Varela, U. Nacional de Colombia – Manizales. Cita (p. 1) a Huang 2004, Papagiannakis & Masad 2008, FHWA 1990 (Pavement Notebook), ICPC–INVIAS 2008, Yoder & Witczak 1975. **Fuente principal de (a), (b), (c), (e).** Paginación «n / 66» = página del PDF. |
| EJER | `202206 Ejercicios de métodos de análisis en pavimentos.pdf` (`1saugJpOzj8iIR3bFgtG4nJdE70T0mRjI`) | 7 | Mismo autor. Enunciados de ejercicios **sin solución**; aporta la fórmula de rueda doble → área circular equivalente (p. 5). |
| DAP-03 | `…DAP-03…` (`1xSdm9EK1EDtAXoL08LGMWmlZs3r3_trp`) | p. 17 | Mismo curso. Dovelas usadas en el AASHO Road Test. |
| DAP-04 | `…DAP-04…` (`1nAjGUdLZdFgH0W90UoDs1wSCmMW8D17m`) | 47 | Mismo curso (AASHTO 93 rígido). Sobre juntas sólo criterios cualitativos (pp. 5, 7, 8, 10). |
| DAP-05 | `20220902 DAP-05 PCA 1984.pdf` (`1fvrYWMbUfOIEIwoZZ4tWeskeNmg4OOlW`) | 71 | Mismo curso. Método PCA 1984 de espesores (fatiga/erosión). No dimensiona juntas; **no se extrajo en detalle** (fuera de (a)–(f)). |
| DAP-07 | `20230421 DAP-07 Nota Vial 31.pdf` (`1eLocfqchsaMDke5dWdv0aHpCKtp2A6Gb`) | 41 | Mismo curso. TRL Road Note 31 (1993): catálogo por clase de CBR (S1–S6) y de tránsito (T1–T8). |
| CBR-26 | (ya en la ficha anterior) (`1oolx83w_jHvAjwyqn0hv_jQLbdykcH1l`) | 2 | Sólo gráficos, sin texto ni referencia. p. 1: curvas espesor granular vs. ejes equivalentes por CBR. |
| RIG-EA | `3.1.1. DISEÑO DEL PAVIMENTO ( RIG).docx` (`1-6I_Io4_STePDRqqAGARm-Tj4FD63RvH`) | docx | Memoria de proyecto (El Alto). Ecuaciones incrustadas ilegibles. Valores adoptados y tablas; sin páginas. |
| SCZ | `pavimento SANTA CRUZ.docx` (`1u9kRQh-nYgu2Q1L92XqnUgzNj-mUB63O`) | docx | Especificación técnica de proyecto (Santa Cruz de la Sierra). **Valores adoptados**, no criterios de diseño. |
| PLAN | `CGUPB-AAAL-ABC-PAV-001_R0_Plan_Pavimentos.pdf` (`1MN8sdxrWmqUAUtS2wSGYb_Lg7uZhLAZe`; duplicado `1Lv5hBlzEtgUl2XoRJFK3Z0rzHYX4cWoh`) | 20 | Plan de trabajo de proyecto. Sólo **remite** a AASHTO Parte II Sec. 3.4.2 y DIPAV v3.0; no trae fórmulas de dimensionamiento. |

Revisados sin contenido útil para (a)–(f): `DAP-01` (`12MDmQjTw-IWBo2g4rCFEVmNapNoLGkLZ`; ensayo CBR y
correlaciones Mr–CBR, no es método de diseño), `05-01-01 Subrasante - CBR y PDC - 20241202.pdf`
(`1jrg8PtA4WgdOIdO6GipNZFveAhWnWwjo`), `DAP-06` mecanicista (`1cKboyZ6jnB_EAocDCjISF-G62Kf6MY-x`),
`ING_EN_PAVIMENTOS_Y_CARRETERAS_2019…pdf`, `ING LUIS FRANCO GUARACHI-pav rigido.pdf`.

**No abiertos** (por regla o tamaño): `MATERIAL PAVIMENTOS R Y F.rar` (`15BLes9cGost9MQeK53Gm2ls2vWvsHi3e`, 502 MB,
comprimido), `Especificaciones INVIAS 2022.zip` (comprimido), `PAVIMENTO RIGIDO.xlsx`
(`1D5TozOjn1KNh-O6CkUQjD952qXgka6ai`, 52 MB), `04-01 Métodos de análisis LEA` (multicapa flexible), `Capas
granulares.pdf`, `Manual PCI-URCI 2023.pdf`, DAP-02/02b. Podrían contener parte de lo marcado NO ENCONTRADO.

### Búsquedas realizadas en el Drive

- Texto completo: `Westergaard`; `pasadores`; `dovelas`; `barras de amarre`; `barras de anclaje`; `pasajuntas`;
  `método CBR` / `metodo CBR`; `curvas CBR`; `radio de rigidez relativa`; `Bradbury`.
- Título contiene: `rígidos`, `rigidos`, `rígido`, `rigido`, `pavimento`, `pavimentos`, `DAP`, `DAP-0`, `CBR`,
  `Austroads`, `Westergaard`, `juntas`, `dovelas`, `pasadores`, `losas`, `concreto hidráulico`, `PCA`, `INVIAS`,
  `análisis`.
- Por propietario del material del curso (excluyendo los ya conocidos).

---

## (a) Juntas de pavimento rígido

### a.1 Separación de juntas transversales

MAR p. 4 (JPCP, concreto simple con juntas):

> «El espaciamiento de juntas transversales está entre 3.0 y 6.0 metros.»
> «La FHWA (1990) recomienda no superar 4.5 metros de longitud.»

MAR p. 39:

- JPCP con dovelas: longitud máxima 4.5 m (FHWA 1990).
- Criterio FHWA-RD-89-136: `L / l < 5.0` (L = longitud de losa; l = radio de rigidez relativa, ver e.1).
- JRCP: máximo 9.0 m.
- Figura: L admisible vs. k para h = 20, 23, 25, 28 y 30 cm (E = 27.6 GPa, ν = 0.15), con tope en 4.50 m [imagen;
  es la representación de L = 5·l acotada a 4.5 m; no se leyeron valores del gráfico].

MAR p. 6 (JRCP, concreto reforzado con juntas):

> «Espaciamiento de las juntas transversales entre 9.0 y 30.0 metros.»
> «La cuantía de acero se incrementa con el espaciamiento, se ha estimado un espaciamiento óptimo de 12 metros por costos.»
> «La FHWA (1990) recomienda no superar un espaciamiento de 9.0 metros.»

DAP-04 p. 7: «Losas entre 3.0 y 6.0 metros de longitud» (JPCP); p. 8: JRCP «Permite losas más largas que el
concreto simple (12 metros)».

MAR p. 7 (CRCP): grietas transversales cada 90 a 150 cm; se conserva la junta longitudinal. MAR p. 9
(presforzado): losas de 91 a 232 m.

Valor adoptado en proyecto (SCZ, no es criterio): «juntas de contracción… distanciadas entre sí cada 3.5 metros».

### a.2 Abertura de la junta y longitud de losa por abertura

MAR p. 37:

> «Juntas de más de 1 mm de abertura no transfieren carga por entrabamiento de agregados.»

MAR p. 38 [imagen]:

```
ΔL = c · L · (αt · ΔT + ε)
```

- ΔL = abertura de la junta; L = longitud de la losa.
- c = factor de restricción por fricción: **0.65** base estabilizada con cemento (CTB), **0.80** base granular (BG).
- αt = coeficiente de expansión térmica del concreto (tabla a.3).
- ΔT = diferencia entre la temperatura de construcción y la mínima promedio mensual.
- ε = coeficiente de retracción por secado, según resistencia a tracción indirecta:

| Tracción indirecta (kPa) | ε |
|---|---|
| 2,068 o menos | 0.00080 |
| 2,758 | 0.00060 |
| 3,447 | 0.00045 |
| 4,137 | 0.00030 |
| 4,826 ó más | 0.00020 |

Ejemplo MAR p. 40: ΔL = 1 mm; c = 0.8; ΔT = 30 °C; αt = 9.5E−06 /°C; ε = 3.0E−04 →
`L = ΔL / [c · (αt · ΔT + ε)]` = **2,137 mm** (2.14 m).

Verificación: 1/(0.8·(9.5e−6·30 + 3.0e−4)) = 2,136.8 mm. Coincide.

### a.3 Coeficiente de expansión térmica del concreto

MAR p. 17: `ΔL = L × αt × ΔT`. Tabla de αt según agregado grueso (10⁻⁶):

| Agregado | por °F | por °C |
|---|---|---|
| Cuarzo | 6.6 | 11.9 |
| Arenisca | 6.5 | 11.7 |
| Grava | 6.0 | 10.8 |
| Granito | 5.3 | 9.5 |
| Basalto | 4.8 | 8.6 |
| Caliza | 3.8 | 6.8 |

### a.4 Esfuerzo por fricción losa–soporte (limita la longitud de losa sin refuerzo)

MAR p. 29:

```
σ = (L / 2) · γc · f
```

σ = tracción en el centro de la losa; L = longitud; γc ≈ 22.5 kN/m³; f ≈ 1.5. Es independiente del espesor.

Ejemplo MAR p. 31 (f = 1.5; γc = 22.5 kN/m³), comparado con 1,680 kPa de resistencia temprana:

| L (m) | 6 | 12 | 18 | 24 | 30 |
|---|---|---|---|---|---|
| σ (kPa) | 101.3 | 202.5 | 303.8 | 405.0 | 506.3 |

Verificación: 101.25 / 202.5 / 303.75 / 405.0 / 506.25 kPa. Coincide.

### a.5 Juntas longitudinales

- MAR p. 4: «Las juntas longitudinales suelen coincidir con los carriles del diseño geométrico.»
- Anchos de carril usados en la tabla INVIAS de barras de amarre (c.4): 3.05, 3.35 y 3.65 m.
- **Separación máxima numérica de juntas longitudinales: NO ENCONTRADO.**

### a.6 Relación largo/ancho

- **Límite numérico de la relación largo/ancho (p. ej. 1.25): NO ENCONTRADO.**
- Único texto relacionado (RIG-EA, memoria de proyecto): «se recomienda el uso de losas cuadradas… no es
  conveniente que la longitud de las losas sea mayor que su ancho».

### a.7 Corte y sello (valores adoptados en proyecto, no criterio de diseño)

- SCZ: «ranura aserrada… profundidad de un tercio (1/3) del espesor de la losa y un ancho de 3 a4 milímetros»;
  corte de juntas máximo 12 horas tras el vaciado; junta longitudinal por el eje.
- PLAN: reservorio del sellador según «Guía AASHTO Parte I Sec. 2.5.2», mínimo 10 mm (sólo la remisión).
- **Fórmula de dimensionamiento del reservorio / factor de forma del sello: NO ENCONTRADO.**

---

## (b) Pasadores / dovelas

### b.1 Tabla diámetro–longitud–separación según espesor (PCA 1975)

MAR p. 66:

| Espesor losa (plg) | (cm) | Diámetro (plg) | (mm) | Longitud (plg) | (cm) |
|---|---|---|---|---|---|
| 5 | 13 | 5/8 | 15.9 | 12 | 31 |
| 6 | 15 | 3/4 | 19.1 | 14 | 36 |
| 7 | 18 | 7/8 | 22.2 | 14 | 36 |
| 8 | 20 | 1 | 25.4 | 14 | 36 |
| 9 | 23 | 1 1/8 | 28.6 | 16 | 41 |
| 10 | 25 | 1 1/4 | 31.8 | 18 | 46 |
| 11 | 28 | 1 3/8 | 34.9 | 18 | 46 |
| 12 | 31 | 1 1/2 | 38.1 | 20 | 51 |

> «El espaciamiento de estas dovelas debe ser de 12 pulgadas (≈ 30 cm) entre centros.»

La tabla equivale a diámetro = espesor/8; la fuente no enuncia esa regla, sólo da la tabla.

### b.2 Dovelas del AASHO Road Test (referencia histórica)

DAP-03 p. 17 (circuitos 1–6):

| Espesor losa (plg) | 2.5 | 3.5 | 5.0 | 6.5 | 8.0 | 9.5 | 11.0 | 12.5 |
|---|---|---|---|---|---|---|---|---|
| Diámetro × longitud | 3/8"×12" | 1/2"×12" | 5/8"×12" | 7/8"×18" | 1"×18" | 1¼"×18" | 1 3/8"×18" | 1 5/8"×18" |

DAP-04 p. 5: «En el AASHO Road Test todos los pavimentos rígidos tenían dovelas en las juntas transversales».

### b.3 Esfuerzo portante dovela–concreto (Timoshenko y Friberg)

MAR p. 62 [imagen]:

```
β   = [ Kc · d / (4 · Ed · Id) ]^(1/4)
Id  = π · d^4 / 64
y0  = Pt · (2 + β·z) / (4 · β^3 · Ed · Id)
M0  = − Pt · z / 2
y   = e^(−β·x) / (2 · β^3 · Ed · Id) · { Pt·cos(β·x) − β·M0·[cos(β·x) − sin(β·x)] }
σb  = Kc · y0
fb  = [ (4 − d) / 3 ] · f'c  ≥ σb        (ACI; d en pulgadas)
```

- Kc = módulo de soporte dovela–concreto: 81.5 a 409 GPa/m.
- d = diámetro; Ed = módulo del acero; Id = inercia; z = abertura de la junta; Pt = carga en la dovela.

⚠ Discrepancia interna: la lámina, al desarrollar σb = Kc·Pt·(2+βz)/(4·β²·Ed·Id), imprime **β²**. Es
inconsistente con σb = Kc·y0 (β³). El ejemplo de la p. 63 sólo se reproduce con **β³**. Usar σb = Kc·y0.

Ejemplo MAR p. 63: Kc = 81.5 GPa/m; d = 0.0254 m (barra No. 8); Ed = 200,000 MPa; z = 2.5 mm; Pt = 20.0 kN;
f'c = 35.0 MPa → Id = 2.04317E−08 m⁴; β = 18.865 1/m; M0 = −25.0 kN·mm; y0 = 373 µm; σb = 30.4 MPa;
admisible = 35.0 MPa; **Cumple**.

Verificación: Id = 2.04317e−08; β = 18.8647; y0 = 373.1 µm; σb = 30.41 MPa; fb(d = 1 plg) = 35.0 MPa. Coincide
(con β³).

### b.4 Acción de grupo (reparto de la carga entre dovelas)

MAR p. 64: se transfiere el **50 %** de la carga a la losa adyacente; el cortante es nulo a **1.8·l** de la
carga (reparto lineal entre la dovela bajo la carga, factor 1.0, y la distancia 1.8·l, factor 0); las juntas
longitudinales interrumpen la acción de grupo. MAR p. 61: eficiencia de transferencia
`E.T. = Δdescargada / Δcargada × 100 %`.

Ejemplo MAR p. 65 [imagen]: losa de 10 plg, 144 plg de ancho, 12 dovelas @ 12 plg (primera y última a 6 plg del
borde), Ec = 3,400,000 psi, ν = 0.15, k = 50 pci, dos cargas de 9,000 lb separadas 72 plg (A sobre la dovela de
borde; B sobre la 7.ª). l = 49 plg; 1.8·l = 88 plg.

| Dovela | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | Suma |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Factor carga A | 1.00 | 0.86 | 0.73 | 0.59 | 0.45 | 0.32 | 0.18 | 0.05 | – | – | – | – | 4.18 |
| Fuerza A (lb) | 1077 | 926 | 786 | 635 | 484 | 344 | 194 | 54 | – | – | – | – | 4,500 |
| Factor carga B | 0.18 | 0.32 | 0.45 | 0.59 | 0.73 | 0.86 | 1.00 | 0.86 | 0.73 | 0.59 | 0.45 | 0.32 | 7.08 |
| Fuerza B (lb) | 114 | 203 | 286 | 375 | 464 | 547 | 636 | 547 | 464 | 375 | 286 | 203 | 4,500 |
| A + B (lb) | 1191 | 1129 | 1072 | 1010 | 948 | 891 | 830 | 601 | 464 | 375 | 286 | 203 | 9,000 |

Carga máxima en una dovela: **1,191 lb**.

Verificación: l = 49.07 plg; 1.8·l = 88.3 plg; factores 1 − x/88 reproducen las listas (sumas 4.18 y 7.09);
fuerzas dentro de ±3 lb por redondeo de la fuente.

### b.5 Valores adoptados en proyecto (no criterio)

SCZ: «pasadores lisos de acero de sección circular D= 25mm cada 0.30m… longitud de 0.45m», en la parte central
de la losa, fluencia 2,400 kg/cm², un lado engrasado, pintura anticorrosiva epóxica.

**Criterio de cuándo exigir pasadores (por tránsito o espesor): NO ENCONTRADO** (DAP-05 trae tablas PCA con y
sin dovelas, pp. 41–71, pero no la regla de decisión).

---

## (c) Barras de amarre (anclaje) en juntas longitudinales

### c.1 Acero por fricción de la subrasante

MAR pp. 32–33:

```
Ar = h · W · γc · f / fr
```

- Ar = área de acero por unidad de longitud de junta (m²/m).
- h = espesor de la losa; W = ancho de losa (distancia de la junta al borde libre); γc = peso unitario del
  concreto; f = coeficiente de fricción (usualmente 1.5); fr = esfuerzo de trabajo del acero, «67%-75% de fy».

### c.2 Longitud por adherencia

MAR p. 34:

```
u = h · W · γc · f / [ N · π · D · (t / 2) ]  ≤ 2.4 MPa
```

N = barras por unidad de longitud de junta; D = diámetro; t = longitud total de la barra.

### c.3 Ejemplo y tabla FHWA

MAR p. 35: h = 0.25 m; W = 3.60 m; Grado 60, fr = 310,000 kN/m² (γc = 22.5; f = 1.5) → **Ar = 9.798E−05 m²/m**.
Espaciamiento máximo FHWA: **120 cm**.

Tabla FHWA T5040.30 (MAR p. 35):

| Grado | fy (psi / MPa) | fr = 0.75·fy (psi / MPa) | Longitud No. 4 (12.7 mm) | Longitud No. 5 (15.9 mm) |
|---|---|---|---|---|
| 40 | 40,000 / 276 | 30,000 / 207 | 61 cm | 76 cm |
| 60 | 60,000 / 414 | 45,000 / 310 | 81 cm | 102 cm |

MAR p. 36 [imagen], resultado del ejemplo:

| Barra | Diámetro (mm) | Área (mm²) | Espaciamiento calc. (cm) | Máx. FHWA (cm) | Longitud (cm) | u (kN/m²) |
|---|---|---|---|---|---|---|
| No. 4 | 12.70 | 127.0 | 130 | 120 | 81 | 2,256 |
| No. 5 | 15.88 | 198.0 | 202 | 120 | 102 | 1,433 |

> «Ninguna barra de anclaje debe quedar instalada a menos de 40 centímetros de las juntas transversales del pavimento.»

Verificación: Ar = 9.798e−05 m²/m; espaciamiento No. 4 = 129.6 cm, No. 5 = 202.1 cm; u No. 4 (@1.20 m, t = 0.81 m)
= 2,255.7 kN/m²; u No. 5 (@1.20 m, t = 1.02 m) = 1,432.6 kN/m². Coincide.

### c.4 Tabla INVIAS 2008 (separación en m)

MAR p. 36 [imagen]. Separación (m) según ancho de carril 3.05 / 3.35 / 3.65 m.

Acero Grado 40 (fy = 40 ksi; fr = 0.67·fy = 26.8 ksi = 185 MPa):

| Espesor losa (mm) | 9.5 mm (3/8"), long. 0.45 m | 12.7 mm (1/2"), long. 0.60 m | 15.9 mm (5/8"), long. 0.70 m |
|---|---|---|---|
| 150 | 0.80 / 0.75 / 0.65 | 1.20 / 1.20 / 1.20 | 1.20 / 1.20 / 1.20 |
| 175 | 0.70 / 0.60 / 0.55 | 1.20 / 1.10 / 1.00 | 1.20 / 1.20 / 1.20 |
| 200 | 0.60 / 0.55 / 0.50 | 1.05 / 1.00 / 0.90 | 1.20 / 1.20 / 1.20 |
| 225 | 0.55 / 0.50 / 0.45 | 0.85 / 0.85 / 0.80 | 1.20 / 1.20 / 1.20 |
| 250 | 0.45 / 0.45 / 0.40 | 0.85 / 0.80 / 0.70 | 1.20 / 1.20 / 1.10 |

Acero Grado 60 (fy = 60 ksi; fr = 40.2 ksi = 277 MPa):

| Espesor losa (mm) | 9.5 mm (3/8"), long. 0.65 m | 12.7 mm (1/2"), long. 0.85 m | 15.9 mm (5/8"), long. 1.00 m |
|---|---|---|---|
| 150 | 1.20 / 1.10 / 1.00 | 1.20 / 1.20 / 1.20 | 1.20 / 1.20 / 1.20 |
| 175 | 1.05 / 0.95 / 0.85 | 1.20 / 1.20 / 1.20 | 1.20 / 1.20 / 1.20 |
| 200 | 0.90 / 0.80 / 0.75 | 1.20 / 1.20 / 1.20 | 1.20 / 1.20 / 1.20 |
| 225 | 0.80 / 0.75 / 0.65 | 1.20 / 1.20 / 1.20 | 1.20 / 1.20 / 1.20 |
| 250 | 0.70 / 0.65 / 0.60 | 1.20 / 1.15 / 1.10 | 1.20 / 1.20 / 1.20 |

⚠ Discrepancia entre fuentes citadas por MAR: FHWA usa fr = 0.75·fy; INVIAS usa fr = 0.67·fy. La tabla INVIAS
no se pudo reproducir con la fórmula c.1 (la lámina no da el f ni el γc con que se construyó); usarla como tabla,
no como resultado de la fórmula.

⚠ Calidad: la fila Grado 60 / 250 mm / 12.7 mm (1.20 / 1.15 / 1.10) es menor que la de 15.9 mm, coherente; pero
Grado 40 / 250 mm / 15.9 mm baja a 1.10 sólo en 3.65 m. Transcrito tal cual de la imagen.

### c.5 Lo que no está

- Ábacos de barras de amarre de la Guía AASHTO 93 (Parte II, Sec. 3.4.2): **NO ENCONTRADO** (PLAN sólo remite).
- Valor adoptado en proyecto (SCZ): «acero corrugado de D=12 mm cada 0.90 m… longitud de 0.90 m», fluencia
  4200 kg/cm².

---

## (d) Diseño flexible por método CBR

### d.1 Curvas CBR (CBR-26 p. 1) [imagen]

Gráfico sin título de método, sin ecuación y sin referencia bibliográfica. Ejes: «Espesor del material granular
(milímetros)» vs. «Número total de ejes estándar equivalentes en una dirección» (10.000 a 100.000.000, escala
log). Curvas para «Valores de CBR» 2, 3, 4, 5, 7, 10, 15, 20, 30. Franja «Espesor mínimo del pavimento»: 100 mm
hasta 1.000.000 de ejes y 150 mm después.

Lecturas **visuales aproximadas** (no son datos de la fuente; ± 10 mm):

| CBR | 2 | 3 | 4 | 5 | 7 | 10 | 15 | 20 | 30 |
|---|---|---|---|---|---|---|---|---|---|
| Espesor (mm) a 5×10⁷ ejes | 905 | 740 | 636 | 563 | 462 | 372 | 288 | 240 | 192 |
| Espesor (mm) a 10⁴ ejes | 310 | 252 | 218 | 190 | 158 | 127 | – | – | – |

- **Ecuación de las curvas: NO ENCONTRADO en el Drive.**
- **Nombre/norma del método de las curvas: NO ENCONTRADO** (el PDF no lo dice).
- No se puede programar a partir de este gráfico sin la ecuación o una tabla de la fuente original.

### d.2 Road Note 31 (TRL 1993): catálogo por clase de CBR y de tránsito

DAP-07. Alcance (p. 2): hasta 30 millones de ejes equivalentes de 8.2 t.

Tránsito (pp. 6–7): sólo vehículos de más de 3,000 kg sin carga; periodo de diseño 10–20 años. Factor de
equivalencia:

```
F = (Carga del eje en kg / 8,160)^4.5
```

Los ejes tándem y trídem se reparten como ejes sencillos. Tabla p. 7 (carga por eje en t → F TRL n = 4.5 / AASHTO
n = 4): 6.0 → 0.25 / 0.29; 7.0 → 0.50 / 0.54; 8.0 → 0.91 / 0.92; 9.0 → 1.55 / 1.48; 10.0 → 2.50 / 2.26;
11.0 → 3.83 / 3.30; 12.0 → 5.67 / 4.68.

Ejemplo p. 8 (camión 3S3: 6.0 t + tándem 21.0 t + trídem 24.0 t):
`N = (6.0/8.16)^4.5 + 2×(21.0/2/8.16)^4.5 + 3×(24.0/3/8.16)^4.5 = 9.215`. Factor camión de la flota: AASHTO 2.908
vs. TRL 3.619.

Clases de tránsito (p. 10; millones de ejes equivalentes; el límite superior pasa a la clase siguiente):

| T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 |
|---|---|---|---|---|---|---|---|
| < 0.3 | 0.3–0.7 | 0.7–1.5 | 1.5–3.0 | 3.0–6.0 | 6.0–10.0 | 10.0–17.0 | 17.0–30.0 |

Clases de subrasante (p. 15; CBR de diseño = percentil 90, es decir el valor superado por el 90 % de los ensayos;
CBR < 2 requiere mejoramiento):

| S1 | S2 | S3 | S4 | S5 | S6 |
|---|---|---|---|---|---|
| 2 | 3–4 | 5–7 | 8–14 | 15–29 | ≥ 30 |

Ejemplo p. 16: 8 CBR = 3.5, 4.6, 5.0, 5.5, 4.0, 3.5, 5.6, 2.5 → PERCENTIL 10 % = 3.2 (ojiva: 3.3) → clase S2.

Materiales (pp. 18–27): bases granulares GB1–GB3; subbase granular GS con CBR > 30; relleno seleccionado GC con
CBR > 15. p. 13: compactar los 250 mm superiores de la subrasante.

#### Carta 1 — Base granular / tratamiento superficial (DAP-07 p. 37) [imagen]

Espesores en mm, de arriba abajo: **TSD** (tratamiento superficial doble) + base granular + subbase granular
[+ relleno seleccionado]. «*» = nota 1. T7 y T8 vacías (no aplica).

| | T1 | T2 | T3 | T4 | T5 | T6 |
|---|---|---|---|---|---|---|
| S1 | 150 + 175 + 300 | 150 + 225* + 300 | 200 + 200 + 300 | 200 + 250* + 300 | 200 + 300* + 300 | 225 + 325* + 300 |
| S2 | 150 + 150 + 200 | 150 + 200 + 200 | 200 + 175 + 200 | 200 + 225* + 200 | 200 + 275* + 200 | 225 + 300* + 200 |
| S3 | 150 + 200 | 150 + 250 | 200 + 225 | 200 + 275* | 200 + 325* | 225 + 350* |
| S4 | 150 + 125 | 150 + 175 | 200 + 150 | 200 + 200 | 200 + 250 | 225 + 275 |
| S5 | 150 + 100 | 150 + 100 | 175 + 100 | 200 + 125 | 225 + 150 | 250 + 175 |
| S6 | 150 | 150 | 175 | 200 | 225 | 250 |

#### Carta 3 — Base granular / superficie semiestructural (DAP-07 p. 37) [imagen]

Espesores en mm: superficie flexible + base granular + subbase granular [+ relleno seleccionado]. T1, T2, T7 y
T8 vacías.

| | T3 | T4 | T5 | T6 |
|---|---|---|---|---|
| S1 | 50 + 175 + 200 + 300 | 50 + 175 + 250* + 300 | 50 + 175 + 300* + 300 | 50 + 200 + 325* + 300 |
| S2 | 50 + 175 + 175 + 200 | 50 + 175 + 225* + 200 | 50 + 175 + 275* + 200 | 50 + 200 + 300* + 200 |
| S3 | 50 + 175 + 225 | 50 + 175 + 275* | 50 + 175 + 325* | 50 + 200 + 350* |
| S4 | 50 + 175 + 150 | 50 + 175 + 200 | 50 + 175 + 250 | 50 + 200 + 275* |
| S5 | 50 + 150 + 100 | 50 + 175 + 125 | 50 + 175 + 150 | 50 + 200 + 175 |
| S6 | 50 + 150 | 50 + 175 | 50 + 200 | 50 + 225 |

Notas de ambas cartas (texto de la imagen, en inglés):

> «* Up to 100mm of sub-base may be substituted with selected fill provided the sub-base is not reduced to less
> than the roadbase thickness or 200mm whichever is the greater. The substitution ratio of sub-base to selected
> fill is 25mm : 32mm.»
> «A cement or lime-stabilised sub-base may also be used.»

Ejemplo de control DAP-07 p. 40 (T5 / S2): Carta 1: TSD + 200 mm GB1 + 275 mm GS + 200 mm GC; Carta 3: 50 mm
superficie flexible + 175 GB1 + 275 GS + 200 GC. Coincide con las celdas S2–T5 transcritas arriba.
Otras cartas del mismo ejemplo: Carta 2: TSD + 150 GB1 + 250 CB2 + 200 GC; Carta 4: 50 + 150 GB1 + 225 CB2 +
200 GC; Carta 7: 50 + 125 RB + 225 GS + 200 GC; Carta 8: TSD + 200 CB1/CB2 + 225 CS + 225 GC.

- **Cartas 2, 4, 5, 6, 7 y 8 (DAP-07 pp. 37–39) [imagen]: existen en el PDF pero NO se transcribieron** (bases
  estabilizadas / bituminosas). Hay que leerlas de la imagen antes de programarlas. p. 35 resume a qué
  combinación de capas corresponde cada carta.
- ⚠ DAP-07 p. 40 dice «225 cm de CS»: errata evidente por mm; transcrito tal cual.
- ⚠ Calidad: las cartas se leyeron de una imagen a 230 dpi; las celdas S2–T5 se validan con el ejemplo de la
  p. 40, el resto no tiene control independiente.

Comparación con AASHTO (DAP-07 p. 41; CBR 4.3, Mr 6,450 psi, W18 2,908,000, R 85 %, So 0.44, PSI 4.2 → 2.5):
195 mm MDC / 155 BG / 165 SBG; 90 MDC / 230 BTC / 255 SBG; 90 MDC / 155 BTA / 245 SBG.

Factores de equivalencia INVIAS (DAP-07 p. 8): FSD = (t/6.6)^4; FS = (t/8.2)^4; FTA = (t/15.0)^4; FTR = (t/23.0)^4.

---

## (e) Análisis de losas rígidas

### e.1 Rigidez de la losa y radio de rigidez relativa

MAR pp. 13–15 y p. 21 [imagen]:

```
D = E · h^3 / [ 12 · (1 − ν^2) ]
l = [ E · h^3 / ( 12 · (1 − ν^2) · k ) ]^(1/4)
```

E = módulo del concreto; h = espesor; ν = Poisson; k = módulo de reacción de la subrasante.

Modelos de fundación (MAR p. 12): Winkler `w_i = F_i / k`; sólido elástico
`w_j = F_i·(1 − νs^2) / (π · Es · r_ij)`.

Rangos típicos (MAR p. 2): losa 13 a 35 cm; base/subbase 10 a 30 cm; E del concreto 21 a 28 GPa.

### e.2 Alabeo por gradiente térmico (Bradbury)

MAR p. 18: gradiente preliminar «entre 0.055 y 0.077 °C por cada milímetro de espesor de losa». Medidos:
Arlington, losa 152 mm → 12.2 °C y 229 mm → 17.2 °C; AASHO, losa 165 mm → 10.2 °C (hacia abajo) y −4.9 °C
(hacia arriba).

MAR p. 19: `ΔTa = (ΔTtop − ΔTbottom) / 2`.

MAR p. 20:

```
Losa infinita:   σx = σy = E · αt · ΔTa / (1 − ν)
Losa finita:     σx = E · αt · ΔTa / (1 − ν^2) · (Cx + ν · Cy)      (interior)
                 σy = E · αt · ΔTa / (1 − ν^2) · (Cy + ν · Cx)
Borde:           misma expresión con el C de la dirección transversal = 0  (ver ejemplo)
```

MAR p. 21 [imagen], coeficiente de Bradbury:

```
C = 1 − 2 · cos(λ) · cosh(λ) · [ tan(λ) + tanh(λ) ] / [ sin(2λ) + sinh(2λ) ]
λ = L / ( l · √8 )
```

Gráfico «Coeficiente C de Bradbury» vs. L/l (0 a 20; máximo ≈ 1.08 cerca de L/l ≈ 9).

Ejemplo MAR pp. 23–27: ΔTtop = −10 °C; ΔTbottom = −4 °C; L = 4.5 m; ancho = 3.6 m; h = 0.2 m; E = 27 GPa;
ν = 0.15; αt = 10.8 µm/m/°C; k = 100 MPa/m; resistencia temprana 1.68 MPa (40 % de 4.2 MPa).

| Resultado | Valor |
|---|---|
| ΔTa | −3 °C |
| l | 0.655 m |
| Lx/l ; Ly/l | 6.87 ; 5.50 |
| Cx ; Cy | 1.016 ; 0.826 |
| σx centro ; σy centro | −1.020 MPa ; −0.876 MPa |
| σx borde (Cy = 0) ; σy borde (Cx = 0) | −0.909 MPa ; −0.739 MPa |
| Conclusión | 1.02 < 1.68 MPa |

Verificación: l = 0.6551 m; L/l = 6.869 y 5.496; Cx = 1.0164; Cy = 0.8247 (0.8256 si se usa L/l = 5.50
redondeado, que es lo que hace la fuente); esfuerzos −1.020, −0.875, −0.909, −0.738 MPa. Coincide dentro del
redondeo (tolerancia sugerida para pruebas: 0.002 MPa).

### e.3 Carga en la esquina

MAR pp. 42–43 (Goldbeck 1919, Older 1924), carga puntual: `σ = 3·P / h^2`.

MAR p. 44 [imagen]:

```
Westergaard (1926):  σ = (3·P / h^2) · [ 1 − ( a·√2 / l )^0.6 ]
                     δ = P / (k · l^2) · [ 1.1 − 0.88 · ( a·√2 / l ) ]
Ioannides (1985):    σ = (3·P / h^2) · [ 1 − ( c / l )^0.72 ]
                     δ = P / (k · l^2) · [ 1.205 − 0.69 · ( c / l ) ]
                     c = 1.772 · a     (lado del cuadrado equivalente)
```

P = carga; a = radio del área circular de contacto. Sección de máximo esfuerzo a `2.38·√(a·l)` de la esquina
(Westergaard); momento máximo a `1.80 · c^0.32 · l^0.59` (Ioannides).

Ejemplo MAR p. 45: h = 0.25 m; P = 44.5 kN; a = 0.15 m; E = 28 GPa; ν = 0.15; k = 27 MN/m³ → l = 1.084 m;
**σ = 1,333 kN/m²; δ = 1.301 mm** (Westergaard).

Verificación: l = 1.0841 m; σ = 1,333.4 kPa; δ = 1.3011 mm. Coincide. (Ioannides con los mismos datos:
1,359.7 kPa y 1.4525 mm — cálculo propio, la fuente no da ese resultado.)

### e.4 Carga en el interior

MAR p. 46:

```
σ = 3·(1 + ν)·P / (2·π·h^2) · [ ln( l / b ) + 0.6159 ]                    (Westergaard 1926)
b = a                                   si a ≥ 1.724·h
b = √(1.6·a^2 + h^2) − 0.675·h          si a < 1.724·h
Con ν = 0.15:  σ = 0.316 · P / h^2 · [ 4·log10( l / b ) + 1.069 ]
δ = P / (8·k·l^2) · { 1 + (1 / (2π)) · [ ln( a / (2·l) ) − 0.673 ] · (a / l)^2 }   (Westergaard 1939)
```

Ejemplo MAR p. 47 (mismos datos): b = 0.145 m; **σ = 1,027 kN/m²; δ = 0.174 mm**.

Verificación: b = 0.1451 m; σ = 1,027.0 kPa (1,026.6 con la forma log10); δ = 0.1735 mm. Coincide.

### e.5 Carga en el borde

MAR p. 48 [imagen] (Westergaard, corregido por Ioannides et al. 1985):

```
σ (círculo)     = 3·(1+ν)·P / [ π·(3+ν)·h^2 ] · [ ln( E·h^3 / (100·k·a^4) ) + 1.84 − 4ν/3 + (1−ν)/2 + 1.18·(1+2ν)·a/l ]
σ (semicírculo) = 3·(1+ν)·P / [ π·(3+ν)·h^2 ] · [ ln( E·h^3 / (100·k·a^4) ) + 3.84 − 4ν/3 + (1+2ν)·a/(2·l) ]
δ (círculo)     = √(2 + 1.2ν) · P / √(E·h^3·k) · [ 1 − (0.76 + 0.4ν)·a/l ]
δ (semicírculo) = √(2 + 1.2ν) · P / √(E·h^3·k) · [ 1 − (0.323 + 0.17ν)·a/l ]
```

Ejemplo MAR p. 49 (mismos datos, círculo): **σ = 1,997 kN/m²; δ = 0.536 mm**.

Verificación: σ = 1,997.1 kPa; δ = 0.5359 mm. Coincide. (Semicírculo: 2,357.7 kPa y 0.575 mm — cálculo propio,
la fuente no da ese resultado.)

### e.6 Contraste con elementos finitos

MAR p. 50 (KENSLABS, losa de 360 cm, carga cuadrada de 26.58 cm, 630 kPa), esfuerzo kPa / deflexión mm:

| Posición | Westergaard | KENSLABS |
|---|---|---|
| Esquina | 1,333 / 1.301 | 1,352 / 1.527 |
| Centro | 1,027 / 0.174 | 1,032 / 0.215 |
| Borde | 1,997 / 0.536 | 1,943 / 0.699 |

⚠ Los esfuerzos coinciden (≤ 3 %), las deflexiones difieren 17–30 %. Las fórmulas cerradas sirven para
esfuerzo; para deflexión declarar la limitación.

### e.7 Rueda doble → área circular equivalente

EJER p. 5 [imagen]:

```
L = √( Pd / (0.5227 · q) )
a = √[ 0.8521 · Pd / (q · π) + (Sd / π) · ( Pd / (0.5227 · q) )^(1/2) ]
```

Pd = carga de una llanta; q = presión de contacto; Sd = separación entre centros de las llantas. Sin ejemplo
resuelto en el Drive (EJER problema 6 da datos: h 250 mm, k 55 MPa/m, rueda doble 53.4 kN, Sd 355 mm, 552 kPa,
sin resultado).

### e.8 Fatiga (relación de esfuerzos)

MAR p. 53: `SR = σ / MR = σ / S'c`. MAR p. 55 [imagen]:

```
PCA (Packard y Tayabji 1984):
  SR ≥ 0.55:          Nf = 10^( 11.737 − 12.077 · SR )
  0.45 < SR < 0.55:   Nf = [ 4.2577 / (SR − 0.4325) ]^3.268
  SR ≤ 0.45:          Nf ilimitado
ACPA:
  Nf = 10^{ [ −(SR^−10.24) · log10(1 − P) / 0.0112 ]^0.217 }      (P = probabilidad de falla)
```

PLAN repite la segunda rama PCA. DAP-05 p. 18: «El procedimiento de la PCA no considera de forma directa el
efecto del alabeo»; módulo de rotura de diseño = 85 % del nominal. Sin ejemplo numérico de Nf en la fuente
(cálculo propio: SR 0.5 → 762,043; SR 0.6 → 30,960).

### e.9 Datos de ejercicio sin solución (EJER pp. 5–6)

Datos comunes: Ec = 28 GPa; ν = 0.15; Kc = 120 GPa/m; Es = 200 GPa; νs = 0.30; αt = 9.5×10⁻⁶ /°C; f = 1.5.
Diez problemas con datos y **sin resultados**; no sirven como caso de prueba.

---

## (f) Acero de refuerzo en pavimentos JRCP

Lo que sí está:

- MAR p. 6: «El acero de refuerzo no incrementa la capacidad estructural de la losa.»; «Posición del acero de
  refuerzo (h/3).»; la cuantía crece con el espaciamiento de juntas; espaciamiento óptimo estimado 12 m; FHWA
  (1990) recomienda no superar 9.0 m. MAR p. 7 (CRCP): acero en h/2.
- MAR p. 29: tracción por fricción `σ = (L/2)·γc·f` (ver a.4), que es la fuerza que el acero debe resistir.
- MAR p. 30: **Factor de fricción F**, AASHTO 1993 (Parte II – Tabla 2.8), «como parte del diseño de pavimentos
  de concreto reforzados y con juntas»:

| Material bajo la losa | F |
|---|---|
| Tratamiento superficial | 2.2 |
| Estabilización con cal | 1.8 |
| Estabilización con asfalto | 1.8 |
| Estabilización con cemento | 1.8 |
| Grava de río | 1.5 |
| Piedra triturada | 1.5 |
| Arenisca | 1.2 |
| Subrasante natural | 0.9 |

- MAR p. 30: coeficiente de fricción NCHRP 1-37A (bajo / medio / alto): suelo fino 0.5 / 1.1 / 2.0; arena*
  0.5 / 0.8 / 1.0; agregado 0.5 / 2.5 / 4.0; arcilla estabilizada con cal* 3.0 / 4.1 / 5.3; base tratada con
  asfalto 2.5 / 7.5 / 15; base tratada con cemento 3.5 / 8.9 / 13; suelo cemento 6.0 / 7.9 / 23; cenizas
  volantes–cal–cemento 3.0 / 8.5 / 20; ídem sin curar* > 36. (* no calibrado.)

Lo que falta:

- **Fórmula del acero longitudinal/transversal de JRCP (cuantía o área en función de L, F y esfuerzo de trabajo):
  NO ENCONTRADO** como fórmula de refuerzo distribuido. La única expresión de acero por fricción en el Drive es
  la de barras de amarre (c.1), que la fuente presenta sólo para juntas longitudinales.
- **Esfuerzo de trabajo del acero para malla / refuerzo distribuido: NO ENCONTRADO** (sólo fr de barras de
  amarre, c.3 y c.4).
- **Tabla de mallas electrosoldadas, separación y diámetros de refuerzo JRCP: NO ENCONTRADO.**
- **Ejemplo resuelto de acero JRCP: NO ENCONTRADO.**
- **Diseño de acero CRCP: NO ENCONTRADO.**

---

## Extra (fuera de (a)–(f)): factor de distribución por carril

La ficha anterior lo listaba como faltante. RIG-EA, Tabla 5 «Factor de distribución por carril» (memoria de
proyecto, sin cita de página de la guía):

| Carriles por dirección | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| LD | 1.00 | 0.80 – 1.00 | 0.60 – 0.80 | 0.50 – 0.75 |

RIG-EA, Tabla 9, resistencia a flexión recomendada (ICPC): > 300 camiones/día 4.5 MPa; 150–300 → 4.2; 25–150 →
4.0; < 25 → 3.8. Espesores adoptados en ese proyecto: losa 22–26 cm, base 20–25 cm.

---

## Resumen: qué se puede programar y qué falta

| Tema | Estado | Fuente |
|---|---|---|
| (a) Separación de juntas transversales (rangos, 4.5 m FHWA, L/l < 5, JRCP ≤ 9 m) | Suficiente | MAR pp. 4, 6, 39 |
| (a) Abertura de junta ΔL y longitud por abertura | Suficiente, con ejemplo | MAR pp. 37–40 |
| (a) Tracción por fricción | Suficiente, con ejemplo | MAR pp. 29–31 |
| (a) Separación de juntas longitudinales (valor numérico) | NO ENCONTRADO | — |
| (a) Relación largo/ancho (límite numérico) | NO ENCONTRADO (sólo recomendación cualitativa en RIG-EA) | — |
| (a) Reservorio / factor de forma del sello | NO ENCONTRADO | — |
| (b) Tabla de dovelas PCA 1975 y separación 30 cm | Suficiente | MAR p. 66 |
| (b) Esfuerzo portante (Friberg) y acción de grupo | Suficiente, con ejemplos | MAR pp. 62–65 |
| (b) Regla de cuándo exigir pasadores | NO ENCONTRADO | — |
| (c) Ar por fricción, adherencia, tablas FHWA e INVIAS | Suficiente, con ejemplo | MAR pp. 32–36 |
| (c) Ábacos AASHTO Parte II 3.4.2 | NO ENCONTRADO | — |
| (d) Curvas CBR | Sólo gráfico; ecuación y método NO ENCONTRADO | CBR-26 p. 1 |
| (d) Road Note 31, cartas 1 y 3 (bases granulares) | Suficiente (leído de imagen; un punto de control) | DAP-07 pp. 7–16, 37, 40 |
| (d) Road Note 31, cartas 2 y 4–8 | En el PDF como imagen, sin transcribir | DAP-07 pp. 37–39 |
| (e) Radio de rigidez, Bradbury, Westergaard/Ioannides esquina–interior–borde | Suficiente, con ejemplos verificados | MAR pp. 19–27, 42–50 |
| (e) Rueda doble equivalente | Fórmula sí, ejemplo no | EJER p. 5 |
| (e) Fatiga PCA / ACPA | Fórmula sí, ejemplo no | MAR pp. 53–55 |
| (f) Acero JRCP (fórmula, esfuerzo de trabajo, mallas, ejemplo) | NO ENCONTRADO (sólo criterios cualitativos y tabla F) | MAR pp. 6, 30 |

Notas de calidad de la fuente:

1. MAR es material de clase (láminas), no la norma original; cita a Huang, FHWA, PCA e INVIAS pero no se pudo
   contrastar con esos originales porque no están en el Drive.
2. MAR p. 62: errata β² en la segunda forma de σb (usar σb = Kc·y0).
3. MAR p. 38: el texto extraído del PDF pierde los paréntesis de ΔL; la imagen y el ejemplo confirman
   `c·L·(αt·ΔT + ε)`.
4. MAR p. 26: Cy = 0.826 sale de L/l redondeado a 5.50.
5. fr de barras de amarre: 0.75·fy (FHWA) vs. 0.67·fy (INVIAS).
6. SCZ, RIG-EA y PLAN son documentos de proyecto: sus números son valores adoptados, no criterios.
7. Las fórmulas en plg/psi (ACI fb, ejemplo de grupo de dovelas) deben convertirse con cuidado: `fb = [(4 − d)/3]·f'c`
   exige d en pulgadas.
