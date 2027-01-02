# 213 · Losa: refuerzo de las esquinas exteriores del panel
Agente: codex
Archivos: apps/frava-losa/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/213.pruebas.sh`

Lee antes: `codex/fuentes/losa-esquinas.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12), `tools/validar_esquinas_losa.js`, `apps/frava-losa/tools/validar_losa.py` (`esquinas`), `validar_planos_losa.py` (`piezas_esquina`), `validar_costos_losa.py` (`esperado`) y en Losa `src/calc/panel.js`, `src/draw/{memoriaPanel,desarrolloLosa,planosLosa,acerosLosa,vistasLosa,graficasLosa,documentoLosa}.js`, `src/ui/pantallas/{Panel,Plano}.js`, `src/ui/datosCostos.js`.

## 1. Objetivo

La norma exige refuerzo arriba y abajo en las esquinas exteriores de un panel apoyado en vigas o muros. La app hoy no lo calcula. Desde esta tarea lo calcula, lo dibuja y lo cuenta en los casos de borde 1, 4, 6 y 7. En los otros cinco, ningún número, memoria ni lámina cambia.

## 2. Cálculo

Solo cambia `src/calc/panel.js` y, si hace falta un texto, `notas.js`. La prueba compara la huella de los demás. Reutiliza `armarFranja` y `momentoNominal`.

`resultado.esquinas`: `null` o

- `cuales`: lista con `'NE'`, `'SE'`, `'SO'`, `'NO'`; `lado` en m; `M` en kN·m/m; `cumple`.
- `superiorA`, `superiorB`: lo que devuelve `armarFranja`. A es paralela a la luz corta y B a la larga.
- `inferiorA`, `inferiorB`: `{M, d, AsReq, As, AsPanel, AsAdicional, sCalculo, s, AsProvisto, et, phiMn, cumple}`. `s` es `null` cuando no hace falta acero adicional; `AsProvisto` es la suma.

`resultado.cumple` incluye `esquinas.cumple`. Un aviso por capa que no cumpla, con lo que hay que cambiar. Una nota dice qué esquinas llevan refuerzo y que los anclajes de C.13.3.3 y C.13.3.4 los detalla el calculista.

## 3. Documentos y pantalla

Nombres de las capas en todas partes: `Esquina superior corta`, `Esquina superior larga`, `Esquina inferior corta`, `Esquina inferior larga`. Corta y larga es la luz a la que la barra es paralela.

- **Memoria.** En Resultados, `Momento de esquina` y `Lado del refuerzo de esquina`, y la separación de cada capa (las de abajo que no la necesitan dicen que bastan las barras del panel). Un control de momento por capa. Desarrollo numérico completo: `M`, `lado`, y por capa acero requerido, el del panel, el adicional, separación, `φMn` y `εt`. Citas: C.13.3.6, C.13.3.6.1, C.13.3.6.3 y C.13.3.6.4, p. 264. Una figura en planta con las esquinas reforzadas y el lado acotado, y la aclaración de que la norma también admite barras diagonales.
- **Lámina y DXF.** En la planta, en cada esquina, al menos una barra en cada dirección de largo `lado`, que nace en la esquina, y el lado acotado una vez. Rótulo por capa que lleve barras: `Esquina superior corta: Ø10 c/270 mm`. Un detalle de la esquina si en la planta no se lee bien. La isométrica incluye las barras de esquina. Nada se monta ni se sale del marco; revisa casos 1 y 4, con 3 × 6 m y 5 × 5 m.
- **Planilla y CSV.** Una fila por capa que lleve barras, con las piezas de todas las esquinas. Van en `modelo.refuerzo`; `modelo.barras` no cambia.
- **Costos.** El acero por m² suma estas barras.
- **Pantalla.** Resultado de las esquinas en la sección del panel. Gráfica de flexión con las cuatro capas cuando existan. Sin datos nuevos que llenar.
- Dos decimales como máximo en todo resultado.

## 4. Pruebas

`test/`: los cinco casos sin esquinas dan `null` y conservan su resultado; las esquinas de 1, 4, 6 y 7; los dos ejemplos de la ficha; abajo nunca se pide acero si el panel ya da el requerido; más carga nunca baja `M`; con cuatro esquinas la planilla trae cuatro veces las piezas de una; un panel que solo falla en la esquina no cumple y avisa.

Si una prueba o una figura existente de los casos 1, 4, 6 o 7 cambia por este refuerzo, actualízala y dilo en la entrega.

## Fuera de alcance

Barras diagonales, ganchos y anclajes, las demás losas, otras apps, `web/`. Sin dependencias nuevas.
