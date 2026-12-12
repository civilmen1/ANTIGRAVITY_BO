# 083 · FRAVA Agua: planilla SewerCAD/StormCAD para verificar el diseño (Cuadro 1 NB 688 y Reglamento pluvial 2010)
Agente: codex
Archivos: apps/frava-agua/src/calc/xlsx.js, apps/frava-agua/src/draw/exportaciones.js, apps/frava-agua/src/ui/Exportaciones.js, apps/frava-agua/tools/exportaciones_agua.js, apps/frava-agua/test/exportaciones.test.js
Depende de: 082 (integrada).

Pruebas: `codex/tareas/083.pruebas.sh`

## Pedido del usuario

> «La planilla SewerCAD para verificar el diseño.»

El Excel de la 082 lleva la red diseñada: diámetros y soleras. Ahora tiene que servir para **verificar** ese diseño en SewerCAD (sanitario) o StormCAD/SewerCAD (pluvial). Para eso:

- SewerCAD corre un **análisis** sobre los diámetros y soleras de la app, sin rediseñar;
- recibe exactamente los mismos caudales;
- el ingeniero compara, tramo por tramo, los resultados de SewerCAD con los de la app, que van en la misma planilla.

Fuentes de las columnas: `codex/fuentes/memorias-entrada-salida.md`, Cuadro 1 de la NB 688 (sanitario) y Cuadro 1 del Reglamento de drenaje pluvial 2010.

## 1. Caudales que entran a SewerCAD

**Sanitario.**

- `Sanitary Loads` lleva caudales ya mayorados: QMH con el coeficiente de punta de la app, infiltración, conexiones erradas y descargas concentradas.
- `Load Type` = `Known Flow`, para que SewerCAD **no** aplique otro factor de punta.
- La hoja `Parametros` lo dice: «Las cargas ya incluyen coeficiente de punta, infiltración y conexiones erradas: no asignes Unit Loads ni Extreme Flow Factors».

**Pluvial.** Agrega a `Parametros`:

- la intensidad de cálculo por tramo;
- la curva IDF usada (c, m, n, factor climático) y el período de retorno;
- el tiempo de entrada de cada subcuenca.

Añade a `Catchments` las columnas `Time of Concentration` (min, el tₑ de la app) e `Intensity` (mm/h, la intensidad con la que la app diseñó el tramo). Con ellas, en StormCAD se puede usar el método racional con la misma lluvia; también se pueden cargar como Known Flow.

Agrega además la hoja `Known Flows`, con `Label, Known Flow`: el caudal pluvial local por cámara en L/s, más el Q SANIT. si lo hay. Sirve como alternativa exacta al racional: la suma es igual al Q del último tramo.

## 2. Hoja `Verificacion` (resultados de la app para comparar)

Una fila por tramo, con estas columnas, en este orden y con estos encabezados exactos. Son las del Cuadro 1; donde la app no calcula una magnitud, la celda queda vacía con la nota «no calculado».

**Sanitario.**

| Encabezado | Unidad |
|---|---|
| Tramo | — |
| De | — |
| A | — |
| Longitud | m |
| Q diseño | L/s |
| Cota terreno inicial | m |
| Cota terreno final | m |
| Cota solera inicial | m |
| Cota solera final | m |
| Pendiente | ‰ |
| Diámetro | mm |
| Qll | L/s |
| Vll | m/s |
| Qp/Qll | — |
| Velocidad real | m/s |
| h/D | — |
| Tensión tractiva | Pa |
| Cumple | Sí/No |
| Observación | — |

**Pluvial.** Las mismas, y además, antes de Q diseño:

| Encabezado | Unidad |
|---|---|
| Área propia | ha |
| Área acumulada | ha |
| C | — |
| Te | min |
| Tt | min |
| Intensidad | mm/h |

Y después de Cota solera final:

| Encabezado | Unidad |
|---|---|
| Altura cámara inicial | m |
| Altura cámara final | m |
| Caída | m |

**Valores.**

- Salen del resultado de la app (`r.tramos`, `r.camaras`).
- `Qll` y `Vll` son la sección llena con Manning, con el D, la S y el n del tramo. Calcúlalos con la función que ya usa el colector (`manning` de `colector.js`); no repitas la fórmula.
- `Cumple` reúne las verificaciones que la app ya hace por tramo: y/D, velocidades, τ y pendiente mínima. Pon «No» y el motivo en Observación si alguna falla.

