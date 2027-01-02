# 222 · Pavimento y Vial: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-pavimento/ y apps/frava-vial/ (menos `src/calc/` y `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js
Pruebas: `codex/tareas/222.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_vias.js`, `apps/frava-canal/src/draw/{numero,cuantias}.js`; en Vial `src/calc/cajonEstructura.js`, `src/draw/{memoriaEstructura,desarrolloEstructura,planosVial}.js`; en Pavimento `src/calc/{amarre,pasadores,piso}.js`, `src/ui/datos.js`, `src/ui/pantallas/{CalculoPavimento,Pasadores,LaminaJuntas,Piso}.js` y `src/draw/{memoriaAmarre,memoriaPasadores,memoriaPiso,documentoPavimento,desarrolloLosa,desarrolloPiso,planillaJuntas,planoJuntas,planosPavimento,graficosPiso,vistasPavimento}.js`.

## 1. Objetivo

Lo mismo que en las apps de hormigón (217 a 221), con el acero de las vías: el cajón de Vial y las juntas de Pavimento. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`. Lo que muestran las otras apps no cambia.

## 2. Cajón de Vial

Por cada cara armada, controles de detalle en % con el rótulo `Cuantía mínima · <losa superior|losa inferior|muro exterior|muro interior>, <interior|exterior> · <cita>`:

| Control | Cita | Cuantía y límite |
|---|---|---|
| mínima por flexión | R1, Art. 5.7.3.3.2 | As/(b·d); AsMin/(b·d). Sin momento en la cara no hay fila |
| mínima por temperatura | R1, Art. 5.10.8 | As/(b·h); AsTemp/(b·h) |
| máxima | R1, Ec. 5.5.4.2.1-2 | As/(b·d); 0.85·fc·β1·0.375/fy |

- AASHTO ya no fija un acero máximo (R1, III-19), pero la app usa φ = 0.90, que solo vale si `0.65 + 0.15·(dt/c − 1) ≥ 0.90`, es decir, c/dt ≤ 0.375. El criterio lo dice así: `(φ = 0.90)`. β1 es la de `factorBeta1`.
- **El motor no revisa la máxima.** Si no cumple, el estado general, el resumen y la lámina dicen `No cumple`, y el aviso pide aumentar el espesor o f'c. Caso de prueba: luz 3 m, relleno 3 m, losa superior de 0.20 m, f'c 21: 1.42 % frente a 1.35 %.
- La comparación usa el valor completo. El desarrollo trae cada cuantía y su límite con la sustitución.

## 3. Pavimento

- Amarre: `Cuantía mínima · barras de amarre · MAR p. 32`, acero colocado por metro de junta entre h, frente al requerido. La fuente no da un máximo; no lo inventes.
- Piso: junto al acero equivalente de retracción, la fila `Cuantía equivalente de retracción (informativa)` en %, As/(1000·h). Sigue siendo informativa, sin veredicto.
- Los pasadores transmiten carga, no son armadura de flexión: no llevan cuantía.

## 4. Separación en cm

Cajón: memoria, desarrollo (separación, límite por armado y máxima por fisuración), verificaciones, lámina, su tabla de armado (hoy en mm) y DXF: `Ø12 c/12.5 cm`. Pasadores y amarres: resultados, controles, notas, desarrollo, lámina, DXF y vistas: `c/30 cm`. Hasta dos decimales en la memoria y uno en la lámina, sin ceros de relleno.

La planilla CSV de juntas pasa de `Separacion_m` a `Separacion_cm`.

**Campos.** `Separación entre centros` (Pasadores), `Separación de pasadores` (lámina y piso) se escriben en cm. `inicial`, el diseño guardado y el motor no cambian de unidad: m en pasadores y mm en piso. `camposEnCm` solo convierte de mm; amplíala sin cambiar su uso actual. Un campo vacío o a medio escribir se comporta igual que ahora.

Siguen como están: diámetros en mm, longitudes y dimensiones de losa en m, recubrimientos, abertura, las distancias x, y entre apoyos de carga y las distancias de la tabla de reparto.

## 5. Pruebas

`test/` de ambas apps: filas de cada cara, el caso que supera la máxima, cara sin momento, amarre, piso con y sin retracción, y los tres campos en cm que llegan en su unidad al motor. Actualiza las pruebas que citaban mm o m y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia la actualiza Claude al integrar.

## Cuantías en pantalla

Resultados muestra todas las cuantías, cada una con su límite y si cumple, no solo el aviso cuando falla. Usa las mismas filas que la memoria (ejemplo: «Cuantías de acero» en `apps/frava-muro/src/ui/pantallas/Armado.js`).

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
