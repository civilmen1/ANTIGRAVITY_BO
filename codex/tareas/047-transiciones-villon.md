# 047 · Módulo nuevo «Transiciones» (recta y alabeada) según Villón, cap. 1
Agente: codex
Archivos: apps/frava-canal/src/calc/transiciones.js (nuevo), apps/frava-canal/test/transiciones.test.js (nuevo), apps/frava-canal/src/draw/memoriaTransicion.js (nuevo), apps/frava-canal/src/ui/pantallas/Transiciones.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 046 (integrada).

Pruebas: `codex/tareas/047.pruebas.sh`

## Objetivo
El usuario pidió añadir las estructuras del libro de Máximo Villón Béjar, *Diseño de estructuras hidráulicas*.
Esta es la primera: **transiciones entre un canal rectangular y uno trapezoidal**.

Fuente transcrita y verificada, a leer completa la §«CAPÍTULO 1»:
`codex/fuentes/villon-cap01-02-transiciones-infiltracion.md`.

El libro **no trae resultados impresos** del ejemplo. Los valores de prueba los calculó Claude con las ecuaciones del
libro; márcalos en las pruebas como «referencia derivada, no del libro».

## Cálculo (`src/calc/transiciones.js`)
Exporta `calcularTransicion(e)`.

**Entradas:**
- Q.
- `tipo`: `'expansion'` (de rectangular a trapezoidal, por defecto) o `'contraccion'`.
- Canal rectangular: bf y nf. Su pendiente es opcional.
- Canal trapezoidal: bc, Zc, S, n. Alternativamente, se puede dar yc.
- Δh: desnivel de fondo total, positivo si el fondo baja de f a c.
- K, opcional.

**Pasos:**
1. **yc del canal trapezoidal.** Si no se da, calcúlalo por Manning reutilizando `tiranteNormal` de `canal.js`.
   No reescribas Manning.
2. **Transición recta** (p. 16), con T1 y T2 los espejos de agua y |T1 − T2|:
   - Usa α = 22°30' (ec. 1.2, práctica, por defecto): L = |T1 − T2|/(2·tg α).
   - Devuelve también la longitud con α = 12°30' (Hinds, pérdidas mínimas).
3. **Transición alabeada, método racional** (pp. 17–27, Programa 1.1). Solo para régimen subcrítico: si Froude ≥ 1
   en alguna sección, error.
   - **K:**
     - Por defecto, expansión 0.20 y contracción 0.10 (p. 21).
     - El libro intercambia los subíndices Ke/Ks; usa nombres claros, `K_expansion` y `K_contraccion`
       (observación O1).
     - Ofrece la tabla 1.1 (p. 23) como opción, con estos tipos: curvado, cuadrante cilíndrico, simplificado en
       línea recta, línea recta y extremos cuadrados.
   - **Tirante yf:** resuelve la energía entre f y c con
     `y + C1/A(y)² = C`, con `C1 = (1−K)·Q²/(2g)` y `C = yc + C1/Ac² − Δh`.
     - Método: Newton, `D = 1 − 2·C1·T/A³`, |F| < 1e-4, valor inicial 1.
     - Si no converge, bisección.
     - Toma la raíz subcrítica.
   - **Longitud:** L = 4.7·(bc − bf)/2 + 1.65·Zc·yc. Redondea al entero siguiente, `floor(L) + 1`, como el libro.
   - **Número de tramos:** N = L si L > 5; si no, N = 2L. **Sin el tope de 20 del programa** (observación O5).
   - **En cada sección** x = i·L/N:
     - nb = 0.8 − 0.26·√Zc.
     - b = bf + (bc − bf)·(x/L)·[1 − (1 − x/L)^nb].
     - Z = Zc·[1 − (1 − x/L)^0.5].
     - Δh_i = Δh·x/L.
   - **Marcha sección por sección:** energía con la pérdida de Hinds y caída Δh/N, por Newton. Devuelve una tabla con
     i, x, b, Z, Δh_i, y, A, V, E y Fr.
   - **Contracción:** usa las mismas ecuaciones con los papeles intercambiados (nota de la tabla 1.1). Mide x desde la
     sección rectangular y ordena la tabla en el sentido del flujo.
