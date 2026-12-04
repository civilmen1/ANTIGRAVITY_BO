# Plan de calidad de FRAVA Canal: ISO 9001 e ISO/IEC 25010 / 25001

Este documento aplica los requisitos de las normas a la app. **No es una certificación.** Certificar exige un
sistema de gestión de la empresa y una auditoría de un organismo acreditado. Sirve como evidencia ordenada de
cómo se diseña, se verifica y se documenta el cálculo, y como lista de brechas pendientes.

- **ISO 9001:2015:** gestión de la calidad. Aquí se aplican los requisitos de diseño y desarrollo (§8.3), la
  información documentada (§7.5) y los recursos de medición, que incluyen el software de cálculo (§7.1.5).
- **ISO/IEC 25010:2023:** modelo de calidad del producto de software, con 9 características.
- **ISO/IEC 25001:2014:** planificación y gestión de la evaluación de calidad (serie SQuaRE). Define quién
  evalúa, qué se mide, cuándo y con qué evidencia. Es el ciclo de la última sección.

Estado: ✅ cumple con evidencia · 🟡 parcial · ⬜ brecha abierta.

## 1. ISO 9001: requisitos aplicados a la app y sus memorias

| Cláusula | Requisito | Cómo se cumple en FRAVA Canal | Evidencia | Estado |
|---|---|---|---|---|
| 7.1.5.2 | Trazabilidad y validación de los medios de cálculo | Resultados contrastados con HCanales (8 problemas), Bélanger, Bresse/Simpson y USBR | `test/hcanales.test.js`, `resalto.test.js`, `remanso.test.js`, `aforos.test.js` (136 pruebas) | ✅ |
| 7.5.2 | Identificación del documento: código, revisión, fecha, autor | Hoy el código es aleatorio y no hay revisión ni versión | Tarea 015 (código determinístico, Rev., versión) | ✅ (015) |
| 7.5.2 | Revisión y aprobación | No hay casillas de elaboró, revisó y aprobó | Tarea 015 (cuadro de firmas) | ✅ (015) |
| 7.5.3 | Control de cambios del documento y del programa | Git con una rama por tarea, revisión escrita (`codex/revisiones/`) y tablero | `codex/tareas/README.md` | ✅ (programa) · 🟡 (registro de revisiones de cada memoria en el teléfono) |
| 8.3.2 | Planificación del diseño | Tareas con objetivo, archivos, dependencias y pruebas de aceptación | `codex/tareas/NNN-*.md` | ✅ |
| 8.3.3 | Entradas del diseño (requisitos, normas, criterios) | Valores con fuente y estado VERIFICADO, SELECCIONADO o DERIVADO en `src/calc/` | `revestimientos.js`, `criterios.js` y `aforos.js`; tabla en la memoria (015) | ✅ código · 🟡 memoria → 015 |
| 8.3.4 | Revisión, verificación y validación | Claude revisa, las pruebas automáticas verifican y HCanales valida | `codex/revisiones/`, ciclo de Actions | ✅ |
| 8.3.5 | Salidas del diseño con criterios de aceptación | Las verificaciones CUMPLE / NO CUMPLE (velocidad, Froude, y/D) van en la memoria | sección 4 de la memoria | ✅ |
| 8.3.6 | Cambios del diseño | Un cambio de criterio pide fuente; si no la hay, se anota y no se cambia (AGENTS.md) | AGENTS.md, `ROLES.md` | ✅ |
| 8.5.2 | Identificación y trazabilidad de las salidas | El mismo cálculo debe dar el mismo código | Tarea 015 | ✅ (015) |
| 8.7 | Salidas no conformes | Si un resultado no cumple, sale NO CUMPLE en rojo y el aviso; la validez para construcción la da la firma del cuadro de control (sello PRELIMINAR retirado por decisión del responsable, tarea 019) | memorias | ✅ |
| 10.2 | No conformidad y acción correctiva | Una revisión con CAMBIOS vuelve al mismo agente; el error queda registrado | `codex/revisiones/NNN.md` | ✅ |

