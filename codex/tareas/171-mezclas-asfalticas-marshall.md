# 171 · Mezclas asfálticas en caliente por el método Marshall
Agente: codex
Archivos: apps/frava-mezclas/App.js, apps/frava-mezclas/src/calc/asfalto.js y asfaltoTablas.js (nuevos), apps/frava-mezclas/src/draw/, apps/frava-mezclas/src/ui/, apps/frava-mezclas/test/
Depende de: 169. No depende de la 170 (isovalores), que corre en paralelo: no uses ni crees `isovalores.js`.
Pruebas: `codex/tareas/171.pruebas.sh`

El usuario pide agregar a Mezclas el diseño de mezclas asfálticas. Es una obra nueva, `asfalto`, junto a `diseno` y `catalogo`, que no cambian.

Lee antes: `codex/fuentes/mezclas-asfalticas-marshall.md` (**toda ecuación, tabla y límite sale de ahí**), `codex/ESTANDAR-ENTREGABLES.md`, la app Mezclas completa, `apps/frava-canal/src/draw/desarrolloHidraulico.js` (`grupoPasos`), `apps/frava-agua/src/calc/tablaPuntos.js` y `xlsx.js` (pegar e importar), `apps/frava-mezclas/tools/validar_asfalto.py` y `web/desarrollo.js`.

## 1. Cálculo (`src/calc/asfalto.js`)

`calcularAsfalto(d)` → `{ ok, errores, avisos, notas, resultado }`. Nunca lanza excepciones ni devuelve `NaN`.

Entrada:
- `criterio`: `'ms2'` (por defecto) o `'invias'`. `transito`: `'liviano' | 'medio' | 'pesado'` en ms2; las tres categorías por millones de ejes en invias, con `capa` rodadura, intermedia o base.
- `gb`. Y `gse`, o `rice: { pb, gmm }` del ensayo de peso específico máximo; con `rice`, Gse sale de la ecuación.
- `aridos`: de 1 a 4, `{ nombre, proporcion, gsb, pasa: { abertura en mm: % que pasa } }`. Las proporciones suman 100.
- `briquetas`: `{ pb, aire, agua, sss, estabilidad (kN), flujo (mm) }`, pesos en g. Mínimo 3 contenidos. Con menos de 5 contenidos o de 3 briquetas por contenido, un aviso que cita la fuente.
- Opcionales: `limites` (el usuario reemplaza cualquier límite por el de su pliego; la memoria lo marca «Ingresado»), `huso: { abertura: [mín, máx] }` del pliego, `F`, `area` (m²), `espesor` (cm), `desperdicio` (%).

Resultado, con estos nombres: `gsb`, `gse`, `pba`, `tmn`, `granulometria` (combinada), `inicial: { a, b, c, K, F, pb }`, `golpes`, `limites`, `contenidos: [{ pb, gmb, gmm, va, vma, vfa, vbe, pbe, estabilidad, flujo, … }]` (promedios por contenido; la estabilidad ya corregida por volumen), `pb4`, `diseno: { pb, gmb, gmm, va, vma, vfa, vbe, pbe, estabilidad, flujo, llenanteLigante, densidad }`, `intervalo: [mín, máx]` de Pb que cumple todo, `cumple`, `dosificacion` (por m³ compactado y por tonelada: asfalto y cada árido; y totales si hay área y espesor).

Reglas:
- El volumen de la briqueta se redondea al cm³ entero para entrar en la tabla de corrección.
- Va, VMA y VFA de cada contenido se calculan con el Gmb promedio. Entre contenidos se interpola **linealmente**; nunca se extrapola. `pb4` es el contenido con Va = 4 %; si los ensayos no lo encierran, `pb4` es `null`, `cumple` es falso y un aviso dice hacia qué lado ensayar.
- Si en `pb4` todo cumple, ese es el diseño. Si no, se toma el contenido del `intervalo` más cercano a `pb4` y un aviso dice qué límite obligó a moverlo. Si no hay intervalo, `diseno` da los valores en `pb4`, `cumple` es falso y las observaciones traen la guía de ajuste de la mezcla que corresponda (vacíos bajos o altos, estabilidad baja), sin inventar cantidades.
- VMA mínimo por TMN, interpolado para el Va del diseño entre 3 y 5 %.
- La relación llenante/ligante se informa; fuera de 0.6–1.2 es «Aviso», no incumplimiento (con invias, 0.8–1.2).
- Densidad = Gmb × 1000 kg/m³.
- Errores claros: Gse fuera de (Gsb, …), pesos imposibles, volumen fuera de 406 a 625 cm³, proporciones que no suman 100, granulometría que crece al bajar la abertura, tamices que faltan para a, b y c.

