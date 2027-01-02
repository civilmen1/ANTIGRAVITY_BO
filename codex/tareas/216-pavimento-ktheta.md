# 216 · Pavimento flexible: módulo de base y subbase con el modelo k-θ
Agente: codex
Archivos: apps/frava-pavimento/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/216.pruebas.sh`

Lee antes: `codex/fuentes/pavimento-ktheta.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12), `tools/validar_ktheta.js` y en Pavimento `src/calc/{flexible,aashto93}.js`, `src/draw/{desarrolloAashto,memoriaFlexible,documentoPavimento,mapasPavimento,graficasPavimento,seriesPavimento}.js`, `src/ui/datos.js`, `src/ui/pantallas/{Flexible,CalculoPavimento}.js`.

## 1. Objetivo

La base y la subbase granulares aceptan hoy un módulo o un CBR. Desde esta tarea también aceptan las constantes k1 y k2 del ensayo, y el módulo sale del estado de esfuerzos. Con módulo o CBR, ningún número, memoria ni lámina cambia.

## 2. Cálculo

Solo cambia `src/calc/flexible.js`; puedes crear `src/calc/ktheta.js`. La prueba compara la huella de los demás.

- Entrada de la capa: `{ k1, k2, humedad: 'seca' | 'humeda' | 'saturada', a?, m? }`, con k1 en psi, como la fuente. No se mezcla con `E` ni `CBR`. Solo para capas granulares: con base tratada puede usarlo la subbase.
- Iteración, recta, bordes de fila y rango de Mr: los de la ficha. Con base tratada la carpeta es constructiva y no hay iteración.
- Error: k1 o k2 no positivos, humedad desconocida, Mr menor que 3000 psi. Aviso: k1 o k2 fuera del intervalo de su humedad; Mr mayor que 15 000 psi si la base usa k-θ; subbase adoptada fuera de 6 a 12 plg si la subbase usa k-θ.
- Los límites que ya existen (40 ksi, coeficiente mínimo) se revisan solo en el paso final, no en los intermedios. Un paso intermedio nunca deja avisos.
- Por capa con k-θ, `materialesCapa[i]` agrega `{ theta, fila, k1, k2, humedad }`, con θ en psi y `fila` de 0 a 3. `resultado.iteraciones`: lista de `{ fila, theta, psi, D }` de la base, con D en cm. Sin k-θ esas claves no existen.

## 3. Documentos y pantalla

- **Pantalla.** La opción se llama `k-θ` y va junto a E y CBR. Pide k1 (psi), k2 y humedad, sin valores iniciales. Debajo, el intervalo que da la fuente para la humedad elegida. Un vacío se avisa como los demás datos.
- **Resultados y memoria.** `Estado de esfuerzos θ de la base` y `de la subbase`, en kPa; `Módulo de la base` y `de la subbase`, en MPa. Desarrollo numérico: la fila, la recta de θ con sus números, E en psi y en MPa, y una línea por iteración. Cita DAP-03 pp. 63, 65 y 79. La memoria dice que la recta se dedujo del ejemplo 2.
- **Gráfica.** Con k-θ en la base o la subbase, una gráfica del módulo contra θ con el punto de diseño marcado y los dos decimales de siempre. Está en la memoria y en el panel.
- Mapas, lámina, Civil 3D y costos siguen funcionando con k-θ.
- Dos decimales como máximo en todo resultado.

## 4. Pruebas

`test/`: los dos casos del ejemplo 2; una carpeta que cambia de fila; bordes de 2, 4 y 6 plg; base tratada con subbase k-θ; cada error y cada aviso; los casos con E y CBR, sin cambios.

## Fuera de alcance

`web/`, rígido, análisis multicapa, ahuellamiento y fatiga.
