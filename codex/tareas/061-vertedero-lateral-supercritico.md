# 061 · Vertedero lateral (Villón): régimen supercrítico
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/test/aforos.test.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 060 (integrada).

Pruebas: `codex/tareas/061.pruebas.sh`

## Objetivo
`lateralVillon` (tareas 057 y 059) solo cubre el régimen subcrítico: si F ≥ 1 devuelve error. El libro también trata
el supercrítico (pp. 80–86, factor φ₀; fig. 5.5): el control está **aguas arriba** y el tirante **disminuye** a lo
largo del vertedero.

Fuente: `codex/fuentes/villon-revision-modulos-existentes.md` §3.1, fila «Procedimiento I».

## Cambios en `lateralVillon`
1. **Dato nuevo `regimen`:** `'subcritico'` (por defecto, el comportamiento actual) o `'supercritico'`.
   - En subcrítico, cambia el error por F ≥ 1 por: «Régimen supercrítico: elige regimen = supercrítico».
2. **Supercrítico.**
   - **Datos aguas arriba:**
     - `Q0` (obligatorio);
     - `y0`, opcional: por defecto el tirante normal supercrítico de Q0 con `tiranteNormal`.
   - **Cresta:** `a` por defecto yn, igual que hoy.
   - **Integración:** la misma ec. 5.8, **hacia aguas abajo**, desde y = y0 y Q = Q0.
     - En cada paso, ΔQ = −k·m(h)·h·√(2g·h)·dL, con el signo negativo porque el caudal sale.
     - dy = Q·ΔQ/(Q²·T/A − g·A²). La misma fórmula da dy < 0.
     - Si en algún punto F < 1, error: «El flujo pasa a subcrítico dentro del vertedero (resalto); fuera de alcance».
     - Si h ≤ 0, el vertedero deja de verter: avisa y corta.
   - **Resultados:** Q1 y y1 aguas abajo, Qv = Q0 − Q1 y el perfil cada 0.5 m.
     - El perfil va de x = 0 a L, desde aguas arriba.
     - El subcrítico, en cambio, va desde aguas abajo. Documenta la orientación en el resultado (`perfilDesde`).
   - **Comparación en la memoria, Procedimiento I con φ₀ (p. 86):**
     - K₀ = h₀/h₁;
     - φ₀ = (2/5)·(K₀^(5/2) − 1)/(K₀^(3/2)·(K₀ − 1));
     - Qv_φ = m·√(2g)·L·φ₀·h₀^(3/2), con h₀ = y0 − a, h₁ = y1 − a (y1 de la integración) y m evaluado en
       h = (h₀ + h₁)/2, y = (y0 + y1)/2.
     - Se muestra la diferencia porcentual con el resultado integrado. El libro supone lámina lineal: es una
       aproximación.
3. **Modo resolver longitud:** también en supercrítico, por bisección sobre L.

## Valores de referencia (cálculo de Claude; referencia derivada, no del libro)
**Caso rectangular:** b = 2, z = 0, n = 0.014, S = 0.02, Q0 = 3, a = 0.6·yn, L = 6, coeficiente teórico, k = 1,
dL = 0.01.

| Magnitud | Valor |
|---|---|
| y0 = yn | 0.360126 |
| F0 | 2.2160 |
| a | 0.216075 |
| Q1 | 2.564836 |
| y1 | 0.297534 |
| Qv | 0.435164 |
| Con dL = 0.001: Qv | 0.434990 |
| φ₀ | 0.699201 |
| m | 0.458691 |
| Qv_φ | 0.466009 (+7.1 %) |

**Caso trapezoidal:** b = 2, z = 1, mismos datos.

| Magnitud | Valor |
|---|---|
| y0 | 0.318742 |
| F0 | 2.4482 |
| a | 0.191245 |
| Q1 | 2.595814 |
| y1 | 0.274020 |
| Qv | 0.404186 |

Tolerancia: 1e-4 relativa.

Los casos subcríticos de la tarea 057 no deben cambiar.

## UI, memoria y lámina
- **`herramientas.js` y `Caudales.js`:**
  - Agrega el selector `regimen`.
  - En supercrítico, muestra `Q0` y `y0` en lugar de `y1` y `Q1`.
  - Respeta el filtro de opcionales.
- **`memoriaAforo.js`:** muestra el régimen, la orientación del perfil y la comparación con φ₀.
- **Lámina AF-01 de `lateralVillon`:**
  - En supercrítico, el corte A-A dibuja la lámina **descendente** desde aguas arriba.
  - El cuadro muestra «Régimen: supercrítico».
  - Agrega el caso `LateralVillonSupercritico` (rectangular de arriba) a `validar_dxf.py`, mira su PNG y descríbelo en
    el mensaje final.

## Pruebas
- Toda la tabla de referencia.
- El error de F < 1 dentro del vertedero.
- El nuevo mensaje en subcrítico.
- El modo resolver L en supercrítico, que devuelve L ≈ 6 para Qv = 0.435164.
- `herramientas.test.js` con los campos de texto.
- `planos.test.js` con el texto «supercrítico» en la lámina.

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
- El resalto dentro del vertedero (flujo mixto).
- Rehbock.
- El `lateral` de De Marchi.
- No agregar dependencias.
