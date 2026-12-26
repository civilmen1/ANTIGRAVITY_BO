# 107 · FRAVA Viga: lámina de armado con vista 3D y planilla de aceros
Agente: codex
Archivos: apps/frava-viga/src/draw/planosViga.js (nuevo), apps/frava-viga/src/draw/acerosViga.js (nuevo), apps/frava-viga/tools/planos_viga.js (nuevo), apps/frava-viga/src/ui/pantallas/Plano.js (nuevo), apps/frava-viga/src/ui/menu.js, apps/frava-viga/App.js, apps/frava-viga/test/planosViga.test.js (nuevo)
Depende de: 106 y 095 (integradas).
Pruebas: `codex/tareas/107.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 105 y la 106 dejaron el cálculo, las pantallas y las memorias de FRAVA Viga. Falta la lámina de armado y la
planilla de aceros.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- `apps/frava-viga/tools/validar_planos_viga.py`. Es de Claude y no se modifica. Define el contrato, las capas, los
  rótulos y los casos. Reutiliza las reglas comunes de `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092) y `apps/frava-pavimento/src/draw/planosPavimento.js`
  (tarea 095): la misma mecánica de láminas con `dxfLaminaComun`, varias ventanas con cajetín «Indicadas» y la vista
  isométrica con `vista3d`. Reutilízalas; no las copies.
- Las capas `S-CONC` y `S-CONC-RBAR` ya están en la plantilla. No hace falta tocar la plantilla.

## Contrato `node tools/planos_viga.js entrada.json carpeta`

La entrada es una lista de `{id, proyecto, luz, flexion, cortante}`:
- `luz` es la luz de la viga, en m;
- `flexion` y `cortante` son las entradas de esos dos cálculos del motor de la 105, con la misma sección.

Por cada caso escribe `<id>-viga.dxf` y `<id>-aceros.csv`. Si alguno de los dos cálculos da `ok: false`, o la flexión
no tiene armado (`barras: null`), termina con código ≠ 0 y un mensaje en español.

## 1. Lámina A3 `<id>-viga.dxf` (`src/draw/planosViga.js`)

**Reglas comunes de la 092 y la 095:**
- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Viga v…` y `ESCALA` = `Indicadas`;
- cada ventana lleva dentro su rótulo `Escala 1:N` con escala normalizada (`elegirEscala`), o `Sin escala`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar».

**Vista 1, «SECCIÓN»:**
- contorno cerrado `b × h` en `S-CONC`;
- si hay estribos, el estribo como polilínea cerrada en `S-CONC-RBAR`, por su cara exterior:
  `(b − 2·recubrimiento) × (h − 2·recubrimiento)`;
- un círculo por barra de tracción en `S-CONC-RBAR`, de radio `diametro/2`, abajo y repartidas en el ancho útil;
- cotas de `b` y `h` con dos decimales y del recubrimiento;
- rótulos con este texto exacto: `{barras} Ø{diametro}` y `Estribos Ø{estribo} c/{s} mm`; sin estribos, `Sin estribos
  por cálculo`.

**Vista 2, «ALZADO»:**
- contorno cerrado `luz × h` en `S-CONC`;
- la barra inferior como línea en `S-CONC-RBAR`;
- cada estribo como una línea vertical de dos puntos en `S-CONC-RBAR`, de alto `h − 2·recubrimiento`:
  `⌊luz/s⌋ + 1` estribos a separación `s`, centrados en la luz;
- cota de la luz con dos decimales.

**Vista 3, «VISTA ISOMÉTRICA», «Sin escala»:** la viga, con al menos 8 trazos en `C-ANNO-ISOM`.

**Cuadro de datos:** `f'c`, `fy`, `Mu`, `φMn`, `Vu`, `φVn`, acero provisto, longitud de desarrollo y la norma («ACI
318-08, según NSR-10 Título C»).

**Notas:** «Armado de la sección de momento y cortante máximos; el despiece a lo largo de la viga lo define el
calculista.» y «El acero superior y los portaestribos no se calculan.».

## 2. Planilla de aceros `<id>-aceros.csv` (`src/draw/acerosViga.js`)

CSV en UTF-8, con la primera fila `Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg`:

| Posicion | Contenido |
|---|---|
| `Inferior` | las barras de tracción, de longitud `luz` |
| `Estribo` | `⌊luz/s⌋ + 1` estribos; longitud = perímetro de la cara exterior. La fila no va si no hay estribos |
| `Total` | diámetro, cantidad y longitud vacíos; el peso total |

- Longitud con 2 decimales y peso con 1.
- Peso de la fila: cantidad × longitud × `π·db²/4 × 7850 kg/m³`.
- No incluye anclajes, empalmes ni ganchos: los agrega el calculista. La pantalla lo dice en una nota.

## 3. Pantalla `Plano.js`

Una obra nueva en el menú, «Plano de la viga»: «Lámina de armado y planilla de aceros con la sección de Flexión y
Cortante», entregables `['Plano', 'DXF', 'Aceros']`.
- pide la luz y los datos de flexión y de cortante, con una sola sección para los dos;
- muestra el resumen de los dos cálculos;
- sección «Plano» con `BotonesPlano` (Ver plano, PDF A3 y DXF) y botón «Planilla de aceros (CSV)»;
- sin plano ni planilla si algún cálculo da `ok: false` o la flexión no tiene armado.

## Pruebas de aceptación

`bash codex/tareas/107.pruebas.sh`. Deben pasar todas, también los validadores DXF de Pavimento y Vial.

## Fuera de alcance

- IFC y modelos de Revit.
- Despiece, anclajes, empalmes y ganchos dibujados.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/`, la plantilla de láminas ni los
  cálculos de la 105.
