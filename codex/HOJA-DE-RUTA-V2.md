# Hoja de ruta — versión 2 de las apps 1 a 7

Pedido del usuario (21-dic-2026): ampliar las siete primeras apps del ranking. Este archivo fija, por app, el alcance
pedido, **qué fuente lo respalda** y **qué falta**. Regla del repositorio: ningún criterio de cálculo, catálogo comercial
ni norma se escribe sin fuente leída (`codex/ROLES.md`, `AGENTS.md`). Lo que falta se pide al usuario; no se inventa.

Cada ampliación sigue el ciclo de siempre: ficha de fuentes → validador independiente (Claude) → tarea (Codex) →
revisión → APK + Expo Go + web, con memorias, láminas y exportaciones según `codex/ESTANDAR-ENTREGABLES.md`.

## Inventario de fuentes (Drive del usuario, sólo lectura)

| Tema | Disponible | Falta |
|------|-----------|-------|
| Hormigón armado | NSR-10 Título C (= ACI 318-08), McCormac 10ª ed. | NB 1225001, CBH-87, ACI 318-19 (texto) |
| Pavimentos | AASHTO 93 flexible y rígido (DAP-03, DAP-04, factores, módulos), método CBR, «Métodos de análisis rígidos» | PCA 1984, Suplemento AASHTO 1998, manual ABC de pavimentos |
| Geotecnia | Fichas ya extraídas en `fuentes/muros-taludes.md`; informes de proyecto | Texto de cimentaciones profundas (Das, Bowles, FHWA), manual teórico de GEO5 |
| Mezclas | Un informe real de dosificación (LABOMAT, PTAR Puchukollo, cemento IP-40, agregados Vilaque) | Tablas de ACI 211.1; método y tablas de la norma boliviana (CBH-87 cap. de dosificación / NB) |
| Viguetas pretensadas | Nada (sólo una tarjeta de contacto de un proveedor) | Catálogo técnico de al menos un fabricante boliviano: tipos, alturas, luces, momentos admisibles, complementos |
| Acero estructural | Catálogo ACESCO (Colombia, lámina colaborante) | Norma de diseño (AISC 360 o NSR-10 Título F) y lista de planchas y perfiles que se venden en Bolivia |
| Madera | Nada | Manual de diseño (Junta del Acuerdo de Cartagena / NSR-10 Título G) y grupos de especies bolivianas |

En Drive hay un instalador de GEO5 compartido por un tercero. No se usa: el motor se escribe desde textos de
geotecnia citables, no desde un programa comercial.

## Por app

### 1. Zapata → «Cimentaciones» (todas las tipologías, con y sin pilotes)
- **Con fuente (se puede hacer):** zapata aislada (hecha), zapata combinada rectangular y cabezal de pilotes como
  elemento de hormigón (NSR-10 C.15, McCormac cap. 12; extracción en curso en `fuentes/v2-hormigon.md`).
- **Sin fuente:** capacidad geotécnica de pilotes (fuste y punta), grupos, asentamientos, losa de cimentación, zapata
  con viga de equilibrio, micropilotes. Falta un texto de cimentaciones.

### 2. Mezclas (norma boliviana comparada con ACI)
- **Bloqueada.** No están las tablas de ACI 211.1 ni el método boliviano. El informe de LABOMAT sirve como **caso de
  contraste** (dosificaciones H-25, H-21, H-12,5 y H-10 por m³), no como método.

### 3. Columna (más secciones; madera y acero armado)
- **Con fuente:** secciones de hormigón adicionales (circular con zuncho o estribos, rectangular con armado en las
  cuatro caras) con NSR-10 C.10.
- **Sin fuente:** columnas de acero de perfiles armados y columnas de madera. Faltan norma de diseño y la lista de
  material disponible en Bolivia.

### 4. Viga (luces hasta 15 m, varias secciones, hormigones H-10 a H-35)
- **Con fuente:** sección T y L (ancho efectivo C.8.12), dos capas de barras, flecha con sección T, apoyo simple y
  voladizo, tabla de alternativas por hormigón y sección, cantidades por metro.
- **Aviso técnico:** la norma declarada no admite hormigón estructural con f'c < 17 MPa. H-10 a H-15 se muestran en
  la tabla como «no admisible como hormigón estructural»; no se diseña con ellos. (Artículo exacto en verificación.)
- **Sin fuente:** vigas pretensadas, postensadas, metálicas y mixtas, que son las soluciones habituales cerca de 15 m.

### 5. Losa (nervada, aligerada con viguetas, maciza, sobre suelo, en voladizo)
- **Con fuente:** losa maciza en una dirección y en voladizo; losa nervada en una dirección vaciada en sitio
  (NSR-10 C.8.13); la de dos direcciones sobre vigas ya está.
- **Con dato del usuario:** losa aligerada con vigueta pretensada. La app la resolverá con una **tabla del fabricante
  que carga el usuario** (altura, separación, luz, carga o momento admisible) hasta tener un catálogo citable.
- **Sin fuente:** losa sobre el terreno (método de diseño), losa nervada en dos direcciones (reticular).

