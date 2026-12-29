# Tareas preparadas

Escritas y sin lanzar. Claude mueve cada una a `codex/tareas/` cuando la tarea de la que depende ya está integrada. No las ejecutes desde aquí.

Un archivo `NNN-validadores.patch` contiene los validadores de esa tarea. Se aplica con `git apply` y se borra en el mismo commit que la lanza, junto con la huella de `src/calc` en `NNN.pruebas.sh`. Hasta entonces quedan aparte para no hacer fallar la aceptación de la tarea en curso.
