# Revisión de las estructuras existentes de FRAVA-Canal contra Villón, «Diseño de Estructuras Hidráulicas»

Alcance: capítulos 3 (Rápidas), 4 (Caídas), 5 (Vertedero lateral) y 10 (Tomas laterales), comparados con
`apps/frava-canal/src/calc/rapidas.js`, `aforos.js` (función `lateral`) y `tomas.js`.
Las ecuaciones del libro se verificaron en las imágenes de las páginas, no solo en el texto extraído.
No se modificó ningún archivo del repositorio. Los guiones de cálculo propios están en
`/tmp/claude-0/s/593870126472/scratchpad/villon/calc/` (`rapida.js`, `caida.js`, `lateral.js`, `toma.js`).

Correspondencia de páginas: en P1 la página n del PDF muestra las páginas 2n−2 y 2n−1 del libro. En P2, la
página 1 del PDF muestra las páginas 60 y 61. En P3, la página 29 del PDF muestra las páginas 172 y 173.

**Aviso general.** En estos PDF, los cuatro «Ejemplos de diseño» (págs. 63, 74, 95 y 181) traen solo el
enunciado. **El libro no imprime ninguna solución numérica.** Por eso no hay resultados publicados que la app
pueda reproducir. Para cada ejemplo seguí el procedimiento del libro paso a paso en un guion propio
(con los supuestos indicados) y luego pasé los mismos datos por la app. La única referencia numérica impresa es
la figura 3.7 (pág. 53), que da y₁ = 0.165 m y una elevación del colchón ≈ 12.65. Mi cálculo del ejemplo de la
rápida reproduce esos valores; ver §1.4.

---

## 1. Capítulo 3 – Rápidas (págs. 41–64)

### 1.1 Procedimiento y ecuaciones del libro

| Paso | Ecuación / criterio | Pág. |
|---|---|---|
| Elementos | transición de entrada, sección de control (crítica), canal de la rápida (rectangular **o trapezoidal**), trayectoria parabólica, colchón (poza), transición de salida, zona de protección | 42–43 |
| 1 | Diseñar el canal aguas arriba y aguas abajo con las consideraciones prácticas de canales | 44 |
| 2 | Sección de control: yc = (2/3)·Emin (3.1); yc = ∛(q²/g) = ∛(Q²/(b²g)) (3.2) → b = √(27Q²/(8·Emin³·g)); se toma Emin = En (energía del canal) y luego se verifica. Puede hacer falta sobreelevar el fondo | 44–45 |
| 2 (alt.) | Dadenkov: b = 0.765·Q^(2/5); otra fórmula empírica: b = 18.78·√Q/(10.11 + Q). Esta última da mayor ancho | 45 |
| 3 | Transición recta de entrada: L = (T₁ − T₂)/(2·tg 22.5°), con T₁ = espejo del canal y T₂ = b | 45 |
| 4.1 | Perfil por tramos fijos (se recomienda el método de tramos fijos): E₁ + ΔZ = E₂ + hf₁₋₂ (3.3); ΔZ = S·L; hf = S̄E·L; SE = (n·v/R^(2/3))²; S̄E = (S₁ + S₂)/2; E = y + v²/2g, **sin cos θ**. Solución gráfica, fig. 3.2. Se empieza en yc y se termina con un y menor que yn de la rápida | 46–48 |
| 4.2 | Bordo libre: **BL = 0.61 + 0.0371·v·√y** (impreso con raíz cuadrada; ver anomalías), medido normal al fondo | 48 |
| 5.1 | Curva I (fig. 3.3–3.4): elevación del gradiente de energía al inicio de la trayectoria = Elev(0) + y₀ + v₀²/2g; para y < y₀: elevación = gradiente − E(y) (Bernoulli sin pérdidas) | 48–50 |
| 5.2 | Curva II (fig. 3.5–3.6): gradiente aguas abajo = Elev(n) + yn + vn²/2g; se elige y₁ y se obtiene y₂ = −y₁/2 + √(2q²/(g·y₁) + y₁²/4); E₂ = y₂ + v₂²/2g; elevación del colchón = gradiente − E₂ | 50–52 |
| 5.3 | La intersección de las curvas I y II da la elevación del tanque y el y₁ (fig. 3.7) | 52–54 |
| 6 | h = elevación del canal − elevación del colchón; salida vertical o inclinada con «talud Z = ?» | 54 |
| 7 | Longitud del colchón (Sieñchin): L = K·(y₂ − y₁), con **K = 5** en sección rectangular | 54 |
| 8 | Trayectoria: Y = −(x·tgθ + g·x²·(1 + tg²θ)/(2·vmáx²)), con vmáx = 1.5·v al inicio, de donde y = −(x·S + g·x²·(1 + S²)/(4.5·v²)); elevación = elevación(0) + y | 54–56 |
| 9 | Transición de salida, igual que la de entrada | 56 |
| — | Listados QuickBasic 3.1–3.4 (energía, curva I, curva II, trayectoria). Admiten sección trapezoidal (entrada Z) | 56–62 |

**Ejemplo (pág. 63, fig. 3.9).** Q = 0.35 m³/s; canal lateral en tierra con n = 0.025, trapezoidal, Z = 1,
b = 0.75 m y S = 0.0005. El perfil baja de la cota 15.40 a la 13.40 en 106 m y el canal de aguas abajo queda en
la 12.90, con S = 0.0005. Se pide diseñar una rápida de sección rectangular. **No se imprime la solución.** El n
de la rápida no se indica.

