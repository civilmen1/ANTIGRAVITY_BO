# 002 · Canal de tierra: sin revestimiento en cálculo, pantalla, memoria y planos
Agente: codex
Archivos: apps/frava-canal/src/calc/canal.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/memoria.js, apps/frava-canal/App.js, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/test/dxf.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 001 (integrada)

Pruebas: `codex/tareas/002.pruebas.sh`

## Problema
Con `revestimiento: 'tierra'` (canal en tierra **sin revestir**) la app igual usa un espesor de
revestimiento (7.5 cm por defecto):
- cobra concreto en los cómputos;
- dibuja la losa de revestimiento en la sección (pantalla, PDF y DXF);
- pone las notas de juntas y sello elastomérico y el **detalle de junta**, que no aplican a tierra.

Criterio (DERIVADO): un canal en tierra no tiene revestimiento. Espesor 0, concreto 0, sin juntas.

## Qué cambiar
1. **Cálculo (`src/calc/canal.js`):** si `revestimiento === 'tierra'`, forzar `espesor = 0` en `entrada`
   devuelta. Así `concretoPorM` y `concretoTotal` dan 0 y la excavación se calcula sin el sobreancho.
   No cambiar ninguna otra fórmula.
2. **App (`App.js`):** con tierra, ocultar el campo "Espesor" (o mostrarlo deshabilitado con "—"). En
   los cómputos no mostrar la fila de concreto, o mostrar 0.
3. **Memoria (`memoria.js`):** con tierra, la fila de espesor dice "sin revestimiento" y no aparece concreto.
4. **Sección (`seccion.js`, `geometria`/`dibujo`):** con espesor 0 no se dibuja el anillo de revestimiento
   ni el rótulo "revestimiento e = …". Sí se dibuja la línea del terreno natural del cauce.
   Reutiliza las funciones existentes (regla de oro en `codex/ROLES.md`): no duplicar `dibujo` ni
   `anotarSeccion`; agrega la condición dentro de ellas.
5. **Lámina PDF (`laminaHtml`) y DXF (`dxfLamina` + plantilla):** con tierra:
   - notas 2 y 3: "Canal en tierra sin revestimiento: perfilar y compactar taludes y fondo." y
     "Sin juntas de contracción.". Las demás notas quedan iguales;
   - el bloque **DETALLE DE JUNTA** no aparece. En el DXF hazlo con un token que la plantilla deje vacío
     (regenera `plantillaLamina.js` con `tools/plantilla_dxf.py`, nunca a mano), o con la entidad en una
     capa que se borra; explica la opción en el mensaje final.
6. Concreto y mampostería siguen exactamente igual que hoy.

## Pruebas de aceptación
- `test/canal.test.js`: con tierra, `entrada.espesor === 0`, `concretoPorM === 0`, `concretoTotal === 0`; con
  concreto los valores no cambian (comparar contra un caso de antes).
- `test/dxf.test.js`: con tierra, el DXF no contiene `DETALLE DE JUNTA`, `sello elastom` ni `revestimiento e`;
  con concreto sí contiene `DETALLE DE JUNTA`.
- `tools/validar_dxf.py` sigue pasando los 3 casos (el caso B es tierra) y genera los PNG.
- `codex/tareas/002.pruebas.sh` corre todo.

## Fuera de alcance
Bordo libre, criterios de velocidad, `backend-hf/`, `.github/`, registro de usuarios, eslóganes.
