# 039 · Aforador Parshall a escala con las dimensiones del USBR, más el selector de bordo libre de poza
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/src/ui/pantallas/Rapidas.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/aforos.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/test/herramientas.test.js
Depende de: 038 (integrada).

Pruebas: `codex/tareas/039.pruebas.sh`

Lee antes de empezar: `codex/fuentes/parshall-usbr-fig8-9.md` y `codex/revisiones/038.md`.

## Objetivo
1. Hoy la lámina del aforador Parshall es una «PLANTA ESQUEMÁTICA S/E», con la nota «no se dibujan a escala en esta
   versión». Ya tenemos la fuente: USBR, *Water Measurement Manual*, Fig. 8-9. Claude la transcribió en
   `codex/fuentes/parshall-usbr-fig8-9.md`. El aforador se dibuja a escala real, con planta, corte longitudinal,
   corte transversal en la garganta y vista 3D, todos acotados.
2. Pendiente de la revisión de la 038: el selector `Bordo libre de poza` en la pantalla de rápidas.
3. Pendiente de la revisión de la 038: separar el rótulo «Corona de muro», que sale duplicado y pegado a la cota
   `0.8·y₂` en el corte longitudinal de la poza de la lámina RA-01.

## Dimensiones (USBR WMM, Fig. 8-9, hoja 2), en pulgadas
Guárdalas en `aforos.js` en **pulgadas tal como están aquí** y conviértelas con `× 0.0254` al usarlas. No redondees.
Estado `VERIFICADO` con la fuente `USBR, Water Measurement Manual, Fig. 8-9 (fracciones leídas de figura; verificar)`.

| W | A | 2/3A | B | C | D | E | T | G | K | M | N | P | R | X | Y |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 3" | 18.375 | 12.25 | 18 | 7 | 10.1875 | 12 a 18 | 6 | 12 | 1 | — | 2.25 | — | — | 1 | 1.5 |
| 6" | 24.4375 | 16.3125 | 24 | 15.5 | 15.625 | 24 | 12 | 24 | 3 | 12 | 4.5 | 35.5 | 16 | 2 | 3 |
| 9" | 34.625 | 23.125 | 34 | 15 | 22.625 | 30 | 12 | 18 | 3 | 12 | 4.5 | 42.5 | 16 | 2 | 3 |
| 1' | 54 | 36 | 52.875 | 24 | 33.25 | 36 | 24 | 36 | 3 | 15 | 9 | 58.75 | 20 | 2 | 3 |
| 1.5' | 57 | 38 | 55.875 | 30 | 40.375 | 36 | 24 | 36 | 3 | 15 | 9 | 66 | 20 | 2 | 3 |
| 2' | 60 | 40 | 58.875 | 36 | 47.5 | 36 | 24 | 36 | 3 | 15 | 9 | 73 | 20 | 2 | 3 |
| 3' | 66 | 44 | 64.75 | 48 | 61.875 | 36 | 24 | 36 | 3 | 15 | 9 | 87.5 | 20 | 2 | 3 |
| 4' | 72 | 48 | 70.625 | 60 | 76.25 | 36 | 24 | 36 | 3 | 18 | 9 | 106.75 | 24 | 2 | 3 |
| 5' | 78 | 52 | 76.5 | 72 | 90.625 | 36 | 24 | 36 | 3 | 18 | 9 | 121.25 | 24 | 2 | 3 |
| 6' | 84 | 56 | 82.375 | 84 | 105 | 36 | 24 | 36 | 3 | 18 | 9 | 135.5 | 24 | 2 | 3 |
| 7' | 90 | 60 | 88.25 | 96 | 119.375 | 36 | 24 | 36 | 3 | 18 | 9 | 150 | 24 | 2 | 3 |
| 8' | 96 | 64 | 94.125 | 108 | 133.75 | 36 | 24 | 36 | 3 | 18 | 9 | 164.25 | 24 | 2 | 3 |