### 1.2 Qué hace la app

- `calcularRapida` (`rapidas.js:205-287`): solo sección **rectangular**; b, n y S₀ los da el usuario
  (no calcula b, `rapidas.js:205-213`). Paso estándar con dx fijo = L/22 (`:205`). Empieza en y₀ = yc
  (`:242`). Usa E = d·cosθ + α·V²/2g (`:225`) y Sf promedio aritmético (`:249`).
- Bordo libre del muro: `muro = d + 0.60 + 0.037·V·∛d` (`:229`), fuente USBR/Carabuco (`:9`).
  Además calcula aire incorporado (Douma) y `muroAire` (`:233-236`).
- Poza: `calcularPoza` (`:125-189`) toma **y₁ = tirante al final del canal de la rápida** (`:269`),
  sin trayectoria ni descenso a la poza. Elige USBR III, II, IV o SAF según F₁, V₁ y q (`:136-145`).
  La longitud sale de tablas USBR, de Blaisdell o de 6.9·(y₂ − y₁) para el tipo IV (`:46-123`).
  La profundización es **ΔZ = tiranteRequerido − dn**, un criterio de tirantes (`:186`) con factor 1.0–1.1·y₂.
- No hay transiciones de entrada ni de salida, ni trayectoria parabólica, ni cálculo de b, ni sección
  trapezoidal. Tampoco hay intersección de las curvas I y II.
- Extras que el libro no trae: aireación, pozas USBR con bloques, rápida escalonada (Chanson, `:289-334`).

### 1.3 Diferencias

| Ítem | Libro (pág.) | App (archivo:línea) | Consecuencia | Recomendación |
|---|---|---|---|---|
| Ancho b de la rápida | b = √(27Q²/(8En³g)); Dadenkov 0.765Q^0.4; 18.78√Q/(10.11+Q) (44–45) | Dato obligatorio, sin sugerencia (`rapidas.js:205-213`) | El usuario debe calcularlo aparte | Agregar un sugeridor de b con las tres fórmulas, marcadas SELECCIONADO |
| Transición de entrada y de salida | L = (T₁−T₂)/(2 tg 22.5°) (45, 56) | No existe | Faltan elementos del plano y la longitud total | Agregar las dos transiciones (también hacen falta en caídas) |
| Sección del canal de la rápida | Rectangular o trapezoidal; los listados usan Z (43, 57–62) | Solo rectangular (`:221-223`) | No cubre rápidas trapezoidales | Aceptar talud z en el perfil (la poza puede seguir rectangular) |
| Energía en el perfil | E = y + v²/2g (46–47) | E = d·cosθ + αV²/2g (`:225`) | Diferencia despreciable con S pequeña (en el ejemplo, 0.3441 m en ambos). La app es más rigurosa | Mantener y documentar |
| Bordo libre | 0.61 + 0.0371·v·**√y** (48) | 0.60 + 0.037·V·**∛d** (`:229`) | ~1 cm por el término fijo. La raíz del libro parece errata (§1.5) | Mantener ∛ (USBR); opcionalmente usar 0.61 y 0.0371 (conversión exacta de 2 ft + 0.025·v·d^(1/3)). Citar la errata |
| Trayectoria parabólica | y = −(xS + g x²(1+S²)/(4.5 v²)) (54–56) | No existe | No se dimensiona la transición del canal a la poza. En el plano falta la curva | Agregar las coordenadas (x, y, cota) de la trayectoria |
| Tirante y₁ al pie | Intersección de las curvas I (Bernoulli en la trayectoria) y II (energía aguas abajo) (48–54) | y₁ = tirante al final de la rápida (`:269`) | **Error grande**. En el ejemplo, la app obtiene y₁ = 0.344 m (F₁ = 1.29) y dice «sin poza (resalto ondular)». El libro da y₁ ≈ 0.165 m (F₁ ≈ 3.8), con un colchón 0.26 m bajo el canal | Iterar: profundizar la poza aumenta la caída y reduce y₁. Implementar las curvas I y II o una iteración equivalente |
| Criterio de profundidad del colchón | Igualar energías: elev = Elev(n) + yn + vn²/2g − E₂ (51–52) | ΔZ = k·y₂ − dn, solo tirantes (`:186`) | Con el y₁ del libro, la app da ΔZ = 0.304 m (USBR IV, k = 1.10) y el libro 0.262 m. La app ignora las cargas de velocidad y no realimenta y₁ | Ofrecer el criterio de energía del libro, o al menos mostrar ambos |
| Longitud del colchón | Sieñchin L = 5(y₂−y₁) (54) | USBR II/III/SAF o 6.9(y₂−y₁) para IV (`:117,:120`) | Con el y₁ del libro: 3.29 m (libro) frente a 4.54 m (app, IV) | Agregar Sieñchin como opción, citando la fuente |
| Talud de salida del colchón | «Z = ?» (54), ilegible o errata | Umbral 2:1 en USBR III (`:97,:109`) | — | No tomar valor del libro |
| Selección del tipo de poza | No la hay; un solo colchón | USBR II/III/IV/SAF (`:136-145`) | La app va más allá del libro | Mantener |

