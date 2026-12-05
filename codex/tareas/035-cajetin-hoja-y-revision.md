# 035 · Cajetín de láminas y memorias: número de hoja, revisión e historial de revisiones
Agente: codex
Archivos: apps/frava-canal/src/draw/laminaA3.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/dxf.test.js, apps/frava-canal/test/controlDocumento.test.js
Depende de: 034 (integrada). Corre en paralelo con la 036 (pantalla): no comparten archivos. El contrato entre las dos es el
objeto `meta` descrito abajo.

Pruebas: `codex/tareas/035.pruebas.sh`

## Objetivo
El usuario confirmó que los planos siguen la serie ISO 128. Al revisar las láminas, Claude encontró que el cajetín de
**todas** las láminas, en PDF y en DXF, dice siempre `app 01 de 10`. Es un texto fijo:
- `src/draw/laminaA3.js`, línea del bloque `FRAVA`;
- `tools/plantilla_dxf.py`, bloque `CAJETIN_FRAVA`.

Ese texto es falso: cada lámina es una hoja suelta. Además, el cajetín no muestra la revisión del plano. Las memorias sí
muestran `Rev. n` (`controlDocumento.js`), pero no el historial de revisiones.

Esta tarea corrige el cajetín y agrega el historial de revisiones a láminas y memorias.

## Contrato `meta` (lo llena la pantalla en la 036; aquí solo se lee)
| Campo | Tipo | Si falta |
|---|---|---|
| `meta.revision` | entero ≥ 0 | `0` |
| `meta.revisiones` | `[{ rev, fecha, motivo }]`, de la más antigua a la más reciente | `[{ rev: meta.revision ?? 0, fecha: meta.fecha, motivo: 'Emisión inicial' }]` |
| `meta.hoja` | entero ≥ 1 | `1` |
| `meta.hojas` | entero ≥ `meta.hoja` | `1` |
| `meta.version` | texto | `s/v` |

- Valores inválidos (negativos, `NaN`, hoja > hojas): usa el valor por omisión, sin lanzar error.
- Textos de `motivo`: escápalos como los demás. Recórtalos a 60 caracteres en la lámina (en la memoria, completos).

Escribe **una sola** función que normalice estos campos, por ejemplo `datosRevision(meta)` en `controlDocumento.js`, y
úsala desde las memorias, `planos.js` y `dxfLamina.js`. No dupliques la lógica.

## Qué implementar
### Cajetín de la lámina (PDF y DXF iguales)
- En el bloque oscuro `FRAVA`, cambia `app 01 de 10` por `HOJA {hoja} DE {hojas}`.
- En la casilla `LÁMINA · FECHA`, junto al código de lámina, pon `REV. {revision}`. Por ejemplo: `RA-01 · REV. 2`.
- Debajo del bloque `FRAVA`, pon `FRAVA Canal v{version}` en 2.0 mm.
- **Cuadro de revisiones** sobre el cajetín, del mismo ancho (180 mm):
  - columnas `REV.`, `FECHA` y `DESCRIPCIÓN`;
  - a lo sumo las 3 revisiones más recientes, con la más reciente arriba, como es usual en un cajetín;
  - no debe montarse sobre las notas, el cuadro de datos ni las vistas. Si hace falta, baja el alto de la zona de
    notas, sin achicar el texto por debajo de 2.0 mm.
- En el DXF, `HOJA`, `REV` y `VERSION` son **atributos** del bloque `CAJETIN_FRAVA`, igual que `LAMINA` y `FECHA`, no
  textos sueltos. Regenera `plantillaLamina.js` con `tools/plantilla_dxf.py`.
- Grosores (ISO 128, como en la 034): marco y divisiones del cuadro de revisiones en `C-ANNO-TTLB` (0.35); textos en
  `C-ANNO-TEXT` (0.18).

### Memorias (`controlDocumento.js`)
- En la sección `8. Control del documento`, agrega debajo del cuadro de firmas la tabla `Historial de revisiones`, con
  columnas `Rev.`, `Fecha` y `Descripción`, y **todas** las revisiones, de la más antigua a la más reciente.
- El encabezado y el pie siguen mostrando `Rev. n` con el valor normalizado.

### `tools/validar_dxf.py`
- En todos los casos, comprueba que:
  - el bloque `CAJETIN_FRAVA` tiene los atributos `HOJA`, `REV` y `VERSION`;
  - ningún texto ni atributo del DXF contiene `app 01 de 10`.
- Agrega un caso con `revision: 2` y 3 revisiones. Comprueba que el atributo `REV` vale `2`.
- Mira el PNG de ese caso y el de `TomaLateral` antes de entregar: el cuadro de revisiones no se monta sobre nada.

## Pruebas
- `test/planos.test.js`:
  - en los HTML de todas las láminas, `app 01 de 10` no aparece y `HOJA 1 DE 1` sí;
  - con `meta = { revision: 2, revisiones: [3 entradas], hoja: 2, hojas: 3 }`, el HTML trae `HOJA 2 DE 3`, `REV. 2` y
    los 3 motivos;
  - con `meta = { hoja: 5, hojas: 3, revision: -1 }`, el HTML trae `HOJA 1 DE 1` y `REV. 0`, sin `NaN` ni `undefined`.
- `test/dxf.test.js`: los mismos tres casos sobre el DXF.
- `test/controlDocumento.test.js`: la memoria trae `Historial de revisiones` con las 3 revisiones en orden.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/ui/` y `App.js` (036).
- Los motores `src/calc/`.
- Grosores, escalas y viewports de la 034: no los cambies.
- No agregar dependencias.
