# Roles y límites: Claude · Codex · Antigravity

Regla de oro: **cada tarea tiene un solo implementador y cada archivo tiene un solo dueño a la vez.**
Así nadie escribe el mismo código dos veces.

## Quién hace qué

Claude es el maestro; Codex y Antigravity son sus dos padawans.

| Agente | Dónde corre | Hace | No hace |
|---|---|---|---|
| **Claude** (maestro: organiza y revisa) | Claude Code (nube) y el ciclo de GitHub Actions | Parte el trabajo, busca la fuente de cada criterio, escribe la especificación (`codex/tareas/NNN-*.md`), las pruebas y los validadores independientes, asigna agente y archivos, revisa cada entrega e integra lo ACEPTADO | Escribir el código de una tarea asignada a un padawan |
| **Codex** (padawan del código) | Ciclo automático en GitHub Actions | Los módulos de cálculo en Blood, en `blood/` (ver `codex/fuentes/blood.md`), y todo el código de las apps, en `apps/`: motores de cálculo, memorias, láminas DXF, planillas, exportaciones, pantallas y sus pruebas | Tocar `web/`, `.github/`, `.claude/`, `AGENTS.md`, `codex/revisiones/` ni los validadores de Claude |
| **Antigravity** (padawan de la web) | App de escritorio en la PC del usuario, en un *worktree* propio | La web, en `web/`: portada de apps.frava.tech, estilos, íconos, textos, versión de teléfono, accesibilidad y revisión en el navegador. También las pruebas en emulador o teléfono y las capturas | Tocar `apps/` o los validadores (`web/validar_*.js`); integrar sin revisión de Claude |
| **OpenCode** (lector de documentos y segundo revisor) | GitHub Actions (`lector-documentos.yml` y `segunda-revision.yml`), modelo gratuito DeepSeek, solo lectura | Antes de diseñar, lee las normas publicadas y saca cada requisito con página y cita (`codex/lecturas/`). Después, da una segunda opinión de cada entrega de Codex en un comentario del PR | Cambiar código, ejecutar o decidir: Claude verifica cada hallazgo antes de actuar, porque el modelo se equivoca incluso cuando dice «SEGURO» |

**Frontera web / código.** Cada app publicada en `/agua/`, `/canal/`, etc. es la misma app Expo exportada, así que
su código es de Codex. Si Antigravity ve en el navegador algo que corregir dentro de una app, lo anota en su
entrega (app, pantalla, captura) y Claude abre la tarea para Codex. Si una app o tipología nueva cambia la
portada, Claude abre una tarea aparte para Antigravity: Codex ya no edita `web/inicio/`.

**Cómo se lanza cada uno.** Codex arranca solo cuando Claude sube la tarea. Antigravity no: el usuario abre la app
y le pega la orden que Claude le da. Al terminar, Antigravity sube su rama y el usuario avisa a Claude.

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
