# 065 · Rótulos sin superposición en las plantas del panel
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js (solo `svgPlanta` y `svgPlanta*`), apps/frava-canal/test/planos.test.js
Depende de: 064 (integrada).

Pruebas: `codex/tareas/065.pruebas.sh`

## Problema
Claude revisó las plantas del panel en imagen (360×220). En algunas, los rótulos de la lámina se pisan:
- **Sifón:**
  - «Desarenador (opcional)» se pisa con «Barril Ø 0.813 m · L = 80.000 m».
  - El tramo de 80 m queda como una línea muy delgada.
- **Desarenador:**
  - «canal directo (opcional con compuerta)» se pisa con «Compuerta» y «canal de lavado».
  - «Flujo» se pisa con «Cámara de sedimentación».
  - «Canal de llegada» se pisa con «Transición».
- **Infiltración:** la flecha «Flujo» queda lejos del canal, a media altura de todo el dibujo con las cotas
  incluidas. Debe ir sobre el eje del canal.

## Cambios (solo para el panel; las láminas PDF/DXF no cambian)
1. **En `svgPlanta`, antes de componer, filtrar los textos que se superponen:**
   - Calcula la caja de cada texto con su altura, la longitud del texto × 0.6 × altura, y su alineación y rotación.
   - Recorre los textos en este orden de prioridad:
     1. cotas;
     2. «Flujo»;
     3. rótulos de ancho o diámetro (`b =`, `Ø`, `L =`);
     4. los demás nombres.
   - Omite cualquier texto cuya caja se cruce con una ya colocada.
   - Nunca omitas una cota numérica.
2. **Flecha de flujo:** ubícala en el centro de la caja de los trazos de **agua y eje** (capas AGUA o EJE, si
   existen), no en el de todos los trazos.
3. **Dibujos muy alargados** (relación largo/ancho del dibujo > 12, como el sifón):
   - escala el eje transversal ×3 solo en el panel;
   - agrega el texto «Escala transversal exagerada ×3»;
   - si eso complica la geometría, abrevia el tramo central con una línea de corte (como hace Infiltración).

## Pruebas
- **Sin superposición:** en las plantas de Sifón, Desarenador y Alcantarilla no hay dos `<text>` cuyas cajas se
  crucen (misma estimación de caja que el código).
- **Infiltración:** la flecha `id="flujo"` está dentro de la franja del agua.
- **Láminas sin cambios:** `validar_dxf.py` sin cambios y las pruebas actuales de láminas intactas.

## Fuera de alcance
- Láminas, cálculos y pantallas.
