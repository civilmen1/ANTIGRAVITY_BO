# 089 · FRAVA Vial (app 8): motor hidráulico de alcantarilla cajón (HDS-5) y cuneta (HEC-22)
Agente: codex
Archivos: apps/frava-vial/package.json (nuevo), apps/frava-vial/src/calc/cajonHidraulica.js (nuevo), apps/frava-vial/src/calc/cuneta.js (nuevo), apps/frava-vial/tools/casos_vial.js (nuevo), apps/frava-vial/test/cajonHidraulica.test.js (nuevo), apps/frava-vial/test/cuneta.test.js (nuevo)
Depende de: 088 (integrada).

Pruebas: `codex/tareas/089.pruebas.sh`

## Pedido del usuario

> «Vamos con la APP 8 del ranking.»

La app 8 del ranking (`reports/Top diez planillas Excel ingeniería civil.md`) es **alcantarilla cajón y cunetas**:

- la estructura según AASHTO LRFD;
- la hidráulica con control de entrada y de salida según HDS-5, contrastada con HY-8, con sobrevertido, velocidad de salida y disipadores;
- la cuneta por Izzard según HEC-22, 4.ª ed.;
- un multiplicador climático;
- láminas y exportación a Civil 3D.

Se hará en una app nueva, `apps/frava-vial`, en cuatro tareas:

| Tarea | Contenido |
|---|---|
| **089** (esta) | Motor hidráulico, sin interfaz |
| 090 | Pantallas, memorias y web |
| 091 | Estructura según AASHTO LRFD |
| 092 | Láminas DXF y Civil 3D |

## Antes de escribir código

Lee estos archivos y reutiliza su código; no copies funciones que ya existen:

- `apps/frava-canal/src/calc/revestimientos.js`: `REVESTIMIENTOS` trae n de Manning y velocidad máxima por material, con su fuente. La cuneta usa esos materiales.
- `apps/frava-canal/src/calc/canal.js` (`tiranteNormal`, `G`) y `apps/frava-agua/src/calc/colector.js` (`bisecar`): úsalos si te sirven; si no, explica en el PR por qué.
- `apps/frava-agua/src/calc/sumideros.js`: la cuneta urbana con Izzard según NB 688. Esta tarea usa HEC-22 4.ª ed., que es otro método y otra constante (0.376). No modifiques `sumideros.js`.
- `apps/frava-agua/package.json`: el formato del script `test`.
- `apps/frava-vial/tools/validar_hidraulica.py`: es de Claude. Léelo; no lo modifiques. Define el contrato de `casos_vial.js` y los casos de control.

**Fuentes.** Están en ROSA P, el repositorio de USDOT, que este entorno sí alcanza:

- HDS-5, 3.ª ed., FHWA-HIF-12-026 (2012): https://rosap.ntl.bts.gov/view/dot/41317/dot_41317_DS1.pdf
- HEC-22, 4.ª ed., FHWA-HIF-24-006 (2024): https://rosap.ntl.bts.gov/view/dot/74311/dot_74311_DS1.pdf

Cada constante del código lleva un comentario con su ecuación o su tabla.

## 1. `src/calc/cajonHidraulica.js`

```js
calcularCajonHidraulica(entrada) → { ok, errores, avisos, notas, resultado }
```

Todo en SI. Si un dato no es válido, devuelve `{ ok: false, errores: [...] }` sin lanzar excepción.

### Entradas

