# 086 · FRAVA Agua: memorias alineadas con los Cuadros 1 oficiales y área tributaria opcional en sanitario
Agente: codex
Archivos: apps/frava-agua/src/calc/sanitario.js, apps/frava-agua/src/calc/tablaPuntos.js, apps/frava-agua/src/calc/plantillas.js, apps/frava-agua/src/draw/documentoAgua.js, apps/frava-agua/src/draw/memoriaSanitario.js, apps/frava-agua/src/draw/memoriaPluvial.js, apps/frava-agua/src/draw/memoriaRed.js, apps/frava-agua/src/draw/memoriaAduccion.js, apps/frava-agua/src/ui/pantallas/Sanitario.js, apps/frava-agua/src/ui/pantallas/Pluvial.js, apps/frava-agua/src/ui/pantallas/Red.js, apps/frava-agua/src/ui/pantallas/Aduccion.js, apps/frava-agua/tools/memorias_agua.js (nuevo), apps/frava-agua/test/memorias.test.js (nuevo), apps/frava-agua/test/sanitario.test.js, apps/frava-agua/test/plantillas.test.js, apps/frava-agua/test/tablaPuntos.test.js
Depende de: 080–085 (integradas).

Pruebas: `codex/tareas/086.pruebas.sh`

## Pedido del usuario

> «Ahora alinea las memorias de cálculo con los Cuadros 1 oficiales.»

El usuario eligió la opción de **área tributaria opcional** en sanitario. Esto cambia el motor de cálculo, con fuente en NB 688.

## Fuente

Lee primero `codex/fuentes/memorias-entrada-salida.md`. Ahí están verificadas, en los PDF oficiales, las columnas de los dos Cuadros 1:

- NB 688 Reglamento (2007), Cuadro 1 sanitario: p. 29, pág. PDF 159. El reparto por área tributaria está en la p. 27: los caudales «pueden ser obtenidos» por área.
- Reglamento técnico de diseño de sistemas de drenaje pluvial urbano (2010), Cuadro 1 pluvial: p. 150. El Anexo B.2 exige describir los datos de entrada y de salida.
- NB 689, criterios de la red: §2.9 y §2.10.

Lo que falta en cada memoria está en la tabla final de ese archivo.

## 1. Sección «Datos de entrada» en todas las memorias

Afecta a sanitario, pluvial, red y aducción.

- **Posición:** va como **primera sección** (`<h2>`), antes de cualquier resultado.
- **Tabla de puntos:** la tabla tal como se ingresó, con los encabezados de `encabezadosTabla(EXTRAS[tipo])` en el mismo orden. Empieza con `PUNTO, NORTE (m), ESTE (m), Z (m), DESCRIPCIÓN, ANT. 1…4` y sigue con las columnas extra. Las celdas vacías van como «—».
- **Tabla «Datos generales»:** con las columnas `Dato | Valor | Unidad | Origen`. Origen dice «Ingresado» o «Por defecto · <cita>». La cita es la misma que ya usa la trazabilidad, por ejemplo `CITAS` de `sanitario.js`.
- **Código compartido:** escribe una sola función en `documentoAgua.js`, por ejemplo `seccionEntrada({ tabla, generales })`. No dupliques HTML de tablas: si hay varias funciones `tabla()` locales en las memorias que tocas, reúnelas en `documentoAgua.js`.
- **Firma de las memorias:** pasan a `memoriaXHtml(r, meta, entrada)`. El nuevo parámetro es `entrada = { tabla: { encabezados, filas }, generales }`, y las pantallas lo arman con lo que ya tienen en memoria (`d.filas` y los datos de la pantalla). Si `entrada` falta, la sección dice «Sin datos de entrada» y la memoria se genera igual, para no romper a quien la llame sin él.

## 2. Sanitario: área tributaria opcional (cambio de motor)

**Entrada.**

