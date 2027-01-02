# 040 · Diseño de aforador Parshall en un canal: elección de garganta, cota de cresta, remanso y regla
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/aforos.test.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/test/planos.test.js
Depende de: 039 (integrada).

Pruebas: `codex/tareas/040.pruebas.sh`

Lee antes de empezar: `codex/fuentes/parshall-usbr-fig8-9.md`.

## Objetivo
Hoy la app calcula Q desde Ha, o Ha desde Q, para una garganta que elige el usuario. Esta tarea agrega el **diseño**:
dado el canal donde se va a instalar y el caudal máximo, la app:
- elige la garganta W;
- calcula a qué altura X sobre el fondo del canal va la cresta para que trabaje en descarga libre;
- calcula el tirante aguas arriba (remanso) y el bordo libre que queda;
- da las cotas y la tabla de la regla Ha–Q.

El usuario envió como ejemplo una planilla de curso (Univ. San Luis Gonzaga de Ica). Sigue el «Manual de diseño de
aforador Parshall» del Ing. Apolinario (Ministerio de Agricultura, Perú) y un marco teórico con el procedimiento
`X = D − Hb` (figura 7-19 de ese texto). **Claude no tiene esos manuales**: se usa el procedimiento con las ecuaciones
y los límites USBR que ya están en la app, y los criterios del manual quedan marcados como no verificados.

## Procedimiento (`disenarParshall` en `aforos.js`)
Entradas:
- `Q` (máximo) y `Qmin` (opcional);
- canal trapezoidal `b`, `z`, `S`, `n` y altura total `H`;
- `St` (opcional);
- `E1` (cota del fondo del canal a la salida; por defecto 100.00).

