# Extracción de contenido de diseño: galerías filtrantes (CEPIS/OPS)

Propósito: base para especificar el módulo de diseño de galerías filtrantes. Todo lo que sigue está
transcrito de las fuentes. Donde algo se recalculó o se interpretó, se indica como **[recálculo]** o
**[interpretación]**. No se corrigió ninguna fórmula ni coeficiente: las discrepancias se señalan en
el §11.

Convención de páginas: "p. N" es el número **impreso** en el pie de página. En M1 el PDF va una
página adelantado (página impresa N = página N+1 del PDF). En M2 y G3, la página del PDF coincide
con la impresa.

## 0. Documentos identificados (según la portada)

| Clave | Título exacto (portada) | Código | Año / lugar | Editor | Págs. |
|---|---|---|---|---|---|
| **M1** | "Manual de Diseño de Galerías Filtrantes" | **OPS/CEPIS/02.61** – UNATSABAR | Lima, 2002 | Centro Panamericano de Ingeniería Sanitaria y Ciencias del Ambiente (CEPIS), División de Salud y Ambiente, OPS/OMS. Unidad de Apoyo Técnico para el Saneamiento Básico del Área Rural (UNATSABAR). Auspicio: Agencia Suiza para el Desarrollo y la Cooperación (COSUDE) | 84 |
| **M2** | "Guía de diseño para galerías filtrantes para pequeñas localidades" | **OPS/CEPIS/03.78** – UNATSABAR | Lima, 2003 | CEPIS, Área de Desarrollo Sostenible y Salud Ambiental, OPS/OMS. UNATSABAR (auspicio COSUDE, según el prefacio) | 19 |
| **G3** | "Galerías filtrantes: pequeños sistemas" — Hojas de Divulgación Técnica | **HDT – N° 91**, ISSN 1018-5119 | Diciembre 2003 (Lima) | CEPIS/OPS – UNATSABAR | 6 |
| **M3** | "Galerías filtrantes: usos y clases" — Hojas de Divulgación Técnica | **HDT – N° 90**, ISSN 1018-5119 | Setiembre 2003 | CEPIS/OPS – UNATSABAR | 6 (solo contexto) |

Relación entre documentos:
- **M1** es la fuente completa: teoría, fórmulas, criterios, ejemplos (Anexos II y III), tablas
  (Anexo I) y ábaco (Anexo IV).
- **M2** es la versión normativa resumida ("Normalizar el proceso de cálculo…", p. 4). Repite las
  fórmulas de caudal de M1 y agrega criterios propios: ancho de zanja, n de Manning, velocidad
  máxima de 3,0 m/s, diámetro mínimo de 150 mm y cámaras de inspección. En varios valores
  contradice a M1 (ver §11).
- **G3** resume el capítulo 9 de M1 (componentes) casi textual.
- **M3** reproduce los §6.1 a 6.3 de M1 (usos y clasificación). No aporta fórmulas.

---

## 1. Clasificación y fórmulas de rendimiento

### 1.1 Clasificación según características constructivas (M1 §6.3.1, p. 14-15; M3 §2.3.1)

| Tipo | Descripción y datos numéricos impresos |
|---|---|
| a) Galerías propiamente dichas | Excavación horizontal (socavón) con emboquillado. La parte inferior queda en la zona saturada y la superior en la zona húmeda. Sección usual **1,80 × 0,80 m**. Pendiente del piso **entre 1 y 10 por mil**. Pozos de ventilación **cada 40 o 100 m** |
| b) Zanjas o trincheras | Excavación a cielo abierto. Se usan cuando el agua está muy próxima a la superficie. Profundidad que **normalmente no excede 6 m**. Expuestas a algas, erosión, vegetación y contaminación |
| c) Drenes | Tubería perforada o ranurada en una perforación horizontal o en el fondo de una zanja, cubierta con material seleccionado. Relleno con material de excavación y sello superficial. Diámetros **normalmente mayores a 200 mm**. Pendientes **entre 1 y 5 por mil**. Buzones de reunión según la longitud y el número de drenes |
| d) Captaciones mixtas | Pozos radiales: pozo vertical con uno o más ramales. Si un ramal mide más de 50 m, conviene poner pozos de ventilación y de extracción **cada 50 m** |

### 1.2 Clasificación según el acuífero (M1 §6.3.2, p. 15-20)

- Patrón de flujo: (a) líneas de flujo horizontales con equipotenciales verticales, en galerías
  que comprometen todo el espesor (zanja, trinchera, socavón), Fig. 6.1; (b) líneas de flujo
  radiales con equipotenciales cilíndricas, en acuíferos profundos con dren superficial, Fig. 6.2.
- Régimen: equilibrio o desequilibrio. **Las fórmulas del manual son solo para equilibrio**
  (p. 17): "las galerías para abastecimiento de agua deben ser diseñadas para trabajar bajo
  condición de equilibrio".
- Casos que resultan (p. 17-20; M2 §4.2 a 4.4):
  - **A. Galerías que comprometen todo el espesor del acuífero.** Acuífero de poco espesor, con la
    galería apoyada en el estrato impermeable.
    - A1. Acuífero con escurrimiento propio (Fig. 6.3): alimentación por una cara o por ambas caras.
    - A2. Acuífero con recarga superficial (Fig. 6.4, 6.13): galería en la ribera, a distancia D
      de la fuente.
  - **B. Galerías que comprometen la parte superior del acuífero.** Acuífero profundo y de gran
    potencia, alimentado por ambos lados. Criterio: "la relación profundidad al estrato
    impermeable versus profundidad al dren es **mayor a 10**" (p. 25).
    - B1. Acuífero con escurrimiento propio (Fig. 6.5, 6.14), con un dren o con drenes paralelos
      (Hooghoudt, Fig. 6.15).
    - B2. Acuífero con recarga superficial (Fig. 6.6, 6.16): ribera, R = D.
  - **C. Galerías en acuíferos con recarga superficial, bajo el lecho** de ríos, lagos o lagunas.
    No hay abatimiento de la napa.
    - C1. Acuífero de gran espesor: b/z **≥ 10** (Fig. 6.17, recuadro "b/z ≥ 10").
    - C2. Acuífero de poco espesor: b/z **< 10** (Fig. 6.18, recuadro "b/z < 10").
    - C3. Moody-Ribbens: acuífero con "esporádica recarga superficial" o con abatimiento del nivel
      de agua (Fig. 6.19).

Los documentos **no** tratan los acuíferos confinados (artesianos). Solo se mencionan en §4.1,
p. 9-10, donde se indica que el acuífero freático "resulta ser de mayor interés" para galerías.
Tampoco usan la terminología "penetración total/parcial": usan "compromete todo el espesor" y
"compromete la parte superior".

### 1.3 Simbología (M1 §6.4, p. 20-21; M2 §4.1, p. 5)

| Símbolo | Significado | Unidad impresa |
|---|---|---|
| kf | Conductividad hidráulica o permeabilidad | m/s |
| H | Profundidad (espesor) del acuífero | m |
| T | Transmisividad = kf·H | m²/s |
| Hb | Espesor dinámico en el punto de observación (solo M1) | m |
| Hd | Espesor dinámico del acuífero en la galería | m |
| i | Pendiente dinámica del acuífero | m/m |
| S | Porosidad efectiva | adim. |
| R | Radio de influencia del abatimiento | m |
| L | Distancia entre la galería y el pozo de observación (M1). En los ejemplos, L es la longitud de la galería | m |
| D | Distancia entre la galería y el punto de recarga | m |
| r | Radio del dren | m |
| t | Tiempo de extracción | s |
| s | Abatimiento de la napa a la altura de la galería | m |
| a | Mínimo tirante de agua sobre el lecho del curso o cuerpo de agua | m |
| b | Profundidad del estrato impermeable con respecto al dren | m |
| z | Profundidad del dren con respecto al fondo del curso o cuerpo de agua | m |
| pd | Carga de la columna de agua sobre el dren | m |
| q | Caudal unitario por longitud de dren | m³/s-m |
| q' | Caudal unitario por área superficial | m³/s-m² |
| Cc | Coeficiente de contracción (solo M2) | adim. |
| Dd | Separación entre drenes (Hooghoudt) | m |
| d | Profundidad equivalente (Hooghoudt) | m |

Relación usada en los ejemplos: **Hd = H − s** (Ej. 1: H = 8, s = 2, Hd = 6). El texto lo dice en
p. 22: "abatimiento 's' (H – Hd)". El caudal total es **Q = q · L** (L = longitud de galería).

### 1.4 Caso A: todo el espesor (M1 §6.4.1, p. 21-25; M2 §4.2, p. 5-7)

Todas estas fórmulas fueron verificadas contra la imagen de la página.

| # | Situación | Fórmula impresa | Pág. |
|---|---|---|---|
| A0 | "Ecuación general… de Dupuit" | q = (H² – Hd²) · kf / R | M1 p. 22 |
| A1-max | Escurrimiento propio, **máximo** caudal extraíble, zanja abastecida por ambas caras con el máximo abatimiento | q = H · kf · i | M1 p. 22 |
| A1-1c | Escurrimiento propio, **una cara** (Fig. 6.9) | q = (H² – Hd²) · kf / (2 · R) | M1 p. 22; M2 p. 5 |
| A1-2c | Escurrimiento propio, **ambas caras** (Fig. 6.10) | q = (H² – Hd²) · kf / R | M1 p. 22; M2 p. 6 |
| A1-Ha | Nivel dinámico aguas arriba a una distancia L, dren alimentado por un lado (Fig. 6.11) | Ha = [Hd² + (2 · q · L) / kf]^0.5 | M1 p. 23 |
| A1-R | Radio de influencia, de la ecuación de una cara | R = (H² – Hd²) · kf / (2 · q) | M1 p. 24 |
| A1-Weber | Radio de influencia, "teorema de Weber". Válido solo si se conoce el tiempo en que se logra el equilibrio | R = 3 · [kf · t · s / S]^0.5 | M1 p. 24 |
| A1-Yo | Altura de escurrimiento aguas abajo cuando el caudal extraído es menor que el suministrado (Fig. 6.12) | Yo = (qa – qb) / (kf · i), donde qa = caudal unitario suministrado por el acuífero y qb = caudal unitario extraído [m³/s-m] | M1 p. 24 |
| A2 | Recarga superficial, galería adyacente a la fuente a distancia D (Fig. 6.13; D se mide desde la orilla hasta la galería) | q = (H² – Hd²) · kf / (2 · D) | M1 p. 24; M2 p. 6 |