### 1.4 Ejemplo del libro en la app

Supuestos propios: n = 0.025 en el canal; n = 0.015 en la rápida (el libro no lo da); S₀ = 2/106;
Elev(n) = 12.90; b = √(27Q²/(8En³g)). Guion: `calc/rapida.js`.

```
$ cd apps/frava-canal && node /tmp/claude-0/s/593870126472/scratchpad/villon/calc/rapida.js
{ yn: 0.6029, vn: 0.429, En: 0.6123, Tn: 1.9559, bEmin: 0.4284, bDadenkov: 0.5027, bEmpirica: 1.0622 }

b=0.4284 yc=0.4082 Ltransicion=1.844
 LIBRO(propio): y_fin_rapida=0.3441 v=2.374 BL(sqrt)=0.662 BL(cbrt)=0.672
 LIBRO(propio) curvas I-II: y1=0.1665 y2=0.8246 elev colchon=12.638 h=0.262 L_Sienchin=3.291
 APP: ok=true d_fin=0.3441 V=2.374 muro(pie)=1.006 BL=0.662 F1=1.292 y2=0.4799 poza=null LB=null tiranteReq=null deltaZ=null aplicables=
(b=0.50 y b=0.5027 (Dadenkov) dan el mismo patrón: la app no propone poza)
```

- Con b obtenido de Emin = En (0.428 m), el procedimiento del libro da **y₁ = 0.1665 m y un colchón en la cota 12.638**.
  Coincide con la **fig. 3.7 (pág. 53): y₁ = 0.165, elevación ≈ 12.65**. También coincide yc ≈ 0.41 con el
  intervalo del listado 3.1 (FOR Y = .41). Esto confirma la interpretación de los datos.
- El perfil del canal de la rápida de la app coincide con el del libro (y = 0.3441 m al final).
- **La app no reproduce el diseño del colchón.** Devuelve `pozaRecomendada = 'sin poza (resalto ondular)'`
  porque toma y₁ al final de la rápida, sin la caída de 13.40 a 12.64. Si se le da a mano el y₁ del libro
  (`calcularPoza({Q:0.35,b:0.4284,y1:0.1665,caida:2.5,dn:0.6029})`), obtiene F₁ = 3.84, y₂ = 0.8246
  (igual al libro), USBR IV, LB = 4.54 m y ΔZ = 0.304 m. El libro da L = 3.29 m y h = 0.262 m.

### 1.5 Anomalías del libro (cap. 3)

- Pág. 48: BL = 0.61 + 0.0371·v·**√y**. La fórmula USBR en pies es 2.0 + 0.025·v·d^(1/3). Pasada a SI da
  0.6096 + 0.03715·v·d^(1/3), así que la raíz cuadrada impresa es **probablemente una errata** por la raíz cúbica.
- Pág. 54: «se recomienda un talud Z = ?». **Falta el valor.**
- Pág. 47 (fig. 3.2) y pág. 53 (fig. 3.7) están impresas giradas. Se leen, pero los valores de la fig. 3.7 son lecturas de gráfico.
- Pág. 63: el ejemplo no da el n de la rápida ni dice si los 106 m son horizontales o inclinados (la diferencia es despreciable).

---

## 2. Capítulo 4 – Caídas (págs. 65–74)

### 2.1 Procedimiento y ecuaciones del libro

| Paso | Ecuación / criterio | Pág. |
|---|---|---|
| Elementos | transición de entrada, sección de control, caída (vertical o inclinada), poza, transición de salida | 66–67 |
| 1–2 | Canal; ancho en la sección de control, igual que en la rápida: b = √(27Q²/(8Emin³g)), Dadenkov, 18.78√Q/(10.11+Q) | 67–68 |
| 3–4 | Transiciones rectas L = (T₁−T₂)/(2 tg 22.5°) | 68 |
| 5.1 | Caídas pequeñas (SENARA, Q ≤ 0.1 m³/s): h = 0.60 m, L = (4/3)·h, con el esquema de la figura (h/3, talud 1:2) | 68–69 |
| 5.2 | Número de caída **D = (yc/h)³ = q²/(g·h³)** | 69 |
| 5.2 | Rand (1955), error < 5 %: **Ld = 4.30·h·D^0.27**; y₁ = 0.54·h·D^0.425; y₂ = 1.66·h·D^0.27; **yp = h·D^0.22** | 69–70 |
| 5.2 | Resalto (Sieñchin) L = 5(y₂ − y₁); **longitud total Lt = Ld + L** | 70 |
| 5.2 | Ventilar la cámara de aire: agujeros en las paredes o ensanchar la poza 10–20 cm por lado; lloraderos en la pared vertical | 70–71 |
| 5.3 | Caídas con obstáculos (USBR): L ≥ Ld + 2.55·yc; obstáculos en Lob = Ld + 0.8·yc; y₂ ≥ 2.15·yc; altura óptima 0.8·yc; ancho 0.4·yc; espaciamiento 0.4·yc; obstáculo final 0.4·yc; Ld/Δh según el nomograma de la fig. 4.4 (en función de D = q²/(gΔz³) y de la sumersión) | 71–73 |

