# 055 · Rápida: ancho b, transiciones, curvas I-II, trayectoria y colchón (Villón, cap. 3)
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/test/rapidas.test.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/src/ui/pantallas/Rapidas.js
Depende de: 054 (integrada).

Pruebas: `codex/tareas/055.pruebas.sh`

## Objetivo
La revisión contra Villón encontró un **error grande**: la app toma el tirante y₁ de la poza al final del canal de la
rápida, sin la caída desde el fin de la rápida hasta el colchón. Por eso, en el ejemplo del libro la app responde
«sin poza (resalto ondular)» cuando el libro diseña un colchón 0.26 m bajo el canal, con y₁ ≈ 0.165 m.

Esta tarea agrega el procedimiento completo del libro **sin quitar lo que ya existe**: las pozas USBR/SAF, el aire
incorporado y la rápida escalonada.

**Fuente:** `codex/fuentes/villon-revision-modulos-existentes.md` §1, completa, incluidas las anomalías de la §1.5.

**Reutiliza:**
- `tiranteNormal` de `canal.js` para el canal aguas arriba y aguas abajo.
- La función de transición recta de `transiciones.js` (22.5°).
- El perfil por paso estándar que ya tiene `calcularRapida`.
- `calcularPoza` para elegir el tipo de poza, ahora alimentado con el y₁ nuevo.

## Cambios en `calcularRapida`
1. **Sugeridor de b** (pp. 44–45), nueva función `sugerirAnchoRapida({ Q, En })`. Devuelve las tres fórmulas,
   todas SELECCIONADO:
   - `bEmin = √(27Q²/(8·En³·g))`;
   - Dadenkov: `0.765·Q^0.4`;
   - empírica: `18.78·√Q/(10.11 + Q)`.

   b sigue siendo dato. Si no se da, se usa `bEmin` y se avisa.
2. **Canal aguas arriba y aguas abajo**, datos opcionales: `canal: { b, z, n, S }`. Si se dan:
   - se calculan yn, vn, En y Tn con `tiranteNormal`;
   - se agregan las **transiciones de entrada y de salida**, cada una con L = (Tn − b)/(2·tg 22.5°).
3. **Cotas**, datos opcionales: `cotaFinRapida` y `cotaCanalAbajo` (Elev(n)). Sin ellas, se conserva el
   comportamiento actual.
4. **Curvas I y II** (pp. 48–54), cuando se dan las cotas.
   - Gradiente al fin de la rápida: EGL0 = cotaFinRapida + E(y_fin).
     - E = y + v²/2g, según el libro, sin cos θ.
     - Se documenta que el perfil de la rápida sigue usando d·cos θ; con S pequeña la diferencia es despreciable.
   - Gradiente aguas abajo: EGLn = cotaCanalAbajo + En.
   - Curva I: elevI(y₁) = EGL0 − E(y₁).
   - Curva II: elevII(y₁) = EGLn − E₂, con y₂ = −y₁/2 + √(2q²/(g·y₁) + y₁²/4).
   - Se resuelve elevI = elevII por bisección entre 0.01 m y y_fin.
   - Resultados:
     - y₁, y₂, elevación del colchón;
     - h = cotaCanalAbajo − elevColchon;
     - la tabla de las dos curvas, unos 20 puntos, para graficarlas.
   - Si las curvas no se cortan en el intervalo, avisa y conserva el criterio actual.
5. **Trayectoria** (pp. 54–56):
   - y(x) = −(x·S0 + g·x²·(1 + S0²)/(4.5·v²)), con v = velocidad al fin de la rápida.
   - Se calcula desde x = 0 hasta que la cota llega a la elevación del colchón.
   - Devuelve la lista de (x, y, cota) cada 0.25 m más el punto final, y la longitud horizontal de la trayectoria.
6. **Longitud del colchón:** dato `criterioColchon`.
   - `'sienchin'`: L = 5·(y₂ − y₁), SELECCIONADO, p. 54. Es el valor por defecto cuando hay cotas.
   - `'usbr'`: la elección actual de `calcularPoza`, con el y₁ nuevo.
   - La memoria muestra las dos.
7. **Profundidad del colchón:** con cotas, el criterio de energía del libro da la elevación. La memoria muestra
   también el ΔZ de tirantes actual, para comparar.
8. **Bordo libre:** se mantiene 0.60 + 0.037·V·∛d (USBR).
   - Agrega a la memoria la nota de la errata del libro: √y impreso en lugar de ∛y (p. 48).
   - No cambies el criterio.

## Valores de referencia (ejemplo de la p. 63, cálculo de Claude; referencia derivada, no del libro)
**Datos:**
- Q = 0.35.
- Canal: b = 0.75, z = 1, n = 0.025, S = 0.0005.
- Rápida: rectangular, n = 0.015 (supuesto, el libro no lo da), S0 = 2/106, longitud = 106, dx = longitud/22.
- Cotas: cotaInicio = 15.40, cotaFinRapida = 13.40, cotaCanalAbajo = 12.90.
- b = bEmin.

**Valores esperados** (tolerancia 2e-3 relativa; la fig. 3.7 del libro da y₁ = 0.165 y elevación ≈ 12.65):

| Magnitud | Valor |
|---|---|
| yn, vn, En, Tn | 0.6029, 0.4290, 0.6123, 1.9559 |
| bEmin, bDadenkov, bEmpírica | 0.4284, 0.5027, 1.0622 |
| yc | 0.4082 |
| L transición | 1.844 |
| y al fin de la rápida | 0.3441 (v = 2.374) |
| y₁ | 0.1665 |
| y₂ | 0.8246 |
| Elevación del colchón | 12.638 |
| h | 0.262 |
| L Sieñchin | 3.291 |
| Trayectoria: cota en x = 0.5 / 1.0 m | 13.2938 / 12.9942 |
| Longitud de la trayectoria | 1.379 m |
| F₁ | ≈ 3.84 |
| Poza por `calcularPoza` con este y₁ | ya no es «sin poza» |

Prueba también b = 0.5027 (Dadenkov): y₁ = 0.1492, y₂ = 0.7428, elevación 12.725, L Sieñchin = 2.968.

## UI y memoria
- **`herramientas.js`:**
  - Agrega los campos opcionales del canal y las cotas. Respeta el filtro existente de `criterioResalto`.
  - Agrega un botón o una línea «Sugerir b» que muestre las tres fórmulas.
- **`Rapidas.js`:** muestra y₁, y₂, elevación del colchón, h, L del colchón y la longitud de la trayectoria.
- **`memoriaRapida.js`:** agrega una sección «Colchón según Villón (curvas I y II)» con la tabla de curvas, la
  trayectoria, las transiciones y las notas de la §1.5.
- La lámina **no** cambia en esta tarea; viene en la 056.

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
- Lámina, DXF y 3D.
- Rápida trapezoidal.
- Caída vertical y rápida escalonada.
- El talud de salida del colchón: el libro dice «Z = ?», así que no inventes un valor.
- No agregar dependencias.