Significado de cada letra:
- W: ancho de la garganta.
- A: longitud de la pared convergente. La regla Ha va a 2/3A de la cresta, medido sobre la pared.
- B: longitud de la sección convergente, en el eje.
- C: ancho a la salida.
- D: ancho a la entrada.
- E: altura de las paredes.
- T: longitud de la garganta.
- G: longitud de la sección divergente.
- K: elevación de la salida sobre la cresta.
- M: transición de entrada con pendiente 1/4 (no existe en el de 3").
- N: descenso del piso de la garganta bajo la cresta.
- P y R: ancho y radio de las aletas de entrada (opcionales; no las dibujes).
- X e Y: ubicación de la regla Hb.

Para el de 3" usa E = 18 pulg. (el valor superior del rango) y deja un aviso: «E = 12 a 18 pulg. según USBR; se
adopta 18».

## Qué implementar
### `aforos.js`
- Agrega `dimensiones` al resultado de `parshall`: `{ A, dosTerciosA, B, C, D, E, T, G, K, M, N, X, Y }` en metros.
- **Altura de muro** = E de la tabla, con la fuente USBR Fig. 8-9 y estado `VERIFICADO`.
- Si `Ha ≥ E − K`, agrega el aviso `La carga Ha supera la altura útil de pared: elegir una garganta mayor`. El agua
  en la sección convergente no puede pasar la pared.
- **No cambies** C, m ni los límites de sumergencia.
- **Solo nota para Claude** (no cambies nada): la ecuación de 1 a 8 pies usa `4W·Ha^(1.522·W^0.026)`. La Tabla 8-6 da
  C y n redondeados. Mantén lo que hay.

### `planos.js` (lámina del aforo Parshall)
Reemplaza `parshall(r)` y `perfilParshall` por vistas a escala con las cotas de la tabla. Usa los grosores ISO 128
como el resto de las láminas.
- **PLANTA:**
  - las paredes de la sección convergente (de D a W en la longitud B);
  - la garganta (W por T);
  - la sección divergente (de W a C en la longitud G);
  - las reglas Ha (a 2/3A) y Hb (X, Y);
  - cotas de A, 2/3A, B, T, G, D, W y C;
  - flecha de flujo.
- **CORTE LONGITUDINAL:**
  - entrada con pendiente 1/4 en la longitud M (si existe);
  - cresta a nivel en B;
  - piso de la garganta que baja N;
  - piso de la sección divergente que sube hasta K sobre la cresta;
  - pared de altura E;
  - lámina de agua con la carga Ha en la regla;
  - cotas de E, N, K y Ha.
- **CORTE TRANSVERSAL** en la garganta: W, pared E, tirante y la cota `H muro = E` en negrita, como en las demás
  láminas.
- Quita la nota «no se dibujan a escala en esta versión». Pon en su lugar la nota de la fuente con «fracciones leídas
  de figura; verificar».
- **Bordes de la poza en RA-01:** separa el rótulo «Corona de muro» de la cota `0.8·y₂` y deja uno solo por vista.

### `vista3d.js`
El aforador Parshall en 3D con las mismas dimensiones: secciones convergente, garganta y divergente; piso con los
quiebres N y K; paredes de altura E.

### `memoriaAforo.js`
Tabla de dimensiones de la garganta elegida, en mm, con su fuente.

### `herramientas.js` y `pantallas/Rapidas.js` (selector de bordo libre)
Lo que pide `codex/revisiones/038.md`, observación 1:
- `criterioBLPoza: 'canal'` en `INICIAL_RAPIDA_POR_TIPO.rapida`;
- el campo en `camposRapida`;
- el selector con `Opciones` y `CRITERIOS_BL_POZA` en `Rapidas.js`.

### `validar_dxf.py`
Caso `AforoParshall1pie`: W = 1', Ha = 0.30 m. Mira el PNG antes de entregar.

## Pruebas
- `aforos.test.js`:
  - con W = 1' las dimensiones son A = 54·0.0254, B = 52.875·0.0254, D = 33.25·0.0254, E = 36·0.0254 y N = 9·0.0254
    (tolerancia 1e-9);
  - el muro es E;
  - con W = 3" sale el aviso del rango de E;
  - con W = 6" y Ha = 0.55 m (E − K = 0.533 m) sale el aviso de altura útil.
- `planos.test.js`: la lámina del aforo Parshall tiene las cotas A, B, T, G, W, E, N y K, y no tiene «S/E», `NaN` ni
  `undefined`.
- `vista3d.test.js`: el aforador Parshall genera geometría finita.
- `herramientas.test.js`: `criterioBLPoza` está en los campos de la rápida y llega al motor.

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
- Gargantas de 1", 2" y de 10 a 50 pies.
- Corrección por sumergencia.
- Aletas P y R.
- No agregar dependencias.