Condición de aplicabilidad (p. 22): el caudal extraído por unidad de longitud debe ser menor al
caudal unitario que suministra el acuífero.

Nota para la app: la fórmula actual `q = K·(H² − h²)/R` (dos caras) × L corresponde a **A1-2c**.
M1 y M2 también traen la fórmula de una cara (÷2R), la de máximo (H·kf·i), la de ribera (÷2D) y la
de R por Weber.

### 1.5 Caso B: parte superior del acuífero (M1 §6.4.2, p. 25-27; M2 §4.3, p. 7-8)

**B1. Escurrimiento propio, un dren** (Fig. 6.14, M1 p. 25-26):

```
q = π · kf · s / [Ln (R / r)]
R = [q · s / (π · kf)]^0.5 / i
q = π · kf · s / { Ln ( [q · s / (π · kf)]^0.5 / (r · i) ) }   (implícita)
```

- Se resuelve "por aproximaciones sucesivas" (iteración de punto fijo; ver el Ej. 3 en el §9).
- "El caudal máximo… se obtiene cuando el abatimiento 's' alcanza la parte superior del dren"
  (p. 26).
- Hay ambigüedad tipográfica en la p. 25: ver el §11. La forma que cuadra con el Ej. 3 es
  Ln{ [q·s/(π·kf)]^0.5 / (r·i) }, tal como está impresa en la p. 65.

**B1-H. Drenes paralelos: ecuación de Hooghoudt** (Fig. 6.15, M1 p. 26; M2 p. 8):

```
q' = (8 · kf · d · s + 4 · kf · s²) / Dd²          [m³/s por m² de superficie]
d  = Dd / [8 · (Fh + Fr)]
Fh = (Dd – Hd · √2)² / (8 · Hd · Dd)
Fr = Ln [Hd / (√2 · r)] / π
```

- Variables: d = profundidad equivalente; Dd = separación entre drenes (m). Hd es, en la
  Fig. 6.15, la distancia del dren al estrato impermeable. En el ejemplo vale H − s = 15 − 2 = 13.
- Regla impresa: "Para relaciones de 'Dd/Hd' menores a 3,18, … Fh y Fr se debe calcular para una
  profundidad (Hd) igual a Dd/3,18" (M1 p. 26; M2 p. 8).
- Tabla 1 del Anexo I: valores de d para r = 0,1 m. Está transcrita en el §1.7.
- Caudal total: "igual al área definida por el espaciamiento entre drenes y la longitud del
  mismo", es decir **Q = q' · Dd · L_dren** (Ej. 3: 50 m × 10 m).

**B2. Recarga superficial** (Fig. 6.16, M1 p. 27; M2 p. 8). Es igual a B1, con R = D (distancia
a la fuente de recarga):

```
q = π · kf · s / [Ln (D / r)]
```

### 1.6 Caso C: bajo el lecho, con recarga superficial (M1 §6.4.3, p. 28-30; M2 §4.4, p. 9-10)

| # | Situación | Fórmula impresa | Pág. |
|---|---|---|---|
| C1-t | Gran espesor (b/z ≥ 10), **teórica** | q = 2 · π · kf · (z + a) / [Ln (2 · z / r)] | M1 p. 28; M2 p. 9 |
| C1-p | Gran espesor, **práctica** ("régimen de sedimentación") | q = 2 · π · kf · (z + a) / [4 · Ln (1.1 · z / r)] | M1 p. 28; M2 p. 9 |
| C2-t | Poco espesor (b/z < 10), teórica ("método de las imágenes") | q = 2 · π · kf · (z + a) / [Ln {(2 · z · (z + b)) / (r · b)}] | M1 p. 28; M2 p. 10 |
| C2-p | Poco espesor, práctica | q = 2 · π · kf · (z + a) / [4 · Ln {(1.1 · z · (z + b)) / (r · b)}] | M1 p. 28; M2 p. 10 |

Justificación de la ecuación práctica (p. 28): estas galerías "inicialmente producen el doble de
agua que las galerías situadas adyacentes al cuerpo de agua, pero después de un tiempo son
afectadas por el régimen de sedimentación… se recomienda aplicar la ecuación deducida…". En la
p. 69 se agrega: "Las ecuaciones racionales… son reales bajo condiciones de aguas limpias y por
ello es más conveniente emplear las fórmulas empíricas".

**C3. Moody-Ribbens** (Fig. 6.19, M1 p. 29-30; M2 p. 10). Se aplica "para una relación espesor
dinámico sobre el dren (pd) y profundidad del acuífero (H), menor al 110%" (p. 29). En la p. 69 se
dice "menor al 10%" (ver §11).

```
Forma completa (tal como está impresa; los paréntesis vienen desbalanceados):
q = 2·kf·pd / { [4·kf·t/(π·H·S)]^0.5 · exp(-r²·S/(4·T·t)] + r/H · erf[r²·s/(4·T·t)]^0.5
               - 2/π · ln[exp(π·r/(2·H)) - exp(-π·r/(2·H))] }
Forma compacta:
q = 2·kf·pd / { A^0.5·exp(-B) + r/H·erf[B]^0.5 - 2/π·ln[exp(C) - exp(-C)] }
A = 4·kf·t/(π·H·S);   B = r²·S/(4·T·t);   C = π·r/(2·H);   T = kf·H
erf(x) = 2·π^0.5 ∫0^x e^(-x²) dx     ← impreso así (ver §11)
Simplificada (el término r/H·erf[B]^0.5 "es pequeño"):
q = 2·kf·pd / { A^0.5·exp(-B) - 2/π·ln[exp(C) - exp(-C)] }
```

En el Ej. 5 (bajo el lecho, sin abatimiento) se toma **t = 1 s** y **pd = z + a**.

### 1.7 Factores geométricos: tabla de profundidad equivalente de Hooghoudt

Fuente: M1 Anexo I, Tabla 1, p. 59-60 (= M2 Anexo 1, p. 18-19). Título: "Valores par[a] la
profundidad equivalente de Hooghoudt (r = 0.1m, Hd y Dd expresados en metros)". Columnas = **Dd**
(m), filas = **Hd** (m), valor = d (m). En el original, una línea vertical bajo la última celda de
una columna indica que el valor continúa hasta la fila ∞. Aquí se representa con "↓". Verificado
contra la imagen.

Parte 1 (p. 59):

| Hd \ Dd | 5 | 7.5 | 10 | 15 | 20 | 25 | 30 | 35 | 40 | 45 | 50 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 0.50 | 0.47 | 0.48 | 0.49 | 0.49 | 0.49 | 0.50 | 0.50 | – | – | – | – |
| 0.75 | 0.60 | 0.65 | 0.69 | 0.71 | 0.73 | 0.74 | 0.75 | 0.75 | 0.75 | 0.76 | 0.76 |
| 1.00 | 0.67 | 0.75 | 0.80 | 0.86 | 0.89 | 0.91 | 0.93 | 0.94 | 0.96 | 0.96 | 0.96 |
| 1.25 | 0.70 | 0.85 | 0.89 | 1.00 | 1.05 | 1.09 | 1.12 | 1.13 | 1.14 | 1.14 | 1.15 |
| 1.50 | ↓ | 0.88 | 0.97 | 1.11 | 1.19 | 1.25 | 1.28 | 1.31 | 1.34 | 1.35 | 1.36 |
| 1.75 | | 0.91 | 1.02 | 1.20 | 1.30 | 1.39 | 1.45 | 1.49 | 1.52 | 1.55 | 1.57 |
| 2.00 | | ↓ | 1.08 | 1.28 | 1.41 | 1.50 | 1.57 | 1.62 | 1.66 | 1.7 | 1.72 |
| 2.25 | | | 1.13 | 1.34 | 1.50 | 1.69 | 1.69 | 1.76 | 1.81 | 1.84 | 1.86 |
| 2.50 | | | ↓ | 1.38 | 1.57 | 1.69 | 1.79 | 1.87 | 1.94 | 1.99 | 2.02 |
| 2.75 | | | | 1.42 | 1.63 | 1.76 | 1.88 | 1.98 | 2.05 | 2.12 | 2.18 |
| 3.00 | | | | 1.45 | 1.67 | 1.83 | 1.97 | 2.08 | 2.16 | 2.23 | 2.29 |
| 3.25 | | | | 1.48 | 1.71 | 1.88 | 2.04 | 2.16 | 2.26 | 2.35 | 2.42 |
| 3.50 | | | | 1.50 | 1.75 | 1.93 | 2.11 | 2.24 | 2.35 | 2.45 | 2.54 |
| 3.75 | | | | 1.52 | 1.78 | 1.97 | 2.17 | 2.31 | 2.44 | 2.54 | 2.64 |
| 4.00 | | | | ↓ | 1.81 | 2.02 | 2.22 | 2.37 | 2.51 | 2.62 | 2.71 |
| 4.50 | | | | | 1.85 | 2.08 | 2.31 | 2.50 | 2.63 | 2.76 | 2.87 |
| 5.00 | | | | | 1.88 | 2.15 | 2.38 | 2.58 | 2.75 | 2.89 | 3.02 |
| 5.50 | | | | | ↓ | 2.20 | 2.43 | 2.65 | 2.84 | 3.00 | 3.15 |
| 6.00 | | | | | | ↓ | 2.48 | 2.70 | 2.92 | 3.09 | 3.26 |
| 7.00 | | | | | | | 2.54 | 2.81 | 3.03 | 3.24 | 3.43 |
| 8.00 | | | | | | | 2.57 | 2.85 | 3.13 | 3.35 | 3.56 |
| 9.00 | | | | | | | ↓ | 2.89 | 3.18 | 3.43 | 3.66 |
| 10.00 | | | | | | | | ↓ | 3.23 | 3.48 | 3.74 |
| ∞ | 0.71 | 0.93 | 1.14 | 1.53 | 1.89 | 2.24 | 2.58 | 2.91 | 3.24 | 3.56 | 3.88 |