| Campo | Significado | Valor por defecto |
|---|---|---|
| `Q` | Caudal de diseño (m³/s) | — |
| `fClima` | Multiplicador climático (≥ 1) | 1 |
| `B` | Luz interior de cada celda (m) | — |
| `D` | Altura interior (m) | — |
| `nCeldas` | Número de celdas iguales (entero, 1 a 6) | 1 |
| `L` | Longitud del barril (m) | — |
| `S` | Pendiente del barril (m/m, ≥ 0) | — |
| `n` | Manning del barril | 0.012 |
| `entrada` | Tipo de entrada (ver tabla) | — |
| `TW` | Tirante aguas abajo sobre la solera de salida (m, ≥ 0) | — |
| `cotaEntrada` | Cota de la solera en la entrada (m) | — |
| `cotaCorona` | Cota del punto bajo de la rasante (m) | opcional |
| `longitudCorona` | Longitud de vertedero de la corona (m) | — |
| `Cr` | Coeficiente de la Fig. 3.11 de HDS-5 | 3.0 |
| `kt` | Factor de sumergencia de la Fig. 3.11 de HDS-5 | 1.0 |
| `HWadm` | Carga máxima admisible sobre la solera de entrada (m) | opcional |
| `vAdm` | Velocidad admisible a la salida (m/s) | opcional |

`longitudCorona`, `Cr` y `kt` solo se usan si hay `cotaCorona`. Si `fClima` es menor que 1, devuelve un error.

### Tipos de entrada

Los coeficientes de la Tabla A.1 van en unidades de EE. UU. y se usan con Ku = 1.811 en SI. El ke sale de la Tabla C.2.

| Id | Configuración | Forma | K | M | c | Y | ke |
|---|---|---|---|---|---|---|---|
| `8-1` | Aleros de 30° a 75° | 1 | 0.026 | 1.0 | 0.0347 | 0.81 | 0.4 |
| `8-2` | Muro de cabeza a 90°, o aleros de 15°, bordes rectos | 1 | 0.061 | 0.75 | 0.0400 | 0.80 | 0.5 |
| `8-3` | Aleros de 0° (prolongación de las paredes) | 1 | 0.061 | 0.75 | 0.0423 | 0.82 | 0.7 |
| `9-1` | Aleros de 45°, bisel superior d = 0.043D | 2 | 0.510 | 0.667 | 0.0309 | 0.80 | 0.2 |
| `10-2` | Muro de cabeza a 90°, biseles de 45° | 2 | 0.495 | 0.667 | 0.0314 | 0.82 | 0.2 |
| `10-3` | Muro de cabeza a 90°, biseles de 33.7° | 2 | 0.486 | 0.667 | 0.0252 | 0.865 | 0.2 |

Exporta la tabla como `ENTRADAS_CAJON`, con el texto de cada configuración y su fuente.

### Cálculo por celda

Usa `q = Qd / nCeldas`, con `Qd = Q · fClima`, y g = 9.81.

**1. Control de entrada (HDS-5, App. A, Ec. A.1 a A.3).**

- `x = 1.811 · q / (A · √D)`, con A = B·D.
- El tirante crítico es `dc = (q²/(g·B²))^(1/3)`, con `Hc = 1.5·dc`.
- Corrección por pendiente: Ks = −0.5.
- Si `x ≤ 3.5`, el régimen es **no sumergido**:
  - forma 1: `HWi/D = Hc/D + K·x^M + Ks·S`;
  - forma 2: `HWi/D = K·x^M`.
- Si `x ≥ 4.0`, el régimen es **sumergido**: `HWi/D = c·x² + Y + Ks·S`.
- Si `3.5 < x < 4.0`, el régimen es **transición**. Interpola linealmente en x entre los valores en 3.5 y en 4.0. En 3.5, Hc se calcula con el caudal que corresponde a x = 3.5.
  - HDS-5 dice que la curva de transición se traza a mano; la interpolación lineal es una aproximación. Decláralo en `notas`.
- En el resultado, `dc` se limita a D.

**2. Control de salida (HDS-5, Ec. 3.5, 3.6b y §3.3.4).**