### 6. Muro → motor geotécnico amplio
- **Hecho:** empujes Rankine y Coulomb, muro en voladizo, de gravedad y de gaviones, talud por Bishop.
- **Con fuente parcial:** revisar `fuentes/muros-taludes.md` para ver qué más admite (sismo, nivel freático,
  estratos, sobrecargas).
- **Sin fuente:** pantallas y tablestacas, anclajes, suelo reforzado, asentamientos, capacidad portante por estratos,
  pilotes. Un motor «como GEO5» son más de veinte módulos; se construye módulo a módulo, cada uno con su texto.

### 7. Pavimento (rígido y flexible «con todo»)
- **Hecho:** AASHTO 93 flexible y rígido, tránsito (ESAL), lámina para Civil 3D. Versión 2 (tareas 121 y 122):
  esfuerzos en la losa (Westergaard, Bradbury, fatiga PCA), juntas transversales, pasadores y barras de amarre.
- **Con fuente (se puede hacer):** catálogo Road Note 31 con bases granulares (cartas 1 y 3 de DAP-07); lámina de
  juntas. Ficha: `codex/fuentes/v2-pavimento.md`.
- **Sin fuente:** acero de losas reforzadas con juntas, curvas CBR (sólo un gráfico sin ecuación), separación de
  juntas longitudinales, regla de cuándo exigir pasadores, método PCA de espesores completo, adoquín, recapados.

## Estado al cierre de las tareas 111 a 122

Con app 1.1.0: Viga, Losa, Zapata, Columna (sección circular y refuerzo transversal), Muro (armado del muro en
voladizo) y Pavimento. Pendiente con fuente: láminas de las tipologías nuevas y Road Note 31.

## Orden de trabajo

1. Viga V2 (fuente completa en el repositorio).
2. Losa V2: una dirección, voladizo y nervada vaciada en sitio.
3. Cimentaciones V2: zapata combinada y cabezal de pilotes (parte de hormigón).
4. Pavimento V2 y columna V2 (hormigón).
5. Lo demás, a medida que el usuario suba las fuentes que faltan.

## Qué debe subir el usuario a Drive

1. ACI 211.1 (tablas) y la norma boliviana de hormigón que se quiera comparar (CBH-87 o NB 1225001).
2. Catálogo técnico de viguetas pretensadas de un fabricante boliviano.
3. Norma de acero (AISC 360 o equivalente) y lista de planchas y perfiles disponibles en Bolivia.
4. Manual de diseño en madera y grupos de especies.
5. Un texto de cimentaciones con pilotes y, si se quiere seguir a GEO5, su manual teórico en PDF.
6. Guía PCA o el manual de pavimentos que exija el contratante.

## Estado al cierre de las tareas 123 a 128 (láminas de la versión 2)

Todas las tipologías de la versión 2 que tienen fuente ya entregan lámina A3, DXF y planilla, además de la memoria:

| Tarea | App | Lámina |
|---|---|---|
| 123 | Muro | Armado del muro en voladizo |
| 124 | Columna | Columna circular con espiral o estribos |
| 125 | Viga | Viga T, L y con dos capas de acero |
| 126 | Losa | Losa en una dirección y losa nervada |
| 127 | Zapata | Zapata combinada y cabezal de pilotes |
| 128 | Pavimento | Juntas, pasadores y barras de amarre |

La etiqueta interna «factorPnMax» de Columna se corrigió en la tarea 130.

Los flujos de APK tienen caché de Gradle (`~/.gradle`), porque el portal de plugins falló tres veces el mismo día.

## Estado al 22 de diciembre de 2026: fuentes nuevas y tareas 129 a 137

El usuario entregó seis archivos de referencias. Con ellos y con documentos leídos por Claude se desbloqueó lo siguiente. **Esta tabla manda sobre las
secciones de arriba**, que quedan como historia.

| Tema | Ficha en `codex/fuentes/` | Tarea | Estado |
|---|---|---|---|
| Viguetas pretensadas de Bolivia: motor | (tarea 131) | 131 | Integrada |
| Viguetas: memoria, lámina, DXF y materiales | (tarea 132) | 132 | Integrada |
| Mezclas: ACI 211, APNB 1225001 y CBH-87 | `mezclas-tablas.md` | 133 | Integrada |
| Columnas de acero armadas y de madera | `columnas-acero-madera.md` | 134 | Integrada |
| Capacidad del pilote y del grupo | `pilotes-capacidad.md` | 135 | Integrada |
| Rígido por PCA 1984 con espectro de ejes | `pca84.md` | 136 | Integrada |
| Láminas, DXF y materiales de columnas de acero y madera | `columnas-acero-madera.md` | 138 | Integrada |
| Lámina, DXF y materiales del pilote y del grupo | `pilotes-capacidad.md` | 139 | Integrada |
| Pisos industriales con macrofibra (TR34) | `pisos-fibra-tr34.md` | 137 | Integrada |

Después: web de Mezclas y de las funciones nuevas (Antigravity).

**Sin fuente todavía:** asentamiento y carga lateral de pilotes, pantallas y anclajes, vigas pretensadas de gran luz, losa reticular en dos direcciones,
flexocompresión en madera, fórmula de CBR a k, losas cortas por elementos finitos, estabilización de subrasantes.
