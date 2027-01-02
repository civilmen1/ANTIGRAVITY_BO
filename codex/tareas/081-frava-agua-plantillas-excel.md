# 081 · FRAVA Agua: plantilla Excel por tipo de red; copiar, pegar e importar desde Excel; columnas de diseño adicionales
Agente: codex
Archivos: apps/frava-agua/src/calc/tablaPuntos.js, apps/frava-agua/src/calc/plantillas.js (nuevo), apps/frava-agua/src/calc/xlsx.js (nuevo), apps/frava-agua/src/data/archivos.js (nuevo), apps/frava-agua/src/ui/TablaPuntos.js, apps/frava-agua/src/ui/pantallas/Red.js, apps/frava-agua/src/ui/pantallas/Pluvial.js, apps/frava-agua/tools/plantillas_agua.js (nuevo), apps/frava-agua/test/plantillas.test.js (nuevo), apps/frava-agua/test/tablaPuntos.test.js, apps/frava-agua/package.json, apps/frava-agua/package-lock.json
Depende de: 080 (integrada).

Pruebas: `codex/tareas/081.pruebas.sh`

## Pedido del usuario

> «Permita copiar, pegar e importar de Excel una plantilla tipo para cada tipo de red, para descargar, para no tener problemas al importar. Estas no son limitativas: si para algún tipo de red necesitas algún dato más para hacer el diseño, solicítalo en la planilla.»

La tabla de la tarea 080 ya admite pegar texto en un cuadro y exportar CSV, pero:

- no hay una plantilla que el usuario descargue y llene en Excel;
- no se puede importar un archivo `.xlsx` ni `.csv`;
- el pegado depende del orden de las columnas;
- faltan columnas por tramo que los motores ya admiten (material y C de la red de agua; n de Manning y escurrimiento superficial del pluvial).

Archivos que **no** escribes: `test/fixtures/pluvial_excel.xlsx`, `test/fixtures/pluvial_inline.xlsx` y `tools/validar_plantillas.py`. Los preparó Claude; léelos y úsalos.

## Dependencias autorizadas

Instala con `npx expo install` las versiones de SDK 57:

- **`expo-document-picker`**: elegir el archivo a importar.
- **`expo-clipboard`**: copiar y pegar con el portapapeles.

Instala con `npm install`:

- **`fflate`**: zip y unzip en JavaScript puro, sin dependencias nativas.

No agregues ninguna otra; en particular, no agregues `xlsx`/SheetJS. Lee la documentación de SDK 57 de `expo-document-picker`, `expo-clipboard` y `expo-file-system` (clase `File`: `bytes()` y `write(Uint8Array)`) en https://docs.expo.dev/versions/v57.0.0/ antes de usarlas.

## 1. Columnas por tipo de red

Las columnas base no cambian: `PUNTO · NORTE (m) · ESTE (m) · Z (m) · DESCRIPCIÓN · ANT. 1–4`.

Las columnas extra pasan a declararse con su campo, su etiqueta, su tipo y a qué se aplican:

```js
// [campo, etiqueta, { tipo: 'numero' | 'via' | 'material', aplica: 'punto' | 'saliente' | 'entrantes' }]
```

| Red | Columna (etiqueta exacta) | Campo | Tipo | Se aplica a | Estado |
|---|---|---|---|---|---|
| Red de distribución | `DEMANDA (L/s)` | `demanda` | numero | punto | existe |
| | `MATERIAL` | `material` | material | entrantes | **nueva** |
| | `C H-W` | `C` | numero | entrantes | **nueva** |
| Sanitario | `DESCARGA (L/s)` | `descarga` | numero | punto | existe |
| | `VÍA (P/V)` | `via` | via | saliente | existe |
| | `Ø IMPUESTO (mm)` | `diametro` | numero | saliente | existe |
| Pluvial | `ÁREA (ha)`, `C`, `Q SANIT. (L/s)`, `VÍA (P/V)`, `Ø IMPUESTO (mm)` | como hoy | | saliente | existen |
| | `n MANNING` | `n` | numero | saliente | **nueva** |
| | `L ESCURR. (m)` | `Lesc` | numero | saliente | **nueva** |
| | `S ESCURR. (m/m)` | `Sesc` | numero | saliente | **nueva** |
| Aducción | ninguna | | | | |

**Qué significa cada «Se aplica a»:**