**Ejemplo (pág. 74, fig. 4.5).** Canal lateral de Q = 0.5 m³/s; cotas 100.00 → 99.20 (h = 0.80 m); S = 0.001
aguas arriba y aguas abajo. Se pide: (1) canal en tierra, (2) transiciones rectas, (3) caída vertical.
**No se imprime la solución.**

### 2.2 Qué hace la app

`calcularCaidaVertical({Q, b, dz})` (`rapidas.js:336-363`):
- Calcula `D = yc/dz` (`:341`), que **no** es el D del libro (este es (yc/dz)³).
- y₁ = dz·0.54·D^1.275 (`:342`) y y₂ = dz·1.66·D^0.81 (`:343`). Equivalen a Rand, porque 0.425·3 = 1.275 y 0.27·3 = 0.81.
- **Ld = dz·4.30·D^0.09** (`:344`). El exponente correcto con D = yc/dz es 0.27·3 = **0.81**; 0.09 corresponde
  a dividir entre 3 en lugar de multiplicar. **Es un error de código.** La prueba `test/rapidas.test.js:122` y la
  memoria `src/draw/memoriaRapida.js:57-58` repiten la fórmula errónea, y el dibujo 3D la usa (`src/draw/vista3d.js:863-890`).
  Además, el coeficiente figura como «VERIFICADO» (`rapidas.js:353`).
- Lj = 6.9(y₂−y₁) (Rocha) (`:345`); escalón final = y₂/6 (`:346`); muros por criterio de canal.
- No calcula yp, Lt, transiciones, b, caídas pequeñas SENARA, caídas con obstáculos ni ventilación.

### 2.3 Diferencias

| Ítem | Libro (pág.) | App (archivo:línea) | Consecuencia | Recomendación |
|---|---|---|---|---|
| **Ld** | 4.30·h·D^0.27, con D = (yc/h)³ (69) | 4.30·dz·(yc/dz)^**0.09** (`rapidas.js:344`) | **Ld sobrestimado en 58 % (b = 0.58) y 129 % (b = 1.25) en el ejemplo.** Arrastra la longitud de la poza, el plano, la memoria y el 3D | Cambiar el exponente a 0.81 (o usar D = (yc/dz)³ con 0.27). Corregir `test/rapidas.test.js:122` y `memoriaRapida.js:58` |
| Definición de D | D = q²/(gh³) = (yc/h)³ (69) | D = yc/dz, presentado como «Número de caída D» (`:341`, `memoriaRapida.js:57,61`) | El usuario ve un «número de caída» distinto del de Villón, Rand o French (0.529 frente a 0.148) | Informar D = (yc/dz)³ con el nombre estándar |
| yp (altura del colchón de agua bajo la lámina) | yp = h·D^0.22 (70) | No existe | Falta el dato para la cámara de aire y la presión en la pared | Agregar yp |
| Longitud del resalto | Sieñchin 5(y₂−y₁) (70) | 6.9(y₂−y₁) (`:345`) | La app da un resalto 38 % más largo (más conservador) | Dejar elegir el criterio y citar ambos |
| Longitud total | Lt = Ld + L (70) | No se devuelve; el 3D usa Ld + Lj (`vista3d.js:867`) | — | Devolver Lt |
| Escalón o umbral final | Fig. 4.2 lo marca «opcional», sin fórmula (70) | y₂/6 (`:346`, cita Rand y queda SELECCIONADO) | Sin fuente en Villón | Mantener con su fuente o marcarlo opcional |
| Ancho b | Fórmulas de Emin, Dadenkov y empírica (67–68) | Dato del usuario | — | Igual que en la rápida |
| Transiciones | L = (T₁−T₂)/(2 tg 22.5°) (68) | No existen | Falta un elemento del ejemplo (punto 2 del enunciado) | Agregarlas |
| Caídas pequeñas | SENARA: h = 0.60 m, L = 4/3·h para Q ≤ 0.1 m³/s (68–69) | No existe | — | Opcional |
| Caída con obstáculos | Criterios USBR y nomograma (71–73) | No existe | No cubre caídas con dados | Agregar las relaciones en yc. El nomograma de la fig. 4.4 haría falta digitalizarlo |
| Ventilación | Agujeros o ensanchar la poza 10–20 cm por lado (70) | No hay aviso | — | Agregar un aviso |

### 2.4 Ejemplo del libro en la app

Supuesto: b por Dadenkov (0.5798 m) o por la fórmula empírica (1.2516 m). No se dimensiona el canal, porque el
enunciado no da n ni talud. Guion: `calc/caida.js`.

```
$ cd apps/frava-canal && node /tmp/claude-0/s/593870126472/scratchpad/villon/calc/caida.js
LIBRO {"b":0.5798,"yc":0.4232,"D":0.14808,"Ld":2.054,"y1":0.1918,"y2":0.7929,"yp":0.5255,"L":3.0055,"Lt":5.0595,"obst":{"Lmin":3.1333,"ubic":2.3926,"y2min":0.91,"hobs":0.3386,"aob":0.1693,"eob":0.1693,"hfinal":0.1693}}
APP   {"D":0.52905,"D^3":0.14808,"Ld":3.2484,"y1":0.1918,"y2":0.7929,"Lj":4.1475,"Ld+Lj":7.3959,"escalonFinal":0.1322}
Ld con exponente 0.81 sobre yc/dz: 2.054
LIBRO {"b":1.2516,"yc":0.2534,"D":0.03177,"Ld":1.3556,"y1":0.0997,"y2":0.5233,"yp":0.3746,"L":2.118,"Lt":3.4736, ...}
APP   {"D":0.31673,"D^3":0.03177,"Ld":3.1018,"y1":0.0997,"y2":0.5233,"Lj":2.9226,"Ld+Lj":6.0245,"escalonFinal":0.0872}
Ld con exponente 0.81 sobre yc/dz: 1.3556
```