Pasos:
1. **Tirante del canal** `yn` para Q: reutiliza `tiranteNormal` de `canal.js`.
2. **Gargantas candidatas:** de las 12 que ya admite la app (3" a 8'), las que tienen `Qmín ≤ Qmin` (si se dio) y
   `Q ≤ Qmáx`. Usa los rangos de caudal libre de la Fig. 8-9 (columnas Q mín. y Q máx. de
   `codex/fuentes/parshall-usbr-fig8-9.md`) en ft³/s, con `× 0.0283168`:

   | W | 3" | 6" | 9" | 1' | 1.5' | 2' | 3' | 4' | 5' | 6' | 7' | 8' |
   |---|---|---|---|---|---|---|---|---|---|---|---|---|
   | Qmín (ft³/s) | 0.03 | 0.05 | 0.09 | 0.11 | 0.15 | 0.42 | 0.61 | 1.3 | 1.6 | 2.6 | 3.0 | 3.5 |
   | Qmáx (ft³/s) | 1.13 | 3.9 | 8.9 | 16.1 | 24.6 | 33.1 | 50.4 | 67.9 | 85.6 | 103.5 | 121.4 | 139.5 |

   Las que quedan fuera van a la lista con el motivo `Q fuera del rango de la garganta (USBR Fig. 8-9)`.
3. **Ancho:** si W no está entre b/3 y 2b/3, agrega el aviso `W fuera de b/3 a 2b/3 (criterio del manual Apolinario,
   MINAG Perú; no verificado)`. Solo es un aviso: no descarta la garganta.
4. **Cargas:**
   - `Ha` con la ecuación que ya existe para esa garganta (no la dupliques: reutiliza `parshall`);
   - `Hb = St·Ha`. Por defecto, `St` es el límite de sumergencia de esa garganta (`limiteSumergencia`, USBR). Si el
     usuario da un `St` menor, se usa el suyo. Si da uno mayor, aviso `St mayor que el límite USBR: el aforador
     trabajaría sumergido`.
5. **Cresta:** `X = yn − Hb`, que es la altura de la cresta sobre el fondo del canal. Si sale negativa, `X = 0` con el
   aviso `La cresta puede ir a nivel del fondo`.
6. **Remanso:** `y_arriba = X + Ha`, con el aviso `Aproximado: desprecia la carga de velocidad en la regla Ha`.
   - pérdida `p = y_arriba − yn`;
   - bordo libre que queda: `BL = H − y_arriba`.
   - Si `BL` es menor que `bordoLibreUSBR` del canal (reutiliza la de `canal.js`), aviso `El remanso del aforador
     reduce el bordo libre del canal por debajo del criterio USBR`.
   - Si `BL ≤ 0`, la garganta queda descartada.
7. **Muro:** reutiliza la verificación de la 039 (`Ha ≥ E − K`).
8. **Recomendada:** la garganta más pequeña que no fue descartada.
9. **Cotas:**
   - `E1` = fondo del canal;
   - `E2 = E1 + X` (cresta);
   - nivel de agua aguas arriba `= E2 + Ha`.

   **No** implementes la `E3 = E2 − (Y − Ha)` de la planilla: Claude la revisó y no representa una cota física
   coherente.
10. **Regla:** tabla `Q → Ha` desde Qmin (o Qmín de la garganta) hasta Q, en 10 pasos iguales, con
    `Ha = (Q/K)^(1/m)`.

El resultado tiene la forma de los demás aforos (`ok`, `coeficientes`, `avisos`), más:
- `candidatas[]`: cada una con W, Ha, Hb, X, y_arriba, p, BL, motivo y `descartada`;
- `recomendada`, `yn`, `cotas` y `regla[]`.

## Pantalla (`herramientas.js`, `Caudales.js`)
- En Parshall, un selector de modo: `Calcular Q o Ha | Diseñar en un canal`.
- El modo diseño pide Q, Qmin, b, z, S, n, H, St (opcional) y E1.
- Muestra una tabla de candidatas con la recomendada marcada, las cotas y la regla.

## Lámina y memoria
- La lámina del aforador Parshall usa la garganta recomendada. Al corte longitudinal de la 039 agrégale:
  - el fondo del canal (E1);
  - la cresta a X sobre el fondo, con su cota E2;
  - el agua aguas arriba con `y_arriba`;
  - la cota `H canal` y el `BL` resultante.
- Memoria:
  - el procedimiento con la fuente de cada paso;
  - la tabla de candidatas;
  - la tabla de la regla.
- `validar_dxf.py`: caso `ParshallDisenoIca` con el ejemplo de abajo. Mira el PNG.

## Pruebas (`aforos.test.js`). Valores de referencia calculados por Claude
Ejemplo de la planilla del usuario: `Q = 0.7892874328707523, b = 0.92, z = 1.5, S = 0.0005, n = 0.013, H = 1.20`.
- `yn ≈ 0.55` (tolerancia 0.005). Las pruebas siguientes usan el `yn` que devuelve la app.
- Garganta 1.5': descartada por Q > Qmáx (24.6 ft³/s = 0.6966 m³/s).
- Recomendada **2'** (W = 0.6096), con St = 0.70 por defecto:
  - Ha = 0.682072 (tolerancia 1e-5);
  - Hb = 0.70·Ha;
  - X = yn − Hb;
  - y_arriba = X + Ha;
  - BL = 1.20 − y_arriba.

  Con yn = 0.55 quedan X ≈ 0.073 y BL ≈ 0.445.
- Con `St = 0.66` (el valor de la planilla): X ≈ 0.10 (tolerancia 0.005), como en la planilla.
- `St = 0.8` en 2': aviso de St mayor que el límite USBR.
- Canal con b = 3.0 y la garganta de 2': aviso de b/3 a 2b/3.
- La regla tiene 11 filas, Ha crece con Q y en Q máximo coincide con Ha de la garganta.

`herramientas.test.js`: el modo diseño llega al motor. `planos.test.js`: la lámina del diseño tiene X, E2, y_arriba y
BL, sin `NaN` ni `undefined`.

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
- La curva de pérdida de carga por figura (USBR Fig. 8-19; figura 7-20 del marco teórico).
- El flujo sumergido.
- Las gargantas de 1", 2" y de 10 a 50 pies.
- Canales no trapezoidales.
- No agregar dependencias.
