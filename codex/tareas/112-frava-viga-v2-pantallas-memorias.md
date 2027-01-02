# 112 · FRAVA Viga versión 2: pantallas y memorias de sección T y L, dos capas y alternativas hasta 15 m
Agente: codex
Archivos: apps/frava-viga/src/ui/menu.js, apps/frava-viga/src/ui/pantallas/FlexionT.js (nuevo), apps/frava-viga/src/ui/pantallas/FlechaT.js (nuevo), apps/frava-viga/src/ui/pantallas/Alternativas.js (nuevo), apps/frava-viga/src/ui/datos.js, apps/frava-viga/App.js, apps/frava-viga/app.json, apps/frava-viga/src/config.js, apps/frava-viga/src/draw/memoriaFlexionT.js (nuevo), apps/frava-viga/src/draw/memoriaFlechaT.js (nuevo), apps/frava-viga/src/draw/memoriaAlternativas.js (nuevo), apps/frava-viga/src/draw/documentoViga.js, apps/frava-viga/tools/memorias_viga.js, apps/frava-viga/test/*.test.js, web/inicio/index.html
Depende de: 111 (integrada).
Pruebas: `codex/tareas/112.pruebas.sh`

## Pedido del usuario

> «Incluye un montón de soluciones para vigas de más luz, hasta 15 metros, distintas secciones, una variedad de
> hormigones desde H-10 hasta H-35.»

La 111 dejó el motor (`flexionT`, `flechaT`, `alternativas`). Esta tarea lo lleva a la app: tres pantallas nuevas y
sus memorias. Lo que ya existe (Flexión, Cortante, Flecha, Plano) no cambia.

## Antes de escribir código

- Lee `codex/tareas/106-frava-viga-app-memorias-web.md` y su resultado: las pantallas y memorias nuevas siguen el
  mismo patrón (`BotonesMemoria`, `documentoViga.js`, orden de secciones, tabla de datos con origen).
  **Reutiliza**; no copies funciones.
- Lee `codex/fuentes/v2-hormigon.md` (§1, §2 y §6) para las citas, y `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-viga/tools/validar_memorias_viga_v2.py`. Define las etiquetas exactas, los decimales, las citas, las
  columnas de la tabla de alternativas y los cinco casos. **No lo modifiques**, ni `validar_viga_v2.py`.

## 1. Menú y pantallas

Tres obras nuevas en el grupo «Vigas», después de `flecha` y antes de `plano`, con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `flexionT` | Flexión en T, L y dos capas | Viga con losa, sección T aislada o rectangular con acero en dos capas |
| `flechaT` | Flecha en T y en voladizo | Flecha de una sección T o L, y de un voladizo rectangular |
| `alternativas` | Alternativas hasta 15 m | Tabla de soluciones por hormigón y sección para una luz y sus cargas |

**`FlexionT.js`.** Selector de forma (rectangular, T, L, aislada) que muestra sólo los campos de esa forma. `Mu`,
materiales, recubrimiento, estribo, diámetro, separación entre capas y, opcional, el arreglo a revisar (barras en la
capa inferior y en la segunda). Muestra `bf`, `d`, máximo de barras por capa, aceros, barras por capa, si el bloque
queda en el ala o entra en el alma, `εt`, `φ`, `φMn` y cada comprobación. Ejemplo inicial: el caso `viga-t`.

**`FlechaT.js`.** Los mismos datos de sección, apoyo (simple o voladizo; el voladizo sólo con sección rectangular),
`L`, `wD`, `wL`, barras por capa, fracción sostenida, `ξ` y los dos límites. Ejemplo inicial: `viga-t-flecha`.

**`Alternativas.js`.**
- Datos: `L` (hasta 15 m), apoyo, `wD` sin peso propio, `wL`, altura máxima, paso de altura, peso unitario 24 kN/m³.
- Hormigones: casillas H-10, H-12,5, H-15, H-17,5, H-20, H-21, H-25, H-30 y H-35, todas marcadas al inicio; `f'c` es
  el número de la designación, en MPa.
- Secciones: anchos rectangulares a elegir entre 250, 300, 350, 400 y 500 mm (marcados 300 y 400), y una casilla
  «Con losa (T)» que pide `hf` y la distancia libre al alma vecina y agrega una sección T por cada ancho marcado.
- Diámetros a probar: 16, 20, 25 y 32 mm (marcados 20, 25 y 32).
- Resultado: una tarjeta por fila con hormigón, sección, `bw × h`, armadura, `φMn` frente a `Mu`, flecha total frente
  a su límite, hormigón (m³/m) y acero (kg/m), y su estado. Las filas con `f'c < 17 MPa` dicen
  «No admisible como hormigón estructural (f'c < 17 MPa, C.1.1.1)».
- Un botón por fila «Revisar en Flexión T» es opcional; si lo haces, no dupliques el cálculo.

Las tres pantallas muestran la línea de norma, avisos y notas, y desactivan la memoria si el motor da `ok: false`.

## 2. Notas y avisos del motor (sin cambiar números)

Si la 111 no las dejó, agrégalas en `observaciones.js` (archivo de la 111, puedes tocarlo sólo para esto):

- `alternativas`, notas:
  - «Cada fila es la menor altura, en pasos del paso indicado, con la que cumplen flexión, cortante máximo y flecha;
    no es un diseño completo: faltan estribos, anclajes y detalles.»
  - «f'c se toma igual al número de la designación del hormigón; el calculista confirma esa equivalencia.»
  - «Los hormigones con f'c menor que 17 MPa no son admisibles como hormigón estructural (C.1.1.1).»
- `flexionT`, nota: «El ancho efectivo del ala es el de C.8.12; la resistencia se obtiene de las hipótesis de C.10.2.»

## 3. Memorias

Una por tipo, con la base de `documentoViga.js` y el mismo orden de secciones. Etiquetas, decimales y citas: las del
validador. Puntos propios:

- **Flexión T:** además de las filas numéricas, la fila «Bloque de compresión» con «En el ala» o «Entra en el alma».
  Si no hay solución, las filas numéricas que no existen van con «—».
- **Flecha T:** como la memoria de flecha, con «Distancia a la fibra traccionada yt».
- **Alternativas:** en Resultados, una tabla con `<th>` en este orden: Hormigón, Sección, bw (mm), h (mm), Armadura,
  Mu (kN·m), φMn (kN·m), Flecha total (mm), Hormigón por metro (m³/m), Acero por metro (kg/m), Estado.
  - Una fila `<tr>` por fila del motor, en su mismo orden.
  - «Sección» empieza con el número de sección (1, 2, …) y sigue con su forma y ancho, por ejemplo «3 · T 300».
  - «Armadura»: «4 ϕ 25» con una capa y «4 + 2 ϕ 25» con dos.
  - «Estado»: «Cumple», «No admisible» o «Sin solución». Sin solución o no admisible: de h a acero va «—».
  - Decimales: bw y h 0; Mu y φMn 1; flecha 2; hormigón 3; acero 1.
  - Las celdas `<td>` de esta tabla son exactamente once.
  - Verificaciones: cuántas filas cumplen, cuántas no son admisibles y cuántas quedan sin solución. No lleva
    veredicto global.

`tools/memorias_viga.js` escribe, además de los cuatro casos de la versión 1:

| Id | Tipo | Caso |
|---|---|---|
| `viga-t` | flexionT | `t-ala` de `validar_viga_v2.py` |
| `viga-dos-capas` | flexionT | `rect-dos-capas` |
| `viga-t-flecha` | flechaT | `fl-t` |
| `viga-voladizo-flecha` | flechaT | `fl-voladizo` |
| `viga-alternativas` | alternativas | `alt-12` |

## 4. Versión

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.
`web/inicio/index.html`: la tarjeta de Viga pasa a decir «Vigas: flexión, cortante, flecha, sección T y alternativas
hasta 15 m». No cambies ninguna otra tarjeta.

## Fuera de alcance

- La lámina de la sección T y de dos capas (tarea posterior). Los números del motor.
- `.github/`, los validadores de Claude, los íconos y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/112.pruebas.sh` debe terminar con código 0.
