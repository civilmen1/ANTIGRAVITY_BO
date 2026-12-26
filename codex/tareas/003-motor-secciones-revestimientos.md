# 003 · Motor de cálculo: 4 tipos de sección, más revestimientos y criterio de diseño automático
Agente: codex
Archivos: apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/calc/secciones.js, apps/frava-canal/src/calc/revestimientos.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/test/secciones.test.js
Depende de: 002 (integrada)

Pruebas: `codex/tareas/003.pruebas.sh`

## Objetivo
Hoy el motor (`src/calc/canal.js`) solo resuelve canales trapezoidales con 3 revestimientos. El usuario pidió:
1. **Lo primero es elegir el tipo de sección:** trapezoidal, triangular, rectangular o circular.
2. **Más revestimientos:** geomembrana, tierra, mampostería de piedra y otros.
3. **Criterio de diseño automático:** los canales **revestidos** se diseñan a **máxima eficiencia
   hidráulica**. Los canales **sin revestir** se diseñan a **mínima infiltración**.
4. **Pendiente en % o en m/m:** el motor sigue en m/m, pero expone el conversor.

Esta tarea es **solo el motor y sus pruebas**: nada de pantalla ni dibujo. La 005 hace el dibujo y la 006
la pantalla. Por eso la salida de `calcularCanal` tiene que seguir siendo compatible con lo que hoy leen
`src/draw/*.js` y `App.js` (ver "Compatibilidad").

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/canal.js` entero: `geom`, `biseccion`, `bMaxEficiencia`, `tiranteNormal`, `tiranteCritico`,
  `bordoLibreUSBR`, `calcularCanal` y `REVESTIMIENTOS`.
- `src/draw/seccion.js`, `src/draw/dxfLamina.js`, `src/draw/memoria.js` y `App.js`: solo para ver
  qué campos del resultado usan (`r.entrada.*`, `r.b`, `r.y`, `r.H`, `r.revestimiento.nombre`, …). **No los modifiques.**
- `test/canal.test.js`: estilo de pruebas (`node:test`, CommonJS).

## Qué implementar

### 1. `src/calc/secciones.js` (nuevo, CommonJS, funciones puras)
`propiedades(tipo, dims, y)` → `{ A, P, T, R, D }` para:

| tipo | dims | A | P | T |
|---|---|---|---|---|
| `trapezoidal` | `{ b, z }` | `y(b + z·y)` | `b + 2y·√(1+z²)` | `b + 2z·y` |
| `rectangular` | `{ b }` | `b·y` | `b + 2y` | `b` |
| `triangular` | `{ z }` | `z·y²` | `2y·√(1+z²)` | `2z·y` |
| `circular` | `{ D }` | `D²/8·(θ − sen θ)` | `θ·D/2` | `D·sen(θ/2)` |

con `θ = 2·arccos(1 − 2y/D)` en radianes, válido para `0 < y < D`. `R = A/P` y `D = A/T`. Para no confundir el
diámetro con el tirante hidráulico, en el resultado llámalos `diametro` y `Dh`.

Además, en el mismo archivo:
- `bMaxEficiencia(y, z)`: muévela aquí desde `canal.js`, sin cambiarla. Es `2y(√(1+z²) − z)`; con `z = 0` da `b = 2y` (rectangular).
- `bMinInfiltracion(y, z)` = `4y(√(1+z²) − z)`.
  Fuente: Villón Béjar, M., *Hidráulica de canales*, cap. "Sección de mínima infiltración"
  (b/y = 4·tg(θ/2), con θ el ángulo del talud con la horizontal; `tg(θ/2) = √(1+z²) − z`).
  Es criterio **SELECCIONADO** de bibliografía de enseñanza, no de una norma boliviana. Ponlo así en un comentario.

### 2. `src/calc/revestimientos.js` (nuevo)
Exporta `REVESTIMIENTOS`, `SUELOS` y `compatible(tipoSeccion, revestimiento)`. Copia los valores **exactos**
de las tablas. Cada entrada lleva `fuente` (texto corto) y `estado`: `VERIFICADO` o `SELECCIONADO`.

| clave | nombre | n | vMax m/s | vMin m/s | espesor por defecto | cómputo | secciones | revestido |
|---|---|---|---|---|---|---|---|---|
| `concreto` | Concreto | 0.014 | 3.0 | 0.6 | 0.075 m | volumen m³ | las 4 | sí |
| `mamposteria` | Mampostería de piedra | 0.025 | 2.0 | 0.6 | 0.25 m | volumen m³ | trapezoidal, rectangular | sí |
| `ladrillo` | Ladrillo con mortero | 0.015 | 2.5 | 0.6 | 0.12 m | volumen m³ | trapezoidal, rectangular | sí |
| `geomembrana` | Geomembrana HDPE | 0.011 | 1.5 | 0.4 | 0.0015 m | área m² | trapezoidal, triangular | sí |
| `gaviones` | Colchón de gaviones | 0.027 | 3.0 | 0.6 | 0.30 m | volumen m³ | trapezoidal, rectangular | sí |
| `tierra` | Tierra (sin revestir) | según suelo | según suelo | 0.4 | 0 | — | trapezoidal, triangular | no |

Procedencia de los valores:
- `concreto`, `mamposteria` y `tierra`: los valores actuales del repositorio; no los cambies.
- n de `ladrillo` 0.015: Chow (1959), *Open-Channel Hydraulics*, tabla 5-6, "brick, in cement mortar", valor normal. VERIFICADO.
- n de `geomembrana` y de `gaviones`, y todas las vMax nuevas: **SELECCIONADO**. Son valores usuales de
  fabricantes y de la práctica, sin norma verificada. La memoria (tarea 005) dirá "verificar con ficha técnica".
  **No inventes otras fuentes.**
- Espesor de la geomembrana 1.5 mm: espesor de lámina; no cuenta en la geometría de excavación.

`SUELOS` sirve solo para `tierra`. Son velocidades máximas en agua clara, de Fortier y Scobey (1926), en Chow (1959),
tabla 7-3. El valor original está en pie/s y se convierte con × 0.3048, redondeado a 2 decimales:

| clave | nombre | n | vMax (pie/s → m/s) | talud mínimo recomendado z |
|---|---|---|---|---|
| `arena_fina` | Arena fina coloidal | 0.020 | 1.50 → 0.46 | 3.0 |
| `franco_arenoso` | Franco arenoso | 0.020 | 1.75 → 0.53 | 2.0 |
| `franco_limoso` | Franco limoso | 0.020 | 2.00 → 0.61 | 1.5 |
| `franco_firme` | Franco firme | 0.020 | 2.50 → 0.76 | 1.5 |
| `grava_fina` | Grava fina | 0.020 | 2.50 → 0.76 | 1.5 |
| `arcilla_firme` | Arcilla firme muy coloidal | 0.025 | 3.75 → 1.14 | 1.0 |
| `grava_gruesa` | Grava gruesa no coloidal | 0.025 | 4.00 → 1.22 | 1.5 |

- n y vMax: VERIFICADOS (tabla 7-3).
- Columna z: **SELECCIONADO** (práctica usual de taludes estables en tierra). El valor se usa solo como **advertencia**, nunca como límite duro.
- Si al leer esta tabla crees que un valor no corresponde a la fuente, **no lo cambies**: anótalo en tu mensaje final.

`compatible(tipo, rev)` → `true` o `false`, según la columna "secciones". Un canal en tierra rectangular o circular no es estable, por eso no se admite.

### 3. `src/calc/canal.js`
`calcularCanal(entrada)` acepta además:
- `seccion`: `'trapezoidal'` (por defecto, para no romper llamadas viejas), `'rectangular'`, `'triangular'` o `'circular'`.
- `suelo`: clave de `SUELOS`. Solo cuenta con `tierra`; por defecto `franco_firme`.
- `diametro`: m. Solo para `circular` en modo `fijo`.
- `modo`: `'automatico'` (nuevo valor por defecto), `'eficiente'`, `'infiltracion'` o `'fijo'`.

Reglas:
1. **Resolver el modo.** Con `automatico`: revestido → `eficiente`; sin revestir (`tierra`) → `infiltracion`.
   Devuelve `entrada.modo` ya resuelto y, aparte, `criterio`, un texto para la memoria:
   `'Máxima eficiencia hidráulica'`, `'Mínima infiltración'` o `'Dimensiones fijadas por el usuario'`.
2. **Dimensionar según la sección:**
   - `trapezoidal`:
     - `eficiente`: hace lo de hoy (b = bMaxEficiencia, redondeado arriba a 0.05 m, y se recalcula y).
     - `infiltracion`: igual, pero con bMinInfiltracion.
     - `fijo`: usa la b del usuario.
   - `rectangular`: z = 0 siempre (ignora el z que llegue).
     - `eficiente`: b = 2y, redondeado arriba a 0.05 m.
     - `infiltracion`: no aplica, porque tierra no es compatible con esta sección.
   - `triangular`: no hay b. El z es del usuario. Si `modo` es `eficiente` y el usuario no dio z, usa z = 1
     (máxima eficiencia de la sección triangular: ángulo de 90° en el vértice).
     En la salida va `b = 0`.
   - `circular`: z no aplica.
     - `eficiente`: D tal que y/D = 0.75, redondeado arriba a 0.05 m; luego se recalcula y.
       Criterio **SELECCIONADO**: llenado máximo usual en conductos circulares abiertos. Ponlo así en un comentario.
     - `fijo`: D del usuario. Si no cabe (Q mayor que la capacidad a y/D = 0.938), devuelve
       `ok: false` con un error claro.
     - En la salida: `H = D`, `BL = D − y`, `b = 0`, `diametro = D`.
3. **Validaciones:** sección desconocida o incompatible con el revestimiento → `ok: false` con un mensaje en
   español que nombre las secciones posibles. Las validaciones de hoy se mantienen.
4. **Tirante normal y crítico:** generaliza `tiranteNormal` y `tiranteCritico` para que usen
   `propiedades(tipo, dims, y)`. Para `circular`, biseca en `(1e-4, 0.938·D)`.
5. **Rugosidad:** con `tierra`, n y vMax salen de `SUELOS[suelo]`. Si `entrada.n > 0`, sigue mandando el n del usuario, como hoy.
6. **Verificaciones:** las de hoy (vmax, vmin, Froude) y estas nuevas:
   - con `tierra` y z menor que el talud mínimo del suelo: `{ id: 'talud', ok: false, texto: 'Talud z ≥ X para <suelo> (recomendado)' }`;
   - con `circular`: `{ id: 'llenado', texto: 'Llenado y/D ≤ 0.75', ok: y/D <= 0.75 + 1e-9 }`.
7. **Cómputos:** `cantidadRevestimiento` y `unidadRevestimiento` (`'m³'`, `'m²'` o `null`), por metro y total.
   - Volumen: espesor × perímetro del revestimiento hasta la altura H. En `circular`, el perímetro va hasta H = D.
   - Área (`geomembrana`): perímetro hasta H, más 0.50 m de anclaje por lado. El anclaje es **SELECCIONADO**; constante con nombre.
   - Mantén `concretoPorM` y `concretoTotal`: valen lo mismo que la cantidad de revestimiento cuando es de
     concreto, y 0 en los demás casos. Así la pantalla de hoy no miente.
   - Excavación según la sección:
     - trapezoidal: la fórmula de hoy;
     - rectangular: `(b + 2e)(H + e)`;
     - triangular: `z(H+e)²`, aproximado;
     - circular: `(D + 2e)·(D + e)`, zanja rectangular envolvente, aproximado.
     Marca en comentarios cuáles son aproximaciones.
8. **Pendiente:** exporta `pendienteAmm(valor, unidad)` y `pendienteDesdeMm(S, unidad)` para `unidad` en `'m/m'`, `'%'` y `'‰'`.

### Compatibilidad (obligatorio)
- Con las entradas de hoy (sin `seccion` y con `modo` en `'fijo'` o `'eficiente'`), el resultado tiene que dar
  **exactamente** los mismos `y`, `b`, `H`, `V`, `Fr`, `BL`, `concretoTotal` y `excavacionTotal` que antes. Agrega una
  prueba de regresión con los casos A, B y C de `test/casosDxf.js`. Calcula los valores esperados con el código
  de antes del cambio y escríbelos como números en la prueba.
- Se siguen exportando `calcularCanal`, `geom`, `tiranteNormal`, `tiranteCritico`, `bordoLibreUSBR`, `bMaxEficiencia`,
  `REVESTIMIENTOS` y `G`. Pueden ser reexportaciones.
- `r.revestimiento` sigue teniendo `nombre`, `n`, `vMax` y `vMin`. Se agregan `r.seccion`, `r.criterio`, `r.suelo` (o `null`) y `r.diametro` (o `null`).

## Pruebas (`test/secciones.test.js` y ampliar `test/canal.test.js`)
- `propiedades`: valores a mano.
  - rectangular b = 2, y = 1 → A = 2, P = 4.
  - triangular z = 1, y = 1 → A = 1, P = 2√2.
  - circular con y = D/2 → A = πD²/8 y T = D.
  - trapezoidal con z = 0 igual que rectangular.
- `bMinInfiltracion(y, z) === 2·bMaxEficiencia(y, z)`.
- Modo automático:
  - concreto trapezoidal → `entrada.modo === 'eficiente'`;
  - tierra trapezoidal → `'infiltracion'`, y su b es mayor que la de máxima eficiencia para el mismo Q.
- Manning cierra en las 4 secciones: `Q ≈ A·R^(2/3)·√S/n`, con tolerancia relativa de 1e-4.
- Incompatibles devuelven `ok: false`: `tierra` + `rectangular` y `geomembrana` + `circular`.
- Circular fijo con D demasiado chico → `ok: false`.
- Geomembrana: `unidadRevestimiento === 'm²'` y `concretoTotal === 0`.
- Tierra con suelo `arena_fina` y z = 1 → la verificación `talud` existe y da `ok: false`.
- Conversor de pendiente, ida y vuelta: 0.5 % ↔ 0.005 m/m ↔ 5 ‰.
- Regresión de los casos A, B y C (ver Compatibilidad).

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- No tocar `App.js`, `src/draw/`, `src/ui/`, `tools/` ni `backend-hf/`. Eso es de las tareas 004, 005 y 006.
- No agregar dependencias.
- No cambiar el bordo libre USBR ni el práctico. En circular, el bordo libre es D − y.
