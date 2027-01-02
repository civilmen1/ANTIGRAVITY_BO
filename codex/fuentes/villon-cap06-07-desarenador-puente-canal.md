# Extracción Villón Béjar, "Diseño de Estructuras Hidráulicas": Cap. 6 Desarenadores y Cap. 7 Puente canal

Fuente verificada contra las imágenes de página (no solo contra el texto OCR).
- Cap. 6: P2 (`99198ad8…_P2.pdf`), páginas PDF 19–30 (libro pp. 96/97–115) y P3 (`93e26a98…_P3.pdf`), páginas PDF 1–2 (libro pp. 116–119).
  Ojo: en P2 las páginas PDF 23–24 y 25–26 son las mismas páginas del libro (104/105 y 106/107 están **duplicadas** en el escaneo).
- Cap. 7: P3, páginas PDF 3–9 (libro pp. 121–132). La p. 120 es blanca/portadilla y la p. 133 no tiene contenido del capítulo.

Convención: `^` potencia, `sqrt()` raíz, `tg` tangente, ángulos en grados sexagesimales donde el libro lo indica. "[p. N]" = página impresa del libro.

> **AVISO GENERAL IMPORTANTE:** en ninguno de los dos capítulos el libro trae la **solución** de su ejemplo. Solo imprime el enunciado y los datos (desarenador: p. 118–119; puente canal: p. 132). Así que no hay resultados intermedios ni finales del libro que sirvan como valores de prueba. En la sección 6 de cada capítulo transcribo los datos tal como están impresos. En el capítulo 6 agrego un cálculo de control mío, marcado como **NO IMPRESO EN EL LIBRO**.

---

# CAPÍTULO 6: DESARENADORES (pp. 97–119)

## 6.1 Qué es y sus partes

**Definición [p. 97]:** "Los desarenadores (figura 6.1) son obras hidráulicas que sirven para separar (decantar) y remover (evacuar) después, el material sólido que lleva el agua de un canal."

**Perjuicios del material sólido [p. 98]:** (1) se deposita en el fondo de los canales y reduce su sección, lo que sube el costo de mantenimiento y obliga a interrumpir el servicio; (2) en plantas hidroeléctricas desgasta las turbinas, tanto más rápido cuanto mayor es la velocidad.

**Clases de desarenadores [p. 98]:**
1. Según su operación:
   - *De lavado continuo*: la sedimentación y la evacuación ocurren a la vez.
   - *De lavado discontinuo (intermitente)*: almacena los sedimentos y luego los expulsa en movimientos separados.
2. Según la velocidad de escurrimiento:
   - *De baja velocidad*: v < 1 m/s (0.20–0.60 m/s).
   - *De alta velocidad*: v > 1 m/s (1–1.5 m/s).
3. Según la disposición:
   - *En serie*: dos o más depósitos, uno a continuación del otro.
   - *En paralelo*: dos o más depósitos distribuidos en paralelo, cada uno diseñado para una fracción del caudal derivado.

**Desarenadores de lavado intermitente [p. 99]:** son el tipo más común. El lavado se hace en el menor tiempo posible para perder poca agua. Fases del desarenamiento: fase de sedimentación y fase de purga (evacuación).

**Figura 6.2 [p. 99], esquema de un desarenador de lavado intermitente.** Rótulos tal como aparecen: *canal de llegada*, *compuerta de admisión*, *transición*, *cámara de sedimentación*, *canal directo*, *vertedero*, *compuerta de lavado*, *canal de lavado*, *canal de salida*.

**Elementos de un desarenador [pp. 100–103]:**
1. **Transición de entrada:** une el canal con el desarenador.
2. **Cámara de sedimentación:** las partículas caen al fondo porque la velocidad baja al aumentar la sección. Su sección transversal puede ser rectangular (sencilla de construir, pero cara, porque las paredes son muros de sostenimiento) o trapezoidal simple o compuesta (más eficiente y económica, porque las paredes son solo revestimiento). Para facilitar el lavado, el fondo cae hacia el centro con una **pendiente transversal de 1:5 a 1:8**.
3. **Vertedero:** está al final de la cámara y por él pasa el agua limpia al canal. Las capas superiores son las primeras en limpiarse, y por eso el agua sale por un vertedero, en lo posible con descarga libre. Como el ancho de la cámara casi nunca basta para un vertedero recto perpendicular al flujo, **se ubica en curva**: empieza en uno de los muros laterales y llega hasta cerca de la compuerta de desfogue [p. 102].
4. **Compuerta de lavado:** desaloja los materiales depositados. El fondo tiene una **gradiente fuerte del 2 al 6 %** hacia la compuerta. El aumento de profundidad que produce esa gradiente no entra en el tirante de cálculo: ese volumen adicional sirve de depósito para las arenas entre dos lavados [p. 102]. Las compuertas de lavado se diseñan para un **caudal igual al que trae el canal más el caudal de lavado**, que es el volumen del desarenador dividido entre el tiempo de lavado [p. 103]. El fondo de la(s) compuerta(s) debe quedar más alto que el punto del río al que se descarga, y la gradiente debe dar una velocidad de **3–5 m/s** para que el lavado sea rápido y eficaz [p. 103].
5. **Canal directo:** mantiene el servicio mientras se lava, repara o inspecciona la cámara. Rodea la cámara. A la entrada lleva dos compuertas, una hacia el desarenador y otra hacia el canal directo. Si el desarenador tiene dos o más cámaras, el canal directo no hace falta [p. 103].

