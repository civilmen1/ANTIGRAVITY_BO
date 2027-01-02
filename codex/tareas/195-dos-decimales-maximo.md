# 195 · Todas las apps: dos decimales como máximo
Agente: codex
Archivos: apps/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/195.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` §2 (punto 12 y «Desarrollo numérico»), `web/decimales.js`, `web/desarrollo.js`, `tools/cifras.py`, `apps/frava-canal/src/draw/{controlDocumento,isovalores,graficasCanal,planos}.js` y los `toFixed`, `toPrecision`, `Intl.NumberFormat` y `num(` de `apps/*/src`. No modifiques los validadores. Si crees que uno tiene un error, dilo con el número que lo demuestra.

## 1. Qué pidió el usuario

«Recuerda que todo cálculo con dos decimales máximo». Hoy uno de cada cinco números de las memorias lleva tres o más.

## 2. Regla

1. Todo resultado que se escribe lleva dos decimales como máximo. Una magnitud que hoy usa 0 o 1 sigue igual; una que usa 3 o más pasa a 2.
2. Un valor distinto de cero con |x| < 0.1 lleva dos cifras significativas: 0.014, 0.0018. Nunca notación exponencial. Un cero se escribe «0.00», nunca «0.000».
3. Los datos salen como los escribió el proyectista. Un dato que la app calcula por omisión (2.43·9.80665) sigue la regla 1.
4. Las constantes de una ecuación y los valores publicados en una tabla se escriben como en la fuente dentro de «Método y ecuaciones», la columna de la fórmula, la cita y «Trazabilidad» (ahí, cuatro decimales como máximo). Un valor calculado en «Trazabilidad» sigue la regla 1.
5. Se redondea al escribir, una sola vez y desde el valor completo. **El cálculo no cambia**: nada redondeado vuelve a una ecuación, a una comparación ni a un estado.
6. Si el redondeo iguala un «No cumple» con su límite, redondea el valor calculado hacia el lado que falla: 1.496 con mínimo 1.5 se escribe 1.49.
7. La memoria dice una vez, junto al título del desarrollo numérico: «Los valores se muestran con dos decimales como máximo; el cálculo conserva todas las cifras.»

## 3. Dónde

- **Una sola función** en `apps/frava-canal/src/draw/controlDocumento.js` o un módulo a su lado, que usan `num`, `control`, `desarrolloHtml`, las gráficas, los mapas, las láminas y las pantallas. Con ella sobran los `toFixed(3)`, `toFixed(4)`, `toPrecision(…)` y las opciones `maxDecimales` y `dec: 3`. No crees una por app.
- **Memorias:** tablas, resumen, verificaciones, avisos y desarrollo numérico. En las sustituciones, los operandos calculados siguen la regla; los que son datos o constantes de la fórmula salen completos. Dentro de ⌈ ⌉ y ⌊ ⌋ se conservan las cifras que hagan falta para no saltar de entero, como hoy. Las inercias en 10⁶ mm⁴ no cambian.
- **Láminas y vistas:** rótulos, cotas, tablas y planillas de acero. La geometría no se redondea.
- **Gráficas y mapas:** ejes, leyendas, isolíneas y notas. Si dos divisiones del eje quedan con el mismo rótulo, usa menos divisiones.
- **Pantallas** de las diez apps, también los avisos y las sugerencias en gris. Lo que está escrito en un campo no se toca. En Infiltración hay valores con diez cifras. En Alcantarillado pluvial, «> 1.000 ha» debe decir «> 1000 ha».
- **CSV que lee una persona** (aceros, cantidades, juntas, costos): dos decimales.
- **No cambian:** DXF en coordenadas, LandXML, SWMM, INP, Excel de WaterCAD y SewerCAD, Plant 3D, ni las planillas que la app vuelve a importar, que deben ir y volver sin perder datos.

Los avisos que se escriben en `src/calc/` con más decimales se corrigen solo en `tomas.js`, `rapidas.js`, `vigaSismica.js`, `observaciones.js` (Viga), `rigido.js`, `transito.js` y `cajonEstructura.js`, y solo el texto. El resto de `src/calc/` queda igual, byte a byte.

## 4. Pruebas

- Actualiza en `apps/*/test/` los textos esperados y las huellas que cambian **solo por el redondeo**, y di cuáles en el resumen. No quites ninguna prueba ni aflojes una tolerancia numérica.
- Prueba propia de la función: 0.333 → 0.33, 0.0143 → 0.014, 0.00183 → 0.0018, 0.09996 → 0.10, 1.005, −0.0041 → −0.0041, 0 → 0.00, 1234.567, y el «No cumple» del punto 6 con mínimo y con máximo.
- Los rótulos no se enciman: `web/validar_documentos.js` revisa los SVG y las láminas.

## Fuera de alcance

Cambiar unidades, ecuaciones, criterios, límites o datos iniciales; `web/`, `tools/` de la raíz y los validadores.
