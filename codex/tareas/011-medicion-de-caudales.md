# 011 · Medición de caudales: orificios, compuertas, vertederos y aforador Parshall
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/test/aforos.test.js
Depende de: ninguna. Corre en paralelo con la 007 y la 010: solo crea archivos nuevos.

Pruebas: `codex/tareas/011.pruebas.sh`

## Objetivo
Es una herramienta que hoy falta, comparada con HCanales V3.0 (menú "Caudales"). Calcula el caudal, o la dimensión
necesaria, en las estructuras de medición y control más usadas en riego. Esta tarea entrega **el motor y la
memoria en HTML**. La pantalla va en la tarea 012; **no** toques `App.js`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/canal.js`: estilo del motor (funciones puras, `ok` y `errores`, constante `G = 9.81`). Importa `G` desde ahí.
- `src/draw/memoria.js`: estilo de la memoria HTML. No lo modifiques.

## Ecuaciones y coeficientes
Todas en SI (m, s, m³/s). `estado` dice si el valor fue `VERIFICADO` contra la fuente o `SELECCIONADO`.

1. **Orificio de pared delgada, descarga libre:** `Q = Cd·A·√(2g·h)`, con h la carga sobre el centro del orificio.
   - `Cd` por defecto 0.61 (`SELECCIONADO`, valor usual de pared delgada). El usuario puede cambiarlo.
   - Formas: circular (diámetro) y rectangular (ancho × alto).
   - Si la carga es menor que la mitad de la altura del orificio, no es orificio: avisa con
     `h debe ser mayor que la mitad de la altura del orificio`.
2. **Compuerta plana con descarga libre** (Villón, HCanales 3.0, "Compuertas"):
   - `Q = Cd·b·a·√(2g·y1)`, con `Cd = Cc·Cv / √(1 + Cc·a/y1)` y `Cv = 0.960 + 0.0979·a/y1`.
   - `Cc` por defecto 0.61 (`SELECCIONADO`), editable.
   - a = abertura, b = ancho y y1 = tirante aguas arriba. Exige `a < y1`.
   - Devuelve también el tirante contraído `y2 = Cc·a`.
3. **Vertedero rectangular de cresta aguda (Francis):** `Q = 1.84·L·h^(3/2)`.
   - Sin contracciones, el L es el de la cresta.
   - Con contracciones laterales: `L' = L − 0.1·N·h`, con N = 0, 1 o 2.
   - Fuente: Francis, en Villón (HCanales 3.0), "Vertederos". `VERIFICADO`.
4. **Vertedero triangular de 90° (Thomson):** `Q = 1.4·h^(5/2)`. `SELECCIONADO`, con fuente
   `fórmula usual de Thomson, verificar con el manual de la estructura`.
5. **Aforador Parshall, flujo libre:** `Q = K·Ha^m`, con Ha la carga en el punto de medición aguas arriba.
   - Coeficientes, de la ecuación en pies de USBR (*Water Measurement Manual*, 3.ª ed.):
     - W de 1 a 8 pies: `Q[pie³/s] = 4·W·Ha^(1.522·W^0.026)`, con W y Ha en pies;
     - W = 3": `Q = 0.992·Ha^1.547`;
     - W = 6": `Q = 2.06·Ha^1.58`;
     - W = 9": `Q = 3.07·Ha^1.53`.
     Convierte a SI dentro del código: 1 pie = 0.3048 m y 1 pie³/s = 0.0283168 m³/s. Gargantas admitidas:
     3", 6", 9", 1', 1.5', 2', 3', 4', 5', 6', 7' y 8'.
   - Sumergencia `Hb/Ha`:
     - límite de flujo libre 0.5 para 3", 0.6 para 6" y 9", y 0.7 para 1' a 8'.
     - Si `Hb` llega y supera el límite: `ok: true` con la advertencia
       `Flujo sumergido: el caudal libre sobrestima; corregir según USBR`. No se corrige en esta tarea.
   - Si al revisar crees que un coeficiente no corresponde a la fuente, **no lo cambies**: anótalo en tu mensaje final.
6. **Problemas inversos**, por bisección:
   - la carga h para un Q dado (orificio, Francis, Thomson y Parshall);
   - la abertura a para un Q dado (compuerta).

API: `calcularAforo({ tipo, ...datos })` → `{ ok, errores, tipo, Q, h, coeficientes: [{nombre, valor, fuente, estado}], avisos }`, con tipo
`orificio | compuerta | francis | thomson | parshall`. Además `resolverCarga({ tipo, Q, ... })` y `resolverAbertura({ Q, b, y1, Cc })`.

### `src/draw/memoriaAforo.js`
`memoriaAforoHtml(r, meta)`: memoria A4 con datos, ecuación, coeficientes con fuente y estado, resultado, avisos y un
esquema SVG simple de la estructura (orificio, compuerta, vertedero o Parshall en planta). El estilo es el de `memoria.js`.

## Pruebas (`test/aforos.test.js`)
- Francis: L = 1 m, h = 0.20 m → Q = 1.84·0.2^1.5 = 0.16457 m³/s (±1e-4). Con 2 contracciones, L' = 0.96 m.
- Compuerta: a = 0.30, y1 = 1.20, b = 1.0, Cc = 0.61 → Cv = 0.984475, Cd ≈ 0.55939 y Q ≈ 0.81428 m³/s.
  Escribe en la prueba el cálculo paso a paso con estas ecuaciones y compara con una tolerancia de 1e-3.
- Parshall: W = 1 pie (0.3048 m), Ha = 0.30 m → Q ≈ 0.11056 m³/s (coincide con la tabla métrica usual 0.690·Ha^1.522 ≈ 0.1105). Compara contra el cálculo hecho en
  la prueba (no contra el mismo código). Q aumenta con Ha y con W.
- Inversos: `resolverCarga` y luego `calcularAforo` devuelven el mismo Q (1e-6) para los 4 tipos.
- `resolverAbertura` y luego la compuerta devuelven el mismo Q.
- Errores: a ≥ y1, h ≤ 0, garganta Parshall no admitida y orificio con carga insuficiente.
- La memoria no contiene `undefined`, `NaN` ni `null`.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- `App.js`, `src/ui/`, `src/calc/` existentes y los archivos existentes de `src/draw/`.
- Corrección por sumergencia del Parshall y vertederos de otras formas (trapezoidal Cipolletti, etc.): tareas futuras.
- No agregar dependencias.
