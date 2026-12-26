# Extracción Villón Béjar, "Diseño de Estructuras Hidráulicas": capítulos 1 y 2

Fuente: PDF `..._P1.pdf`, páginas 7–21 del PDF (cada página del PDF trae dos páginas del libro, la par a la izquierda).
Correspondencia: página del PDF n → páginas del libro 2n-2 (izq.) y 2n-1 (der.). Ej.: PDF 11 = libro 20 | 21.
Todas las ecuaciones y tablas se verificaron contra la imagen de la página (en tablas finas, a 220 dpi).
Convención de escritura: `^` = potencia, `sqrt()` = raíz, `ctg` = cotangente, `tg` = tangente.

> **AVISO IMPORTANTE PARA PRUEBAS:** ninguno de los dos "ejemplos" de estos capítulos trae solución impresa.
> El libro solo enuncia los datos (p. 28 y p. 40). Los valores numéricos de la §1.6.2 los **calculé yo**
> con las ecuaciones del libro y el Programa 1.1. **No son valores del libro.** Sirven como referencia
> derivada y deben marcarse así en las pruebas.

---

## CAPÍTULO 1: TRANSICIONES EN CANALES (libro pp. 13–28)

### 1.1 Qué es (p. 13–14)
Una transición es una estructura que modifica gradualmente la sección transversal de un canal cuando se unen
dos tramos con distinta forma de sección, pendiente o dirección. Busca que el cambio no sea brusco, para reducir
las pérdidas de carga. Se usa a la entrada y/o salida de tomas, rápidas, caídas, desarenadores, puentes canal,
alcantarillas, sifones invertidos, etc. (p. 14).
El libro presenta dos métodos:
- (a) **Transición recta**: diseño simplificado, solo da la longitud (pp. 14–16).
- (b) **Transición alabeada, método racional**: para régimen subcrítico. Da la longitud y la geometría (ancho de
  solera, talud y cota de fondo) en cada sección, y los tirantes por la ecuación de la energía (pp. 17–27).

### 1.2 Procedimiento de diseño

**A. Transición recta (pp. 14–16)**
1. Calcular los espejos de agua T1 (aguas arriba) y T2 (aguas abajo) de los dos tramos.
2. Calcular la longitud con la ec. (1.2), usando α = 22°30'. Es "la que se aplica en forma práctica" (p. 16).
   Como alternativa, con α = 12°30' (Hinds / USBR) se obtienen las pérdidas mínimas, pero L sale más larga.

**B. Transición alabeada, método racional, régimen subcrítico (pp. 17–21; orden del libro y del Programa 1.1, pp. 24–27)**
Notación de la Fig. 1.3 (p. 17–18): sección rectangular intermedia ("medidor", ancho bf, talud 0) y canal
trapezoidal (ancho bc, talud Zc, tirante yc). Secciones: aa = inicio de la contracción (fin del canal de llegada);
bb = fin de la contracción (inicio del canal intermedio); ff = inicio de la expansión (fin del canal intermedio);
cc = fin de la expansión (inicio del canal de salida). Las ecuaciones están escritas para la **expansión**
(f → c). Para la **contracción**, sustituir: ba = bc, bb = bf, Za = Zc, Zb = Zf (nota de la Tabla 1.1, p. 23).
x se mide desde la sección rectangular.

Pasos según el Programa 1.1:
1. Datos: Q, bc, bf, Zc, Zf (= 0 en la sección rectangular), yc (tirante del canal trapezoidal, conocido, p. ej.
   por Manning), Δh (desnivel de fondo total, "HZ"), K (coeficiente de pérdida).
2. Calcular el tirante yf en la sección rectangular con la ecuación de la energía entre f y c, que incluye la pérdida
   de Hinds. Se resuelve por Newton-Raphson (ver ec. B6–B8).
