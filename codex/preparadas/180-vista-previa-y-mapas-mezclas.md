# 180 · Mezclas: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño
Agente: codex
Archivos: apps/frava-mezclas/App.js, apps/frava-mezclas/metro.config.js, apps/frava-mezclas/src/draw/, apps/frava-mezclas/src/calc/asfalto*, apps/frava-mezclas/src/ui/, apps/frava-mezclas/test/
Depende de: 170 (ya integrada) y la rama de la 171
Pruebas: `codex/tareas/180.pruebas.sh`

El usuario pide en Mezclas la vista previa 3D, planta y perfil, mapas de isovalores de las variables más importantes «siempre con los decimales» y mejores gráficas para ampliar las memorias. La base ya existe: úsala, no la copies. Otras tareas iguales corren en paralelo en las demás apps, así que toca **solo** los archivos de esta.

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§ 6), `apps/frava-canal/src/draw/isovalores.js`, `apps/frava-canal/src/ui/panelEsquema.js`, `apps/frava-canal/src/draw/vista3d.js`, `apps/frava-zapata/src/draw/mapasZapata.js` y las pantallas de Zapata (es el modelo a seguir), `tools/validar_mapas.js` y la app Mezclas completa.

## 0. Segunda ronda de la 171 (mezclas asfálticas)

Empieza con `git fetch origin codex/171-mezclas-asfalticas-marshall && git checkout FETCH_HEAD -- apps/frava-mezclas` y conserva `apps/frava-mezclas/tools/validar_asfalto.py` de esta rama (`git checkout HEAD -- apps/frava-mezclas/tools`). Luego corrige:
1. **TMN**: es el tamiz superior al primero con retenido **acumulado** mayor que 10 %. Hoy se compara el retenido de cada tamiz y con 100 / 94 / 87 % en 19 / 12.5 / 9.5 mm sale mal: debe ser 12.5 mm. Corrige en `src/calc/asfalto.js` y muestra ese paso en el desarrollo.
2. **Excel**: borra `src/ui/planillaMarshall.js`. El lector ya existe (`apps/frava-agua/src/calc/xlsx.js` y `tablaPuntos.js`). Para que Metro encuentre `fflate`, copia lo que hace `apps/frava-zapata/metro.config.js`; puedes tocar `metro.config.js` de Mezclas.
3. **Gráficas**: usan los colores de la base (`AGUA`, `OBRA`, `TINTA`, `LINEA`) además de los trazos que ya las distinguen en blanco y negro, y los ejes llevan marcas en números redondos (`nivelesRedondos`), no 2443.7 ni 7.63.
4. **Desarrollo**: el índice de la fórmula coincide con el rótulo (hoy «Gravedad aparente 1» es `G0`).

## 1. Vista previa

Cada obra usa `PanelDiseno`, con una pestaña por vista y por mapa, de nombre corto. Solo se calcula la pestaña abierta.
- `diseno`: 3D del metro cúbico por capas (aire, agua, cemento, arena y grava, con sus volúmenes absolutos), «Planta» y «Perfil» del cubo con sus espesores.
- `catalogo`: barras apiladas por grado con los materiales.
- `asfalto`: 3D de la briqueta y de la carpeta con sus fases por volumen; perfil de la carpeta con su espesor cuando se ingresa.
Son esquemas de proporciones: el pie de la figura lo dice.

El tamaño de letra y el recorte de «Planta» y «Perfil» los corrige la tarea 172 dentro de `svgGrupo`: usa esa función y no lo resuelvas aparte.

## 2. Mapas (`src/draw/mapasMezclas.js`)

Exporta `mapasMezclas(tipo, caso)`, con el mismo contrato que `mapasZapata`: lista de mapas para `mapaIsovalores`; `[]` si el caso no es válido.

**El contrato exacto está en `MAPAS.mezclas` de `tools/validar_mapas.js`**: qué mapas lleva cada obra (`id`), qué dato va en cada eje (`x`, `y`), qué se calcula (`valor`) y cuál es la isolínea límite (`limite`). El validador recalcula puntos de la malla con el motor. Reglas:
- El valor sale del motor de la app con los demás datos fijos. Ninguna fórmula se copia en el mapa.
- Malla de 9 × 9 a 21 × 21 (mínimo 7 × 7), con el dato de diseño dentro y marcado. Rango de 0.7 a 1.3 veces, o más ancho si así se ve la línea límite; ajústalo para que no quede casi todo en blanco. `null` donde el cálculo no es válido.
- Ejes y valores en unidades legibles. Si no son las del motor, el mapa lleva `escala: { x, y, valor }`, los factores que devuelven a las unidades del motor.
- Decimales fijos por magnitud, según el estándar. `nota` dice qué datos quedan fijos y cómo se lee la línea límite.
- Cada obra tarda menos de 1.5 s en total y cada mapa se calcula solo al abrir su pestaña o al generar la memoria.

En `diseno`, los mapas usan la regla elegida. En `asfalto`, los ejes son Pb (x, %) y Gmb (y): el mapa cubre todos los ensayos, con el punto de diseño; `null` donde Gmb supera a Gmm. Límites: `va` 4 %, `vma` el mínimo a Va 4 %, `vfa` el máximo. Marca los promedios de ensayo como `contorno`. `catalogo` no lleva mapas.

## 3. Memoria

Después de «Verificaciones» y antes de «Observaciones», las secciones **«Esquema de diseño»** (planta, perfil y 3D, si la memoria no los trae ya) y **«Gráficas de diseño»**: los mapas de la obra con una frase de lectura cada uno y las gráficas de esta lista. No repitas una gráfica que ya existe: mejora sus ejes, unidades y decimales.

- `diseno`: curva a/c–resistencia con el punto adoptado y el límite de durabilidad; volúmenes absolutos; cemento según las tres reglas.
- `catalogo`: cemento y a/c por grado, en gráficas separadas.
- `asfalto`: las que ya tiene, corregidas según el punto 0.

Toda gráfica lleva ejes con unidad, valores con decimales fijos, máximos rotulados, letra de 9 o más y ningún texto encima de otro; se lee impresa en blanco y negro; una sola escala vertical. Los valores rotulados coinciden con los de la memoria. Ninguna figura se parte entre páginas. En el «Esquema de diseño» las letras impresas miden 1.8 mm o más: apila las vistas o recorta sus márgenes, porque tres en una fila quedaron ilegibles en Zapata. Las secciones, tablas y números actuales no cambian.

## Pruebas

- `node tools/validar_mapas.js mezclas`: 0 fallas. No lo modifiques; si crees que se equivoca, dilo en el mensaje final.
- Unitarias de los mapas y las gráficas, con un caso que cumple y otro que no.
- `cd apps/frava-mezclas && python3 tools/validar_asfalto.py`: 0 fallas.
- `bash codex/tareas/180.pruebas.sh` termina con código 0. Pega su salida.
- Mira la pantalla a 360 px y la memoria en PDF antes de entregar.

## Fuera de alcance

`src/calc/` salvo `asfalto*`, las otras apps, dependencias, `web/`, `tools/` de la raíz y `tools/validar_*.py`.
