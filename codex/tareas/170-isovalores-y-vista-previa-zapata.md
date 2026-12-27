# 170 · Vista previa 3D, planta y perfil, y mapas de isovalores: base común y Zapata
Agente: codex
Archivos: apps/frava-canal/src/draw/isovalores.js (nuevo), apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/ui/panelEsquema.js, apps/frava-canal/test/, apps/frava-zapata/src/draw/, apps/frava-zapata/src/ui/, apps/frava-zapata/src/calc/bulbo.js (nuevo), apps/frava-zapata/test/
Depende de: 169
Pruebas: `codex/tareas/170.pruebas.sh`

El usuario pide vista previa 3D, planta y perfil en todas las apps, mapas de isovalores de las variables más importantes «siempre con los decimales» y mejores gráficas para ampliar las memorias. Esta tarea crea la base común y la aplica a Zapata. Las demás apps la usarán en tareas siguientes, así que la base no debe saber nada de zapatas.

Lee antes: `codex/ESTANDAR-ENTREGABLES.md` (en especial § 6), `apps/frava-canal/src/ui/panelEsquema.js`, `apps/frava-canal/src/draw/vista3d.js`, `apps/frava-agua/src/ui/pantallas/Tanque.js` (`PanelObraAgua`), `vistaOrtogonalAgua` en `apps/frava-agua/src/draw/planosAgua.js`, `apps/frava-zapata/src/draw/` completo y `tools/validar_isovalores.js`.

## 1. Módulo de isovalores (`apps/frava-canal/src/draw/isovalores.js`)

JavaScript puro, sin dependencias. Exporta:

- `isolineas({ xs, ys, valores, niveles })` → `[{ nivel, trazos: [[[x, y], …], …] }]`. `valores[j][i]` corresponde a `xs[i]`, `ys[j]`. Marching squares con interpolación lineal, silla resuelta con el promedio de la celda y segmentos unidos en trazos continuos. Un `null` o no finito anula las celdas que lo tocan.
- `nivelesRedondos(min, max)` → de 4 a 12 niveles dentro del rango, con paso 1, 2, 2.5 o 5 × 10ⁿ.
- `mapaIsovalores(mapa)` → SVG en texto. Sirve igual en pantalla (`SvgXml`), en la memoria y en la web: colores en atributos, sin CSS ni `<style>`.

`mapa` = `{ id, titulo, magnitud, unidad, decimales, ejeX: { nombre, unidad, decimales }, ejeY: { … }, xs, ys, valores, niveles?, limite?: { valor, texto }, punto?: { x, y, texto }, contorno?: [[[x, y], …], …], ejeYAbajo?, igual?, nota? }`. `igual` usa la misma escala en los dos ejes. `ejeYAbajo` hace crecer Y hacia abajo (profundidades). `contorno` dibuja líneas de la obra sobre el mapa (columna, pilotes, borde).

Dibujo:
- Bandas rellenas entre isolíneas, de un solo tono claro a oscuro sobre la rampa de `AGUA_CLARA` a `AGUA`. Si hay valores positivos y negativos, dos tonos (`AGUA` y `OBRA`) con gris neutro en cero. Los colores salen de las constantes que ya existen.
- Cada isolínea lleva su valor con `decimales` fijos, sobre la línea, con halo blanco. Las isolíneas demasiado cortas se quedan sin rótulo; ningún rótulo pisa a otro.
- La isolínea `limite` va más gruesa, en ocre (`OBRA`), con su texto y su valor. El punto de diseño lleva marca, texto y valor interpolado en la malla. Máximo y mínimo, con marca y valor.
- Escala de color con los niveles y la unidad. Ejes con nombre, unidad y de 4 a 7 marcas con decimales. Fuente de 9 o más en un `viewBox` de unos 360 de ancho.
- Zona sin valor en blanco con contorno fino. Campo constante: un solo color y el valor escrito.

`node tools/validar_isovalores.js` comprueba geometría, rótulos, solapes y los mapas de Zapata. No lo modifiques: si crees que se equivoca, dilo en el mensaje final.

## 2. Vista previa desde la lámina

- Agrega una función común que convierta un grupo de la lámina (`grupo(...)`) en un SVG con su `viewBox`, usando el dibujante de la app. `vistaOrtogonalAgua` ya lo hace para las cámaras de purga: extrae esa parte y que Agua también la use, con salida idéntica.
- `proyectarArmado` y las funciones isométricas de Zapata aceptan `{ giro, elevacion }`. Sin opciones, la lámina sale igual que hoy, byte a byte.
- `PanelDiseno` ya admite cualquier lista de vistas. En un teléfono de 360 px, cuatro o más pestañas deben caber o desplazarse sin cortar texto. Las vistas costosas se calculan solo cuando su pestaña está abierta.

## 3. Zapata