Parte 2, "Tabla 1. (Continuación)" (p. 60):

| Hd \ Dd | 50 | 75 | 80 | 85 | 90 | 100 | 150 | 200 | 250 |
|---|---|---|---|---|---|---|---|---|---|
| 0.50 | 0.50 | – | – | – | – | – | – | – | – |
| 1.00 | 0.96 | 0.97 | 0.97 | 0.97 | 0.98 | 0.98 | 0.99 | 0.99 | 0.99 |
| 2.00 | 1.72 | 1.80 | 1.82 | 1.82 | 1.83 | 1.85 | **1.00** | 1.92 | 1.94 |
| 3.00 | 2.29 | 2.49 | 2.52 | 2.54 | 2.56 | 2.60 | 2.72 | **2.70** | 2.83 |
| 4.00 | 2.71 | 3.04 | 3.08 | 3.12 | 3.16 | 3.24 | 3.46 | 3.58 | 3.66 |
| 5.00 | 3.02 | 3.49 | 3.55 | 3.61 | 3.67 | 3.78 | 4.12 | 4.31 | 4.43 |
| 6.00 | 3.23 | 3.85 | 3.93 | 4.00 | 4.08 | 4.23 | 4.70 | 4.97 | 5.15 |
| 7.00 | 3.43 | 4.14 | 4.23 | 4.33 | 4.42 | 4.62 | 5.22 | 5.57 | 5.81 |
| 8.00 | 3.56 | 4.38 | 4.49 | 4.61 | 4.72 | 4.95 | 5.68 | 6.13 | 6.43 |
| 9.00 | 3.66 | 4.57 | 4.70 | 4.82 | 4.95 | 5.23 | 6.09 | 6.63 | 7.00 |
| 10.00 | 3.74 | 4.74 | 4.89 | 5.04 | 5.18 | 5.47 | 6.45 | 7.09 | 7.53 |
| 12.50 | ↓ | 5.02 | 5.20 | 5.38 | 5.56 | 5.92 | 7.20 | 8.06 | 8.68 |
| 15.00 | | 5.20 | 5.40 | 5.60 | 5.80 | 6.25 | 7.77 | 8.84 | 9.64 |
| 17.50 | | 5.30 | 5.53 | 5.76 | 5.99 | 6.44 | 8.20 | 9.47 | 10.4 |
| 20.00 | | ↓ | 5.62 | 5.87 | 6.12 | 6.60 | 8.54 | 9.97 | 11.1 |
| 25.00 | | | 5.74 | 5.96 | 6.20 | 6.79 | 8.99 | 10.70 | 12.1 |
| 30.00 | | | ↓ | ↓ | ↓ | ↓ | 9.27 | 11.30 | 12.9 |
| 35.00 | | | | | | | 9.44 | 11.60 | 13.4 |
| 40.00 | | | | | | | ↓ | 11.80 | 13.8 |
| 45.00 | | | | | | | | 12.00 | 13.8 |
| 50.00 | | | | | | | | 12.10 | 14.3 |
| 60.00 | | | | | | | | ↓ | 14.6 |
| ∞ | 3.88 | 5.38 | 5.76 | 6.00 | 6.26 | 6.82 | 9.53 | 12.20 | 14.7 |

**[recálculo]** Con las fórmulas d/Fh/Fr del manual y el tope Hd = Dd/3,18, la tabla se reproduce
con una diferencia de 1 a 2 % (por ejemplo, Dd = 10, Hd = ∞: 1,126 frente a 1,14; Dd = 250,
Hd = ∞: 14,64 frente a 14,7). Hay celdas sospechosas, marcadas en negrita y listadas en el §11.
**Recomendación de spec:** calcular d con la fórmula y usar la tabla solo como verificación.

El "factor geométrico A" del ábaco (Anexo IV) **no** corresponde al caudal de la galería. Sirve
solo para el ensayo de Kirkham de conductividad hidráulica (ver §2.3).

---

## 2. Conductividad hidráulica y parámetros del acuífero

### 2.1 Definiciones (M1 §4.2, p. 10-12)

- Porosidad: ejemplo 160 cm³ / 500 cm³ = 0,32. Rendimiento específico (porosidad efectiva)
  "generalmente… entre el 10 y el 30 por ciento". Ejemplo: retención 0,12 y rendimiento 0,20
  (p. 10).
- Ley de Darcy: **V = kf · (h1 – h2) / l**, con V en m/d, kf en m/d, h en m y l en m (p. 11).
  También V = kf · i (p. 12).
- Transmisividad: **T = kf · ha** (T en m²/d, kf en m/d, ha = espesor del acuífero en m) (p. 11).
  En §6.4 aparece en m²/s como T = kf·H.
- Coeficiente de almacenamiento: "Su valor varía de 10⁻⁵ a 10⁻³". El ejemplo usa S = 0,01, valor
  que cae fuera de ese rango (ver §11) (p. 12).
- Caudal específico de pozo: **q = Q/s** (m³/d-m) (p. 12).
- Gradiente: **i = (h1 – h2)/l** (p. 12).
- Conductividad vertical "varias veces menor" que la horizontal (p. 11).

### 2.2 Valores típicos: Cuadro 7.1 (M1 p. 31, verificado contra la imagen)

| Permeabilidad (m/día) | 10⁻⁶ a 10⁻⁴ | 10⁻⁴ a 10⁻² | 10⁻² a 1 | 1 a 10^2.5 | 10^2.5 a 10⁵ |
|---|---|---|---|---|---|
| Calificación | Impermeable | Poco permeable | Algo permeable | Permeable | Muy permeable |
| Calificación del acuífero | Acuícludo | Acuitardo | Acuífero pobre | Acuífero de regular a bueno | Acuífero excelente |
| Tipo de material | Arcilla compacta, Pizarra, Granito | Limo arenosa, Limo, Arcilla limosa | Arena fina, Arena limosa, Caliza fracturada | Arena limpia, Grava y arena, Arena fina | Grava limpia |

Los documentos no traen otras tablas de valores típicos de kf, S o i. Los ejemplos usan
kf = 0,0005 m/s (= 43,2 m/d), kf = 0,0006 m/s y S = 0,30 ("porosidad del 30 %").

### 2.3 Métodos de obtención (M1 cap. 7, p. 30-38; Anexo III, p. 72-81)

Criterios de elección (p. 31):
- Acuífero con escurrimiento propio: bombeo en acuífero libre con pozos de observación.
- Galería en márgenes de un cuerpo de agua: método de acuífero libre con recarga superficial.
- Galería bajo un curso o cuerpo de agua, donde no se puede hacer prueba de bombeo: ensayos de
  laboratorio de muestras tomadas en varios puntos y profundidades, adoptando el **promedio**.
- Comunidades pequeñas: muchas veces solo se justifican ensayos de laboratorio, para un diseño
  preliminar.

Pruebas de bombeo (p. 31-33):
- Un pozo de bombeo que penetra todo el estrato permeable y **no menos de dos** pozos de
  observación de **50 a 100 mm** de diámetro.
- Si el pozo no alcanza el impermeable, prolongarlo **1 a 2 m** por debajo del nivel previsto
  para la galería.
- Pozos de observación a una distancia **≥ 2 veces** la penetración del pozo de bombeo.
- La bomba debe abatir el nivel **al menos unos 15 cm**.
- Hacer la prueba a dos caudales. La prueba puede durar **hasta 30 h**.
- Variante con galería piloto: pozo horizontal de **≥ 2 m** de largo y 100 mm, con tubería
  ranurada de 50 mm y empaque de grava. El pozo de observación va a unos **2 m** del punto medio
  del dren, en dirección perpendicular. Colector de 100 mm con el fondo cerrado.

Fórmulas (todas verificadas contra la imagen):

