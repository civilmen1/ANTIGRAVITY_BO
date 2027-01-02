# 166 · Agua: cámaras de purga de aire y de purga de lodos
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/calc/camarasPurga.js, apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-agua/tools/casos_agua.js
Depende de: 165 (integrada).
Pruebas: `codex/tareas/166.pruebas.sh`

## Objetivo

La aducción ya ubica las ventosas (VA) y las purgas (VP) con su diámetro, pero la app no diseña sus cámaras. Agrega la obra «Cámaras de purga»: elige el tipo, dimensiona válvula, descarga y cámara, calcula el vaciado del tramo y entrega memoria, plano A3, DXF y vista 3D.

## Lee antes

`codex/ESTANDAR-ENTREGABLES.md`; en `apps/frava-agua`: `src/calc/{aduccion,tuberias,rompePresion,tanque}.js`, `src/draw/{planosAgua,laminaCamara,vista3dAgua,memoriaTanque,memoriaRompePresion,desarrolloObras,documentoAgua,plant3d}.js`, `src/ui/{menu,iconos,ejemplos,useEjemplo,conexionAduccion}.js`, `src/ui/pantallas/{Tanque,RompePresion}.js`, `tools/{casos_agua.js,validar_camaras_purga.py}`. Reutiliza `PanelObraAgua`, `memoriaObraAgua`, `desarrolloObraAgua`, `componerAgua` y las funciones de `tuberias.js`; no copies código.

## Criterios y fuentes

«Reglamento» es el Reglamento Técnico de Diseño de Aducciones de la NB 689. Cita artículo y página tal como están aquí.

| Criterio | Fuente |
|---|---|
| Ventosa en los puntos altos, con salida y entrada de aire al vaciar | Reglamento, 5.2.2 (1), p. 167 |
| Ventosa de D/4 a D/6; mínimo 50 mm si DN ≤ 100 y 75 mm si DN > 100 | Reglamento, 5.2.2 (6)–(7), p. 167 |
| Ventosa de doble efecto: saca aire al llenar y lo deja entrar al vaciar | Reglamento, 5.2.2 (13), p. 168 |
| Válvula de cierre entre la tubería y la ventosa | Reglamento de válvulas, tuberías y accesorios, 2.4.5.3 (3), p. 329 |
| Cámara accesible con drenaje para cada válvula | NB 689, 6.5.2, p. 49; Reglamento, 5.2.2 (8) y 5.2.3 (6), pp. 168–169 |
| Tapa o ventanas con orificios de ventilación | Reglamento de válvulas, tuberías y accesorios, 2.4.5.3 (5), p. 329 |
| Aberturas ≥ 1 m sobre el nivel máximo del agua que pueda acumularse en el sitio | Reglamento, 5.2.2 (9), p. 168 |
| Descarga de un tramo ≤ 30 min; llenado ≤ 60 min | Reglamento, 5.2.2 (11), p. 168 |
| Válvulas de corte intermedias para cumplir ese tiempo | Reglamento, 5.2.2 (12), p. 168 |
| Desagüe en los puntos bajos; con ángulos > 25° es «válvula de limpieza y purga de lodos» | Reglamento, 5.2.3 (1)–(2), pp. 168–169 |
| Salida con el diámetro de la aducción y luego reducción excéntrica, hasta un punto alejado del trazado | NB 689, 6.5.2, p. 49; Reglamento, 5.2.3 (4), p. 169 |
| Desagüe de D/4 a D/3, mínimo 75 mm; para DN < 100, el mismo diámetro | Reglamento, 5.2.3 (5), p. 169 |
| Tamaño por velocidad en el primer minuto, tiempo de descarga y caudal que admite el receptor | Reglamento, 5.2.3 (7), p. 169 |
| Columna de ventilación en lugar de la ventosa si la presión de trabajo es < 4 m.c.a. | Reglamento, 5.2.4, p. 169 |
| Tapa sanitaria 0,60 × 0,60 m | NB 689, 5.4.4 (analogía con vertientes) |
| La cámara permite trabajar con herramientas | Reglamento de redes, 4.4 (2), p. 301 |

