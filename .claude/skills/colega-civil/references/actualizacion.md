# Mantenimiento, autogeneración y actualización controlada

## Qué sí puede hacerse
Al invocar ACTUALIZAR, o al iniciar una tarea que requiera una función reciente, el asistente puede investigar documentación oficial y redactar propuestas. No hay daemon, calendario ni navegador garantizado por este skill. Una ejecución periódica exige un planificador y un agente con herramientas configurados aparte.

## Disparadores propuestos
- Bajo demanda: actualizar una disciplina o herramienta concreta.
- Inicio de proyecto: comprobar normas aplicables y compatibilidad instalada.
- Cada 30 días de uso: proponer revisión de herramientas utilizadas, si hay reloj y registro disponibles.
- Cada 90 días de uso: proponer revisión del mapa curricular y metodología.
Estas frecuencias son políticas configurables, no obligaciones técnicas ni tareas ya programadas.

## Flujo
1. Leer la versión actual, las [fuentes de la versión original](fuentes.md) y la [bitácora](../CHANGELOG.md); definir alcance del cambio.
2. Consultar release notes, documentación de APIs, manuales y erratas oficiales. Registrar fecha real de consulta.
3. Separar versión anunciada, preliminar, estable e instalada. Distinguir norma publicada de norma exigida.
4. Identificar cambio, beneficio, incompatibilidades, costo y riesgos. No actualizar por novedad sin utilidad.
5. Proponer diff y pruebas antes de modificar archivos. Mantener copia o versión anterior.
6. Obtener aprobación cuando corresponda. No instalar programas, ejecutar código descargado, modificar proyectos ni enviar información por iniciativa propia.
7. Ejecutar pruebas en copias y entorno de ensayo autorizado. Marcar NO EJECUTADO cuando no exista herramienta/licencia.
8. Actualizar versión y CHANGELOG únicamente después de aplicar cambios; conservar rollback.

## Autogenerar un submódulo
Cuando una tarea nueva justifique especialización, proponer references/<tema>.md con: propósito; límites; inputs; normas; método; herramientas/versiones; outputs; verificaciones; ejemplo reproducible; fuentes y fecha. No generar docenas de módulos vacíos ni fingir conocimiento incorporado por enlazar un manual.

## Criterios de aceptación
- Una fuente válida por cada cambio técnico relevante; corroboración adicional cuando sea decisivo o controvertido.
- Ningún cambio reduce exigencias de seguridad o cambia el fundamento normativo silenciosamente.
- APIs contrastadas y cálculos comparados con un caso conocido.
- No hay regresiones en las pruebas relevantes.
- Bitácora distingue investigado, propuesto, aprobado, aplicado y probado.
