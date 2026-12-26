# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Trabajo con Codex y Antigravity

En este repositorio **Claude organiza, especifica y revisa; Codex escribe todo el código de las apps (`apps/`) y
Antigravity hace la web (`web/`)**.
Roles, archivos exclusivos y reglas para no duplicar código: `codex/ROLES.md` (léelo antes de empezar).

- Haz solo tareas cuyo encabezado diga `Agente:` con tu nombre, y modifica solo los `Archivos:` listados.
- Antes de escribir una función, busca si ya existe en el repositorio y reutilízala.

- Las tareas están en `codex/tareas/NNN-*.md`. Ejecuta solo la tarea que te indiquen, completa.
- Lee todos los archivos que la tarea pide leer antes de escribir código.
- Memorias, láminas, vistas 3D y exportaciones siguen `codex/ESTANDAR-ENTREGABLES.md` (formato 3D, presentación y
  conexión con SewerCAD, WaterCAD, Civil 3D y Plant 3D).
- Trabaja en la rama `codex/NNN-nombre-corto` (Codex) o `antigravity/NNN-nombre-corto` (Antigravity) y abre un pull request en borrador hacia
  `cl_lfg/exciting-allen-0yl9w5`. No hagas push a otras ramas.
- Antes de entregar, corre los comandos de la sección "Pruebas de aceptación" y pega su salida en la
  descripción del PR. Si una prueba falla, dilo; no la desactives ni la ajustes para que pase.
- No toques lo que la tarea pone "Fuera de alcance". No agregues dependencias sin que la tarea lo diga.
- Nunca escribas claves, tokens ni datos personales en el código, las pruebas o los commits.
- Unidades SI. Los cálculos de ingeniería no se cambian sin fuente: si crees que un criterio está
  mal, anótalo en el PR en lugar de cambiarlo.
- Claude revisará el PR y dejará el resultado en `codex/revisiones/NNN.md`.

## Ciclo automático (GitHub Actions)

Cuando te lance `.github/workflows/ciclo-codex-claude.yml`:
- **No** crees ramas, **no** hagas commit, push ni PR: el flujo lo hace después de cada ronda.
- No toques `.github/`, `.claude/`, `AGENTS.md` ni `codex/revisiones/`: el flujo revierte esos cambios.
- Corre tú mismo las pruebas de la tarea mientras trabajas; el flujo las vuelve a correr y se las pasa a Claude.
- En las rondas siguientes, lee `codex/revisiones/NNN.md` y corrige cada punto de CAMBIOS.
- Tu mensaje final debe resumir qué hiciste, qué pruebas corriste y con qué resultado.
