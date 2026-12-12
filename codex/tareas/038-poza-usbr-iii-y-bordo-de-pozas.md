# 038 · Poza USBR III (EM-25) en el motor, la memoria, la pantalla y los planos; bordo libre de pozas con fuente
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/rapidas.test.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js
Depende de: 037 (integrada).

Pruebas: `codex/tareas/038.pruebas.sh`

## Objetivo
El usuario subió el EM-25 y *Design of Gravity Dams*. Claude leyó ambos documentos y extrajo de ellos lo que sigue.
Hoy el motor dice `USBR III no implementado: falta la fuente (EM-25)`. Esta tarea implementa la poza USBR III y deja el
bordo libre de las pozas con su fuente. **Usa solo estos valores.**

### Fuentes
- **[EM25]** Peterka, *Hydraulic Design of Stilling Basins and Energy Dissipators*, USBR Engineering Monograph 25,
  sección 2 (Basin III):
  - Fig. 17: proporciones;
  - Fig. 18: altura de bloques y umbral;
  - Fig. 12: longitud;
  - reglas 1 a 10, págs. 38–39.
- **[GD]** USBR, *Design of Gravity Dams* (1976):
  - §9-21(a)(4), pág. 192;
  - Fig. 9-34, pág. 193 (reproduce las figuras del EM-25);
  - §9-21(e), pág. 198 (bordo libre).
- **[K]** Kamel, *Operation and Safety of Dams*, apunte de curso. Da las mismas rectas de la Fig. 18, y Claude las
  comprobó sobre la figura.

### Reglas de la poza USBR III
| Elemento | Valor | Fuente y estado |
|---|---|---|
| Aplicación | F1 > 4.5. Puede servir desde 4.0, pero no es seguro: aviso | EM25, regla 3 · VERIFICADO |
| Velocidad de entrada | V1 ≤ 15.2 m/s (50 ft/s). El EM-25 da 50 a 60 ft/s como límite arbitrario | GD §9-21(a)(4) y EM25 · VERIFICADO |
| Caudal unitario | q ≤ 18.6 m³/s/m (200 ft³/s por pie). Si se excede: aviso «hacer modelo» | EM25 · VERIFICADO |
| Tirante de agua abajo | y2 completo (1.0·y2), sin reducir | EM25, regla 1 · VERIFICADO |
| Bloques de entrada | altura = ancho = separación = y1; mínimo 0.20 m (8 in); medio espacio junto a las paredes | EM25, regla 4 · VERIFICADO |
| Bloques amortiguadores: posición | cara aguas arriba a 0.8·y2 de la cara aguas abajo de los bloques de entrada | EM25, regla 6 · VERIFICADO |
| Bloques amortiguadores: altura | `h3 = y1·(1.30 + 0.164·(F1 − 4))` | EM25, Fig. 18 (recta) = K · VERIFICADO |
| Bloques amortiguadores: forma | ancho = separación = 0.75·h3; corona 0.2·h3; talud posterior 1:1; cara aguas arriba vertical; medio espacio junto a las paredes | EM25, Fig. 17 · VERIFICADO |
| Umbral final | `h4 = y1·(1.25 + 0.056·(F1 − 4))`, macizo, talud 2:1 | EM25, Fig. 18 (recta) = K · VERIFICADO |
| Longitud L_III | desde el pie de los bloques de entrada hasta el final del umbral; `L/y2` interpolado linealmente en la tabla | EM25, Fig. 12 · SELECCIONADO, «leído de figura, verificar» |

Tabla `L/y2` de la poza III, leída de la Fig. 12 del EM-25:

| F1 | 4.5 | 5 | 6 | 7 | 8 | 9 | 10 | 12 | 14 | 16 |
|---|---|---|---|---|---|---|---|---|---|---|
| L/y2 | 2.22 | 2.32 | 2.46 | 2.56 | 2.63 | 2.68 | 2.71 | 2.74 | 2.73 | 2.71 |

Fuera de rango, usa el valor del extremo con un aviso. Kamel propone `L = y2·[2.4 + 0.073·(F1 − 4.5)]` y `2.8·y2`
para F1 > 10. Da un 3 a 8 % más largo que la figura: menciónalo en la memoria como alternativa conservadora, **sin
usarlo**.

### Bordo libre de las pozas USBR (II, III y IV)
[GD] §9-21(e), pág. 198: «A freeboard of 5 to 10 feet is usually provided to allow for surging and wave action in the
stilling basin. For smaller, low-head basins, the required freeboard will be nearer the lower value… A minimum
freeboard may be used if overtopping by the waves will not cause significant damage… Wherever practical, a hydraulic
model should be used». El EM-25 no da una fórmula de bordo: las alturas de muro quedan a criterio.

Ese criterio es para vertederos de presas. Para obras de canal se mantiene el criterio actual.

## Qué implementar
### `src/calc/rapidas.js` (`calcularPoza`)
- Agrega `'USBR III'` a `pozasAplicables` cuando `F1 > 4.5`, `V1 ≤ 15.2` y `q ≤ 18.6`.
- **Recomendación con F1 > 4.5:** USBR III si es aplicable (es más corta); si no, USBR II. Las demás reglas siguen
  como están.
