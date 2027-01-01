# 211 · Losa: ábaco y descolgado en la losa sin vigas
Agente: codex
Archivos: apps/frava-losa/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/211.pruebas.sh`

Lee antes: `codex/fuentes/losa-abaco.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12), `tools/validar_losa_sin_vigas.js` (`referencia` y el bloque de documentos), `apps/frava-losa/tools/validar_costos_losa.py` (`esperado`) y en Losa `src/calc/{sinVigas,panel,directo}.js`, `src/draw/{planoSinVigas,memoriaSinVigas,desarrolloSinVigas,documentoLosa,graficasLosa,mapasLosa}.js`, `src/ui/`.

## 1. Objetivo

La losa sin vigas solo admite espesor constante. Ahora admite un engrosamiento bajo la losa alrededor de cada columna. Sin él, ningún número, memoria ni lámina cambia.

## 2. Cálculo

Solo cambian `sinVigas.js` y, si hace falta separar el ancho comprimido del ancho de la franja, `panel.js`, sin cambiar sus resultados. La prueba compara la huella de los otros.

Datos nuevos de `calcularSinVigas`: `hAbaco` (mm), `lAbaco1`, `lAbaco2` (m). Sin `hAbaco`, o con 0, no hay ábaco. Cualquier otro valor no positivo, o un lado que falte, es un error que dice qué corregir, igual que cada rechazo de la ficha.

Resultado, con estos nombres:

- `abaco`: `null` o `{califica, qEquivalente}`.
- `direcciones[i]`: `d` sigue siendo el de la losa; con ábaco se añaden `dNeg` y `vuelo` (mm). `cortante.seccion` es `'columna'` o `'bordeAbaco'`.
- `franjas.columna.negInterior` y `negExterior`, si califica: `bordeAbaco {M, As, phiMn, cumple}`, que entra en el `cumple` de la zona.
- `dPunzonamiento` es el canto junto a la columna.
- `columnas[k]` describe el perímetro de la columna y `columnas[k].bordeAbaco` el del ábaco, con la misma forma (`bo, Vu, phiVc, phiVn, vuMax, cumple, transferencias`), sin acero. `uso` y `cumplePunzonamiento` reúnen los dos.

Escribe el perímetro una sola vez y úsalo para los dos. No dupliques `verificarColumna`.

Avisos: si no califica, di qué medida falta para C.13.2.5 y que solo cuenta para el cortante; si falla el perímetro exterior, pide un ábaco más grande o una losa más gruesa; si falla el borde del ábaco a flexión, más acero o un ábaco más grande. La nota «Sin ábacos, capiteles…» pasa a «Sin capiteles…» cuando hay ábaco.

## 3. Pantalla

- Selector «Ábaco»: «Sin ábaco» (inicial) y «Con ábaco». Con él aparecen los tres campos: `Proyección bajo la losa` (80 mm), `Lado del ábaco en 1` (2.2 m) y `Lado del ábaco en 2` (2 m). En `datos.js` la clave es `abaco: 'no' | 'si'`, y con `'no'` `calcular` no pasa las medidas al motor.
- Una línea dice si califica como ábaco o como descolgado.
- Vista 3D, planta, corte y detalle muestran el ábaco. Mapa de punzonamiento y gráfica incluyen el perímetro exterior.
- Costos: el hormigón y el encofrado llevan el ábaco. Nombre «Losa sin vigas con ábaco · h 220» y origen distinto del de la losa sin ábaco, para poder comparar las dos.

## 4. Documentos

- **Memoria.** Datos del ábaco en la entrada. Fila `Ábaco · clase`, con «Ábaco» o «Descolgado para cortante». Un control por columna con el nombre `Columna interior, borde del ábaco` (y `borde 1`, `esquina`…), que da `vu` en MPa. Controles de la sección del borde del ábaco a flexión y de la sección de viga ancha que rige. Desarrollo numérico completo de todo lo nuevo: clasificación, peso repartido, `dNeg`, acero con su ancho comprimido, momento y acero en el borde, las dos secciones de viga ancha y los dos perímetros con su `J`. Citas de la ficha. Quien la lea debe poder rehacer las cuentas.
- **Lámina y DXF.** Planta con el contorno del ábaco en línea de oculto y acotado; corte con su proyección acotada; detalle con las dos secciones críticas; isométrica con el ábaco por debajo de la losa y las columnas desde su cara inferior. Rótulo `Ábaco 80 mm · 2.2 × 2 m`. Con ábaco, las barras largas pasan a `Col 33%` en planilla, rótulos y notas. Nada se monta ni se sale del marco.
- **Planilla y CSV.** Cuentan lo dibujado, como ahora.
- Dos decimales como máximo en todo resultado.

## 5. Pruebas

`test/`: sin ábaco, resultado idéntico al actual; límites justos de C.13.2.5 en las dos medidas; rechazos; girar la losa (intercambiar 1 y 2) da lo mismo; alargar los lados del ábaco no sube `vu` en el borde del ábaco; suma del peso en el punzonamiento interior con todas las luces interiores; pantalla inicial sin cambios y recorrido con ábaco, con descolgado y con un dato vacío.

## Fuera de alcance

Capiteles, estribos y pernos, refuerzo propio del ábaco, las demás losas, otras apps, `web/`. Sin dependencias nuevas.
