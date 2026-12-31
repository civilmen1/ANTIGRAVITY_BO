# 199 · Viga: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-viga/, apps/frava-canal/src/costos/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/199.pruebas.sh`

Lee antes: `codex/tareas/198-*.md` y `codex/revisiones/{196,197,198}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usa `apps/frava-columna/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Viga `App.js`, `metro.config.js`, `src/ui/{menu,datos,PanelViga}.js`, `src/ui/pantallas/{Alternativas,Plano,FlexionT,Sismica}.js`, `src/draw/{acerosViga,memoriaAlternativas}.js`, `src/calc/{alternativas,flexionT,cortante}.js`, `tools/{casos,memorias}_viga.js`, `tools/validar_costos_viga.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista lleve varias secciones y hormigones que cumplan, para la misma luz y cargas, y elija la viga de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Lo nuevo que necesite el módulo va como opción, sin cambiar Pavimento, Muro, Zapata ni Columna.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo «Vigas», al final del menú, con su trazo. Se comporta como en Columna: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las dos alternativas vacías se llaman «Alternativa 1» y «Alternativa 2». `fflate` se resuelve en `metro.config.js` como en Columna.

### Transferencia

Aquí el origen no es una lista fija: cada sección con su hormigón es una alternativa distinta, para poder comparar, por ejemplo, 300 × 800 con 400 × 700.

| Desde | Qué lleva | Origen |
|---|---|---|
| «Alternativas hasta 15 m» | Una casilla en cada tarjeta que cumple y un botón «Llevar las elegidas a la comparación económica», que lleva todas de una vez | `alternativas-…` |
| «Plano de la viga» | «Llevar a la comparación económica», con la sección, el armado y los estribos de la lámina | `plano-…` |

- El origen termina con la forma, las medidas y f′c, de modo que la misma sección se actualice conservando sus precios y otra sección se agregue.
- Nombre: `f′c 21 MPa · 300 × 800`, y `f′c 21 MPa · T 300 × 800` (T, L o «T aislada») con ala. Dos alternativas no pueden quedar con el mismo nombre.
- Caben seis alternativas. Si las elegidas no caben, se avisa como en las otras apps y no se lleva ninguna.
- «Desde …» dice «Alternativas hasta 15 m» o «Plano de la viga».
- «Viga de pórtico sísmico», Flexión, Cortante y las flechas no transfieren.

Cantidades **por viga de luz L**, en este orden:

| Partida | Cantidad |
|---|---|
| Hormigón f′c (m³) | bw·h·L. En T aislada, [bw·h + (bf − bw)·hf]·L con el bf de los datos |
| Acero de refuerzo fy (kg) | Total de la planilla de aceros de `acerosVigaCsv`: longitudinal, estribos y piel |
| Encofrado (m²) | Rectangular (b + 2h)·L. T: [bw + 2(h − hf)]·L. L: [bw + (h − hf) + h]·L. T aislada: (bf + 2h)·L |

- El acero de una fila de Alternativas sale de los mismos pasos que el plano: `flexionT` con las barras de la fila, `cortanteAlma` con el Vu de la fila, dos ramas y fyt = fy, y `armadoViga`. Saca `calcularPlano` de la pantalla a un archivo sin React para que lo usen los dos.
- Saca de la planilla la suma del acero a una función que usen los dos. El CSV no cambia.
- `cumple`: en Alternativas, la fila cumple y el cortante cumple; en Plano, flexión y cortante cumplen. Si la planilla no se puede hacer, la cantidad de acero queda vacía.
- `condiciones`: `L`; en Alternativas además `apoyos` (2 en simple, 1 en voladizo), `wD` y `wL`; en Plano además `Mu` y `Vu`. Nombres: «Luz L», «Apoyos», «Carga muerta wD», «Carga viva wL», «Momento Mu», «Cortante Vu». Recomendación: «Compara vigas de la misma luz y con las mismas cargas. El peso propio puede cambiar Mu y Vu entre secciones.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son por viga de un tramo y no incluyen anclajes, empalmes, ganchos ni apuntalamiento. Agrégalos como partidas si cambian entre alternativas.»
- Con Alternativas: «El acero de Alternativas incluye estribos de dos ramas con fyt = fy, separados por el cortante del apoyo en toda la luz.»
- Con Plano: «Plano de la viga no verifica la flecha. Compruébala en Flecha.»
- Con T o L: «En secciones T y L se cuenta el alma con la altura total. El resto de la losa no se incluye.»

### Memoria, CSV y Excel

Como en Columna, con el código y el pie de Viga, y «por viga» en los datos. Sin referencias a otras apps, salvo el título de la publicación de la FHWA. La recomendación final habla de recubrimiento y curado, control de la fisuración y las flechas en servicio, y retiro de puntales, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_viga.js`: tipos `costos` y `costos-diseno`. Este último recibe `{ desde: 'alternativas', datos, fila }`, con `datos` como el formulario (`compararSecciones`) y `fila` el índice en `resultado.filas`, o `{ desde: 'plano', datos }`, con `datos` como el formulario del plano (con `forma` cuando viene de Flexión en T). Devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`). Una fila que no cumple da `ok: false`.
- `tools/memorias_viga.js`: `costos-fhwa` y `costos-disenos` (al menos dos filas de Alternativas y un plano de la misma luz, con «Precios ficticios para probar el cálculo» como fuente).
- Pruebas propias en `apps/frava-viga/test/`: las cuatro formas, llevar varias filas a la vez, repetir una sin perder precios, más de seis, nombres sin repetir, cortante que no cumple, condiciones distintas y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; cambiar los motores de Viga; estribos variables a lo largo de la luz; las demás apps; `web/`; `.github/`.
