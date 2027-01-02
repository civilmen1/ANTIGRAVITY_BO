# 201 · Canal: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-canal/ (menos `tools/validar_*.py` y `backend-hf/`)
Pruebas: `codex/tareas/201.pruebas.sh`

Lee antes: `codex/tareas/200-*.md` y `codex/revisiones/{198,199,200}.md`, el módulo `src/costos/`, cómo lo usan `apps/frava-viga/` y `apps/frava-losa/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Canal `App.js`, `src/config.js`, `src/ui/{menu,formulario,Inicio}.js`, `src/calc/{canal,revestimientos}.js`, `src/draw/{memoria,disenoCanal}.js`, `tools/validar_costos_canal.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare revestimientos y secciones de canal para el mismo caudal y la misma pendiente, y elija el de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Lo nuevo que necesite el módulo va como opción, sin cambiar las otras apps, que lo importan desde aquí.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo «Conducción», al final de ese grupo, con su trazo. Se comporta como en Viga y Losa: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las dos alternativas vacías se llaman «Alternativa 1» y «Alternativa 2».

Canal no usa `Armazon`: conecta `useCostos` en su propio `App.js`. La app todavía no tiene `metro.config.js`: agrégalo como en Viga, con las carpetas vecinas que uses y `fflate` de `apps/frava-agua/node_modules`.

### Transferencia

Botón «Llevar a la comparación económica» en la herramienta Canal, junto al cómputo de revestimiento y excavación, activo cuando `r.ok`. Las otras obras no llevan botón.

- **Origen:** `canal-` y las decisiones del proyectista: sección, revestimiento, variante de Manning (mampostería) o suelo y condiciones (tierra), talud, espesor, criterio de bordo libre, modo y, en modo fijo, el ancho, diámetro o parábola. El caudal, la pendiente, la longitud y las medidas que calcula la app no entran. Así, el mismo canal con otro caudal se actualiza conservando sus precios, y otro revestimiento se agrega.
- **Nombre:** `Concreto 7.5 cm · trapezoidal · z 1`, `Geomembrana HDPE · triangular · z 1.5`, `Tierra (sin revestir) · trapezoidal · z 1`. El espesor solo si se escribe, el talud solo si la sección lo usa. Si dos alternativas distintas tienen el mismo nombre, el módulo agrega el número.
- **`cumple`:** `r.cumple`, todas las verificaciones, también el talud mínimo.
- **`condiciones`:** `caudal` (m³/s) y `pendiente` (en ‰). Nombres: «Caudal» y «Pendiente».

Cantidades **por metro de canal**, las mismas del motor:

| Partida | Cantidad | Unidad |
|---|---|---|
| Revestimiento: nombre del material, con el espesor si va en m³ | `cantidadRevestimientoPorM` | la de `unidadRevestimiento` |
| Excavación | `excavacionPorM` | m³ |

El canal de tierra lleva solo la excavación.

Recomendación: «Compara canales con el mismo caudal y la misma pendiente.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son por metro de canal y aproximadas. La excavación llega hasta la altura del muro y no incluye relleno, perfilado ni transporte. El revestimiento no incluye juntas, encofrado, refuerzo ni drenes. Agrégalos como partidas si cambian entre alternativas.»
- Con geomembrana: «La geomembrana incluye 0.50 m de anclaje por lado. Agrega la cubierta de suelo como partida.»
- Con más de un revestimiento distinto: «Cada revestimiento pierde distinta cantidad de agua. Calcula las pérdidas en Pérdidas por infiltración y agrega su valor al mantenimiento anual.»

### Memoria, CSV y Excel

Como en Viga y Losa, con el código y el pie de Canal, y «por metro de canal» en los datos. Sin referencias a otras apps, salvo el título de la publicación de la FHWA. La recomendación final habla de juntas y drenaje del revestimiento, control de vegetación y sedimentos, y reparación de grietas, roturas o erosión, sin cifras.

## 3. Política de privacidad

`PRIVACIDAD_URL` en `src/config.js` pasa a `https://apps.frava.tech/privacidad/`. No cambies lo que se envía ni `LEADS_URL`.

## 4. Herramientas y pruebas

- `tools/casos_canal.js`, nuevo, con la misma forma que los de las otras apps (`node tools/casos_canal.js entrada.json salida.json`): tipos `canal` (`calcularCanal`), `costos` y `costos-diseno`. Este último recibe los datos del formulario y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`).
- `tools/memorias_canal.js`, nuevo: `costos-fhwa` y `costos-disenos` (concreto, mampostería, geomembrana y tierra, con «Precios ficticios para probar el cálculo» como fuente), en `tools/salida/memorias_canal/`.
- Pruebas propias en `test/`: cada revestimiento y sección, el mismo canal con otro caudal conserva los precios, condiciones distintas, los avisos y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; costear el agua perdida; cambiar los motores, láminas o memorias de Canal; las demás apps; `web/`; `.github/`.