- **punto:** el valor es del nudo o de la cámara.
- **saliente:** el valor es del único tramo que sale del punto. Hoy esa lista está fija en `camposSalientes`; cámbiala por esta declaración. El error de un valor inválido solo se informa si el punto tiene tramo saliente, como hoy.
- **entrantes:** el valor se aplica a **todos** los tramos que llegan al punto (ANT. 1–4 → PUNTO). El error de un valor inválido se informa siempre, con su fila.

**Columnas nuevas de la red de distribución.** El motor ya las admite: `red.js` lee `t.material` y `t.C` por tramo.

- `aRed` agrega `material` y `C` a cada tramo que llega al punto. Si la celda está vacía, no pone la clave, así el motor usa el material y el C de la pantalla.
- **MATERIAL** acepta, sin tildes ni mayúsculas, el id o el nombre de `MATERIALES` (`tuberias.js`) y estos alias: `PVC`; `PEAD`, `HDPE`, `PE` → `pead`; `FG`, `FOGO`, `ACERO GALVANIZADO`, `HG` → `aceroGalv`; `ACERO` → `aceroRev`; `AC`, `ASBESTO` → `asbesto`; `HF`, `FFD`, `HIERRO FUNDIDO` → `hfNuevo`; `HD`, `HIERRO DUCTIL` → `hfDuctil`.
- Un material desconocido es error: «Fila N: MATERIAL desconocido (xx). Usa: PVC, PEAD, FG, …».

**Columnas nuevas del pluvial.** El motor ya las admite: `pluvial.js` usa `t.n ?? d.n` y `tiempoEntrada({ ...d.escurrimiento, ...t.escurrimiento, C })`.

- `aPluvial` pasa `n` al tramo.
- `Lesc` y `Sesc` van como `escurrimiento: { L, S }` solo con las claves que tengan valor. Una clave con `undefined` pisaría el valor general de la pantalla en el spread. Sin ninguna de las dos, no pongas `escurrimiento`.

No cambies ningún motor de cálculo (`red.js`, `sanitario.js`, `pluvial.js`, `aduccion.js`, `colector.js`) ni sus criterios. Los valores por defecto siguen viniendo de la pantalla.

## 2. Lectura por encabezados

Agrega en `tablaPuntos.js` `ordenarColumnas(filas, tipo)` → `{ filas, errores, avisos }`. Lo usan el pegado, el portapapeles y la importación de archivos, antes de `leerTablaPuntos`.

**Cuándo hay encabezado.** La primera fila no vacía es encabezado si se cumplen las dos condiciones:

- al menos 2 de sus celdas se reconocen como columnas;
- ninguna de las celdas reconocidas como NORTE, ESTE o Z es numérica.

**Con encabezado:**

- cada columna se ubica por su nombre, en cualquier orden;
- las filas se devuelven en el orden canónico de la tabla: BASE + extras del tipo;
- las columnas que faltan quedan vacías.

**Sin encabezado:** orden posicional, como hoy.

**Normalización del nombre:** quita tildes, pasa a mayúsculas, quita lo que esté entre paréntesis, cambia todo lo que no sea letra o dígito por espacio y colapsa los espacios. Excepción: en `n MANNING` la `n` se compara sin distinguir mayúsculas.

**Sinónimos** (después de normalizar):

| Columna | Acepta |
|---|---|
| PUNTO | `PUNTO`, `PTO`, `ID`, `NRO`, `NUM`, `NUMERO`, `NUMERO DE PUNTO`, `NUDO`, `CAMARA`, `POZO` |
| NORTE | `NORTE`, `Y`, `COORD N`, `COORDENADA NORTE`, `NORTH`, `NORTHING` |
| ESTE | `ESTE`, `X`, `COORD E`, `COORDENADA ESTE`, `EAST`, `EASTING` |
| Z | `Z`, `COTA`, `ELEV`, `ELEVACION`, `COTA TERRENO`, `ALTURA` |
| DESCRIPCIÓN | `DESCRIPCION`, `DESC`, `DESCRIP`, `DETALLE`, `NOMBRE` |
| ANT. k (k = 1–4) | `ANT k`, `ANTk`, `ANTERIOR k`, `PUNTO ANTERIOR k`, `PTO ANT k`. Además `ANT` y `ANTERIOR` sin número → ANT. 1 |
| extras | la etiqueta normalizada. Además: `DEMANDA`, `Q NUDO` → demanda; `DESCARGA`, `Q DESCARGA` → descarga; `VIA` → via; `O IMPUESTO`, `DIAMETRO`, `DIAMETRO IMPUESTO`, `D` → diametro; `AREA` → area_ha; `C` → C, tanto de escorrentía en pluvial como de Hazen-Williams en red; `CHW`, `C HW`, `C HAZEN` → C en red; `Q SANIT`, `Q SANITARIO`, `QSANIT` → Qsanitario; `N`, `MANNING`, `N MANNING` → n; `L ESCURR`, `L ESC`, `LONGITUD ESCURRIMIENTO` → Lesc; `S ESCURR`, `S ESC`, `PENDIENTE ESCURRIMIENTO` → Sesc |

