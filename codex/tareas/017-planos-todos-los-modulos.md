# 017 · Planos A3 (PDF) y DXF para Resalto, Remanso y Caudales, con una lámina común
Agente: codex
Archivos: apps/frava-canal/src/draw/laminaA3.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/dxf.test.js
Depende de: 015 (integrada). Corre en paralelo con la 016: no comparten archivos.

Pruebas: `codex/tareas/017.pruebas.sh`

## Objetivo
Hoy solo el canal tiene plano: `laminaHtml` (A3 PDF) y `dxfSeccion` (DXF R2010 desde la plantilla de
`tools/plantilla_dxf.py`). El usuario pidió planos para **todos los módulos**. La lámina actual es específica del canal:
14 filas con etiquetas fijas, el título `SECCIÓN TÍPICA` y la junta. Antes de agregar planos hay que hacerla
**común**. Si no, cada módulo copiaría el marco, el cajetín, el cuadro y la escala, lo que rompe la regla de oro.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/seccion.js`: `laminaHtml`, `escalaNormalizada`, `ESCALAS`, `filasLamina`, `notasLamina`, `contenidoLamina` y el cajetín;
- `src/draw/dxfLamina.js`, `src/draw/plantillaLamina.js` y `tools/plantilla_dxf.py`. Las marcas `__F0__`–`__F13__`,
  `__L6__`, `__N0__`… y los atributos del cajetín salen de ahí; la plantilla se **regenera con el script**, nunca a mano;
- `tools/validar_dxf.py` y `test/dxf.test.js`: cómo se valida el DXF (ezdxf `audit`, capas, PNG);
- los motores: `calcularResalto`, `metodoDirecto`/`metodoTramosFijos` y `calcularAforo`, y sus SVG
  (`svgResalto` y `svgPerfil`). Úsalos como referencia de contenido; el plano se dibuja **a escala** con la lámina común.

## Qué implementar
### 1. Lámina común
- `src/draw/laminaA3.js` → `laminaA3Html({ titulo, subtitulo, figura, filas, notas, cajetin, extras })`:
  - `figura(P, k)` dibuja en la zona de dibujo con la transformación metros → mm;
  - `escala` sale de `escalaNormalizada` o, para perfiles, de `{ escalaH, escalaV }`;
  - hasta 14 filas `[etiqueta, valor]` y hasta 6 notas;
  - cajetín `{ proyecto, contenido, elaborado, escala, lamina, fecha }`.
  Mueve aquí el marco, el cuadro, las notas, el cajetín y la escala gráfica que hoy están en `laminaHtml`.
  `seccion.laminaHtml(r, meta)` pasa a ser un envoltorio de `laminaA3Html`, y su salida queda **igual** (las pruebas
  de hoy lo comprueban).
- Plantilla DXF genérica:
  - en `tools/plantilla_dxf.py`, las 14 etiquetas pasan a ser marcas `__L0__`–`__L13__` y el título, la marca
    `__TITULO__`;
  - regenera `plantillaLamina.js` con el script;
  - en `dxfLamina.js`, extrae `dxfLaminaComun({ titulo, subtitulo, filas, notas, cajetin, extension, escala, entidades, conJunta })`
    y deja `dxfLamina(r, meta)` del canal como envoltorio. Las filas que sobran quedan vacías;
  - el DXF del canal debe seguir pasando todas las aserciones de `test/dxf.test.js` y de `validar_dxf.py`.
- Usa una sola función `esc` (la de `controlDocumento.js`) y borra la de `seccion.js`.

### 2. Planos de los módulos (`src/draw/planos.js`)
Cada uno exporta `laminaXxxHtml(r, meta)` → `{ html, escala }` y `dxfXxx(r, meta)` → texto DXF, con las capas `C-CANL-*`,
`C-ANNO-*` y `C-TOPO-*` de la plantilla:
1. **Resalto** (lámina `RH-01`, título `RESALTO HIDRÁULICO`):
   - perfil longitudinal a escala: fondo; superficie y1 → y2 a lo largo de L (curva esquemática rotulada) o de
     `10·(y2 − y1)` con la leyenda `L no calculada`; línea de energía con ΔE;
   - cotas y1, y2, L y ΔE;
   - corte de la sección en y2 (con `geometria` si la sección es de canal; si no, con `propiedades`);
   - cuadro: sección, Q, y1, y2, yc, Fr1, Fr2, ΔE, eficiencia, L, tipo y estado de L;
   - notas: fuente de M(y) y de L (SELECCIONADO, verificar) y los avisos del motor.
2. **Remanso** (lámina `RM-01`, título `PERFIL DE FLUJO GRADUALMENTE VARIADO`):
   - perfil a escala H con exageración vertical V. El cajetín dice `H 1:a · V 1:b`;
   - fondo con S0, superficie calculada, yn (discontinua), yc (punteada) y estaciones cada 5 tramos con su tirante;
   - cuadro: perfil (tipo y zona), método, Q, n, S0, yn, yc, y1, y final, L y n.º de tramos;
   - notas: ecuación usada y fuente (Villón; Chow, cap. 10).
3. **Caudales** (lámina `AF-01`, título según la estructura):
   - `francis`/`thomson`: elevación de la placa a escala (cresta L o V de 90°, h y lámina) y un corte;
   - `compuerta`: corte longitudinal con y1, a y `Cc·a`;
   - `orificio`: elevación del muro con el orificio y corte con h;
   - `parshall`: planta **esquemática S/E** con W, la sección de medición Ha y la nota
     `Dimensiones completas según USBR, Water Measurement Manual; no se dibujan a escala en esta versión`. No inventes cotas;
   - cuadro: estructura, datos, Q, la variable resuelta y los coeficientes con su estado.

### 3. Validación
- `tools/validar_dxf.py`: agrega 3 casos (resalto rectangular b=2, Q=5, y1=0.40; remanso con el caso inicial de la 012;
  francis L=1, h=0.20) con `audit` sin errores y su PNG.
- Revisa los PNG: que no haya textos encimados ni figuras fuera del marco.

## Pruebas
- `test/planos.test.js`:
  - para los 3 módulos, el HTML trae el título, el código de lámina (RH-01, RM-01, AF-01), el cuadro con los valores del
    motor formateados y ningún `undefined`, `NaN` ni `null`;
  - el DXF empieza con `AC1024`, no deja marcas `__…__` sin resolver y trae las capas esperadas;
  - en remanso, el cajetín dice `H 1:` y `V 1:`.
- `test/dxf.test.js`: las aserciones del canal no cambian. Agrega que `seccion.js` ya no define `esc`.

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
- `App.js` y `src/ui/` (tarea 018), y las memorias y `vista3d.js` (tarea 016).
- Las dimensiones completas del Parshall y los planos de pozas disipadoras: tareas futuras.
- No agregar dependencias. `ezdxf` solo se usa en `tools/`, como hoy.
