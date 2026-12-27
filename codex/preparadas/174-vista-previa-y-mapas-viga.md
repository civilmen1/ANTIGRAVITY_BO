# 174 · Viga: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño
Agente: codex
Archivos: apps/frava-viga/App.js, apps/frava-viga/src/draw/, apps/frava-viga/src/ui/, apps/frava-viga/test/
Depende de: 170 (ya integrada)
Pruebas: `codex/tareas/174.pruebas.sh`

El usuario pide en Viga la vista previa 3D, planta y perfil, mapas de isovalores de las variables más importantes «siempre con los decimales» y mejores gráficas para ampliar las memorias. La base ya existe: úsala, no la copies. Otras tareas iguales corren en paralelo en las demás apps, así que toca **solo** los archivos de esta.

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§ 6), `apps/frava-canal/src/draw/isovalores.js`, `apps/frava-canal/src/ui/panelEsquema.js`, `apps/frava-canal/src/draw/vista3d.js`, `apps/frava-zapata/src/draw/mapasZapata.js` y las pantallas de Zapata (es el modelo a seguir), `tools/validar_mapas.js` y la app Viga completa.

## 1. Vista previa

Cada obra de la app usa `PanelDiseno` con las pestañas **3D**, **Planta**, **Perfil** y una por mapa, con nombre corto. Las vistas salen de las mismas funciones que dibujan la lámina: ninguna geometría se dibuja dos veces. El 3D gira y se acerca. Solo se calcula la pestaña abierta. Si el diseño no cumple, la vista previa muestra lo que se conoce. Si una vista no tiene sentido en una obra, se omite.

- 3D de la viga armada, planta (vista superior con el acero) y perfil o alzado con barras y estribos, más la sección transversal como pestaña «Sección».
- `flecha` y `flechaT`: alzado con la deformada exagerada y su valor máximo.
- `alternativas`: 3D y secciones de la alternativa elegida o de la primera que cumple.

El tamaño de letra y el recorte de «Planta» y «Perfil» los corrige la tarea 172 dentro de `svgGrupo`: usa esa función y no lo resuelvas aparte.

## 2. Mapas (`src/draw/mapasViga.js`)

Exporta `mapasViga(tipo, caso)`, con el mismo contrato que `mapasZapata`: lista de mapas para `mapaIsovalores`; `[]` si el caso no es válido.

**El contrato exacto está en `MAPAS.viga` de `tools/validar_mapas.js`**: qué mapas lleva cada obra (`id`), qué dato va en cada eje (`x`, `y`), qué se calcula (`valor`) y cuál es la isolínea límite (`limite`). El validador recalcula puntos de la malla con el motor. Reglas:
- El valor sale del motor de la app con los demás datos fijos. Ninguna fórmula se copia en el mapa.
- Malla de 9 × 9 a 21 × 21 (mínimo 7 × 7), con el dato de diseño dentro y marcado. Rango de 0.7 a 1.3 veces, o más ancho si así se ve la línea límite; ajústalo para que no quede casi todo en blanco. `null` donde el cálculo no es válido.
- Ejes y valores en unidades legibles. Si no son las del motor, el mapa lleva `escala: { x, y, valor }`, los factores que devuelven a las unidades del motor.
- Decimales fijos por magnitud, según el estándar. `nota` dice qué datos quedan fijos y cómo se lee la línea límite.
- Cada obra tarda menos de 1.5 s en total y cada mapa se calcula solo al abrir su pestaña o al generar la memoria.

En `alternativas`, la altura es la menor `h` entre las filas que cumplen; donde ninguna cumple, `null`. Como el paso es de 50 mm, los niveles son múltiplos de 50.

## 3. Memoria

Después de «Verificaciones» y antes de «Observaciones», las secciones **«Esquema de diseño»** (planta, perfil y 3D, si la memoria no los trae ya) y **«Gráficas de diseño»**: los mapas de la obra con una frase de lectura cada uno y las gráficas de esta lista. No repitas una gráfica que ya existe: mejora sus ejes, unidades y decimales.

- Diagramas de cortante y momento a lo largo de la luz con máximos, donde los datos traen luz y cargas. Si la obra recibe solo Mu o Vu, no inventes la viga: dibuja la sección con el bloque de compresión, el eje neutro y las deformaciones.
- Cortante: aporte del hormigón y de los estribos contra Vu.
- Flecha: deformada con la viva, la diferida y la total contra sus límites, y curva momento–inercia efectiva.
- Alternativas: altura necesaria por hormigón y sección.

Toda gráfica lleva ejes con unidad, valores con decimales fijos, máximos rotulados, letra de 9 o más y ningún texto encima de otro; se lee impresa en blanco y negro; una sola escala vertical. Los valores rotulados coinciden con los de la memoria. Ninguna figura se parte entre páginas. En el «Esquema de diseño» las letras impresas miden 1.8 mm o más: apila las vistas o recorta sus márgenes, porque tres en una fila quedaron ilegibles en Zapata. Las secciones, tablas y números actuales no cambian.

## Pruebas

- `node tools/validar_mapas.js viga`: 0 fallas. No lo modifiques; si crees que se equivoca, dilo en el mensaje final.
- Unitarias de los mapas y las gráficas, con un caso que cumple y otro que no.
- Láminas PDF y DXF iguales a las actuales.
- `bash codex/tareas/174.pruebas.sh` termina con código 0. Pega su salida.
- Mira la pantalla a 360 px y la memoria en PDF antes de entregar.

## Fuera de alcance

`src/calc/`, las otras apps, dependencias, `web/`, `tools/` de la raíz y `tools/validar_*.py`.
