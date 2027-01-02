# 036 · Revisión del documento en el teléfono: número, motivo e historial
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/Revision.js, apps/frava-canal/src/ui/revisiones.js, apps/frava-canal/test/revision.test.js
Depende de: 034 (integrada). Corre en paralelo con la 035 (cajetín): no comparten archivos. El contrato entre las dos es el
objeto `meta`.

Pruebas: `codex/tareas/036.pruebas.sh`

## Objetivo
Hoy `App.js` arma `meta` con `revision: 0` fijo. El ingeniero no puede marcar una revisión 1, 2… del plano ni decir por
qué cambió. Esta tarea agrega en la app un bloque para registrar revisiones. Ese registro se guarda en el teléfono y se
pasa en `meta` a todas las memorias y láminas de todos los módulos.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `App.js`: la función `meta(p)` y cómo `ejecutar` la pasa a `abrir`; `leer` y `guardar` de `src/data/almacen`;
- `src/ui/Registro.js` y `src/ui/piezas.js`: los componentes y el estilo que ya existen. Reutilízalos;
- `src/ui/tema.js`: colores y tamaños;
- `codex/tareas/035-cajetin-hoja-y-revision.md`: el contrato `meta` que consume el dibujo.

## Contrato `meta` que debe salir de `App.js`
- `revision`: entero ≥ 0, la revisión vigente.
- `revisiones`: `[{ rev, fecha, motivo }]`, de la más antigua a la más reciente. La última tiene `rev === revision`.
- `hoja: 1` y `hojas: 1`: cada documento es una hoja suelta.
- Los campos actuales (`proyecto`, `usuario`, `ubicacion`, `fecha`, `version`) siguen igual.

## Qué implementar
### `src/ui/revisiones.js` (lógica pura, sin React)
- `revisionInicial(fecha)` → `{ revision: 0, revisiones: [{ rev: 0, fecha, motivo: 'Emisión inicial' }] }`.
- `nuevaRevision(estado, motivo, fecha)`: agrega `{ rev: revision + 1, fecha, motivo }` y sube `revision`.
  - El motivo es obligatorio: recórtale los espacios; si queda vacío, devuelve `{ error: 'Escribe el motivo de la revisión' }`
    y no cambia el estado.
  - Recorta el motivo a 120 caracteres.
- `normalizarEstado(guardado, fecha)`: devuelve un estado válido para cualquier valor leído del almacenamiento (`null`,
  objeto incompleto, revisiones desordenadas o con `rev` repetidos). Si no se puede reparar, devuelve `revisionInicial`.

### `src/ui/Revision.js` (componente)
- Bloque plegable `Revisión del documento`, debajo de los datos del proyecto, que muestra `Rev. n · motivo de la última`.
- Al abrirlo:
  - la lista de revisiones;
  - un campo `Motivo de la revisión` y el botón `Nueva revisión`. Si hay error, se muestra el texto del error.
- Usa los componentes y el tema existentes, con área táctil de al menos 44 dp.

### `App.js`
- Lee `revision.json` al iniciar, junto a `depto.json` y `perfil.json`, y pásalo por `normalizarEstado`.
- Guarda `revision.json` después de cada `nuevaRevision`.
- `meta(p)` incluye `revision`, `revisiones`, `hoja: 1` y `hojas: 1` del estado.

## Pruebas (`test/revision.test.js`)
- `revisionInicial` y dos `nuevaRevision` seguidas dan `revision === 2`, 3 entradas en orden y `rev` 0, 1 y 2.
- Un motivo vacío o de solo espacios devuelve el error y no cambia el estado.
- Un motivo de 200 caracteres queda en 120.
- `normalizarEstado(null)`, `normalizarEstado({})` y un estado con `rev` repetidos y desordenados devuelven estados
  válidos, en los que la última entrada tiene `rev === revision`.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/draw/` (035) y `src/calc/`.
- Sincronizar las revisiones con un servidor.
- No agregar dependencias.
