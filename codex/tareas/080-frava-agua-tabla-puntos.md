# 080 · FRAVA Agua: datos de todas las redes por tabla de puntos (PUNTO, NORTE, ESTE, Z, DESCRIPCIÓN, ANTERIOR 1–4)
Agente: codex
Archivos: apps/frava-agua/src/calc/tablaPuntos.js (nuevo), apps/frava-agua/src/ui/TablaPuntos.js (nuevo), apps/frava-agua/src/ui/pantallas/Red.js, apps/frava-agua/src/ui/pantallas/Sanitario.js, apps/frava-agua/src/ui/pantallas/Pluvial.js, apps/frava-agua/src/ui/pantallas/Aduccion.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/tablaPuntos.test.js (nuevo)
Depende de: 079 (integrada).

Pruebas: `codex/tareas/080.pruebas.sh`

## Pedido del usuario

> «Los datos de todas las redes se introducirán por tabla: número de punto, Norte, Este, Z, descripción, punto anterior 1, 2, 3 y 4.»

Hoy cada red tiene su propio formato de texto, que reemplaza una sola tabla de puntos común:

| Red | Formato actual |
|---|---|
| Red de distribución | «Nudos» + «Tramos» |
| Alcantarillado sanitario | «Cámaras» + «Tramos» |
| Drenaje pluvial | «Cámaras» + «Tramos» con área y C |
| Aducción | «Perfil longitudinal» con progresiva y cota |

**No cambies ningún motor de cálculo** (`red.js`, `sanitario.js`, `pluvial.js`, `aduccion.js`). La tabla se traduce a las mismas estructuras que hoy producen `leerRed`, `leerSanitario`, `leerPluvial` y `leerPerfil`.

## 1. La tabla

Columnas base, en este orden y con estos encabezados:

| PUNTO | NORTE (m) | ESTE (m) | Z (m) | DESCRIPCIÓN | ANT. 1 | ANT. 2 | ANT. 3 | ANT. 4 |
|---|---|---|---|---|---|---|---|---|

- **PUNTO:** identificador de texto o número, único en la tabla.
- **NORTE y ESTE:** coordenadas en metros, por ejemplo UTM. En el cálculo y en los planos, x = ESTE e y = NORTE.
- **Z:** cota del terreno en metros. En el reservorio de la red de agua es el nivel mínimo del agua (§3).
- **DESCRIPCIÓN:** texto libre, opcional. Además de rotular, identifica el reservorio de la red de agua (§3).
- **ANT. 1 a ANT. 4:** puntos desde los que llega un tramo a este punto. Cada anterior no vacío genera un tramo `anterior → punto` con id `ANT-PUNTO`, por ejemplo `C3-C4`.
  - El sentido anterior → punto es el sentido del flujo en sanitario, pluvial y aducción.
  - En la red de agua es solo la orientación inicial; Hardy Cross corrige el signo.
- **Longitud del tramo:** distancia horizontal √(ΔN² + ΔE²), redondeada a 0,01 m. Se muestra también la longitud inclinada √(ΔN² + ΔE² + ΔZ²) en la columna informativa de la pantalla. El cálculo usa la horizontal, como hoy cuando la longitud sale de las coordenadas.

Columnas opcionales, a la derecha de las base, según la red. Vacías toman el valor por defecto de la pantalla.

| Red | Columnas extra | Se aplican a |
|---|---|---|
| Red de distribución | DEMANDA (L/s) | el nudo |
| Sanitario | DESCARGA (L/s), VÍA (P/V), Ø IMPUESTO (mm) | DESCARGA al punto; VÍA y Ø al **tramo que sale** del punto |
| Pluvial | ÁREA (ha), C, Q SANIT. (L/s), VÍA (P/V), Ø IMPUESTO (mm) | al **tramo que sale** del punto: el área que entra en esa cámara |
| Aducción | ninguna | — |

En sanitario y pluvial cada punto tiene a lo sumo un tramo que sale (red ramificada). Si un punto tiene dos o más sucesores, es error: «El punto X descarga en dos puntos (Y, Z); el alcantarillado no admite bifurcaciones». Los datos del punto de descarga final (sin sucesor) que se apliquen a un tramo saliente se ignoran con un aviso.

## 2. Lector común (`calc/tablaPuntos.js`, puro)

`leerTablaPuntos(filas, { extras = [] })`:

- `filas` es un arreglo de arreglos de texto; también acepta un texto pegado (§4).
- Devuelve `{ puntos, tramos, errores, avisos }`:
  - cada punto: `{ id, x, y, z, descripcion, anteriores, extras }`;
  - cada tramo: `{ id, a, b, L, Lincl }`.
- Números: acepta coma o punto decimal. Ignora separadores de miles con espacio. Rechaza un valor como «1.234,5» con un error que indica la fila.

**Errores**, cada uno con el número de fila:

- PUNTO vacío o repetido;
- NORTE, ESTE o Z no numéricos;
- un anterior que no existe en la tabla;
- un punto que se cita a sí mismo como anterior;
- el mismo anterior repetido en una fila;
- un tramo de longitud horizontal 0;
- el mismo par de puntos unido dos veces (A→B y B→A, o A→B en dos filas).

Los puntos pueden estar en cualquier orden: un anterior puede aparecer más abajo en la tabla.

**Adaptadores**, que devuelven exactamente lo que hoy reciben los motores:

- `aRed(tabla)` → `{ nudos, tramos, errores }`.
  - Es reservorio el punto cuya DESCRIPCIÓN, sin tildes ni mayúsculas, es «r», o empieza con «reservorio» o con «tanque».
  - Debe haber al menos uno.
  - La DEMANDA va a `demanda`.
