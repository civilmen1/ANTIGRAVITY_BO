# 151 · Láminas de Canal con la composición nueva
Agente: codex
Archivos: apps/frava-canal/src/draw/{planos,laminaA3,dxfLamina,vista3d,seccion,perfilRemanso,encuadre}.js, apps/frava-canal/test/, y para los remates de la parte D: apps/frava-vial/src/draw/planosVial.js, apps/frava-agua/src/draw/{plantaRed,laminaAduccion,perfilComun}.js y sus pruebas
Depende de: 150 (integrada).
Pruebas: `codex/tareas/151.pruebas.sh`

## Problema

Canal es la última app con la composición vieja. Hoy `node validar_documentos.js canal` da 56 fallas en 13 láminas: textos de 2.0 a 2.6 mm, un hueco de unos 145 × 145 mm a la derecha y, al lado, vistas diminutas y apretadas.

## Contrato

- Lee `codex/revisiones/148.md` y `150.md`, y `revisarLamina` en `web/validar_documentos.js`. El validador y su referencia no se modifican.
- Usa la composición común de `laminaA3.js`. No escribas otra. Resuelve en las funciones comunes (`componer`, `ubicar`, `ajustarRotulo`, `cotaVertical`, `corteCanal`, `laminaCompleta`) lo que se repite en todas las láminas, no lámina por lámina.
- `src/calc/` y las memorias no cambian. **Ningún valor que hoy muestra una lámina desaparece**. PDF y DXF muestran lo mismo.
- `apps/frava-agua` usa `planos.js` en la captación: sus pruebas y validadores siguen en verde.
- No inventes armado, espesores, juntas ni cotas que el cálculo o los datos no definan.
- En las pruebas viejas solo se actualiza lo que describe el formato anterior. No se quita ninguna comprobación de geometría, escala ni valores.

## Qué hacer

### A. Todas las láminas

1. Alturas de texto ISO 3098: 2.5, 3.5, 5, 7 y 10 mm. Si un rótulo no cabe, muévelo con directriz; no lo achiques.
2. Reparte las vistas en toda la hoja, también en la columna derecha debajo del cuadro de datos. Cada vista toma la mayor escala normalizada que quepa.
3. Cada vista va en su `<g data-vista="…">`, con título de 3.5 mm y su «Escala 1:N» o «Sin escala». La isométrica se llama «VISTA ISOMÉTRICA» y es de las más grandes, no una miniatura.
4. Ningún texto cruzado por una línea ni sobre otro texto. Las letras de corte («A–A», «B–B») van fuera del dibujo, junto a su flecha.
5. El subtítulo bajo el título describe la lámina; no repite la escala («1:20», «1:500»).
6. «SELECCIONADO», «DERIVADO» y «VERIFICADO» son estados de la memoria, no del plano. Quítalos del cuadro y escribe una nota: «Origen de cada criterio: ver memoria de cálculo».
7. Cuadro de datos: textos en oración («Altura de muro · cámara», «Vertedero rectangular Francis»), subíndices reales (h₍c₎ como «hc», no «h_c»; L_T como «LT»), una sola altura de texto. Los valores no se achican para que quepan: si hace falta, parte la etiqueta en dos líneas.
8. Las notas no usan nombres internos («muroAire») y no repiten lo que ya dice el dibujo.
9. Proyecto sin nombre: «Sin nombre de proyecto», como en las demás apps. Hoy sale «Canal de riego».

### B. Por lámina

1. **Sección típica**: la vista principal es el corte B–B, a la escala mayor, con H de muro, tirante, borde libre, taludes, base, ancho superior y revestimiento. El tramo largo de la planta y del longitudinal se abrevia con línea de rotura.
2. **Remanso**: el perfil es la vista principal y ocupa todo el ancho útil. Las progresivas y tirantes se leen en una guitarra debajo, no en vertical sobre el agua. Rotula yn e yc en sus líneas.
3. **Resalto y rápida**: perfil grande con energía, tirantes, longitud y muros; en la rápida, un detalle de los dados y del umbral de la poza con sus medidas.
4. **Desarenador**: la «H muro» del corte B–B es en el inicio de la cámara y la del perfil es frente a la compuerta. Rotúlalas así, porque hoy parecen contradecirse (2.47 y 2.91 m).
5. **Sifón y alcantarilla**: perfil a todo el ancho, con las cotas numeradas en una tabla (punto, cota y descripción) en vez de directrices largas.
6. **Tomas**: ventana, rejilla y azud a escala legible. La planta del río puede abreviarse con línea de rotura.
7. **Aforo, transiciones, puente canal y toma de canal**: mismas reglas; aprovecha el espacio con cortes más grandes, no con vistas inventadas.

### C. Láminas que la web no abre en sus ejemplos

Tirolesa, galería de infiltración, rápida escalonada, caída, vertederos Creager, de cresta ancha y lateral, Thomson, Parshall, compuerta y orificio. Genéralas con los casos de `test/casosDxf.js` y agrega una prueba `test/laminasA3.test.js` que les exija las alturas ISO 3098, las vistas marcadas, la isométrica y que todo quede dentro de su ventana.

### D. Remates de la tarea 150

1. Cajón (Vial): quita las equivalencias «Ø10 c/15 cm = c/150 mm» bajo la tabla. El «0.25» superior no toca la línea de rotura.
2. Cuneta (Vial): «z1 = 4 (H/V)», no «z1 = 4 H/V».
3. Red (Agua): filas de la tabla de tramos con la misma altura que el cuadro de datos.
4. Aducción (Agua): filas de la guitarra con la misma altura que las del colector.

## Fuera de alcance

Memorias, cálculos, pantallas, `web/`, `.github/`, `tools/validar_*.py` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/151.pruebas.sh` debe terminar con código 0; pega su salida. Córrela completa al menos una vez, no solo la app Canal. Después **abre** los PDF de las 13 láminas y los PNG de `apps/frava-canal/tools/salida/`, y corrige lo que se vea mal:
un rótulo lejos de su objeto, una vista diminuta o un dibujo apretado junto a un hueco son fallas aunque la prueba pase.
