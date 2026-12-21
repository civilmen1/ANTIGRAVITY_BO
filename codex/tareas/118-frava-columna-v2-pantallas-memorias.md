# 118 · FRAVA Columna versión 2: pantallas y memorias de la sección circular y del refuerzo transversal
Agente: codex
Archivos: apps/frava-columna/src/ui/menu.js, apps/frava-columna/src/ui/pantallas/CalculoColumna.js, apps/frava-columna/src/ui/pantallas/Diagrama.js, apps/frava-columna/src/ui/pantallas/Verificar.js, apps/frava-columna/src/ui/pantallas/Esbeltez.js, apps/frava-columna/src/ui/pantallas/Transversal.js (nuevo), apps/frava-columna/src/ui/datos.js, apps/frava-columna/App.js, apps/frava-columna/app.json, apps/frava-columna/src/config.js, apps/frava-columna/src/draw/memoriaDiagrama.js, apps/frava-columna/src/draw/memoriaVerificar.js, apps/frava-columna/src/draw/memoriaEsbeltez.js, apps/frava-columna/src/draw/memoriaTransversal.js (nuevo), apps/frava-columna/src/draw/diagramaSvg.js, apps/frava-columna/src/draw/documentoColumna.js, apps/frava-columna/tools/memorias_columna.js, apps/frava-columna/test/*.test.js, web/inicio/index.html
Depende de: 117 (integrada).
Pruebas: `codex/tareas/118.pruebas.sh`

## Pedido del usuario

> «Columnas: tipos de secciones.»

La 117 dejó el motor: sección circular en `diagrama`, `verificar` y `esbeltez`, y el tipo nuevo `transversal`. Esta
tarea lo lleva a la app y a las memorias. Madera y acero siguen fuera: no hay norma ni lista de perfiles en la
biblioteca (`codex/HOJA-DE-RUTA-V2.md`).

## Antes de escribir código

- Lee `codex/tareas/103-*.md` y su resultado: mismo patrón de pantallas y memorias (`BotonesMemoria`,
  `documentoColumna.js`, orden de secciones, tabla de datos con origen). **Reutiliza**.
- Lee `codex/fuentes/columna.md` y la cabecera de `apps/frava-columna/tools/validar_columna_v2.py` para las citas, y
  `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-columna/tools/validar_memorias_columna_v2.py`: etiquetas exactas, decimales, citas y los nueve
  casos. **No modifiques** ningún validador.

## 1. Menú y pantallas

**Sección.** En `Diagrama`, `Verificar` y `Esbeltez`, un selector «Sección»: «Rectangular» (por omisión) o
«Circular». Con «Circular»:

- Se pide el diámetro `D` en lugar de `b` y `h`, y en el armado el número de barras (`barras`) en lugar de las barras
  por cara. Al cambiar de sección se conservan los demás datos.
- El refuerzo transversal ofrece «Estribos» o «Espiral». Si el usuario elige espiral con menos de 6 barras, el motor
  lo rechaza y la pantalla muestra su mensaje.
- `Verificar` muestra el momento compuesto `Mu = √(Mux² + Muy²)` y no menciona a Bresler.
- Sólo se ofrece el botón de memoria: plano, DXF y planilla de aceros quedan para la sección rectangular.
- El croquis de la sección, donde lo haya, dibuja el círculo con sus barras.

Corrige la descripción de `diagrama` en el menú: «Curva φPn–φMn de una columna rectangular o circular y sus puntos
notables».

**Obra nueva `transversal`**, en el grupo «Columnas» después de `esbeltez`, con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `transversal` | Refuerzo transversal | Diámetro y separación de estribos o paso y cuantía de la espiral |

`Transversal.js`: selector de sección y de refuerzo (la espiral sólo con sección circular), dimensiones, diámetro
longitudinal, diámetro transversal y separación o paso; con espiral, además `fc`, `fyt` y recubrimiento. Muestra cada
límite junto al valor dado y «Cumple» o «No cumple»; con espiral, también el paso máximo que da la cuantía mínima.
Ejemplo inicial: `transversal-estribos`. Muestra la línea de norma, avisos y notas, y desactiva la memoria si el
motor da `ok: false`.

## 2. Memorias

Con la base de `documentoColumna.js` y el mismo orden de secciones. Etiquetas, decimales y citas: las del validador.

- **Sección circular** (`memoriaDiagrama`, `memoriaVerificar`, `memoriaEsbeltez`): la tabla de datos lleva «Sección:
  circular» y el diámetro. Método debe decir que el bloque de compresiones es un «segmento circular» y citar C.10.9.2
  (número mínimo de barras); en esbeltez, C.10.10.1.2 (`r = 0,25·D`). `memoriaVerificar` agrega la fila «Momento
  compuesto Mu» y explica que en la sección circular los dos momentos se componen; no cita a Bresler.
- **`memoriaTransversal.js`** (nueva): con estribos cita C.7.10.5; con espiral, C.7.10.4 y C.10.9.3. Las cuantías
  volumétricas van en porcentaje con tres decimales.

Las memorias de la sección rectangular no cambian: `validar_memorias_columna.py` debe seguir en 0 fallas.

`tools/memorias_columna.js` escribe, además de los casos de la versión 1:

| Id | Tipo | Caso de `validar_columna_v2.py` |
|---|---|---|
| `circular-espiral` | diagrama | `cir-espiral` |
| `circular-estribos` | diagrama | `cir-estribos` |
| `circular-dos-momentos` | verificar | `cver-biaxial` |
| `circular-no-cumple` | verificar | `cver-no` |
| `circular-esbelta` | esbeltez | `cesb-esbelta` |
| `transversal-estribos` | transversal | `tr-estribos` |
| `transversal-estribo-delgado` | transversal | `tr-estribos-36` |
| `transversal-espiral` | transversal | `tr-espiral` |
| `transversal-espiral-abierta` | transversal | `tr-espiral-abierta` |

## 3. Versión y web

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.
`web/inicio/index.html`: la tarjeta de Columna pasa a decir «Columnas rectangulares y circulares: diagrama de
interacción, esbeltez y refuerzo transversal». No cambies ninguna otra tarjeta.

## Fuera de alcance

- Lámina, DXF y planilla de aceros de la columna circular (tarea posterior). Los números del motor.
- Columnas de madera y de acero. `.github/`, los validadores de Claude, los íconos y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/118.pruebas.sh` debe terminar con código 0.
