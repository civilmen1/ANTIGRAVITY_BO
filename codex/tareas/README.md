# Tareas para Codex

Flujo: Claude escribe la tarea → Codex la implementa en `codex/NNN-*` con PR en borrador → Claude
revisa y deja el resultado en `codex/revisiones/NNN.md`. Detalle en
`.claude/skills/colega-civil/references/codex.md`.

Para lanzar una tarea en Codex: `Ejecuta codex/tareas/NNN-nombre.md`.

Roles y reglas para no duplicar código: [`../ROLES.md`](../ROLES.md).

| N.º | Tarea | Agente | Archivos | Estado |
|---|---|---|---|---|
| 001 | [Lámina DXF R2010 de FRAVA Canal](001-lamina-dxf-frava-canal.md) | codex | `src/draw/dxfLamina.js`, `seccion.js` (dxfSeccion), `App.js` (descarga DXF), pruebas y `tools/` del DXF | ACEPTADA · integrada (1 ronda) |
| 002 | [Canal de tierra sin revestimiento](002-canal-tierra-sin-revestimiento.md) | codex | `calc/canal.js`, `draw/` (seccion, dxfLamina, memoria, plantilla), `App.js` (espesor y cómputos), pruebas | ACEPTADA · integrada (1 ronda) |
| 003 | [Motor: 4 secciones, revestimientos y criterio automático](003-motor-secciones-revestimientos.md) | codex | `src/calc/` (canal, secciones, revestimientos), `test/canal.test.js`, `test/secciones.test.js` | ACEPTADA · integrada (1 ronda) |
| 004 | [Paleta de colores](004-paleta-de-colores.md) | codex | `src/ui/tema.js`, `piezas.js`, `Registro.js`, `test/tema.test.js` | ACEPTADA · integrada (1 ronda) |
| 005 | [Dibujo de las 4 secciones y revestimientos](005-dibujo-secciones-revestimientos.md) | codex | `src/draw/`, `tools/` del DXF, `test/dxf.test.js`, `casosDxf.js`, `memoria.test.js` | EN CURSO (ciclo) |
| 006 | [Pantalla: sección primero, unidad de pendiente y vista previa](006-pantalla-secciones-pendiente-vista-previa.md) | codex | `App.js`, `src/ui/formulario.js`, `test/formulario.test.js` | EN CURSO (ciclo, en paralelo con 005: sin archivos comunes) |

## Ciclo automático

Subir `codex/tareas/NNN-nombre.md` + `codex/tareas/NNN.pruebas.sh` a `cl_lfg/exciting-allen-0yl9w5` dispara
`.github/workflows/ciclo-codex-claude.yml`: Codex implementa → pruebas → Claude revisa → repite hasta
ACEPTADA (máx. 5 rondas). También se lanza a mano: Actions → ciclo-codex-claude → Run workflow.