| Método | Fórmula impresa | Variables y unidades impresas | Pág. |
|---|---|---|---|
| Acuífero libre con pozos de observación (Thiem/Dupuit) | kf = Q · ln(R/r) / [π · (Ha² – Hb²)] | kf m/s; Q m³/s; R = distancia al pozo de observación más lejano; r = al más cercano (m); Ha = carga en el punto **más lejano**; Hb = en el **más cercano** (m) | M1 p. 33 |
| Acuífero libre con recarga superficial (imágenes) | kf = Q · Ln(r'/r) / (2 · π · H · (H – Ha)) | r' = distancia del pozo espejo al pozo de observación; r = distancia del pozo de bombeo al de observación; H = espesor medio; Ha = carga en el punto de observación | M1 p. 34-35 |
| Pozo con carga de agua ("Tubo Abierto"), ecuación racional | kf = r · Ln[(ho + r/2)/(h1 + r/2)] / (2 · Δt) | kf m/s; r = radio del pozo (m); ho, h1 = columna sobre el nivel estático al inicio y al final (m); Δt en s | M1 p. 36 |
| Pozo con carga, "otra ecuación" | kf = 2 · r · Δh / (2 · ho · Δt) | Δh = abatimiento durante la observación (m). En el ejemplo se usa r·Δh/(2·h·Δt) (ver §11) | M1 p. 36 |
| Recuperación en tubo piezométrico (Kirkham) | kf = π · r² · Ln(h1/h2) / [A · (t2 – t1)] | kf cm/s; r cm; h1, h2 cm; t s; A = factor geométrico | M1 p. 38 |
| Factor A, aproximación 1 | A = π · (2 · √2 · r + H/√2 – 1) | r 1,25-5,0 cm; H = profundidad de cavidad 2,5-10 cm | M1 p. 38 |
| Factor A, aproximación 2 | A = –(0,0005 · r + 0,003) · H² + (0,15 · r + 1,6) · H + 6,5 · r + 5,4 | r 1,5-6,0 cm; H 5-100 cm | M1 p. 38 |
| Galería piloto (solo aparece en el Anexo III) | kf = 2 · Q · X / [L · (ha² – hd²)] | Q = caudal máximo extraíble; X = distancia al pozo de observación; L = longitud del dren; ha = columna mínima en el pozo de observación; hd = columna sobre el dren | M1 p. 78 |

Tubo piezométrico (p. 37): tubo de 2,5 a 5 cm hincado 1 a 2 m bajo la probable galería. Se levanta
5 a 20 cm para formar la cavidad. En terreno poco consolidado se rellena la cavidad con grava o
rejilla.

**Ábaco del factor A** (Anexo IV, Fig. 1, p. 83). Eje Y: "Profundidad de la cavidad" (cm, 0-110).
Eje X: "Factor geométrico A" (0-240). Curvas para radio r = 1,0; 1,5; 2,0; 2,5; 3,0; 4,0; 5,0 y
6,0 cm, trazadas entre H ≈ 5 cm y H = 100 cm. Lectura aproximada de los extremos, **solo
indicativa** porque es una lectura gráfica:

| r (cm) | 1,0 | 1,5 | 2,0 | 2,5 | 3,0 | 4,0 | 5,0 | 6,0 |
|---|---|---|---|---|---|---|---|---|
| A en H ≈ 5 cm | ≈19 | ≈25 | ≈28 | ≈31 | ≈35 | ≈41 | ≈47 | ≈52 |
| A en H = 100 cm | ≈141 | ≈160 | ≈171 | ≈182 | ≈190 | ≈208 | ≈222 | ≈238 |

Spec: usar la aproximación 2 dentro de su rango. **[recálculo]** Con r = 6 y H = 100 da 234,4
(ábaco ≈ 238). Con r = 2,5 y H = 7,5 da 36,2; el texto lee 36,5 en el ábaco.

---

## 3. Conducto colector / tubería

| Criterio | M1 (2002) | M2 (2003, normativa) | G3 (2003) |
|---|---|---|---|
| Diámetro mínimo | **200 mm**. "El diámetro mínimo… es el que garantice el escurrimiento del caudal de diseño con un tirante no mayor al 50%, pero en ningún caso… menos de 200mm" (§9.1.1, p. 41). En galerías largas se pueden usar distintos diámetros, menores en los tramos iniciales (Fig. 9.1) | **150 mm**, "diseñados para un tirante de agua no mayor al 50%" (§5.3b, p. 12) | 200 mm, tirante ≤ 50 % (§3.1.1, p. 2) |
| Tirante (fracción llena) | y/D ≤ 0,50 | y/D ≤ 0,50 | y/D ≤ 0,50 |
| Velocidad en el dren | "debe ser menor a **0.90 m/s** pero con un valor mínimo de **0,60 m/s**" (§9.1.3, p. 43) | "no deberá ser menor a **0,60 m/s** ni mayor a **3,0 m/s**" (§5.3b, p. 12) | "debe ser mayor a 0,60 m/s" (sin máximo) (§3.1.3, p. 2) |
| Pendiente | 0,001 a 0,005 m/m para autolimpieza; no se recomiendan pendientes altas (p. 43). §6.3.1: drenes 1-5 ‰; galerías propiamente dichas 1-10 ‰ | — | 0,001 a 0,005 m/m |
| Fórmula hidráulica | No la da | "fórmulas racionales"; si se usa **Manning**: n = **0,010** para asbesto cemento, cerámica vitrificada o PVC; n = **0,015** para fierro fundido, acero o concreto (§5.3c, p. 13) | — |
| Material | PVC (recomendado: barato, liviano, pocas pérdidas, fácil de perforar, no se corroe), asbesto cemento (frágil, pesado, difícil de perforar), hierro fundido (resistente, alto % de área abierta, caro, se incrusta), hormigón simple o armado (pesado y frágil; tramos cortos con juntas abiertas) (§9.1.2, p. 42) | Los conductos deben resistir el agua y el peso del relleno (§5.3a) | Igual que M1 |
| Carga mínima sobre el dren | Válvulas: la columna de agua nunca menor a **0,30 m** sobre el conducto perforado (§9.6, p. 51; §10.2) | "en ningún momento deberá tener una carga menor a 0,30 m (condiciones de sequía más severas)" (§5.3f); válvulas (§5.7g) | 0,30 m (§3.6) |
| Resistencia (dato de ensayo) | PVC 200 mm: −20 % de resistencia con 3,2 % de área abierta. PVC 200 mm clase 10 en zanja de 0,60 m: carga en el peor caso **1.680 kg/m**, frente a **3.050 kg/m** admisible en laboratorio con 3,2 % abierto (p. 46) | — | −20 % con 3,2 % |

Ninguno de los documentos trae una fórmula de flujo parcial (relaciones y/D–Q/Qll). La spec debe
tomarla de una fuente externa, indicando que no proviene de CEPIS.

---

## 4. Orificios / ranuras

| Criterio | M1 §9.1.4-9.1.5 (p. 43-46) | M2 §5.3d-e (p. 13) | G3 §3.1.4-3.1.5 |
|---|---|---|---|
| Velocidad de entrada Ve | Opiniones "desde 2,5cm/s hasta 10cm/s con un valor **recomendado de 3cm/s**", calculado para Cc = 0,55 | "comprendida entre **2,5 a 5,0 cm/s**", con coeficiente de contracción de velocidad 0,55 | Igual que M1 |
| Coeficiente de contracción Cc | **0,55** ("de entrada por orificio") | **0,55** | 0,55 |
| Área abierta por metro | **A = Qu / (Ve × Cc)**. A = área abierta por unidad de longitud (m², es decir m²/m); Qu = caudal de diseño por unidad de longitud (m³/s, por m); Ve en m/s | Igual: A = Qu / (Ve x Cc) | Igual |
| % de área abierta | Depende del material (a mayor resistencia, mayor área permisible). "Normalmente, un área abierta de alrededor del **3,0%**" basta para quedar bajo la Ve máxima | — | ~3,0 % |
| Tipo de abertura | Perforaciones o ranuras, hechas con taladro o disco | Perforados o ranurados | — |
| Relación con la grava | Criterio USBR ("The Desing [sic] of Small Dams"): **D85 de la grava del forro / ancho o diámetro de la abertura ≥ 2** (p. 44) | D85 de la **capa interior** / abertura ≥ 2 (p. 14) | ≥ 2 |
| Distribución | Uniforme en el perímetro, sin crear zonas débiles (Fig. 9.2) | "uniformemente en ambos lados del dren como se muestra en la figura 12" (esa figura no existe en M2) | Fig. 2 |

**Modelos de dren, Fig. 9.2 (M1 p. 45; G3 Fig. 2)**, verificado con la imagen ampliada. Cada modelo
tiene un "tramo para unión de drenes" sin perforar en el extremo y una longitud perforada L.

| Modelo | Abertura | Dimensiones impresas | Sector del corte transversal |
|---|---|---|---|
| 1 | Ranuras transversales, 2 filas (superior e inferior) | Ancho de ranuras 5 mm; espacio entre ranuras 5 mm | Corte con ángulos marcados "145°" arriba y "145°" abajo |
| 2 | Ranuras transversales, una fila | Ancho 5 mm; espacio 5 mm | Semicírculo superior en trazo fino y semicírculo inferior en trazo grueso (180°) |
| 3 | Ranuras transversales, una fila | Ancho 5 mm; espacio 5 mm | Ángulo "90°" marcado en la parte superior |
| 4 | Agujeros circulares en tresbolillo | Diámetro de agujeros 10 mm; espacio entre agujeros 15 mm | Aberturas en todo el perímetro (8 marcas) |
| 5 | Ranuras longitudinales cortas | Ancho 5 mm; largo 40-50 mm; espacio entre ranuras 10 mm (cota "40") | Todo el perímetro |

**[interpretación]** Los documentos no explican qué indica el trazo grueso o fino del corte (zona
ciega o zona ranurada). No se infiere aquí. Tampoco dan una regla de número de filas ni de
espaciamiento: los únicos datos son los de la figura.

Los documentos no traen una fórmula de diámetro de orificio. Solo tenemos el criterio
D85 / abertura ≥ 2 y los valores de la figura (ranura de 5 mm, agujero de 10 mm).

---

## 5. Forro filtrante / envoltura de grava

### 5.1 Granulometría por capas

M1 Cuadro 9.1 (p. 46), igual a G3 Cuadro 1 (p. 4):

| Capa | Diámetro mínimo (mm) | Diámetro máximo (mm) | Altura (cm) |
|---|---|---|---|
| 1 | 0,5 – 2,0 | 1,5 – 4,0 | 5 |
| 2 | 2,0 – 2,5 | 4,0 – 15,0 | 5 |
| 3 | 5,0 – 20,0 | 10,0 – 40,0 | 10 |

M2 §5.4a (p. 13), con los mismos valores y nombres de capa:

| Capa | Mín. (mm) | Máx. (mm) | Espesor **mínimo** (cm) |
|---|---|---|---|
| Exterior | 0,5 – 2,0 | 1,5 – 4,0 | 5 |
| Media | 2,0 – 2,5 | 4,0 – 15,0 | 5 |
| Interior | 5,0 – 20,0 | 10,0 – 40,0 | 10 |

De aquí sale el orden: **capa 1 = exterior (fina, contra el acuífero); capa 3 = interior (gruesa,
contra el tubo)**. La Fig. 9.3 lo confirma.

Figura 9.3 (M1 p. 47; G3 Fig. 3): capas concéntricas rectangulares alrededor del tubo de diámetro
D. Capa 1 rotulada "2 - 4 mm", capa 2 "6 - 15 mm", capa 3 "19 - 40 mm". Bajo el tubo hay tres
cotas de **0.15 m** (una por capa). Encima: "Material seleccionado" y, arriba, "Material
impermeable". Los rótulos y espesores de la figura no coinciden con el cuadro (ver §11).

Texto: el espesor de cada capa "no excede los 5 ó 10cms para lograr una filtración eficiente"
(M1). G3 dice "debe estar comprendida entre los 5 y 10 cm". Se pueden usar espesores mayores
para cubrir defectos constructivos (p. 46).

### 5.2 Criterios de filtro

1. **D85 (grava del forro, capa interior según M2) / ancho o diámetro de abertura ≥ 2** (M1 p. 44;
   M2 p. 14; G3 p. 3).
2. **D15 (grava del forro, capa exterior según M2) / D85 (material del acuífero) ≥ 5**, tal como
   está impreso en la fórmula (M1 p. 44; M2 p. 14; G3 p. 4). El texto de M1 y G3 dice en cambio
   "debe ser **igual o menor a cinco**" (ver §11). M2 lo aplica "en el caso que el forro filtrante
   no llevara geotextil de cobertura".
3. Definición: D85 o D15 = abertura del tamiz por donde pasa el 85 % o el 15 % en peso del
   material.
4. El forro debe ser "mucho más permeable que el acuífero" (p. 46).
5. Geotextil: se tiende en el fondo de la zanja, se acomodan las capas y se cierra formando el
   empaque (M1 p. 47; M2 §5.4b permite cubrir todo el forro con geotextil).
6. No hay criterios D50 ni de uniformidad en ninguno de los documentos.

---

## 6. Geometría de la zanja

| Elemento | Valor y fuente |
|---|---|
| Profundidad del dren | Se define según la variación anual del nivel freático, de modo que funcione "durante todo el año y bajo las condiciones de sequía más severas" (M1 §8.3, p. 40; G3 §2.4). Cuantitativamente: carga mínima de **0,30 m** sobre el dren en estiaje (M2 §5.3f). Construir a fines de la estación seca (M1 p. 54) |
| Profundidad máxima de zanja | "Normalmente, las profundidades no exceden los seis metros" (M1 §6.3.1b) |
| Ancho mínimo (M2 §5.2a, p. 12) | Ver tabla siguiente |
| Ancho en el ejemplo de M1 | PVC 200 mm "en una zanja de 0,60 m de ancho" (p. 46) |
| Sección típica (Fig. 9.5, M1 p. 48; G3 Fig. 5) | Trapecio con **2,00 m** de ancho superior y **1,00 m** en el fondo, altura H. El detalle de colocación del tubo muestra un fondo de 1,00 m, una cota de **0,50 m** y geotextil envolvente |
| Relleno | Material de excavación sobre el empaque de grava "hasta aproximadamente unos **0.30 m por debajo** de la superficie natural del terreno" (M1 p. 47, p. 54). M2: "a no menos de 0,30 m por debajo" (§5.4e) |
| Sello impermeable | Arcilla de "unos **30 centímetros**" (M1 §9.3, p. 49). M2 §5.5: "no menos de 0,30 m", sobre papel impermeable o geomembrana que se extiende en un ancho **≥ 2 veces el ancho de la zanja**, elevado **≥ 0,10 m** sobre el terreno "a modo de camellón". M1: un poco más alto que el terreno, con pendiente para drenar. Se exige en márgenes de ríos y lagos y en acuíferos con escurrimiento propio |
| Distancia a la fuente de recarga y a la contaminación | **≥ 15 m** (criterio OMS letrina–fuente, M1 p. 39; M2 §5.1c "distancia mínima… y la zona de recarga… 15 m") |
| Orientación | Perpendicular al flujo subterráneo; paralela al río si hay recarga constante (M1 p. 40; M2 §5.1d) |
| Construcción y seguridad (M2 §5.2) | Entibado en suelos inestables. Iniciar por la cota más baja. Escaleras desde 1 m de profundidad, 1 por cada 5 personas. Paleo hasta 1 m. Material excavado a ≥ 1 m del borde. Entablado de seguridad de 15-20 cm sobre el terreno (M1: 10-20 cm). Carga manual ≤ 25 kg (M1) |
| Entibado (Fig. 10.1, M1 p. 53) | Tabla en la figura, en parte ilegible. Ver más abajo |

Ancho mínimo de zanja (M2 §5.2a, p. 12; verificado contra la imagen):

| Diámetro del dren (mm) | 150 | 200 | 300 | 400 | 500 | 600 | 700 | 800 |
|---|---|---|---|---|---|---|---|---|
| Ancho mínimo de zanja (mm) | 500 | 500 | 600 | 800 | 900 | **120** (impreso así; ver §11) | 1300 | 1400 |

Entibado, Fig. 10.1 (M1 p. 53), transcripción literal de la tabla de la figura:

| Profundidad (m) | h Max | e MAX |
|---|---|---|
| "0 - 250" | 1,00 | 1,50 |
| "250 - 0" | 0,75 | 1,25 |
| "5 - 750" | 0,50 | 1,00 |
| "7,50 - 10,00" | 0,50 | 0,75 |

**[interpretación, no verificada]** Los rangos probablemente son 0-2,50; 2,50-5,0; 5-7,50 y
7,50-10,00 m. h = separación vertical entre codales y e = separación horizontal entre largueros.

---

## 7. Cámaras de inspección y pozo colector

### 7.1 Pozo (cámara) colector

M1 §9.4 (p. 49-50) y G3 §3.4:
- Reúne el agua y permite el bombeo. Puede ser circular o rectangular. Sus dimensiones deben
  permitir que un hombre limpie y mantenga los conductos, las válvulas y los equipos de impulsión.
- Fondo **≈ 60 cm por debajo de la boca de salida del dren**, para acumular arena y para el equipo
  de bombeo.
- Paredes, fondo y techo de concreto reforzado, con acabado impermeable. Tapa de concreto o
  fierro. Escalinatas según la profundidad.
- En zona inundable, la tapa va por encima del nivel máximo de las aguas.
- Fig. 9.7 (elementos): tapa, conducto que va a la bomba, escalones de la escalerilla de acceso,
  nivel máximo de aguas en áreas inundables, nivel estático, nivel dinámico, paredes
  impermeables, válvula de retención (al pie de la succión), dren que llega con "Flujo" y empaque
  de grava. **La figura no tiene cotas.**
- No se da un volumen ni un tiempo de retención.

### 7.2 Cámaras de inspección

| Criterio | M1 §9.5 (p. 51); G3 §3.5 | M2 §5.6 (p. 14-15) |
|---|---|---|
| Ubicación | En el extremo inicial y a intervalos regulares en galerías largas. En galerías pequeñas, tapón al inicio del ramal | Al inicio del dren, en empalmes, en cambios de dirección, de pendiente, de diámetro y de material. Con caudal < **3,0 l/s** se permite tapón al inicio |
| Separación | "unos **50m** para diámetros de 200mm, y hasta de **100m** para diámetros mayores de 200mm" | "La separación **máxima**… será de **100 m** para tuberías de 200 mm y de **150** hasta 600 mm" |
| Dimensiones | "Similares a las usadas en los sistemas de alcantarillado sanitario" | Cuadradas o circulares de **1,20 m** de lado o diámetro para drenes de hasta 800 mm. Abertura de ingreso de **0,60 m** de diámetro, con tapa sanitaria y seguro. Techo de losa de concreto armado |
| Fondo | Impermeable | **0,60 m** bajo la boca de salida del dren, totalmente plano (arenero). Paredes y fondo impermeables |
| Altura del fuste | Tapa sobre el nivel máximo de inundación | Fuste **≥ 0,50 m** sobre el terreno. En zona inundable, **≥ 0,50 m** sobre el nivel máximo de agua |
| Escalinatas | — | Si la profundidad es > **1,50 m**: escalinatas de fierro galvanizado de **15 mm** de diámetro y **0,25 m** de ancho |
| Cambio de diámetro | — | De menor a mayor: coinciden las claves. De mayor a menor: coinciden los fondos |
| Caída | — | Si la diferencia de cotas de fondo entre entrada y salida es > **1 m**: dispositivo de caída |
| Válvulas | En el extremo inferior del dren, dentro de la cámara o del pozo colector (§9.6) | Una por tramo, en caja propia, cámara o pozo. Se gradúan para mantener ≥ 0,30 m de columna sobre el dren (§5.7) |

Fig. 9.8 (M1 p. 51): tapa, escalerilla de acceso, nivel máximo en áreas inundables, nivel
estático, dren entrante y fondo prolongado bajo el dren. **Sin cotas.**

---

## 8. Procedimiento de diseño (orden de los documentos)

Sigue la secuencia de M1 (cap. 6 a 9) y de M2 (§3 a 5). G3 tiene el mismo orden.

1. **Información básica** (M1 §8.2.1; M2 §3; G3 §2.1): plano cartográfico, plano geológico y
   perfiles transversales, perfil estratigráfico, mapa de niveles freáticos y su variación anual,
   parámetros hidrogeológicos de ensayos de bombeo, y análisis físico-químico y bacteriológico.
2. **Reconocimiento de campo y trabajos complementarios**: perforaciones, topografía, bombeos y
   análisis (M1 §8.2.2-8.2.3).
3. **Determinar la conductividad hidráulica y los demás parámetros** (kf, H, i, S, R o D): bombeo
   o ensayos de laboratorio (M1 cap. 7, Anexo III).
4. **Elegir el sitio y la ubicación**: lejos de la contaminación (≥ 15 m de la fuente de recarga o
   contaminación), sin erosión, orientación, y profundidad según el nivel freático de estiaje
   (M1 §8.1, 8.3; M2 §5.1).
5. **Clasificar el caso**: todo el espesor o parte superior (relación > 10), escurrimiento propio,
   ribera o bajo el lecho (b/z ≥ 10 o < 10) (M1 §6.3.2).
6. **Calcular el caudal unitario q** con las fórmulas del caso (M1 §6.4; M2 §4). M1 recomienda
   "calcular por medio de diferentes métodos, variando los parámetros dentro de un rango
   razonable… para luego seleccionar los resultados más probables" (p. 20, 41, 69-70).
7. **Longitud mínima** de galería: L = Q_diseño / q. M1 §9 dice: "una vez determinada la longitud
   mínima de la galería se procede al diseño de los elementos". No da una fórmula explícita: es
   **[interpretación]** de Q = q·L, que usan todos los ejemplos.
8. **Conducto colector**: diámetro (tirante ≤ 50 %, mínimo 200 mm en M1 o 150 mm en M2), material,
   pendiente 0,001-0,005, velocidad 0,60-0,90 m/s (M1) o 0,60-3,0 m/s (M2), Manning (M2) (M1 §9.1.1
   a 9.1.3).
9. **Área abierta**: A = Qu/(Ve·Cc), con Ve 3 cm/s recomendada y Cc 0,55. Verificar % de área
   abierta ≈ 3 % y la resistencia del tubo (M1 §9.1.4).
10. **Forma, tamaño y distribución de las aberturas**: D85 de la grava / abertura ≥ 2, distribución
    uniforme (M1 §9.1.5).
11. **Forro filtrante**: capas del Cuadro 9.1 y criterio D15/D85 (M1 §9.2).
12. **Sello impermeable** (M1 §9.3).
13. **Pozo colector** (M1 §9.4).
14. **Cámaras de inspección** (M1 §9.5).
15. **Válvulas de control**: columna ≥ 0,30 m sobre el dren (M1 §9.6).
16. Construcción y mantenimiento (M1 cap. 10). Fuera del cálculo; útil para notas de plano:
    inspección técnica cada 2 años, no extraer más del caudal de diseño, limitar la depresión
    hasta 0,30 m sobre el conducto, limpieza con HCl al 5-10 % durante ≥ 8 h o con cloro.

---

## 9. Ejemplos resueltos (valores de referencia para pruebas)

Todos los valores se transcriben tal como están impresos y fueron verificados contra la imagen de
la página. **[recálculo]** = recálculo propio. "✓" = coincide con el valor impreso, al redondeo
impreso.

### Anexo II: Diseño de galería (M1 p. 62-70)

**Ejemplo 1** (p. 62-64). Zanja, escurrimiento propio, todo el espesor.
Datos: L = 100 m; H = 8 m; kf = 0.0005 m/s; i = 10.6 % (0.106); s = 2 m; S = 0.3 ("porosidad del
30%"); t = 1 día.
- a) Máximo: q = H·kf·i = 8.00 m · 0.0005 m/s · 0.106 m/m = **0.000424 m³/m-s**;
  Q = 0.000424 · 100 = **0.0424 m³/s**, "Q = 0.042 m³/s o 42.4 l/s". ✓
- b) Ambas caras: R = 3·[kf·t·s/S]^0.5 = 3·[0.0005 · 1 día · 24 · 3600 · 2 / 0.3]^0.5 =
  **50.91 m** ✓ (√288 = 16.97). Q = L·(H² − Hd²)·kf/R = 100·(8.00² − 6.00²)·0.0005/50.91 =
  **0.0275 m³/s o 27.5 l/s** ✓ (1.4/50.91 = 0.02750).
