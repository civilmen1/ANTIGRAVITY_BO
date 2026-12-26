# 148 · Láminas de Viga, Zapata, Columna, Losa y Muro: hoja aprovechada, texto legible y armado a la vista
Agente: codex
Archivos: apps/frava-canal/src/draw/{laminaA3,dxfLamina,vista3d}.js, apps/frava-agua/src/draw/planosAgua.js (`grupo`, `dimension`, `render`), láminas y planillas de apps/frava-{viga,zapata,columna,losa,muro}/src/draw/, apps/*/test/
Depende de: 147 (integrada).
Pruebas: `codex/tareas/148.pruebas.sh`

## Problema

Medido en las 33 láminas que recibe el usuario:

- Casi todas dejan **un hueco de unos 20 000 mm²**, la sexta parte de la hoja, bajo el cuadro de datos. Mientras tanto los dibujos se aprietan a la izquierda y los rótulos miden 2.0 a 2.3 mm.
- Hay hasta trece alturas de texto distintas en una hoja.
- **El armado casi no se ve.** La vista isométrica es un bloque macizo. En la losa nervada el «Armado» es solo texto. La planilla de aceros existe en CSV, pero no está en la lámina.
- Los muros no dibujan suelo, relleno ni terreno de fundación. «Estabilidad exterior» es una tabla y lleva «Sin escala», como si fuera un dibujo.
- Muchos rótulos flotan lejos de lo que nombran: armado bajo la planta, recubrimientos, ejes de la columna y del diagrama.

## Contrato

- `web/validar_documentos.js` y su referencia no se modifican. Lee `revisarLamina`: fija las alturas, el hueco máximo, las vistas marcadas, las barras en la isométrica y la planilla.
- `src/calc/` y las memorias no cambian. **Ningún valor que hoy muestra una lámina desaparece.**
- PDF y DXF siguen saliendo de los mismos datos y muestran lo mismo. Los `tools/validar_*.py` pasan sin tocarlos: R2010, viewports a escala normalizada, grosores ISO 128, textos sin solape.
- **No inventes armado.** Solo barras que el cálculo o la planilla ya definen. Lo que hoy decide el calculista (ganchos, empalmes, acero superior, anclajes) sigue como nota y no se dibuja como si estuviera calculado.

## Qué hacer

1. **Composición común en `laminaA3.js`.** La zona de dibujo ocupa toda la hoja libre, incluida la parte bajo el cuadro de datos. Cada app declara sus vistas y dónde van; agranda la escala hasta la mayor normalizada que quepa.
   Los cuadros (datos, planilla, verificaciones) van a la derecha, uno debajo de otro. Los números, alineados.
2. **Alturas ISO 3098** en toda la hoja, cajetín incluido: 2.5 para texto y cotas, 3.5 para títulos de vista y de cuadro, 5 para el título de la lámina, 7 para la marca. Nada menor de 2.5.
   Si un texto no cabe, acórtalo o usa dos líneas; no lo encojas.
   - Las apps que no están en esta tarea pueden conservar su composición, pero ninguna de sus pruebas puede fallar.
3. **Vistas marcadas:** `<g data-vista="VISTA ISOMÉTRICA">`, `<g data-vista="SECCIÓN">`, etc. Una tabla no es una vista ni lleva «Sin escala».
4. **Isométrica con armado.** Hormigón translúcido o cortado por una esquina, barras en `#B52323` en su posición real, y en el DXF en la capa de acero. Viga: longitudinales y estribos. Zapatas y cabezal: las dos mallas; el cabezal, además, los pilotes.
   Columna: barras y estribos. Losa en una dirección y nervada: barras inferiores y de repartición. Muro: pantalla, puntera y talón. Reutiliza `vista3d.js`.
   Si son muchas, dibuja un tramo representativo y dilo en el rótulo.
5. **Planilla de aceros en la lámina**, con las mismas filas y el mismo total que el CSV, desde la misma función: posición, Ø, cantidad, longitud y peso, y fila «Total». Las posiciones (P1, P2…) se marcan en el dibujo junto a su barra.
   Muro armado: no hay planilla porque las longitudes de anclaje no se calculan. Pon la tabla de armado por elemento, sin pesos.
6. **Losa nervada:** sección a escala mayor con barras, estribos si los hay, malla de la loseta, bw, hf, h y separación. Sustituye el «Armado» de solo texto.
7. **Muros:** relleno y terreno con su achurado (0.13), nivel del terreno, sobrecarga si existe, y las cotas de corona, pie, puntera, talón y zapata. En voladizo y gravedad, el diagrama de empuje y el de presiones en la base, con sus valores.
   En gavión, las hiladas numeradas y acotadas.
8. **Rótulos junto a su objeto**, con directriz corta (menos de 25 mm). Los ejes de la columna y del diagrama, pegados a sus ejes.
9. **Cajetín:** si no hay nombre en «Elaborado», deja la línea para firmar. El cajetín de la viga dice «Vigas» como proyecto: usa el nombre del proyecto si existe, y si no «Sin nombre de proyecto».

## Fuera de alcance

Canal, Vial, Pavimento y Agua (tareas siguientes), memorias, cálculos, `web/`, `.github/` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/148.pruebas.sh` debe terminar con código 0. Después **abre los PDF** de las 14 láminas en `web/capturas/documentos/` y corrige lo que se vea mal:
una barra fuera del hormigón, un rótulo lejos de su objeto o una vista diminuta son fallas aunque la prueba pase.
