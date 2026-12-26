# 013 · Cotas coherentes: ancho en la corona (Tc) y espejo de agua (T) en todas las secciones
Agente: codex
Archivos: apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/test/dxf.test.js
Depende de: 008 (integrada). Corre en paralelo con la 009: no comparten archivos.

Pruebas: `codex/tareas/013.pruebas.sh`

## Problema
En la revisión de la 008 apareció una incoherencia en la lámina:
- en **trapezoidal, rectangular y triangular**, la cota `T = …` mide el **ancho en la corona**, a la altura H.
  Ejemplo: caso B, `T = 14.00 = 3 + 2·2·2.75`;
- en **parabólica y circular**, la cota `T = …` mide el **espejo de agua**, a la altura y, pero se dibuja arriba,
  a la altura de la corona. Ejemplo: caso I, `T = 1.80`, cuando el ancho en corona es 2.50.

Quien lee el plano no puede saber qué mide cada T. En el cuadro de datos no hay problema.

## Qué cambiar (`anotarSeccion` en `seccion.js`; lo usan el PDF, el SVG y el DXF)
1. **Secciones abiertas** (trapezoidal, rectangular, triangular y parabólica):
   - cota arriba, a la altura H: `Tc = X.XX` (ancho en la corona);
   - cota del espejo, a la altura y, por encima de la línea de agua y sin pisar el símbolo N.A.: `T = X.XX` (espejo).
     En modo `compacto` (pantalla) se omite la cota del espejo para no saturar el dibujo.
2. **Circular:** no hay corona abierta. Solo `T = X.XX` a la altura y (espejo), con líneas de extensión desde la
   superficie del agua. Ya está casi así: mueve la cota a la altura del agua o justo encima, y no a la corona.
3. Una nota en el cuadro de datos no hace falta: la fila "Espejo de agua" no existe y no se agrega.
4. DXF: las mismas cotas y textos, en la capa `C-ANNO-DIMS`.

## Pruebas (`test/dxf.test.js`)
- Caso B (trapezoidal): aparecen `Tc = 14.00` y `T = ` con el espejo `3 + 2·2·y` formateado.
- Caso I (parabólica): aparecen `Tc = ` con `2√(2pH)` y `T = 1.80`.
- Caso F (circular): aparece `T = ` y no aparece `Tc =`.
- Las aserciones de hoy siguen pasando. Los PNG de `tools/validar_dxf.py` se regeneran; revisa que las dos cotas
  no se superpongan en A, B, D, E, G, H e I.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `App.js`, `memoria.js` y la plantilla DXF.
- No agregar dependencias.
