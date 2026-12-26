# 152 · Láminas de Canal, segunda vuelta
Agente: codex
Archivos: los de la tarea 151
Depende de: 151 (sin integrar).
Pruebas: `codex/tareas/152.pruebas.sh`

## Problema

La 151 mejora la composición, pero quedan los defectos de `codex/revisiones/151.md`. Parte de tu trabajo anterior, sin tocar los validadores nuevos:

`git fetch origin codex/151-laminas-canal && git checkout FETCH_HEAD -- apps/frava-canal/src apps/frava-canal/test apps/frava-agua/src apps/frava-agua/test apps/frava-vial/src apps/frava-vial/test`

## Contrato

- El de la tarea 151. Los validadores, su referencia y `src/calc/` no se modifican.
- Las escalas y las notas ya no se comparan con la lámina anterior. Los demás valores no desaparecen.
- Resuelve en las funciones comunes lo que se repite en varias láminas.
- PDF y DXF muestran lo mismo.

## Qué hacer

### A. Todas las láminas

1. Borra la línea «Solo para cotejo con el formato anterior» y todo el código que la arma (`escalaAnterior`).
2. Notas numeradas «1.», «2.», … Quita la opción `vinietas`. Ninguna nota se repite, tampoco una contenida en otra.
3. Cuadro de datos a 2.5 mm y en oración en las 24 láminas, también en tomas y rápidas («Altura de muro · poza»). Quita `alturaFila`.
4. Un rótulo va junto a lo que nombra, a no más de unos 6 mm. Si no cabe, directriz corta de uno o dos tramos que termina en el objeto, sin cruzar otra línea ni otro rótulo.
5. Toda directriz y toda cota tiene su texto, y toda cota lleva el texto en su línea. No quedan trazos sueltos.
6. Las letras de corte van pegadas a su flecha, en los dos extremos de la línea de corte.
7. Cada vista usa la mayor escala normalizada que quepa en su espacio. Si alrededor queda libre más de la mitad del recuadro, reparte de nuevo los recuadros. Cuando un largo obliga a una escala diminuta, abrévialo con línea de rotura y conserva su cota real.
8. Un rótulo vertical no pasa del largo de su cota. Si es largo, deja solo el valor en la cota y pasa la aclaración al título de la vista.

### B. Por lámina

1. **Sección típica**: «concreto e = 7.5 cm» con directriz al revestimiento.
2. **Remanso**: «yn» e «yc» sobre sus propias líneas, dentro del perfil. Planta abreviada con rotura, a escala legible. El texto de la isométrica dice solo «Isométrica deformada para que se lea», sin factores.
3. **Rápida**: quita los trazos diagonales junto a «BL» en B–B y C–C. «LIII», sin guion bajo. Dados y umbral a 1:20 o mayor, con cada medida separada.
4. **Resalto**: «L = 8.252 m» en su línea de cota.
5. **Desarenador**: rehaz las directrices de la planta (compuerta y canal de lavado, canal de llegada, transición, canal de salida, R y α). Corte B–B y detalle de compuerta a 1:50 o mayor, con el nivel de agua dibujado a todo el ancho del detalle. «H muro = 2.91 m» y «H muro = 2.47 m» en sus cotas; «frente a la compuerta» e «inicio de cámara» en el título de cada vista. «Eghiazaroff» con mayúscula.
6. **Toma lateral**: planta y corte del azud más grandes; abrevia el río y el colchón con rotura. «Y = 2.411 m» junto a su cota.
7. **Puente canal**: «Pilas · diseño estructural aparte» fuera del agua, con directriz a una pila.
8. **Sifón**: perfil a todo el ancho útil.
9. **Francis**: «Altura de muro: no aplica» ya está en el cuadro y en las notas: quítala del dibujo con su trazo. «h = 0.200 m» fuera del muro.
10. **Galería**: los detalles del pie no tocan la línea de las notas.
11. **Tirolesa, escalonada y caída**: planta y cortes más grandes. «yp = 0.526 m» con espacios.
12. **Vertedero lateral y compuerta**: separa las cotas de la derecha; cada texto en la suya. Quita «esquemático» suelto: ya está en las notas.

### C. Prueba

Amplía `test/laminasA3.test.js` para las 24 láminas: notas numeradas y sin repetir, cuadro a una sola altura, sin «cotejo» ni guiones bajos, y ningún trazo de directriz sin texto en un extremo.

## Fuera de alcance

Memorias, cálculos, pantallas, `web/`, `.github/`, `tools/validar_*.py` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/152.pruebas.sh` debe terminar con código 0; pega su salida. Después **abre** los 12 PDF y los PNG de `apps/frava-canal/tools/salida/`, uno por uno, y compáralos con la parte B. Una lámina que se vea mal es una falla aunque la prueba pase.
