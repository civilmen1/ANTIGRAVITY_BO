# Delegar código a Codex y revisarlo

Flujo pedido por el titular: **Codex escribe el código, Claude lo especifica y lo revisa.**
Claude no escribe la implementación de una tarea delegada; escribe la tarea, revisa el resultado y
decide si se integra.

## Cuándo delegar
- Código de producción del repositorio (apps, scripts de cálculo, generadores de planos).
- Tareas con entradas, salidas y pruebas que se pueden describir por escrito.

No delegar: decisiones de diseño de ingeniería, criterios normativos, parámetros sin procedencia,
manejo de secretos o credenciales. Eso lo resuelve Claude con el titular antes de escribir la tarea.

## 1. Escribir la tarea (Claude)
Crear `codex/tareas/NNN-nombre-corto.md` con este orden:

1. **Objetivo**: una o dos frases.
2. **Contexto**: archivos a leer, con ruta relativa al repositorio.
3. **Entradas y salidas**: firmas de funciones, formatos de archivo, unidades (SI).
4. **Criterios técnicos**: ecuaciones, normas o reglas de dibujo, con su fuente y su procedencia
   (MEDIDO, NORMATIVO, DERIVADO… según `evidencia.md`).
5. **Pruebas de aceptación**: comandos exactos que deben pasar y valores esperados con tolerancia.
6. **Fuera de alcance**: lo que Codex no debe tocar.
7. **Entrega**: rama `codex/NNN-nombre-corto` y pull request en borrador hacia la rama de trabajo.

Registrar la tarea en `codex/tareas/README.md` con estado `ABIERTA`.

## 2. Ejecutar (Codex)
- **Ciclo automático (vía principal):** `.github/workflows/ciclo-codex-claude.yml`. Al subir una tarea nueva
  `codex/tareas/NNN-*.md` a la rama de trabajo (o a mano desde Actions) Codex implementa, el flujo corre
  `codex/tareas/NNN.pruebas.sh`, Claude revisa y se repite hasta ACEPTADA (máx. 5 rondas). Deja la rama
  `codex/NNN-*`, un PR en borrador y un aviso en el PR de trabajo. Requiere los secretos
  `OPENAI_API_KEY` y `ANTHROPIC_API_KEY` en GitHub. Cada tarea debe traer su `NNN.pruebas.sh`.
- Codex en la nube conectado al repositorio: el titular abre la tarea en Codex y le indica
  `Ejecuta codex/tareas/NNN-nombre-corto.md`. Codex lee `AGENTS.md` de la raíz.
- Codex CLI en este entorno, solo si la clave de OpenAI funciona:
  `codex exec --full-auto "Ejecuta codex/tareas/NNN-nombre-corto.md"` en la raíz del repositorio.
  Antes de usarlo, comprobar acceso con una llamada mínima; si responde 401, avisar al titular y
  usar la vía en la nube. Nunca pegar la clave en el chat ni en archivos.

## 3. Revisar (Claude)
Sobre la rama o el PR de Codex:
1. Leer el diff completo. Nada de aprobar por el resumen de Codex.
2. Ejecutar las pruebas de aceptación de la tarea y las del proyecto (`npm test`, scripts de
   validación como `ezdxf audit`).
3. Verificar contra la tarea: unidades, fuentes, casos borde, que no haya cambios fuera de alcance,
   que no haya secretos ni datos personales.
4. Para planos: abrir o renderizar el archivo generado y mirarlo.
5. Resultado en `codex/revisiones/NNN.md`: **ACEPTADA**, **CAMBIOS** (lista concreta, se le
   devuelve a Codex) o **RECHAZADA** (motivo). Actualizar el estado en `codex/tareas/README.md`.

Repetir el ciclo 2–3 hasta ACEPTADA. Integrar a la rama de trabajo solo tras ACEPTADA.

## Límites
Que otra IA llegue al mismo resultado no es validación independiente (ver SKILL.md). La revisión de
Claude no reemplaza la firma del ingeniero responsable.
