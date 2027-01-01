# 210 · Zapata: unión a tracción y punzonamiento con momento
Agente: codex
Archivos: apps/frava-zapata/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/210.pruebas.sh`

Lee antes: `codex/fuentes/union-traccion.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12), `apps/frava-zapata/tools/validar_zapata.py` (`flexion_columna`, `union_momento`, `punzonamiento_momento`, `demandas_suelo`, `comparar_union`) y `validar_zapata_v2.py` (`cabezal`); en Zapata `src/calc/{union,zapata,cabezal,dimensionar}.js`, `src/draw/{memoriaUnion,memoriaZapata,memoriaCabezal,documentoZapata,acerosZapata,planosZapata}.js`, `src/ui/`, `tools/`; en Columna `src/calc/seccion.js` (`crearSeccion`) y en Losa de cimentación `src/calc/losaCimentacion.js` (perímetro con momento), los dos de solo lectura.

## 1. Objetivo

Hoy, si el momento de la columna produce tracción en la base, la app avisa que no calcula ese refuerzo. Ahora lo calcula, en `verificar`, `dimensionar` y `cabezal`. También comprueba el punzonamiento con el momento que se transmite. Todo lo demás queda igual.

## 2. Cálculo

Archivo nuevo `src/calc/unionMomento.js`. Solo pueden cambiar además `union.js`, `zapata.js`, `cabezal.js` y `dimensionar.js`; la prueba compara la huella de los otros.

Datos nuevos, opcionales: `recubrimientoColumna` 40 y `estriboColumna` 10 mm. Solo se validan y se usan cuando hay tracción. Error si las barras no caben en la columna.

Resultado, con estos nombres:

- `punzonamientoMomento {Vu, Mx, My, vu, phivc, cumple}` (MPa), siempre.
- `unionMomento`: `null` sin tracción. Con tracción: `diametro, ldh, disponibleGancho, ldc, disponible, traslapo, barras, cumple` y, si hay arreglo que cumple, `nx, ny, As, combinacion, Pu, Mux, Muy, phiMnx, phiMny, uso`. Si ninguno cumple, `barras: null`.
- `cumpleUnion`, que entra en `cumple`.
- `pasadores` sigue dando los mínimos a compresión.

`φMn` sale de `crearSeccion` de Columna con una bisección sobre `punto(c).phiPn`; no escribas otra sección. Si el perímetro con momento de la losa de cimentación se puede usar sin tocar ese archivo, úsalo.

`dimensionar`: el tanteo sube `h` por `punzonamientoMomento`, `ldh` y `ldc`. El número de barras no depende de `h` y no entra en el tanteo.

Avisos: desaparece «La app no calcula ese refuerzo» en estas tres herramientas. En su lugar, cada incumplimiento dice qué cambiar: si no hay arreglo, aumentar la columna o el diámetro; si no entra el gancho, aumentar `h` o reducir el diámetro; si falla el punzonamiento con momento, aumentar `h`. Una nota dice que la columna debe llevar al menos estas barras y que se diseña en FRAVA Columna. La zapata corrida conserva su aviso.

## 3. Pantalla

- Con los datos iniciales, sin momentos, la pantalla no cambia nada.
- Con momentos aparece la fila `Punzonamiento con momento`.
- Con tracción aparecen los dos datos de la columna y un grupo «Unión con la columna»: barras, arreglo por cara, aprovechamiento, gancho y traslapo.
- El 3D muestra las barras con su arreglo real.

## 4. Documentos

- **Memoria.** Con momentos: filas `Punzonamiento con momento: vu` y `Punzonamiento con momento: φvc` (MPa, 2 decimales) y su desarrollo numérico (`V`, `M`, `J`, `γv`). Con tracción: filas `Barras de la unión`, `Aprovechamiento de la unión`, `Traslapo a tracción`, `Gancho en la zapata: ldh`. Desarrollo: núcleo, arreglo, separación, profundidad del eje neutro, fuerza y momento de cada capa, φ, aprovechamiento de las dos combinaciones, ld, clase B, ldh y disponible. Quien la lea debe poder rehacer `φMn` a mano. Citas: C.15.8.1.3, C.12.17.2, C.12.15.1, C.12.5, C.10.2, C.9.3.2, C.10.9.1, C.7.6.3, C.11.11.7.2, C.13.5.3.2. Si no hay arreglo que cumpla, las filas sin valor llevan «—».
- **Lámina y DXF.** Con tracción, las barras se dibujan en planta, corte, isométrica y detalle con su arreglo, traslapo y gancho. Rótulo de la unión: `N ØD`, `nx por cara X`, `ny por cara Y`, traslapo. Sección de la columna con sus barras y estribo, acotada, si cabe sin montar nada. Fuera la nota que manda diseñar la unión aparte. Si no hay arreglo que cumpla, la nota dice qué cambiar.
- **Planilla.** La posición `Pasadores` toma la cantidad y el traslapo de la unión. El largo sigue la regla actual. Costos la hereda.
- Dos decimales como máximo en todo resultado.

## 5. Herramientas y pruebas

- `tools/memorias_zapata.js`, tres casos:
  - `zapata-union`: `verificar` inicial con B 3, L 3, h 0.6, PD 400, PL 150, MxD 50, MxL 20, MyD 40, MyL 20.
  - `zapata-union-no-cumple`: `verificar` inicial con B 3, L 2.6, h 0.6, cx 0.25, cy 0.25, PD 250, PL 100, MxD 90, MxL 40.
  - `cabezal-union`: `cabezal` inicial con PD 700, PL 350, MxD 150, MxL 100, diametroPasador 25.
- `test/`: los tres contrastes de `φMn` de la ficha; sin momento `vu = Vu/(bo·d)`; signo del momento indiferente; simetría al girar la zapata; momento que se reparte entre pilotes de dentro y de fuera; límite del núcleo justo en 1/6; planilla igual al dibujo; pantalla inicial sin cambios; recorrido con tracción y con arreglo imposible.

## Fuera de alcance

Zapata corrida, combinada, medianera, losa de cimentación, sismo, fuerza horizontal en la junta, otras apps, `web/`. Sin dependencias nuevas.