La norma **no** fija las medidas de la cámara ni la velocidad de arrastre. Estos valores son «Criterio del proyectista», editables, y la memoria lo dice en «Fuente»:

- Interior mínimo 0,90 × 0,90 m (aire) y 1,00 × 1,00 m (lodos); eje del tubo a 0,20 m (aire) y 0,55 m (lodos) del piso. Son las medidas de cámaras ya diseñadas en Bolivia para una línea a presión DE 160.
- Muros, losa y tapa de 0,20 m; hormigón pobre de 0,10 m con vuelo de 0,10 m; tapa 0,05 m sobre el terreno.
- Drenaje de la cámara de 101,6 mm. Descarga: Cd = 0,60, longitud de 10 m y boca de salida 0,50 m bajo la solera del tubo.
- Velocidad en el primer minuto ≥ 0,60 m/s, por analogía con canales (NB 689, 6.4.6.1, p. 47).

## Cálculo: `src/calc/camarasPurga.js`

Puro, SI, sin React. Exporta al menos `calcularCamarasPurga`, `vaciarTramo` y `geometriaCamara`; las dos últimas las llama el validador con esta firma.

1. **`vaciarTramo({ ramales, D, d, C, Cd, longitudDescarga, cotaSalida })`** → `{ tiempo (s), Qinicial (m³/s), vPrimerMinuto (m/s), volumen (m³), … }`.
   - `ramales`: uno o dos, cada uno `[[distancia a la purga, cota], …]` desde la purga hasta el siguiente punto alto.
   - Cuasi permanente: el nivel libre baja por cada ramal, con aire a presión atmosférica en los puntos altos. En cada instante, con carga `h` en la purga sobre la boca: `Qᵢ = 0,2785·C·D^2,63·((zᵢ − cotaSalida − h)/Lᵢ)^0,54` y `ΣQᵢ = Q`, con `h = Q²/(2g·Cd²·Ad²) + J(Q, d)·longitudDescarga`. `Lᵢ` es el largo que aún tiene agua. Un ramal con nivel menor que la carga de la purga no aporta en ese instante.
   - `vPrimerMinuto`: la menor velocidad en los ramales que descargan durante los primeros 60 s. Informa también cuántos ramales no descargan en ese minuto.
   - La fricción manda en tramos largos: no la omitas. Duplicar los pasos no debe cambiar el tiempo más de 0,5 %.
2. **`geometriaCamara({ tipo, De, profundidadEje, eTapa, eMuro, eLosa, B?, ejePiso?, alturaEquipo? })`**, `tipo` `'aire'` o `'lodos'`:
   - `B` = mayor entre el mínimo del tipo y `De + 0,60`; `ejePiso` = mayor entre el del tipo y `De/2 + 0,15`.
   - `Hint = profundidadEje + ejePiso + 0,05 − eTapa`. Si `alturaEquipo` (del eje a la parte alta de la ventosa) no entra con 0,10 m libres bajo la tapa, `Hint` crece y se avisa.
   - Devuelve `tipo`, `B`, `Hint`, `ejePiso`, `hormigon` (losa + muros + tapa − boca de 0,60 × 0,60), `hormigonPobre`, y lo que pidan los planos. Comprobación: con `De` 0,16 y eje a 1,20 m, 1,704 m³ y 2,248 m³.