## 2. ISO/IEC 25010:2023: características del producto

| Característica | Subcaracterística clave | Evidencia hoy | Brecha | Estado |
|---|---|---|---|---|
| Adecuación funcional | Completitud | 4 herramientas: canal (5 secciones), resalto, remanso y aforos; cubren los menús de HCanales | Pozas disipadoras USBR; parábola definida por T | 🟡 |
| | Exactitud | 8 problemas de HCanales al 0.1 %; Bélanger 1e-6; residuos de energía y momento | — | ✅ |
| | Pertinencia | Máxima eficiencia en canales revestidos y mínima infiltración en tierra (criterio de Villón) | — | ✅ |
| Eficiencia de desempeño | Tiempo de respuesta | Cálculo instantáneo con funciones puras, sin red | Medirlo en un teléfono de gama baja | 🟡 |
| Compatibilidad | Interoperabilidad | DXF R2010 (AutoCAD, Civil 3D, QGIS) y PDF A4/A3 | — | ✅ |
| Capacidad de interacción (usabilidad) | Protección contra errores del usuario | Validación con mensajes en español; acepta coma o punto decimal | Prueba con usuarios de campo | 🟡 |
| | Autodescripción | Vista previa de la memoria y del plano antes de descargar | — | ✅ |
| Fiabilidad | Madurez | 136 pruebas en cada cambio (ciclo y APK) | — | ✅ |
| | Tolerancia a fallos | Motores devuelven `ok/errores`; remanso atrapa `RangeError` en la UI | — | ✅ |
| Seguridad | Confidencialidad | Token solo en el Space (`HF_TOKEN`); datos de registro en dataset privado con consentimiento | Política de retención de datos | 🟡 |
| Mantenibilidad | Modularidad y reusabilidad | `calc/`, `draw/` y `ui/` separados; regla de oro | Utilidades HTML repetidas en 4 memorias | ✅ (015) |
| | Capacidad de prueba | Motores puros, 13 archivos de prueba | — | ✅ |
| Flexibilidad (portabilidad) | Instalabilidad | APK firmado por Actions | Ficha en Play Store | 🟡 |
| Protección (safety) | Advertencia de riesgo | Nota: no reemplaza la firma de un ingeniero habilitado | Cuadro de firmas elaboró/revisó/aprobó y nota del pie (015); sello PRELIMINAR retirado por decisión del responsable (019) | ✅ (015) |

## 3. Plan de evaluación (ISO/IEC 25001)

| Elemento | Definición en este proyecto |
|---|---|
| Responsable de la evaluación | Claude: especifica, revisa e integra. Las decisiones de criterio técnico las toma el usuario, que es ingeniero civil |
| Qué se mide | Exactitud (diferencia contra la referencia ≤ 0.1 %), pruebas verdes (100 %) y exportación Android sin error |
| Cuándo | En cada tarea: el ciclo Codex ↔ Claude más pruebas de aceptación. En cada push a `apps/frava-canal/**`: la construcción del APK |
| Referencias de validación | Manual de usuario de HCanales (8 problemas), Chow (1959), Villón, USBR Water Measurement Manual |
| Registro | `codex/revisiones/NNN.md` con el veredicto y la salida de las pruebas; tablero `codex/tareas/README.md` |
| Criterio de liberación | Veredicto ACEPTADA, pruebas 100 % y APK construido |

## 4. Brechas abiertas (siguiente iteración)
1. ~~015~~ integrada. Pendientes menores: `seccion.js` (lámina) aún define su propio `esc`; el pie de la memoria puede quedar solo en una página final.
2. Registro de revisiones de cada memoria guardado en el teléfono (Rev. 0 → Rev. 1 al cambiar un dato).
3. Numeración de páginas en el PDF ("Página n de N").
4. Decisiones pendientes del usuario: vMin (0.30 de Villón o 0.6/0.4 actuales) y validación de la tabla
   suelo → talud marcada DERIVADO.
5. Medir el tiempo de respuesta en un teléfono de gama baja y hacer una prueba de uso con técnicos de campo.