`N` solo es sinónimo en pluvial (n de Manning). No lo uses para NORTE ni para PUNTO.

**Errores y avisos de esta lectura:**

- falta PUNTO, NORTE, ESTE o Z → error «Falta la columna NORTE.»;
- dos encabezados en la misma columna canónica → error «Columna repetida: NORTE (columnas B y F).», con letras de columna de Excel;
- columna no reconocida → aviso «Se ignora la columna OBSERVACION.».

**Contenido pegado o CSV:**

- quita el BOM UTF-8;
- omite una primera línea `sep=;` o `sep=,` (la escribe Excel a veces).

`filasPegadas` ya detecta el separador; mantenlo.

`leerTablaPuntos` sigue aceptando filas en orden canónico. Las pantallas no cambian su forma de llamarlo.

## 3. Archivos Excel (`calc/xlsx.js`, puro, con `fflate`)

### `leerXlsx(bytes)` → `{ filas, hoja, avisos }`

- **Hoja:** usa la llamada `PUNTOS`, sin distinguir mayúsculas; si no existe, la primera hoja del libro. Respeta el orden de `xl/workbook.xml` y sus relaciones, no el nombre del archivo `sheetN.xml`.
- **Celdas:**
  - texto compartido (`t="s"`, incluso con texto enriquecido `<r><t>`);
  - texto en línea (`t="inlineStr"`) y `t="str"`;
  - números (sin `t` o `t="n"`);
  - booleanos;
  - fórmulas con valor en caché, usando el `<v>`;
  - entidades XML (`&amp;`, `&lt;`, `&#209;`…).
- **Posición:** ubica cada celda por su referencia (`C7`), porque Excel omite las celdas vacías. Si falta la referencia, la celda va a continuación de la anterior.
- **Números:** devuélvelos como texto con punto decimal y sin notación exponencial para coordenadas (`8175000.25`, no `8.17500025E6`). Redondea a 10 decimales significativos para quitar ruido binario (`0.30000000000000004` → `0.3`).
- **Fechas:** no hace falta tratarlas. Una celda de fecha llega como número.
- **Fórmula sin valor en caché:** devuelve vacío y un aviso «La celda D2 tiene una fórmula sin valor calculado: abre y guarda el archivo en Excel.».
- **Robustez:** no uses `DOMParser`, que no existe en React Native. Basta un lector de XML por expresiones regulares acotado a estas etiquetas. Ignora estilos, comentarios y otras hojas.
- **Archivo inválido:** si no es un zip o no es un libro de Excel, lanza «El archivo no es un libro de Excel (.xlsx). Si es .xls, guárdalo como .xlsx o CSV.».

### `escribirXlsx(hojas)` → `Uint8Array`

Con `hojas = [{ nombre, filas, anchos, congelarFila1, validaciones }]`, escribe un `.xlsx` mínimo y válido:

- `[Content_Types].xml`, `_rels/.rels`, `xl/workbook.xml`, `xl/_rels/workbook.xml.rels`, `xl/styles.xml` y una `xl/worksheets/sheetN.xml` por hoja;
- texto como `inlineStr` y números como celdas numéricas;
- estilo de encabezado en negrita con relleno gris claro y borde fino;
- ancho de columnas;
- fila 1 inmovilizada (`<pane ySplit="1" topLeftCell="A2" state="frozen"/>`);
- `dataValidation` de lista donde se pida.

Debe abrirse en Excel y LibreOffice sin aviso de reparación.

## 4. Plantillas (`calc/plantillas.js`)

Mueve aquí `EJEMPLOS`, que hoy está en `ui/TablaPuntos.js`. La pantalla y las plantillas deben usar el mismo ejemplo.

- **Red:** el ejemplo agrega `MATERIAL` y `C H-W` en al menos un punto, por ejemplo un tramo de PEAD.
- **Pluvial:** el ejemplo agrega `n MANNING` en al menos un tramo.

**`plantillaXlsx(tipo)`** devuelve un libro con 3 hojas, en este orden:

1. **`PUNTOS`:** solo la fila de encabezados (BASE + extras del tipo, etiquetas exactas del §1), vacía para llenar.
   - Fila 1 inmovilizada y anchos legibles.
   - Lista desplegable `"P,V"` en VÍA (P/V) y `"PVC,PEAD,FG,ACERO,AC,HF,HD"` en MATERIAL, desde la fila 2 hasta la 1000.
2. **`EJEMPLO`:** los mismos encabezados y el ejemplo del tipo. NORTE, ESTE, Z y las extras numéricas van como **celdas numéricas**, no como texto.
3. **`INSTRUCCIONES`:** una fila por columna con COLUMNA, UNIDAD, OBLIGATORIA (Sí/No), SE APLICA A (punto, tramo que sale, tramos que llegan) y DESCRIPCIÓN. Después, en filas aparte:
   - **cómo importar:** «Llena la hoja PUNTOS, guarda como .xlsx o CSV y usa Importar archivo; o copia las filas y usa Pegar del portapapeles. Puedes cambiar el orden de las columnas o borrar las opcionales: se leen por su encabezado.»;
   - **cómo se arman los tramos:** ANT. 1–4 en el sentido del flujo; en la red de agua, es reservorio el punto cuya DESCRIPCIÓN empieza con «Reservorio» o «Tanque», o es «R»;
   - **los datos que no van en la planilla y se ingresan en la pantalla**, con sus nombres de campo actuales. Por ejemplo, para la red: población de diseño, caudal de diseño, material y C generales; para el pluvial: estación IDF, período de retorno, factor climático, n general y escurrimiento general.
   - Las descripciones citan la fuente que ya usa la pantalla para cada valor por defecto, por ejemplo «C de MATERIALES (tuberias.js)» o «n general de la pantalla». No inventes normas ni valores.

**`plantillaCsv(tipo)`** devuelve el texto de la hoja PUNTOS:

- BOM UTF-8, separador `;` y salto `\r\n`;
- solo encabezados;
- sin línea `sep=`.

**`tablaCsv`** (Exportar CSV) también empieza con BOM, para que Excel lea las tildes.

## 5. Interfaz (`ui/TablaPuntos.js` y `data/archivos.js`)

**`data/archivos.js`:**

- `escribirBytes(nombre, bytes)` → uri, con `File` de `expo-file-system`, en `Paths.cache`, igual que `escribirTexto` de canal;
- `leerBytes(uri)`.

No modifiques `apps/frava-canal`.

**Botones bajo la tabla:**

| Botón | Qué hace |
|---|---|
| Agregar punto | como hoy |
| Copiar tabla | Copia encabezados + filas separados por tabulación, con coma decimal en las columnas numéricas, con `Clipboard.setStringAsync`. Mensaje «Tabla copiada: pégala en Excel». Deshabilitado sin filas. |
| Pegar del portapapeles | Lee el portapapeles y abre la vista previa (abajo). |
| Importar archivo | `DocumentPicker.getDocumentAsync` con `copyToCacheDirectory: true` y tipos `.xlsx`, `.csv` y texto. Un `.xlsx` (por extensión o por la firma zip `PK`) va por `leerXlsx`; un CSV o texto, por el pegado. Luego abre la vista previa. |
| Descargar plantilla Excel | Escribe `plantilla-<tipo>.xlsx` y lo comparte con el tipo MIME de xlsx. |
| Descargar plantilla CSV | Igual, con `plantilla-<tipo>.csv`. |
| Exportar CSV | como hoy |
| Ejemplo | como hoy |

Las tres descargas pasan por `pedirDescarga(accion, 'plantilla-xlsx-<tipo>' / 'plantilla-csv-<tipo>' / como hoy)`, igual que Exportar CSV.

Agrupa los botones en dos filas: «Datos» (agregar, copiar, pegar, importar, ejemplo) y «Archivos» (plantillas, exportar).

**Vista previa de importación.** Reemplaza el cuadro de pegado actual. Muestra:

- el origen (por ejemplo «Archivo obra.xlsx · hoja PUNTOS» o «Portapapeles»);
- «N filas leídas»;
- los errores y avisos de `ordenarColumnas`, y los avisos de `leerXlsx`;
- las primeras 5 filas ya ordenadas en columnas canónicas;
- los botones «Reemplazar filas», «Agregar filas» y «Cancelar».

