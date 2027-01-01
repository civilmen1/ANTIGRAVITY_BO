# 212 · Losa: estribos de punzonamiento en la losa sin vigas
Agente: codex
Archivos: apps/frava-losa/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/212.pruebas.sh`

Lee antes: `codex/fuentes/losa-estribos.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12), `tools/validar_estribos_losa.js`, `apps/frava-losa/tools/validar_costos_losa.py` (`esperado`) y en Losa `src/calc/sinVigas.js`, `src/draw/{planoSinVigas,memoriaSinVigas,desarrolloSinVigas,acerosLosa,planosLosa,documentoLosa,graficasLosa,mapasLosa}.js`, `src/ui/`.

## 1. Objetivo

Cuando la losa sin vigas no pasa por punzonamiento, la app pide más espesor, más columna o un ábaco. Ahora también puede reforzar el apoyo con estribos. Sin ellos, ningún número, memoria ni lámina cambia.

## 2. Cálculo

Archivo nuevo `src/calc/estribosSinVigas.js`; de los existentes solo cambia `sinVigas.js`. La prueba compara la huella de los otros.

Datos nuevos de `calcularSinVigas`: `diametroEstribo`, `fyEstribo`, `ramasEstribo`, `separacionRamas`, `sEstribo`. Sin ninguno, no hay estribos. Si llega uno, hacen falta los cinco. Cada rechazo de la ficha dice qué dato corregir y a qué valor.

Resultado, con estos nombres:

- `estribos`: `null` o `{recubrimientoBarras}`.
- `columnas[k].estribos`: `null` si no los necesita o es de esquina; si no, `{brazos, phiVc, phiVs, phiVn, filas, alcance, exterior, cumple}`. Los tres `phi` son esfuerzos en MPa y `alcance` va en mm.
- `exterior`: `{bo, area, Vu, phiVn, vuMax, cumple, transferencias: [{direccion, M, gammaV, J, vu}]}`, con `area` en m².
- Los demás campos de la columna siguen siendo los de la sección sin estribos. `uso` y `cumple` de la columna, y `uso`, `cumplePunzonamiento` y `cumple` globales, toman los de los estribos donde los hay.

Avisos: qué columnas los llevan o que ninguna los necesita; si falla junto a la columna, más ramas, mayor diámetro o filas más juntas, o más losa si manda el tope de 0.5·√f'c; si falla fuera, losa más gruesa o columna mayor; en la esquina, que los estribos no la cubren; y el de `h < 250 mm`. La nota de limitaciones deja de decir que no hay refuerzo de cortante cuando lo hay.

## 3. Pantalla

- Selector «Estribos en las columnas»: «Sin estribos» (inicial) y «Con estribos», visible solo sin ábaco; con ábaco no se pasa nada al motor. Campos: diámetro (10 mm), fy (420 MPa), ramas por fila (4), separación entre ramas (120 mm) y separación entre filas (80 mm). Clave en `datos.js`: `estribos: 'no' | 'si'`.
- Resultado por columna: lleva o no, `Ø10 c/80 · 4 ramas · 6 filas`, `vu` y `φvn` en las dos secciones.
- Mapa y gráfica de punzonamiento usan la resistencia con estribos y la sección de fuera.
- Costos: suman el acero de estribos y portaestribos con el reparto de la ficha. Nombre «Losa sin vigas con estribos · h 220» y origen distinto, solo si alguna columna los lleva.

## 4. Documentos

- **Memoria.** Datos de los estribos en la entrada. Dos controles por columna reforzada, `Columna interior, con estribos` y `Columna interior, fuera de los estribos`, con `vu` en MPa. Desarrollo numérico completo: límites, `Av`, `φvc`, `φvs`, `φvn`, filas, vértices de la línea exterior, `bo`, área, `Vu`, centroide, `J`, `γv` y `vu`. Citas de la ficha. Quien la lea debe poder rehacer las cuentas. Una figura con los brazos y las dos secciones críticas.
- **Lámina y DXF.** Planta con los brazos en cada columna que los lleva; detalle con los estribos, las ramas y las dos secciones, acotados (primera fila, separación, alcance, ancho entre ramas); corte con las filas y los ganchos; isométrica con los estribos. Rótulo `Ø10 c/80 · 4 ramas · 6 filas` por tipo de columna reforzada. Nada se monta ni se sale del marco.
- **Planilla y CSV.** Filas que empiezan por `Estribo` y `Portaestribo`, con su diámetro y el juego completo de las cuatro columnas dibujadas. Las demás filas no cambian de forma.
- Dos decimales como máximo en todo resultado.

## 5. Pruebas

`test/`: sin estribos, resultado idéntico al actual; límites justos (`d/2`, `2d`, `16·Ø`, 150 mm); una columna que pasa sola no los lleva; juntar las filas o añadir ramas nunca baja `φvn`; `φvn` nunca supera el tope; una fila más nunca sube `vu` fuera en una columna interior; girar la losa da lo mismo; pantalla inicial sin cambios y recorrido con estribos, con dato vacío y cambiando a ábaco.

## Fuera de alcance

Pernos con cabeza, ábaco con estribos, estribos en esquina, las demás losas, otras apps, `web/`. Sin dependencias nuevas.
