# 120 · FRAVA Muro versión 2: pantalla y memoria del armado del muro en voladizo
Agente: codex
Archivos: apps/frava-muro/src/ui/menu.js, apps/frava-muro/src/ui/pantallas/Armado.js (nuevo), apps/frava-muro/src/ui/datos.js, apps/frava-muro/App.js, apps/frava-muro/app.json, apps/frava-muro/src/config.js, apps/frava-muro/src/draw/memoriaArmado.js (nuevo), apps/frava-muro/src/draw/croquisArmado.js (nuevo), apps/frava-muro/tools/memorias_muro.js, apps/frava-muro/test/*.test.js, web/inicio/index.html
Depende de: 119 (integrada).
Pruebas: `codex/tareas/120.pruebas.sh`

## Pedido del usuario

> «Agregar un motor completo como GEO5; lleguemos a un súper modelo.»

La 119 dejó el motor `armado`. Esta tarea lo lleva a la app y a la memoria.

## Antes de escribir código

- Lee `codex/tareas/097-*.md` y su resultado: mismo patrón de pantallas y memorias (`BotonesMemoria`, documento
  base, orden de secciones, tabla de datos con origen). **Reutiliza**; no copies el documento base.
- Lee `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-muro/tools/validar_memorias_muro_v2.py`: etiquetas exactas, decimales, citas, frases y los seis
  casos. **No modifiques** ningún validador.

## 1. Menú y pantalla

Obra nueva en el grupo «Contención y taludes», después de `voladizo`, con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `armado` | Armado del muro en voladizo | Acero de la pantalla, la puntera y el talón con cargas mayoradas |

`Armado.js`: los datos de geometría y suelo de la pantalla `voladizo` (reutiliza sus campos y su ejemplo) más
hormigón, acero, recubrimientos y diámetros. Si la app ya guarda los datos del muro en voladizo, esta pantalla parte
de ellos. Muestra, por elemento (pantalla, refuerzo horizontal, puntera, talón, temperatura): cortante y su
resistencia, momento, acero adoptado, «Ø diámetro c/ separación» y «Cumple» o «No cumple»; del talón, además, en qué
cara va el acero. Incluye el croquis de la sección con las barras. Muestra la línea de norma, avisos y notas, y
desactiva la memoria si el motor da `ok: false`. Ejemplo inicial: `armado-base`.

## 2. Croquis

`croquisArmado.js`: SVG a escala de la sección del muro (pantalla, zapata, relleno) con el acero principal de cada
elemento en su cara de tracción (pantalla: cara del relleno; puntera: abajo; talón: la que diga `cara`), el refuerzo
horizontal como puntos y un rótulo «Ø d c/ s» por armadura. Grosores de línea como en las demás memorias. Lo usan la
pantalla y la memoria.

## 3. Memoria

`memoriaArmado.js`, con el documento base de Muro y el mismo orden de secciones. Etiquetas, decimales, citas y frases:
las del validador. Las filas sin valor (`null`) van con «—». Método explica la mayoración (C.9-2), que la «zapata
rígida» con presión lineal es una hipótesis y que la combinación sísmica «no se evalúa» en el armado. La fila del
talón dice «cara superior» o «cara inferior». La memoria incluye el croquis.

`tools/memorias_muro.js` escribe, además de los casos de la versión 1:

| Id | Caso de `validar_muro_v2.py` |
|---|---|
| `armado-base` | `arm-base` |
| `armado-inclinado` | `arm-inclinado` |
| `armado-una-capa` | `arm-una-capa` |
| `armado-pantalla-delgada` | `arm-delgado` |
| `armado-zapata-delgada` | `arm-zapata-delgada` |
| `armado-fy280` | `arm-fy280` |

## 4. Versión y web

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.
`web/inicio/index.html`: la tarjeta de Muro pasa a decir «Muros de contención con su armado, gaviones y taludes». No
cambies ninguna otra tarjeta.

## Fuera de alcance

- Lámina y DXF del armado (tarea posterior). Los números del motor.
- `.github/`, los validadores de Claude, los íconos y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/120.pruebas.sh` debe terminar con código 0.
