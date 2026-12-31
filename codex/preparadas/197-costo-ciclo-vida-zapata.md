# 197 · Zapata: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-zapata/, apps/frava-canal/src/costos/, apps/frava-muro/src/ui/configCostos.js (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/197.pruebas.sh`

Lee antes: `codex/tareas/196-*.md` y `codex/revisiones/196.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usa `apps/frava-muro/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Zapata `App.js`, `src/ui/{menu,datos,PanelZapata}.js`, `src/ui/pantallas/{CalculoZapata,Combinada,Cabezal,Pilote}.js`, `src/draw/{acerosZapata,documentoZapata}.js`, `tools/{casos,memorias}_zapata.js`, `tools/validar_costos_zapata.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare una zapata aislada, una dimensionada, una combinada y un cabezal de pilotes que cumplan, y elija la de menor costo total en valor presente. Usa el módulo común con una configuración propia; no copies código. Lo que se repita entre `apps/frava-muro/src/ui/configCostos.js` y el de Zapata (por ejemplo, el aviso de condiciones) pásalo al módulo común sin cambiar los textos de Muro; para eso puedes tocar ese archivo. Si el módulo necesita algo nuevo, agrégalo como opción sin cambiar Pavimento ni Muro.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo «Cimentaciones», al final del menú, con su trazo. Se comporta como en Muro: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido.

### Transferencia

Verificar, Dimensionar, Combinada y Cabezal llevan «Llevar a la comparación económica», con el mismo comportamiento que en Muro. Pilote no transfiere: dice «El costo de los pilotes se compara desde Cabezal de pilotes.»

Cantidades **por cimentación completa**, en este orden:

| Origen (nombre) | Partidas |
|---|---|
| `verificar` (Zapata aislada), `dimensionar` (Zapata dimensionada), `combinada` (Zapata combinada) | Hormigón (m³): B·L·h. Acero de refuerzo (kg): total de la planilla de aceros. Encofrado (m²): 2·(B + L)·h. Excavación (m³): B·L·Df, volumen neto |
| `cabezal` (Cabezal de pilotes) | Las tres primeras iguales. Excavación (m³) con la cantidad **vacía**: el cabezal no conoce su profundidad. Pilotes (und): nx·ny, con el diámetro en el concepto y la nota «El precio incluye el pilote completo con su longitud» |

- La partida de hormigón lleva f′c y la del acero fy. Los precios quedan vacíos.
- Saca de `acerosZapataCsv` la suma del acero a una función que usen los dos. El CSV no cambia.
- Repetir la transferencia no borra una cantidad escrita a mano cuando el diseño la trae vacía.
- Si el armado no se resuelve, la cantidad de acero queda vacía.
- `cumple` es el veredicto global de la herramienta.
- `condiciones`: `columnas` (2 en la combinada, 1 en las demás), `PD` y `PL` (suma de las dos columnas en la combinada), `Mx` = MxD + MxL y `My` = MyD + MyL (no van en la combinada). Si difieren hay un aviso como en Muro, con todas las que cambian, con los nombres «Columnas», «Carga muerta», «Carga viva», «Momento Mx» y «Momento My». Solo se comparan las condiciones que las dos alternativas conocen. El suelo no entra: el estudio geotécnico da valores distintos para zapatas y pilotes.
- Aviso fijo con partidas transferidas: «Las cantidades son por cimentación. La excavación es el volumen neto, sin sobreancho ni taludes, y no se incluyen relleno, solera, agotamiento de agua ni ensayos de pilotes. Agrégalos como partidas si cambian entre alternativas.»
- Con una combinada, además: «El acero de la combinada no incluye el transversal fuera de las franjas.»

### Memoria, CSV y Excel

Como en Muro, con el código y el pie de Zapata, y «por cimentación» en los datos. Sin referencias a muros ni pavimentos, salvo el título de la publicación de la FHWA. La recomendación final habla de verificar el suelo de fundación en obra, el agua, el recubrimiento, los asentamientos y los ensayos de pilotes, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_zapata.js`: tipos `costos` y `costos-diseno` (`{ origen, datos }`), como en Muro.
- `tools/memorias_zapata.js`: `costos-fhwa` y `costos-disenos` (al menos zapata aislada y cabezal, con cantidades completas y «Precios ficticios para probar el cálculo» como fuente).
- Pruebas propias en `apps/frava-zapata/test/`: los cuatro orígenes, una alternativa que no cumple, repetir la transferencia sin perder precios ni la excavación escrita a mano, condiciones distintas y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; cambiar los motores de Zapata; costo del pilote por estratos; relleno; las demás apps; `web/`.
