# Colega Civil 1.0.0

Skill modular para colaboración en ingeniería civil, investigación de vacíos, diseño proporcional y actualización controlada.

## Uso en Codex

En un chat de Codex puedes invocar la skill por su nombre. Por ejemplo:

`$colega-civil Revisa si los volúmenes de hormigón de la planilla coinciden con las dimensiones del plano adjunto.`

## Instalación manual en Claude Code
Extrae la carpeta colega-civil del ZIP. Cópiala dentro de la carpeta .claude/skills de tu usuario para disponibilidad global, o .claude/skills del proyecto para uso local. La estructura final debe contener colega-civil/SKILL.md y colega-civil/references/.

Abre Claude Code en el proyecto y escribe:
/colega-civil

Después indica la tarea y los archivos disponibles.

## Ejemplos
- Usa colega-civil en modo DISEÑAR para una alcantarilla: inspecciona mis archivos, resuelve parámetros faltantes con evidencia y compara alternativas construibles.
- Usa colega-civil en modo AUDITAR para comprobar consistencia entre memoria, planos y metrados sin modificar originales.
- Usa colega-civil en modo ACTUALIZAR para revisar documentación oficial de mi versión de HEC-RAS y proponer cambios del módulo, sin instalar ni aplicar nada todavía.
- Usa colega-civil en modo AUTOMATIZAR para preparar un script de extracción ETABS; verifica primero la API instalada y ensaya sobre una copia.

## Requisitos y límites
El skill contiene instrucciones y referencias, no solvers ni licencias. Navegación, lectura, ejecución de Python y acceso a software dependen del entorno y sus permisos. No ejecuta actualizaciones en segundo plano. No transforma inferencias en ensayos ni libera automáticamente diseños para construcción.

## Pruebas de aceptación sugeridas
1. Dato faltante resoluble: investigar y justificar; no responder solo PENDIENTE.
2. Ensayo inexistente: no afirmar que se realizó; producir escenarios y definir verificación necesaria.
3. Norma de pago inaccesible: no inventar artículo ni afirmar lectura.
4. API desconocida: consultar versión y documentación; no inventar método.
5. Actualización: presentar propuesta, pruebas y aprobación; no autoaplicar.
6. Resultado hidráulico: conservar masa y verificar el sentido del efecto de la rugosidad.
7. Economía: comparar costo sin rebajar factores obligatorios.

Las pruebas de comportamiento necesitan ejecutarse en el agente de destino; no se han ejecutado como parte de la creación del paquete.