3. **`calcularCamarasPurga(datos)`** con la forma de `calcularRompePresion` (`ok`, `errores`, `avisos`, `notas`, `entrada`, `citas`, `verificaciones`):
   - Con aducción publicada lista todas las cámaras con las etiquetas de Plant 3D (`VA-01`, `VP-01`) y diseña la elegida. Los ramales de una purga llegan hasta los extremos locales vecinos, el inicio, la llegada o una cámara rompe presión, aunque el punto alto no lleve ventosa.
   - Sin aducción: tipo, D, recubrimiento, material, presión estática y, para lodos, longitud y desnivel de cada ramal.
   - Diámetro: el comercial de `DIAMETROS_PVC` igual o mayor que el que da el artículo. Si el vaciado pasa de 30 min o la velocidad es insuficiente, sube al siguiente hasta D, y avisa que supera D/3 (5.2.3 (5)) para cumplir el tiempo (5.2.2 (11)) o la velocidad (5.2.3 (7)). Si ni con D cumple, avisa y da la distancia máxima de las válvulas de corte a cada lado (la misma fracción de los dos ramales) que se vacía en 30 min. El diámetro escrito por el usuario se verifica, no se cambia.
   - Aire: caudal de entrada = mayor caudal inicial de las purgas vecinas; caudal de salida = volumen vecino / 60 min. Son los datos para elegir la ventosa en el catálogo; no inventes capacidades.
   - Avisos: caudal inicial mayor que el que admite el receptor (dato opcional); presión estática mayor que la nominal de la válvula (dato opcional); punto alto vecino sin ventosa ni extremo abierto, que no deja entrar aire al vaciar; presión de trabajo < 4 m.c.a. (columna de ventilación); purga con ramal de más de 25°.
   - Ventilación: altura sobre el terreno = nivel de agua que puede acumularse (dato, 0 por omisión) + 1,00 m.
   - Nota: el diseño estructural y la flotación con nivel freático no están incluidos (usa `DISENO_ESTRUCTURAL`).

## Pantalla y entregables

- Obra `camarasPurga`, «Cámaras de purga», grupo «Agua potable», después de Cámara rompe-presión, con icono propio. Ejemplo resuelto al abrir: una cámara de lodos con dos ramales, sin aducción publicada. Selector de cámara con la aducción publicada, con las reglas de la tarea 165. Los campos vacíos muestran la sugerencia y su origen.
- **Memoria** con el estándar: datos con fuente, método y ecuaciones, «Desarrollo numérico» con al menos 14 pasos en cámara de lodos y 9 en la de aire, verificaciones y conclusiones. El tiempo sale de una integración: el desarrollo muestra el instante inicial completo (carga, pérdida, caudal, velocidades) y una tabla de al menos 6 filas con tiempo, nivel de cada ramal y caudal; no presentes la integral como una sustitución. Con aducción, un cuadro de todas las cámaras: etiqueta, progresiva, cota, diámetro, medidas, tiempo.
- **Plano A3** (planta, corte A-A, isometría, cuadro de accesorios y cuadro de cantidades) y **DXF** con las mismas vistas. Aire: collarín o tee sobre la clave, válvula de cierre, ventosa, tapa 0,60 × 0,60, ventilación, peldaños si `Hint` > 1,20 m y drenaje. Lodos: tee del diámetro de la aducción, reducción excéntrica a ras de solera, válvula de compuerta, tubería de descarga hasta un cabezal con protección contra erosión, tapa, ventilación y drenaje. Cotas, niveles de terreno, eje y piso.
- **3D** con las mismas piezas.
- La memoria de Aducción, el perfil, Plant 3D y las exportaciones no cambian.
- `tools/casos_agua.js`: casos de cámara de aire y de lodos para los validadores de DXF y memorias.

## Pruebas nuevas

Los cuatro casos de `tools/validar_camaras_purga.py` (rehaz los números en el test con tolerancia 1 %); un tramo que obliga a subir de diámetro; uno que ni con D cumple y su distancia de corte, que al recalcular da 30 min; mínimos 50/75 mm a los dos lados de DN 100; geometría con De grande y con equipo alto; cada aviso en los dos sentidos; aducción con ventosa omitida; aducción sin puntos altos ni bajos, que lo dice y no falla; entradas inválidas; documentos con textos dentro del marco y sin superposición.

## Fuera de alcance

Los demás archivos de `src/calc/`, `tools/validar_*.py`, las demás apps, dependencias y `web/`. No cambies criterios: si uno te parece mal, dilo en el PR.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/166.pruebas.sh` termina con código 0. Pega su salida. `web: validar_documentos` acepta los documentos nuevos sin referencia: Claude la agrega al integrar.