- Pérdidas en el barril: `H = (1 + ke + 19.63·n²·L / R^1.33) · V²/(2g)`, con V = q/A y R = A/(2(B+D)).
- Nivel de referencia en la salida: `ho = max(TW, (dc + D)/2)`.
- Carga: `HWo = H + ho − L·S`, con `metodoSalida = 'aproximado'`.
- Si `HWo < 0.75·D`, el método aproximado no vale (HDS-5, p. 3.24). En ese caso, calcula un remanso por paso estándar:
  - sección rectangular, 200 tramos iguales;
  - parte de la salida con `y0 = max(min(TW, D), dc)` y avanza hacia aguas arriba;
  - en cada tramo, resuelve la ecuación de la energía con el promedio de las pendientes de fricción de Manning de sus dos extremos;
  - toma la raíz subcrítica, por bisección, y limita y a D;
  - la carga es `HWo = y_entrada + (1 + ke)·V_entrada²/(2g)`, con `metodoSalida = 'remanso'`.
- Si en algún tramo no hay raíz subcrítica, el perfil llegó al tirante crítico: el flujo es supercrítico y la salida no controla. Usa `HWo = null` y `metodoSalida = 'supercritico'`.
- Si el método aproximado da `0.75·D ≤ HWo < 1.2·D`, avisa que el barril puede ir parcialmente lleno y que conviene verificar con HY-8 (HDS-5, p. 3.24).

**3. Control.** `control` es `'entrada'` si `HWo` es null o si `HWi ≥ HWo`; si no, es `'salida'`. Además:

- `HW = max(HWi, HWo)`;
- `cotaHW = cotaEntrada + HW`.

**4. Sobrevertido (HDS-5, Ec. 3.9).** Si hay `cotaCorona` y `cotaHW > cotaCorona`:

- reparte `Qd` entre el cajón y la corona con `Qcajon + Cd·longitudCorona·HWr^1.5 = Qd`, donde:
  - `Cd = 0.552·kt·Cr`;
  - `HWr = cotaEntrada + HW(Qcajon) − cotaCorona`;
  - `HW(Qcajon)` es la carga de los pasos 1 a 3 con `q = Qcajon/nCeldas`;
- resuelve `Qcajon` por bisección en (0, Qd);
- devuelve `sobrevertido: { hay: true, Qcajon, Qcorona, HWr }`, y `HW` y `cotaHW` para ese reparto;
- avisa que hay sobrevertido;
- en la nota de `Cr`, indica que se lee de la Fig. 3.11 de HDS-5 (el ejemplo DG 1.5 usa de 2.7 a 3.04 en grava) y que el usuario debe confirmarlo.

Si no hay sobrevertido, devuelve `{ hay: false, Qcajon: Qd, Qcorona: 0, HWr: 0 }`.

**5. Velocidad de salida (HDS-5, §3.1.6).** Usa `qs = Qcajon/nCeldas`.

- Con control de entrada: `ySalida = min(yn, D)`, donde yn es el tirante normal de Manning en la celda rectangular. Si S = 0, usa D.
- Con control de salida: `ySalida = min(max(dc(qs), TW), D)`.
- `vSalida = qs/(B·ySalida)` y `FrSalida = vSalida/√(g·ySalida)`.
- Si `vSalida > vAdm`, avisa que hay que proteger la salida o poner un disipador, según HEC-14 (FHWA-NHI-06-086). Esta tarea no diseña el disipador.

**6. Verificaciones.**

- Si `HW > HWadm`, agrega un error en `errores`, con `ok: true` y `cumple: false`.
- Si `fClima ≠ 1`, agrega a `notas` el texto «Multiplicador climático fClima = … aplicado al caudal (criterio del proyectista; no hay factor reglamentario)». Cita HEC-17, 2.ª ed., como referencia del método.

### Resultado

```
Qd, qCelda, x, regimen ('no sumergido' | 'transicion' | 'sumergido'), dc, Hc, HWi, ke, H, ho, HWo, metodoSalida,
control, HW, cotaHW, sobrevertido, yn, ySalida, vSalida, FrSalida, cumple, avisos, notas
```

Los nombres son exactos: el validador los lee.

## 2. `src/calc/cuneta.js`

```js
calcularCuneta(entrada) → { ok, errores, avisos, notas, resultado }
```

Es una cuneta triangular de carretera.

