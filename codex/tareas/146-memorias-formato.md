# 146 · Memorias de cálculo: resumen, valor calculado frente al límite y formato único
Agente: codex
Archivos: apps/*/src/draw/ (solo memorias y documentos, no láminas ni exportaciones), apps/*/src/ui/ donde se muestre la misma tabla de verificaciones, apps/*/test/
Depende de: 145 (integrada).
Pruebas: `codex/tareas/146.pruebas.sh`

## Problema

Revisión de las 51 memorias que hoy recibe el usuario:

- **La verificación no se puede comprobar de un vistazo.** Dice «φMn ≥ 150.0 kN·m · Cumple», pero no cuánto vale φMn. El revisor debe buscarlo en otra tabla.
- El veredicto y los resultados principales están en la página 3 o 4.
- Hay tres esquemas distintos: Canal no empieza por «Datos de entrada», repite o salta números de sección (5, 5, 6; 6, 8), y Vial y Pavimento verifican en un párrafo.
- Once memorias mezclan coma y punto decimal. El estándar fija el punto (`codex/ESTANDAR-ENTREGABLES.md`, §1).
- Las páginas no llevan número; a veces la última trae solo el historial de revisiones.
- Aspecto anterior: mayúsculas forzadas, líneas gruesas y párrafos completos en letra de máquina.
- «trabazon» sale como nombre interno. En la sección del canal, «concreto e = 7.5 cm» se encima con «b = 0.45».

## Contrato

- `web/validar_documentos.js` y `web/referencia_documentos.json`, de Claude, **no se modifican**. Lee sus reglas antes de empezar. Los PDF quedan en `web/capturas/documentos/`.
- **Ningún número de las tablas desaparece ni cambia.** Solo se añade el valor calculado y cambia el separador decimal.
- `src/calc/`, láminas, DXF y exportaciones no cambian (las láminas se comparan por su huella). Las fuentes y citas se conservan palabra por palabra.
- Los `tools/validar_*.py` siguen pasando sin tocarlos.
- **No inventes** límites, factores ni fuentes. Si una comprobación no guarda su valor calculado, tómalo de `r` o calcúlalo con lo que ya devuelve `src/calc/`.
  Si de verdad no existe, usa el estado «No verificado» y explica el motivo en Observaciones.

## Qué hacer

1. **Una sola base.** Hoy cada `documento*.js` arma su página y corrige el pie y las firmas con `.replace('FRAVA Canal v', …)`. Crea en `controlDocumento.js` una función que
   reciba app, prefijo, secciones, resumen y figuras, numere las secciones sola y ponga cabecera, control y pie. Úsala en las diez apps y borra lo que reemplace.
2. **Orden.** Cabecera · Resumen · 1. Datos de entrada · Método y ecuaciones · Resultados · (secciones propias) · Verificaciones · Observaciones ·
   (Trazabilidad, Validación y Alcance donde existan) · Control del documento.
3. **Resumen** (`<section class="resumen">`, sin `h2`): veredicto con la razón que gobierna («Cumple · rige Flexión, 0.97») y de 2 a 6 resultados principales de esa
   herramienta (`class="dato"`: etiqueta, valor y unidad). Elige los que un ingeniero llevaría al plano: dimensiones, armado, espesores, factores de seguridad.
   Si hay avisos, dilo: «Cumple · 2 observaciones». Si la herramienta no compara con ningún límite: «Sin límites que verificar».
4. **Verificaciones** en tabla `Comprobación | Calculado | Límite | Estado`, con unidad en ambos valores y la cita de la norma en la comprobación.
   - Estado: `Cumple`, `No cumple`, `Aviso` o `No verificado`. Color y texto, nunca solo color. «No cumple» debe resaltar también en blanco y negro.
   - Donde ambos lados son números y la comparación es directa, añade una quinta columna `Uso` con la razón demanda/capacidad en dos decimales. Omítela si no tiene sentido físico.
   - La misma lista alimenta la pantalla: añade ahí la columna «Calculado». No dupliques la lógica.
5. **Punto decimal** en todo el documento, también en el método, los gráficos y las observaciones.
   Algunas notas llegan con coma desde `src/calc/` (p. ej. el macizado de `vigueta.js`): cámbialas al armar el documento, no en el cálculo. Si un
   `validar_*.py` exige la coma, no lo toques: dilo en tu mensaje final.
6. **Páginas.** «Código · Rev. n» y «Página n de m» con `counter(page)` y `counter(pages)` en el margen de `@page`. Encabezados de tabla repetidos en cada página.
   Una fila, una figura o una ecuación no se parten; un título no queda solo al final. Firmas e historial van en `<section class="control">`, sin partirse.
7. **Aspecto**, con el lenguaje de las apps: Archivo o Helvetica/Arial, sin mayúsculas forzadas, líneas de 1 px, un solo acento `#0B6AA8`, texto de 9.5 a 10 pt y nada menor de 8 pt.
   Números alineados a la derecha con cifras tabulares. En «Método y ecuaciones», la explicación va en letra normal y la ecuación en su propia línea.
   Debe leerse bien impreso en blanco y negro.
8. **Código** en mayúsculas: `FV-FLEXION-253293`. Los nombres internos salen con su texto en español («Trabazón de agregados»).
9. Corrige el texto encimado de la sección del canal solo en la memoria y en la pantalla, si comparten función; la lámina no debe cambiar.

## Fuera de alcance

Láminas (tarea 147), datos de ejemplo de FRAVA Agua (148) y desarrollo numérico paso a paso (149). Cálculos, `web/`, `.github/` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/146.pruebas.sh` debe terminar con código 0. Después abre al menos una memoria por app en `web/capturas/documentos/*.pdf` y corrige lo que se vea mal aunque la prueba pase.
