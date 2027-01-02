# 110 · FRAVA Losa: lámina de armado del panel con vista 3D y planilla de aceros
Agente: codex
Archivos: apps/frava-losa/src/draw/planosLosa.js (nuevo), apps/frava-losa/src/draw/acerosLosa.js (nuevo), apps/frava-losa/tools/planos_losa.js (nuevo), apps/frava-losa/src/ui/pantallas/Plano.js (nuevo), apps/frava-losa/src/ui/menu.js, apps/frava-losa/App.js, apps/frava-losa/test/planosLosa.test.js (nuevo)
Depende de: 109 y 095 (integradas).
Pruebas: `codex/tareas/110.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 108 y la 109 dejaron el cálculo, las pantallas y las memorias de FRAVA Losa. Falta la lámina de armado del panel
sobre vigas o muros y su planilla de aceros. La losa sin vigas (método directo) no lleva lámina: el motor no la arma.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- `apps/frava-losa/tools/validar_planos_losa.py`. Es de Claude y no se modifica. Define el contrato, las capas, los
  rótulos, la convención de bordes y los casos. Reutiliza las reglas comunes de
  `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092) y `apps/frava-pavimento/src/draw/planosPavimento.js`
  (tarea 095): la misma mecánica de láminas con `dxfLaminaComun`, varias ventanas con cajetín «Indicadas» y la vista
  isométrica con `vista3d`. Reutilízalas; no las copies.
- Las capas `S-CONC` y `S-CONC-RBAR` ya están en la plantilla. No hace falta tocar la plantilla.

## Contrato `node tools/planos_losa.js entrada.json carpeta`

La entrada es una lista de `{id, proyecto, extensionSuperior, panel}`:
- `panel` es la entrada del cálculo `panel` del motor de la 108;
- `extensionSuperior` es la longitud de las barras superiores, en m, medida desde la cara del apoyo hacia el panel.
  **Es un dato del proyectista:** la fuente del método no la fija y la app no la calcula ni propone un valor. Debe ser
  mayor que cero y no mayor que la mitad de la luz corta.

Por cada caso escribe `<id>-losa.dxf` y `<id>-aceros.csv`. Si el cálculo da `ok: false` o la extensión no es válida,
termina con código ≠ 0 y un mensaje en español.

## Convención de la planta

- El lado largo `lb` va horizontal y el corto `la` vertical.
- Los bordes largos son el de abajo y el de arriba; los cortos, el izquierdo y el derecho.
- Bordes continuos de cada caso: ficha `codex/fuentes/losa.md` §2.2. Con un solo borde largo continuo, es el de arriba;
  con un solo borde corto continuo, es el derecho. Es la convención de `esquemaBordes` de `src/draw/memoriaPanel.js`
  (tarea 109): reutiliza su tabla de bordes, no la copies.
- Las barras «cortas» son las paralelas a `la` (resisten `Ma`) y se dibujan verticales; las «largas» son las paralelas a
  `lb` (resisten `Mb`) y se dibujan horizontales.

## Grupos de armado

| Posición | Armado del motor | Dónde | Cantidad | Longitud |
|---|---|---|---|---|
| `Inferior corta` | `aPos` | todo el panel | `⌊lb/s⌋ + 1` | `la` |
| `Inferior larga` | `bPos` | todo el panel | `⌊la/s⌋ + 1` | `lb` |
| `Superior corta continua` | `aNeg` | cada borde largo continuo | `⌊lb/s⌋ + 1` por borde | `extensionSuperior` |
| `Superior corta discontinua` | `aNegDiscontinuo` | cada borde largo discontinuo | `⌊lb/s⌋ + 1` por borde | `extensionSuperior` |
| `Superior larga continua` | `bNeg` | cada borde corto continuo | `⌊la/s⌋ + 1` por borde | `extensionSuperior` |
| `Superior larga discontinua` | `bNegDiscontinuo` | cada borde corto discontinuo | `⌊la/s⌋ + 1` por borde | `extensionSuperior` |

`s` es la separación que da el motor para ese armado. Un grupo sin bordes no existe: no se dibuja ni va en la planilla.

