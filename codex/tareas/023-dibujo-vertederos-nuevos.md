# 023 · Plano AF-01 (PDF y DXF) y vista 3D de los vertederos Creager, cresta ancha y lateral
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js
Depende de: 022 (integrada). Corre en paralelo con la 024: no comparten archivos.

Pruebas: `codex/tareas/023.pruebas.sh`

## Objetivo
La tarea 022 agregó al motor de aforos los tipos `creager`, `crestaAncha` y `lateral`. Esta tarea los dibuja en la
lámina **AF-01** (HTML A3 y DXF R2010) y en la vista isométrica `vista3dAforo`. Se reutilizan las funciones que ya
existen. **No** se copia geometría ni fórmulas: el perfil de la cresta sale de `r.perfil` (o de `perfilCreager`), y
los tirantes y caudales salen del resultado del motor.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/calc/aforos.js`: los resultados de los 3 tipos nuevos (`He`, `Hd`, `Le`, `perfil`; `H`, `Cd`, `relacionHL`;
  `E`, `y1`, `y2`, `Q1`, `Q2`, `L`, `Cm`) y su `entrada`;
- `src/draw/planos.js`:
  - `vista`, `componer`, `datosLamina`, `vertedero`, `compuerta` y `caudales`;
  - el objeto de títulos (`francis: 'VERTEDERO RECTANGULAR FRANCIS'`…);
  - cómo se dibujan el agua (`agua`), las cotas (`cota`) y los rótulos;
- `src/draw/vista3d.js`: `escena`, `cara`, `extruir`, `aforoVertedero`, `aforoCompuerta`, el mapa de tipos que usa
  `vista3dAforo` y la flecha `flujo`;
- `tools/validar_dxf.py` y `test/planos.test.js`, `test/vista3d.test.js`.

## Qué implementar

### 1. `planos.js`: lámina AF-01
Agrega los títulos y una función de vistas por tipo al mapa de `caudales`. Todo va a escala, salvo donde se
indique.

1. **`creager`** (título `VERTEDERO DE CIMACIO CREAGER (PERFIL WES)`):
   - **Corte longitudinal:**
     - paramento vertical aguas arriba de altura P (si P no viene, usa `max(1.5·Hd, 1 m)` y la nota
       `P no indicado: altura esquemática`);
     - cresta con el perfil `r.perfil` (y hacia abajo) y el resto del paramento aguas abajo con pendiente 0.7H:1V
       hasta el fondo, como **trazo esquemático**, rotulado;
     - superficie aguas arriba a la cota `h` sobre la cresta, que baja hasta la cresta;
     - cotas h, Hd, P y la línea de energía a `He`.
   - **Elevación aguas abajo:** cresta de longitud L, con N pilas si N > 0, y cota L y `L′ = Le`.
   - **Cuadro:** L, h, He, Hd, P, N, Kp, Ka, C, Le, Q y el estado de C.
   - **Nota:** ecuación del perfil `x^1.85 = 2·Hd^0.85·y` y su fuente.
2. **`crestaAncha`** (título `VERTEDERO DE CRESTA ANCHA`):
   - **Corte longitudinal:**
     - bloque de altura P (esquemática si no viene) y longitud Lc, con la nariz aguas arriba redondeada (radio
       `0.2·H`, rotulado `esquemático`);
     - superficie a h aguas arriba que baja hasta el tirante crítico `yc = 2H/3` sobre la cresta;
     - si hay `h2`, superficie aguas abajo a esa cota;
     - cotas h, Lc, P y yc.
   - **Elevación:** ancho b.
   - **Cuadro:** b, Lc, h, H, H/Lc, Cd, Cv, Q y el estado de Cd.
3. **`lateral`** (título `VERTEDERO LATERAL`):
   - **Planta del canal:**
     - ancho B y longitud `L + 2·B` aguas arriba y abajo;
     - abertura en una pared de longitud L;
     - flechas de Q1 a la entrada, Q2 a la salida y `Q` vertido hacia el costado.
   - **Perfil a lo largo del vertedero:**
     - cresta a la cota P;
     - superficie de y1 a y2 (sube en subcrítico), dibujada con `y(x)` de la solución de De Marchi en 11
       puntos. Para cada x, usa la relación inversa de `φ` que ya exporta el motor; si no la exporta, interpola
       linealmente y1 → y2 y rotula `esquemático`;
     - línea de energía E horizontal;
     - cotas y1, y2, P y L.
   - **Cuadro:** B, P, Q1, y1, L, E, F1, Cm, y2, Q2 y Q vertido, más el estado de Cm.

Las cotas y los textos no se enciman y nada sale del marco. Revisa los PNG.

### 2. `vista3d.js`: `vista3dAforo`
- `creager`: canal de ancho L con un cimacio extruido. La sección es el paramento con el perfil `r.perfil`, extruida
  a lo largo de L, con la lámina de agua sobre la cresta y descendiendo por la cara aguas abajo. Aguas arriba, agua
  a la cota P + h.
- `crestaAncha`: canal rectangular de ancho b con el bloque (P × Lc) extruido, agua a h aguas arriba que baja a yc
  sobre la cresta.
- `lateral`:
  - canal rectangular de ancho B con agua (superficie de y1 a y2);
  - una de las paredes con una abertura de longitud L a la altura P;
  - una lámina saliendo por la abertura;
  - flecha `flujo` en el sentido del canal.
- Rótulos de las cotas principales, como en los demás tipos.

### 3. `tools/validar_dxf.py`
Agrega 3 casos con `audit` sin errores y su PNG:
- `creager`: `L=10, h=1, P=4, Hd=1`;
- `crestaAncha`: `b=2, Lc=1, h=0.30, P=0.5`;
- `lateral`: `B=2, P=0.5, Q1=2, y1=1, L=1, Cm=0.6`.

## Pruebas
- `test/planos.test.js`: para los 3 tipos, el HTML trae el título, `AF-01`, el cuadro con los valores del motor
  formateados y ningún `undefined`, `NaN` ni `null`. El DXF empieza con `AC1024`, no deja marcas `__…__` y trae las
  capas esperadas.
- `test/vista3d.test.js`: para los 3 tipos, `<svg`, `viewBox`, al menos 6 polígonos, la flecha de flujo y ningún
  `NaN`, `undefined`, `null` ni `Infinity`.
- Las pruebas existentes pasan.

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
- `src/calc/` y `memoriaAforo.js` (tarea 022, integrada) y `src/ui/` (tarea 024).
- Si te falta un dato del motor, **no** lo calcules en el dibujo: anótalo en tu mensaje final.
- No agregar dependencias.
