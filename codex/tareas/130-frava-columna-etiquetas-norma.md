# 130 · FRAVA Columna: nombres de ingeniería en lugar de nombres internos
Agente: codex
Archivos: apps/frava-columna/src/draw/planosColumna.js, apps/frava-columna/src/draw/documentoColumna.js, apps/frava-columna/src/draw/ (memorias que impriman esos nombres), apps/frava-columna/src/ui/datos.js, apps/frava-columna/src/calc/observaciones.js, apps/frava-columna/test/
Depende de: 124 (integrada).
Pruebas: `codex/tareas/130.pruebas.sh`

## Problema

La lámina, las memorias y la pantalla muestran al usuario los nombres internos `factorPnMax` y `cuantiaMax`.

## Qué debe quedar

- Donde se lea `factorPnMax`: **«Factor de carga axial máxima (C.10.3.6)»**. En la fórmula de la memoria usa un
  símbolo, `φPn,máx = α·φc·Po`, y define α con ese nombre.
- Donde se lea `cuantiaMax`: **«Cuantía máxima (C.10.9.1)»**.
- Define cada texto una sola vez y reutilízalo en lámina, memoria y pantalla. Si en el cuadro de la lámina el texto
  no entra a la altura mínima, usa ahí «Factor axial máx. (C.10.3.6)».
- Revisa si queda algún otro nombre interno (camelCase) visible en láminas, memorias o pantallas de Columna y dale
  el mismo trato.
- Los nombres de los campos en la entrada, el resultado y el JSON **no cambian**. Los valores tampoco.
- Actualiza las pruebas de la app que esperan el nombre interno en el texto visible.

## Fuera de alcance

- Los cálculos, `web/`, `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/130.pruebas.sh` debe terminar con código 0.
