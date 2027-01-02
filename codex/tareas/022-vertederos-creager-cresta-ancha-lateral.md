# 022 · Motor y memoria: vertedero Creager (perfil WES), de cresta ancha y lateral (De Marchi)
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/test/aforos.test.js
Depende de: 011, 015, 016 (integradas). Las tareas 023 (dibujo) y 024 (pantalla) dependen de esta.

Pruebas: `codex/tareas/022.pruebas.sh`

## Objetivo
El usuario pidió tres vertederos más en Caudales: el **Creager** (cimacio u ogee), el de **cresta ancha** y el
**lateral**. Esta tarea agrega los tres tipos al motor `aforos.js` y a su memoria. Usa los mismos patrones de los 5
tipos que ya existen: `MODELOS[tipo](entrada)`, la función `coeficiente`, `calcularAforo` y `resolverCarga`.

HCanales no trae estos vertederos. Las fórmulas siguientes vienen de las fuentes citadas. Todo coeficiente que no
esté comprobado contra la fuente va como **SELECCIONADO**, con `verificar` en la fuente. **No inventes coeficientes,
tablas ni curvas.**

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/calc/aforos.js`: `MODELOS`, `coeficiente`, `error`, `calcularAforo` (su `variable` y sus validaciones),
  `resolverAforo` (bisección con `minimo` y `maximo`), `resolverCarga` y `resolverAbertura`;
- `src/draw/memoriaAforo.js`: `ESTRUCTURAS` (`nombre`, `ecuacion`, `dibujo`, `datos`, `derivados`), `esquema` y
  `memoriaAforoHtml`;
- `test/aforos.test.js`: el estilo de las pruebas.

`G = 9.81` viene de `src/calc/canal.js`. No la vuelvas a definir.

## Qué implementar

### Ayudante común: carga de energía con velocidad de llegada
Cuando el usuario da la altura del paramento `P`, la carga de energía es `H = h + v²/(2g)` con
`v = Q / (ancho · (P + h))`. Como Q depende de H, se resuelve por punto fijo: arranca con `H = h` y termina
cuando el cambio es menor que 1e-12 m, con un máximo de 100 iteraciones. Si no converge, devuelve error.

Escribe **una sola** función interna, `cargaConLlegada(h, P, ancho, caudalDeH)`, y úsala en Creager y en cresta
ancha. Sin `P`, H = h y se agrega el aviso `Velocidad de llegada despreciada (H = h)`. Devuelve `He` (o `H`) y
`Cv = (H/h)^1.5` en el resultado.

### 1. `creager`: vertedero de cimacio con perfil WES
Entrada:

| Campo | Significado | Por defecto |
|---|---|---|
| `L` | Longitud neta de cresta (m) | requerido |
| `h` | Carga sobre la cresta (m) | requerido |
| `P` | Altura del paramento aguas arriba (m) | opcional |
| `Hd` | Carga de diseño del perfil (m) | `h` |
| `N` | Número de pilas | 0 |
| `Kp` | Coeficiente de contracción de pilas | 0.01 |
| `Ka` | Coeficiente de contracción de estribos | 0.10 |
| `C` | Coeficiente de descarga, SI | 2.18 |

- **Caudal:** `Q = C · Le · He^1.5`, con `Le = L − 2·(N·Kp + Ka)·He`.
  - Fuente: USBR, *Design of Small Dams*, 3.ª ed. (1987), cap. 9, vertedero de cimacio.
  - Si `Le ≤ 0`, devuelve error.
  - `maximo` para la bisección: `L / (2·(N·Kp + Ka))`, si el denominador es mayor que 0.
- **Coeficientes:**
  - `C` por defecto: 2.18 (≈ 3.95 pie^½/s) es el valor de la curva de USBR para P/Hd ≥ 3 y He = Hd. Va SELECCIONADO,
    con la fuente `USBR, Design of Small Dams, fig. 9-23 (verificar)`. Si el usuario lo ingresa, la fuente es
    `Valor introducido por el usuario`.
  - `Kp` y `Ka`: SELECCIONADO, `USBR, Design of Small Dams, cap. 9 (verificar según forma de pilas y estribos)`.
- **Avisos:**
  - si `P` está dado y `P/Hd < 3`: `P/Hd < 3: el coeficiente C disminuye; leerlo en USBR fig. 9-23 e ingresarlo`;
  - si `|He/Hd − 1| > 0.05`: `He ≠ Hd: corregir C con USBR fig. 9-24 e ingresarlo`.
- **Perfil de la cresta (cara aguas abajo):** `x^1.85 = 2 · Hd^0.85 · y`. Es el perfil estándar WES de paramento
  vertical: x hacia aguas abajo desde la cresta e y hacia abajo, en m.
  - Exporta `perfilCreager(Hd, puntos = 17)` → `[{x, y}]` con x de 0 a 1.6·Hd, espaciado uniforme.
  - Devuélvelo también en el resultado como `perfil`.
  - Coeficiente `Perfil WES (K = 2, n = 1.85)` SELECCIONADO, fuente
    `USACE-WES Hydraulic Design Criteria, en USBR Design of Small Dams cap. 9 y Chow (1959) (verificar)`.
  - Aviso fijo: `Se calcula solo el perfil aguas abajo; el cuadrante aguas arriba según USBR`.
- Resultado: `Q`, `h`, `He`, `Hd`, `Le`, `Cv`, `perfil`, `entrada: {L, h, P?, Hd, N, Kp, Ka, C}`, `coeficientes` y
  `avisos`.

### 2. `crestaAncha`: vertedero de cresta ancha horizontal
Entrada:

| Campo | Significado | Por defecto |
|---|---|---|
| `b` | Ancho de cresta (m) | requerido |
| `Lc` | Longitud de cresta en el sentido del flujo (m) | requerido |
| `h` | Carga sobre la cresta (m) | requerido |
| `P` | Altura de la cresta sobre el fondo (m) | opcional |
| `h2` | Carga aguas abajo sobre la cresta (m) | opcional |
| `Cd` | Coeficiente de descarga | ver abajo |

- **Caudal:** `Q = Cd · (2/3)·√(2g/3) · b · H^1.5`. La constante vale 1.7049 con g = 9.81. Es el flujo crítico sobre
  la cresta (Chow, 1959; Bos, 1989).
- **Coeficiente `Cd` por defecto:** `0.93 + 0.10·H/Lc`.
  - Fuente: Bos, *Discharge Measurement Structures* (ILRI, 3.ª ed., 1989), §4.1, cresta de nariz redondeada;
    SELECCIONADO, `verificar`.
  - Aviso si `H/Lc < 0.1` o `H/Lc > 1.0`: `H/Lc fuera del rango de Bos (0.1–1.0): Cd extrapolado`.
  - Si el usuario da `Cd`, se usa ese valor.
- **Sumergencia:** si `h2` está dado y `h2/h > 0.66`, agrega el aviso
  `Flujo sumergido (h2/h > 0.66, límite modular de Bos): el caudal libre sobrestima`.
  El límite 0.66 va como coeficiente SELECCIONADO, con la fuente Bos §4.1 (verificar).
- Resultado: `Q`, `h`, `H`, `Cd`, `Cv`, `relacionHL` (H/Lc), `entrada: {b, Lc, h, P?, h2?, Cd?}`, `coeficientes` y
  `avisos`.

### 3. `lateral`: vertedero lateral en canal rectangular (De Marchi)
Es flujo espacialmente variado con energía específica constante a lo largo del vertedero, en régimen
**subcrítico**.

Entrada:

| Campo | Significado | Por defecto |
|---|---|---|
| `B` | Ancho del canal (m) | requerido |
| `P` | Altura de la cresta sobre el fondo (m) | requerido |
| `Q1` | Caudal que llega aguas arriba (m³/s) | requerido |
| `y1` | Tirante aguas arriba del vertedero (m) | requerido |
| `L` | Longitud del vertedero (m) | requerido para calcular Q |
| `Cm` | Coeficiente de De Marchi | ver abajo |

- **Ecuaciones** (De Marchi, 1934; Chow, 1959, cap. 12; Subramanya, *Flow in Open Channels*):
  - `E = y1 + Q1²/(2g·B²·y1²)`, constante;
  - `dQ/dx = −(2/3)·Cm·√(2g)·(y − P)^1.5`;
  - `L = (3B/(2Cm)) · [φ(y2) − φ(y1)]`;
  - `φ(y) = ((2E − 3P)/(E − P))·√((E − y)/(y − P)) − 3·asin(√((E − y)/(E − P)))`.
- **Coeficiente `Cm` por defecto:** `0.611·√(1 − 3F1²/(F1² + 2))`, con `F1 = Q1/(B·y1·√(g·y1))`.
  SELECCIONADO, fuente `Subramanya y Awasthy (1972), J. Hydraulics Div. ASCE 98(1) (verificar)`. Si el usuario lo
  da, se usa ese valor.
- **Validaciones (errores):**
  - `y1 > P`;
  - `F1 < 1` (`Régimen supercrítico: no cubierto por esta versión`).
- **Cálculo de Q (vertido) a partir de L:**
  - resuelve `y2 ∈ (y1, E)` tal que `(3B/(2Cm))·(φ(y2) − φ(y1)) = L`, por bisección;
  - luego `Q2 = B·y2·√(2g·(E − y2))` y `Q = Q1 − Q2`;
  - si `L` es mayor o igual que la longitud que vierte todo el caudal (`y2 → E`), devuelve error:
    `La longitud vierte todo el caudal: reducir L`.
- **Inversa:** exporta `resolverLongitud({tipo: 'lateral', Q, B, P, Q1, y1, Cm?})`. Recibe el caudal vertido deseado
  `Q`, con `0 < Q < Q1`. Calcula `Q2 = Q1 − Q`, obtiene `y2` de `Q2 = B·y2·√(2g(E − y2))` en la rama subcrítica
  (`y2 ≥ 2E/3`) y de ahí `L` con la fórmula cerrada. Devuelve el mismo objeto que `calcularAforo` con ese L,
  `variableResuelta: 'L'` y `Qobjetivo`.
- Resultado: `Q` (vertido), `Q1`, `Q2`, `y1`, `y2`, `E`, `F1`, `Cm`, `L`, `entrada: {B, P, Q1, y1, L, Cm?}`,
  `coeficientes` y `avisos`. En `lateral`, `calcularAforo` no exige `h`.
- `resolverCarga` con `lateral` devuelve el error de tipo incompatible, igual que con la compuerta.

### 4. Memoria (`src/draw/memoriaAforo.js`)
- Agrega a `ESTRUCTURAS`:
  - `creager`: nombre `Vertedero de cimacio Creager (perfil WES)`;
  - `crestaAncha`: nombre `Vertedero de cresta ancha`;
  - `lateral`: nombre `Vertedero lateral (De Marchi)`.
- Para cada uno, escribe con las fórmulas de arriba:
  - `ecuacion`;
  - `datos` y `derivados`: He, Le y Hd; H, Cd, H/Lc y Cv; E, F1, Cm, y2 y Q2;
  - un `dibujo` esquemático en el mismo estilo SVG de 320×130 que los demás: cimacio con su curva, bloque de cresta
    ancha, y planta del canal con la abertura lateral.
- En `creager`, agrega en 3. Resultados una tabla corta del perfil WES (x, y) cada 4 puntos.
- En la sección 7, agrega una línea por tipo:
  - Creager: C por defecto válido para P/Hd ≥ 3 y He = Hd;
  - cresta ancha: Cd de Bos para nariz redondeada;
  - lateral: solo canal rectangular y régimen subcrítico.
- Los coeficientes entran solos en la tabla de trazabilidad, porque se arma desde `r.coeficientes`.
- `vista3dAforo` **no** se toca aquí (tarea 023). Si no conoce el tipo, la memoria no debe romperse: la figura 3D se
  omite. Si hoy la función lanza una excepción o dibuja algo vacío, protege la llamada **en la memoria**.

## Pruebas (`test/aforos.test.js`)
Valores calculados a mano con g = 9.81:
- **Creager:**
  - `L=10, h=1, Hd=1, N=0, Ka=0.10, C=2.18`, sin P → `Le = 9.8` y `Q = 21.364` (1e-9 relativo);
  - `resolverCarga` con ese Q da h = 1 (1e-6);
  - `perfilCreager(2)`: `y(x=1.6·2) = 3.2^1.85/(2·2^0.85)` (1e-12) y el primer punto es (0, 0);
  - con `P=4` y `Hd=1`: He > h, `Q = C·Le·He^1.5` con residuo < 1e-9, y `He = h + (Q/(L·(P+h)))²/(2g)` con residuo
    < 1e-9;
  - con `P=2, Hd=1` aparece el aviso `P/Hd < 3`.
- **Cresta ancha:**
  - `b=2, Lc=1, h=0.30`, sin P → `Cd = 0.96` y `Q = 0.537874` (1e-5);
  - con `h2 = 0.25` aparece el aviso de sumergencia;
  - con `Lc = 5` (H/Lc = 0.06) aparece el aviso de rango;
  - `resolverCarga` invierte el caso (1e-6).
- **Lateral:**
  - `B=2, P=0.5, Q1=2, y1=1, L=1, Cm=0.6` → `Q = 0.65615` (1e-4) y `y2 = 1.02925` (1e-4). Son valores de una
    integración Runge-Kutta independiente (Claude);
  - comprobación cerrada: con el y2 devuelto, `(3B/(2Cm))·(φ(y2) − φ(y1)) = L` (1e-9);
  - sin Cm → `Cm = 0.56481` (1e-4), `Q = 0.61622` (1e-4);
  - `resolverLongitud` con `Q = 0.65615` da `L ≈ 1` (1e-3);
  - errores: `y1 ≤ P`, `F1 ≥ 1` y L demasiado larga (L = 3).
- **Memoria:** los 3 tipos, con un caso `ok`, contienen el nombre de la estructura, las 8 secciones en orden,
  `Trazabilidad`, cada fuente citada (`Design of Small Dams`, `Bos`, `Subramanya`) y ningún `undefined`, `NaN` ni
  `null`.
- Las pruebas existentes de los 5 tipos siguen pasando sin cambiar sus tolerancias.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `vista3d.js`, `planos.js` y `tools/` (tarea 023), y `src/ui/` (tarea 024).
- La digitalización de las curvas USBR (fig. 9-23 y 9-24), el cuadrante aguas arriba del perfil, el vertedero
  lateral en régimen supercrítico o en sección trapezoidal, y la cresta ancha sumergida (corrección del caudal).
- No agregar dependencias.
