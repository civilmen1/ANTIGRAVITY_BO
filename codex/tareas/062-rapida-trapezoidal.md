# 062 · Rápida de sección trapezoidal (Villón, cap. 3)
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/test/rapidas.test.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 061 (integrada).

Pruebas: `codex/tareas/062.pruebas.sh`

## Objetivo
Hoy `calcularRapida` solo admite canal rectangular. Villón permite rápidas trapezoidales: los listados QuickBasic de
las pp. 56–62 piden Z. La revisión lo pide en `codex/fuentes/villon-revision-modulos-existentes.md` §1.3, fila
«Sección del canal de la rápida».

## Cambios en `calcularRapida`
1. **Dato nuevo `z`** (talud de la rápida), por defecto 0.
   - Con z = 0, **todo** debe quedar exactamente igual que hoy. Las pruebas actuales no cambian.
2. **Con z > 0:**
   - **Tirante crítico:** se resuelve Q²·T/(g·A³) = 1 por bisección. Reutiliza `propiedades` con la sección
     trapezoidal, si ya la soporta.
   - **Perfil:** el mismo paso estándar de hoy, con dx = L/22, E = d·cos θ + α·V²/2g y Sf promedio. A, P, R y T
     son trapezoidales.
     - La derivada usada para encerrar la raíz debe valer para el trapecio, o reemplázala por una búsqueda del
       máximo del balance en [0, mín(d anterior, yc)].
   - **Muro:** igual que hoy, d + 0.60 + 0.037·V·∛d, vertical sobre la solera.
     - El aire de Douma usa R trapezoidal.
     - Avisa: «Aireación de Douma deducida para sección rectangular; verificar».
   - **Poza y colchón:** se mantienen **rectangulares de ancho b**, con q = Q/b. Las curvas I y II usan:
     - E al fin de la rápida con la sección trapezoidal;
     - y₁, y₂ en la poza rectangular.
     - Avisa: «Transición del trapecio de la rápida a la poza rectangular no dimensionada».
   - **`sugerirAnchoRapida`:** sin cambios. Es para la sección de control.

## Valores de referencia (cálculo de Claude con el mismo esquema de la app; referencia derivada, no del libro)
Datos comunes: Q = 0.35, n = 0.015, S0 = 2/106, longitud = 106.

| b | z | yc | d al fin | V al fin | T al fin |
|---|---|---|---|---|---|
| 0.42843 | 0 | 0.408228 | 0.344076 (igual que hoy) | 2.374288 | 0.42843 |
| 0.5 | 1 | 0.299465 | 0.206222 | 2.403216 | 0.912443 |
| 0.4 | 0.5 | 0.364360 | 0.264104 | 2.490796 | 0.664104 |

Tolerancia: 1e-4 relativa.

Con z = 1 y b = 0.5 y las cotas del ejemplo de la tarea 055 (canal `{ b: 0.75, z: 1, n: 0.025, S: 0.0005 }`,
cotaFinRapida = 13.40, cotaCanalAbajo = 12.90), el colchón debe calcularse:
- sin error;
- con y₁ < d al fin;
- con la elevación del colchón por debajo de 12.90.

## Memoria, UI y lámina
- **`herramientas.js`:** agrega el campo z (opcional, «talud de la rápida, 0 = rectangular»).
- **`memoriaRapida.js`:**
  - indica la sección y las fórmulas de yc trapezoidal;
  - incluye los dos avisos;
  - anota que la poza queda rectangular.
- **`planos.js`, lámina RA-01:**
  - con z > 0, el corte de la rápida (B-B) se dibuja trapezoidal, con talud, b, d y altura de muro acotados;
  - en planta, el ancho superior de la rápida.
- **`validar_dxf.py`:**
  - agrega el caso `RapidaTrapezoidal` (b = 0.5, z = 1, con las cotas y el canal de arriba);
  - mira su PNG y descríbelo;
  - confirma que `RapidaVillon` no cambió.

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
- Poza trapezoidal.
- Rápida escalonada.
- Caída vertical.
- No agregar dependencias.
