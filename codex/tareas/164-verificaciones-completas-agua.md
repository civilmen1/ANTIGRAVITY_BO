# 164 · Verificaciones completas en Agua y cierre de la 163
Agente: codex
Archivos: apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-mezclas/src/draw/, apps/frava-mezclas/test/, apps/frava-canal/src/draw/, apps/frava-canal/test/, apps/frava-muro/src/draw/, apps/frava-muro/test/
Depende de: 163 (no está integrada; esta tarea la incluye).
Pruebas: `codex/tareas/164.pruebas.sh`

Empieza con la entrega de la 163:

```bash
git fetch origin codex/163-desarrollo-agua-mezclas
git checkout FETCH_HEAD -- apps/frava-agua/src/draw apps/frava-agua/test apps/frava-mezclas/src/draw apps/frava-mezclas/test apps/frava-canal/src/draw apps/frava-canal/test apps/frava-muro/src/draw apps/frava-muro/test
```

Lee `codex/revisiones/163.md` y corrige sus cuatro puntos. Lo demás de la 163 está aceptado: no lo cambies.

- **Punto 1.** `controles` vuelve a recorrer `r.tramos` y `r.nudos` completos en las tres memorias. El desarrollo numérico conserva la selección y suma a ella todo tramo o nudo que no cumple alguna verificación. La nota dice cuáles se desarrollan.
- **Prueba nueva en Agua**, para sanitario, pluvial y red con más de 8 tramos: la tabla de verificaciones tiene una fila por cada tramo o nudo y límite. Con dos tramos que incumplen el mismo límite, los dos salen con «No cumple» en la tabla y los dos están en el desarrollo. Comprueba que la prueba falla con el código de la 163 y dilo en el resumen.
- **Puntos 2 y 4.** Mira las láminas en `apps/frava-agua/tools/salida/` después del cambio: `camara_con_caida_CI-01`, `camara_sin_caida_CI-01` y `diametros_AD-01` a `04`.

## Fuera de alcance

`src/calc/`, pantallas, exportaciones, dependencias y `web/`.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/164.pruebas.sh` termina con código 0. Pega su salida.
