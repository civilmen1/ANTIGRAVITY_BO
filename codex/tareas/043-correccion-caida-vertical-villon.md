# 043 · Corregir la caída vertical (Ld de Rand) y completarla según Villón, cap. 4
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/test/rapidas.test.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/ui/herramientas.js
Depende de: 042 (integrada).

Pruebas: `codex/tareas/043.pruebas.sh`

## Objetivo
La revisión contra Villón, *Diseño de estructuras hidráulicas*, cap. 4, pp. 69–70, encontró un **error de código** en
`calcularCaidaVertical` (`rapidas.js`):

```js
const D = yc / dz;
const Ld = dz * 4.30 * D ** 0.09;   // MAL
```

Rand (1955), citado por Villón p. 69, por French §9.4 y por Chow, define el número de caída
**D = q²/(g·dz³) = (yc/dz)³** y da **Ld = 4.30·dz·D^0.27**.

Con la variable actual `yc/dz`, el exponente correcto es 0.27·3 = **0.81**, no 0.27/3 = 0.09. y₁ e y₂ ya están bien
(1.275 = 0.425·3 y 0.81 = 0.27·3).

En el ejemplo del libro (Q = 0.5 m³/s, dz = 0.80 m, b = 0.5798 m), la app da Ld = 3.248 m; Rand da **2.054 m**.
La sobrestimación es del 58 % y arrastra la poza, el plano, la memoria y el 3D.

## Qué implementar

### 1. Cálculo (`rapidas.js`, `calcularCaidaVertical`)
- `D` pasa a ser el número de caída estándar: `D = (yc/dz)³ = q²/(g·dz³)`.
- Con D estándar:
  - `y1 = 0.54·dz·D^0.425`
  - `y2 = 1.66·dz·D^0.27`
  - `Ld = 4.30·dz·D^0.27`
  - **nuevo** `yp = dz·D^0.22`: tirante del colchón de agua bajo la lámina.
- Longitud del resalto con parámetro `criterioResalto`:
  - `'sienchin'` (por defecto): `Lj = 5·(y₂ − y₁)`, fuente «Sieñchin, en Villón, Diseño de estructuras hidráulicas,
    cap. 4, p. 70».
  - `'rocha'`: `Lj = 6.9·(y₂ − y₁)`, fuente `LONGITUD_RESALTO`.
  - Un valor desconocido devuelve error.
  - Devuelve `criterioResalto`.
- **Nuevo** `Lt = Ld + Lj`: longitud total de la poza (Villón p. 70).
- El escalón final `y₂/6` se mantiene. Agrega el aviso «Villón, fig. 4.2, marca el umbral final como opcional».
- Coeficientes:
  - Ld/dz se registra como `'4.30, 0.27 (D = (y꜀/dz)³)'` con estado VERIFICADO.
  - y₁/dz e y₂/dz se registran con los exponentes sobre D estándar.
  - Agrega yp/dz `'1.00, 0.22'`.
  - La fuente RAND se amplía con «; Villón, cap. 4, pp. 69–70».
- **Aviso de ventilación:** «Ventilar la cámara de aire bajo la lámina: agujeros en los muros o ensanchar la poza
  10–20 cm por lado; colocar lloraderos en la pared vertical (Villón, cap. 4, pp. 70–71).»
- `escalonada`, `rapida` y `poza` no se tocan.

### 2. UI (`herramientas.js`)
- En la caída, agrega el selector «Longitud del resalto»: Sieñchin 5(y₂−y₁) / Rocha 6.9(y₂−y₁).
- Pasa `criterioResalto` a `calcularCaidaVertical`. Por defecto es Sieñchin.

### 3. Memoria (`memoriaRapida.js`, entrada `caida`)
- Ecuaciones:
  - `D = q²/(g·dz³) = (y꜀/dz)³`
  - `y₁ = 0.54·dz·D^0.425`, `y₂ = 1.66·dz·D^0.27`
  - `Ld = 4.30·dz·D^0.27`, `yp = dz·D^0.22`
  - Lj según el criterio elegido
  - `Lt = Ld + Lj`
- Salidas: agrega `yp` («Tirante del colchón bajo la lámina yp») y `Lt` («Longitud total de la poza Lt»).

### 4. Planos (`planos.js`, `rapidaCaida`) y 3D (`vista3d.js`, `rapidaCaida`)
- Siguen usando `Ld` y `Lj`; los valores cambian solos.
- En el perfil longitudinal, agrega la cota de `Lt` y la de `yp`, bajo la lámina, al pie de la pared.
- Mira el PNG: la poza queda más corta y no debe encimarse con los rótulos.
- Altura de muros: sigue el criterio actual.

## Pruebas (`test/rapidas.test.js`)
- Corrige la prueba actual «Caída vertical: …». **No la borres.** Con `CAIDA`:
  - `r.D` ≈ `(yc/dz)³`
  - `r.Ld` ≈ `4.30·dz·D^0.27`
  - `r.y1` ≈ `0.54·dz·D^0.425`
  - `r.y2` ≈ `1.66·dz·D^0.27`
  - `r.yp` ≈ `dz·D^0.22`
  - `r.Lj` ≈ `5·(y₂−y₁)` por defecto
  - `r.Lt` ≈ `Ld + Lj`
- **Ejemplo de Villón, p. 74:** Q = 0.5, dz = 0.80, b = 0.5798. Valores de referencia calculados por Claude con las
  fórmulas del libro, NO impresos en el libro. Tolerancia 1e-3:
  - yc = 0.4232
  - D = 0.14808
  - Ld = 2.054
  - y₁ = 0.1918
  - y₂ = 0.7929
  - yp = 0.5255
  - Lj = 3.0055
  - Lt = 5.0595
- **Segundo caso:** b = 1.2516, Q y dz iguales. Tolerancia 1e-3:
  - D = 0.03177
  - Ld = 1.3556
  - y₁ = 0.0997
  - y₂ = 0.5233
  - yp = 0.3746
  - Lt = 3.4736
- `criterioResalto: 'rocha'` da `Lj = 6.9·(y₂−y₁)`.
- `criterioResalto: 'xx'` devuelve `ok = false`.
- La memoria contiene «(y꜀/dz)³», «D^0.27», «yp» y «Lt», y ya no contiene «D^0.09».
- Están los avisos de ventilación y de umbral opcional.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Caídas con obstáculos (USBR, nomograma fig. 4.4).
- Caídas pequeñas de SENARA.
- Transiciones.
- Cálculo del ancho b (Dadenkov y otros): irá en otra tarea.
- Rápida y vertedero lateral: irán en otras tareas.
- No agregar dependencias.