## 3. Hoja `Comparacion`

Una tabla para que el usuario pegue los resultados de SewerCAD y vea las diferencias:

- **Columnas:** `Tramo`, y luego `Q app`, `Q SewerCAD`, `Dif. Q %`, `V app`, `V SewerCAD`, `Dif. V %`, `h/D app`, `h/D SewerCAD`, `Dif. h/D`, `τ app`, `τ SewerCAD`, `Dif. τ %`.
- **Valores:** las columnas «app» van llenas. Las de SewerCAD van vacías, con fondo amarillo claro: es donde se pega.
- **Diferencias:** son **fórmulas de Excel**, por ejemplo `=IF(C2="","",(C2-B2)/B2*100)`. Para eso, `escribirXlsx` debe admitir celdas con fórmula (`<c><f>…</f></c>` sin valor en caché).
  - Excel y LibreOffice recalculan al abrir. Agrega `<calcPr fullCalcOnLoad="1"/>` en `workbook.xml`.
- **Formato condicional:** marca en rojo una diferencia mayor a 5 % en Q y V, mayor a 0,05 en h/D y mayor a 10 % en τ. Son tolerancias de comparación entre programas, no criterios de diseño: dilo así en la nota de la hoja.
- **Nota en la fila 1 de una hoja `Instrucciones`:**
  1. Importa con ModelBuilder.
  2. En Calculation Options elige **Analysis** (no Design), para que SewerCAD respete diámetros y soleras.
  3. Calcula.
  4. Abre la FlexTable de Conduits con Label, Flow, Velocity, Depth/Rise y Tractive Stress.
  5. Cópiala y pégala en `Comparacion` a partir de la columna del tramo correspondiente.

  Para el paso 5, también se puede pegar la FlexTable completa en la hoja `Resultados SewerCAD`. En ese caso `Comparacion` la busca por Label con `INDEX/MATCH`, lo que hace robusto el orden de las filas. Usa esta segunda forma: crea la hoja `Resultados SewerCAD` vacía, con los encabezados `Label, Flow (L/s), Velocity (m/s), Depth/Rise, Tractive Stress (Pa)`, y las fórmulas de `Comparacion` con `IFERROR(INDEX(…;MATCH(…)))`.

## 4. Interfaz

- El botón «SewerCAD (.xlsx)» pasa a «SewerCAD: importar y verificar (.xlsx)».
- La ayuda dice: «Importa en SewerCAD, calcula en modo Analysis y pega la FlexTable de Conduits en la hoja Resultados SewerCAD: la hoja Comparacion muestra las diferencias».

## 5. Pruebas

Claude amplió `tools/validar_exportaciones.py` con las comprobaciones de esta tarea; léelo y no lo modifiques.

En `test/exportaciones.test.js`:

1. Las hojas `Verificacion`, `Comparacion`, `Resultados SewerCAD` e `Instrucciones` existen, con los encabezados exactos.
2. Cada fila de `Verificacion` reproduce `r.tramos` en Q, v, y/D, τ, S, D y soleras.
3. Qll y Vll coinciden con `manning`.
4. `Comparacion` tiene fórmulas `INDEX`/`MATCH` sobre `Resultados SewerCAD` y `workbook.xml` tiene `fullCalcOnLoad`.
5. En sanitario, la suma de Known Flow = `r.Qsalida`. En pluvial, la suma de Known Flows = Q del tramo de salida.
6. Una prueba simula una FlexTable pegada: escribe valores en `Resultados SewerCAD` iguales a los de la app y abre el libro con LibreOffice headless (`soffice --convert-to csv`, si está instalado). Las diferencias de `Comparacion` deben dar 0. Si LibreOffice no está, omite la prueba con un mensaje.

## 6. `resumen.json`

Agrega `pluvial.Qsalida`: el caudal del tramo de salida en L/s, tomado del resultado de la app. El validador lo compara con la suma de `Known Flows`.

## Fuera de alcance

- Cambios en motores, criterios, memorias o láminas.
- Leer archivos de SewerCAD.
- Dependencias nuevas.
