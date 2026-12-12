# 025 · Motor y memoria de obras de toma: toma lateral con azud, toma tirolesa y galería filtrante
Agente: codex
Archivos: apps/frava-canal/src/calc/tomas.js, apps/frava-canal/src/draw/memoriaToma.js, apps/frava-canal/test/tomas.test.js
Depende de: 022 (integrada). Corre en paralelo con la 026: no comparten archivos. El plano, la vista 3D y la pantalla van en las
tareas 027, 028 y 029.

Pruebas: `codex/tareas/025.pruebas.sh`

## Objetivo
El usuario pidió las obras de toma: la toma superficial (lateral con azud), la toma tirolesa (rejilla de fondo) y la galería
filtrante. Esta tarea crea el motor `src/calc/tomas.js` y su memoria. Cada fórmula lleva su fuente y su estado, igual que en
`aforos.js`:
- **VERIFICADO:** comprobada contra un ejemplo resuelto del libro o de la planilla del usuario.
- **SELECCIONADO:** valor elegido de la fuente; la memoria dice `verificar`.

**No inventes coeficientes.** Lo que no tenga fuente aquí es un dato de entrada que da el usuario.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`.

**Código que hay que reutilizar.** No dupliques nada de esto:
- `src/calc/aforos.js`:
  - `calcularAforo({tipo:'creager', L, h, C, P, Hd})` para el azud;
  - `coeficiente` y el patrón `{ok, errores, avisos, coeficientes, entrada}`;
  - copia el patrón, no el código; si te hace falta una utilidad de ese archivo, anótalo en tu mensaje final.
- `src/calc/resalto.js`: `calcularResalto({seccion:'rectangular', dims:{b}, Q, y1})` para el conjugado del colchón.
- `src/calc/canal.js` (`G`) y `src/calc/secciones.js` (`propiedades`).
- `src/draw/controlDocumento.js` y `src/draw/memoriaAforo.js`: la estructura de la memoria (8 secciones, trazabilidad,
  validación y firmas) y cómo arma su esquema SVG.

`codigoDocumento` acepta cualquier tipo. Los textos `TOM` y `RAP` de `VALIDACION` ya están en `controlDocumento.js`
(los agregó Claude). Usa `seccionValidacion('TOM')`. **No** modifiques `controlDocumento.js`.

## Qué implementar: `src/calc/tomas.js` (CommonJS, funciones puras)
API: `calcularToma({ tipo: 'lateral' | 'tirolesa' | 'galeria', ... })` → `{ ok, errores, avisos, tipo, entrada, coeficientes, ... }`.

### 1. `lateral`: toma convencional con azud (Krochin, *Diseño Hidráulico*, 2.ª ed., EPN, cap. 5.1)
**Entrada:**

| Campo | Significado | Por defecto |
|---|---|---|
| `Q` | Caudal de captación (m³/s) | requerido |
| `H` | Carga sobre el umbral de la ventana (m) | requerido |
| `Z` | Desnivel entre el agua de afuera y la de adentro (m) | requerido |
| `M` | Coeficiente del vertedero de la ventana (Krochin, ec. 12.7) | requerido; no hay valor por defecto |
| `K` | Contracción por los barrotes | 0.85 |
| `separacion` | Luz entre barrotes (m) | 0.20 |
| `barrote` | Ancho del barrote (m) | 0.10 |
| `Vr` | Velocidad del río a caudal medio (m/s) | opcional |
| `Vc` | Velocidad de entrada al canal (m/s) | opcional |
| `anchoCanal` | Ancho del canal aguas abajo (m), para la transición | opcional |
| `azud` | `{ L, P, Qcrecida }`, para el azud | opcional |

**Cálculos:**
1. **Ventana como vertedero sumergido:** `Q = K·s·M·b·H^1.5`, de donde sale `b`.
   - `s` se interpola linealmente en la **Tabla 5.3** de Krochin (Komov), con `hs/H = (H − Z)/H`. Copia la tabla tal cual:

     | hs/H | 0.40 | 0.45 | 0.50 | 0.55 | 0.60 | 0.62 | 0.63 | 0.65 | 0.66 | 0.68 | 0.70 | 0.72 | 0.74 | 0.75 | 0.76 | 0.78 |
     |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
     | S | 0.990 | 0.986 | 0.980 | 0.970 | 0.960 | 0.955 | 0.950 | 0.940 | 0.930 | 0.921 | 0.906 | 0.889 | 0.869 | 0.858 | 0.846 | 0.820 |

     | hs/H | 0.80 | 0.82 | 0.84 | 0.85 | 0.86 | 0.88 | 0.90 | 0.92 | 0.94 | 0.95 | 0.96 | 0.97 | 0.98 | 0.99 | 1.00 |
     |---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
     | S | 0.790 | 0.756 | 0.719 | 0.699 | 0.672 | 0.629 | 0.575 | 0.515 | 0.449 | 0.412 | 0.369 | 0.318 | 0.254 | 0.138 | 0.000 |

   - Para `hs/H < 0.40`, s = 1 con el aviso `descarga libre`.
   - Estado de la tabla: SELECCIONADO. Krochin la da para el perfil hidrodinámico del azud; en su Ejemplo 5.1 la aplica a la
     ventana y la reproduce (0.90 → 0.575).
2. **Barrotes:** `n = ceil(b / separacion)` espacios, `n − 1` barrotes y ancho total `B = b + (n − 1)·barrote`.
3. **Ángulo de la toma** (Krochin, ec. 5.1), si vienen `Vr` y `Vc`: `α = acos(Vr/Vc)`, en grados.
4. **Transición** (Krochin, ec. 5.2, criterio USBR de 12.5°), si viene `anchoCanal`:
   - `L = (B − anchoCanal) / (2·tan 12.5°)`;
   - sus anchos en x = 0, 0.25L, 0.5L, 0.75L y L. Usa **la misma** curva de dos arcos tangentes del libro solo si la
     fórmula está en el Ejemplo 5.3; si no, transición recta con aviso `forma de transición esquemática`.
5. **Azud**, si viene `azud`:
   - con `calcularAforo({tipo:'creager', L: azud.L, C: 2.2, P: azud.P, ...})`, resuelve la carga de crecida con
     `resolverCarga` (M = 2.2, Krochin p. ≈45, VERIFICADO contra los Ejemplos 5.4 y 5.5);
   - **colchón disipador** (Krochin, ec. 5.16 y Ejemplo 5.5):
     - tirante contraído `d1 = q / (k·√(2g·(T0 − d1)))`, por iteración, con `T0 = P + H0` y `k` = 0.95 (SELECCIONADO,
       rango 0.85–1.0 de Krochin);
     - conjugado `d2` con `calcularResalto`;
     - profundidad `Y = Kc·d2 − dn`, con `Kc` = 1.15 (SELECCIONADO, rango 1.10–1.20) y `dn` = tirante del río aguas
       abajo, dato del usuario (`azud.dn`);
     - luego recalcula con `T0 + Y` (dos pasadas, como el libro);
     - longitud del colchón `6.9·(d2 − d1)` (Rocha, *Hidráulica de tuberías y canales*, ec. 7-95, VERIFICADO).

### 2. `tirolesa`: toma de rejilla de fondo (planilla del usuario "TOMA TIROLESA – Bocatoma Cargachi", según GTZ 1989 y Krochin)
**Entrada:**

| Campo | Significado | Por defecto |
|---|---|---|
| `Qdis` | Caudal a captar (m³/s) | requerido |
| `Qmax` | Caudal de crecida del río a verificar (m³/s) | requerido |
| `Brio` | Ancho del río (m) | requerido |
| `a` | Luz entre barrotes (m) | requerido |
| `t` | Ancho del barrote (m) | requerido |
| `alfa` | Inclinación de la rejilla (°) | 20 |
| `mu` | Coeficiente de la forma del barrote | 0.62 (barrote rectangular) |
| `b` | Ancho de la rejilla (m) | requerido |
| `L` | Largo de la rejilla adoptado (m) | requerido |
| `obstruccion` | Obstrucción de la rejilla (fracción) | 0.20 |

**Cálculos:**
- `c = 0.6·(a/(a + t))·cos(α)^1.5` y `k = 0.88·cos α`.
- **Largo necesario:** con `hcr = (Qdis²/(g·b²))^(1/3)` y `h = k·hcr`:
  - `Lnec = Qdis / ((2/3)·c·mu·b·√(2g·h))`;
  - el largo de diseño es `Lnec/(1 − obstruccion)`.
  - Si `L` adoptado es menor, aviso `L adoptado menor que el necesario`.
- **Captación en crecida:**
  - `H = (Qmax/(1.7·Brio))^(2/3)`, `hcr = (2/3)·H` y `h = k·hcr`;
  - `Qcap = (2/3)·c·mu·b·L·√(2g·h)`;
  - si `Qcap < Qdis`, aviso `La rejilla no capta Qdis con la crecida indicada`.
  - Ojo: la planilla del usuario **no** aplica la obstrucción. Este motor la aplica solo al largo de diseño, no a la
    verificación `Qcap`, para poder reproducir la planilla. Dilo en la memoria.
- **Contraste teórico** (French, *Hidráulica de canales abiertos*, ec. 6.4.28; barras casi verticales, energía constante):
  - `L_FC = (E/(ε·CD))·(y1/E)·√(1 − y1/E)`, con `ε = a/(a + t)`, `y1 = hcr` y `E = 1.5·hcr`;
  - `CD` = 0.435 para inclinación 1:5 y 0.497 horizontal (Chow 1959, citado por French). Interpola linealmente con
    `tan α`, SELECCIONADO;
  - es solo un resultado de contraste: no reemplaza el cálculo de la planilla.
- **Galería colectora bajo la rejilla** (planilla del usuario, "según Krochin"):
  - `Q(x) = Qdis·x/b`;
  - velocidad lineal de `V0 = 1` a `V1 = 2` m/s (entradas opcionales);
  - `d = Q/(V·L·cos α)`, con el ancho de la galería igual a `L·cos α`, o `anchoGaleria` si viene;
  - pendiente de Manning `S = (V·n/R^(2/3))²`, con `n` = 0.025 (entrada);
  - devuelve una tabla en 6 puntos y el Froude al final.
- **Resultados:** `c`, `k`, `hcr`, `h`, `Lnec`, `Ldiseno`, `Qcap`, `L_FC` y `galeria[]`.

### 3. `galeria`: galería filtrante (Dupuit)
- Fuente: ecuación de Dupuit (1863) para un dren en acuífero libre que recibe agua de los dos lados. SELECCIONADO, `verificar
  con el estudio hidrogeológico`.
- **Entrada:** `K` (m/s), `H` (espesor saturado, m), `h` (tirante en el dren, m), `R` (radio de influencia, m) y
  `Lgaleria` (m).
- **Cálculos:**
  - `q = K·(H² − h²)/R` por metro, sumando los dos lados (`K·(H² − h²)/(2R)` cada uno);
  - `Q = q·Lgaleria`;
  - con `Qdis` dado, devuelve el `Lgaleria` necesario.
- **Validaciones:** `H > h > 0`.
- **Avisos fijos:**
  - `K y R deben salir de una prueba de bombeo`;
  - `Dupuit supone acuífero libre homogéneo, dren que penetra hasta la base`.

## Memoria (`src/draw/memoriaToma.js`)
- `memoriaTomaHtml(r, meta)`, con las 8 secciones numeradas, como `memoriaAforo.js`:
  - usa `controlDocumento.js` con el código `FC-TOM-…` y `seccionValidacion('TOM')`;
- Un esquema SVG simple por tipo, de 320×130: planta de la toma lateral con el azud, corte de la rejilla de fondo con la
  galería, y corte del dren con la curva de Dupuit.
- Tablas de resultados.
- Trazabilidad con todos los coeficientes y su estado.
- Validación: los ejemplos de abajo, con su fuente.
- Alcance: el diseño estructural y la estabilidad del azud no se calculan.

## Pruebas (`test/tomas.test.js`)
Los valores de referencia los verificó Claude.
- **Krochin, Ejemplo 5.1**, con `Q=2.8, H=1, Z=0.10, M=2.037, K=0.85`:
  - `s = 0.575`, `b = 2.812` (1e-3) y `B = 4.1` con separación 0.20 y barrote 0.10;
  - con `Vr=0.218, Vc=1`: `α = 77.41°` (0.01).
- **Krochin, Ejemplo 5.5** (azud `L=40, P=3`, crecida `Q=400`, `dn=2.5`):
  - `H0 ≈ 2.744` (1e-3) y `d1 = 1.103` (1e-3) en la primera pasada;
  - en la segunda pasada, con `T0 = 7.55` forzado en una prueba de la función interna o del resultado: `d1 = 0.923` y
    `d2 = 4.26` (1 %). El libro da 0.92 y 4.28.
- **Cargachi:** `a=0.02, t=0.0254, alfa=20, mu=0.62, b=5, L=0.30, Qmax=0.15, Brio=5, Qdis=0.20` →
  - `c = 0.24077` y `k = 0.82693` (1e-5);
  - `Qcap = 0.1278` (1e-4);
  - aparece el aviso `no capta Qdis`.
- **Galería:** `K=1e-3, H=4, h=1, R=50, Lgaleria=20` → `q = 3e-4` m³/s/m y `Q = 0.006` m³/s; con `h ≥ H`, error.
- **Memoria:** los 3 tipos dan `ok`, tienen las 8 secciones, `Trazabilidad`, las fuentes `Krochin`, `GTZ` y `Dupuit`, y
  ningún `undefined`, `NaN` ni `null`.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Plano, vista 3D y pantalla (027, 028 y 029).
- `controlDocumento.js`, `aforos.js` y `resalto.js`: solo se usan.
- Desarenador, estabilidad del azud y la toma de fondo por flujo espacialmente variado completo.
- No agregar dependencias.