- c) Una cara: Q = L·(H² − Hd²)·kf/(2R) = 100·(64 − 36)·0.0005/(2·50.91) =
  **0.0138 m³/s o 13.8 l/s** ✓ (0.01375).

**Ejemplo 2** (p. 64). Igual al Ej. 1, con recarga a D = 25 m ("momento más desfavorable") y
s = 2 m. Se imprime Q = L·(H² − Hd²)·kf/(2·R) usando R = D = 25.00 m:
100·[(8.00)² − (6.00)²]·0.0005/(2·25.00) = **0.028 m³/s o 28.0 l/s** ✓.

**Ejemplo 3** (p. 64-67). Parte superior, escurrimiento propio, un dren.
Datos: L = 100 m; H = 15 m; kf = 0.0005 m/s (= 43.2 m/d); i = 11.2 % (0.112); dren de 200 mm
(r = 0.10 m) a 2 m bajo el nivel estático (s = 2.00 m). La Fig. 1.4 rotula "r = 0,1 m", "2 m",
"15 m" y un enigmático "Ø = 27.5".
Iteración en m³/s-m:

| Supuesto | Calculado |
|---|---|
| 0.000100 | 0.000908 |
| 0.000600 | 0.000721 |
| 0.000700 | 0.000708 |
| 0.000708 | 0.000708 |

