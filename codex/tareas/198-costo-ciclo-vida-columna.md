# 198 · Columna: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-columna/, apps/frava-canal/src/costos/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/198.pruebas.sh`

Lee antes: `codex/tareas/197-*.md` y `codex/revisiones/{196,197}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usa `apps/frava-zapata/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Columna `App.js`, `metro.config.js`, `src/ui/{menu,datos,datosAxiales,PanelColumna}.js`, `src/ui/pantallas/*.js`, `src/draw/{acerosColumna,materialesAxial,documentoColumna}.js`, `tools/{casos,memorias}_columna.js`, `tools/validar_costos_columna.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare columnas de hormigón, de acero armada y de madera que cumplan, y elija la de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Si el módulo necesita algo nuevo, agrégalo como opción sin cambiar Pavimento, Muro ni Zapata.

## 2. Obra nueva `costos`, «Comparación económica»

Al final de `MENU`, grupo «Comparación», con su trazo. Se comporta como en Zapata: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. El lector de Excel necesita `fflate`: resuélvelo en `metro.config.js` como en Zapata o Muro.

### Transferencia

«Verificar una columna», «Columna de acero armada» y «Columna de madera» llevan «Llevar a la comparación económica», con el mismo comportamiento que en Zapata. Diagrama, Esbeltez y Transversal no transfieren. Diagrama dice «El costo se compara desde Verificar una columna, donde se conocen las cargas.»

El origen es la **forma**, para que se puedan comparar entre sí un cajón y cuatro angulares:

| Origen | Nombre |
|---|---|
| `hormigon-rectangular`, `hormigon-circular` | Hormigón rectangular, Hormigón circular |
| `cuatro-angulares`, `dos-canales`, `cajon`, `i-soldada` | Los nombres de `formas` |
| `madera` | Madera |

Cantidades **por columna**, con la altura escrita en «Datos de la obra» (H, m), en este orden:

| Familia | Partidas |
|---|---|
| Hormigón | Hormigón f′c (m³): área bruta·H. Acero de refuerzo fy (kg): total de la planilla de aceros. Encofrado (m²): perímetro de la sección·H |
| Acero | Acero estructural Fy (kg): total de la planilla de materiales |
| Madera | Madera del grupo (m³): área·H |

- Los precios quedan vacíos.
- Saca de `acerosCsv` la suma a una función que usen los dos, y toma el total de acero estructural de la misma cuenta de `filasMateriales`, sin leer texto redondeado. Los CSV no cambian.
- `cumple` del hormigón es el **veredicto global que se ve en pantalla**: incluye que la separación de estribos escrita no pase la máxima. Sácalo de `CalculoColumna.js` a una función que usen la pantalla y la transferencia. En acero y madera es `resultado.cumple`.
- Si la planilla no se puede hacer (por ejemplo, pared esbelta), esa cantidad queda vacía. Con la altura vacía o inválida, el botón queda deshabilitado.
- `condiciones`: `altura` (m); `Pu` (hormigón y acero); `Mux`, `Muy`, `Vux`, `Vuy` en valor absoluto, 0 si no se escribieron, y 0 en acero y madera porque se verifican solo a carga axial. Nombres del aviso: «Altura», «Carga axial Pu», «Momento Mux», «Momento Muy», «Cortante Vux», «Cortante Vuy». Recomendación: «Compara columnas que resuelvan las mismas cargas y la misma altura.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son por columna y no incluyen empalmes ni ganchos del refuerzo, placas de base ni extremas, anclajes, uniones, pintura, protección contra el fuego ni cimentación. Agrégalos como partidas si cambian entre alternativas.»
- Con hormigón: «Verificar una columna no amplifica los momentos por esbeltez. Compruébala en Esbeltez y usa el momento amplificado.»
- Con acero o madera: «Las columnas de acero y de madera se verifican solo a carga axial.»
- Con madera junto a hormigón o acero: «La madera se verifica con carga de servicio y las demás con carga mayorada. Confirma que provienen de las mismas cargas.»

### Memoria, CSV y Excel

Como en Zapata, con el código y el pie de Columna, y «por columna» en los datos. Sin referencias a zapatas, muros ni pavimentos, salvo el título de la publicación de la FHWA. La recomendación final habla de recubrimiento y curado, corrosión y mantenimiento de la pintura, humedad e insectos en la madera, y protección contra el fuego, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_columna.js`: tipos `costos` y `costos-diseno`. Este último recibe `{ tipo, datos, altura, separacionEstribos }` con `tipo` = `verificar`, `acero-armada` o `madera` y `datos` como los del formulario, y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`).
- `tools/memorias_columna.js`: `costos-fhwa` y `costos-disenos` (al menos hormigón rectangular, cajón y madera, con «Precios ficticios para probar el cálculo» como fuente).
- Pruebas propias en `apps/frava-columna/test/`: los siete orígenes, una separación de estribos excesiva que no cumple, pared esbelta con cantidad vacía, repetir la transferencia sin perder precios, dos formas de acero a la vez, condiciones distintas y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; cambiar los motores de Columna; peso de placas, soldaduras o pernos; las demás apps; `web/`; `.github/`.
