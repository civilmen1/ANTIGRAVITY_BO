# 220 · Muro: cuantías en Verificaciones y separación de barras en cm
Agente: codex
Archivos: apps/frava-muro/ (menos `src/calc/` y `tools/validar_*.py`), apps/frava-canal/src/draw/{numero,cuantias}.js, apps/frava-zapata/src/draw/{desarrolloArmado,cuantiasZapata}.js
Pruebas: `codex/tareas/220.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§2, puntos 12, 13 y 14), `tools/validar_cuantias_muro.js`, `apps/frava-canal/src/draw/{numero,cuantias}.js`, `apps/frava-zapata/src/draw/{cuantiasZapata,desarrolloArmado}.js` (cómo quedó Zapata), y en Muro todo `src/draw/`, `src/calc/armado.js`, `src/ui/datos.js` y `src/ui/pantallas/Armado.js`.

## 1. Objetivo

Lo mismo que Losa (217), Viga (218) y Zapata (219), ahora en el muro armado. No cambia ningún cálculo: la prueba compara la huella de todo `src/calc`. Gravedad, gavión, talud, empuje y estabilidad no llevan barras y no cambian.

`src/draw/desarrolloArmado.js` lo usan también Losa y Zapata: lo que esas apps muestran no cambia. Zapata ya convierte `mm→cm` en su propio desarrollo. Si esa conversión sirve en los dos sitios, pásala al módulo compartido y quítala de Zapata, sin duplicarla.

## 2. Cuantías

Controles de detalle en %, con el rótulo `Cuantía mínima · <nombre> · <cita>` y `Cuantía máxima · <nombre> · C.10.3.5`. El área va en la memoria.

| Nombre | Mínima | Sobre | Máxima |
|---|---|---|---|
| `pantalla, flexión` | C.10.5.1, o C.10.5.3 si rige 4/3 del acero requerido | b·d | sí |
| `pantalla, vertical por cara` | C.14.3.2 y C.15.8.2.2: 0.12 % o 0.15 % según diámetro y fy, entre el número de caras | b·espesor de la base | no |
| `cara frontal, vertical` | C.14.3.2, igual que la anterior con su diámetro | b·espesor de la base | no |
| `pantalla, horizontal` | C.14.3.3: 0.20 % o 0.25 %, con la suma de las capas | b·espesor medio | no |
| `puntera`, `talón` | C.7.12.2.1 | b·h | sí, sobre b·d |
| `zapata, temperatura` | C.7.12.2.1, con la suma de las capas | b·h | no |
| `dentellón` | C.7.12.2.1 | b·ancho | sí, sobre b·d |
| `dentellón, longitudinal` | C.7.12.2.1, con todas las barras | ancho·profundidad | no |

- Máxima con εt = 0.004. Usa `controlesCuantia`.
- Sustituyen a los controles en mm²/m (`Junta`, `Cara frontal`, `Temperatura`, `Horizontal`). El mm²/m queda en Resultados y en el desarrollo.
- **Conserva la flexión en kN·m/m** (`φMn ≥ Mu`, εt ≥ 0.005) de pantalla, puntera y talón tal como está. Si el dentellón no la tiene, agrégala.
- Sin armado no hay fila de cuantía.
- **El motor no revisa la máxima.** Si una cuantía no cumple, el estado general, el resumen y la lámina dicen `No cumple` y el aviso dice qué cambiar. Resuélvelo en la interfaz y en `draw`, como en Zapata. Caso de prueba: zapata de 0.25 m, talón con 4.01 % frente a 1.84 %.
- La comparación usa el valor completo; la mínima admite 1e-6 mm².
- El desarrollo numérico trae cada cuantía y su límite con la sustitución.
- En Resultados, `Refuerzo horizontal: cuantía mínima` va en %: `0.20`, `%`.

## 3. Separación en cm

Entre barras, por capa, máxima por fisuración y separación libre: resultados, controles, resumen, desarrollo, notas, avisos, textos del método, croquis, láminas, DXF y planilla. La memoria usa hasta dos decimales y las láminas uno, sin ceros de relleno: `Ø16 c/12 cm`, `25.5 cm`.

La planilla CSV cambia la columna a `Separacion_cm`, con su valor en cm. El rótulo junto a la barra en la sección también lleva la unidad.

Siguen en mm: diámetros, recubrimientos, cantos, longitudes de desarrollo, empalmes, ganchos y patas.

Ningún dato de entrada de Muro es una separación de barras; no cambies los campos.

## 4. Pruebas

`test/`: las diez filas del muro base; una cara (base de 0.25 m); dentellón; fisuración voluntaria; zapata de 0.25 m que pasa la máxima y queda en `No cumple`; la planilla en cm. Actualiza las pruebas que citaban mm y dilo en la entrega.

`web/validar_apps.js` no está en estas pruebas: su referencia la actualiza Claude al integrar.

## Fuera de alcance

`web/`, `blood/`, otras apps, criterios de cálculo.