### Entradas

- **Caudal**, de una de dos formas:
  - `Q` (m³/s) dado directamente;
  - o, por el método racional, `Q = C·i·A/360`, con `C`, `i` (mm/h) y `A = anchoTributario·longitud/10⁴` (ha).

  En los dos casos, `Qd = Q·fClima`.
- **Geometría:**
  - `z1`: talud del lado de la calzada (H:V);
  - `z2`: talud del lado del corte (H:V);
  - `h`: profundidad de la cuneta (m);
  - `SL`: pendiente longitudinal (> 0).
- **Rugosidad:** `n`, o `revestimiento` (clave de `REVESTIMIENTOS`), que da n y la velocidad máxima.

### Cálculo (HEC-22, 4.ª ed., Ec. 5.2 y 5.9)

- `Sx1 = 1/z1`, `Sx2 = 1/z2` y `Sx = Sx1·Sx2/(Sx1+Sx2)`.
- Ancho de inundación: `T = [Qd·n / (0.376·Sx^(5/3)·SL^(1/2))]^(3/8)`.
- Tirante y velocidad: `y = T·Sx`, `A = T·y/2` y `V = Qd/A`.
- Número de Froude: `Fr = V/√(g·y/2)`.
- Capacidad con la cuneta llena: `Tmax = h·(z1+z2)` y `Qmax` por la Ec. 5.2 con `T = Tmax`.
- `cumple = y ≤ h`.
- Si se usó el método racional, calcula también la **longitud máxima** hasta la que la cuneta se llena: `Lmax = longitud·Qmax/Qd`. Sirve para ubicar las salidas o alivios.
- Avisos:
  - si `V > vMax` del revestimiento;
  - si `Fr > 1`: flujo supercrítico; hay que cuidar las curvas y las salidas.

### Resultado

```
Qd, Sx, T, y, A, V, Fr, Qmax, Tmax, cumple, Lmax (o null), avisos, notas
```

## 3. `tools/casos_vial.js`

```
node tools/casos_vial.js entrada.json salida.json
```

- **Entrada:** una lista de `{ id, tipo: 'cajon' | 'cuneta', datos }`.
- **Salida:** una lista de `{ id, ok, errores, resultado }`, donde `resultado` lleva los campos de arriba y `avisos` y `notas` dentro.
- No puede lanzar excepción con datos malos.

## 4. `package.json` y pruebas

- `package.json`: `name: frava-vial`, `private: true` y `"test": "node --test test/*.test.js"`. Sin dependencias en esta tarea: en la 090 pasará a ser una app Expo.
- `test/cajonHidraulica.test.js` debe cubrir:
  - los casos DG 1.4 y DG 1.5 de HDS-5, con sus tolerancias (las mismas del validador);
  - cada régimen: no sumergido, transición, sumergido, remanso y supercrítico;
  - el sobrevertido, comprobando que Qcajon + Qcorona = Qd;
  - las celdas múltiples;
  - fClima;
  - los errores de entrada.
- `test/cuneta.test.js` debe cubrir:
  - el Ejemplo 5.3 de HEC-22, paso 2 (T' = 6.4 pies = 1.95 m);
  - el método racional y Lmax;
  - una cuneta que desborda;
  - los avisos de velocidad;
  - los errores.

## Pruebas de aceptación

`codex/tareas/089.pruebas.sh` corre:

- `npm test` en `apps/frava-vial`;
- `python3 tools/validar_hidraulica.py`, que debe terminar en `0 fallas`.

## Fuera de alcance

- Las pantallas, la memoria, los planos y la web (tareas 090 y 092).
- La estructura (tarea 091).
- El disipador de HEC-14: solo se avisa.
- Las entradas biseladas cónicas (side-tapered y slope-tapered).
- Las entradas de la Tabla A.1 que no figuran arriba, porque su ke de la Tabla C.2 no es inequívoco.
- `.github/`, `apps/frava-agua/` y `apps/frava-canal/`: no se modifican.
