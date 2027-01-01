# 203 · Vial: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-vial/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/203.pruebas.sh`

Lee antes: `codex/tareas/{201,202}-*.md` y `codex/revisiones/{200,201,202}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usan `apps/frava-losa/` y `apps/frava-canal/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Vial `App.js`, `metro.config.js`, `src/ui/{menu,datos}.js`, `src/ui/pantallas/*.js`, `src/calc/*.js`, `src/draw/planosVial.js` (`modeloCajon`), `tools/{casos_vial,memorias_vial}.js`, `tools/validar_costos_vial.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare alcantarillas cajón (número de celdas, medidas, espesores) o cunetas (revestimiento, taludes, profundidad) para el mismo caudal, y elija la de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Si al módulo compartido le falta algo, dilo en el resumen en lugar de cambiarlo.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo propio «Costos», al final del menú, con su trazo. Se comporta como en Losa y Canal: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las alternativas vacías se llaman «Alternativa 1» y «Alternativa 2». `baseCostos`: «por metro de obra». `fflate` se resuelve en `metro.config.js` desde `apps/frava-agua/node_modules`, como en las otras apps.

### Transferencia

Botón «Llevar a la comparación económica» en Estructura del cajón y en Cuneta. En la cuneta se activa cuando el cálculo es válido. Un cajón solo se compara si cumple su caudal y su resistencia: el botón se activa cuando la hidráulica y la estructura son válidas y `modeloCajon` las acepta. Si falta la hidráulica, se dice junto al botón: «Abre Alcantarilla cajón y completa sus datos para comparar costos.» En Alcantarilla cajón no hay botón.

- **Origen:** `cajon-` y celdas, luz, altura, espesores de losas y muro, f′c, fy y tipo de entrada; `cuneta-` y revestimiento, `n`, `z1`, `z2` y `h`. El caudal, la lluvia, la pendiente, la longitud, el relleno y el suelo no entran. El mismo diseño con otro caudal se actualiza conservando sus precios.
- **Nombre:** `Cajón 1 celda · 1.5 × 1.5 m`, `Cajón 2 celdas · 1.5 × 2 m` (luz × altura), `Cuneta · Concreto · z 4 / 25 · h 0.3 m`, y sin revestimiento elegido `Cuneta · n 0.016 · z 4 / 25 · h 0.3 m`. Si dos alternativas distintas tienen el mismo nombre, el módulo agrega el número.
- **`cumple`:** en el cajón, `cumple` de la hidráulica y de la estructura. En la cuneta, `cumple` y, con revestimiento elegido, además `V ≤ vMax` del material.
- **`condiciones`:** `caudal` (`Qd`, m³/s) y `pendiente` (%) en los dos; en el cajón también `relleno` (m) y `longitud` (m). Nombres: «Caudal de diseño», «Pendiente», «Relleno», «Longitud».

Cantidades **por metro de obra**, en este orden. Con `n` celdas de luz `S` y altura libre `H`, losas `ts` y `ti`, muro `tm`, `Bc` de `cargas` y `Ht = H + ts + ti`:

| Obra | Partida | Cantidad | Unidad |
|---|---|---|---|
| Cajón | `Hormigón f′c = 21 MPa` | `Bc·Ht − n·S·H` | m³ |
| | `Acero de refuerzo fy = 420 MPa` | `7850·10⁻⁶·Σ L·(As interior + As exterior + 2·AsTemp)` | kg |
| | `Encofrado` | `n·(S + 2·H) + 2·Ht` | m² |
| Cuneta | `Revestimiento: ` y el nombre del material, o `Revestimiento` | `h·(√(1+z1²) + √(1+z2²))` | m² |
| | `Excavación` | `h²·(z1+z2)/2` | m³ |

- Acero: una losa superior, una inferior, dos muros exteriores y `n − 1` interiores. `L` es `Bc` en las losas y `Ht` en los muros. Las áreas son las de `elementos` (mm²/m) y `AsTemp` es la armadura longitudinal de cada cara, como en la memoria. Si alguna cara no tiene barra admisible, la cantidad queda vacía (`null`).
- La cuneta de tierra lleva solo la excavación.

Recomendación: «Compara alternativas con el mismo caudal, pendiente, relleno y longitud.»

### Avisos con partidas transferidas

- Con cajones: «Las cantidades del cajón son por metro y aproximadas. El acero no incluye ganchos, traslapes ni desperdicio. Faltan excavación, relleno, solado, cabezales, aletas y protección de la salida. Agrégalos como partidas si cambian entre alternativas.»
- Con cunetas: «La cuneta se mide hasta la profundidad disponible en los dos taludes, también el del lado de la calzada. La excavación no incluye el espesor del revestimiento.»
- Con cunetas que tienen revestimiento elegido: «Una cuneta cumple aquí si también respeta la velocidad admisible de su revestimiento.»
- Con cajones y cunetas: «Hay obras de distinto tipo. Compara cajón con cajón y cuneta con cuneta.»

`alcance` no puede quedar vacío ni repetirse: elige cuál va ahí y cuáles en `avisosExtra`.

### Memoria, CSV y Excel

Como en Losa, con el código y el pie de Vial. Sin referencias a otras apps, salvo el título de la publicación de la FHWA. La recomendación final habla de limpieza de sedimentos y basura, inspección después de crecidas, protección contra socavación en la salida y reparación de juntas y grietas, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_costos_vial.js`, nuevo (`entrada.json salida.json`): tipos `costos` y `costos-diseno`. Este recibe `{ tipo: 'cajon', hidraulica, estructura }` o `{ tipo: 'cuneta', datos }`, con las entradas de los motores, y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`). Si la geometría de hidráulica y estructura no coincide, `ok: false` con el mensaje de `modeloCajon`.
- `tools/memorias_costos_vial.js`, nuevo: `costos-fhwa` y `costos-disenos` (cajón de una celda y de dos celdas para el mismo caudal, con «Precios ficticios para probar el cálculo» como fuente), `.html`, `.json` y `.csv` en `tools/salida/memorias_costos_vial/`.
- Pruebas propias en `test/`: cajones de una y varias celdas, cada revestimiento, el mismo diseño con otro caudal conserva los precios, condiciones distintas, obras de distinto tipo, los avisos, un cajón sin barra admisible y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; calcular excavación o cabezales del cajón; cambiar los motores, láminas o memorias de diseño; las demás apps; `web/`; `.github/`.