Las cinco pantallas (`verificar`, `dimensionar`, `combinada`, `pilote`, `cabezal`) usan `PanelDiseno` con las pestañas **3D**, **Planta**, **Perfil** y un **Mapa** por cada mapa de la obra, con nombre corto (p. ej. «Presión», «Bulbo», «Uso»). El 3D gira y se acerca. Pilote no tiene planta útil: muestra 3D, Perfil y su mapa. Si la lámina no se puede dibujar porque la flexión no cumple, la vista previa muestra lo que sí se conoce (la geometría sin armado).

`apps/frava-zapata/src/draw/mapasZapata.js` exporta `mapasZapata(tipo, caso)`, que devuelve la lista de mapas en el formato de la sección 1. `caso` es lo que devuelve `calcular(tipo, datos)`; en pilote, `{ entrada, …calcularPilote(entrada) }`. Si el caso no es válido, devuelve `[]`.

**`verificar` y `dimensionar`** (dimensionar usa B, L y h del resultado):
- `presion`: presión bruta de servicio en planta, en kPa con 1 decimal. Origen en el centro; la malla llega a los bordes. Con contacto total, q = P/(B·L)·(1 + 12·ex·x/B² + 12·ey·y/L²), con ex y ey **con signo** (Mx positivo carga el lado +x, My positivo el lado +y). Con despegue en una dirección, distribución triangular sobre 3·(B/2 − |ex|) y 0 en la zona sin contacto. Isolínea límite en qadm si queda dentro del rango. Contorno de la columna. El máximo coincide con `r.qmax` y el mínimo con `r.qmin`.
- `bulbo`: Δσz/q0 en el plano vertical y = 0, con 2 decimales. q0 = P/(B·L), uniforme. z desde la base, de 0.05·B a 3·B, hacia abajo; x de −1.5·B a 1.5·B. Se calcula en `src/calc/bulbo.js` por superposición de esquinas de la solución de Boussinesq integrada por Newmark: I = 1/(2π)·[atan(m·n/√(m²+n²+1)) + m·n/√(m²+n²+1)·(1/(1+m²) + 1/(1+n²))], con m = a/z y n = b/z (m = n = 1 → 0.1752). Rotula la profundidad donde Δσz/q0 = 0.10 en el eje. La nota dice que supone un semiespacio elástico, homogéneo e isótropo con carga uniforme, y que es orientativo: no reemplaza el cálculo de asentamientos.
- `uso`: uso que rige en función de B (de 0.7 a 1.3 veces) y de h (de 0.7 a 1.3 veces), con L/B y las demás entradas fijas y Df = máx(Df, h). Uso = máximo de qmax/qadm, contacto (ex/B + ey/L)/(1/6), cortante X, cortante Y, punzonamiento y aplastamiento. La flexión se arma y no entra. Isolínea límite 1.00. `null` donde el cálculo no es válido. Punto de diseño en (B, h). Reutiliza el motor; no copies fórmulas.

**`combinada`**: `presion` en planta (kPa) y `uso` en función de h y L o B, lo que tenga más sentido con su motor; explica en la nota qué queda fijo. Agrega en la memoria los diagramas de cortante y momento a lo largo de la zapata, con los valores máximos rotulados, si el motor da la expresión; deben coincidir con los resultados.

**`pilote`**: un mapa `capacidad`: Qadm (kN, 1 decimal) en función de d (eje X) y L (eje Y), con isolínea límite en la carga de servicio N y el pilote de diseño marcado. Rango de 0.7 a 1.3 veces en cada eje, sin salir de los estratos dados.

**`cabezal`**: `reacciones`, la reacción de servicio de cada pilote sobre la planta, que es un plano: el mapa muestra el plano en el cabezal, los pilotes dibujados en `contorno` y el valor de cada uno escrito en la nota o en la figura. Y `uso` en función de h y la separación (sx y sy en la misma proporción).

Cada mapa tarda menos de 150 ms en Node.

## 4. Memoria

Las cinco memorias agregan, después de «Verificaciones» y antes de «Observaciones», la sección **«Gráficas de diseño»**: cada mapa con su título, qué datos quedan fijos y una frase de lectura (p. ej. «A la derecha y arriba de la línea 1.00 la zapata cumple»). Si la memoria no tiene ya el esquema de la obra, agrega «Esquema de diseño» con planta, perfil y vista 3D. Ninguna figura se parte entre páginas. Las secciones, tablas y números actuales no cambian. Donde la memoria ya tiene una gráfica (pilote), mejora sus decimales y ejes en vez de repetirla.

## Pruebas

- Unitarias del módulo de isovalores (plano, círculo, silla, hueco, constante, signos) y de los mapas de Zapata, con y sin momento, con despegue uniaxial.
- Láminas PDF y DXF de Zapata y Agua, idénticas a las actuales (las huellas de la tarea 169 no cambian).
- `npm test` de las diez apps y `bash codex/tareas/170.pruebas.sh` terminan sin fallas. Pega su salida.

Mira los SVG renderizados antes de entregar (pantalla de 360 px y memoria en PDF).

## Fuera de alcance

`src/calc/` salvo `bulbo.js`, las otras ocho apps (salvo lo común de Agua en el punto 2), dependencias, `web/`, `tools/` de la raíz y `tools/validar_*.py`.
