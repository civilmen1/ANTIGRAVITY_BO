# 104 · FRAVA Columna: lámina de armado con el diagrama de interacción, vista 3D y planilla de aceros
Agente: codex
Archivos: apps/frava-columna/src/draw/planosColumna.js (nuevo), apps/frava-columna/src/draw/acerosColumna.js (nuevo), apps/frava-columna/tools/planos_columna.js (nuevo), apps/frava-columna/src/ui/pantallas/, apps/frava-columna/src/ui/menu.js, apps/frava-columna/test/planosColumna.test.js (nuevo), apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js
Depende de: 103 y 095 (integradas).
Pruebas: `codex/tareas/104.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 102 y la 103 dejaron el cálculo, las pantallas y las memorias de FRAVA Columna. Falta la lámina de armado y la
planilla de aceros.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- `apps/frava-columna/tools/validar_planos_columna.py`. Es de Claude y no se modifica. Define el contrato, las capas,
  los rótulos y los casos. Reutiliza las reglas comunes de `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092) y `apps/frava-pavimento/src/draw/planosPavimento.js`
  (tarea 095): la misma mecánica de láminas con `dxfLaminaComun`, varias ventanas con cajetín «Indicadas» y la vista
  isométrica con `vista3d`. Reutilízalas; no las copies.

## Contrato `node tools/planos_columna.js entrada.json carpeta`

La entrada es una lista de `{id, tipo: 'diagrama'|'verificar', proyecto, altura, separacionEstribos, datos}`:
- `datos` es la entrada del motor de la 102;
- `altura` es la altura de la columna, en m;
- `separacionEstribos` va en mm. Es un dato del calculista (NSR-10 C.7.10 y C.21): la app no la calcula.

Por cada caso escribe `<id>-columna.dxf` y `<id>-aceros.csv`. Si el motor da `ok: false`, termina con código ≠ 0 y un
mensaje en español.

## 1. Lámina A3 `<id>-columna.dxf` (`src/draw/planosColumna.js`)

**Reglas comunes de la 092 y la 095:**
- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Columna v…` y `ESCALA` = `Indicadas`;
- cada ventana lleva dentro su rótulo `Escala 1:N` con escala normalizada (`elegirEscala`), o `Sin escala`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar».

**Capa nueva** (agrégala a la plantilla como hizo la 095):

| Capa | Color ACI | Grosor (mm) | Uso |
|---|---|---|---|
| `C-ANNO-GRAF` | 7 | 0.35 | curvas de gráficos |

**Vista 1, «SECCIÓN»:**
- contorno cerrado `b × h` en `S-CONC`, `b` en horizontal;
- el estribo como polilínea cerrada en `S-CONC-RBAR`, por su cara exterior: `(b − 2·recubrimiento) × (h − 2·recubrimiento)`;
- un círculo por barra en `S-CONC-RBAR`, de radio `diametro/2`, en la posición que usa el motor: `barrasX` barras en
  cada cara perpendicular a `h` y `barrasY` capas a lo alto;
- cotas de `b` y `h` con dos decimales y del recubrimiento;
- rótulos con este texto exacto: `{total de barras} Ø{diametro}` y `Estribos Ø{estribo} c/{separacionEstribos} mm`.

**Vista 2, «DIAGRAMA DE INTERACCIÓN», «Sin escala»:**
- la curva nominal `Pn–Mn` como **una polilínea de 26 vértices** en `C-ANNO-GRAF`, en el orden de `curva` del motor,
  con escala lineal en cada eje (momento en horizontal, carga axial hacia arriba);
- la curva de diseño `φPn–φMn` como otra polilínea en `C-ANNO-GRAF`, cortada en `φPn,máx`;
- ejes con graduación en `C-ANNO-DIMS` y títulos `φMn (kN·m)` y `φPn (kN)`;
- rótulo `φPn,máx = {valor sin decimales} kN`;
- los puntos balanceado y de tracción controlada, marcados y rotulados;
- al verificar: el punto de carga marcado y el rótulo `Pu = {valor sin decimales} kN`.

**Vista 3, «VISTA ISOMÉTRICA», «Sin escala»:** la columna con su altura, con al menos 8 trazos en `C-ANNO-ISOM`.

**Cuadro de datos:** `f'c`, `fy`, cuantía, `Po`, `φPn,máx`, `factorPnMax`, altura y la norma («ACI 318-08, según
NSR-10 Título C»). Al verificar, además `Pu`, `Mux`, `Muy` y la relación `Pu/φPn`.

**Nota:** «La separación de estribos es dato del calculista (NSR-10 C.7.10 y C.21).»

## 2. Planilla de aceros `<id>-aceros.csv` (`src/draw/acerosColumna.js`)

CSV en UTF-8, con la primera fila `Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg`:

| Posicion | Contenido |
|---|---|
| `Longitudinal` | todas las barras: `2·barrasX + 2·(barrasY − 2)`, de longitud `altura` |
| `Estribo` | `⌊altura/separacionEstribos⌋ + 1` estribos; longitud = perímetro de la cara exterior del estribo |
| `Total` | diámetro, cantidad y longitud vacíos; el peso total |

- Longitud con 2 decimales y peso con 1.
- Peso de la fila: cantidad × longitud × `π·db²/4 × 7850 kg/m³`.
- No incluye empalmes ni ganchos: los agrega el calculista. La pantalla lo dice en una nota.

## 3. Pantallas

**`Diagrama.js` y `Verificar.js`:**
- datos de la obra: altura (3.00 m por defecto) y separación de estribos (150 mm por defecto), con el rótulo «dato del
  calculista»;
- sección «Plano» con `BotonesPlano` (Ver plano, PDF A3 y DXF);
- botón «Planilla de aceros (CSV)»;
- sin plano ni planilla si el motor da `ok: false`.

**`menu.js`:** los entregables de esas dos obras pasan a `['Memoria', 'Plano', 'DXF', 'Aceros']`.

## Pruebas de aceptación

`bash codex/tareas/104.pruebas.sh`. Deben pasar todas, también los validadores DXF de Pavimento, Vial, Canal y Agua.

## Fuera de alcance

- IFC y modelos de Revit.
- Alzado, empalmes y ganchos dibujados.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni los cálculos de la 102.