- y₁ y y₂ de la app **coinciden** con Rand (Villón).
- **Ld no coincide**: 3.248 frente a 2.054 m y 3.102 frente a 1.356 m. Con el exponente 0.81, la app daría el valor del libro.
- Lt: libro 5.06 m frente a app 7.40 m (Ld + Lj), por el error de Ld y por usar 6.9 en vez de 5.

### 2.5 Anomalías del libro (cap. 4)

- Pág. 69: el esquema de las caídas pequeñas SENARA no dice si «h = 0.60 m» es un valor fijo o un máximo.
- Pág. 72: impresa girada, pero legible.
- Fig. 4.4 (pág. 73): nomograma log-log. Solo admite lecturas aproximadas; las etiquetas de las curvas (0.6, 1.0, 2.0, 5.0, ∞) se leen con dificultad.
- Pág. 67–68: el texto de la caída dice «ancho de la rápida» al presentar las fórmulas empíricas. Es un arrastre del capítulo 3.

---

## 3. Capítulo 5 – Vertedero lateral (págs. 75–96)

### 3.1 Procedimiento y ecuaciones del libro

| Tema | Ecuación / criterio | Pág. |
|---|---|---|
| Objeto | Qpasa = Qmáx − Qv; Qpasa ≈ 1.2 a 1.3·Qd | 75 |
| Vertedero frontal | Q = C·L·h^(3/2) (C = 1.84 de cresta aguda; C = 2 en perfil Creager); C = m√(2g) → Q = m√(2g)·L·h^(3/2) | 77 |
| Coeficiente m (pared delgada, Z = 0) | Teórica: m = 0.434 + 0.21·h²/(h+a)². Bazin: m = (0.405 + 0.003/h)(1 + 0.55·h²/(h+a)²). Rehbock: m = (2/3)(0.6035 + 0.0813·h/a + 0.00009/a)(1 + 0.0011/h)[exponente poco legible] | 78 |
| Cresta inclinada hacia aguas abajo | Factor k de Bazin (tabla 5.1): Z = 0 → 1; 1/3 → 1.05; 2/3 → 1.09; 1 → 1.12; 2 → 1.14; 4 → 1.16 | 78–79 |
| Criterios | Altura de la cresta = yn; siempre queda un excedente teórico de unos 10 cm sobre yn; Qd = caudal sobre yn hasta el tirante total o hasta el nivel de máxima avenida | 79 |
| Hipótesis | E constante a lo largo de la cresta; lámina lineal; m constante (promedio de los extremos) | 79–80 |
| Tipos de flujo (Frazer) | a, b, c, d, e (fig. 5.2) | 80–82 |
| Procedimiento I (lámina lineal) | hx = h₀ + (h₁−h₀)x/L; dQ = m√(2g)hx^(3/2)dx (5.1); Qv = m√(2g)·L·(2/5)(h₁^(5/2) − h₀^(5/2))/(h₁−h₀) (5.3). Subcrítico: K₁ = h₀/h₁ < 1, φ₁ = (2/5)(1−K₁^(5/2))/(1−K₁) (5.5), Qv = m√(2g)·L·φ₁·h₁^(3/2) (5.6). Supercrítico: K₀ = h₀/h₁ > 1, φ₀ = (2/5)(K₀^(5/2) − 1)/(K₀^(3/2)(K₀ − 1)), Qv = m√(2g)·L·φ₀·h₀^(3/2) | 82–86 |
| Proceso subcrítico (I) | Datos Q₁, h₁ = y₁ − a, L → m de **Bazin** → suponer φ₁ → Qv → Q₀ = Qv + Q₁ → y₀ por la ecuación de la energía, h₀ = y₀ − a → K₁ → φ₁ → iterar | 86–87 |
| Procedimiento II (escalonado) | dy = Q·dQ/(Q²T/A − gA²) (5.7); Δh = Q·ΔQ/(Q²T/A − gA²) (5.8); ΔQ = m·h·√(2gh)·ΔL (5.9); m **teórica**; tabla 5.2 con ΔL = 0.5, 1, … En subcrítico se avanza hacia aguas arriba desde y₁ y Q₁; Qv = Q₀ − Q₁ | 87–92 |
| Procedimiento III (gráfico, De Marchi) | Q = A√(2g(E−y)) (5.10) (curva C); q = m·h·√(2gh)·ΔL = m(y−a)^(3/2)√(2g)ΔL (5.11) (curva V); construcción gráfica de las figs. 5.4 y 5.5 | 92–94 |

**Ejemplo (pág. 95, fig. 5.6).** Canal trapezoidal con b = 2 m, Z = 1, n = 0.015 y S = 0.001. Vertedero de L = 6 m
con la cresta a a = 0.85 m (tirante normal 0.85 m). Al final del vertedero puede llegar a y = 1.05 m (+23.5 %).
La barrera tiene talud interior 1:1 y espesor de umbral de 0.10 m. Se pide Qv con y = 1.05 m al final.
**No se imprime la solución.**

