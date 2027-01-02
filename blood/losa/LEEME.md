# Panel de losa en Blood

Desde la raíz del repositorio, con Blood 0.0.30, Clang, wasm-ld y Node disponibles:

```sh
bash blood/losa/construir.sh
node tools/validar_blood_losa.js
node blood/losa/medir.js
```

La construcción ejecuta `blood check`, `blood lint` y `blood test`, compila
`salida/panel.wasm` para `wasm32-unknown-unknown` y compara las 792 celdas del
método 3 con `tablasMetodo3.js`. También comprueba que el módulo no tenga
importaciones. La carpeta de salida está excluida de Git.

En el navegador, cargar `panel.js` como script clásico y pasar los bytes a
`const panel = await cargarPanel(bytes)`. Cada llamada a `panel(entrada)`
recibe datos ya validados y devuelve el resultado numérico con sus indicadores
y esquinas. Los valores por defecto son los de `verificarPanel`. La validación,
los avisos y las notas siguen en la app.

## Medición local

El módulo ocupó **17 657 bytes**. En Node 22.24.0 x64, la mediana fue de
**1,71 µs/panel** en WebAssembly con el adaptador y **3,53 µs/panel** en
JavaScript con `calcularPanel`. Se alternaron los nueve casos de borde, con
10 000 llamadas de calentamiento y cinco series de 100 000 por implementación.
Se excluyó la carga inicial. La ruta JavaScript incluye validación y textos,
así que los tiempos corresponden a las dos interfaces y no aíslan el costo
aritmético. El validador obtuvo diferencia máxima cero en 1215 casos y la
memoria del módulo conservó su tamaño durante 100 000 llamadas.

## Límites del piloto

Se pudo trasladar todo el cálculo a Blood, incluido el refuerzo de esquina.
La interfaz de WebAssembly requiere convertir el resultado anidado a un
búfer de 156 valores `f64`. El adaptador copia los campos y libera el búfer en
`finally`. El marcador -1 solo se interpreta como nulo en campos no negativos.
Al modificar el formato hay que mantener sincronizados `lib.blood` y `panel.js`.
La medición se hizo en Node. Quedan sin evaluar el rendimiento en navegadores
y la integración móvil.