Resultado: Q = **0.0708 m³/s = 70.8 l/s**.

Iteración en m³/d-m:

| Supuesto | Calculado |
|---|---|
| 10.0 | 76.80 |
| 40.0 | 64.21 |
| 55.0 | 61.88 |
| 60.0 | 61.27 |
| 61.10 | 61.14 |
| 61.14 | 61.14 |

Resultado: "6,114 m³ por día, equivalente a 70.8 l/s".

- **[recálculo]** q(0.0001) = 0.0031416/ln(0.35682/0.0112) = 0.0031416/3.461 = 0.000908 ✓.
  Punto fijo en 0.000708 ✓. q(10 m³/d-m) = 271.43/3.5345 = 76.79 ✓. 61.14 m³/d-m = 0.0007076
  m³/s-m ✓.
- R impreso: R = [q·s/(π·kf)]^0.5 / i = [48.68 m³/d-m · 1.5 m / (π · 43.2 m/d)]^0.5 / 0.112 =
  **8.47 m**. **[recálculo]** Con los datos de la sustitución (48.68; 1.5) da **6.55 m**. Con
  q = 61.14 y s = 2 da **8.47 m**. El resultado es correcto y la sustitución impresa está mal
  (§11).

**Ejemplo 3, Hooghoudt** (p. 66-67). Dos drenes paralelos de 50 m, Dd = 10 m, s = 2 m, H = 15 m,
r = 0.1 m. En la Fig. 1.5 "13m" = distancia del dren al impermeable.
- Impreso: "La relación Hd/Dd es igual a 10/(15-2) = 0.769, la cual es menor a 3.18". Luego
  "Dd = 10 / 3.18 = **3.144 m**" (se trata en realidad de Hd; ver §11).
- Fh = (10m − 3.144m·√2)² / (8·(15−2.0)m·10m) = **0.123**. Fr = Ln[3.144m/(√2·0.1m)]/π =
  **0.987**. d = 10m/[8·(0.1220 + 0.9878)] = **1.130**.
- q' = (8·0.0005·1.13·2.0 + 4·0.0005·2.0²)/10² = **0.0001701 m³/m²-s ó 0.1701 l/s-m²**.
- Q = 0.1701 l/s-m² · 50m · 10m = **85.1 l/s**.
- **[recálculo]** Fh = (10 − 4.446)²/(8·3.144·10) = 30.85/251.5 = 0.1227 ✓, pero solo si el
  denominador usa 3.144: con (15−2) = 13 da 0.0297. Fr = ln(22.23)/π = 0.987 ✓. d = 10/(8·1.1098)
  = 1.126 (impreso 1.130). q' = (0.00904 + 0.008)/100 = **0.0001704** (impreso 0.0001701,
  diferencia de 0.2 %). Q = 0.1701·500 = 85.05 ✓. La Tabla 1 da d(Dd = 10, Hd ≥ 2.25) = 1.13 o
  1.14, coherente.

**Ejemplo 4** (p. 67). Igual al Ej. 3, con recarga a D = 20 m y s = 2 m.
q = π·kf·s/[Ln(D/r)] = π·0.0005·2.0/[Ln(20/0.1)] = **0.5929 l/s-m**; Q = **59.29 l/s**.
**[recálculo]** 0.0031416/5.2983 = 0.0005929 ✓.

**Ejemplo 5** (p. 67-68). Fondo de lago, acuífero profundo.
Datos: L = 100 m; H = 25 m; kf = 0.0005 m/s; dren de 200 mm (r = 0.10 m); z = 2 m bajo el lecho;
tirante a = 0.20 m.
- Teórica: q = 2·π·0.0005·(2.0 + 0.2)/[Ln(2·2.0/0.10)] = **0.001874 m³/s-m ó 1.874 l/s-m**;
  Q = **187.4 l/s**. **[recálculo]** 0.0069115/3.6889 = 0.0018736 ✓.
- Práctica: q = 2·π·0.0005·(2.0 + 0.2)/[4·Ln(1.1·2.0/0.10)] = **0.000559 m³/s-m ó 0.559 l/s-m**;
  Q = **55.9 l/s**. **[recálculo]** 0.0069115/(4·3.0910) = 0.000559 ✓.
- Moody-Ribbens: S = 0.3, t = 1 s ("tiempo de explotación… prácticamente nulo"), pd = 2.0 + 0.20,
  T = kf·H.
  - A = 4·0.0005·1/(π·25·0.3) = **8.488E-05**.
  - B = 0.1²·0.3/(4·25·0.0005·1) = **6.000E-02**.
  - C = π·0.1/(2·25) = **6.283E-03**.
  - Sustitución impresa: q = 2·0.0005·(2.0 + 0.20)/{8.488E-04^0.5·exp(−6.000E-02) −
    2/π·ln[exp(6.283E-03) − exp(−6.283E-03)]}. Ojo: dice "E-04" (§11).
  - Resultado: q = **0.000787 m³/m-s = 0.787 l/m-s**; Q = **78.7 l/s**.
  - **[recálculo]** Con A = 8.488E-05: denominador 2.79499 y q = 0.0007871 ✓. Con 8.488E-04 daría
    0.000782. Con el término erf incluido: 0.0007868, una diferencia despreciable.

**Ejemplo 6** (p. 68-69). Igual al Ej. 5, con el impermeable a b = 2.5 m bajo el dren.
- Teórica: q = 2·π·kf·(z + a)/Ln[2·z·(z + b)/(r·b)] = 2·π·0.0005·(2.0 + 0.2)/
  Ln[2·2.0·(2.0 + 2.5)/(0.1·(4.5 − 2.0))] = **0.001391 m³/s-m ó 1.391 l/s-m**; Q = **139.1 l/s**.
- Práctica (impresa con "(r + b)"): q = 2·π·kf·(z + a)/[4·Ln(1.1·z·(z + b)/(r + b))]. La
  sustitución usa (0.10·(4.5 − 2.0)). Resultado: **0.000395 m³/s-m ó 0.395 l/s-m**;
  Q = **39.5 l/s**.
- **[recálculo] Discrepancia:** con la sustitución impresa (r·b = 0.1·2.5 = 0.25) la teórica da
  ln(72) = 4.277 y q = **0.001616**, no 0.001391. La práctica da ln(39.6) = 3.679 y q =
  **0.000470**, no 0.000395. Los valores impresos se reproducen exactamente con **r·b = 0.125**
  (por ejemplo, r = 0.05 m): ln(144) da 0.0013907 y ln(79.2) da 0.000395. **No usar como valor de
  prueba sin resolver** (§11).

**Comparación final del Anexo II** (p. 70). Datos: dren de 0.20 m de diámetro, 50 m de largo,
2 m bajo el nivel estático, acuífero de 25 m, kf = 0.0006 m/s. Las demás hipótesis no se declaran.

