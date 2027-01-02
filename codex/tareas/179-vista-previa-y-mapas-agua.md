# 179 · Agua: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/draw/, apps/frava-agua/src/ui/, apps/frava-agua/test/
Depende de: 170 (ya integrada)
Pruebas: `codex/tareas/179.pruebas.sh`

El usuario pide en Agua la vista previa 3D, planta y perfil, mapas de isovalores de las variables más importantes «siempre con los decimales» y mejores gráficas para ampliar las memorias. La base ya existe: úsala, no la copies. Otras tareas iguales corren en paralelo en las demás apps, así que toca **solo** los archivos de esta.

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§ 6), `apps/frava-canal/src/draw/isovalores.js`, `apps/frava-canal/src/ui/panelEsquema.js`, `apps/frava-canal/src/draw/vista3d.js`, `apps/frava-zapata/src/draw/mapasZapata.js` y las pantallas de Zapata (es el modelo a seguir), `tools/validar_mapas.js` y la app Agua completa.

## 1. Vista previa

Cada obra de la app usa `PanelDiseno` con las pestañas **3D**, **Planta**, **Perfil** y una por mapa, con nombre corto. Las vistas salen de las mismas funciones que dibujan la lámina: ninguna geometría se dibuja dos veces. El 3D gira y se acerca. Solo se calcula la pestaña abierta. Si el diseño no cumple, la vista previa muestra lo que se conoce. Si una vista no tiene sentido en una obra, se omite.

Las obras ya tienen esquemas en `PanelDiseno`: no los rehagas. Agrega las pestañas de mapas y completa la vista que falte donde tenga sentido: 3D, planta y perfil en Red, Sanitario, Pluvial, Captación, Aducción, Sumidero y Rompe-presión. Población solo lleva gráficas y su mapa.

El tamaño de letra y el recorte de «Planta» y «Perfil» los corrige la tarea 172 dentro de `svgGrupo`: usa esa función y no lo resuelvas aparte.

## 2. Mapas (`src/draw/mapasAgua.js`)

Exporta `mapasAgua(tipo, caso)`, con el mismo contrato que `mapasZapata`: lista de mapas para `mapaIsovalores`; `[]` si el caso no es válido.

**El contrato exacto está en `MAPAS.agua` de `tools/validar_mapas.js`**: qué mapas lleva cada obra (`id`), qué dato va en cada eje (`x`, `y`), qué se calcula (`valor`) y cuál es la isolínea límite (`limite`). El validador recalcula puntos de la malla con el motor. Reglas:
- El valor sale del motor de la app con los demás datos fijos. Ninguna fórmula se copia en el mapa.
- Malla de 9 × 9 a 21 × 21 (mínimo 7 × 7), con el dato de diseño dentro y marcado. Rango de 0.7 a 1.3 veces, o más ancho si así se ve la línea límite; ajústalo para que no quede casi todo en blanco. `null` donde el cálculo no es válido.
- Ejes y valores en unidades legibles. Si no son las del motor, el mapa lleva `escala: { x, y, valor }`, los factores que devuelven a las unidades del motor.
- Decimales fijos por magnitud, según el estándar. `nota` dice qué datos quedan fijos y cómo se lee la línea límite.
- Cada obra tarda menos de 1.5 s en total y cada mapa se calcula solo al abrir su pestaña o al generar la memoria.

En `velocidad` de Captación el motor solo acepta diámetros comerciales: usa esa lista como `xs` (la malla no tiene que ser uniforme). En Tanque, el porcentaje C tiene tope de norma: ajusta el rango para no dejar el mapa en blanco.

En Agua, `caso` es `{ ok, errores, entrada, resultado }`: `entrada` es el objeto que recibe el motor y `resultado`, el objeto que devuelve. Hay tres mapas con reglas propias, comprobadas al final de `tools/validar_mapas.js`:
- `presion` en Red: isolíneas de presión dinámica en planta, sobre la red dibujada como `contorno`, con sus nudos y su presión. Interpolación **lineal por triángulos** entre nudos, sin extrapolar fuera de ellos; el reservorio no participa si deforma el mapa (dilo en la nota). `origen: [x0, y0]` se resta a las coordenadas. `igual: true`. Las líneas de presión mínima y máxima de la norma que ya usa el motor van como límite. Con menos de tres nudos no alineados, no hay mapa y la app lo dice.
- `llenado` en Sanitario y Pluvial: y/D del tramo que rige en función de la pendiente y el caudal, con su diámetro, por Manning (función existente). `tramo` lleva su id. Límite y/D del motor.
- `intensidad` en Pluvial: intensidad IDF en función de la duración (min) y del período de retorno (años), con la estación elegida.

## 3. Memoria

Después de «Verificaciones» y antes de «Observaciones», las secciones **«Esquema de diseño»** (planta, perfil y 3D, si la memoria no los trae ya) y **«Gráficas de diseño»**: los mapas de la obra con una frase de lectura cada uno y las gráficas de esta lista. No repitas una gráfica que ya existe: mejora sus ejes, unidades y decimales.

- Red: presión y velocidad por nudo y por tramo contra sus límites, en gráficas separadas. Además, mapa de cotas piezométricas en planta si hay nudos suficientes.
- Aducción: línea piezométrica y estática con el terreno (existe: ejes y decimales) y curva del sistema (pérdida contra caudal).
- Tanque: volúmenes por componente. Sanitario y Pluvial: tensión tractiva, velocidad y llenado por tramo contra sus límites, en gráficas separadas; familia de curvas IDF.
- Cámara de purga: descarga y nivel contra tiempo en el vaciado. Sumidero: captación contra pendiente. Población: curvas por método (existe).

Toda gráfica lleva ejes con unidad, valores con decimales fijos, máximos rotulados, letra de 9 o más y ningún texto encima de otro; se lee impresa en blanco y negro; una sola escala vertical. Los valores rotulados coinciden con los de la memoria. Ninguna figura se parte entre páginas. En el «Esquema de diseño» las letras impresas miden 1.8 mm o más: apila las vistas o recorta sus márgenes, porque tres en una fila quedaron ilegibles en Zapata. Las secciones, tablas y números actuales no cambian.

## Pruebas

- `node tools/validar_mapas.js agua`: 0 fallas. No lo modifiques; si crees que se equivoca, dilo en el mensaje final.
- Unitarias de los mapas y las gráficas, con un caso que cumple y otro que no.
- Láminas PDF y DXF iguales a las actuales.
- `bash codex/tareas/179.pruebas.sh` termina con código 0. Pega su salida.
- Mira la pantalla a 360 px y la memoria en PDF antes de entregar.

## Fuera de alcance

`src/calc/`, las otras apps, dependencias, `web/`, `tools/` de la raíz y `tools/validar_*.py`.
