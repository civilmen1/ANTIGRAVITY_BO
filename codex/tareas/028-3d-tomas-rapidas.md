# 028 · Vistas 3D de obras de toma y rápidas, y en sus memorias
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/draw/memoriaToma.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/test/vista3d.test.js
Depende de: 025 y 026 (integradas). Corre en paralelo con la 027: no comparten archivos. La 029 (pantallas) va después.

Pruebas: `codex/tareas/028.pruebas.sh`

## Objetivo
El usuario pidió tener presentes las vistas 3D. Esta tarea agrega `vista3dToma(r, opciones)` y `vista3dRapida(r, opciones)` al
motor isométrico SVG de `vista3d.js`, y pone la figura en las memorias de toma y rápida. Usa el mismo motor (`escena`, `cara`,
`extruir`), la paleta, los rótulos y la flecha `flujo` que las demás vistas. No agregues dependencias.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/vista3d.js`: el motor, `vista3dAforo`, `perfilCimacio`, `perfilCrestaAncha`, `perfilLateral` y
  `figuraIsometrica`;
- `src/calc/tomas.js` y `src/calc/rapidas.js`: los campos de los resultados;
- `src/draw/memoriaToma.js` y `memoriaRapida.js`: dónde va la figura (sección 3. Resultados);
- `codex/revisiones/020.md`: los defectos 3D ya corregidos (tubo, legibilidad y flecha). No los repitas.

## Qué implementar
### `vista3dToma(r)` por `r.tipo`
- **`lateral`:** tramo de río con el azud Creager extruido (perfil del motor) y el agua a H0 sobre la cresta; muro de la toma
  con la ventana y sus barrotes (a lo sumo 20 dibujados; si hay más, esquemáticos) y el canal saliendo con el ángulo α.
- **`tirolesa`:** azud transversal al río con la rejilla inclinada (barrotes) en la cresta y la galería colectora debajo
  saliendo hacia un costado, con el agua cayendo a través de la rejilla.
- **`galeria`:** bloque de suelo cortado con el dren (tubo o caja) y la superficie freática curva de Dupuit hacia los dos
  lados.

### `vista3dRapida(r)` por `r.tipo`
- **`rapida`:** canal rectangular inclinado con la superficie del agua según `perfil[].d`, la poza al pie con bloques y umbral
  (con la cantidad y la posición de `r.poza`) y el agua de la poza. Si la longitud lo exige, exageración vertical rotulada
  (`Esc. V = k × H`).
- **`escalonada`:** escalones extruidos al ancho b, con la lámina de agua (do o y90) siguiendo las narices de los escalones.
- **`caida`:** muro de caída, lámina vertiente y poza con el escalón final.

Cada vista lleva rótulos de las cotas principales y la flecha `flujo`.

### Memorias
Agrega `figuraIsometrica(vista3dToma(r))` y `figuraIsometrica(vista3dRapida(r))` en la sección 3 de cada memoria, con el pie
estándar. No cambies nada más de esas memorias.

## Pruebas (`test/vista3d.test.js`)
- Para los 6 casos de 025 y 026, el SVG:
  - contiene `<svg`, `viewBox` y al menos 6 polígonos;
  - contiene la flecha `flujo`;
  - no contiene `NaN`, `undefined`, `null` ni `Infinity`.
- La memoria de toma y la de rápida contienen `vista isométrica`.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `planos.js` (027) y `src/ui/` (029).
- No agregar dependencias.

## Correcciones tras ver las vistas (Claude, revisión manual)
La ronda 1 se aceptó sin mirar los dibujos. Claude generó los 6 SVG con los casos de las pruebas y los miró. Estas
correcciones son obligatorias:

1. **`rapida`: el agua sube.** La rápida se ve horizontal y larga, y el tramo inclinado sube hacia la derecha, con
   bloques en dos lugares. La flecha `flujo` apunta cuesta arriba. Debe verse así:
   - la solera **baja** en el sentido del flujo, desde la cota de inicio, `caida` = S0·longitud metros más arriba que el
     fondo de la poza;
   - la poza **al pie**, aguas abajo y más abajo que todo el canal, con los bloques de entrada al comienzo de la poza y
     el umbral al final, una sola vez cada uno;
   - la flecha `flujo` sobre el agua de la rápida, apuntando hacia abajo de la pendiente.
   Comprueba en el SVG que la cota de la solera decrece con `x` y rótulalo (`Esc. V = k × H` si exageras).
2. **`caida`: la lámina vertiente sube y no cae en la poza.** La lámina hace un arco hacia arriba y termina sobre el
   muro. Debe verse así:
   - el canal de llegada **arriba**, con su agua;
   - el muro de caída de altura `dz`;
   - la lámina con trayectoria descendente, que sale del borde del muro y toca el fondo de la poza a la distancia `Ld`;
   - la poza más abajo, de longitud `Ld + Lj`, con el escalón final `y2/6` y el agua de la poza a `y2`;
   - la flecha `flujo` visible: hoy es diminuta y queda tapada por el rótulo.
3. **`lateral`: falta la toma.** Solo se ve el cauce con el azud al final. No se ven la ventana, los barrotes ni el canal
   de la toma. Debe verse así:
   - en una de las orillas, el muro de la toma con la ventana de ancho `B`, con el umbral y el dintel, y los barrotes
     visibles (a lo sumo 20);
   - el canal de salida de la toma, saliendo del muro con el ángulo `α` respecto del río y con su transición;
   - el azud transversal al río, aguas abajo de la ventana, con el agua a `H0`.
   Vista que el muro de la orilla no tape la ventana: elige el ángulo de la isométrica o corta el muro para que se vea.
4. **Pruebas:**
   - agrega en `test/vista3d.test.js` una comprobación geométrica para la rápida: la primera cota de la solera es mayor
     que la última;
   - agrega otra para la caída: el punto final de la lámina queda más abajo que el inicio.
   No cambies las demás pruebas.

Al terminar, renderiza los 6 SVG a PNG (por ejemplo con Playwright, que ya está instalado) en `apps/frava-canal/salida/`
y míralos antes de entregar. Esos PNG no se suben.
