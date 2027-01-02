# 063 · Esquema fijo arriba y vista 3D girable con zoom
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/panelEsquema.js (nuevo), apps/frava-canal/src/ui/pantallas/*.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/draw/encuadre.js (nuevo), apps/frava-canal/src/draw/planos.js (solo `vista3dLateralVillon`, para pasar opciones), apps/frava-canal/test/vista3d.test.js, apps/frava-canal/test/encuadre.test.js (nuevo)
Depende de: 062 (integrada).

Pruebas: `codex/tareas/063.pruebas.sh`

## Objetivo (pedido del usuario)
> «Para diseñar, el esquema debe estar al inicio en 3D y planta o corte; luego, para manipular los valores, se debe
> ver siempre el esquema para ver qué se está diseñando y queda fijo el esquema; por otra parte queda móvil todo el
> resto de la información, y permitir que la vista 3D se pueda girar y hacer zoom.»

Hoy, en cada pantalla de diseño, el esquema está abajo, después de los resultados. Además se desplaza junto con el
resto y la vista 3D es una imagen fija.

## 1. Panel de esquema fijo (`src/ui/panelEsquema.js`, nuevo)
Exporta `PanelDiseno({ acento, vistas, valido, cabecera, children })`.

- **Arriba, fijo** (no se desplaza):
  - un selector de vistas (`Opciones`) y debajo la figura.
  - La primera vista es siempre **3D** y es la vista inicial.
  - Las demás son las vistas 2D que ya tiene cada pantalla: corte, sección o perfil, con la etiqueta de hoy. La
    planta se agrega en otra tarea; deja el arreglo `vistas` abierto para sumarla.
- **Abajo, desplazable:** un `ScrollView` con `keyboardShouldPersistTaps="handled"`. Dentro van:
  1. `cabecera`: la etiqueta «Proyecto · …» y `Revision`, que hoy pone App.js;
  2. `children`: los datos, resultados, mensajes y botones de memoria y plano.
- **Alto del panel:**
  - 40 % del alto de la ventana, con un mínimo de 200 px (usa `useWindowDimensions`).
  - Con el teclado abierto baja a 28 % (usa los eventos `keyboardDidShow` y `keyboardDidHide` de `Keyboard`).
    Así siempre se ve el esquema mientras se escribe un dato.
- **Si los datos actuales no son válidos** (`valido` falso):
  - se mantiene el último esquema válido;
  - encima va una franja gris: «Datos no válidos · esquema del último cálculo correcto».
  - Si nunca hubo un cálculo válido, el panel muestra solo ese texto.
- **Cada vista** es `{ id, etiqueta, generar }`, donde `generar(opciones)` devuelve el XML del SVG.
  - Para la 3D, `opciones` lleva `{ giro, elevacion }` (§2).
  - Para las 2D no lleva nada.
- **Sin dependencias nuevas.** Gestos con `PanResponder` de `react-native` y dibujo con `SvgXml` de
  `react-native-svg`, que ya están.

### Gestos sobre la vista 3D
- **Un dedo, arrastre horizontal:** gira alrededor del eje vertical, 0.5° por px.
- **Un dedo, arrastre vertical:** cambia la elevación, 0.3° por px, limitada a [5°, 85°].
- **Dos dedos, pellizco:** zoom igual al cociente de distancias entre dedos, limitado a [1, 6].
  - Con zoom mayor que 1, el arrastre de un dedo **desplaza** el encuadre en lugar de girar.
  - Agrega un botón «Girar/Mover» para alternar entre ambos modos.
- **Doble toque** o botón «⟲»: vuelve a la vista inicial (giro y elevación por defecto, zoom 1).
- **Botones «+» y «−»** de zoom (×1.5 y ÷1.5), para quien no puede pellizcar.
- **Rendimiento:** recalcula el SVG como máximo una vez por cuadro (`requestAnimationFrame`) mientras dura el
  gesto.
- **Vistas 2D:** admiten zoom y desplazamiento (pellizco, botones y arrastre con zoom mayor que 1), pero no giro.
- **Pie de figura:** cambia «Vista isométrica esquemática» por «Vista 3D esquemática · arrastra para girar,
  pellizca para zoom».

### Zoom sin perder nitidez
Función pura en `src/draw/encuadre.js` (CommonJS sin JSX, como los demás módulos de `draw/`, para que `node --test` la
pueda cargar):
`encuadrar(xml, { zoom, dx, dy })`.

- Reescribe el `viewBox` del `<svg>` raíz a una ventana de `ancho/zoom × alto/zoom` centrada en el centro más
  `(dx, dy)`, en unidades del SVG.
- Limita el centro para que la ventana no salga del dibujo.
- No toca nada más del XML.

## 2. Cámara orbital en `vista3d.js`
`escenaDatos` y `escena` aceptan dos opciones nuevas:
- `giro`: grados sobre el eje vertical; por defecto `GIRO_Z_GRADOS`, que es −100 como hoy.
- `elevacion`: grados sobre la horizontal; por defecto `ELEVACION_ISO = atan(1/√2)·180/π ≈ 35.2644°`, que es la
  isometría actual.

Reemplaza la proyección por una cámara ortográfica. Con p = `girarZ(p, giro)`, que incluye el caso
`desdeAguasAbajo` de hoy, y E = elevación:
- derecha r = (1, 1, 0)/√2;
- arriba a = (sen E/√2, −sen E/√2, cos E);
- hacia la cámara c = (−cos E/√2, cos E/√2, sen E);
- u = r·p, v = −a·p, profundidad = c·p.

El orden de pintado es el actual, de menor a mayor profundidad, con las mismas reglas de `guiones` y `orden`.

**Con los valores por defecto el SVG debe quedar igual al de hoy** (diferencia de 0.01 o menos por redondeo), por ejemplo el de `vista3dCanal` con su caso
de prueba actual. La proyección actual es la isométrica verdadera multiplicada por √1.5, y `escenaDatos` reescala
para encajar. Las láminas PDF/DXF no cambian; `validar_dxf.py` lo comprueba.

Todas las `vista3d*` (las 12 de `vista3d.js` y `vista3dLateralVillon` de `planos.js`) deben pasar `giro` y
`elevacion` hasta `escenaDatos`. Hoy algunas reciben `opciones` y otras no las propagan.

La flecha de flujo y los rótulos deben seguir apareciendo con cualquier giro.

## 3. Pantallas
- Todas las pantallas de `src/ui/pantallas/` y la pantalla de canal de `App.js` (`contenidoCanal`) usan
  `PanelDiseno`.
  - El esquema sale del final y pasa al panel fijo.
  - El resto del contenido queda igual y en el mismo orden.
- `App.js` deja de envolver las herramientas en un `ScrollView`. Pasa `cabecera` como prop a cada pantalla.
- `Esquema` (en `Resalto.js`) y `ResultadosObra` (en `Tomas.js`) se reemplazan por el panel. Si siguen usándose en
  otro lado, que deleguen en él; no dupliques la lógica de vistas.
- **Casos especiales:** conserva su comportamiento dentro del arreglo `vistas`.
  - `Transiciones.js`: `mostrar3d`.
  - `Caudales.js`: `dibujoPendiente`, el tipo Villón y el Parshall.
  - `Tomas.js` y `Rapidas.js`: corte extraído del SVG de la memoria.

## 4. Pruebas (`test/vista3d.test.js`, `test/encuadre.test.js`)
1. `vista3dCanal` con el caso actual y opciones por defecto da el mismo SVG que el commit base: mismos elementos en el
   mismo orden y cada coordenada con una diferencia de 0.01 o menos (la reescala puede mover el redondeo del último
   decimal). Guarda el SVG esperado como fixture en `test/` antes de cambiar la proyección.
2. Con `elevacion: 89.9` (vista casi en planta), v = −a·p tiende a (x − y)/√2 sobre `girarZ`: comprueba un punto.
3. Con `giro: -10` el SVG es distinto del de defecto y sigue siendo válido: tiene `<svg`, polígonos y la flecha
   `id="flujo"`.
4. Las 13 funciones `vista3d*` con `{ giro: 20, elevacion: 60 }` devuelven un SVG distinto del de defecto. Esto
   prueba que propagan las opciones.
5. `encuadrar`:
   - con zoom 1 deja el viewBox igual;
   - con zoom 2 da `ancho/2 × alto/2` centrado;
   - con dx enorme queda limitado al borde.

## Fuera de alcance
- Vista en planta en el panel (tarea siguiente).
- Cambios en cálculos, memorias o láminas.
- Librerías nuevas (three.js, gesture-handler, reanimated).
