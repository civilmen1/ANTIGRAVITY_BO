# 204 · Mezclas: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-mezclas/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/204.pruebas.sh`

Lee antes: `codex/tareas/{201,202,203}-*.md` y `codex/revisiones/{201,202,203}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usan `apps/frava-canal/` (que tampoco usa `Armazon`) y `apps/frava-losa/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Mezclas `App.js`, `metro.config.js`, `src/ui/*.js`, `src/calc/{mezcla,asfalto,durabilidad}.js`, `tools/{casos_mezclas,memorias_mezclas}.js`, `tools/validar_costos_mezclas.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare dosificaciones de hormigón, o mezclas asfálticas, con la misma exigencia y elija la de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Si al módulo compartido le falta algo, dilo en el resumen en lugar de cambiarlo.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo propio «Costos», al final del menú, con su trazo. Se comporta como en Losa y Canal: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las alternativas vacías se llaman «Alternativa 1» y «Alternativa 2». `baseCostos`: «por m³ de mezcla». Mezclas no usa `Armazon`: conecta `useCostos` en su `App.js`. Al volver de la comparación, el formulario conserva lo escrito.

### Transferencia

Botón «Llevar a la comparación económica» en Diseño de la mezcla y en Mezcla asfáltica. En el hormigón se activa si hay dosificación con la regla que decide; en el asfalto, si hay `dosificacion`. La Tabla H-10 a H-35 no lleva botón.

- **Origen:** `hormigon-` u `asfalto-` y las decisiones. Hormigón: regla, ejecución, tamaño máximo, forma de la grava, reducción de agua, aire incorporado, método de la arena, ajuste de grava, cemento mínimo, módulo de finura, tipo y adiciones del cementante, y de cada árido el peso específico y el compactado. Asfalto: criterio, capa y de cada árido el nombre, la proporción y el peso específico. La resistencia, el asentamiento, la exposición, el uso, las humedades, el tránsito, el volumen y el desperdicio no entran.
- **Nombre:** `Hormigón · ACI 318-08 · TMN 19 mm` (la regla como en `nombres` de `resistenciaMedia.js`) y, con aditivo, ` · −10 % de agua` al final. Asfalto: `Asfáltica · rodadura · 4.77 % de asfalto` (capa y `diseno.pb`).
- **`cumple`:** `cumple` del resultado.
- **`condiciones`:** solo números, porque el módulo los compara. Hormigón: `fc` (MPa), `asentamiento` (mm, el mayor del intervalo) y las cuatro clases de exposición `F`, `S`, `P` y `C` con su número (`S2` → 2; sin escribir, 0). Asfalto: `transito` (1 liviano, 2 medio, 3 pesado). Nombres: «Resistencia», «Asentamiento máximo», «Exposición F», «Exposición S», «Exposición P», «Exposición C» y «Tránsito», este con la unidad «(1 liviano, 2 medio, 3 pesado)».

Cantidades **por m³ de mezcla**, en este orden. En el hormigón, multiplicadas por `1 + desperdicio/100`, con los valores de `dosificaciones[regla]`:

| Mezcla | Partida | Cantidad | Unidad |
|---|---|---|---|
| Hormigón | `Cemento (bolsa de 50 kg)` | `cemento/50` | bolsa |
| | `Arena` | `arenaSeca/arena.pesoSuelto` | m³ |
| | `Grava` | `gravaSeca/grava.pesoSuelto` | m³ |
| | `Agua` | `aguaCorregida/1000` | m³ |
| Asfáltica | una por cada elemento de `dosificacion`, con su nombre | `m3/1000`, y por `1 + desperdicio/100` si se escribió | t |

- **Áridos del hormigón:** en volumen suelto seco, igual que los litros por bolsa de la app. Sin peso suelto, el árido va en kg con su peso húmedo (`arenaHumeda`, `gravaHumeda`), y las unidades pueden ser distintas en arena y grava.

Recomendación: «Compara mezclas con la misma exigencia: resistencia, asentamiento, exposición y tránsito.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son por m³ de mezcla y solo de materiales. No incluyen aditivos, mezclado, transporte, colocación, compactación ni curado. Agrégalos como partidas si cambian entre alternativas.»
- Con reducción de agua mayor que cero: «La mezcla usa aditivo reductor de agua. Agrega su costo en «…».» con los nombres.
- Con mezclas asfálticas de criterio distinto: «Las mezclas asfálticas se verificaron con criterios distintos.»
- Con hormigón y asfalto: «Hay mezclas de hormigón y asfálticas. Un m³ de cada una no presta el mismo servicio: compara estructuras completas en Pavimento.»
- Siempre, porque el costo por m³ no muestra la vida útil: «Si una mezcla dura menos, agrega su rehabilitación. El menor costo por m³ no basta para elegir.»

### Memoria, CSV y Excel

Como en Losa, con el código y el pie de Mezclas. Sin referencias a otras apps, salvo el título de la publicación de la FHWA y el aviso de arriba. La recomendación final habla de mezcla de prueba en laboratorio con los materiales de obra, control de humedad de los áridos, curado o compactación, y probetas de control, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_costos_mezclas.js`, nuevo (`entrada.json salida.json`): tipos `costos` y `costos-diseno`. Este recibe `{ tipo: 'hormigon' | 'asfalto', datos }`, con la entrada del motor, y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`).
- `tools/memorias_costos_mezclas.js`, nuevo: `costos-fhwa` y `costos-disenos` (H-21 con tamaño máximo de 19 y de 37.5 mm y con 10 % menos de agua, con «Precios ficticios para probar el cálculo» como fuente), `.html`, `.json` y `.csv` en `tools/salida/memorias_costos_mezclas/`.
- Pruebas propias en `test/`: las tres reglas, con y sin peso suelto, desperdicio, aditivo, asfalto con varios áridos, la misma mezcla con otra resistencia conserva los precios, condiciones distintas, los avisos y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; estimar la vida útil según la mezcla; cambiar los motores, mapas o memorias de diseño; las demás apps; `web/`; `.github/`.
