# 147 · Memorias: segunda vuelta de la 146
Agente: codex
Archivos: apps/*/src/draw/ (solo memorias y documentos, no láminas ni exportaciones), apps/*/src/ui/ donde se muestre la misma tabla de verificaciones, apps/*/test/
Depende de: 146 (tu trabajo está en `origin/codex/146-memorias-formato`, todavía sin integrar).
Pruebas: `codex/tareas/147.pruebas.sh`

## Punto de partida

La 146 quedó bien resuelta: base única, resumen, páginas numeradas y valor calculado en las diez apps. Empieza por traer ese trabajo al árbol, sin commit:

`git checkout origin/codex/146-memorias-formato -- apps/*/src apps/*/test`

El contrato de `codex/tareas/146-memorias-formato.md` sigue vigente completo: ningún número de las tablas desaparece, `src/calc/` y las láminas no cambian, no se inventan límites.
Los `tools/validar_*.py` ya aceptan punto decimal. `web/validar_documentos.js` tiene comprobaciones nuevas: léelas.

## Correcciones

1. **Pruebas que esperan el formato anterior.** Aquí sí se actualizan. Son estas y solo estas: `frava-canal/test` (`aforos`, `controlDocumento`, `rapidas`, `tomas`: ahora hay nueve
   secciones; y las que buscan coma decimal), y `test/memorias.test.js` de muro, zapata, columna y losa, más la de mezclas que falla por el mismo motivo.
   - Cambia lo mínimo: número de secciones, código en mayúsculas, columna del estado y coma por punto al comparar avisos. No borres aserciones.
2. **Flexión del muro armado.** «Calculado» y «Límite» repiten el mismo número (199.80 y φMn = 199.80), porque φMn sale del acero requerido. Compara el acero: provisto frente a requerido,
   o Mu frente al φMn del acero **provisto** con la función que ya existe. Conserva εt. Con eso tendrá `Uso`, y el resumen dejará de decir «rige Pantalla, 0.48» si la flexión manda.
3. **Flexión de zapatas y cabezal.** «Calculado» muestra acero y «Límite» dice «Mu ≤ φMn». Pon la misma magnitud en los dos lados: `As provisto` y `As ≥ 3240.0 mm²`.
   La condición del discriminante pasa a la comprobación o a Observaciones.
4. **Cortante de viga.** Falta la comprobación principal. Añade `Resistencia · φVn` frente a `Vu` y `Separación · C.11.4.5` frente a la separación máxima, con los valores que ya devuelve el cálculo.
5. **Qué rige.** Compiten solo las comprobaciones de resistencia, estabilidad, servicio e hidráulica. Las medidas mínimas o máximas de detalle (diámetro, cabida, separación, espesor, ancho, altura y acero mínimos,
   espaciamiento de tabla) no rigen, salvo que no cumplan. Márcalo como un dato de cada control, no adivinándolo por el nombre. Si solo hay medidas de detalle, el resumen dice «Cumple» sin «rige».
   - Conserva el nombre completo cuando el corto sea ambiguo: «rige Pantalla · Cortante», no «rige Pantalla».
6. **Avisos.** Si alguna comprobación está en «Aviso» o «No verificado», el resumen dice «Con observaciones» (hoy la alcantarilla de Canal dice «Cumple»).
7. **Datos del resumen elegidos a mano.** `principales()` los busca con una expresión regular. Declara en cada herramienta cuáles son. Muro armado: barras y separación de pantalla, puntera y talón («Ø16 c/140»).
   Zapatas: B × L, h y barras. Losas: espesor y armado. Columna, vigas y pavimentos: sección y armado, o espesores. Usa solo valores que ya estén en los resultados.
   Hasta tres decimales; el valor completo queda en la tabla.
8. **Mezclas.** «≥ 0 MPa» no es un límite: escribe «Sin exigencia» y deja el uso vacío. La fila «Veredicto global» dentro de la tabla sobra.
9. **Cajón.** La memoria estructural imprime dos veces los 18 datos de entrada. Deja la tabla que tiene la columna Origen.
10. **Composición.** En Canal, «Lámina: CR-01» queda pegado al recuadro del resumen. «Veredicto global» no debe quedar solo al inicio de una página (muro en voladizo, PCA).
    Una tabla no empieza al pie de página con una sola fila (Flexión: «3. Resultados»). Las columnas numéricas van a la derecha también cuando son varias (tabla de daño de PCA).

## Fuera de alcance

Lo mismo que en la 146.

## Pruebas de aceptación

`bash codex/tareas/147.pruebas.sh` debe terminar con código 0. Después abre los PDF de muro armado, cabezal, cortante de viga, PCA y canal en `web/capturas/documentos/` y corrige lo que se vea mal.
