# 217 · Losa: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-losa/ (menos `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js
Pruebas: `codex/tareas/217.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_losa.js`, `apps/frava-canal/src/draw/{numero,controlDocumento}.js` y en Losa todo `src/draw/`, `src/calc/{panel,tramo,unaDireccion,nervada,vigueta,sinVigas}.js`, `src/ui/datos.js`, `src/ui/pantallas/*.js`.

## 1. Objetivo

El usuario pidió revisar siempre las cuantías y mostrar la separación de barras en cm. Losa es la primera de cinco apps. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`.

## 2. Lo que se comparte

Lo usarán Viga, Zapata, Muro y Columna después; déjalo en `apps/frava-canal/src/draw/`.

- `numero.js`: `enCm(mm)` devuelve el texto en cm, hasta dos decimales y sin ceros de relleno: 270 → `27`, 125 → `12.5`, 373.33 → `37.33`.
- `cuantias.js`, nuevo: las filas de control de cuantía mínima y máxima, y el acero máximo de una sección rectangular o T con εt = 0.004.

## 3. Cuantías

Por cada refuerzo que hoy tiene un control `Momento <nombre> · C.10.3.5`, salvo los del borde del ábaco, dos controles de detalle (`deDetalle`), en %:

- `Cuantía mínima · <nombre> · <artículo>`: colocada ≥ mínima.
- `Cuantía máxima · <nombre> · C.10.3.5`: colocada ≤ la que da εt = 0.004.

| Herramienta | Área de la mínima | Mínima y artículo | Área de la máxima |
|---|---|---|---|
| Panel y una dirección | 1000·h | ρ de C.7.12.2.1 | 1000·d de la capa |
| Sin vigas | sección bruta de la franja, más el ábaco si cuenta | ρ de C.7.12.2.1 | ancho comprimido × d |
| Nervada | bw·d | C.10.5, o C.10.5.3 si rige 4/3 del acero requerido; voladizo según C.10.5.2 | bw·d, con ala comprimida abajo |

- La nervada usa arriba el acero que pide la app, porque las barras las elige el calculista; la fila lo dice.
- Una dirección agrega `Cuantía mínima · repartición · C.7.12.2.1`.
- Loseta de nervada y de vigueta: no hay barras elegidas, así que va el resultado `Cuantía mínima de la loseta` en %. La vigueta pretensada se rige por la ficha del fabricante y la memoria lo dice.
- Sin armado viable no hay cuantía que comparar; el control de momento ya lo informa.
- La comparación usa el valor completo. La mínima admite 1e-6 mm² de tolerancia, como el motor.
- Cuando la máxima no cumple, un aviso dice qué cambiar.
- El desarrollo numérico trae cada cuantía y su límite con la sustitución.

## 4. Separación en cm

Barras, filas y ramas de estribos, y sus límites: resultados, controles, resumen, desarrollo, notas, textos del método, figuras, mapas, láminas, DXF, planilla y costos. `Ø10 c/27 cm`. En el desarrollo la fórmula puede seguir en mm si el último paso da los cm. En la planta de losa sin vigas cabe `c/28` con la nota «Separaciones c/ en cm».

Siguen en mm: diámetros, recubrimientos, espesores, cotas de sección, y la separación entre nervios y entre viguetas de repartición, que no son barras.

**Campos.** `separacionRamas` y `sEstribo` se escriben en cm. El diseño guardado, `inicial` y el motor siguen en mm. Un diseño guardado antes se abre con el mismo valor físico. Escribir `7.5` o `7,5` no pierde el punto a medio escribir y da 75 mm exactos; un campo vacío sigue dando error. La conversión va en un solo sitio, pensada para que la usen las otras apps.

## 5. Pruebas

`test/`: `enCm`; el acero máximo rectangular y T contra `momentoNominal` (εt = 0.004 exacto); cada herramienta con sus filas; una losa que pasa la máxima; ida y vuelta del campo en cm; un diseño guardado. Actualiza las pruebas que citaban mm y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia de pantallas cambia con las filas nuevas y la actualiza Claude al integrar.

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
