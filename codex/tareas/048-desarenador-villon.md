# 048 · Módulo nuevo «Desarenador» (lavado intermitente) según Villón, cap. 6
Agente: codex
Archivos: apps/frava-canal/src/calc/desarenador.js (nuevo), apps/frava-canal/test/desarenador.test.js (nuevo), apps/frava-canal/src/draw/memoriaDesarenador.js (nuevo), apps/frava-canal/src/ui/pantallas/Desarenador.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 047 (integrada).

Pruebas: `codex/tareas/048.pruebas.sh`

## Objetivo
Segunda obra del libro de Villón: un **desarenador de lavado intermitente y baja velocidad**, en el grupo «Obras de
arte» del menú.

Fuente transcrita y verificada, a leer completa la parte «CAPÍTULO 6», incluidas las erratas §6.8:
`codex/fuentes/villon-cap06-07-desarenador-puente-canal.md`.

El libro **no imprime la solución** de su ejemplo. Los valores de prueba son un cálculo de control de Claude,
«referencia derivada, no del libro».

## Cálculo (`src/calc/desarenador.js`), en el orden del libro (pp. 103–118)
Exporta `calcularDesarenador(e)`.

**Entradas:**
- Q.
- d (mm). Por defecto 0.5, riego (p. 104).
- ρs (g/cm³). Por defecto 2.65.
- h, la profundidad supuesta (m). Por defecto 1.50 (p. 112).
- v, opcional: si no se da, se usa Camp.
- C del vertedero: 2.0 Creager (por defecto) o 1.84 cresta aguda.
- S del fondo. Por defecto 0.02 (p. 113).
- Sección del canal de llegada: b, z, n, S. Se usa para su tirante y su espejo T2.
- Método de longitud: `'simple'`, `'levin'`, `'eghiazaroff'` o `'K'`. Por defecto el **mayor** de los cuatro; avisa
  cuál quedó.

**Pasos:**
1. **Velocidad horizontal v.** Camp: v = a·√d, en cm/s, con la tabla de `a` de la p. 105.
   - Si v queda fuera de 0.20–0.60 m/s, aviso (p. 104).
2. **Velocidad de caída w,** con los métodos de fórmula o tabla:
   - Arkhangelski, tabla 6.3, con interpolación lineal. Fuera de la tabla, error.
   - Owens: w = k·√(d·(ρs − 1)), con d en m y k de la tabla 6.4.
   - Scotti–Foglieni: w = 3.8·√d + 8.3·d, con d en m.
   - **w de diseño = promedio** de los métodos disponibles (recuadro de la p. 109). Devuelve cada uno.
   - Los nomogramas de Sellerio y Sudry no se digitalizan.
3. **Dimensiones del tanque:**
   - b = Q/(h·v).
   - t = h/w.
   - V = Q·t.
   - Verificación: b·h·L ≥ V.
4. **Longitud L:**
   - Simple: L = h·v/w.
   - Levin–Bestelli: α = 0.132/√h, w' = α·v, L = h·v/(w − w').
   - Eghiazaroff: w' = v/(5.7 + 2.3h), L = h·v/(w − w').
   - Con K: L = K·h·v/w, con K interpolado en la tabla 6.5, baja velocidad.
   - Si w ≤ w', error.
   - Redondea L hacia arriba a 0.10 m.
5. **Transición de entrada:** L_t = (T1 − T2)/(2·tg 22.5°). Reutiliza la función de transición recta de
   `transiciones.js`; no la reescribas.
6. **Vertedero curvo de salida:**
   - Longitud: L_v = Q/(C·0.25^1.5), con carga h_v = 0.25 m (p. 101).
   - Ángulo α: resuelve α/(1 − cos α) = 180·L_v/(π·b) por bisección en (0, 180°). Si no hay solución, error.
   - R = 180·L_v/(π·α).
   - L1 = R·sen α.
   - L̄ = (L_v + L1)/2. Antes de usarla, lee la bandera F-6.8 de la fuente.
   - Longitud total: L_T = L_t + L + L̄.