4. **Bordo libre** (p. 23):
   - Lado del canal revestido: el bordo libre del canal. Reutiliza `bordoLibreUSBR`.
   - Lado del canal en tierra: 0.15 m si y ≤ 0.40; 0.25 m si y ≤ 0.60; 0.30 m si y ≤ 1.50. Para y > 1.50 el libro no
     da valor: aviso, y se usa el criterio USBR.
   - **Altura de muro** en cada sección = y + BL. Devuelve `muros` con la altura de la sección más alta.
5. **Coeficientes y avisos:**
   - Cada número lleva fuente (Villón, cap. 1, página) y estado (VERIFICADO, SELECCIONADO o DERIVADO).
   - Las fórmulas de Hinds y de la Comisión Nacional de Irrigación las cita Villón, sin otra fuente: márcalas como
     «citado por Villón».

## Pantalla, menú y memoria
- **Menú:** agrega en `menu.js` un grupo nuevo, «Obras de arte», con la obra `transiciones`: «Transiciones», «Diseña
  transiciones rectas y alabeadas entre canales». Entregables: Memoria, Plano A3, DXF y 3D.
- **Icono:** en `iconos.js`, de 48 dp, con el mismo estilo que los demás.
- **Navegación:** conecta la obra en `App.js`.
- **Pantalla:** `Transiciones.js`.
  - Datos: Q, tipo, bf, bc, Zc, S, n, Δh, K o tipo de la tabla 1.1.
  - Resultados: L recta (22.5° y 12.5°), L alabeada, tabla de secciones, yf, Vf y altura de muro.
  - Botones: memoria, lámina, DXF y 3D, como en las demás pantallas.
  - Reutiliza `piezas.js` y `tema.js`.
- **Memoria:** `memoriaTransicion.js`, con la misma estructura que las demás memorias: datos, método, ecuaciones,
  resultados, tabla, avisos y fuentes.

## Lámina (`planos.js`, `vista3d.js`)
Lámina `TR-01`:
- **Planta:** bordes de solera y espejo de agua, b(x) curvo en la alabeada y ensanche lineal en la recta, con L
  acotada.
- **Perfil longitudinal:** fondo con Δh, lámina de agua y(x), corona del muro y la cota de Δh.
- **Al menos dos cortes transversales:** el rectangular (inicio) y el trapezoidal (fin), más uno intermedio en L/2.
  Cada corte lleva tirante, BL y **altura de muro acotada**.
- **Vista 3D** con la superficie alabeada, usando `escenaDatos` y el giro común de la tarea 042.
- **Cuadro de datos y notas** con las fuentes.
- **Presentación:** grosores ISO 128 y escalas de `ESCALAS`.

## Pruebas (`test/transiciones.test.js`)
**Ejemplo de la p. 28.** Datos:
- Q = 5.
- Rectangular: bf = 3, n = 0.015.
- Trapezoidal: bc = 5, Zc = 1.5, S = 0.0005, n = 0.025.
- Δh = 0.10, K = 0.2, expansión.

Referencia derivada, no del libro. Tolerancia 2e-3 en tirantes y 5e-3 en el resto:
- yc = 1.0207, Tc = 8.0620.
- Recta: L(22.5°) = 6.110, L(12.5°) = 11.417.
- Alabeada:
  - yf = 0.7326, vf = 2.2750.
  - L sin redondear = 7.226 y L = 8.
  - N = 8, nb = 0.48157.
- Tabla:

  | i | b | Z | y |
  |---|---|---|---|
  | 1 | 3.016 | 0.097 | 0.781 |
  | 4 | 3.284 | 0.439 | 0.901 |
  | 7 | 4.107 | 0.970 | 0.991 |
  | 8 | 5.000 | 1.500 | 1.021 |

- y(8) ≈ yc.

**Otras pruebas:**
- Una contracción: la tabla va en el sentido del flujo y la energía es coherente.
- Un caso supercrítico da error.
- Q ≤ 0 da error.
- Menú: la obra `transiciones` existe, en el grupo «Obras de arte».
- Lámina: tiene planta, perfil, tres cortes, 3D y la cota de altura de muro.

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

Agrega a `validar_dxf.py` el caso `TransicionVillon` con el ejemplo y **mira el PNG**.

## Fuera de alcance
- Pérdidas por infiltración, desarenador, puente canal, sifón y alcantarilla: irán en tareas posteriores.
- No agregar dependencias.