### 3.2 Qué hace la app

`lateral` en `aforos.js:315-360` (expuesta como `calcularAforo({tipo:'lateral'})` y `resolverLongitud`, `:461-470`):
- Canal **rectangular** de ancho B, umbral P, Q₁ y y₁ **aguas arriba**. Solo subcrítico; si F₁ ≥ 1 devuelve error (`:327`).
- Solución analítica de De Marchi con energía constante (`:331-339`). Es la forma cerrada del Procedimiento III del libro.
- Cm = 0.611·√(1 − 3F₁²/(F₁²+2)) (Subramanya y Awasthy) (`:328`) o el valor que dé el usuario. Equivale a m = (2/3)·Cm.
- Calcula el muro aguas arriba (`:399`).
- No hay m teórica, de Bazin ni de Rehbock; tampoco factor k por inclinación, sección trapezoidal, flujo
  supercrítico, ni criterios de diseño (cresta = yn, Qpasa = 1.2–1.3·Qd, excedente de 10 cm).

### 3.3 Diferencias

| Ítem | Libro (pág.) | App (archivo:línea) | Consecuencia | Recomendación |
|---|---|---|---|---|
| **Coeficiente de descarga** | m teórica 0.434 + 0.21h²/(h+a)² ≈ 0.44, o Bazin o Rehbock; independiente de F (78, 91) | Cm de Subramanya y Awasthy en función de F₁: m_eq = (2/3)Cm ≈ 0.30 con F₁ = 0.6 (`aforos.js:328`) | **Qv un 40 % menor** que el del libro con la misma geometría (0.446 frente a 0.744 m³/s) y L necesaria un 46 % mayor (8.78 frente a 6 m) | Ofrecer las fórmulas del libro (teórica, Bazin, Rehbock) como opciones y dejar visible la elección. Revisar si Subramanya y Awasthy (deducido para umbral bajo) aplica con P/y₁ alto. Anotar la diferencia en el PR, no cambiarla sin fuente |
| Inclinación de la cresta | Factor k (tabla 5.1) (78–79) | No existe | En el ejemplo (talud 1:1), k = 1.12 sube Qv de 0.755 a 0.810 m³/s | Agregar k como dato |
| Sección del canal | Trapezoidal (ejemplo; T y A generales en 5.7) (88, 95) | Solo rectangular (`:315-325`) | **El ejemplo del libro no se puede calcular en la app** | Integrar numéricamente (el Procedimiento II vale para cualquier sección) |
| Régimen | Subcrítico y supercrítico (φ₀; fig. 5.5) (86, 94) | Solo subcrítico (`:327`) | — | Agregar el supercrítico (integrar desde aguas arriba) |
| Dato de control | Subcrítico: se conoce y₁ y Q₁ **aguas abajo** del vertedero y se calcula hacia aguas arriba (86, 91) | Se dan Q₁ y y₁ **aguas arriba** y se calcula hacia aguas abajo | En la práctica, el control subcrítico está aguas abajo. La app obliga a iterar a mano para el caso del libro | Admitir el tirante aguas abajo como dato |
| Criterios de diseño | Cresta = yn; excedente de unos 10 cm; Qpasa = 1.2–1.3·Qd (75, 79) | No hay | — | Avisos o verificaciones |
| Formulación | Procedimientos I (φ), II (escalonado) y III (gráfico) | De Marchi en forma cerrada | Son equivalentes: con Cm = 1.5·m la app reproduce el Procedimiento II (0.7426 frente a 0.7443 m³/s) | Mantener; documentar la equivalencia m = (2/3)Cm |

### 3.4 Ejemplo del libro en la app

Supuestos propios: Q₁ aguas abajo por Manning con y = 1.05 m (flujo uniforme después del vertedero); m teórica.
Guion: `calc/lateral.js`.

```
$ cd apps/frava-canal && node /tmp/claude-0/s/593870126472/scratchpad/villon/calc/lateral.js
EJEMPLO LIBRO (trapecio b=2, Z=1), Q1 aguas abajo por Manning con y=1.05: 5.0369
 k=1: procII dL=0.5 {"Q0":5.8153,"y0":0.9698,"Qv":0.7784}  dL=0.01 {"Q0":5.7923,"y0":0.9702,"Qv":0.7554}  procI {"Q0":5.791,"y0":0.9703,"Qv":0.7541,"phi1":0.7222,"m":0.4393}
 k=1.12: procII dL=0.5 {"Q0":5.8752,"y0":0.9602,"Qv":0.8383}  dL=0.01 {"Q0":5.8471,"y0":0.9608,"Qv":0.8102}  procI {"Q0":5.846,"y0":0.9609,"Qv":0.8091,"phi1":0.6922,"m":0.439}

CANAL RECTANGULAR B=2 (para comparar con la app), Q1 por Manning con y=1.05: 2.8341
 libro procII dL=0.01: {"Q0":3.5785,"y0":0.9691,"Qv":0.7443}
 APP calcularAforo lateral (Q1=Q0,y1=y0 del libro, L=6): { Qvertido: 0.4459, y2: 1.0235, Q2: 3.1326, F1: 0.5988, Cm: 0.4506, m_equiv: 0.3004 }
 APP con Cm=1.5*m_teorica(h=0.15): { Qvertido: 0.7426, y2: 1.0499 }
 APP resolverLongitud para Qv del libro: 8.7767
```