Mantén el cuadro de texto multilínea como alternativa «Pegar texto», dentro de la misma vista previa, para equipos sin portapapeles. Si hay errores de columnas (faltan obligatorias o hay repetidas), deshabilita Reemplazar y Agregar.

**Ayuda bajo la tabla.** Agrega: «Descarga la plantilla, llénala en Excel y vuelve con Importar archivo. Las columnas se reconocen por su encabezado.»

**Pantallas `Red.js` y `Pluvial.js`.** Solo cambian lo necesario para que las columnas nuevas lleguen al motor. Por ejemplo, Red ya pasa `red.tramos` y Pluvial `red.tramos`, así que puede no hacer falta tocarlas. No cambies los campos generales ni los textos de ayuda existentes. Si una etiqueta general dice que el material o el C se aplican a toda la red, agrega «salvo los tramos con MATERIAL o C en la tabla».

## 6. Herramienta y pruebas

**`tools/plantillas_agua.js`:** escribe en `tools/salida/plantillas/` `plantilla-<tipo>.xlsx` y `plantilla-<tipo>.csv` para los 4 tipos. `tools/validar_plantillas.py` las revisa; no lo modifiques.

**`test/plantillas.test.js`:**

1. **Ida y vuelta.** Para cada tipo, `leerXlsx(plantillaXlsx(tipo))` lee la hoja PUNTOS: una fila de encabezados igual a BASE + extras. La hoja EJEMPLO, leída con una función de prueba que pida esa hoja, pasada por `ordenarColumnas` y `leerTablaPuntos`, da los mismos puntos y tramos que `EJEMPLOS[tipo]` cargado directo, sin errores.
2. **`test/fixtures/pluvial_excel.xlsx`** (guardado por LibreOffice, con texto compartido y fórmula con caché) y **`pluvial_inline.xlsx`** (texto en línea):
   - usa la hoja `PUNTOS` aunque no sea la primera;
   - reconoce `Este, Norte, Punto, Cota, Descripcion, Anterior 1, Area (ha), C, n Manning` en ese orden desordenado;
   - avisa «Se ignora la columna OBSERVACION.»;
   - `aPluvial` da los tramos C1-C2, C2-C3 y C3-C4 de L = 80 m, con área 0,30 / 0,25 / 0,20 ha, C 0,60 / 0,55 / 0,60 y n 0,013 / sin n / 0,015;
   - Z de C1 = 3802,4 viene de la fórmula con caché;
   - las dos versiones dan el mismo resultado.
3. **`ordenarColumnas`:**
   - columnas desordenadas;
   - sinónimos de cada columna base;
   - falta NORTE → error;
   - NORTE repetida → error con letras de columna;
   - sin encabezado → posicional;
   - una primera fila de datos numéricos no se toma por encabezado;
   - BOM y línea `sep=;`.
4. **Red:**
   - MATERIAL `HDPE` y `C H-W 150` en el punto C llegan a todos los tramos que entran en C, y no a los demás;
   - el resultado de `calcularRed` con esos tramos es igual al de una red armada con `leerRed` en texto con el mismo material y C por tramo;
   - MATERIAL desconocido → error con fila y lista.
5. **Pluvial:** `L ESCURR.` sin `S ESCURR.` conserva la S general en `tiempoEntrada`. Comprueba que el tc de entrada coincide con el calculado a mano con L de la tabla y S general.
6. **`leerXlsx`:**
   - un zip que no es Excel → error del §3;
   - un número `8175000.25` sale como `'8175000.25'`;
   - `0.1+0.2` sale como `'0.3'`.
7. **CSV:** `plantillaCsv` y `tablaCsv` empiezan con BOM; `pegarFilas` de un CSV con BOM lee bien el primer encabezado.

Las pruebas de 080 y anteriores siguen pasando sin relajar aserciones. Actualízalas solo donde la forma de `EXTRAS` cambie de 2 a 3 elementos.

## Fuera de alcance

- Cambios en motores, criterios, memorias o láminas.
- Columnas nuevas en sanitario y aducción. Sus motores no admiten hoy datos por tramo adicionales; si crees que hacen falta (por ejemplo n por tramo o profundidad mínima por cámara), anótalo en el PR.
- Leer `.xls` (Excel 97–2003), `.ods` o varias hojas a la vez.
- Datos generales de diseño (población, IDF, etc.) dentro de la planilla: siguen en la pantalla y se listan en INSTRUCCIONES.
- Tocar `apps/frava-canal`, `.github/`, `tools/validar_plantillas.py` o los fixtures.