## 2. Pantalla

- La obra `asfalto` entra en el menú en el grupo «Mezclas asfálticas»: «Mezcla asfáltica en caliente · Marshall». `diseno` y `catalogo` siguen en su grupo.
- Abre con el ejemplo de la fuente (sección 8; granulometría de la línea media MDC-19 de la ficha, con 2.36 mm = 41 %), marcado como ejemplo a reemplazar por el laboratorio.
- Las briquetas y las granulometrías se escriben en tabla y también se copian, pegan e importan desde Excel (xlsx o csv), con plantilla descargable, como en Agua y en Pilote.
- Selector de unidades para la prensa: estabilidad en kN, kgf o lbf y flujo en mm o 0.01 pulg. El cálculo y la memoria van en SI.
- Resultados: contenido óptimo destacado, propiedades en el óptimo contra su límite, tabla por contenido, dosificación y veredicto.

## 3. Memoria (contrato de siempre, `documentoHtml`)

«Datos de entrada» con las briquetas tal como se ingresaron; «Método y ecuaciones» con citas (MS-2, 6.ª ed., según UN-06, diapositiva); «Desarrollo numérico» con al menos 40 pasos que `web/desarrollo.js` reproduce: Gsb, Gse, Pba, contenido inicial, y para cada contenido Gmm, Gmb promedio, Va, VMA y VFA; interpolación del óptimo y cada propiedad en él; dosificación. Luego resultados, verificaciones y observaciones. Aclara que los límites son de MS-2 o INVÍAS y que hay que contrastarlos con el pliego del proyecto y la especificación de la ABC.

Sección **«Gráficas de diseño»**, después de «Verificaciones»:
1. Las seis curvas Marshall en función de Pb: densidad, estabilidad, flujo, Va, VMA y VFA. Cada una con los puntos de cada briqueta, el promedio, su límite, la vertical del óptimo y el valor leído con decimales.
2. Barras horizontales con el intervalo de Pb que cumple cada criterio y la franja común.
3. Curva granulométrica con abscisa abertura^0.45, línea de máxima densidad y el huso si se ingresó.
4. Ventana de diseño (Vbe–Va) con sus fronteras, las rectas de Pb constante y el recorrido de los contenidos ensayados.
5. Diagrama de fases de la mezcla en el óptimo (aire, asfalto efectivo, asfalto absorbido, árido), en volumen y en masa.

Todas las gráficas llevan ejes con unidad, decimales fijos por magnitud y texto que no se solapa; se leen impresas en blanco y negro. Ninguna usa dos escalas verticales. Tamaño de letra de 9 o más en el `viewBox`.

Exportación: CSV con los resultados por contenido, el óptimo y la dosificación.

## Pruebas

- `python3 tools/validar_asfalto.py` desde `apps/frava-mezclas`: 0 fallas. No lo modifiques.
- Unitarias: ejemplo de la fuente (Va 7.28, 5.96, 4.69, 3.42, 2.54; pb4 = 4.77), casos sin Va = 4 %, diseño desplazado, importación, unidades y errores.
- Las memorias y el CSV de `diseno` y `catalogo` no cambian.
- `bash codex/tareas/171.pruebas.sh` termina con código 0. Pega su salida. Mira la memoria renderizada y la pantalla a 360 px antes de entregar.

## Fuera de alcance

`src/calc/mezcla.js`, `resistenciaMedia.js`, `tablas.js`, las demás apps, dependencias, `web/`, `tools/validar_*.py`. La vista previa 3D y los mapas de isovalores de Mezclas van en la tarea siguiente.
