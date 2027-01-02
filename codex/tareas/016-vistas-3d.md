# 016 · Vistas 3D (isométricas) de las 4 herramientas, en SVG puro, y en las memorias
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/src/draw/memoria.js, apps/frava-canal/src/draw/memoriaResalto.js, apps/frava-canal/src/draw/perfilRemanso.js, apps/frava-canal/src/draw/memoriaAforo.js
Depende de: 015 (integrada). Corre en paralelo con la 017: no comparten archivos.

Pruebas: `codex/tareas/016.pruebas.sh`

## Objetivo
El usuario pidió imágenes en 3D en la vista previa. Esta tarea crea un motor de **vista isométrica en SVG** sin
dependencias nuevas. Así funciona igual en la pantalla (`SvgXml`), en el PDF (expo-print) y en las pruebas de Node. Agrega
una vista por herramienta y la pone en las 4 memorias. La pantalla la muestra en la tarea 018; **no** toques `App.js` ni `src/ui/`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/draw/seccion.js`, función `geometria(r)`. Devuelve los polígonos de la sección en metros: `interior`, `exterior`,
  `anillo`, `mojada`, `agua`, `terrenoIzq` y `terrenoDer`, con x horizontal e y vertical. **Reutilízala** para el canal: la
  vista 3D es esa sección extruida. **No** copies la geometría.
- `src/calc/secciones.js`, `propiedades(tipo, dims, y)`: espejo T(y) para el resalto y el remanso.
- Resultados de los motores: `calcularResalto` (y1, y2, L, seccion, dims), `metodoDirecto`/`metodoTramosFijos`
  (`filas[{x, y}]`, `entrada`) y `calcularAforo` (`tipo`, `entrada`).
- `src/draw/controlDocumento.js`: `esc` y la paleta. `src/ui/tema.js` es la fuente de los colores.

## Qué implementar: `src/draw/vista3d.js` (CommonJS, funciones puras)
### Motor
- `isometrica([x, y, z], { escala, angulo = 30° })` → `[u, v]` de pantalla. x es el eje del canal (longitudinal), y el
  transversal y z el vertical.
- `cara(puntos3d, { relleno, trazo, opacidad })`: un polígono plano.
- `escena(caras, { ancho, alto, margen })`: proyecta, ordena de atrás hacia adelante (algoritmo del pintor por
  profundidad media), encaja en el lienzo y devuelve `<svg>` con `viewBox`. El sombreado de cada cara sale de su normal
  contra una luz fija: la cara iluminada usa el color base y las otras, el mismo tono más oscuro.
- `extruir(poligono2d, x0, x1, opciones)`: convierte una sección (lista `[y, z]`) en caras laterales y tapas.

### Vistas (cada una con `{ ancho = 360, alto = 220 }`)
1. `vista3dCanal(r)`:
   - extruye `interior`/`anillo` (revestimiento, color `obra` o gris de concreto), terreno y agua a lo largo de un tramo
     de longitud `max(4·Tcorona, 3 m)`;
   - corte en el extremo frontal, para que se vea la sección;
   - superficie del agua translúcida (`agua`, opacidad 0.75) a la altura y;
   - funciona con las 5 secciones y la geomembrana.
2. `vista3dResalto(r)`:
   - canal prismático de la sección del resalto, de largo `max(1.5·L, 8·y2)` (si L es null, `10·(y2 − y1)`);
   - superficie del agua en tiras transversales: y1 constante hasta el inicio, sube de y1 a y2 a lo largo de L con una curva
     suave (por ejemplo `y1 + (y2 − y1)·(1 − (1 − t)²)`, **solo dibujo**, rótulo `esquemático`) y sigue en y2;
   - el ancho de cada tira es T(y) de `propiedades`.
3. `vista3dRemanso(r)`:
   - canal con la superficie de `r.filas` (x, y);
   - la exageración vertical se elige para que el perfil se vea, y se rotula en el dibujo (`Esc. V = k × H`);
   - líneas yn (discontinua) y yc (punteada) sobre la pared lejana.
4. `vista3dAforo(r)`, por `r.tipo`:
   - `francis`: tramo de canal rectangular con la placa del vertedero, cresta de ancho L y lámina vertiente esquemática
     de altura h;
   - `thomson`: placa con escotadura en V de 90° y la lámina;
   - `compuerta`: hoja levantada a la altura a, y1 aguas arriba y `Cc·a` aguas abajo;
   - `orificio`: muro con abertura circular o rectangular y chorro esquemático;
   - `parshall`: canal convergente, garganta de ancho W y salida divergente, **esquemático, sin escala** (no inventes las
     dimensiones de la tabla USBR), con W rotulado.

Cada vista lleva un rótulo pequeño de las cotas principales (y, b o D en el canal; y1, y2 y L en el resalto; etc.) y un
indicador de flujo (flecha). Colores de la paleta: `agua`, `aguaClara`, `obra`, `tinta` y `linea`.

### Memorias
Agrega la vista 3D como figura en la sección **3. Resultados** de las 4 memorias, con el pie
`Figura: vista isométrica esquemática (no a escala para construcción)`. No cambies nada más.

## Pruebas (`test/vista3d.test.js`)
- `isometrica`: un desplazamiento solo en z mueve v y no u. Con el ángulo de 30°, el punto `[1, 0, 0]` da
  `u = cos30°·escala` y `v = sen30°·escala`, con el signo que se adopte; escribe el cálculo a mano en la prueba.
- `escena`: el orden del pintor pone la cara más cercana al final del SVG.
- Las 4 vistas con casos `ok` de cada herramienta (canal en las 5 secciones; aforo en los 5 tipos) devuelven un `<svg`,
  tienen `viewBox`, al menos 6 polígonos y **ningún** `NaN`, `undefined`, `null` ni `Infinity`.
- Remanso: el SVG contiene `Esc. V`.
- Las 4 memorias contienen `vista isométrica` y siguen sin `undefined`/`NaN`/`null`. Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `App.js` y `src/ui/` (tarea 018). `seccion.js`, `dxfLamina.js` y la plantilla (tarea 017).
- Librerías 3D (three.js, expo-gl). No agregar dependencias.
