# 221 · Columna: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-columna/ (menos `src/calc/` y `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js, apps/frava-muro/src/draw/desarrolloArmado.js
Pruebas: `codex/tareas/221.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_columna.js`, `apps/frava-canal/src/draw/{numero,cuantias}.js`, `apps/frava-viga/src/draw/cuantiasViga.js`, `apps/frava-viga/src/ui/pantallas/FlexionT.js` (formulario en cm con el diseño en mm), y en Columna todo `src/draw/`, `src/calc/{verificar,cortante,sismo,transversal,detalle,seccion}.js`, `src/ui/datos.js`, `src/ui/configCostos.js`, `src/ui/datosCostos.js` y `src/ui/pantallas/*.js`.

## 1. Objetivo

Lo mismo que Losa, Viga, Zapata y Muro (217 a 220), ahora en las columnas de hormigón. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`. Madera y acero no llevan cuantía; el paso de la celosía sigue en mm porque no es una separación de barras.

Lo que muestran las otras apps no cambia.

## 2. Cuantías

Controles de detalle en %, con el rótulo `Cuantía mínima · <nombre> · <cita>` y `Cuantía máxima · <nombre> · <cita>`.

| Nombre | Cuándo | Cita | Cuantía y límite |
|---|---|---|---|
| `longitudinal` | siempre, mínima y máxima | C.10.9.1 | Ast/Ag; 1 % y `cuantiaMax` |
| `longitudinal, sismo` | DMO y DES, mínima y máxima | C.21.3.5.2 o C.21.6.3.1 | Ast/Ag; 1 % y 4 % |
| `estribos por cortante X`, `… Y`, `… resultante` (circular) | solo si el cortante los exige (`s` no nulo) | C.11.4.6.3 | Av/(bw·s), con s de obra; máx(0.062·√fc; 0.35)/mín(fyt; 420) |
| los mismos con ` en Lo` | DES con Vc = 0 en Lo | C.11.4.6.3 | igual, con el paso de Lo |
| `confinamiento X`, `confinamiento Y` | DMO y DES, rectangular | C.21.3.5.7 o C.21.6.4.4 | Ash/(bc·s) con el paso de Lo; F·fc/ft, con la F que ya calcula el motor |
| `confinamiento` | DMO y DES, circular | C.21.3.5.5 o C.21.6.4.4 | 4·At·(Dc − dt)/(Dc²·s); la F volumétrica |
| `espiral` | Refuerzo transversal; y Verificar sin sismo cuando hay cortante | C.10.9.3 | ρs; 0.45·(Ag/Ach − 1)·fc/mín(fyt; 700) |

- Paso de Lo: el menor entre el de obra y el confinado; en espiral, el de obra. Sin paso positivo no hay fila.
- bw = b para X y h para Y; D en circular.
- Sustituyen a `Cuantía · C.10.9.1`, `Cuantía mínima/máxima · C.21…` y `Cuantía · C.10.9.3`, que iban en fracción o con tres decimales.
- **El motor no revisa todas.** Si una no cumple, el estado general, el resumen, la lámina y la comparación económica dicen `No cumple` y el aviso dice qué cambiar. Resuélvelo en `veredictoColumna` y en `draw`. Caso de prueba: circular con espiral, Vux = 200 kN y paso de 8 cm, 0.91 % frente a 1.12 %.
- La comparación usa el valor completo.
- El desarrollo numérico trae cada cuantía y su límite con la sustitución.
- `cuantiaMax` sigue siendo una fracción editable; no cambies el campo.

## 3. Separación en cm

Estribos, espiral, separación libre entre barras, paso libre, máximas, paso en Lo y en el empalme, y distancia entre ramas hx con su límite (35 cm): resultados, controles, resumen, desarrollo, notas, avisos, textos del método, gráficas, mapas, láminas y DXF. La memoria usa hasta dos decimales y las láminas uno, sin ceros de relleno: `Ø10 c/15 cm`, `c/10 cm en Lo · c/20 cm en el centro`, `Espiral Ø10 paso 5 cm`, `2.5 a 7.5 cm`.

**Campos.** `separacion`, `paso` y la separación de obra (también en la comparación económica, si la pide) se escriben en cm. El diseño guardado, `inicial` y lo que recibe el motor siguen en mm, como en Viga con `camposEnCm`. Un campo vacío o a medio escribir se comporta igual que ahora.

La planilla CSV no trae separación y no cambia.

Siguen en mm: diámetros, recubrimientos, dimensiones de la sección, Lo, lu, empalmes, excentricidades y eje neutro.

## 4. Pruebas

`test/`: cada herramienta con sus filas; cuantía baja (Ø12) y alta (16 Ø32); DMO y DES; espiral que no alcanza C.10.9.3 y queda en `No cumple`; campo en cm que llega en mm al motor, también en costos. Actualiza las pruebas que citaban mm y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia la actualiza Claude al integrar.

## Cuantías en pantalla

Resultados muestra todas las cuantías, cada una con su límite y si cumple, no solo el aviso cuando falla. Usa las mismas filas que la memoria (ejemplo: «Cuantías de acero» en `apps/frava-muro/src/ui/pantallas/Armado.js`).

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