- Ejemplo trapezoidal (cálculo propio con el método del libro): **Qv ≈ 0.75 m³/s (k = 1) u 0.81 m³/s (k = 1.12)**.
  Los Procedimientos I y II coinciden (0.754 y 0.755). Con ΔL = 0.5 m, como en la tabla 5.2, el resultado es 0.778.
  **La app no puede correr este ejemplo**, porque solo admite canal rectangular.
- Con un canal rectangular equivalente (B = 2 m), el **integrador de la app es correcto**. Con el m del libro
  (Cm = 1.5·m) da Qv = 0.7426 y y₂ = 1.0499, frente a 0.7443 y 1.05 del libro. **La diferencia está solo en el
  coeficiente**: con el Cm por defecto, la app da 0.446 m³/s.

### 3.5 Anomalías del libro (cap. 5)

- Pág. 78, Rehbock: el exponente del factor (1 + 0.0011/h) **no se lee con certeza** en el escaneo. En la forma
  habitual de Rehbock ese factor lleva exponente 3/2. Hay que verificarlo en otra fuente antes de implementarlo.
- Pág. 86 (Procedimiento I, paso 2) pide m de **Bazin**; pág. 90 (Procedimiento II) pide la fórmula **teórica**.
  Es una inconsistencia menor.
- Pág. 95: el «espesor del umbral 0.10 m» y el «talud interior 1:1» no se usan explícitamente en ningún
  procedimiento; el talud solo encaja con el factor k de la tabla 5.1.

---

## 4. Capítulo 10 – Tomas laterales (págs. 169–182)

### 4.1 Procedimiento y ecuaciones del libro

Es una toma **de canal a canal** (regulador de cabecera): compuerta y tubería que atraviesa el bordo, más caja
de entrada (fig. 10.4, criterios del USBR).

| Paso | Ecuación / criterio | Pág. |
|---|---|---|
| Disposición | Toma normal al canal; compuerta cuadrada del tamaño del tubo; tubería de unos 5 m si cruza un camino; para medir con exactitud, doble compuerta | 169–171 |
| 1 | Δh = v₂²/2g + Σh₁₋₂ (10.1); Σh = he + hf (10.2); he = Ke·v²/2g (10.3), con Ke de la tabla 10.1 (1.00; 0.78; **0.50 arista en ángulo recto**; 0.23; 0.10; 0.004) | 172–174 |
| 1 | hf = 124.579·n²·L/D^1.333·v²/2g (10.4); Δh = (1 + Ke + 124.579n²L/D^1.333)·hv; con n = 0.015 y Ke = 0.5: **Δh = (1.5 + 0.028·L/D^1.333)·hv** (10.6) | 174–176 |
| 2 | v en el conducto ≤ **1.07 m/s** (USBR) | 177 |
| 3 | A = Q/v (10.7); D = √(4A/π) (10.8); redondear al diámetro comercial superior; recalcular A y v | 177, 179 |
| 4 | Sumergencia a la entrada: Sme = D (10.9) o **Sme = 1.78·hv + 0.0762 m** (0.25 ft) (10.10) | 177, 179 |
| 5 | Sumergencia a la salida: **Sms = 0.0762 m** (3″) | 178, 180 |
| 6 | Caja de entrada: **B = D + 0.305 m** (D + 1′) (10.11) | 178, 180 |
| 7 | Carga en la caja, como vertedero de pared delgada: **h = (Q/(1.84·B))^(2/3)** (10.12) | 178, 180 |
| 13 | Cotas: SLAC = fondo + y₁; A = SLAC − h; B = SLAC − Sme − D; B′ = B + D; C = B − 0.1016 (4″); SLAL = SLAC − Δh; D = SLAL − Sms − D; E = SLAL − y₂ | 180 |
| 14 | Longitud de salida: Lmín = 1.525 m (5′); Hinds: L = (T − D)/(2·tg 22.5°) | 180 |
| 15 | Talud de la transición de salida: máximo 4:1 | 181 |

**Ejemplo (pág. 181).** Canal principal con Q = 1 m³/s, b = 0.80 m, S = 0.001, Z = 1, n = 0.025, y = 0.8406 m y
v = 0.725 m/s. Lateral con Q = 0.200 m³/s, b = 0.30 m, S = 0.001, Z = 1, n = 0.025, y = 0.5098 m y v = 0.4844 m/s.
Fondo del canal principal en la cota 100.00; tubería de 5 m. **No se imprime la solución.**

### 4.2 Qué hace la app

`calcularToma({tipo:'lateral'})` (`tomas.js:121-172`) implementa **otra estructura**: la captación lateral de río
según Krochin. Tiene ventana con barrotes, Q = K·s·M·b·H^1.5 (`:151`), sumergencia de Komov (`:14-35`),
transición de dos arcos a 12.5° (`:37-50, :168`), azud Creager (`:72-119`) y colchón (`:55-70`).
Su validación es el Ejemplo 5.1 de Krochin (`src/draw/controlDocumento.js:115`). La app **no tiene** el diseño de
la toma de canal con tubería del capítulo 10 de Villón.

### 4.3 Diferencias

