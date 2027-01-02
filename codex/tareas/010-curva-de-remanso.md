# 010 · Curva de remanso (flujo gradualmente variado): motor, perfil y memoria
Agente: codex
Archivos: apps/frava-canal/src/calc/remanso.js, apps/frava-canal/src/draw/perfilRemanso.js, apps/frava-canal/test/remanso.test.js
Depende de: 003 (integrada). Corre en paralelo con la 007 y la 011: solo crea archivos nuevos.

Pruebas: `codex/tareas/010.pruebas.sh`

## Objetivo
Es una herramienta que hoy falta, comparada con HCanales V3.0 (menú "Remanso"). Calcula el perfil del flujo gradualmente
variado (eje hidráulico) aguas arriba o aguas abajo de una sección de control (compuerta, caída, presa o cambio de pendiente).

Esta tarea entrega **el motor, el dibujo del perfil y la memoria en HTML**. La pantalla y la navegación entre
herramientas van en la tarea 012. Por eso aquí **no** se toca `App.js`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/secciones.js`: `propiedades(tipo, dims, y)` → `{A, P, T, R, D}`. Reutilízala; **no** reescribas la geometría.
- `src/calc/canal.js`: `tiranteNormal`, `tiranteCritico`, `G` y la bisección. Reutiliza lo exportado. Si
  algo que necesitas no está exportado, copia el mínimo indispensable, anótalo en tu mensaje final y Claude lo
  exporta después. **No** modifiques `canal.js`, que pertenece a la tarea 007.
- `src/draw/seccion.js` y `memoria.js`: estilo de SVG y HTML (fuentes, `esc`, formato de números y
  colores de la paleta, que en `seccion.js` están como constantes).

## Ecuaciones (fuente: Villón Béjar, *Hidráulica de canales*; Chow, 1959, cap. 10)
- Energía específica: `E = y + V²/2g`, con `V = Q/A`.
- Pendiente de fricción (Manning): `Sf = (Q·n)² / (A² · R^(4/3))`.
- **Método directo por tramos** (canales prismáticos): `Δx = ΔE / (S0 − S̄f)`, con `S̄f` el promedio aritmético
  de Sf en las secciones 1 y 2.
- **Método de tramos fijos** (paso estándar): dado `y1` y `Δx`, hallar `y2` que cumpla
  `y2 + Q²/(2gA2²) + Δx·Sf2/2 = S0·Δx + y1 + Q²/(2gA1²) − Δx·Sf1/2`.
  Es la ecuación de Villón, `F(y2) = C`, con `Sf = Q²n²(P^(4/3)/A^(10/3))`.
  - Signo de Δx, como Villón: positivo hacia aguas abajo, negativo hacia aguas arriba.
  - Resolver `y2` por bisección en la rama correcta: subcrítica si el perfil está sobre yc, supercrítica si está
    bajo yc. No cruzar yc dentro de un tramo; si hace falta cruzarlo, detener el cálculo con un aviso.
- **Bresse**, solo como verificación en canal rectangular muy ancho (R ≈ y, Chézy constante). Úsala en las
  pruebas, no como método de la pantalla.

## Qué implementar

### 1. `src/calc/remanso.js` (CommonJS, funciones puras)
- `clasificarPerfil({ S0, yn, yc, y })` → `{ tipo, zona }`:
  - tipo: `M` (S0 > 0 con yn > yc), `S` (yn < yc), `C` (yn = yc, tolerancia 1e-3), `H` (S0 = 0) o `A` (S0 < 0);
  - zona 1, 2 o 3 según dónde caiga y respecto de yn y yc.
  Ejemplo: `M1` cuando y > yn > yc.
- `metodoDirecto({ seccion, dims, Q, n, S0, y1, y2, tramos = 20 })` → filas
  `{ y, A, P, R, V, E, Sf, dx, x }` con x acumulada desde la sección 1, más `{ L, perfil }`.
  - Divide `[y1, y2]` en `tramos` partes iguales de tirante.
  - Error claro si y2 está del otro lado de yn: la curva tiende a yn de forma asintótica y nunca lo alcanza.
- `metodoTramosFijos({ seccion, dims, Q, n, S0, y1, dx, tramos })` → las mismas filas, con `dx` con signo.
- Validaciones con mensajes en español: Q, n y tirantes mayores que 0; y1 ≠ yn; y en circular, `y < 0.938·D`.

### 2. `src/draw/perfilRemanso.js`
- `svgPerfil(resultado, { ancho, alto })` → perfil longitudinal: fondo del canal con pendiente S0, superficie del agua
  calculada, líneas de yn (discontinua) y yc (punteada), cota de longitud L y rótulo del tipo de perfil
  (p. ej. `Curva M1`). Exageración vertical indicada en el dibujo (p. ej. `Esc. V = 20 × H`).
  Colores de la paleta.
- `memoriaRemansoHtml(resultado, meta)` → memoria A4: datos, método, ecuaciones con fuente, tipo de perfil, tabla
  completa de tramos y el SVG del perfil. El estilo es el de `memoria.js`; no lo importes si te obliga a
  modificarlo.

### 3. Pruebas (`test/remanso.test.js`)
- Clasificación: los 12 casos M1, M2, M3, S1, S2, S3, C1, C3, H2, H3, A2 y A3, con números simples.
- Directo y tramos fijos son consistentes: con la L que da el directo de y1 a y2, el método de tramos fijos (mismo
  número de tramos) llega a un y2 con diferencia menor a 1 mm.
- Residuo de la ecuación de energía en cada tramo de tramos fijos menor a 1e-6.
- Bresse: rectangular b = 200 m, n = 0.025, S0 = 0.0005, Q = 100 m³/s, perfil M1 desde y1 = 1.5·yn hasta
  y2 = 1.05·yn. La longitud del directo con 200 tramos difiere menos de 2 % de la de Bresse (escribe Bresse
  en la prueba). Si no cierra, **no** relajes la tolerancia: repórtalo.
- Las 4 secciones (trapezoidal, rectangular, triangular y circular) calculan un M1 y un M2 sin `NaN`.
- La memoria y el SVG no contienen `undefined`, `NaN` ni `null`.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- `App.js`, `src/ui/`, `src/calc/canal.js`, `secciones.js` y `revestimientos.js`, y los archivos existentes de `src/draw/`.
- El método de Bakhmeteff (necesita tablas de la función de flujo variado): no se implementa. Los métodos numéricos lo cubren.
- No agregar dependencias.