| Modelo | Q impreso | **[recálculo]** (hipótesis inferidas) |
|---|---|---|
| Dupuit dos caras | 51.6 l/s | ✓ 51.64. Con R de Weber (t = 1 d, s = 2, S = 0.3): R = 55.77 m, Hd = 23 |
| Dupuit una cara | 25.8 l/s | ✓ 25.82 |
| Parte superior, escurrimiento propio | "no se puede determinar" (falta i) | — |
| Hooghoudt | 51.0 l/s | ✓ 51.03 con Dd = 10 m, Hd tope = 10/3.18, s = 2 y área = 10 × 25 m (L/2 por dren) |
| Gran espesor, racional | 85.0 l/s | ✗ **No reproducido**: con a = 0 y r = 0.1 da 102.2; con a = 0.2 da 112.4; con r = 0.05 da 86.0 |
| Gran espesor, empírica | 30.5 l/s | ✓ 30.49 con a = 0, z = 2, r = 0.1 |
| Moody-Ribbens | 42.9 l/s | ✓ 42.92 con pd = 2, a = 0, t = 1 s, S = 0.3, H = 25 |
| Poco espesor | "No aplicable" | — |

### Anexo III: Determinación de la conductividad hidráulica (M1 p. 72-81)

**Ej. 1** (p. 72-73). Pozo que compromete todo el espesor del acuífero libre, con dos pozos
piezométricos.
- Datos: pozo de 3 m de profundidad, Ø 50 mm, 30 h de bombeo, Q = 100 ml/s, nivel inicial
  161 cm sobre el impermeable. Pozo 1 a 0.5 m y pozo 2 a 1.00 m del pozo 1, es decir r = 50 cm y
  R = 150 cm.
- Cuadro 1.1, niveles (cm), en formato tiempo (h): pozo 1 / pozo 2:
  0.1: 161.0/161.0; 0.3: 148.9/160.3; 0.5: 143.2/159.6; 0.7: 139.5/158.9; 0.9: 136.7/158.2;
  1.0: 135.6/157.8; 1.2: 134.0/157.5; 1.9: 128.5/157.1; 3.5: 121.7/154.8; 5.0: 117.8/153.0;
  6.7: 114.6/151.5; 7.7: 113.0/150.7; 10.3: 109.8/149.7; 12.8: 107.4/148.3; 14.3: 106.2/147.6;
  14.9: 105.7/147.5; 18.9: 103.1/146.3; 19.2: 102.9/146.4; 22.2: 101.3/144.5; 22.7: 101.1/145.0;
  28.6: 98.5/144.5; 30.0: 98.0/144.0.
- Ha (en r) = 98 cm; Hb (en R) = 144 cm.
- kf = 100 ml/s · Ln(150/50)/[π·((144 cm)² − (98 cm)²)] = **3.14 E-03 cm/s ó 2.71 m/d**.
- **[recálculo]** 109.86/(π·11132) = 3.141E-03 cm/s ✓; ·864 = 2.714 m/d ✓.

**Ej. 2** (p. 73-74). Pozo con recarga superficial.
- Datos: r = 250 cm; distancia perpendicular a la fuente = 500 cm; ángulo = 30°; Ha = 260 cm
  ("90 cm por debajo del nivel estático"); H = 350 cm; Q = 500 ml/s; 36 h.
- r' = [(2·500)² + (250)² − (2·2·500·250·cos 30)]^0.5 = **793 cm**.
- kf = 500·Ln(793/250)/[2·π·350·(350 − 260)] = **2.92 E-03 cm/s ó 2.52 m/d**.
- **[recálculo]** r' = √629487 = 793.4 ✓; kf = 577.2/197920 = 2.916E-03 ✓; 2.52 m/d ✓.

**Ej. 3** (p. 75). Pozo con columna positiva (tubo abierto).
- Datos: Ø 5 cm (r = 2.5); sobrecarga ho = 55 cm; descenso 2 cm en 6 s.
- kf = 5/2·Ln[(55 + 5/4)/(55 − 2 + 5/4)]/(2·6) = **7.54 E–0.3 [sic] cm/s ó 6.51 m/d**.
- Segunda ecuación: kf = r·Δh/(2·h·Δt) = 5/2·2/(2·55·6) = **7.58 E–0.3 cm/s ó 6.55 m/d**.
- **[recálculo]** 2.5·ln(56.25/54.25)/12 = 7.543E-03 ✓ (6.52 m/d). 5/660 = 7.576E-03 ✓ (6.55 m/d).
  "E–0.3" es una errata de E-03.

**Ej. 4** (p. 76-77). Tubo piezométrico (Kirkham).
- Datos: Ø 5 cm (r = 2.5); h1 = 161 cm; h2 = 144 cm; 16 s; cavidad de 7.5 cm.
- A = π·(2·√2·2.5 + 7.5/√2 − 1) = **35.7**.
- kf = π·2.5²·Ln(**164**/144)/[35.7·16] = **3.83 E–0.3 cm/s o 3.31 m/d**.
- Con A del ábaco = **36.5**: kf = **3.75 E–0.3 cm/s ó 3.24 m/d**.
- **[recálculo]** A = 35.73 ✓. kf con 161/144 = 3.836E-03 ✓; con 164/144 daría 4.47E-03. El "164"
  es una errata de 161. Con A = 36.5: 3.751E-03 ✓, 3.24 m/d ✓. La aproximación 2 da A = 36.2.

**Ej. 5** (p. 77-81). Galería piloto.
- Datos: nivel inicial 161 cm; 30 h; carga mínima sobre el dren 98 cm (alcanzada a los 13 min);
  pozo de observación a X = 122 cm; dren de L = 1520 cm.
- Cuadro 1.2: tiempo (h), caudal, nivel (cm). El caudal está rotulado "(m/s)"; debe ser ml/s.
  0.1: 12.10/161.0; 0.3: 9.00/160.3; 0.5: 7.80/159.6; 0.7: 7.00/158.9; 0.9: 6.30/158.2;
  1.0: 6.00/157.8; 1.2: 5.30/157.5; 1.9: 4.50/157.1; 3.5: 3.70/154.8; 5.0: 3.40/153.0;
  6.7: 3.10/151.5; 7.7: 2.90/150.7; 10.3: 2.60/149.7; 12.8: 2.40/148.3; 14.3: 2.35/147.6;
  14.9: 2.30/147.5; 18.9: 2.12/146.3; 19.2: 2.07/146.4; 22.2: 1.95/144.5; 22.7: 1.95/145.0;
  28.6: 1.83/144.5; 30.0: 1.80/144.0.
- Cuadros 1.3 y 1.4: 1/t = 10.000, 3.333, 2.000, 1.429, 1.111, 1.000, 0.870, 0.526, 0.286, 0.200,
  0.150, 0.130, 0.097, 0.078, 0.070, 0.067, 0.053, 0.052, 0.045, 0.044, 0.035, 0.033.
- Extrapolación gráfica a 1/t → 0: Q = **1.40 ml/s** (Fig. 1.7) y ha = **140 cm** (Fig. 1.8).
- kf = 2·1.4 cm³/s·122 cm/[1520 cm·{(140 cm)² − (98 cm)²}] = **2.23 E-05 cm/s ó 2.23 E-07 m/s ó
  0.019 m/d**.
- **[recálculo]** 341.6/(1520·9996) = **2.248E-05** cm/s (impreso 2.23E-05, diferencia de 0.8 %);
  m/d = 0.0194 ✓.

---

## 10. Geometría para planos (lo que muestran las figuras)

**Perfil longitudinal / esquema general**
- Fig. 9.1 (M1 p. 42; G3 Fig. 1), "Galería de infiltración con distintos diámetros": terreno con
  "Pozos o cámaras de inspección" intermedios y, al final, el "Pozo o cámara colectivo". Tramos de
  dren con diámetros b1 < b2 < b3 que crecen hacia el pozo colector. Nivel freático (▽) en cada
  cámara, flechas de flujo, "Estrato permeable" y "Superficie impermeable". Sin cotas.
- Fig. 9.5 (M1 p. 48; G3 Fig. 5), "Sección longitudinal de galería de filtración":
  - Zanja con capas de abajo hacia arriba: dren con empaque de grava gruesa, material
    seleccionado y capa superior rayada (sello impermeable).
  - Detalle circular del extremo inicial: **tapa** en el extremo del "tubo de drenaje" con
    "ranuras", envuelto en "geotextil".
  - Sección trapezoidal **2,00 m arriba × 1,00 m abajo**, altura **H**.
  - "Detalle de colocación de tubo de drenaje": fondo de **1,00 m**, cota **0,50 m**, "Material
    filtrante" alrededor del tubo, nivel de agua "NA" dentro del tubo (aprox. a media altura) y
    geotextil en los taludes y el fondo.

**Sección transversal**
- Fig. 9.3 (M1 p. 47): zanja de paredes verticales (entibada). De abajo hacia arriba: capas 3, 2 y
  1 concéntricas alrededor del tubo D (19-40 / 6-15 / 2-4 mm), cada una de **0.15 m** bajo el
  tubo; "Material seleccionado"; "Material impermeable".
- Fig. 9.6 (M1 p. 49; G3 Fig. 6, rotulada por error "Sección longitudinal"): "Material
  impermeable" abombado sobre el terreno, "Papel impermeable o geomembrana", "Nivel estático",
  zanja trapezoidal (líneas a trazos) y tubo con empaque de grava. Flechas de agua superficial que
  rodean el sello.
- Fig. 9.4 (M1 p. 48; G3 Fig. 4), proceso constructivo en 4 pasos: (1) tender el geotextil y
  colocar el tubo; (2) colocar la grava; (3) cerrar el geotextil; (4) relleno y sello hasta el
  terreno.

**Detalles de estructuras**: Fig. 9.7, pozo colector, y Fig. 9.8, cámara de inspección (elementos
en el §7; sin cotas). Fig. 9.2: modelos de dren (§4). Fig. 10.1: entibado (§6).

**Esquemas hidráulicos para el cálculo** (cortes con cotas simbólicas):
- Fig. 6.9 y 6.10: H, Hd, R, i, terreno, estrato permeable y superficie impermeable.
- Fig. 6.11: H, Ha, Hd, L.
- Fig. 6.12: Yo.
- Fig. 6.13: fuente de agua, D medido desde la orilla.
- Fig. 6.14: s, 2r, R, i.
- Fig. 6.15: Dd, s, Hd, H, r.
- Fig. 6.16: D, s, 2r.
- Fig. 6.17 y 6.18: a, z, b, 2r, b/z ≥ 10 o b/z < 10.
- Fig. 6.19: pd, H, 2r.

