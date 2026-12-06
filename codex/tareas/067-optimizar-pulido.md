# 067 · Pulido del botón Optimizar diseño
Agente: codex
Archivos: apps/frava-canal/src/calc/optimizar.js, apps/frava-canal/src/ui/variablesDiseno.js, apps/frava-canal/src/ui/optimizar.js, apps/frava-canal/test/optimizar.test.js, apps/frava-canal/test/variablesDiseno.test.js
Depende de: 066 (integrada).

Pruebas: `codex/tareas/067.pruebas.sh`

## Hallazgos de la revisión de Claude (casos reales de `variablesDiseno.test.js`)
1. **Cambios falsos.** Se informan cambios que no lo son:
   - canal: `z: "0" → "0.00"`;
   - rápida: `b: "2.5" → "2.50"`.
   - **Corrección:** si `Number(antes) === Number(despues)`, no es un cambio. En ese caso conserva el texto
     original en `datos`, para no reescribir lo que tecleó el usuario.
2. **Infiltración.** El motor resolvió el error «espesor positivo» cambiando `revestido: si → no` y además
   `espesor: 0 → 0.01`.
   - Si el usuario eligió revestir, la corrección más cercana es dar un espesor válido, no quitar el revestimiento.
   - **Corrección:** el costo de cambiar una variable discreta pasa de 1 a 5. Así se prefiere ajustar un número
     antes que cambiar una decisión.
   - Además, no reportes ni apliques cambios en variables que no son visibles con el nuevo estado: con
     `revestido = no`, `espesor` no se muestra.
   - Usa un espesor mínimo comercial de 0.05 m para revestimientos de concreto, no 0.01 m.
     - **Fuente:** el criterio de espesor que ya use la app en revestimientos.
     - Si no hay ninguno, deja 0.05 y anótalo en el PR como criterio a verificar.
3. **Remanso.** Mover `b`, `z` o `D` cambia el canal analizado.
   - En la tabla del botón, para la pantalla de remanso, agrega la nota «Remanso: se ajusta la sección del canal;
     úsalo solo si el canal es de diseño nuevo».

## Pruebas
1. Desde `{ x: '2.5' }`, ya válido salvo otra variable, no aparece un cambio `2.5 → 2.50`.
2. Infiltración Bagatzi revestido con espesor 0 → el resultado mantiene `revestido = si` y da un `espesor` > 0.
3. Las pruebas de 066 siguen pasando.

## Fuera de alcance
- Criterios hidráulicos.
- Memorias y láminas.
