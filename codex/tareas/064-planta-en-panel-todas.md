# 064 · Vista en planta en el panel fijo, para todas las estructuras
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/ui/pantallas/*.js, apps/frava-canal/App.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js
Depende de: 063 (integrada).

Pruebas: `codex/tareas/064.pruebas.sh`

## Objetivo (pedido del usuario)
> «Al inicio en 3D y planta o corte […] para todas las estructuras.»

063 dejó el panel fijo con 3D y las vistas 2D que ya había. Falta lo siguiente:
1. **Planta en el panel**, para las 13 pantallas del menú: canal, remanso, infiltración, tomas, rápidas, resalto,
   caudales, transiciones, desarenador, puente canal, sifón, alcantarilla y toma lateral.
2. **Esquema para Infiltración**, que hoy no tiene ninguno.

## 1. Planta en el panel
- **Orden de las vistas en todas las pantallas:** 3D, Planta, Corte (u otra vista 2D existente).
- **De dónde sale la planta:**
  - Las láminas de `planos.js` ya dibujan las plantas (`plantaToma`, `plantaGaleria`, `plantaRectangular`,
    `plantaCaidaVillon`, `plantaTransicion`, `plantaDesarenador`, `plantaTomaCanal`, `plantaCanal`, …).
  - Exporta una función `svgPlantaX(r)` por estructura que convierta esa vista a un SVG suelto de 360×220.
  - Reutiliza la misma función de planta de la lámina; no dupliques geometría.
- **Contenido del SVG:** trazos con los grosores ISO 128 de la lámina y cotas legibles.
  - Sin cajetín ni marco.
  - Flecha de flujo.
- **Estructuras sin planta en la lámina** (resalto, remanso, caudales según tipo): genérala a partir de la geometría
  que ya usa su 3D.

## 2. Esquema de Infiltración
- **3D:** reutiliza `vista3dCanal` con la sección y el revestimiento del cálculo. Agrega flechas de filtración hacia
  el terreno bajo el perímetro mojado.
- **Corte:** `svgSeccion` con las mismas flechas y el rótulo de la pérdida (m³/s·km o l/s·km, como en resultados).
- **Planta:** tramo de longitud L con Q₀ a la entrada y Q final a la salida.

## Pruebas
- **Cada `svgPlanta*`:**
  - devuelve un SVG válido con polígonos o polilíneas;
  - incluye la flecha de flujo;
  - no contiene «preliminar».
- **Infiltración:** el 3D y el corte se generan con el caso Bagatzi de la tarea 053.
- **Láminas:** `validar_dxf.py` sin cambios en las láminas.

## Fuera de alcance
- Cálculos, memorias y láminas.
- Dependencias nuevas.
