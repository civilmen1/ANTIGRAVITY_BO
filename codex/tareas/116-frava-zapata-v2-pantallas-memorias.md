# 116 · FRAVA Zapata versión 2: pantallas y memorias de zapata combinada y cabezal de pilotes; acero mínimo según fy
Agente: codex
Archivos: apps/frava-zapata/src/calc/armado.js, apps/frava-zapata/src/ui/menu.js, apps/frava-zapata/src/ui/pantallas/Combinada.js (nuevo), apps/frava-zapata/src/ui/pantallas/Cabezal.js (nuevo), apps/frava-zapata/src/ui/datos.js, apps/frava-zapata/App.js, apps/frava-zapata/app.json, apps/frava-zapata/src/config.js, apps/frava-zapata/src/draw/memoriaZapata.js, apps/frava-zapata/src/draw/memoriaCombinada.js (nuevo), apps/frava-zapata/src/draw/memoriaCabezal.js (nuevo), apps/frava-zapata/src/draw/documentoZapata.js, apps/frava-zapata/tools/memorias_zapata.js, apps/frava-zapata/test/*.test.js, web/inicio/index.html
Depende de: 115 (integrada).
Pruebas: `codex/tareas/116.pruebas.sh`

## Pedido del usuario

> «Tipología: todas las disponibles en el mercado, con y sin pilotes.»

La 115 dejó el motor (`combinada`, `cabezal`). Esta tarea lo lleva a la app y corrige el acero mínimo.

## Antes de escribir código

- Lee `codex/tareas/100-frava-zapata-app-memorias-web.md` y su resultado: mismo patrón de pantallas y memorias
  (`BotonesMemoria`, `documentoZapata.js`, orden de secciones, tabla de datos con origen). **Reutiliza**.
- Lee `codex/fuentes/zapata.md` (línea 45) y `codex/fuentes/v2-hormigon.md` §9 para las citas, y
  `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-zapata/tools/validar_memorias_zapata_v2.py`: etiquetas exactas, decimales, citas y los siete casos.
  **No modifiques** ningún validador.

## 1. Corrección: acero mínimo según fy (C.7.12.2.1)

Lo señalaste en la 115 y la fuente te da la razón: el motor usa 0,0018 para todo `fy`. La ficha
(`codex/fuentes/zapata.md`, línea 45; NSR-10 C.7.12.2.1, p. 116) dice 0,0020 con barras de grado 280 o 350, 0,0018 con
grado 420 y `0,0018·420/fy` por encima, nunca menos de 0,0014.

- Corrige `armado.js` con esta regla: `fy < 420 → 0,0020`; si no, `máx(0,0014; 0,0018·420/fy)`. Vale para los tres
  motores. Claude ya actualizó `validar_zapata.py` y `validar_zapata_v2.py`, que ahora fallan hasta que lo corrijas.
- En `memoriaZapata.js`, cambia la frase «El motor adopta la cuantía de grado 420 para todo fy» por la regla.
- Revisa si la lámina o la planilla de aceros repiten el 0,0018 fijo y corrígelo igual.

## 2. Menú y pantallas

Dos obras nuevas en el grupo «Cimentaciones», después de `dimensionar`, con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `combinada` | Zapata combinada | Dos columnas sobre una zapata rectangular: presiones, cortante, punzonamiento y armado |
| `cabezal` | Cabezal de pilotes | Reacciones de 2 a 9 pilotes en retícula, cortante, punzonamiento y armado del cabezal |

**`Combinada.js`.** Datos del motor con sus valores por omisión; `franja1` y `franja2` opcionales, con el rótulo
«hipótesis editable». Muestra primero la posición de la resultante y el largo para presión uniforme, luego presiones,
cortante, punzonamiento de cada columna (dice si es de borde), acero longitudinal inferior y superior y las dos
franjas transversales, cada comprobación con «Cumple» o «No cumple». Ejemplo inicial: `combinada-lindero`.

**`Cabezal.js`.** Selectores de `nx` y `ny` (1 a 3); `sy` sólo si `ny > 1` y `sx` sólo si `nx > 1`. La capacidad
admisible del pilote lleva el rótulo «del estudio geotécnico». Muestra las dimensiones del cabezal, un croquis en
planta con los pilotes y la columna (SVG simple, a escala), reacciones, cortantes, punzonamientos, flexión y el
esfuerzo del pilote. Ejemplo inicial: `cabezal-4`.

Las dos muestran la línea de norma, avisos y notas, y desactivan la memoria si el motor da `ok: false`.

## 3. Memorias

Una por tipo, con la base de `documentoZapata.js` y el mismo orden de secciones. Etiquetas, decimales y citas: las
del validador. Método debe decir, en la combinada, que es «zapata rígida» con presión lineal y que la norma no fija
el procedimiento; en el cabezal, que la capacidad del pilote viene del «estudio geotécnico». Las filas de armado que
no existan van con «—». La memoria del cabezal incluye el croquis en planta.

`tools/memorias_zapata.js` escribe, además de los casos de la versión 1:

| Id | Tipo | Caso de `validar_zapata_v2.py` |
|---|---|---|
| `combinada-lindero` | combinada | `comb-base` |
| `combinada-interior` | combinada | `comb-interior` |
| `combinada-delgada` | combinada | `comb-delgada` |
| `cabezal-4` | cabezal | `cab-4` |
| `cabezal-6-momento` | cabezal | `cab-6` con `MxD = 150` y `MxL = 80` |
| `cabezal-2` | cabezal | `cab-2` |
| `cabezal-capacidad` | cabezal | `cab-capacidad` |

## 4. Versión y web

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.
`web/inicio/index.html`: la tarjeta de Zapata pasa a decir «Cimentaciones: zapata aislada, zapata combinada y cabezal
de pilotes». No cambies ninguna otra tarjeta.

## Fuera de alcance

- Lámina de la zapata combinada y del cabezal (tarea posterior). Los demás números del motor.
- `.github/`, los validadores de Claude, los íconos y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/116.pruebas.sh` debe terminar con código 0.
