# 219 · Zapata: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-zapata/ (menos `src/calc/` y `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js
Pruebas: `codex/tareas/219.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_zapata.js`, `apps/frava-canal/src/draw/{numero,cuantias}.js`, `apps/frava-losa/src/draw/cuantiasLosa.js` y `apps/frava-viga/src/draw/cuantiasViga.js` (cómo se hizo en Losa y Viga), y en Zapata todo `src/draw/`, `src/calc/{armado,combinada,cabezal,medianera,corrida,losaCimentacion,union,unionMomento}.js`, `src/ui/datos.js` y `src/ui/pantallas/*.js`.

## 1. Objetivo

Lo mismo que Losa (217) y Viga (218), ahora en Zapata. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`. Reutiliza `enCm` y `controlesCuantia`; amplíalos si hace falta, sin cambiar lo que Losa y Viga ya muestran.

## 2. Cuantías

Controles de detalle en %, con el rótulo `Cuantía mínima · <nombre> · <cita>` y `Cuantía máxima · <nombre> · C.10.3.5`. El área va en la memoria.

| Herramienta | Nombres con mínima y máxima | Solo mínima |
|---|---|---|
| Verificar, dimensionar y cabezal | `flexión en X`, `flexión en Y` | `pasadores` |
| Combinada | `longitudinal inferior`, `longitudinal superior`, `transversal 1`, `transversal 2` | `pasadores C1`, `pasadores C2` |
| Medianera | `viga superior`, `viga inferior`, `exterior transversal`, `interior, flexión en X`, `interior, flexión en Y` | `estribos de viga`, `exterior longitudinal`, `exterior, pasadores`, `interior, pasadores` |
| Corrida armada | `transversal` | `longitudinal`, `pasadores` |
| Corrida simple | — | `pasadores` |
| Losa de cimentación | `<inferior o superior> <X o Y>, <central o columnas>` | `pasadores` |

- **Flexión y reparto.** Mínima C.7.12.2.1 sobre b·h. Máxima sobre b·d de esa capa, εt = 0.004. En la losa de cimentación cada cara lleva la mitad del mínimo, como reparte el motor (0.09 % con fy = 420 MPa).
- **Viga de enlace.** Sobre bv·d. Mínima C.10.5.1, o C.10.5.3 si rige 4/3 del acero requerido. Estribos C.11.4.6.3, solo si el cortante los exige (Vu > φVc/2).
- **Pasadores.** 0.5 % del área de la columna, C.15.8.2.1. Con tracción en la unión cuentan las barras de `unionMomento`. En la corrida, C.14.3.2 sobre t·L: 0.12 % o 0.15 % según diámetro y fy, como el motor.
- Sin armado no hay fila de cuantía. Pilote y costos no llevan.
- Sustituyen a los controles en mm² (`As provisto`, `Pasadores`). El mm² queda en Resultados y en el desarrollo. Si el control de flexión en mm² era el único que mostraba que la sección no alcanza, conserva ese veredicto en kN·m o como `Sin armado viable`.
- **El motor no revisa la máxima.** Si una cuantía no cumple, el estado general, el resumen y la lámina dicen `No cumple` y el aviso dice qué cambiar. Resuélvelo en la interfaz y en `draw`, como en Losa.
- La comparación usa el valor completo; la mínima admite 1e-6 mm².
- El desarrollo numérico trae cada cuantía y su límite con la sustitución.

## 3. Separación en cm

Entre barras, por capa de pasadores, máxima por fisuración, estribos y amarre, paso por faja y paso mínimo con empalme: resultados, controles, resumen, desarrollo, notas, avisos, textos del método, gráficas, mapas, láminas y DXF. La memoria usa hasta dos decimales y las láminas uno, sin ceros de relleno: `10 Ø16 c/22.9 cm`, `Ø16 c/25 cm`.

Siguen en mm: diámetros, recubrimientos, cantos, longitudes de desarrollo, empalmes, ganchos y empotramiento. Siguen en m: distancia entre columnas y entre pilotes.

Ningún dato de entrada de Zapata es una separación de barras; no cambies los campos.

## 4. Pruebas

`test/`: cada herramienta con sus filas; una combinada delgada que pasa la máxima y queda en `No cumple`; una sección sin armado viable; cabezal con tracción en la unión; viga de enlace con y sin estribos exigidos. Actualiza las pruebas que citaban mm y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia la actualiza Claude al integrar.

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