- Quita el aviso `USBR III no implementado…`. Con `tipoPoza: 'USBR III'` no aplicable, da el mismo aviso que las otras
  pozas no aplicables y explica el motivo (`V1 > 15.2 m/s`, `q > 18.6` o `F1 ≤ 4.5`).
- Dimensiones de `poza` para la III, con la misma forma de objeto que las otras pozas para que el dibujo las lea:
  `bloques` {altura, ancho, separacion, cantidad}, `amortiguadores` {posicion, altura, ancho, separacion, corona,
  cantidad}, `umbral` {altura, talud: 2}, `longitud`, `tiranteRequerido` (= y2) y `coeficientes` con su fuente y
  estado.
  - La cantidad de bloques y de amortiguadores sale del ancho `b`, con medio espacio junto a cada pared. Escribe la
    fórmula en un comentario.
- **Bordo libre:**
  - Nueva entrada `criterioBLPoza`: `'canal'` (por defecto) o `'presa'`.
  - Con `'canal'`, el muro de las pozas USBR sigue como hoy (`alturaMuro`). El aviso pasa a ser: `Bordo libre de poza
    según criterio de canal. USBR (Design of Gravity Dams, §9-21(e)) recomienda 1.5 a 3.0 m en pozas de vertederos de
    presas; el EM-25 lo deja a criterio.`
  - Con `'presa'`: BL = 1.5 m, con la fuente GD §9-21(e) y estado `SELECCIONADO`, y el aviso `Valor inferior para
    pozas pequeñas de baja carga; en vertederos altos usar hasta 3.0 m o modelo hidráulico`.
  - SAF no cambia (y2/3, French).

### `src/draw/memoriaRapida.js`
- Dimensiones de la poza III, con la tabla de reglas y sus fuentes en la trazabilidad.
- Nota con la alternativa conservadora de Kamel para la longitud.
- Quita «USBR III … pendiente de fuente» del alcance. El disipador de impacto (VI) sigue pendiente.

### `src/ui/herramientas.js`
- `TIPOS_POZA` agrega `['USBR III', 'USBR III']`.
- Selector `Bordo libre de poza: criterio de canal | USBR presas (1.5 m)` en la rápida lisa y en la caída. Si la caída
  no usa `calcularPoza`, solo en la rápida; anótalo.

### `src/draw/planos.js`, `src/draw/vista3d.js` y `tools/validar_dxf.py`
- La lámina RA-01 y la vista 3D dibujan la poza III:
  - bloques de entrada;
  - bloques amortiguadores a 0.8·y2 con h3, con su perfil trapecial (corona 0.2·h3, talud 1:1);
  - umbral macizo 2:1;
  - cotas de L_III, 0.8·y2, h3 y h4.
- El corte longitudinal y el corte de la poza siguen el patrón de las pozas II y IV.
- `validar_dxf.py`: caso `RapidaUSBRIII` con los datos de Carabuco, que ahora recomiendan III. Mira su PNG antes de
  entregar.

## Pruebas
`test/rapidas.test.js`. Los valores de referencia los calculó Claude:
- **Carabuco** (`Q=4.46, b=2.5, n=0.015, S0=0.27, y0=0.69, dx=0.7164`): F1 ≈ 5.935 y V1 ≈ 8.50 m/s, así que la
  recomendada es `USBR III`. Con `y1 = r.y1`, `y2 = r.y2` y `F1 = r.F1`:
  - `h3 = y1·(1.30 + 0.164·(F1 − 4))`;
  - `h4 = y1·(1.25 + 0.056·(F1 − 4))`;
  - `L = y2·(2.32 + (F1 − 5)·0.14)`;
  - posición de los amortiguadores = 0.8·y2.

  Tolerancia 1e-9. Con y1 = 0.210 y F1 = 5.935, h3 ≈ 0.340 m y h4 ≈ 0.285 m.
- Con `V1 > 15.2` y F1 > 4.5: la recomendada es USBR II y III no figura entre las aplicables.
- `tipoPoza: 'USBR III'` con F1 = 3: aviso de no aplicable y se usa la recomendada.
- Interpolación: `L/y2` en F1 = 8 vale 2.63; en F1 = 11, 2.725; en F1 = 20, 2.71 con aviso.
- Bloques de entrada: con y1 = 0.12 la altura es 0.20.
- `criterioBLPoza: 'presa'` da BL = 1.5 en el muro de la poza. Por defecto da el criterio de canal con el aviso nuevo.
- Los casos existentes que pedían `USBR II` de forma explícita siguen igual. Si una prueba existente dependía de que la
  recomendada fuera II, actualiza solo el valor esperado y anótalo en el mensaje final.

`test/herramientas.test.js`, `test/planos.test.js` y `test/vista3d.test.js`: III en el selector; la lámina y el 3D de
la III sin `NaN` ni `undefined`, con las cotas `h3`, `h4` y `0.8·y2`.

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
- Disipador de impacto (USBR VI) y deflectores.
- Cambiar la poza II, la IV o la SAF, salvo el aviso de bordo.
- No agregar dependencias.