## 6.2 Procedimiento de diseño (orden del libro, "Consideraciones para el diseño hidráulico", pp. 103–118)

1. **Diámetro de las partículas a sedimentar** [pp. 103–104]: se diseña para un diámetro d y se supone que todas las partículas mayores se depositan. Valores usuales: 0.25 mm en centrales hidroeléctricas y hasta 0.5 mm en riego. En hidroeléctricas puede tomarse de la Tabla 6.1 (según la altura de caída) o de la Tabla 6.2 (según el tipo de turbina).
2. **Velocidad del flujo v en el tanque** [p. 104]: se considera lenta entre 0.20 y 0.60 m/s. Puede elegirse arbitrariamente o con la fórmula de Camp (E-6.a, con la tabla de `a`).
3. **Velocidad de caída w en aguas tranquilas** [pp. 105–109], por varios métodos:
   - 3.1 Tabla 6.3 (Arkhangelski).
   - 3.2 Nomograma de Sellerio (Fig. 6.3).
   - 3.3 Fórmula de Owens (con la Tabla 6.4).
   - 3.4 Nomograma de Sudry (Fig. 6.4).
   - 3.5 Fórmula de Scotti–Foglieni.
   - Recuadro [p. 109]: **"Para el cálculo de w de diseño, se puede obtener el promedio de los w_s con los métodos enunciados anteriormente."** En algunos casos conviene estudiar en laboratorio la ley de caída de los granos del proyecto.