Para la spec, el perfil debería poder rotular: terreno natural, nivel estático, nivel de estiaje y
nivel dinámico, fondo de zanja, eje o cota de clave y fondo del dren, pendiente, cámaras
(progresiva), pozo colector, impermeable, y los valores s, Hd y H.

**Planta**: ningún documento trae una planta propiamente dicha. Solo el corte o planta esquemático
de la Fig. 1.2 del Anexo III (pozo espejo) y la indicación textual de orientación y distancia
≥ 15 m. **No hay planta tipo de la galería.**

---

## 11. Problemas detectados (ilegibles, inconsistencias, erratas)

### Fórmulas

1. **Argumento del Ln en el caso B1** (M1 p. 25; M2 p. 7). Está impreso
   "Ln [(q·s/(π·kf))^0.5]/(r·i)", que puede leerse como Ln(x)/(r·i). La forma correcta, coherente
   con R/r y con el Ej. 3 (p. 65), es Ln{ [q·s/(π·kf)]^0.5 / (r·i) }. Además, M1 p. 25 remite a
   "figura 8.14" en lugar de 6.14.
2. **Moody-Ribbens** (M1 p. 29; M2 p. 10):
   - (a) Los corchetes están desbalanceados: "exp(-r²·S/(4·T·t)]".
   - (b) La forma larga usa "erf[r²·**s**/(4·T·t)]" con s minúscula, mientras que B usa S.
   - (c) erf(x) está impresa como "2·π^0.5 ∫…"; la definición estándar es 2/√π.
   - (d) El rango de aplicación dice "menor al 110%" en p. 29 y en M2, y "menor al 10% del espesor"
     en la discusión de p. 69.
   - (e) En el Ej. 5 se sustituye "8.488E-04^0.5" cuando A = 8.488E-05. El resultado impreso
     corresponde a E-05.
3. **Hooghoudt, Ej. 3** (p. 66-67):
   - La fórmula de Fh se reimprime con "8·H·Dd" (p. 66) y la sustitución usa (15 − 2), pero el
     valor 0.123 solo sale con Hd = 3.144.
   - Rotula "Hd/Dd = 10/(15−2)" cuando es Dd/Hd.
   - Rotula "Dd = 10/3.18 = 3.144" cuando es Hd.
   - d se calcula con Fh = 0.1220 (no 0.123), lo que da 1.126 frente a 1.130 impreso.
   - q' recalculado da 0.0001704 frente a 0.0001701 impreso.
4. **Criterio de filtro D15/D85**: la fórmula está impresa "≥ 5" (M1 p. 44, M2 p. 14, G3 p. 4),
   pero el texto de M1 y G3 dice "debe ser igual o menor a cinco". **Contradicción interna no
   resuelta**: no se modifica, hay que escalarla.
5. **Ensayo de tubo abierto** (p. 36 frente al Ej. 3, p. 75): el texto da kf = 2·r·Δh/(2·ho·Δt),
   pero el ejemplo usa r·Δh/(2·h·Δt). Hay un factor 2 de diferencia y el resultado impreso
   corresponde a la versión del ejemplo.
6. **Ej. 1 del Anexo III**: según las definiciones de p. 33, Ha es la carga en el pozo más lejano
   y Hb en el más cercano. El ejemplo asigna Ha = 98 (cercano) y Hb = 144 (lejano), y sustituye
   (144² − 98²). Para que kf > 0 debe ser (H_lejano² − H_cercano²).
7. **Ej. 4 del Anexo III**:
   - Sustituye Ln(164/144); el dato es 161. El resultado impreso corresponde a 161.
   - El enunciado dice que el nivel va de 1.44 m (inicio) a 1.61 m (16 s), mientras los "Datos"
     dicen h1 = 161 (inicio) y h2 = 144 (final).
8. **Ej. 6 del Anexo II**:
   - Los resultados 0.001391 y 0.000395 **no** salen de la sustitución impresa (r·b = 0.25). Se
     reproducen con r·b = 0.125.
   - La ecuación práctica se reimprime con "(r + b)" en vez de "(r·b)" (p. 69), mientras la
     sustitución usa el producto.
   - La sustitución escribe b como "(4.5 − 2.0)".
9. **Ej. 3 del Anexo II, radio R**: la sustitución usa q = 48.68 m³/d-m y s = 1.5 m (da 6.55 m).
   El 8.47 m impreso corresponde a q = 61.14 y s = 2. También dice "el caudal por día sería de
   0.0708 m³ por segundo" (mezcla de unidades).
10. **Ej. 3 del Anexo II, criterio de aplicabilidad**: el caso B exige que la relación sea > 10
    (p. 25), pero el ejemplo tiene 15 m / 2 m = 7.5 (o 13/2 = 6.5). La Fig. 1.4 trae un rótulo
    "Ø = 27.5" sin explicación.
11. **Comparación del Anexo II** (p. 70): el valor "racional 85.0 l/s" no se reproduce con ninguna
    combinación obvia (102.2 / 112.4 / 86.0). Las hipótesis (a, t, Dd, S) no se declaran.
12. **Unidades de kf**: en los Ej. 4 a 6 está escrita como "m/m" en vez de m/s. El Cuadro 1.2 del
    Anexo III rotula el caudal "(m/s)" (son ml/s) y el Cuadro 1.4 rotula el nivel "(m)" (son cm).
    La notación "E–0.3" está por E-03 en los Ej. 3 y 4. La ecuación de Kirkham usa cm/s y la del
    tubo abierto m/s.
13. **Ej. 5 del Anexo III**: el kf impreso 2.23E-05 cm/s es 2.248E-05 al recalcular. Los niveles
    del Cuadro 1.2 son idénticos a los del pozo 2 del Ej. 1 (dato reciclado).

### Criterios contradictorios entre documentos

14. **Diámetro mínimo**: 200 mm (M1, G3) frente a 150 mm (M2).
15. **Velocidad en el conducto**: 0.60-0.90 m/s (M1) frente a 0.60-3.0 m/s (M2) frente a > 0.60 m/s
    sin máximo (G3).
16. **Velocidad de entrada**: 2.5-10 cm/s, con 3 cm/s recomendada (M1, G3), frente a 2.5-5.0 cm/s
    (M2).
17. **Separación de cámaras**: unos 50 m para 200 mm y hasta 100 m para > 200 mm (M1, G3), frente a
    un máximo de 100 m para 200 mm y 150 m hasta 600 mm (M2).
18. **Forro filtrante**: el Cuadro 9.1 da alturas de 5/5/10 cm y diámetros 0.5-4 / 2-15 / 5-40 mm.
    La Fig. 9.3 da 0.15 m por capa y rótulos 2-4 / 6-15 / 19-40 mm. En M2 los espesores son
    "mínimos". M1 dice que el espesor "no excede los 5 ó 10 cms"; G3 dice "entre 5 y 10 cm".
19. **Entablado de seguridad**: 10-20 cm (M1) frente a 15-20 cm (M2).
20. **Coeficiente de almacenamiento**: el texto dice que varía de 10⁻⁵ a 10⁻³, pero el ejemplo usa
    S = 0.01 (M1 p. 12). Además, en las fórmulas de caudal, "S" se define como porosidad efectiva y
    se usa 0.3.

### Erratas y tablas

21. **Ancho de zanja** (M2 p. 12): para Ø 600 mm está impreso "120" mm, valor imposible (es menor
    que el del Ø 500). No se corrige; probablemente es 1200, por la secuencia 900 → ? → 1300.
22. **Tabla de Hooghoudt**, celdas sospechosas (comparadas con la fórmula):
    - Dd = 150, Hd = 2.00: **1.00** (la fórmula da 1.90).
    - Dd = 200, Hd = 3.00: **2.70** (menor que el 2.72 de Dd = 150; la fórmula da 2.79).
    - Dd = 25, Hd = 2.25: **1.69**, igual al valor de Hd = 2.50 (la fórmula da 1.61).
    - Dd = 250, Hd = 45: **13.8**, repetido de Hd = 40 (la fórmula da 14.08).
    - El encabezado de M2 sale con "L/D" en la extracción de texto y la fila ∞ como "8"; la imagen
      muestra Dd/Hd y ∞.
23. **Referencias rotas**: M2 §5.3e remite a la "figura 12", que no existe (M2 solo tiene 9
    figuras). En G3, la Fig. 6 está rotulada "Sección longitudinal" pero es el sello impermeable
    (corte transversal). M1 dice "The Desing of Small Dams" [sic].
24. **Fig. 10.1 (entibado)**: los rangos de profundidad están garabateados ("0 - 250", "250 - 0",
    "5 - 750"). La interpretación del §6 no está verificada.
25. **Fig. 9.2**: no se explica el significado del trazo grueso o fino en los cortes (zona ciega o
    zona ranurada), ni la orientación de los sectores de 145°, 180° y 90°.
26. **Ecuación "general" de Dupuit** (p. 22): se presenta q = (H² − Hd²)·kf/R como "general" y
    luego se usa como la de "ambas caras". Hay que definir explícitamente si R es la distancia por
    lado (la app debe documentarlo).
27. **Ej. 2 del Anexo II**: aplica la fórmula de "una cara / 2R" con R = D = 25 m, es decir, la
    fórmula A2 de recarga superficial, pero la rotula como L·(H² − Hd²)·kf/(2·R).
28. **Faltan en todos los documentos**:
    - fórmula de flujo parcial (y/D);
    - criterio de número de filas o espaciamiento de orificios (solo la figura);
    - planta tipo;
    - dimensiones del pozo colector;
    - tablas de S e i;
    - tratamiento de acuíferos confinados.

### Ilegible

- Fig. 1.4 del Anexo II: "Ø = 27.5" sin significado claro.
- Fig. 9.3: el rótulo "19 - 40 mm" de la capa 3 se lee con dificultad a 300 dpi; el "19" es
  probable pero no seguro.
- Ábaco del Anexo IV: solo admite lectura gráfica aproximada.
