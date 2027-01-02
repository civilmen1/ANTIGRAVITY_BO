# 218 · Viga: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-viga/ (menos `src/calc/` y `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js
Pruebas: `codex/tareas/218.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_viga.js`, `apps/frava-canal/src/draw/{numero,cuantias}.js`, `apps/frava-losa/src/draw/cuantiasLosa.js` y `src/ui/pantallas/CalculoLosa.js` (cómo se hizo en Losa), y en Viga todo `src/draw/`, `src/calc/{flexion,flexionT,cortante,vigaSismica}.js`, `src/ui/datos.js`, `src/ui/pantallas/*.js`.

## 1. Objetivo

Lo mismo que Losa (217), ahora en Viga. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`. Reutiliza `enCm`, `camposEnCm` y `controlesCuantia`; amplíalos si hace falta, sin cambiar lo que Losa ya muestra.

## 2. Cuantías

Controles de detalle en %, con el área en la memoria:

| Herramienta | Controles | Colocada y mínima | Máxima |
|---|---|---|---|
| Flexión y flexión T | `Cuantía mínima · tracción · C.10.5.1` (o `C.10.5.3` si rige 4/3 del acero requerido) y `Cuantía máxima · tracción · C.10.3.5` | sobre b·d o bw·d | εt = 0.004 en la capa extrema: c = 3·dt/7, ala incluida si está comprimida, sobre la misma área |
| Cortante | `Cuantía mínima · estribos · C.11.4.6.3`, solo cuando el cálculo exige estribos | Av/(b·s) y máx(0.062·√f′c; 0.35)/fyt, fyt ≤ 420 MPa | — |
| Viga sísmica | `Cuantía mínima · <superior o inferior>, <apoyo o centro> · cita` y `Cuantía máxima · …` con la cita que ya usa el motor | sobre b·d de cada cara | 2.5 % de la norma |
| Viga sísmica, estribos | `Cuantía mínima · estribos en extremo · C.11.4.6.3` y `… en centro`, solo en las zonas en que el cortante exige estribos | con el paso colocado | — |

- Sustituyen a `Acero mínimo` y a los `As mín.` y `As máx.` en mm². El mm² queda en Resultados y en el desarrollo.
- Con dos capas, d es el del centroide y dt el de la capa inferior. El veredicto de la máxima coincide siempre con el de `Ductilidad`.
- La comparación usa el valor completo; la mínima admite 1e-6 mm², como el motor.
- Si una cuantía no cumple, el aviso dice qué cambiar. No repitas el aviso si el motor ya lo da; el del motor que cita mm² puede traducirse al mostrar.
- El desarrollo numérico trae cada cuantía y su límite con la sustitución.

## 3. Separación en cm

Entre barras, libre, mínima, por fisuración, de piel, entre capas, de estribos, pasos confinado, central y de empalme, paso viable y primer estribo: resultados, controles, resumen, desarrollo, notas, avisos, textos del método, gráficas, mapas, láminas, DXF y costos. `Estribos Ø10 c/22 cm`; en la sísmica, `c/11 cm · centro c/22 cm máximo` y `1.º a 5 cm`. En el desarrollo la fórmula puede seguir en mm si el último paso da los cm.

Siguen en mm: diámetros, recubrimientos, secciones, luces, longitudes de desarrollo, empalmes, ganchos, confinamiento 2h y ejes neutros.

**Campo.** `separacionCapas` se escribe en cm en todas las pantallas que lo piden. `inicial`, los diseños guardados, lo que pasa a Plano o a Costos y el motor siguen en mm. Una sola conversión.

## 4. Pruebas

`test/`: cada herramienta con sus filas; T con dos capas y bloque en el alma; una viga que pasa la máxima; estribos no exigidos; DMO y DES; ida y vuelta de `separacionCapas`. Actualiza las pruebas que citaban mm y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia la actualiza Claude al integrar.

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