## 1. Lámina A3 `<id>-losa.dxf` (`src/draw/planosLosa.js`)

**Reglas comunes de la 092 y la 095:**
- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Losa v…` y `ESCALA` = `Indicadas`;
- cada ventana lleva dentro su rótulo `Escala 1:N` con escala normalizada (`elegirEscala`), o `Sin escala`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar».

**Vista 1, «PLANTA»:**
- contorno cerrado `lb × la` en `S-CONC`;
- cada borde se distingue a la vista: el continuo con un achurado o doble trazo y el discontinuo con trazo simple. La
  leyenda lleva los textos `Borde continuo` y `Borde discontinuo` (solo los que existan en el caso);
- **una barra representativa por grupo y por borde**, como línea de dos puntos en `S-CONC-RBAR`, con su línea de
  reparto en `C-ANNO-DIMS`:
  - `Inferior corta`: vertical, de borde a borde (`la`);
  - `Inferior larga`: horizontal, de borde a borde (`lb`);
  - superiores cortas: verticales, de longitud `extensionSuperior`, con un extremo en su borde largo;
  - superiores largas: horizontales, de longitud `extensionSuperior`, con un extremo en su borde corto;
- las barras inferiores y las superiores se distinguen por el tipo de línea, y la leyenda lo dice;
- junto a cada barra, su rótulo con este texto exacto: `{Posición}: Ø{diametro} c/{s} mm`. Por ejemplo, `Superior corta
  continua: Ø10 c/290 mm`. Cuando un grupo tiene dos bordes basta un rótulo;
- cotas de `lb`, `la` y `extensionSuperior`, con dos decimales.

**Vista 2, «SECCIÓN»** por la luz corta:
- contorno cerrado `la × h` en `S-CONC`;
- la barra inferior y las superiores de sus bordes en `S-CONC-RBAR`;
- el rótulo `h = {h} mm` y el recubrimiento.

**Vista 3, «VISTA ISOMÉTRICA», «Sin escala»:** el panel, con al menos 8 trazos en `C-ANNO-ISOM`.

**Cuadro de datos:** `f'c`, `fy`, caso de bordes, `qu`, los momentos de diseño, el acero mínimo, el espesor mínimo y la
norma («ACI 318-08, según NSR-10 Título C»).

**Notas:**
- «Armado de la franja central por el método de coeficientes (NSR-10 C.13.9).»
- «La longitud de las barras superiores es un dato del proyectista.»
- «Anclajes, empalmes, ganchos y el armado de las franjas de borde los define el calculista.»

## 2. Planilla de aceros `<id>-aceros.csv` (`src/draw/acerosLosa.js`)

CSV en UTF-8, con la primera fila `Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg`:
- una fila por grupo existente, con el nombre de la tabla de grupos en `Posicion`;
- la fila `Total`, con diámetro, cantidad y longitud vacíos y el peso total;
- longitud con 2 decimales y peso con 1;
- peso de la fila: cantidad × longitud × `π·db²/4 × 7850 kg/m³`;
- no incluye anclajes, empalmes ni ganchos: los agrega el calculista. La pantalla lo dice en una nota.

## 3. Pantalla `Plano.js`

Una obra nueva en el menú, «Plano del panel»: «Lámina de armado y planilla de aceros del panel sobre vigas o muros»,
entregables `['Plano', 'DXF', 'Aceros']`.
- pide los datos del panel y la extensión de las barras superiores. Este campo empieza vacío, con el rótulo «dato del
  proyectista», y sin él no hay plano;
- muestra el resumen del cálculo;
- sección «Plano» con `BotonesPlano` (Ver plano, PDF A3 y DXF) y botón «Planilla de aceros (CSV)»;
- sin plano ni planilla si el cálculo da `ok: false`.

## Pruebas de aceptación

`bash codex/tareas/110.pruebas.sh`. Deben pasar todas, también los validadores DXF de Pavimento y Vial.

## Fuera de alcance

- IFC y modelos de Revit.
- Lámina del método directo.
- Despiece, anclajes, empalmes y ganchos dibujados.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/`, la plantilla de láminas ni los
  cálculos de la 108.