3. Calcular la longitud L (ec. B1). El programa la redondea: `L = INT(L) + 1`.
4. Número de tramos: si L > 5, N = L; si no, N = 2·L. Paso Δx = L/N.
5. Para cada sección i = 0..N (x = i·L/N): ancho b (ec. B2/B3), talud Z (ec. B4) y desnivel de fondo Δh_i (ec. B5).
6. Recorrer la transición sección por sección. Para i → i+1, aplicar la energía con la pérdida de Hinds y una caída de
   fondo Δh/N, y resolver y(i+1) por Newton-Raphson. Luego calcular A, V = Q/A y E = y + V²/19.62 en cada sección.
7. Definir el bordo libre (p. 23).

### 1.3 Ecuaciones

| Id | Ecuación (texto plano) | Variables y unidades | Pág. |
|---|---|---|---|
| A0 | tg α = ((T1 − T2)/2) / L | geometría de la Fig. 1.2 | 15 |
| A1 (1.1) | L = (T1 − T2) / (2·tg α) = ((T1 − T2)/2)·ctg α | L = longitud de la transición, m; T1, T2 = espejos de agua, m; α = ángulo que forman los espejos de agua | 16 |
| A2 | L = (T1 − T2)/(2·tg 12°30') = ((T1 − T2)/2)·ctg 12°30' | α = 12°30' (Julian Hinds, Bureau of Reclamation): pérdidas mínimas | 16 |
| A3 (1.2) | L = (T1 − T2)/(2·tg 22°30') = ((T1 − T2)/2)·ctg 22°30' | α hasta 22°30' (antigua Comisión Nacional de Irrigación de México): ecuación práctica | 16 |
| B1 | L = 4.7·b + 1.65·Zc·yc, con b = (bc − bf)/2 | L = longitud de la transición (m); Zc = talud del canal trapezoidal (canal de salida); yc = tirante en el canal de salida (m); bc = ancho de solera del canal de salida trapezoidal (m); bf = ancho de solera del canal intermedio rectangular (m) | 19 |
| B2 | (b − bf)/(bc − bf) = (x/L)·[1 − (1 − x/L)^nb] | b = ancho de solera a la distancia x (m); x medido desde la sección rectangular (m) | 19 |
| B3 | b = bf + (bc − bf)·(x/L)·[1 − (1 − x/L)^nb] | forma despejada de B2 | 19 |
| B3a | nb = 0.8 − 0.26·Zc^(1/2) | Zc = talud del canal trapezoidal | 20 |
| B4 | Z = Zc·[1 − (1 − x/L)^(1/2)] | Z = talud a la distancia x; Zc = talud del canal trapezoidal | 20 |
| B5 | Δh_i = (Δh/L)·x | Δh_i = desnivel del fondo en la sección; Δh = desnivel total entre la sección rectangular y la trapezoidal (m) | 20 |
| B5a | Δh_(i,i+1) = (Δh/L)·(x_(i+1) − x_i) | desnivel entre secciones consecutivas | 20–21 |
| B6 | E1 = E2 + hf(1-2) | E1, E2 = energía total en las secciones 1 y 2 (m) | 21 |
| B7 | E = H + y + v²/(2g) | H = carga de posición; y = tirante (carga de presión); v²/2g = carga de velocidad (m) | 21 |
| B8 | hf(1-2) = K·(v1²/(2g) − v2²/(2g)) | pérdida entre las secciones 1 y 2, "de acuerdo a Hind". Salida (expansión): K = 0.20. Entrada (contracción): K = 0.10 (ver la observación O1) | 21 |

Formas operativas del Programa 1.1 (pp. 24–27), transcritas del código, con g = 9.81 (2g = 19.62):
- `C1 = (1 - K) * Q^2 / 19.62`
- `AC = (BC + ZC*YC)*YC` ; `C = YC + C1/AC^2 - HZ`. Ecuación que se resuelve para YF en la sección rectangular (B = BF, Z = ZF):
  `F(y) = y + C1/A(y)^2 - C = 0`, con `A = (B + Z*y)*y`, `T = B + 2*Z*y`.
- Newton: `D = 1 - 2*C1*T/A^3` ; `y_new = y - F/D` ; tolerancia `E = 0.0001` sobre |F| ; valor inicial `y = 1`.
- Longitud: `B1 = (BC-BF)/2` ; `L = 4.7*B1 + 1.65*ZC*YC` ; `L = INT(L) + 1`.
- Tramos: `IF L > 5 THEN N = L ELSE N = 2*L`.
- `NB = .8 - .26*SQR(ZC)` ; para I = 0..N con X = I·L/N:
  `B(I) = (BC-BF)*X*(1-(1-X/L)^NB)/L + BF` ; `Z(I) = ZC*(1-SQR(1-X/L))` ; `HZ(I) = HZ*X/L`.
- Marcha: `y(0) = YF`. Para cada I: `A(I) = (B(I)+Z(I)*y(I))*y(I)` ; `V(I) = Q/A(I)` ; `E(I) = y(I) + V(I)^2/19.62` ;
  `C = y(I) + C1/A(I)^2 + HZ/N`. Con B = B(I+1), Z = Z(I+1) y valor inicial y = YF, se resuelve F(y) = 0 por Newton y se toma `y(I+1) = y`.
- Derivación (mía, consistente con el código): y1 + v1²/2g + Δz = y2 + v2²/2g + K(v1² − v2²)/2g ⇒
  y1 + (1−K)·v1²/2g + Δz = y2 + (1−K)·v2²/2g. El fondo baja de f hacia c (Fig. 1.5): la sección rectangular está Δh más alta.

### 1.4 Tablas

**Tabla 1.1 "Coeficientes de pérdidas recomendadas en transiciones" (p. 23).** No cita fuente.

| Tipo de transición | Ke | Ks |
|---|---|---|
| Curvado | 0.10 | 0.20 |
| Cuadrante cilíndrico | 0.15 | 0.25 |
| Simplificado en línea recta | 0.20 | 0.30 |
| Línea recta | 0.30 | 0.50 |
| Extremos cuadrados | 0.30 | 0.75 |

Nota bajo la tabla (p. 23): para una transición de entrada (contracción), según la Fig. 1.3, sustituir
ba = bc, bb = bf, Za = Zc, Zb = Zf.

**Figura 1.4 "Coeficientes de pérdida de energía" (p. 22).** Cinco esquemas isométricos (I a V) con dos columnas.
Encabezados de columna: "Pérdida en la entrada Factor Ke" y "Pérdida a la salida Factor Ks".

| Tipo | Ke (entrada) | Ks (salida) |
|---|---|---|
| I (extremo cuadrado, muro recto) | 0.50 | 1.00 |
| II | 0.30 | 0.60 |
| III | 0.25 | 0.50 |
| IV | 0.20 | 0.40 |
| V (alabeada) | 0.10 | 0.20 |

(Los tipos I–V solo se identifican por dibujo; el libro no los nombra. La descripción entre paréntesis es mía.)

### 1.5 Valores y criterios recomendados
- α = 12°30': pérdidas mínimas (Hinds, USBR) (p. 16).
- α hasta 22°30' sin cambio brusco (Comisión Nacional de Irrigación de México). La ec. (1.2) es la de uso práctico (p. 16).
- Coeficiente de Hinds: K = 0.20 para expansión y K = 0.10 para contracción (p. 21). Otros valores en la Tabla 1.1 y la Fig. 1.4.
- Método racional: aplica a **régimen subcrítico** (título, p. 17).
- Redondeo de L hacia arriba al entero siguiente: `INT(L)+1`. N = L si L > 5 m; si no, N = 2L (Programa 1.1, p. 25).
- Bordo libre en transiciones (p. 23):
  1. En la parte adyacente al canal:
     - canal revestido: igual al bordo libre del canal;
     - canal en tierra: 0.15 m para tirantes hasta 0.40 m; 0.25 m para tirantes de 0.40 m a 0.60 m;
       0.30 m para tirantes de 0.60 m a 1.50 m. (No da valor para tirantes > 1.50 m.)
  2. En la parte adyacente al acueducto (canal rectangular): igual al bordo libre del acueducto.

### 1.6 Ejemplo (p. 28): "Ejemplo de diseño hidráulico de una transición de salida"

#### 1.6.1 Datos impresos (lo único que trae el libro)
- Q = 5 m³/s.
- Canal rectangular (aguas arriba, sección f): ancho de solera 3 m, n = 0.015. **No da pendiente.**
- Canal trapezoidal (aguas abajo, sección c): talud 1.5, ancho de solera 5 m, pendiente 0.5 ‰ (S = 0.0005), n = 0.025.
- Desnivel de fondo entre ambos tramos: 0.10 m. Según la Fig. 1.5, el fondo baja de f a c.
- K = 0.2.
- Diseñar la transición: (a) recta; (b) alabeada.
- Fig. 1.5 (planta y perfil): cotas 3.00 (ancho en f) y 5.00 (ancho en c); 0.10 = desnivel de fondo.
- **El libro NO imprime ningún resultado** (la página siguiente ya es el capítulo 2).

#### 1.6.2 Solución de referencia calculada por el extractor (NO impresa en el libro)
Método: yc por Manning en el canal trapezoidal; recta con ec. (1.2) y T rectangular = 3 m; alabeada con el
Programa 1.1 reproducido en Python (g = 9.81; tolerancia |F| < 1e-4; valores iniciales del programa).
- yc = 1.0207 m; Ac = 6.6660 m²; vc = 0.7501 m/s; Tc = 5 + 2·1.5·yc = 8.0620 m; Ec = 1.0493 m.
- **Recta:** L = (8.0620 − 3)/(2·tg 22.5°) = 6.110 m (≈ 6.1 m). Con 12°30' resultaría 11.417 m.
- **Alabeada:** C1 = 0.8·25/19.62 = 1.01937; yf = 0.7326 m; vf = 2.2750 m/s.
  L = 4.7·1 + 1.65·1.5·1.0207 = 7.226 m → INT + 1 = 8 m. N = 8 (L > 5); nb = 0.8 − 0.26·sqrt(1.5) = 0.48157.

| i | x (m) | b (m) | Z | Δh_i (m) | y (m) | V (m/s) | E (m) |
|---|---|---|---|---|---|---|---|
| 0 | 0 | 3.000 | 0.000 | 0.000 | 0.733 | 2.275 | 0.9964 |
| 1 | 1 | 3.016 | 0.097 | 0.013 | 0.781 | 2.070 | 0.9998 |
| 2 | 2 | 3.065 | 0.201 | 0.025 | 0.825 | 1.876 | 1.0045 |
| 3 | 3 | 3.152 | 0.314 | 0.038 | 0.865 | 1.689 | 1.0102 |
| 4 | 4 | 3.284 | 0.439 | 0.050 | 0.901 | 1.508 | 1.0168 |
| 5 | 5 | 3.471 | 0.581 | 0.062 | 0.934 | 1.335 | 1.0243 |
| 6 | 6 | 3.731 | 0.750 | 0.075 | 0.963 | 1.166 | 1.0325 |
| 7 | 7 | 4.107 | 0.970 | 0.088 | 0.991 | 0.996 | 1.0413 |
| 8 | 8 | 5.000 | 1.500 | 0.100 | 1.021 | 0.750 | 1.0494 |

Comprobación de cierre: y(8) = 1.021 ≈ yc, como debe ser. E es la energía específica medida desde el fondo
local: crece hacia aguas abajo porque el fondo baja.

### 1.7 Problemas detectados en el capítulo 1
- **O1 (subíndices Ke/Ks contradictorios).** En la p. 21 el texto dice "salida (expansión) K = Ke = 0.20; entrada
  (contracción) K = Ks = 0.10". En la Fig. 1.4 (p. 22), en cambio, **Ke = pérdida en la entrada** y **Ks = pérdida a la
  salida**, y Ks > Ke en toda la Tabla 1.1. Los valores 0.10 y 0.20 coinciden con la fila "Curvado" y el tipo V si
  Ke = entrada (0.10) y Ks = salida (0.20). Conclusión: el texto de la p. 21 tiene los subíndices invertidos; los
  valores numéricos sí son correctos (expansión 0.20 > contracción 0.10). En el código conviene usar nombres sin
  ambigüedad (K_contraccion, K_expansion).
- **O2.** La Tabla 1.1 y la Fig. 1.4 no coinciden fila por fila. La Tabla tiene 5 tipos con nombre y la Fig. 1.4 tiene
  5 tipos (I–V) con valores 0.50/1.00, 0.30/0.60, 0.25/0.50, 0.20/0.40, 0.10/0.20. Solo coinciden "Curvado" con V y,
  parcialmente, "Línea recta" (0.30/0.50) con II (0.30/0.60). Ninguna de las dos cita fuente.
- **O3.** En B8, el libro define hf(1-2) como "pérdida por cambio de dirección entre las secciones 1 y 2". En realidad
  es la pérdida por transición (cambio de velocidad). La redacción es engañosa, pero la fórmula es clara.
- **O4.** En B1 la variable b = (bc − bf)/2 reutiliza el símbolo b, que en B2 y B3 es el ancho variable de solera. No hay
  que confundirlas (el programa la llama B1).
- **O5 (Programa 1.1).** El arreglo `HZ(I)` no está en el `DIM` (solo están B, Z, y, V, E, A con 20 elementos). En
  QuickBASIC, un arreglo no dimensionado admite índices 0..10, así que con N > 10 daría "Subscript out of range". Además,
  todos los arreglos admiten como máximo N = 20. En la p. 24 el texto extraído decía "ANCHO DE SOLERA PC"; la imagen dice "BC".
- **O6.** El enunciado del ejemplo no da la pendiente del canal rectangular. Basta con la energía (así lo hace el
  programa), pero yf queda determinado por la condición aguas abajo, no por Manning.
- **O7.** Las ecs. A1–A3 escriben (T1 − T2), lo que supone T1 > T2 (contracción, Fig. 1.2). Para una expansión
  (el ejemplo) se usa |T1 − T2|.
- **O8.** El libro no tiene solución impresa del ejemplo (ver §1.6.2).

---

## CAPÍTULO 2: PÉRDIDAS POR INFILTRACIÓN EN CANALES (libro pp. 29–40)

### 2.1 Qué es (pp. 29–31)
Estima el caudal que se pierde por infiltración a lo largo de un canal, revestido o no, en m³/s por km. Con eso se
obtiene el caudal al final de un tramo y se decide si conviene revestir. Las pérdidas reducen la eficiencia, elevan
el nivel freático y favorecen la salinización (p. 30). Los factores que influyen son (pp. 30–31): la permeabilidad del
lecho; la edad del canal (pierde más recién construido y luego menos por colmatación); el caudal (las pérdidas son
proporcionalmente menores en canales grandes); y la longitud (las pérdidas son directamente proporcionales a ella).

### 2.2 Procedimiento
Métodos (p. 31): (1) medida directa en campo; (2) fórmulas empíricas.
1. **Medida directa, método de entrada y salida (p. 31, Fig. 2.1, p. 32):** pérdidas = Qe − Qs. Los caudales se
   aforan con molinete, vertedero o Parshall. La exactitud depende del aforo. No interrumpe el canal y cuesta poco.
2. **Medida directa, tramo aislado (estanque) (p. 31, Fig. 2.2, p. 32):** se cierra el tramo con rellenos de tierra y se
   mide el descenso del agua en 24 h; se aplica la ec. 2.0. Es costoso e interrumpe el servicio.
3. **Fórmulas empíricas (pp. 33–37):** dan una estimación preliminar para canales no revestidos. Se elige la fórmula,
   se toma el coeficiente de suelo de su tabla y se calcula P en m³/s-km.
4. **Pérdidas totales (p. 38):** con el porcentaje de Kostiakov r = a/Q^n, Q = Q0·(1 − r·L).
5. **Canales revestidos (p. 39):** criterio de Davis para decidir si se reviste; reducción de Hinds; factor de Uginchus
   (0.13) o su fórmula experimental.

### 2.3 Ecuaciones

| Id | Ecuación | Variables y unidades | Pág. |
|---|---|---|---|
| 2.0a | pérdidas = Qe − Qs | caudales de entrada y salida del tramo | 32 (Fig. 2.1) |
| 2.0 (sin número) | S = W·(y1 − y2)·L / (p·L) | S = infiltración media a lo largo de L, en m³/m²-24 horas; W = espejo de agua medio en el tramo estancado; y1 = tirante al inicio de la medición; y2 = tirante al cabo de 24 h; p = perímetro promedio; L = longitud del tramo | 33 |
| 2.1 Ingham (1896, canales de Punjab, India) | P = 0.0025·sqrt(y)·(b + 2·Z·y) | P = pérdidas, m³/s-km; b = ancho de solera, m; y = tirante, m; Z = talud | 33 |
| 2.2 Etcheverry (1915) | P = 0.0064·Ce·sqrt(y)·(b + 1.33·y·sqrt(1 + Z²)) | Ce = coeficiente de permeabilidad (tabla 2-A); resto como 2.1 | 34 |
| 2.3 Pavlovski (1924) | P = 1000·K·[b + 2·y·(1 + Z)] | K = coeficiente de permeabilidad, **m/s** (tabla 2-B en cm/s; hay que convertir) | 34 |
| 2.4 Davis-Wilson | P = Cd·y^(1/3)·(b + 2·y·sqrt(1 + Z²)) / (8861 + 8·sqrt(v)) | v = velocidad media, m/s; Cd = "coeficiente que representa la permeabilidad, en m/s" (ver O-c); tabla 2-C | 35 |
| 2.5 Punjab | P = Cp·Q^0.563 | Q = caudal, m³/s; Cp según suelo (tabla 2-D) | 36 |
| 2.6 Kostiakov | P = 1000·K·(b + 2.4·y·sqrt(1 + Z²)) | K = coeficiente de permeabilidad, m/s | 36–37 |
| 2.7 E. A. Moritz | P = 0.0375·Cm·A^(1/2) = 0.0375·Cm·Q^(1/2)/v^(1/2) | A = área hidráulica, m²; Q = caudal, m³/s; v = velocidad, m/s; Cm según material (tabla 2-E) | 37 |
| 2.8 Kostiakov, porcentaje | r = a / Q^n | a, n = constantes del suelo; n = 0.3 (impermeable) a 0.5 (muy permeable), valor medio 0.4. El libro no da valores de a | 38 |
| 2.9 | Q = Q0 − P ; P = Q0·r·L ; Q = Q0 − Q0·r·L ; Q = Q0·(1 − r·L) | Q0 = caudal al inicio, m³/s; Q = caudal al final, m³/s; L = longitud del tramo, **km**; r se supone constante. Si r es variable, usar el promedio entre r0 (para Q0) y r final, o solo r final como margen de seguridad | 38 |
| 2.10 Uginchus (canal revestido) | P = K·(y/e)·(b + y·sqrt(1 + Z²))·1000 | P = m³/s-km; K = permeabilidad del revestimiento de hormigón, en m/s ("varía de 10^-5 cm/s a 10^-7 cm/s"); e = espesor del revestimiento, m; b, y, Z como antes | 39 |

Todas las fórmulas empíricas (2.1–2.7) son para canales **no revestidos** (p. 33).

### 2.4 Tablas

**Tabla 2-A, Etcheverry, coeficiente Ce (p. 34).** Sin número ni fuente.

| Clase de suelo | Ce |
|---|---|
| Arcillosos | 0.25 - 0.50 |
| Franco arcillosos | 0.50 - 0.75 |
| Limosos y francos | 0.75 - 1.00 |
| Franco arenosos | 1.00 - 1.50 |
| Arenas finas | 1.50 - 1.75 |
| Arenas gruesas | 2.00 - 2.50 |
| Gravas | 2.50 - 6.00 |

**Tabla 2-B, coeficiente de permeabilidad K, "como orientación" (p. 35),** para Pavlovski y Kostiakov. Sin fuente.

| Clase de suelo | K (cm/s) |
|---|---|
| Grava | 10^2 - 10^-1 |
| Arena gruesa | 10^-1 - 10^-3 |
| Arena fina | 10^-2 - 10^-4 |
| Tierra arenosa | 10^-3 - 10^-5 |
| Tierra franco arcillosa | 10^-5 - 10^-9 |
| Tierra franca | 10^-4 - 10^-7 |
| Limo | 10^-4 - 10^-5 |
| Arcilla | 10^-6 - 10^-8 |
| Arcilla compacta | 10^-7 - 10^-10 |

**Tabla 2-C, Davis-Wilson, coeficiente Cd (p. 36).** Sin fuente.

| Material | Cd |
|---|---|
| Hormigón de 10 cm de espesor | 1 |
| Arcilla de 15 cm de espesor | 4 |
| Enlucido de cemento de 2.5 cm | 6 |
| Suelo arcilloso | 12 |
| Suelo franco arcilloso | 15 |
| Suelo franco | 20 |
| Suelo franco arenoso | 25 |
| Suelo arcillo limoso | 30 |
| Arena | 40 - 70 |

**Tabla 2-D, Punjab, Cp (p. 36).**

| Material | Cp |
|---|---|
| Suelos muy permeables | 0.03 |
| Suelos comunes (medios) | 0.02 |
| Suelos impermeables | 0.01 |

**Tabla 2-E, Moritz, Cm (p. 37).**

| Material | Cm |
|---|---|
| Franco arcilloso impermeable | 0.08 - 0.11 |
| Franco arcilloso semi-impermeable sobre arcilla compacta, a profundidad no mayor de 1 m bajo el fondo del canal | 0.11 - 0.15 |
| Franco arcilloso ordinario, limo | 0.15 - 0.23 |
| Franco arcilloso con arena o grava, grava cementada (conglomerados), arcilla y arena | 0.23 - 0.30 |
| Franco arenoso | 0.30 - 0.45 |
| Suelos arenosos sueltos | 0.45 - 0.55 |
| Suelos arenosos con grava | 0.55 - 0.75 |
| Roca desintegrada con grava | 0.75 - 0.90 |
| Suelo con mucha grava | 0.90 - 1.90 |

### 2.5 Valores y criterios recomendados
- Davis: revestir todo canal cuyas pérdidas por infiltración excedan 0.46 m/día (5.3 × 10^-4 cm/s) (p. 39).
- Hinds: un revestimiento de 3" (7.62 cm) de hormigón de buena calidad reduce las pérdidas a 0.0122 m/día; el libro
  pone entre paréntesis "1.41 × 10^-7 cm/s" (ver O-a) (p. 39).
- Uginchus: pérdidas en un canal revestido = factor × pérdidas del mismo canal sin revestir. Para un revestimiento de
  hormigón de 7.5 cm, el factor es 0.13 (p. 39).
- K del revestimiento de hormigón: de 10^-5 a 10^-7 cm/s (p. 39).
- Kostiakov: n entre 0.3 y 0.5, valor medio 0.4 (p. 38).
- Las pérdidas no son un porcentaje constante de Q: aumentan cuando Q disminuye (p. 38).

### 2.6 Ejemplo (p. 40): "Ejemplo de cálculo"
**Datos impresos, completos:** proyecto Bagatzi; canal trapezoidal de 9 km de longitud, talud 1.5, pendiente 0.8 ‰,
Q = 2 m³/s, terreno franco arcilloso. Calcular:
- pérdidas/km;
- caudal final;
- pérdidas si el canal se reviste con hormigón de 10 cm de espesor, con K = 2 × 10^-6 cm/s.

Nota del libro: las dimensiones del canal trapezoidal deben obtenerse para (1) una sección cualquiera y (2) una sección
de mínima infiltración.

**El libro NO imprime la solución.** Además, el enunciado **no da el coeficiente de rugosidad n ni el ancho b**, así que
no se puede reproducir una solución única sin suponer datos. Tampoco dice qué fórmula usar. Además, la condición de
"mínima infiltración" no está definida en este capítulo (es de otro texto del autor). Coeficientes de tabla aplicables a
"franco arcilloso": Ce = 0.50–0.75 (Etcheverry); Cd = 15 (Davis-Wilson); K = 10^-5 – 10^-9 cm/s (tabla 2-B); Cm según
la subclase (0.08–0.30); Cp ("medio") 0.02.
No reporto valores calculados para este ejemplo: dependerían de supuestos (n, b, fórmula) que el libro no fija.

### 2.7 Problemas detectados en el capítulo 2
- **O-a (unidades, Hinds, p. 39).** 0.0122 m/día = 1.41 × 10^-7 **m/s** = 1.41 × 10^-5 cm/s. El libro dice
  "1.41 × 10^-7 cm/s", que es incorrecto por un factor 100 (debería decir m/s). Davis sí es coherente:
  0.46 m/día = 5.32 × 10^-6 m/s = 5.3 × 10^-4 cm/s ✓.
- **O-b (Uginchus, p. 39).** K se define "en m/s" pero su rango se da en cm/s (10^-5 a 10^-7); hay que convertir
  (÷100). El dato del ejemplo, K = 2 × 10^-6 cm/s, equivale a 2 × 10^-8 m/s. Además, el término (b + y·sqrt(1+Z²)) lleva
  **una sola** pared inclinada, mientras que el perímetro mojado es b + 2y·sqrt(1+Z²). Puede ser una errata o la forma
  original; no lo pude verificar. Se transcribió tal cual.
- **O-c (Davis-Wilson, pp. 35–36).** Cd se dice "en m/s", pero la tabla da valores de 1 a 70, que no son plausibles
  como m/s. La constante 8861 + 8·sqrt(v) sugiere una conversión de unidades cuyo origen no se indica. Se transcribió tal cual.
- **O-d (tabla Ce, p. 34).** Hay un hueco entre "Arenas finas" (hasta 1.75) y "Arenas gruesas" (desde 2.00). Así está impreso.
- **O-e (tabla K, p. 35).** Los rangos están escritos de mayor a menor (p. ej. 10^2 - 10^-1). "Tierra franco arcillosa
  10^-5 - 10^-9" abarca 4 órdenes de magnitud. Lectura verificada a 220 dpi; legible.
- **O-f.** Ingham (2.1) usa (b + 2Zy), que es el ancho superior T, no el perímetro. Así está impreso.
- **O-g.** La ec. 2.0 (S = W(y1−y2)L/(pL)) no tiene número y su L se cancela; así está impreso. La unidad es m³/m²
  por 24 h (= m/día).
- **O-h.** En la ec. 2.9, L va en km y r es una fracción por km (implícito). El libro no da valores de a.
- **O-i.** El ejemplo tiene datos incompletos (faltan n y b) y no tiene solución impresa (ver §2.6).
- Ilegibles: ninguno. Todas las ecuaciones y tablas se leyeron con claridad en la imagen.
