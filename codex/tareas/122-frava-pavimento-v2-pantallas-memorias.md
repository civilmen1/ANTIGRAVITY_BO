# 122 · FRAVA Pavimento versión 2: pantallas y memorias de la losa rígida, juntas, pasadores y barras de amarre
Agente: codex
Archivos: apps/frava-pavimento/src/ui/menu.js, apps/frava-pavimento/src/ui/pantallas/Losa.js (nuevo), apps/frava-pavimento/src/ui/pantallas/Juntas.js (nuevo), apps/frava-pavimento/src/ui/pantallas/Pasadores.js (nuevo), apps/frava-pavimento/src/ui/pantallas/Amarre.js (nuevo), apps/frava-pavimento/src/ui/pantallas/CalculoPavimento.js, apps/frava-pavimento/src/ui/datos.js, apps/frava-pavimento/App.js, apps/frava-pavimento/app.json, apps/frava-pavimento/src/config.js, apps/frava-pavimento/src/draw/memoriaLosa.js (nuevo), apps/frava-pavimento/src/draw/memoriaJuntas.js (nuevo), apps/frava-pavimento/src/draw/memoriaPasadores.js (nuevo), apps/frava-pavimento/src/draw/memoriaAmarre.js (nuevo), apps/frava-pavimento/src/draw/documentoPavimento.js, apps/frava-pavimento/tools/memorias_pavimento.js, apps/frava-pavimento/test/*.test.js, web/inicio/index.html
Depende de: 121 (integrada).
Pruebas: `codex/tareas/122.pruebas.sh`

## Pedido del usuario

> «Pavimento rígido y pavimento flexible con todo.»

La 121 dejó el motor (`losa`, `juntas`, `pasadores`, `amarre`). Esta tarea lo lleva a la app y a las memorias.

## Antes de escribir código

- Lee `codex/tareas/094-*.md` y su resultado: mismo patrón de pantallas y memorias (`BotonesMemoria`,
  `documentoPavimento.js`, orden de secciones, tabla de datos con origen). **Reutiliza**.
- Lee `codex/fuentes/v2-pavimento.md`, secciones (a), (b), (c) y (e), para las fórmulas y las páginas que cita la
  memoria, y `codex/ESTANDAR-ENTREGABLES.md`, «Memorias».
- Lee `apps/frava-pavimento/tools/validar_memorias_pavimento_v2.py`: etiquetas exactas, decimales, citas, frases y
  los diez casos. **No modifiques** ningún validador.

## 1. Menú y pantallas

Grupo nuevo «Losa de hormigón», después de «Pavimentos», con entregable `['Memoria']`:

| Id | Título | Descripción |
|---|---|---|
| `losa` | Esfuerzos en la losa | Carga en esquina, interior y borde (Westergaard), alabeo térmico y fatiga |
| `juntas` | Juntas transversales | Longitud máxima de losa, abertura de la junta y tracción por fricción |
| `pasadores` | Pasadores | Diámetro y longitud por espesor, reparto de la carga y esfuerzo portante |
| `amarre` | Barras de amarre | Acero, separación y longitud en la junta longitudinal |

Reglas comunes:
- Si la app ya tiene el espesor de la losa y el `k` de la obra `rigido`, las cuatro pantallas parten de ellos (en
  unidades SI); el usuario puede cambiarlos.
- Cada dato con valor por omisión de la fuente lo dice junto al campo (por ejemplo «ejemplo de la fuente» o «valor
  superior del intervalo»).
- `Losa`: el alabeo y la fatiga son secciones opcionales que se activan con un interruptor. Las deflexiones llevan
  la advertencia de la nota.
- `Juntas`: selector de base (granular o estabilizada) y de agregado grueso para `αt` (cuarzo 11,9; arenisca 11,7;
  grava 10,8; granito 9,5; basalto 8,6; caliza 6,8 ×10⁻⁶/°C, tabla a.3 de la ficha) con opción de escribir el
  valor; selector de `ε` con la tabla a.2 (por tracción indirecta) y opción de escribirlo.
- `Pasadores`: muestra el reparto como una tabla corta (pasador, distancia, factor, carga) y un croquis en planta
  de la junta con los pasadores.
- `Amarre`: selector de barra y de grado; dice si la longitud viene de la tabla FHWA o de la adherencia.
- Todas muestran la fuente, avisos y notas, y desactivan la memoria si el motor da `ok: false`.

Ejemplos iniciales: `losa-westergaard`, `juntas-corta`, `pasadores-borde`, `amarre-fhwa`.

## 2. Memorias

Una por tipo, con la base de `documentoPavimento.js` y el mismo orden de secciones. Etiquetas, decimales, citas y
frases: las del validador. Método transcribe las fórmulas con su página de la fuente (forma «MAR p. 44») y declara
la fuente con la frase de la nota («Métodos de análisis de pavimentos rígidos…»). Las filas sin valor van con «—»;
las repeticiones sin límite, con «ilimitadas». En `pasadores`, la memoria incluye la tabla de reparto y el croquis.
Esfuerzos de losa en kPa sin decimales y deflexiones en mm con tres.

`tools/memorias_pavimento.js` escribe, además de los casos de la versión 1:

| Id | Tipo | Caso de `validar_pavimento_v2.py` |
|---|---|---|
| `losa-westergaard` | losa | `losa-mar` |
| `losa-alabeo` | losa | `losa-alabeo` |
| `losa-fatiga` | losa | `losa-fatiga-media` |
| `losa-fatiga-ilimitada` | losa | `losa-fatiga` |
| `juntas-larga` | juntas | `jun-base` |
| `juntas-corta` | juntas | `jun-corta` |
| `pasadores-borde` | pasadores | `pas-base` |
| `pasadores-delgado` | pasadores | `pas-delgado` |
| `amarre-fhwa` | amarre | `ama-mar-4` |
| `amarre-sin-tabla` | amarre | `ama-fy420` |

## 3. Versión y web

`app.json`: `version` «1.1.0» y `android.versionCode` 2. `src/config.js`: `APP_VERSION = '1.1.0'`.
`web/inicio/index.html`: la tarjeta de Pavimento pasa a decir «Pavimentos AASHTO 93, esfuerzos en la losa, juntas,
pasadores y barras de amarre». No cambies ninguna otra tarjeta.

## Fuera de alcance

- Lámina de juntas y exportaciones (tarea posterior). Los números del motor. Road Note 31 y acero de losas.
- `.github/`, los validadores de Claude, los íconos y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/122.pruebas.sh` debe terminar con código 0.