- Agrega a `EXTRAS.sanitario`, **al final**, `['area_ha', 'ÁREA (ha)', saliente]`. Al final, para que los datos pegados por posición sigan valiendo.
- Sinónimos: `AREA`, `AREA TRIBUTARIA`, `A (ha)`, `A HA`.
- `aSanitario` pasa `area_ha` al tramo saliente, igual que pluvial.
- La plantilla y el ejemplo de sanitario llevan la columna. El ejemplo la deja en blanco, que es el reparto por longitud.

**Modo de reparto** en `calcularSanitario`:

- todos los tramos con `area_ha > 0` → `modo = 'area'`;
- ninguno con área → `modo = 'longitud'`, que es el actual;
- algunos sí y otros no → error «Ingresa ÁREA (ha) en todos los tramos o en ninguno. Faltan: …» con los ids que faltan;
- un área negativa o no numérica es error.

**Caudales por tramo.** Son las columnas del Cuadro 1. La fórmula de cada total no cambia: QMH, Qinf, QCE y QDT siguen como hoy.

| Campo | Modo área | Modo longitud |
|---|---|---|
| `Apropia`, `Aacum` | ha | `null` |
| `qu` | QMH / ΣA (L/s·ha) | QMH / L total (L/s·m) |
| `Qdom` propio | qu·A | qu·L |
| `QCE` propio | CE·Qdom propio | CE·Qdom propio |
| `Qinf` propio | qinf·L del tramo | qinf·L del tramo |
| Descargas sin cámara (`d.QDC`) | repartidas por área | repartidas por longitud |
| Descargas en cámara | se suman en su cámara, como hoy | se suman en su cámara, como hoy |

- Los acumulados se suman hacia aguas abajo, igual que `Q`.
- `Qmax = Qdom acum + QCE acum + Qinf acum + descargas acumuladas`, y **es igual al `Q` del tramo**. Ese `Q` es el que dimensiona.
- **Regresión:** en modo longitud el `Q` de cada tramo y los diámetros son idénticos a los de hoy. Las pruebas de `sanitario.test.js` siguen pasando sin tocar sus valores esperados.
- **Invariante:** si `area_ha` de cada tramo es proporcional a su L, el modo área da los mismos `Q` que el modo longitud, con un error menor a 1e-9 L/s. Agrégalo como prueba.
- **Tramos:** cada tramo expone, además de lo actual, `Qll` (L/s), `Vll` (m/s), `QpQll = Q/Qll`, `terrenoA` y `terrenoB`. Usa los resultados de Manning que ya calcula `dimensionar` (`colector.js` devuelve `Qll` y `Vll`); no recalcules la hidráulica.
- La trazabilidad dice qué modo se usó, con la cita NB 688 Reglamento p. 27 para el modo área. Para el modo longitud se mantiene la cita actual de `CITAS.reparto`.

## 3. Cuadro 1 en las memorias

**Sanitario.** Reemplaza las tablas «Caudales por tramo» y «Tramos» actuales por una tabla con estas 26 columnas, con este texto exacto de encabezado y en este orden:

`De | A | Tramo | A propia (ha) | A acum. (ha) | qu (L/s·ha)` o `qu (L/s·m)` según el modo ` | Q dom. propio (L/s) | Q dom. acum. (L/s) | Q CE propio (L/s) | Q CE acum. (L/s) | Q inf. propio (L/s) | Q inf. acum. (L/s) | Qmáx (L/s) | Terreno inicial (m) | Terreno final (m) | Solera inicial (m) | Solera final (m) | L (m) | S (‰) | D (mm) | Qll (L/s) | Vll (m/s) | Qp/Qll | Vp (m/s) | h/D | τ (Pa)`

- En modo longitud, las dos columnas de área van con «—».
- Pon una nota bajo el cuadro: «Qmáx incluye las descargas concentradas acumuladas.»
- La tabla de caudales globales (QMD, QMH, …) y la de cámaras se quedan.
- Formatos: caudales con 3 decimales, cotas con 3, L con 2, S con 3, h/D y Qp/Qll con 3, τ con 3 y velocidades con 2.

**Pluvial.** Reemplaza las tablas de aportes y de tramos por una con estas 26 columnas:

`De | A | Tramo | A propia (ha) | A acum. (ha) | Te (min) | Tt (min) | I (mm/h) | C | Qmáx (L/s) | Terreno inicial (m) | Terreno final (m) | Solera inicial (m) | Solera final (m) | Altura cámara inicial (m) | Altura cámara final (m) | Caída (m) | L (m) | S (‰) | D (mm) | Qll (L/s) | Vll (m/s) | Qp/Qll | Vp (m/s) | h/D | τ (Pa)`

- Altura de cámara = terreno − solera en cada extremo.
- Caída = el desnivel en la cámara final que ya calcula la app.
- C = el C ponderado acumulado que usa el caudal.
- Si te falta un dato que el motor ya calcula, lo expones en el resultado del tramo sin cambiar el cálculo. Si no lo calcula, escribe «—» y dilo en el PR.

**Red.** Agrega una columna final `Verificación` a la tabla de nudos y a la de tramos, con los criterios que ya aplica `red.js`:

- **Nudos.** Se omite el reservorio.
  - «No cumple» si la presión es menor que `presionMin` o la estática supera 70 m.c.a.;
  - «Observación» si la estática supera 50 m.c.a.;
  - «Cumple» en los demás casos.
- **Tramos:**
  - «No cumple» si v > 2,00 m/s;
  - «Observación» si v < 0,30 m/s;
  - «Cumple» en los demás casos.
- **Mallas:** la tabla de cierres agrega la columna «Cumple (≤ 0,10 m y ≤ 0,10 L/s)».

**Aducción.** Solo la sección de entrada.

## 4. Salida para el validador: `tools/memorias_agua.js`

Escribe en `tools/salida/memorias/` los archivos:

- `sanitario-longitud.html` y `sanitario-area.html`: la misma red de `casos_agua.js`; el caso por área usa `area_ha = 0,001 × L` en cada tramo;
- `pluvial.html`, `red.html` y `aduccion.html`, con los casos de `casos_agua.js`;
- `resumen.json`, con los datos tomados del resultado de la app:

```json
{
  "sanitario-longitud": { "puntos": [ids], "QDT": r.caudales.QDT, "tramoSalida": "<id>", "sumaA": null },
  "sanitario-area":     { "puntos": [ids], "QDT": …, "tramoSalida": "<id>", "sumaA": ΣA },
  "pluvial":  { "puntos": [ids] },
  "red":      { "puntos": [ids], "presionMin": r.presionMin },
  "aduccion": { "puntos": [ids] }
}
```

`tramoSalida` es el tramo que llega a la descarga final.

`tools/validar_memorias.py` es de Claude: léelo y no lo modifiques. Tiene que terminar con `0 fallas`. `tools/validar_plantillas.py`, también de Claude, ya espera `ÁREA (ha)` al final de los encabezados de sanitario.

## 5. Pruebas (`test/memorias.test.js` y las que se ajustan)

1. Modo longitud: los mismos `Q` y `D` por tramo que antes de la tarea. Compara contra los valores fijos de la prueba actual.
2. Invariante área ∝ L: los mismos `Q` que en modo longitud.
3. Modo área con áreas desiguales: Σ `Qdom` propio = QMH y `Qmax` del tramo de salida = QDT.
4. Áreas parciales dan un error con los ids que faltan.
5. Cada memoria tiene «Datos de entrada» como primera sección, la tabla de puntos y la columna «Origen».
6. Los encabezados del Cuadro 1 sanitario y pluvial son exactamente los de la sección 3.
7. La importación de plantillas (081) acepta la columna ÁREA y sus sinónimos.

## Fuera de alcance

- `src/draw/exportaciones.js` y `plant3d.js`: las hojas SewerCAD no cambian, salvo que el modo área haga fallar `validar_exportaciones.py`; en ese caso, dilo en el PR.
- Captación, tanque, rompe presión y población.
- Cambios en criterios: velocidades, tirantes, tensión tractiva, presiones, infiltración y retorno.
- La interfaz de FRAVA Canal y `src/draw/` compartido con Canal, salvo `documentoAgua.js`.
