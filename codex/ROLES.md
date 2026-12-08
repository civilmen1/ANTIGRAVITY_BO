# Roles y límites: Claude · Codex · Antigravity

Regla de oro: **cada tarea tiene un solo implementador y cada archivo tiene un solo dueño a la vez.**
Así nadie escribe el mismo código dos veces.

## Quién hace qué

| Agente | Dónde corre | Hace | No hace |
|---|---|---|---|
| **Claude** (orquestador y revisor) | Claude Code (nube) y el ciclo de GitHub Actions | Parte el trabajo en tareas independientes, escribe la especificación (`codex/tareas/NNN-*.md`), asigna agente y archivos, revisa cada entrega (`codex/revisiones/NNN.md`) e integra lo ACEPTADO | Escribir el código de una tarea asignada a otro agente |
| **Codex** (implementador) | Ciclo automático en GitHub Actions | Lógica y código: cálculo, generadores de planos (DXF/PDF), pruebas, scripts | Tocar archivos de tareas ajenas, `.github/`, `.claude/`, `AGENTS.md`, `codex/revisiones/` |
| **Antigravity** (implementador en tu PC) | App de escritorio, en un *worktree* propio | Lo que necesita tu máquina: probar la app en el emulador o el teléfono, ajustes de pantallas y UI que hay que ver, capturas para la ficha de Play Store | Tocar archivos de tareas que no tiene asignadas; integrar en la rama de trabajo sin revisión de Claude |

## Cómo se evita el doble código

1. **Encabezado obligatorio en cada tarea** (`codex/tareas/NNN-*.md`), en las tres primeras líneas:
   ```
   Agente: codex | antigravity
   Archivos: lista de rutas o carpetas que la tarea puede crear o modificar
   Depende de: NNN, NNN (o "ninguna")
   ```
2. **Archivos exclusivos.** Dos tareas abiertas (`ABIERTA` o `EN CURSO`) no pueden compartir archivos. Si
   comparten, la segunda se marca `Depende de:` la primera y espera.
3. **Funciones compartidas una sola vez.** Lo que usan varias pantallas o salidas (geometría, escalas,
   formato de números, textos) vive en un módulo existente:
   - cálculo hidráulico → `apps/frava-canal/src/calc/`
   - geometría, escala y dibujo → `apps/frava-canal/src/draw/seccion.js`
   - interfaz común → `apps/frava-canal/src/ui/piezas.js` y `tema.js`
   - **FRAVA Agua (`apps/frava-agua`) no copia nada de FRAVA Canal:** importa por ruta relativa
     (`../../frava-canal/src/...` desde `src/`, `../frava-canal/src/...` desde `App.js`). `metro.config.js`
     ya resuelve esos módulos con el `node_modules` de FRAVA Agua. Si un módulo compartido necesita un
     cambio, ese archivo debe estar en los `Archivos` de la tarea y deben pasar las pruebas de las dos apps.
   Antes de escribir una función nueva, el implementador busca si ya existe (`grep`) y la reutiliza. Si
   hace falta cambiarla y no está en sus `Archivos`, lo anota en su mensaje final y Claude abre otra tarea.
4. **Tablero único:** `codex/tareas/README.md` lista cada tarea con agente, archivos y estado. Claude es el
   único que cambia estados.
5. **Ramas separadas:** Codex trabaja en `codex/NNN-*` y Antigravity en `antigravity/NNN-*`. Solo Claude
   integra a `cl_lfg/exciting-allen-0yl9w5`, después de un veredicto ACEPTADA.
6. **Paralelo sí, choque no:** tareas sin archivos en común corren al mismo tiempo, Codex en Actions y
   Antigravity en tu PC.

## Correcciones
Cuando la revisión de Claude sale CAMBIOS, corrige **el mismo agente que implementó**, en su misma rama. Otro
agente no "arregla" encima, salvo que Claude reasigne la tarea de forma explícita en el tablero.