| Ítem | Libro (pág.) | App (archivo:línea) | Consecuencia | Recomendación |
|---|---|---|---|---|
| Tipo de estructura | Toma de canal a canal con tubería y caja (169–181) | Bocatoma lateral de río con rejilla y azud (Krochin) (`tomas.js:121-172`) | Mismo nombre, objetos distintos. El ejemplo de Villón no se puede introducir (pide H, Z y M) | Agregar un tipo nuevo (por ejemplo `tomaCanal`) y aclarar el nombre «Toma lateral con azud» que ya usa la memoria (`memoriaToma.js:10`) |
| Velocidad en el conducto | ≤ 1.07 m/s (177) | — | — | Incluirla en el tipo nuevo |
| Pérdida total | Δh = (1 + Ke + 124.579n²L/D^1.333)·hv (10.5–10.6) | — | — | Usar la forma general (10.5) con Ke de la tabla 10.1 y n como datos. 0.028 vale solo para n = 0.015 y Ke = 0.5 |
| Sumergencias, caja, carga, cotas, salida | (10.9)–(10.12), cotas A–E, Lmín 1.525 m, talud 4:1 (177–181) | — | — | Implementarlas todas; son algebraicas |
| Transición | Hinds, 22.5° (180) | Arcos a 12.5° (Krochin) (`:168`) | Criterios distintos para estructuras distintas | Mantener cada uno en su estructura |

### 4.4 Ejemplo del libro (cálculo propio; la app no lo admite)

```
$ node /tmp/claude-0/s/593870126472/scratchpad/villon/calc/toma.js
{ A: 0.1869, Dcalc: 0.4878 }
18" (0.4572 m) {"v":1.2182,"cumple_v":false,...}
20" (0.508 m) {"v":0.9868,"cumple_v":true,"hv":0.0496,"dh":0.0916,"Sme":0.1645,"Sme_alt_D":0.508,"Sms":0.0762,"B":0.813,"h":0.2615,"SLAC":100.8406,"cotaA":100.5791,"cotaB":100.1681,"cotaB2":100.6761,"cotaC":100.0665,"SLAL":100.749,"cotaD":100.1648,"cotaE":100.2392,"T":1.3196,"Lsalida":1.525,...}
21" (0.5334 m) {"v":0.895,"cumple_v":true,"hv":0.0408,"dh":0.0745,...}

$ cd apps/frava-canal && node -e "const {calcularToma}=require('./src/calc/tomas.js');console.log(JSON.stringify(calcularToma({tipo:'lateral',Q:0.2})))"
{"ok":false,"tipo":"lateral","errores":["Q, H, Z, M, K, separación y barrote deben ser positivos y finitos."],...}
```

Con D = 0.4878 m redondeado a 20″ (0.508 m; el diámetro comercial es un supuesto propio):
v = 0.987 m/s (≤ 1.07), hv = 0.0496, Δh = 0.0916 m, Sme = 0.1645 m, B = 0.813 m, h = 0.2615 m,
SLAC = 100.841, SLAL = 100.749, cota B = 100.168, cota D = 100.165, cota E = 100.239 y L salida = 1.525 m
(Hinds da 0.95 m). La pendiente de la salida es 0.074/1.525 ≈ 1:20, dentro del máximo 4:1.

### 4.5 Anomalías del libro (cap. 10)

- Pág. 178 escribe «B = D + 0.305» y pág. 180 «b = D + 0.305 m»: misma magnitud con dos símbolos.
- Pág. 180 escribe «2Tg22.5°» por 2·tg 22.5°. Hay erratas tipográficas («Procrdimirnto», pág. 177; «semergencia», pág. 179).
- Pág. 177: el criterio Sme = D (10.9) y el de (10.10) dan valores muy distintos (0.508 y 0.165 m en el ejemplo), y el libro no dice cuál prefiere.
- El texto extraído de la pág. 180 dice «Q = 1.845h^(3/2)»; en la imagen se lee **Q = 1.84·B·h^(3/2)**.

---

## 5. Resumen de prioridades

1. **Error de código en la caída vertical:** `Ld = dz·4.30·D^0.09` debe llevar exponente 0.81
   (`rapidas.js:344`, `test/rapidas.test.js:122`, `memoriaRapida.js:58`). En el ejemplo sobrestima Ld entre 58 y 129 %.
2. **Rápida:** el y₁ de la poza se toma al final de la rápida, sin trayectoria ni descenso del colchón. En el
   ejemplo del libro, la app dice «sin poza» y el libro diseña un colchón 0.26 m por debajo del canal con
   y₁ = 0.165 m, valor que coincide con la fig. 3.7. Faltan además las curvas I y II, la trayectoria y las transiciones.
3. **Vertedero lateral:** el integrador De Marchi es correcto, pero el Cm por defecto (Subramanya y Awasthy) da
   un Qv un 40 % menor que el m del libro. Faltan la sección trapezoidal (el ejemplo del libro es trapezoidal),
   el régimen supercrítico, el factor k y el dato del tirante aguas abajo.
4. **Toma lateral:** la app tiene la bocatoma de río de Krochin. El capítulo 10 de Villón (toma de canal con
   tubería, criterios USBR) no está implementado.
5. Ningún ejemplo del libro trae solución impresa. Solo la rápida tiene un control gráfico (fig. 3.7), y el
   procedimiento del libro lo reproduce.
