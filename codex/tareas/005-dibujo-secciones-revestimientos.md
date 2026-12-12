# 005 · Dibujo de las 4 secciones y los revestimientos: pantalla, memoria, PDF y DXF
Agente: codex
Archivos: apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/memoria.js, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/dxf.test.js, apps/frava-canal/test/casosDxf.js, apps/frava-canal/test/memoria.test.js
Depende de: 003 (integrada), 004 (integrada)

Pruebas: `codex/tareas/005.pruebas.sh`

## Objetivo
La tarea 003 dejó el motor con 4 secciones (trapezoidal, rectangular, triangular y circular), 6 revestimientos y
el criterio de diseño automático. El dibujo sigue suponiendo un **trapecio de concreto**. Esta tarea hace que la
figura de la pantalla (`svgSeccion`), la memoria (`memoriaHtml`), la lámina PDF (`laminaHtml`) y la lámina DXF
(`dxfLamina`) dibujen y describan **correctamente** cada combinación. También pasa los colores de los planos a la
paleta nueva (tarea 004).

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/canal.js`, `secciones.js` y `revestimientos.js`, enteros. Son la fuente de verdad. El resultado
  trae `r.seccion`, `r.criterio`, `r.diametro`, `r.suelo`, `r.revestimiento` (con `estado` y `fuente`),
  `r.cantidadRevestimiento`, `r.unidadRevestimiento` y `r.verificaciones` (incluye `talud` y `llenado`).
  **No los modifiques.**
- `src/draw/seccion.js`: `geometria`, `dibujo`, `anotarSeccion`, `extension`, `svgSeccion`, `escalaNormalizada`,
  `notasLamina`, `laminaHtml` y `dxfSeccion`.
- `src/draw/dxfLamina.js`, `src/draw/memoria.js` y `tools/plantilla_dxf.py`, enteros.
- `src/ui/tema.js`: paleta nueva. Es ESM y no se puede `require`; copia los hex que necesites como constantes con
  nombre en `seccion.js` y anota en un comentario que salen de `tema.js`.
- `codex/tareas/001-*.md` y `002-*.md`: las reglas de la lámina DXF siguen vigentes (handles, sin código 67,
  `alturaModelo`, sin `__` ni centinelas sin reemplazar).

## Qué implementar

### 1. Geometría por sección (`geometria` en `seccion.js`)
Una sola función que, según `r.seccion`, devuelva el **perfil interior** como polilínea, el **perfil exterior**
desplazado `e` hacia afuera (normal a cada tramo), el **área mojada** como polígono y los puntos de corona.
No hagas una función por sección para cada salida: `dibujo`, `anotarSeccion` y `dxfLamina` consumen esta
única geometría (regla de oro, `codex/ROLES.md`).

| sección | interior (origen: centro del fondo) |
|---|---|
| trapezoidal | como hoy |
| rectangular | trapecio con z = 0 |
| triangular | `[-zH, H] → [0, 0] → [zH, H]` |
| circular | arco de centro `(0, D/2)` y radio D/2, de corona a corona (la sección llena es H = D), aproximado con **64 segmentos** como mínimo. El área mojada es el segmento circular bajo y. |

Con `e = 0` (tierra) o con geomembrana no hay anillo. La geomembrana se dibuja como **línea gruesa** sobre el
perfil interior y se extiende **0.50 m** en horizontal sobre la corona de cada lado (el anclaje que suma la 003).
Usa la misma constante: impórtala si la 003 la exporta; si no, anota que está duplicada a propósito.

### 2. Material del revestimiento
Una tabla en `seccion.js` con el relleno o el estilo de cada clave de `REVESTIMIENTOS` (SVG y PDF) y su color ACI (DXF):
- `concreto`: relleno gris claro.
- `mamposteria`: relleno gris piedra, más oscuro que el concreto.
- `ladrillo`: relleno terracota.
- `gaviones`: relleno gris con contorno discontinuo.
- `geomembrana`: línea negra gruesa, sin relleno.
- `tierra`: solo el perfil, con el color de terreno.

Elige los colores con la paleta de la 004: `C.obra` para tierra y terreno, `C.agua` para el agua y `C.tinta` para las líneas.
En DXF el relleno va en el HATCH de `C-CANL-HTCH`, con el color ACI de la tabla.

### 3. Cotas y rótulos (`anotarSeccion`)
- `b`: solo si `b > 0` (no en triangular ni en circular).
- `T`, `H`, `y` y `BL`: en las 4 secciones. En circular, además `Ø D = X.XX m` (no se acota H, porque H = D).
- `1 : z`: solo si `z > 0`.
- Rótulo del revestimiento: `<nombre> e = X cm`, salvo en tierra. En geomembrana: `geomembrana HDPE 1.5 mm`.
- Banqueta y camino de servicio: como hoy en las secciones abiertas. En circular, la corona es el borde del
  conducto: dibuja el terreno a nivel de la corona y no el camino.

### 4. Notas de la lámina (`notasLamina`, compartida por el PDF y el DXF)
La nota 2 y la nota 3 dependen del revestimiento:

| revestimiento | nota 2 | nota 3 |
|---|---|---|
| concreto | la de hoy | la de hoy (juntas) |
| mamposteria | `Revestimiento de mampostería de piedra, espesor X cm.` | `Juntas y mortero según especificaciones técnicas del proyecto.` |
| ladrillo | `Revestimiento de ladrillo con mortero, espesor X cm.` | `Juntas y mortero según especificaciones técnicas del proyecto.` |
| geomembrana | `Geomembrana HDPE 1.5 mm anclada 0.50 m en cada corona.` | `Valores de n y velocidad adoptados: verificar con ficha técnica del fabricante.` |
| gaviones | `Colchón de gaviones, espesor X cm.` | `Valores de n y velocidad adoptados: verificar con ficha técnica del fabricante.` |
| tierra | la de hoy | la de hoy |

No inventes dosificaciones, mallas ni geotextiles: no hay fuente.

- El **detalle de junta** sale **solo con concreto**. Con los demás revestimientos borra las entidades de
  `C-CANL-JNTA` en el DXF, como ya se hace con tierra, y omite el bloque en el PDF.
- Cajetín, `CONTENIDO`: `SECCIÓN TÍPICA DE CANAL <SECCIÓN> · <REVESTIMIENTO>`, en mayúsculas. Ejemplo:
  `SECCIÓN TÍPICA DE CANAL CIRCULAR · CONCRETO`.

### 5. Cuadro de datos hidráulicos (PDF y DXF, las mismas filas)
14 filas, en este orden:
1. Sección
2. Criterio de diseño (`r.criterio`)
3. Caudal Q
4. Pendiente S en ‰ y %, juntas, p. ej. `1.00 ‰ (0.10 %)`
5. n de Manning
6. Talud z (`—` si no aplica)
7. Ancho de fondo b, o Diámetro D en circular (cambia la etiqueta); `—` en triangular
8. Tirante normal y
9. Tirante crítico yc
10. Bordo libre BL
11. Altura total H
12. Velocidad V
13. Froude Fr
14. Régimen

En `plantilla_dxf.py` pasa a 14 filas (`__F0__` … `__F13__`). La etiqueta de la fila 7 también es un token
(`__L6__`). **Regenera `plantillaLamina.js` con el script**, nunca a mano. Comprueba en los PNG que el
cuadro no choque con el detalle de junta: si choca, baja el detalle y explica el cambio.

### 6. Memoria (`memoria.js`)
Agrega o ajusta estas filas y secciones:
- Sección y **criterio de diseño**, con la relación usada y su fuente:
  - máxima eficiencia: `b = 2y(√(1+z²) − z)`; en rectangular `b = 2y`; en triangular `z = 1`;
  - mínima infiltración: `b = 4y(√(1+z²) − z)`, de Villón Béjar, *Hidráulica de canales*;
  - circular: `y/D ≤ 0.75`, criterio adoptado.
- Revestimiento: n, vMax y su **procedencia** (`r.revestimiento.fuente`). Si `estado` es `SELECCIONADO`, agrega la
  frase `Valor adoptado: verificar con ficha técnica del fabricante o especificación del proyecto.`
- Tierra: tipo de suelo, n y vMax de Fortier y Scobey (1926), en Chow (1959), tabla 7-3. Talud mínimo
  recomendado (`SELECCIONADO`).
- Cómputos: `cantidadRevestimiento` con su unidad (m³ o m²); sin fila de revestimiento en tierra.
- Todas las verificaciones de `r.verificaciones`, incluidas `talud` y `llenado`.

### 7. Pantalla (`svgSeccion`)
Las mismas reglas, en modo `compacto`, con la paleta nueva. Fondo blanco, porque lo pone `App.js`.

### 8. Pruebas
- `test/casosDxf.js`: conserva A, B y C y agrega:
  - D: `rectangular` + `mamposteria`, Q = 1, S = 0.001
  - E: `triangular` + `geomembrana`, Q = 0.2, S = 0.002, z = 1.5
  - F: `circular` + `concreto`, Q = 1, S = 0.001
  - G: `trapezoidal` + `tierra`, suelo `arena_fina`, Q = 0.3, S = 0.0005, z = 3 (modo automático: mínima infiltración)
  - H: `trapezoidal` + `gaviones`, Q = 5, S = 0.002, z = 1.5
- `test/dxf.test.js`: los controles de hoy, para los 8 casos. Además:
  - el detalle de junta solo aparece en A, C y F (concreto);
  - el `CONTENIDO` del cajetín nombra la sección;
  - en F aparece `Ø D` y no aparece `b =`;
  - en E no aparece `b =`;
  - en G la nota 2 es la de tierra.
- `test/memoria.test.js` (nuevo):
  - la memoria de G dice `Mínima infiltración` y `Fortier`;
  - la de E dice `verificar con ficha técnica`;
  - la de F dice `y/D`;
  - la de A dice `Máxima eficiencia`;
  - ninguna contiene `undefined`, `NaN` ni `null`.
- `tools/validar_dxf.py`: los 8 casos. Mismas aserciones de hoy (auditoría, layout, escala de la ventana,
  cajetín y modelo dentro de la ventana) y un PNG por caso en `tools/salida/`.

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
- No tocar `src/calc/`, `App.js`, `src/ui/` ni `backend-hf/`.
- No agregar dependencias. Python: solo `ezdxf` y `matplotlib`.
- No cambiar escalas, capas NCS ni el formato del cajetín, salvo lo que pide esta tarea.
