# 019 · Quitar el sello "PRELIMINAR" de las memorias
Agente: codex
Archivos: apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/controlDocumento.test.js
Depende de: 015 (integrada). Corre en paralelo con la 016 y la 017: no comparten archivos.

Pruebas: `codex/tareas/019.pruebas.sh`

## Objetivo
Decisión del usuario, ingeniero civil responsable: la memoria **no** lleva el sello
`PRELIMINAR · NO VÁLIDO PARA CONSTRUCCIÓN SIN FIRMA`.

## Qué cambiar
- `src/draw/controlDocumento.js`: en `cabecera`, borra el párrafo `<p class="sello">…</p>`. Borra también la regla CSS
  `.sello` si queda sin uso.
- Lo demás queda igual: el código del documento, Rev., versión, trazabilidad, validación, el cuadro elaboró, revisó y
  aprobó, y el pie.
- `test/controlDocumento.test.js`: quita la cadena del sello de los textos esperados y agrega una aserción de que las 4
  memorias **no** contienen `PRELIMINAR`.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- Las memorias (`memoria.js`, `memoriaResalto.js`, `perfilRemanso.js` y `memoriaAforo.js`) son de la tarea 016.
- No agregar dependencias.