4. **Dimensiones del tanque** [pp. 109–113]. Proceso [p. 112–113]:
   1. Asumir una profundidad (por ejemplo h = 1.50 m).
   - 1.1 Teoría de simple sedimentación:
     - L = h·v/w (6.4)
     - b = Q/(h·v) (6.1)
     - t = h/w (6.2)
     - V = Q·t
     - Verificar la capacidad del tanque: V = b·h·L
   - 1.2 Efectos retardatorios de la turbulencia:
     - α según Bestelli (6.8)
     - w' según Levin (6.7)
     - w' según Eghiazaroff (6.6)
     - L = h·v/(w − w') (6.5) con cada w'
     - L corregida con K: L = K·h·v/w (6.9)
   - "De los valores de L obtenidos, elegir uno de ellos." Con h, b y L definidos quedan las dimensiones del tanque.
   - Para facilitar el lavado, el fondo lleva una **pendiente del 2 %** que **empieza al terminar la transición** [p. 113].
5. **Longitud de la transición** (fórmula de Hind) [pp. 113–114].
6. **Longitud del vertedero** [pp. 114–116]:
   - 6.1 L del vertedero con h = 0.25 m.
   - 6.2 Ángulo central α (por tanteos, ec. 6.13) y radio R (ec. 6.10).
   - 6.3 Proyección longitudinal L1.
   - 6.4 Longitud promedio L̄.
   - 6.5 Longitud total del tanque L_T.
7. **Cálculos complementarios** [pp. 117–118]:
   - 7.1 Caída del fondo ΔZ.
   - 7.2 Profundidad frente a la compuerta, H.
   - 7.3 Altura de la cresta del vertedero, h_c.
   - 7.4 Dimensiones de la compuerta de lavado (orificio).
   - 7.5 Velocidad de salida.

## 6.3 Ecuaciones

| Id | Ecuación (texto plano) | Variables y unidades | Pág. |
|---|---|---|---|
| E-6.Fr | Q = C·L·h^(3/2) (Francis, vertedero rectangular sin contracciones) | Q caudal (m³/s); C = 1.84 en cresta aguda, C = 2.0 en perfil Creager; L longitud de cresta (m); h carga sobre el vertedero (m) | 101 |
| E-6.Av | A = L·h | área hidráulica sobre el vertedero (m²) | 101 |
| E-6.vv | v = Q/A = C·L·h^(3/2)/(L·h) = C·h^(1/2) | v velocidad sobre el vertedero (m/s) | 101 |
| E-6.hv | h = (v/C)^2 | con v máx = 1 m/s el libro concluye que **h no debe pasar de 25 cm** | 101 |
| E-6.a | v = a·sqrt(d) (cm/s) (Camp) | v velocidad en el tanque (cm/s); d diámetro (mm); a constante según d (tabla abajo) | 104–105 |
| E-6.Ow | w = k·sqrt(d·(ρs − 1)) (Owens) | w velocidad de sedimentación (m/s); d diámetro (**m**); ρs peso específico del material (g/cm³); k según la Tabla 6.4 | 105 |
| E-6.SF | w = 3.8·sqrt(d) + 8.3·d (Scotti–Foglieni) | w (m/s); d diámetro de la partícula (**m**) | 108 |
| (6.1) | Q = b·h·v → b = Q/(h·v) | b ancho del desarenador (m); h profundidad (m); v velocidad horizontal (m/s); Q (m³/s) | 109 |
| (6.2) | w = h/t → t = h/w | t tiempo de caída (s); w velocidad de sedimentación (m/s) | 109 |
| (6.3) | v = L/t → t = L/v | t "tiempo de sedimentación" (s); L longitud del tanque (m) | 109 |
| — | h/w = L/v (igualando 6.2 y 6.3) | | 109 |
| (6.4) | L = h·v/w | longitud por teoría de simple sedimentación (m) | 110 |
| (6.5) | L = h·v/(w − w') | w' reducción de la velocidad de sedimentación por turbulencia (m/s) | 110 |
| (6.6) | w' = v/(5.7 + 2.3·h) m/s (Eghiazaroff) | v (m/s), h (m) | 110 |
| (6.7) | w' = α·v m/s (Levin) | α coeficiente | 110 |
| (6.8) | α = 0.132/sqrt(h) (Bestelli et al.) | h en m | 110 |
| (6.9) | L = K·h·v/w | K de la Tabla 6.5 (baja velocidad) o de la Tabla 6.6 (alta velocidad) | 111 |
| E-6.t | t = h/w; V = Q·t; verificación V = b·h·L | V volumen (m³) | 112 |
| E-6.Lt | L = (T1 − T2)/(2·tg 22.5°) (Hind) | L longitud de la transición (m); T1 espejo de agua del desarenador (m); T2 espejo de agua en el canal (m) | 113–114 |
| E-6.Lv | L = Q/(C·h^(3/2)) con h = 0.25 m y C = 2 (Creager) o 1.84 (cresta aguda) | L longitud del vertedero (m) | 114 |
| — | 2πR/L = 360/α → L = 2πRα/360 = πRα/180 | R radio (m); α ángulo central (grados); L longitud del vertedero (arco) | 115 |
| (6.10) | R = 180·L/(π·α) | | 115 |
| — | cos α = (R − b)/R → R·cos α = R − b → b = R(1 − cos α) | triángulo OAB de la Fig. 6.5 | 115 |
| (6.11) | R = b/(1 − cos α) | | 115 |
| — | b/(1 − cos α) = 180·L/(π·α) | igualando (6.10) y (6.11) | 115 |
| (6.12) | α/(1 − cos α) = 180·L/(π·b) | | 116 |
| — | C = 180·L/(π·b) (constante conocida; esta C **no** es la C de Francis) | | 116 |
| (6.13) | f(α) = α/(1 − cos α) = C | se resuelve **por tanteos** | 116 |
| E-6.R | R = 180·L/(π·α) | (ec. 6.10 repetida) | 116 |
| E-6.L1 | sen α = L1/R → L1 = R·sen α | L1 proyección longitudinal del vertedero (m) | 116 |
| E-6.Lm | L̄ = (L + L1)/2 | L̄ longitud promedio por efecto de la curvatura del vertedero (m); sobre qué es L aquí, ver la bandera F-6.8 | 116 |
| E-6.LT | L_T = L_t + L + L̄ | L_T longitud total; L_t longitud de la transición de entrada; L longitud del tanque; L̄ longitud promedio | 116–117 |
| E-6.dZ | ΔZ = L × S, con L = L_T − L_t | ΔZ diferencia de cotas del fondo del desarenador (m); S pendiente del fondo (2 %) | 117 |
| E-6.H | H = h + ΔZ | H profundidad frente a la compuerta de lavado; h profundidad de diseño | 117 |
| E-6.hc | h_c = H − 0.25 | h_c altura de la cresta del vertedero respecto al fondo (m) | 117 |
| E-6.Aq | A = l² (compuerta cuadrada de lado l) | | 118 |
| E-6.Or | Q = Cd·A0·sqrt(2·g·h) | Q caudal por el orificio; Cd = 0.60 (orificio de pared delgada); A0 área del orificio = A de la compuerta; h carga desde la superficie del agua hasta el **centro** del orificio; g = 9.81 m/s² | 118 |
| E-6.vs | v = Q/A0 | v velocidad de salida por la compuerta: **3 a 5 m/s**; el límite erosivo del concreto es 6 m/s | 118 |

Total: unas 30 relaciones, 13 de ellas numeradas (6.1–6.13).

## 6.4 Tablas de coeficientes

**Velocidades límite según Dubuat [p. 100]** (sin número de tabla). "Velocidades límites por debajo de las cuales el agua cesa de arrastrar diversas materias":

| material | velocidad |
|---|---|
| para la arcilla | 0.081 m/s |
| para la arena fina | 0.16 m/s |
| para la arena gruesa | 0.216 m/s |

**Tabla 6.1. Diámetro de partículas en función de la altura de caída [p. 104].** Sin fuente citada.

| Diámetro de partículas (d) que son retenidas en el desarenador (mm) | Altura de caída (H) (m) |
|---|---|
| 0.6 | 100 - 200 |
| 0.5 | 200 - 300 |
| 0.3 | 300 - 500 |
| 0.1 | 500 - 1000 |

**Tabla 6.2. Diámetro de partículas en función del tipo de turbinas [p. 104].** Sin fuente citada.

| Diámetro de partículas (d) a eliminar en el desarenador (mm) | Tipo de turbina |
|---|---|
| 1 - 3 | Kaplan |
| 0.4 - 1 | Francis |
| 0.2 - 0.4 | Pelton |

**Tabla sin número, constante `a` de la fórmula de Camp [p. 105].** Atribuida a Camp por la fórmula.

| a | d (mm) |
|---|---|
| 51 | < 0.1 |
| 44 | 0.1 - 1 |
| 36 | > 1 |

**Tabla 6.3. Velocidades de sedimentación w calculadas por Arkhangelski (1935) en función del diámetro de partículas [p. 107].** Fuente citada: Arkhangelski (1935).

| d (mm) | w (cm/s) |
|---|---|
| 0.05 | 0.178 |
| 0.10 | 0.692 |
| 0.15 | 1.560 |
| 0.20 | 2.160 |
| 0.25 | 2.700 |
| 0.30 | 3.240 |
| 0.35 | 3.780 |
| 0.40 | 4.320 |
| 0.45 | 4.860 |
| 0.50 | 5.400 |
| 0.55 | 5.940 |
| 0.60 | 6.480 |
| 0.70 | 7.320 |
| 0.80 | 8.070 |
| 1.00 | 9.44 |
| 2.00 | 15.29 |
| 3.00 | 19.25 |
| 5.00 | 24.90 |

(El libro no indica cómo interpolar. La interpolación lineal es una decisión del implementador.)

**Tabla 6.4. Valores de la constante k (fórmula de Owens) [pp. 106 y 107; aparece impresa dos veces con los mismos valores].** Sin fuente citada aparte de Owens.

| Forma y naturaleza | k |
|---|---|
| arena esférica | 9.35 |
| granos redondeados | 8.25 |
| granos cuarzo d > 3 mm | 6.12 |
| granos cuarzo d < 0.7 mm | 1.28 |

**Tabla 6.5. Coeficiente para el cálculo de desarenadores de baja velocidad [p. 111].**

| Velocidad de escurrimiento (m/s) | K |
|---|---|
| 0.20 | 1.25 |
| 0.30 | 1.50 |
| 0.50 | 2 |

**Tabla 6.6. Coeficiente para el cálculo de desarenadores de alta velocidad [p. 111].** Según "Montagre" (así impreso): los granos de 1 mm se ven poco influidos por la turbulencia, para v entre 1 y 1.50 m/s.

| Dimensiones de las partículas a eliminar d (mm) | K |
|---|---|
| 1 | 1 |
| 0.50 | 1.3 |
| 0.25 - 0.30 | 2 |

**Figura 6.3. "Experiencia de Sellerio" [p. 106]** (nomograma, no es tabla). Ejes: W (cm/seg) de 0 a 30+ y d (mm) de 0 a 2.0. Tiene dos curvas: "ley de Stokes" (curva que sube muy rápido) y "Sellerio" (casi recta). **Lectura mía aproximada (±1 cm/s), no impresa:** la recta de Sellerio pasa más o menos por (d = 0.5 mm, w ≈ 5 cm/s), (1.0, ≈ 10), (1.5, ≈ 15) y (1.8, ≈ 18), es decir **w ≈ 10·d** (w en cm/s, d en mm), con un pequeño quiebre cerca del origen. Si el programa la usa, hay que tratarla como digitalización aproximada.

**Figura 6.4. Velocidad de sedimentación de granos en agua turbia según Sudry [p. 108]** (nomograma girado 90° en la página). Ejes: "diámetro de los granos (mm)" de 0 a ~3.5 y "velocidad de sedimentación (cm/s)" de 0 a 25. Las curvas paramétricas llevan el rótulo "peso específico del agua": **0.999; 10.33; 10.64; 11.00; 11.50 g cm³** (así impreso, ver F-6.4). Rótulo adicional: "velocidad de sedimentación independiente de la temp. del agua". Lectura aproximada a d = 0.5 mm: ≈ 6–6.5 cm/s en las curvas 0.999 / "10.33"; ≈ 5.5 en "10.64" / "11.00"; ≈ 4 en "11.50". La legibilidad es baja: no sirve como valor de prueba.

## 6.5 Valores recomendados y criterios

| Criterio | Valor | Pág. |
|---|---|---|
| Baja velocidad | v < 1 m/s (0.20–0.60 m/s) | 98 |
| Alta velocidad | v > 1 m/s (1–1.5 m/s) | 98 |
| Velocidad de diseño de la sección transversal (según Dubuat) | 0.1 a 0.4 m/s, con profundidad media entre 1.5 y 4 m | 100 |
| Velocidad "lenta" en el tanque | 0.20 a 0.60 m/s | 104 |
| Profundidad mínima práctica (con v de 0.20 a 0.60 m/s) | 1.50 a 4.00 m | 112 |
| Profundidad inicial sugerida | h = 1.50 m | 112 |
| Pendiente transversal del fondo hacia el centro | 1:5 a 1:8 | 100 |
| Gradiente longitudinal del fondo hacia la compuerta | 2 a 6 % (descripción) / **2 %** (proceso de cálculo; empieza al terminar la transición) | 102, 113, 117 |
| Velocidad máxima sobre el vertedero | 1 m/s → carga máxima h = 0.25 m | 101, 114 |
| C de Francis | 1.84 cresta aguda; 2.0 perfil Creager | 101, 114 |
| d máximo, hidroeléctricas | 0.25 mm | 104 |
| d, riego | hasta 0.5 mm | 104 |
| Velocidad de lavado (salida por la compuerta) | 3–5 m/s; límite erosivo del concreto 6 m/s | 103, 118 |
| Cd de la compuerta (orificio de pared delgada) | 0.60 | 118 |
| g | 9.81 m/s² | 118 |
| Ángulo de la transición (Hind) | 22.5° | 113 |
| Caudal de diseño de la compuerta de lavado | Q del canal + (volumen del desarenador / tiempo de lavado) | 103 |
| w de diseño | promedio de los w obtenidos con los distintos métodos | 109 |

## 6.6 Ejemplo del libro (pp. 118–119): solo enunciado

Texto impreso: "Diseñar un desarenador para sedimentar las partículas que conduce un canal de riego, diseñado en tierra, con un caudal de 1 m³/s. El desarenador debe ser de velocidad lenta aplicando: a) La teoría de simple sedimentación. b) El efecto retardador de la turbulencia."

Datos [p. 119]:
- Peso específico del material a sedimentar: ρs = 2.43 gr/cm³
- Peso específico del agua: ρw = 1.03 gr/cm³
- Q = 1 m³/s; canal de riego en tierra; velocidad lenta.

**El libro no imprime ninguna solución.** No da el diámetro de diseño. Por el texto de la p. 104 ("en riego hasta 0.5 mm") lo razonable es d = 0.5 mm, pero eso es una suposición. Tampoco da la sección del canal de llegada (necesaria para T2 y L_t).

**Cálculo de control mío (NO IMPRESO EN EL LIBRO; solo para comprobar el código).** Supuestos: d = 0.5 mm, a = 44, w = 5.40 cm/s (Arkhangelski), h = 1.50 m, C = 2 (Creager).
- Camp: v = 44·sqrt(0.5) = 31.11 cm/s = 0.3111 m/s
- (6.4): L = 1.5·0.3111/0.054 = 8.64 m
- (6.1): b = 1/(1.5·0.3111) = 2.143 m
- t = 27.78 s; V = 27.78 m³; b·h·L = 27.78 m³ ✓
- Otros métodos de w: Owens (k = 1.28) w = 0.0342 m/s; Scotti–Foglieni w = 0.0891 m/s (con d en m).
- Bestelli: α = 0.1078. Levin: w' = 0.03353, L = 22.80 m. Eghiazaroff: w' = 0.03400, L = 23.34 m.
- K interpolado en la Tabla 6.5 para v = 0.311: K ≈ 1.528, L ≈ 13.20 m.
- Vertedero: L = 1/(2·0.25^1.5) = 4.00 m; C = 180·4/(π·2.143) = 106.96; por tanteos α = 69.50°; R = 3.298 m (comprobado: b/(1 − cos α) = 3.298 ✓); L1 = 3.089 m; L̄ = 3.544 m.

## 6.7 Geometría para dibujar

**Planta** (Fig. 6.2 [p. 99] y Fig. 6.5 [p. 115]):
- Canal de llegada (espejo T2) → **transición de entrada** de longitud L_t, que se abre de T2 a T1 (ancho del desarenador, espejo T1 = b si la sección es rectangular). El ángulo de cada pared respecto al eje es 22.5°: L_t = (T1 − T2)/(2·tg 22.5°).
- → **Cámara de sedimentación** rectangular en planta, de ancho b y longitud L (tanque).
- → **Zona del vertedero curvo** al final. Fig. 6.5: el centro O del arco está **fuera** del tanque, a una distancia (R − b) más allá de uno de los muros laterales, sobre la perpendicular al eje que pasa por el inicio del vertedero. Esa perpendicular corta el muro cercano a O en A (OA = R − b) y el muro opuesto a distancia R de O. Ahí empieza el arco, tangente al muro opuesto porque el radio es perpendicular a él. El arco de radio R y ángulo central α avanza aguas abajo hasta cortar la línea del muro cercano en B. AB = L1 = R·sen α es la proyección longitudinal del vertedero. Longitud del arco = L (del vertedero) = π·R·α/180.
- La **compuerta de lavado** va en el extremo, cerca del final del vertedero (en el ángulo hacia el que fluye el material). Después siguen el *canal de lavado* y, detrás del vertedero, el *canal de salida*.
- El **canal directo** rodea la cámara por su contorno, con compuertas de entrada a la cámara y al canal directo.
- Longitud total en planta: L_T = L_t + L + L̄.

**Perfil longitudinal:**
- El fondo es horizontal en la transición. Desde el final de la transición baja con pendiente S = 2 % hasta la compuerta. ΔZ = (L_T − L_t)·S.
- Profundidad h al inicio del tanque y H = h + ΔZ frente a la compuerta.
- La cresta del vertedero queda a h_c = H − 0.25 sobre el fondo, medida en la compuerta. Equivale a 0.25 m (la carga) bajo la superficie del agua.
- Compuerta cuadrada de lado l. Carga hasta el centro: h (orificio).

**Sección transversal:** rectangular (paredes como muros de sostenimiento) o trapezoidal simple o compuesta, con fondo que cae hacia el centro con pendiente transversal 1:5 a 1:8. La Fig. de la p. 109 (sin número) muestra el tanque de longitud L, profundidad h y ancho b, con la velocidad horizontal v y la de caída w.

**Parámetros que definen el dibujo:** T2, b (= T1), h, L_t, L, R, α, L1, L̄, L_T, S, ΔZ, H, h_c, l, carga sobre el vertedero (0.25).

## 6.8 Problemas, ambigüedades y erratas (Cap. 6)

- **F-6.1** No hay solución impresa del ejemplo y falta el dato del diámetro d y de la sección del canal de llegada.
- **F-6.2** Unidades de d en la fórmula de Owens: la p. 105 dice d en **m** y w en m/s. La fórmula de Camp usa d en **mm** y v en cm/s. Hay que mantener las unidades de cada fórmula.
- **F-6.3** Scotti–Foglieni con d en m da valores altos (d = 0.5 mm → 0.089 m/s, frente a 0.054 de Arkhangelski). Así está impreso. No lo corrijo.
- **F-6.4** Fig. 6.4 (Sudry): las curvas están rotuladas "10.33, 10.64, 11.00, 11.50 g cm³". Casi seguro es un error de coma por **1.033, 1.064, 1.100, 1.150 g/cm³**, ya que la primera curva es 0.999 y el dato del ejemplo es ρw = 1.03. Además, el texto (p. 107) dice que el nomograma da w "en m/s", pero el eje de la figura está en **cm/s**.
- **F-6.5** El rango de velocidad no es consistente: p. 100 dice 0.1–0.4 m/s; pp. 98, 104 y 112 dicen 0.20–0.60 m/s.
- **F-6.6** La p. 113 remite a la "ecuación (9)". Debe ser la **(6.9)**.
- **F-6.7** Grafías: "Bestelli et al" (p. 110) y "Bastelli et al" (p. 112); "Montagre" (p. 111), quizás Montagne; "fórmula de Hind" (probablemente Hinds). No los corrijo.
- **F-6.8** **Uso ambiguo del símbolo L:** se usa para la longitud del tanque (6.3–6.9), la de la transición (Hind) y la del vertedero (6.1–6.13 de la sección 6). En la ec. L̄ = (L + L1)/2 [p. 116], por el contexto L es la **longitud del vertedero (arco)**, pero el libro no lo aclara. En L_T = L_t + L + L̄, L es la **longitud del tanque** (así lo define la p. 117). Además L̄ = (L_arco + L1)/2 no es el promedio geométrico de la extensión de la zona curva, que sería ≈ L1/2. Lo transcribo tal cual y queda marcado para revisión.
- **F-6.9** La ec. (6.13) α/(1 − cos α) = C tiene dos raíces en (0°, 360°). Para que la geometría tenga sentido (R ≥ b, O fuera del tanque) hace falta **0 < α ≤ 90°**, o sea **C ≥ 90** (equivale a L_vert ≥ π·b/2). Si C < 90 el método de la Fig. 6.5 no sirve. El libro no lo dice.
- **F-6.10** Caudal de la compuerta: en la p. 103 es "caudal del canal + volumen/tiempo de lavado", pero la sección 7.4 [p. 118] solo dice "Q = caudal a descargar por el orificio". No da tiempo de lavado ni procedimiento para fijar l. La ecuación del orificio tiene la incógnita l dentro de A0 y de h (hasta el centro), así que pide tanteo.
- **F-6.11** Derivación de la p. 115: el OCR muestra "2ΠR - 360 / L α". En la imagen es la proporción 2πR/L = 360/α.
- **F-6.12** Los diagramas de las Figs. 6.3 y 6.4 solo pueden leerse de forma aproximada. Cualquier valor sacado de ellos no es del libro.
- **F-6.13** El escaneo P2 repite las páginas 104–107 (páginas PDF 23–26).

---

# CAPÍTULO 7: PUENTE CANAL (pp. 121–132)

## 7.1 Qué es y sus partes

**Estructuras de cruce [p. 121]:** son obras para cruzar un canal con un obstáculo, por ejemplo una vía de ferrocarril, un camino, un río, un dren o una depresión o sobreelevación del terreno. Pueden ser puente canal, sifón invertido, alcantarilla o túnel.

**Elección del tipo [p. 122]:**
1. Si el nivel del agua está por debajo de la rasante del obstáculo: alcantarilla, o túnel si el obstáculo es muy grande.
2. Si el nivel de la superficie libre está por encima de la rasante del obstáculo: puente canal o sifón invertido.
   - 2.1 Puente canal: cuando la diferencia entre la rasante del canal y la del obstáculo deja espacio libre suficiente para vehículos (caminos, ferrocarriles) o para el agua (canales, drenes, arroyos, ríos).
   - 2.2 Sifón invertido: cuando no hay ese espacio libre.

**Definición [pp. 122–123]:** "El puente canal o acueducto es una estructura utilizada para conducir el agua de un canal, logrando atravesar una depresión." Es "un conjunto formado por un puente y un conducto". El conducto puede ser de concreto, hierro, madera u otro material resistente, y el agua escurre por gravedad (Fig. 7.1, foto).

**Elementos hidráulicos (Fig. 7.2) [p. 123]:**
1. **Transición de entrada:** une el canal con el puente canal con un estrechamiento progresivo, para que la velocidad cambie gradualmente.
2. **Conducto elevado:** su sección hidráulica suele ser menor que la del canal. Su pendiente debe ajustarse lo más posible a la del canal para no cambiar la rasante de fondo. El flujo en el conducto debe ser subcrítico.
3. **Transición de salida:** une el puente canal con el canal.

La Fig. 7.2 [p. 124] es un esquema en perspectiva de un puente canal sobre un "río o arroyo", con el conducto sobre pilares.

## 7.2 Procedimiento de diseño (orden del libro, pp. 125–131)

1. **Material** [p. 125]: concreto, madera, hierro u otro material duro. Define el n de rugosidad.
2. **Forma de la sección** [p. 125]: rectangular por facilidad constructiva (puede ser semicircular u otra).
3. **Sección de control** [pp. 125–126]: en flujo subcrítico el puente canal es una singularidad que actúa hacia aguas arriba. La sección 4 (Fig. 7.3) es la de control, con y4 = yn del canal, y **los cálculos van de la sección 4 hacia la 1**. En flujo supercrítico el control está en la sección 1 y se calcula de 1 hacia 4.
4. **Diseño del conducto elevado** [pp. 126–127]: ancho mínimo cercano a las condiciones críticas. Se calcula b con (7.3) usando Emin ≈ E4 = yn + vn²/2g y se adopta un **b mayor** que ese para tener flujo subcrítico y reducir el remanso. Es aceptable que la curva de remanso afecte el **10 % del bordo libre**.
5. **Transición de salida** [p. 127]: longitud por Hind con T1 = espejo en el canal y T2 = b. La de entrada se diseña igual [p. 128].
6. **Pérdidas en las transiciones** [p. 128]: h = K·Δhv, con Ke y Ks de la Tabla 7.1 o de la Fig. 7.4.
7. **Efectos de la curva de remanso** [pp. 130–131]:
   - 7.1 y3 por energía entre 3 y 4 (7.4), por tanteos.
   - 7.2 y2 por energía entre 2 y 3 (7.5), por tanteos.
   - 7.3 y1 por energía entre 1 y 2 (7.6), por tanteos.
   - 7.4 Altura de remanso h_remanso = y1 − y4.

## 7.3 Ecuaciones

| Id | Ecuación | Variables y unidades | Pág. |
|---|---|---|---|
| (7.1) | yc = (2/3)·Emin | yc tirante crítico (m); Emin energía específica mínima (m), sección rectangular | 126 |
| (7.2) | yc = (Q²/(b²·g))^(1/3) | Q (m³/s); b ancho de solera del conducto (m); g (m/s²) | 126 |
| — | (2/3)·Emin = (Q²/(b²g))^(1/3) → (8/27)·Emin³ = Q²/(b²g) → b² = 27Q²/(8·Emin³·g) | | 126 |
| (7.3) | b = sqrt(27·Q²/(8·Emin³·g)) | b ancho crítico (m) | 127 |
| E-7.E4 | E4 = y4 + v4²/(2g) = yn + vn²/(2g) | aproximación de Emin; yn y vn tirante y velocidad normales del canal (m, m/s) | 127 |
| E-7.Lt | L = (T1 − T2)/(2·tg 22.5°) | L longitud de transición (m); T1 espejo de agua en el canal (m); T2 = b ancho de solera del conducto (m). Vale para salida y entrada | 127–128 |
| E-7.ht | h(1-2) = K·Δhv | h(1-2) pérdida en la transición entre 1 y 2 (m); K = Ke (entrada) o Ks (salida) | 128 |
| E-7.dhv | Δhv = v1²/(2g) − v2²/(2g), siendo v1 > v2 | Δhv diferencia de cargas de velocidad, siempre positiva (m) | 128 |
| (7.4) | ΔZ(3-4) + y3 + v3²/(2g) = y4 + v4²/(2g) + Ks·(v3²/(2g) − v4²/(2g)) | ΔZ(3-4) = S·L (desnivel de fondo de la transición de salida); y4 = yn | 130 |
| (7.5) | ΔZ(2-3) + y2 + v2²/(2g) = y3 + v3²/(2g) + hf(2-3) | hf(2-3) = S_E·L (fricción en el conducto) | 130 |
| E-7.SE | S_E = (v̄·n / R̄^(2/3))² | n rugosidad; v̄ velocidad media; R̄ radio hidráulico medio (m) | 131 |
| E-7.vm | v̄ = (v2 + v3)/2 | | 131 |
| E-7.Rm | R̄ = (R2 + R3)/2 | | 131 |
| (7.6) | ΔZ(1-2) + y1 + v1²/(2g) = y2 + v2²/(2g) + Ke·(v2²/(2g) − v1²/(2g)) | ΔZ(1-2) = S·L | 131 |
| E-7.rem | h_remanso = y1 − y4 | altura de remanso (m) | 131 |

Total: 15 relaciones, 6 numeradas (7.1–7.6). En (7.5) el libro escribe ΔZ(2-3) sin definirlo: es el desnivel de fondo a lo largo del conducto (ver F-7.4).

## 7.4 Tablas

**Tabla 7.1. Valores de Ke y Ks según el tipo de transición [p. 128].** El libro no cita fuente.

| Tipo de transición | Ke | Ks |
|---|---|---|
| Curvado | 0.10 | 0.20 |
| Cuadrante cilíndrico | 0.15 | 0.25 |
| Simplificado en línea recta | 0.20 | 0.30 |
| Línea recta | 0.30 | 0.50 |
| Extremos cuadrados | 0.30⁺ | 0.75 |

(El "⁺" de 0.30 está impreso como superíndice "+", sin nota que lo explique. Se entiende como "0.30 o más".)

**Figura 7.4. Coeficientes de pérdida de energía para transiciones de sección trapezoidal a rectangular [p. 129].** Valores en columnas rotuladas "Pérdida en la entrada, Factor Ke" y "Pérdida a la salida, Factor Ks". El libro no cita fuente.

| Tipo (fig.) | Descripción visual (mía, el libro no la escribe) | Ke | Ks |
|---|---|---|---|
| I | muro de cabeza recto (extremo cuadrado/abrupto) | 0.50 | 1.00 |
| II | aletas inclinadas en ángulo (quebradas) | 0.30 | 0.60 |
| III | pared curva, tipo cuadrante cilíndrico | 0.25 | 0.50 |
| IV | paredes planas en línea recta (cuña) | 0.20 | 0.40 |
| V | alabeada (warped), progresiva | 0.10 | 0.20 |

## 7.5 Valores recomendados y criterios

| Criterio | Valor | Pág. |
|---|---|---|
| Régimen en el conducto | subcrítico (también puede diseñarse supercrítico) | 123, 125 |
| Sección del conducto | rectangular | 125 |
| Pendiente del conducto | lo más parecida a la del canal | 123 |
| Ancho del conducto | mayor que el b crítico de (7.3), sin regla numérica | 127 |
| Remanso admisible | que afecte como máximo el 10 % del bordo libre | 127 |
| Ángulo de la transición | 22.5° | 127 |
| Ke, Ks | Tabla 7.1 / Fig. 7.4 | 128–129 |
| Condición de control (subcrítico) | y4 = yn del canal de salida | 125, 130 |

## 7.6 Ejemplo del libro (p. 132): solo enunciado

Texto impreso: "Un canal, como se observa en el perfil longitudinal de la figura 7.5, debe atravesar un río. La depresión donde está ubicado el río tiene una longitud de 25 m. El canal de sección trapezoidal, con talud 1.5, trazado en tierra con una pendiente del 0.5 ‰ debe conducir un caudal de 0.8 m³/s. Se pide diseñar un puente canal que permita salvar la depresión."

Datos:
- Q = 0.8 m³/s
- canal trapezoidal, Z = 1.5, en tierra
- S = 0.5 ‰ = 0.0005
- longitud de la depresión = 25 m
- Fig. 7.5: perfil con la cota "25 m" y "S = 0.5 ‰"

**No hay solución impresa.** Faltan el ancho de solera del canal, el n del canal, el n del conducto y el bordo libre, así que el ejemplo no se puede resolver solo con los datos impresos.

## 7.7 Geometría para dibujar

- **Planta (Fig. 7.3, p. 125):** canal (espejo T1) → sección 1 → transición de entrada que se estrecha de T1 a b, de longitud L_e = (T1 − b)/(2·tg 22.5°) → sección 2 → conducto rectangular de ancho b, de longitud igual a la de la depresión que salva (25 m en el ejemplo) → sección 3 → transición de salida que se abre de b a T1, de longitud L_s = (T1 − b)/(2·tg 22.5°) → sección 4 → canal. Las dos transiciones son simétricas si el canal es el mismo.
- **Perfil longitudinal:** el fondo sigue la pendiente S del canal en todos los tramos: ΔZ(1-2) = S·L_e, ΔZ(2-3) = S·L_conducto (supuesto, ver F-7.4), ΔZ(3-4) = S·L_s. Tirantes y1, y2, y3 calculados y y4 = yn. La superficie libre muestra el remanso y1 − y4. Altura de las paredes del conducto = tirante + bordo libre (el libro no da valor de bordo libre).
- **Sección transversal:** canal trapezoidal (b_canal, Z, yn, T1). Conducto rectangular de ancho b, tirante y2/y3 y bordo libre. Soportes/pilares según la Fig. 7.2 (esquema, sin dimensiones; el diseño estructural está fuera del capítulo).

## 7.8 Problemas, ambigüedades y erratas (Cap. 7)

- **F-7.1** El ejemplo no trae solución y faltan datos: b del canal, n del canal, n del conducto y bordo libre.
- **F-7.2** **La Tabla 7.1 y la Fig. 7.4 no coinciden.** Fig.: IV 0.20/0.40, III 0.25/0.50, I 0.50/1.00. Tabla: cuadrante cilíndrico 0.15/0.25, línea recta 0.30/0.50, extremos cuadrados 0.30⁺/0.75. Solo "curvado" (0.10/0.20) coincide con la Fig. tipo V. El libro no aclara cuál usar ni cita fuente de ninguna.
- **F-7.3** En las definiciones de la Hind/transición, T1 cambia de significado. En el cap. 6, T1 es el espejo del desarenador (el mayor). En el cap. 7, T1 es el espejo del canal (el mayor) y T2 = b. La fórmula es la misma: (mayor − menor)/(2 tg 22.5°).
- **F-7.4** En (7.5) aparece ΔZ(2-3) sin definir. En (7.4) y (7.6) ΔZ = S·L, con S sin especificar si es la del canal o la del conducto; el libro dice que la del conducto debe ser lo más parecida posible a la del canal. "L" en ΔZ = S·L y en hf = S_E·L es la longitud de cada tramo, sin subíndice.
- **F-7.5** El criterio "Emin ≈ E4" es una aproximación del libro. Para el b real no da un factor de ampliación; es criterio del diseñador, limitado por el remanso ≤ 10 % del bordo libre.
- **F-7.6** En el escaneo de la p. 129 hay un sello/firma personal sobre la Fig. 7.4 que tapa en parte el "1.00" de Ks del tipo I. El valor se lee como 1.00 (confianza alta, pero tapado en parte).
- **F-7.7** Comprobé el despeje de (7.3) desde (7.1) y (7.2): (2/3E)³ = Q²/(b²g) → b² = 27Q²/(8E³g). Es correcto.
