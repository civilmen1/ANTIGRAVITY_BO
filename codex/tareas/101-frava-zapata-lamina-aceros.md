# 101 · FRAVA Zapata: lámina de armado con vista 3D y planilla de aceros
Agente: codex
Archivos: apps/frava-zapata/src/draw/planosZapata.js (nuevo), apps/frava-zapata/src/draw/acerosZapata.js (nuevo), apps/frava-zapata/tools/planos_zapata.js (nuevo), apps/frava-zapata/src/ui/pantallas/, apps/frava-zapata/src/ui/menu.js, apps/frava-zapata/test/planosZapata.test.js (nuevo)
Depende de: 100 y 095 (integradas).
Pruebas: `codex/tareas/101.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 099 y la 100 dejaron el cálculo, las pantallas y las memorias de FRAVA Zapata. Falta la lámina de armado y la
planilla de aceros.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- `apps/frava-zapata/tools/validar_planos_zapata.py`. Es de Claude y no se modifica. Define el contrato, las capas, los
  rótulos y los casos. Reutiliza las reglas comunes de `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092) y `apps/frava-pavimento/src/draw/planosPavimento.js`
  (tarea 095): la misma mecánica de láminas con `dxfLaminaComun`, varias ventanas con cajetín «Indicadas» y la vista
  isométrica con `vista3d`. Reutilízalas; no las copies.
- Las capas `S-CONC` y `S-CONC-RBAR` ya están en la plantilla. No hace falta tocar la plantilla.

## Contrato `node tools/planos_zapata.js entrada.json carpeta`

La entrada es una lista de `{id, tipo: 'zapata'|'dimensionar', proyecto, datos}`; `datos` es la entrada del motor de
la 099. Por cada caso escribe `<id>-zapata.dxf` y `<id>-aceros.csv`. Si el motor da `ok: false`, termina con código ≠ 0
y un mensaje en español.

Al dimensionar, la lámina usa `B`, `L` y `h` del resultado.

## 1. Lámina A3 `<id>-zapata.dxf` (`src/draw/planosZapata.js`)

**Reglas comunes de la 092 y la 095:**
- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Zapata v…` y `ESCALA` = `Indicadas`;
- cada ventana lleva dentro su rótulo `Escala 1:N` con escala normalizada (`elegirEscala`), o `Sin escala`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar».

**Vista 1, «PLANTA»:**
- contorno cerrado de la zapata, `B` en horizontal y `L` en vertical, en `S-CONC`;
- contorno cerrado de la columna, `cx × cy`, centrada, en `S-CONC`;
- las barras de las dos direcciones en `S-CONC-RBAR`, dentro del recubrimiento;
- cotas de `B` y `L` con dos decimales;
- línea de corte A-A;
- un rótulo por dirección, con este texto exacto: `Barras en X: {n} Ø{db} c/{separación en mm, sin decimales} mm` y
  `Barras en Y: …`. Las barras en X son las paralelas a `B`.

**Vista 2, «CORTE A-A»:**
- contorno cerrado de la zapata, `B × h`, en `S-CONC`, con hatch de hormigón;
- arranque de la columna y nivel del terreno a `Df`;
- las barras inferiores: las paralelas al corte como línea y las perpendiculares como puntos, en `S-CONC-RBAR`;
- cotas de `h` y del recubrimiento.

**Vista 3, «VISTA ISOMÉTRICA», «Sin escala»:** zapata y arranque de columna, con al menos 8 trazos en `C-ANNO-ISOM`.

**Cuadro de datos:** `f'c`, `fy`, `qadm`, `PD`, `PL`, presión máxima de servicio, `qu`, recubrimiento y la norma
(«ACI 318-08, según NSR-10 Título C»).

**Notas:** «qadm según el estudio geotécnico.» y, si la longitud de desarrollo no alcanza, «Las barras llevan gancho
normal en los extremos.».

## 2. Planilla de aceros `<id>-aceros.csv` (`src/draw/acerosZapata.js`)

CSV en UTF-8, con la primera fila `Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg`:

| Posicion | Contenido |
|---|---|
| `X` | barras paralelas a `B`: cantidad de `flexionX`, longitud `B − 2·recubrimiento` |
| `Y` | barras paralelas a `L`: cantidad de `flexionY`, longitud `L − 2·recubrimiento` |
| `Total` | diámetro, cantidad y longitud vacíos; el peso total |

- Longitud con 2 decimales y peso con 1.
- Peso de la fila: cantidad × longitud × `π·db²/4 × 7850 kg/m³`.
- Barras rectas: el gancho, si hace falta, lo detalla el calculista. La planilla lo dice en una nota de la pantalla.

## 3. Pantallas

**`Verificar.js` y `Dimensionar.js`:**
- sección «Plano» con `BotonesPlano` (Ver plano, PDF A3 y DXF);
- botón «Planilla de aceros (CSV)»;
- sin plano ni planilla si el motor da `ok: false` o si la flexión no cumple.

**`menu.js`:** los entregables de las dos obras pasan a `['Memoria', 'Plano', 'DXF', 'Aceros']`.

**Memoria (pendiente de la 100, si sigue así):** en la tabla de datos de entrada no debe haber valores con colas de
decimales.

## Pruebas de aceptación

`bash codex/tareas/101.pruebas.sh`. Deben pasar todas, también los validadores DXF de Pavimento y Vial.

## Fuera de alcance

- IFC y modelos de Revit.
- Ganchos, empalmes y pasadores dibujados.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/`, la plantilla de láminas ni los
  cálculos de la 099.
