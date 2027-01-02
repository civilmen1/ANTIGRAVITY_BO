# 133 · FRAVA Mezclas (app 7): dosificación de hormigones ACI 211.1 comparada con la norma boliviana
Agente: codex
Archivos: apps/frava-mezclas/ (todo nuevo, salvo tools/validar_mezclas.py)
Depende de: 105 y 106 (integradas; mismo formato de app).
Pruebas: `codex/tareas/133.pruebas.sh`

## Pedido del usuario

> «Diseño de mezclas para la norma boliviana en comparación con la ACI.» «Una variedad de hormigones desde H-10 hasta H-35.»
> «Amplía todo con estas referencias.»

App nueva: motor, pantalla, memoria y planilla de dosificación. Es una sola tarea porque el motor es corto.

## Antes de escribir código

- **Fuentes:** `codex/fuentes/mezclas-tablas.md` (decisiones), `mezclas-tablas.json` (tablas) y `mezclas-aci211.md`.
- **Contrato:** `apps/frava-mezclas/tools/validar_mezclas.py`, de Claude, **no se modifica**. La función `mezcla` define los
  datos, los valores por omisión, los límites y los nombres de los resultados. `MEMORIAS`, `FILAS` y `CITAS` definen los
  documentos. Si esta tarea y el validador no coinciden, manda el validador.
- **Modelo de app:** `apps/frava-viga` y su tarea `codex/tareas/106-frava-viga-app-memorias-web.md`. Reutiliza con
  `require` relativo lo que ya existe en canal, agua y muro (`resolverCaso`, `exigir`, `crearMenu`, `BotonesMemoria`,
  `documento…`, piezas de pantalla). No lo copies.

## 1. Motor (`src/calc/`)

- `tablas.js`: las tablas de `mezclas-tablas.json`, transcritas como módulo. Una prueba propia compara ambas, valor a valor.
- `resistenciaMedia.js`: las tres reglas (`aci`, `apnb`, `cbh`).
- `mezcla.js`: agua, aire, a/c, durabilidad, cemento, grava, arena por volumen o por peso, humedad, bolsa de 50 kg y total.
- `tools/casos_mezclas.js` con el formato de las otras apps.
- Las tres reglas se calculan siempre con los mismos materiales. La que no se puede aplicar da `null` y un `motivo` en
  español: resistencia media fuera de la tabla (hacen falta mezclas de prueba), APNB sin registro con más de 35 MPa, o
  arena no positiva.
- **Avisos** cuando ocurre: no cumple resistencia, tamaño máximo o aire; se usó a/c de 14 MPa por estar debajo de la tabla;
  rige la durabilidad; se usaron valores de laboratorio en lugar de la tabla.
- **Notas** siempre: las dos ediciones del ACI 211.1; que APNB 1225001 es un anteproyecto del que se leyeron los
  comentarios (R5.4.1); lo que se tiene y lo que no de CBH-87; que la durabilidad es la de NSR-10 C.4.3.1; que f’c y fck se
  comparan con el mismo número; que las tablas son para cemento tipo I y que el resultado es punto de partida de una
  **mezcla de prueba** que debe ajustar el laboratorio; que un cemento boliviano IP cambia la relación a/c–resistencia.
  Usa las palabras de la ficha, sin escribir que la mezcla «cumple» una norma boliviana.

## 2. App

- `name: "FRAVA Mezclas"`, `slug: "frava-mezclas"`, `android.package: "com.civilmens.fravamezclas"`, `versionCode: 1`,
  `version 1.0.0`, `owner: "civilmen"`, sin `extra.eas`, `experiments.baseUrl: "/mezclas"`. Mismas dependencias y versiones
  que Viga, con `package-lock.json` para `npm ci`.
- **Íconos:** usa `web/inicio/mezclas.png` si existe; si no, copia los de Viga y avísalo.
- Marca `FRAVA · 07/10`. Portada: «Dosificación de hormigones: ACI 211.1 y norma boliviana, lado a lado.».
- **Obras** del grupo «Mezclas»:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `diseno` | Diseño de la mezcla | Cemento, agua, arena y grava por m³ y por bolsa, con las tres reglas de resistencia media | `['Memoria', 'CSV']` |
| `catalogo` | Tabla H-10 a H-35 | Los hormigones H-10, 15, 17, 20, 21, 25, 28, 30 y 35 con sus materiales | `['Memoria', 'CSV']` |

- **Diseño de la mezcla:** campos agrupados y con un ejemplo inicial que cumple (H-21, 19 mm, 75–100 mm):
  - *Hormigón:* resistencia, uso (estructural o simple), regla que decide y condiciones de ejecución CBH-87; opcional,
    desviación estándar y número de ensayos.
  - *Mezcla fresca:* tamaño máximo, asentamiento con el recomendado por tipo de elemento a la vista, aire incorporado,
    forma de la grava, reducción de agua por aditivo.
  - *Áridos y cemento:* pesos específicos, peso compactado y suelto, humedad, absorción, módulo de finura.
  - *Exposición* (F, S, P, C, con una frase que explique cada clase) y *geometría* para el tamaño máximo.
  - *Cantidad:* volumen de obra y desperdicio.
  - Los valores de laboratorio y los opcionales van en una sección plegada.
- **Resultados:** tabla de tres columnas (ACI 318-08, APNB 1225001, CBH-87) que en un teléfono de 360 px no se corta, con la
  regla elegida resaltada, la diferencia de cemento frente al ACI, la dosificación por bolsa en kg y en litros, y el total de
  obra. Las verificaciones dicen «Cumple» o «No cumple».
- **Tabla H-10 a H-35:** con los mismos áridos, una fila por hormigón y la regla elegida; H-10 y H-15 como hormigón simple.

## 3. Memoria y planilla

`tools/memorias_mezclas.js` escribe los casos de `MEMORIAS` con su HTML, JSON y `-dosificacion.csv`, y además
`mezcla-catalogo.html` y `mezcla-catalogo.csv`. Secciones de `codex/ESTANDAR-ENTREGABLES.md`, código `FZ-…` y cuadro de firmas
«FRAVA Mezclas v…». El Método muestra las ecuaciones de las tres reglas, la fuente de cada tabla y la corrección por
humedad. Incluye un gráfico SVG de barras apiladas con el volumen absoluto de agua, cemento, aire, arena y grava de las tres
reglas, con valores escritos y legible en blanco y negro.

## Fuera de alcance

- `.github/`, `web/`, los validadores de Claude y las demás apps. Los flujos del APK y de Expo Go los agrega Claude; la
  tarjeta del portal, Antigravity.
- Precios, marcas de cemento, hormigones de alta resistencia y mezclas con más de dos áridos.

## Pruebas de aceptación

`bash codex/tareas/133.pruebas.sh` debe terminar con código 0.