7. **Cálculos complementarios** (pp. 117–118):
   - ΔZ = S·(L_T − L_t).
   - Profundidad frente a la compuerta: H = h + ΔZ.
   - Altura de la cresta: h_c = H − 0.25.
   - Compuerta de lavado cuadrada de lado l: Q_lavado = Q + V/t_lavado, con t_lavado como dato (por defecto 600 s,
     marcado SELECCIONADO, «el libro no da valor»).
     - Orificio: Q_lavado = 0.60·l²·√(2g·(H − l/2)).
     - Resuelve l y redondea a 0.05 m.
   - Velocidad de salida: v_s = Q_lavado/l². Si queda fuera de 3–5 m/s, aviso; por encima de 6 m/s, aviso de erosión
     del concreto.
8. **Muros y bordo libre:**
   - Muro de la cámara = H + BL.
   - BL con `bordoLibreUSBR`, reutilizado.
   - Pendiente transversal del fondo 1:5 a 1:8 (p. 100), dato para el dibujo. Por defecto 1:6, SELECCIONADO.
9. Cada coeficiente lleva su fuente (Villón, cap. 6, página) y su estado.

## Pantalla, menú y memoria
- **Menú:** en «Obras de arte», «Desarenador»: «Dimensiona desarenadores de lavado intermitente». Entregables:
  Memoria, Plano A3, DXF y 3D.
- **Icono** de 48 dp y **conexión** en `App.js`.
- **Pantalla:** datos, resultados (cada w y w de diseño, las cuatro longitudes, b, L_T, vertedero, compuerta y muros) y
  los botones de siempre. Reutiliza `piezas.js`.
- **Memoria:** `memoriaDesarenador.js`, con la estructura habitual.

## Lámina `DS-01` (`planos.js`, `vista3d.js`)
- **Planta:**
  - canal de llegada;
  - transición;
  - cámara b × L;
  - vertedero curvo, arco de radio R y ángulo α;
  - compuerta de lavado y canal de lavado;
  - canal de salida;
  - canal directo, en trazo discontinuo y rotulado «canal directo (opcional con 2 cámaras)».
- **Corte longitudinal:** fondo con pendiente S, h, H frente a la compuerta, cresta h_c, lámina de agua y altura de
  muro acotada.
- **Corte transversal de la cámara:** fondo con pendiente transversal hacia el centro, h, BL y **altura de muro
  acotada**.
- **Detalle de la compuerta de lavado:** l × l, con su carga.
- **Vista 3D** con la escena común y el giro de la tarea 042.
- **Presentación:** grosores ISO 128, escalas de `ESCALAS` y cajetín «Indicadas» si hay varias escalas.

## Pruebas (`test/desarenador.test.js`)
**Control de la fuente §6.6** (referencia derivada, no del libro). Datos: Q = 1, d = 0.5 mm, h = 1.5, C = 2, a = 44.
Para aislar la prueba, usa w = 0.054 (Arkhangelski). Tolerancia 0.5 %:
- v = 0.3111.
- L simple = 8.64.
- b = 2.143.
- t = 27.78 y V = 27.78.
- Owens con k = 1.28: w = 0.0342 (ρs = 2.43, como en el ejemplo).
- Scotti–Foglieni: w = 0.0891.
- Levin: α = 0.1078, L = 22.80.
- Eghiazaroff: L = 23.34.
- K = 1.528, L = 13.20.
- Vertedero:
  - L_v = 4.00.
  - α = 69.50°.
  - R = 3.298.
  - L1 = 3.089.
  - L̄ = 3.544.

**Errores esperados:** w ≤ w' y d fuera de la tabla.

**Menú y lámina:**
- El menú incluye `desarenador`.
- La lámina tiene planta, dos cortes, detalle, 3D y la cota de altura de muro.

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

Agrega a `validar_dxf.py` el caso `DesarenadorVillon` con el ejemplo y **mira el PNG**.

## Fuera de alcance
- Desarenadores de alta velocidad, en serie o en paralelo.
- Nomogramas de Sellerio y Sudry.
- Tablas 6.1 y 6.2 para hidroeléctricas: muéstralas solo como ayuda para elegir d, sin cálculo.
- No agregar dependencias.
