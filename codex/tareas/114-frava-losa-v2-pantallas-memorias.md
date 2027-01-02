# 114 · FRAVA Losa versión 2: pantallas y memorias de losa en una dirección, voladizo y nervada
Agente: codex
Archivos: apps/frava-losa/src/ui/menu.js, apps/frava-losa/src/ui/pantallas/UnaDireccion.js (nuevo), apps/frava-losa/src/ui/pantallas/Nervada.js (nuevo), apps/frava-losa/src/ui/datos.js, apps/frava-losa/App.js, apps/frava-losa/app.json, apps/frava-losa/src/config.js, apps/frava-losa/src/draw/memoriaUnaDireccion.js (nuevo), apps/frava-losa/src/draw/memoriaNervada.js (nuevo), apps/frava-losa/src/draw/documentoLosa.js, apps/frava-losa/tools/memorias_losa.js, apps/frava-losa/test/*.test.js
Depende de: 113 (integrada).
Pruebas: `codex/tareas/114.pruebas.sh`

## Pedido del usuario

> «Todo tipo de losas: nervadas, aligeradas, losas macizas, apoyadas en vigas perimetrales o en voladizo.»

La 113 dejó el motor (`unaDireccion`, `nervada`). Esta tarea lo lleva a la app: dos pantallas nuevas y sus memorias.
Lo que ya existe (Panel, Losa sin vigas, Plano) no cambia.

## Antes de escribir código

- Lee `codex/tareas/109-frava-losa-app-memorias-web.md` y su resultado: mismo patrón de pantallas y memorias
  (`BotonesMemoria`, `documentoLosa.js`, orden de secciones, tabla de datos con origen). **Reutiliza**.
- Lee `codex/fuentes/v2-hormigon.md` (§4 y §5) y `codex/fuentes/losa.md` para las citas, y
  `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-losa/tools/validar_memorias_losa_v2.py`. Define las etiquetas exactas, los decimales, las citas y
  los siete casos. **No lo modifiques**, ni `validar_losa_v2.py`.

## 1. Menú y pantallas

Dos obras nuevas en el grupo «Losas», después de `directo` y antes de `plano`, con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `unaDireccion` | Losa maciza en una dirección | Tramo simple, continuo o en voladizo: armado por metro, cortante y espesor |
| `nervada` | Losa nervada | Nervios vaciados en sitio: geometría, acero por nervio, cortante y loseta |

**Comunes.** Selector de tramo (simple, extremo, interior, voladizo). Con `extremo` aparecen el número de vanos y el
apoyo exterior (libre, viga, columna); con `interior`, el número de vanos. `ln`, cargas, materiales, recubrimiento y
diámetro. Línea de norma, avisos, notas y memoria desactivada si el motor da `ok: false`.

**`UnaDireccion.js`.** `h`. Muestra `qu`, el acero mínimo, cada franja que exista (momento, acero, «ϕ db c/ s» y
`φMn`), el acero de repartición, el cortante y el espesor mínimo, cada uno con «Cumple» o «No cumple».
Ejemplo inicial: `losa-maciza`.

**`Nervada.js`.** `h`, `hf`, `bw`, `s`, aligeramiento (permanente o removible) y su peso. Muestra primero la
geometría de C.8.13 con cada límite y su «Cumple» o «No cumple», luego las viguetas de repartición, la carga por
nervio, las barras inferiores, el acero superior en cada apoyo, el cortante, la altura mínima y el acero de la
loseta. Ejemplo inicial: `losa-nervada`.

## 2. Memorias

Una por tipo, con la base de `documentoLosa.js` y el mismo orden de secciones. Etiquetas, decimales y citas: las del
validador. Las filas de una franja o apoyo que no existe en ese tramo van con «—». En la losa nervada, Método debe
decir que los límites dimensionales son los de NSR-10 C.8.13, «distintos de los de ACI 318».

`tools/memorias_losa.js` escribe, además de los cuatro casos de la versión 1:

| Id | Tipo | Caso de `validar_losa_v2.py` |
|---|---|---|
| `losa-maciza` | unaDireccion | `mac-simple` |
| `losa-continua` | unaDireccion | `mac-extremo-corta` |
| `losa-voladizo` | unaDireccion | `mac-voladizo` |
| `losa-maciza-delgada` | unaDireccion | `mac-delgada` |
| `losa-nervada` | nervada | `ner-simple` |
| `losa-nervada-continua` | nervada | `ner-extremo` |
| `losa-nervada-geometria` | nervada | `ner-removible` |

## 3. Versión

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.

## Fuera de alcance

- Lámina de la losa en una dirección y de la nervada (tarea posterior). Los números del motor.
- `web/inicio/index.html` (lo actualiza Claude al integrar), `.github/`, los validadores de Claude, los íconos y las
  demás apps.
- Vigueta pretensada y losa sobre el terreno.

## Pruebas de aceptación

`bash codex/tareas/114.pruebas.sh` debe terminar con código 0.
