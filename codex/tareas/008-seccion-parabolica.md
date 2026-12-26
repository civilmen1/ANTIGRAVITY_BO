# 008 · Sección parabólica: cálculo, dibujo (pantalla, PDF y DXF), memoria y pantalla
Agente: codex
Archivos: apps/frava-canal/src/calc/secciones.js, apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/calc/revestimientos.js, apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/memoria.js, apps/frava-canal/src/ui/formulario.js, apps/frava-canal/App.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/secciones.test.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/test/casosDxf.js, apps/frava-canal/test/dxf.test.js, apps/frava-canal/test/memoria.test.js, apps/frava-canal/test/formulario.test.js
Depende de: 007 (integrada)

Pruebas: `codex/tareas/008.pruebas.sh`

## Objetivo
HCanales V3.0 (Villón) resuelve también la **sección parabólica**, "que se emplea a veces para canales revestidos y es
la forma que toman aproximadamente muchos canales naturales y canales viejos de tierra". FRAVA Canal tiene 4 secciones;
esta tarea agrega la quinta, de punta a punta: motor, dibujo, memoria y pantalla.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros: `src/calc/secciones.js`, `canal.js`, `revestimientos.js`,
`src/draw/seccion.js`, `dxfLamina.js`, `memoria.js`, `src/ui/formulario.js`, `App.js` (sección 01, iconos) y las pruebas
de `test/`. Las tareas 003, 005, 006 y 007 en `codex/tareas/` explican cómo está armado.
**Regla de oro:** la parábola entra en las funciones existentes (`propiedades`, `geometria`, `anotarSeccion`,
`camposVisibles`…). No se crea una copia paralela por sección.

## Geometría (en m)
Parábola de eje vertical, con vértice en el fondo: `x² = 2p·y`, donde **p** es el parámetro focal.
- Semiancho a la altura y: `X = √(2p·y)`; espejo `T = 2X`.
- Área: `A = (2/3)·T·y`.
- Perímetro mojado exacto: `P = X·√(1 + X²/p²) + p·asinh(X/p)`. No uses la aproximación `T + 8y²/(3T)`;
  puedes ponerla en un comentario como referencia.
- `R = A/P` y `Dh = A/T = (2/3)y`.
- Profundidad del centroide `ȳ = (2/5)·y`. La deja lista para el resalto (tarea 009): exporta
  `centroide(tipo, dims, y)` para **las 5 secciones**:
  - rectangular: `y/2`;
  - triangular: `y/3`;
  - trapezoidal: `y(3b + 2zy) / (6(b + zy))`;
  - circular: fórmula del segmento circular;
  - parabólica: `2y/5`.
  Prueba cada una contra integración numérica.

## Diseño
- **Máxima eficiencia** de la sección parabólica: `T = 2√2·y`, `A = (4/3)√2·y²`, `P = (8/3)√2·y`, `R = y/2`. En
  términos de p, eso es **p = y**. Fuente: Chow (1959), *Open-Channel Hydraulics*, tabla de secciones hidráulicas
  óptimas. Marca `VERIFICADO` solo si al leer la tabla coinciden las cinco relaciones; si no, `SELECCIONADO` y
  explica por qué en tu mensaje final.
  - En modo `eficiente`: buscar y tal que, con p = y, pase Q. Redondear p hacia arriba a 0.05 m y recalcular y.
- **Fijo:** el usuario da `p`. La pantalla muestra además, en vivo, el T que resulta a la altura H.
- **Compatibilidad:** `concreto` y `geomembrana`. La tierra no entra: Villón no define mínima infiltración para la
  parábola y la forma no es estable sin revestir.
- **Altura total y corona:** H = y + BL, como en las otras secciones abiertas. `Tcorona = 2√(2pH)`.
- **Cómputos:**
  - revestimiento: espesor × perímetro hasta H;
  - excavación: área de la parábola exterior (p desplazado por el espesor) hasta H + e, aproximada como
    `(2/3)·T'·(H + e)`. Márcala como aproximación.

## Dibujo y memoria
- `geometria`: perfil interior con 64 segmentos como mínimo. Exterior desplazado `e` según la normal. Agua bajo y.
- Cotas: T, H, y y BL. No van b ni `1 : z`. Rótulo `x² = 2p·y, p = X.XX m`.
- Cuadro de datos: fila 6 (talud) `—` y fila 7 con la etiqueta `Parámetro p` y su valor.
- `CONTENIDO` del cajetín: `SECCIÓN TÍPICA DE CANAL PARABÓLICO · <REVESTIMIENTO>`.
- Memoria: geometría de la parábola con sus fórmulas, criterio de máxima eficiencia (p = y) con su fuente y
  verificaciones.
- Pantalla (sección 01): quinta opción `Parabólica` con su icono SVG. El campo `p` solo aparece en modo fijo, y el
  T resultante va como ayuda.

## Pruebas
- `secciones.test.js`:
  - con `p = y`, `T = 2√2·y` y `R = y/2` (1e-9);
  - el P exacto contra integración numérica con 10⁴ pasos (1e-6);
  - `centroide` de las 5 secciones contra integración numérica (1e-6).
- `canal.test.js`:
  - parabólica eficiente cierra Manning (1e-4) y da p = y antes de redondear;
  - con `tierra` da `ok: false`;
  - la regresión A–C no cambia.
- `casosDxf.js`: caso I, parabólica + concreto, Q = 0.8, S = 0.001.
- `dxf.test.js`: los controles de hoy para I; además, sin `b =` ni `1 :`.
- `memoria.test.js`: la memoria de I contiene `x² = 2p·y` y no tiene `undefined`, `NaN` ni `null`.
- `formulario.test.js`: parabólica ofrece concreto y geomembrana; `camposVisibles` en modo fijo incluye `p` y no incluye z ni b.
- `tools/validar_dxf.py`: agrega el caso I y su PNG.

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
- Resalto y remanso (tareas 009 y 010), aunque usen la parábola después.
- `tools/plantilla_dxf.py` solo si hace falta; en ese caso regenera la plantilla con el script.
- No agregar dependencias.
