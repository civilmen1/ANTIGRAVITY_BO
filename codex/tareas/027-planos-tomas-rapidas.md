# 027 · Planos A3 (PDF) y DXF de obras de toma y rápidas
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js
Depende de: 025 y 026 (integradas). Corre en paralelo con la 028: no comparten archivos. La 029 (pantallas) va después.

Pruebas: `codex/tareas/027.pruebas.sh`

## Objetivo
Los motores `src/calc/tomas.js` (025) y `src/calc/rapidas.js` (026) ya calculan. Esta tarea agrega sus láminas A3 en PDF y
DXF con la **misma** lámina común que usan las demás: `datosLamina`, `componer`, `vista`, `laminaA3Html` y
`dxfLaminaComun`.

Exporta estas funciones nuevas desde `planos.js`:
- `laminaTomaHtml(r, meta)` → `{html, escala}`;
- `dxfToma(r, meta)`;
- `laminaRapidaHtml(r, meta)` → `{html, escala}`;
- `dxfRapida(r, meta)`.

Todo se dibuja a escala con los resultados del motor. **No** recalcules nada en el dibujo: si te falta un dato del motor, anótalo
en tu mensaje final.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/planos.js`: `vista`, `componer`, `datosLamina`, `cotaVertical`, `flecha`, y `cimacio`, `crestaAncha` y
  `lateral` como modelos de vistas con cotas ancladas, agua, notas y cuadro;
- `src/calc/tomas.js` y `src/calc/rapidas.js`: los campos de cada resultado;
- `tools/validar_dxf.py` y `test/planos.test.js`;
- `codex/revisiones/021.md` y `023.md`: los defectos de dibujo que ya se corrigieron. **No** los repitas:
  - cotas flotantes;
  - rótulos montados;
  - agua que no llega a la pared;
  - encabezado `NOTAS` vacío;
  - lámina con espacio sin usar.

## Qué implementar
### Toma (lámina `TO-01`)
- **`lateral`** (título `TOMA LATERAL CON AZUD`):
  - **planta:** río, azud de longitud L, ventana de ancho B con los barrotes (n espacios, a escala), ángulo α de la toma
    rotulado y transición de ancho B → anchoCanal con sus 5 anchos;
  - **corte por la ventana:** umbral, nivel del agua afuera y adentro (diferencia Z), carga H y dintel;
  - **corte del azud:** perfil Creager (`perfilCreager` del motor de aforos, o `r.azud` si lo trae), colchón de
    profundidad Y y longitud, y los tirantes d1 y d2;
  - **cuadro:** Q, H, Z, s, M, K, b, B, n, α, L de transición, H0, d1, d2, Y y longitud del colchón, con el estado de
    los coeficientes.
- **`tirolesa`** (título `TOMA TIROLESA (REJILLA DE FONDO)`):
  - **corte transversal al río:** azud con la rejilla inclinada α, largo L y galería debajo, con el fondo según la tabla
    `galeria[]`;
  - **planta:** rejilla de ancho b con los barrotes (luz a, barrote t), esquemática si hay más de 60 barrotes, con
    rótulo;
  - **cuadro:** Qdis, Qmax, c, k, μ, h, Lnec, Ldiseño, L adoptado, Qcap y L de contraste (French).
- **`galeria`** (título `GALERÍA FILTRANTE`):
  - **corte transversal:** dren con tirante h, nivel freático H a la distancia R a los dos lados con la curva de Dupuit
    `y(x) = √(h² + (H² − h²)·x/R)` dibujada en 21 puntos. Esa curva es la de la fuente; menciónalo en una nota;
  - **perfil longitudinal esquemático** del dren de longitud `Lgaleria`;
  - **cuadro:** K, H, h, R, q y Q.

### Rápida (lámina `RA-01`)
- **`rapida`** (título `RÁPIDA Y POZA DISIPADORA`):
  - **perfil longitudinal** con escala H y exageración vertical rotulada (`Esc. H 1:a · V 1:b`), como RM-01:
    - solera con S0, superficie del agua (`perfil[].d`), superficie con aire (`da`) en línea discontinua y altura de muro;
    - estaciones cada 5 tramos;
    - poza al pie con su longitud, bloques y umbral según `r.poza`;
    - tirante requerido aguas abajo y `deltaZ` si existe;
  - **corte transversal típico** al final de la rápida: d, da y muro;
  - **cuadro:** Q, b, n, S0, yc, y1, F1, y2, poza recomendada, longitud de la poza, tirante requerido y alturas de muro.
- **`escalonada`** (título `RÁPIDA ESCALONADA`):
  - **perfil:** escalones h × l a escala, con LI (punto de inicio de aireación) marcado, y do e y90 rotulados;
  - **cuadro:** q, yc, dc_onset, régimen, F*, LI, di, do, y90 y muro.
- **`caida`** (título `CAÍDA VERTICAL`):
  - **perfil:** caída Δz, chorro esquemático, y1, y2, Ld, Lj y escalón final;
  - **cuadro:** sus valores.

Las notas llevan las fuentes del motor (Krochin, GTZ, Dupuit, French, Chanson, Rand, planilla Carabuco) y los avisos.

### `tools/validar_dxf.py`
Agrega 6 casos, uno por tipo, con los datos de las pruebas de 025 y 026. Cada uno debe pasar `audit` sin errores y dejar su
PNG. **Mira los 6 PNG** antes de entregar.

## Pruebas (`test/planos.test.js`)
Para los 6 tipos:
- el HTML trae el título, `TO-01` o `RA-01`, el cuadro con los valores del motor y ningún `undefined`, `NaN` ni `null`;
- el DXF empieza con `AC1024`, no deja marcas `__…__` y trae las capas esperadas.

Las pruebas existentes pasan.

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
- `src/calc/`, las memorias, `vista3d.js` (028) y `src/ui/` (029).
- Planos estructurales (armaduras) y planos de detalle de compuertas.
- No agregar dependencias.

## Continuación
Esta tarea ya tiene una revisión con veredicto CAMBIOS en `codex/revisiones/027.md`. Corrige **todos** sus puntos sobre el trabajo que ya está en la rama, y mira los PNG de `tools/validar_dxf.py` antes de entregar.
