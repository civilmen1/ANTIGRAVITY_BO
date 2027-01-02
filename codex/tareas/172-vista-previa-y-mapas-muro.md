# 172 · Muro: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño
Agente: codex
Archivos: apps/frava-muro/App.js, apps/frava-muro/src/draw/, apps/frava-muro/src/ui/, apps/frava-muro/test/
También: apps/frava-canal/src/draw/vista3d.js (solo `svgGrupo`), apps/frava-canal/test/isovalores.test.js, apps/frava-zapata/src/draw/documentoZapata.js (solo el tamaño del «Esquema de diseño») y el hash de sus pruebas si cambia
Depende de: 170 (ya integrada)
Pruebas: `codex/tareas/172.pruebas.sh`

El usuario pide en Muro la vista previa 3D, planta y perfil, mapas de isovalores de las variables más importantes «siempre con los decimales» y mejores gráficas para ampliar las memorias. La base ya existe: úsala, no la copies. Otras tareas iguales corren en paralelo en las demás apps, así que toca **solo** los archivos de esta.

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (§ 6), `apps/frava-canal/src/draw/isovalores.js`, `apps/frava-canal/src/ui/panelEsquema.js`, `apps/frava-canal/src/draw/vista3d.js`, `apps/frava-zapata/src/draw/mapasZapata.js` y las pantallas de Zapata (es el modelo a seguir), `tools/validar_mapas.js` y la app Muro completa.

## 1. Vista previa

Cada obra de la app usa `PanelDiseno` con las pestañas **3D**, **Planta**, **Perfil** y una por mapa, con nombre corto. Las vistas salen de las mismas funciones que dibujan la lámina: ninguna geometría se dibuja dos veces. El 3D gira y se acerca. Solo se calcula la pestaña abierta. Si el diseño no cumple, la vista previa muestra lo que se conoce. Si una vista no tiene sentido en una obra, se omite.

- `voladizo`, `gravedad`, `gavion`: 3D y planta con el relleno en transparencia o cortado; perfil con el empuje y la presión de contacto.
- `armado`: 3D del acero, planta de la zapata y perfil armado.
- `talud` (y círculo): 3D extruido del talud con la superficie de falla, y perfil con el círculo crítico y las dovelas. Sin planta.

**Corrección de la base (solo esta tarea):** en el celular, a 300 px de ancho, las cotas de «Planta» y «Perfil» de Zapata miden unos 5 px y el dibujo ocupa una parte pequeña. Haz que `svgGrupo` recorte el `viewBox` al contenido real y que sus textos midan 9 px o más a 300 px de ancho, sin encimarse (separa o quita el título y la escala, que ya da la pestaña). Es solo para la vista previa y la figura de la memoria: la lámina no cambia. Las demás apps la heredan. Prueba unitaria incluida.

## 2. Mapas (`src/draw/mapasMuro.js`)

Exporta `mapasMuro(tipo, caso)`, con el mismo contrato que `mapasZapata`: lista de mapas para `mapaIsovalores`; `[]` si el caso no es válido.

**El contrato exacto está en `MAPAS.muro` de `tools/validar_mapas.js`**: qué mapas lleva cada obra (`id`), qué dato va en cada eje (`x`, `y`), qué se calcula (`valor`) y cuál es la isolínea límite (`limite`). El validador recalcula puntos de la malla con el motor. Reglas:
- El valor sale del motor de la app con los demás datos fijos. Ninguna fórmula se copia en el mapa.
- Malla de 9 × 9 a 21 × 21 (mínimo 7 × 7), con el dato de diseño dentro y marcado. Rango de 0.7 a 1.3 veces, o más ancho si así se ve la línea límite; ajústalo para que no quede casi todo en blanco. `null` donde el cálculo no es válido.
- Ejes y valores en unidades legibles. Si no son las del motor, el mapa lleva `escala: { x, y, valor }`, los factores que devuelven a las unidades del motor.
- Decimales fijos por magnitud, según el estándar. `nota` dice qué datos quedan fijos y cómo se lee la línea límite.
- Cada obra tarda menos de 1.5 s en total y cada mapa se calcula solo al abrir su pestaña o al generar la memoria.

`centros` del talud es el mapa clásico: el eje es la posición del centro (xc, yc), el valor es el menor FS de Bishop entre los radios que prueba `calcularTalud` en ese centro, con la línea del FS mínimo, el centro crítico marcado y el talud dibujado como `contorno` si cabe a la misma escala (`igual: true`). La malla cubre la búsqueda del motor o la parte válida alrededor del centro crítico, sin perder el mínimo.

## 3. Memoria

Después de «Verificaciones» y antes de «Observaciones», las secciones **«Esquema de diseño»** (planta, perfil y 3D, si la memoria no los trae ya) y **«Gráficas de diseño»**: los mapas de la obra con una frase de lectura cada uno y las gráficas de esta lista. No repitas una gráfica que ya existe: mejora sus ejes, unidades y decimales.

- Muros: diagrama de empujes con la altura (suelo, sobrecarga y sismo) y diagrama de presión en la base con sus dos valores extremos y qadm. Barras de factores de seguridad contra su mínimo.
- Armado: momento y cortante de la pantalla con la altura, contra φMn y φVc.
- Talud: perfil con círculo y dovelas; barras de la fuerza motora y resistente por dovela.

Toda gráfica lleva ejes con unidad, valores con decimales fijos, máximos rotulados, letra de 9 o más y ningún texto encima de otro; se lee impresa en blanco y negro; una sola escala vertical. Los valores rotulados coinciden con los de la memoria. Ninguna figura se parte entre páginas. En el «Esquema de diseño» las letras impresas miden 1.8 mm o más: apila las vistas o recorta sus márgenes, porque tres en una fila quedaron ilegibles en Zapata. Las secciones, tablas y números actuales no cambian.

## Pruebas

- `node tools/validar_mapas.js muro`: 0 fallas. No lo modifiques; si crees que se equivoca, dilo en el mensaje final.
- Unitarias de los mapas y las gráficas, con un caso que cumple y otro que no.
- Láminas PDF y DXF iguales a las actuales, salvo el punto 4.
- `bash codex/tareas/172.pruebas.sh` termina con código 0. Pega su salida.
- Mira la pantalla a 360 px y la memoria en PDF antes de entregar.

## Fuera de alcance

`src/calc/`, las otras apps, dependencias, `web/`, `tools/` de la raíz y `tools/validar_*.py`.

## 4. Defecto pendiente en la lámina de armado

En `src/draw/planoArmado.js` el rótulo «Puntera Ø16 c/…» se encima con la pantalla del muro. Muévelo a una zona libre con su línea de referencia, en PDF y DXF. Agrega una prueba que falle con la posición actual y actualiza solo la huella de esa lámina.