- `aSanitario(tabla)` → `{ camaras, tramos, errores }` con `terreno = z`, `descarga`, `via` y `diametrosPorTramo` para el optimizador y el diseño.
- `aPluvial(tabla)` → igual que `leerPluvial`, con `area_ha`, `C` y `Qsanitario` por tramo.
- `aPerfil(tabla)` → arreglo `[[progresiva, z], …]` como `leerPerfil`, más `rotulos: [{ progresiva, texto }]` con las descripciones no vacías.
  - La aducción debe ser una línea: un solo punto sin anterior, cada punto con a lo sumo un anterior y un sucesor. Si no, error: «La aducción debe ser una sola línea».
  - La progresiva acumula la longitud horizontal desde el punto inicial.

## 3. Interfaz (`ui/TablaPuntos.js`)

Un componente reutilizado por las cuatro pantallas:

- Encabezado fijo y desplazamiento horizontal. Una celda `TextInput` por campo:
  - teclado numérico en NORTE, ESTE, Z y en las columnas numéricas extra;
  - texto en PUNTO, DESCRIPCIÓN y ANT.
- Botones:
  - «Agregar punto»: el anterior 1 se propone con el punto de la fila previa; se puede borrar.
  - «Eliminar» por fila, con confirmación.
  - «Pegar desde Excel», «Exportar CSV» y «Ejemplo» (carga una red de ejemplo de 5 o 6 puntos de la obra).
- **Pegar desde Excel:**
  - un cuadro de texto multilínea donde se pega lo copiado de Excel, Civil 3D o una libreta de campo: columnas separadas por tabulación o punto y coma, o por coma si no hay tabulaciones ni punto y coma;
  - si la primera fila es un encabezado (contiene «PUNTO» o «NORTE»), se omite;
  - el orden de columnas es el de la tabla;
  - reemplaza o agrega filas a elección del usuario.
- **Exportar CSV:** separador punto y coma, coma decimal y encabezados de la tabla. Usa el mecanismo de compartir que ya usan las pantallas para los DXF; reutilízalo.
- Debajo, «N puntos · M tramos» y la lista de errores con su fila. La fila con error se resalta con el color de error del tema.
- La tabla se guarda en el estado de la pantalla igual que los campos actuales, así que se conserva al volver a la obra.

## 4. Pantallas

- `Red.js`, `Sanitario.js`, `Pluvial.js` y `Aduccion.js` cambian sus campos de texto de red o perfil por `TablaPuntos`, con las columnas extra del §1.
- Se mantienen los demás datos de cada pantalla: población, material, IDF, presiones, etc.
- **Aducción:**
  - las cotas inicial y de llegada se precargan con Z del primero y del último punto;
  - las descripciones (por ejemplo «Captación», «CRP-1», «Tanque») se muestran como rótulos del perfil solo si `laminaAduccion`/`perfilAduccion` ya admiten rótulos de puntos; si no, quedan en la tabla y se listan en la memoria (no cambies las láminas).
- Las vistas de planta, el DXF, el EPANET `.inp` y el SWMM `.inp` usan las coordenadas reales NORTE/ESTE. Comprueba que nada asuma coordenadas pequeñas:
  - el DXF y los `.inp` deben conservar coordenadas UTM de 6 y 7 cifras sin perder decimales;
  - la planta se centra en la red.
- Ayuda bajo la tabla: «Una fila por punto. NORTE, ESTE y Z en m. ANT. 1–4: puntos desde los que llega un tramo (sentido del flujo).» Para la red de agua agrega «Escribe "Reservorio" en DESCRIPCIÓN para el nivel mínimo del reservorio (Z)».

## 5. Casos y pruebas

- `tools/casos_agua.js` arma los casos `red_cerrada`, `colector_largo`, `colector_caidas`, `colector_pluvial` y los de aducción con la tabla nueva. Usa coordenadas UTM reales de Bolivia (Este ≈ 590 000, Norte ≈ 8 175 000, zona 19S), desplazando las actuales.
- `test/tablaPuntos.test.js`:
  1. **Equivalencia.** Para cada uno de esos casos, el resultado del motor con la tabla es igual al de la entrada anterior (texto o perfil) a 1e-9: presiones y caudales de la red, diámetros, pendientes y cotas de colectores, y piezométrica de aducción. Para esto, desplaza las coordenadas de la entrada anterior a UTM y compara.
  2. Cada error del §2 con su número de fila.
  3. Pegado desde texto con tabulaciones, con punto y coma y con coma; con y sin encabezado; con coma decimal.
  4. Red mallada (A→B, B→C, A→D, D→C: C con ANT. 1 = B y ANT. 2 = D) da 4 tramos y 1 malla.
  5. Bifurcación en sanitario da el error del §1.
  6. Reservorio reconocido por «Reservorio», «TANQUE 1» y «R».
  7. Aducción con un punto con dos anteriores da el error.
  8. El DXF de la planta de red con coordenadas UTM pasa `validar_dxf_agua.py`, y el `.inp` de EPANET conserva al menos 2 decimales en las coordenadas.
- Todas las pruebas anteriores siguen pasando. Las que usaban el texto viejo pueden pasar a la tabla solo si comparan lo mismo; no relajes ninguna aserción.

## Fuera de alcance

- Cambios en motores de cálculo, criterios o láminas, salvo pasar rótulos que las láminas ya admitan.
- Importar archivos (`.csv` o `.xlsx` por selector de archivos): solo pegado.
- Agregar dependencias.
