# Diez planillas listas para saltar a 2026

**Resumen.** Las diez planillas que más se repiten en los blogs hispanos y que más pesan en una consultora boliviana son, en orden: (1) zapata aislada y combinada, (2) diseño de mezclas ACI 211, (3) columna con diagrama de interacción, (4) viga a flexión y corte, (5) losa en dos direcciones, (6) muro de contención, gaviones y taludes, (7) pavimento AASHTO 93, (8) alcantarilla cajón y cunetas, (9) agua potable por gravedad y alcantarillado, y (10) canales de riego y socavación. Casi todas circulan en versiones de 2010 a 2017 basadas en ACI 318-05/08/11, ACI 211.1-91, AASHTO LRFD 2007 o AASHTO 93. La única actualización clara de 2026 es la planilla de mezclas ACI 211.1-22 de Civil Excel ([Civil Excel](https://www.civilexcel.com/2026/07/diseno-mezclas-aci-211-1-22-excel.html)). Llevarlas a nivel 2026 exige dos cosas. La primera es cambiar de norma: ACI 318-19, con 318-25 como aclaración; ACI PRC-211.1-22; AASHTO LRFD 10.ª ed.; HEC-22 4.ª ed.; HY-8 8.x; EPANET 2.3 y SWMM 5.2. La segunda es cambiar de arquitectura: Excel queda solo como hoja de datos, Python hace el cálculo citando cláusulas, y la misma corrida produce la memoria y una lámina DXF R2010 con layout, ventana a escala bloqueada y cajetín con atributos, más DWG vía ODA. Esa cadena ya existe en el repositorio como prototipo de zapata aislada (ACI 318-19, A3 a 1:25) y es la implementación de referencia para las otras nueve. La principal advertencia es que nadie pudo abrir los sitios ni los archivos: el inventario sale de índices de búsqueda, ninguna planilla se auditó a mano, y varias normas bolivianas (NB 688/689, ediciones de NB 1225001, manual ABC, formato de lámina y cajetín) quedan sin verificar.

## Diez planillas concentran la demanda, y casi todas son anteriores a 2018

### Cómo se eligieron: rúbrica explícita

Ningún blog muestra contadores de descarga en el texto indexado, así que la popularidad no se pudo medir directamente ([notas de inventario; p. ej. Cueva](https://www.cuevadelcivil.com/2010/01/planillas-hojas-de-calculo-hechas-en.html)). La clasificación usa cinco criterios. Los pesos son juicio del redactor:

| Criterio | Peso | Qué mide | Evidencia usada |
|---|---|---|---|
| A. Recurrencia entre sitios | 25 % | Cuántos blogs vuelven a publicar la misma planilla (indicador indirecto de popularidad) | Civil Excel, Cueva, CivilGeeks, IngeCivil, Librería, excel-ingenieria-civil, ingenipra |
| B. Pertinencia para la consultora | 25 % | Uso en estructuras, presas y riego, agua potable, alcantarillado, pavimentos, taludes, carreteras y adaptación climática | Áreas que pidió el cliente |
| C. Brecha normativa | 20 % | Distancia entre la norma que sigue la planilla circulante y la norma de 2026 | Ediciones declaradas en las páginas |
| D. Potencial de integración y de lámina | 20 % | Si existe un software destino con API o archivo abierto, y si el resultado se dibuja de forma natural | Notas de integración (OAPI, .inp, HDF, IFC) |
| E. Verificabilidad | 10 % | Si existe un ejemplo publicado o un programa de referencia para validar | ENERCALC, PennDOT, HY-8, EPANET, ejemplos ACI |

La recurrencia (criterio A) apunta a un núcleo estable. En varios sitios se repiten las mezclas ACI, las vigas, el diagrama de interacción, las zapatas, las losas "Método 3", las escaleras, los pavimentos AASHTO 93, los muros y gaviones, las alcantarillas cajón y el laboratorio de suelos. Dos ejemplos: las mezclas aparecen en seis variantes solo en Civil Excel ([Civil Excel 2013](https://www.civilexcel.com/2013/09/diseno-de-mezcla-metodo-aci-comite-211.html)), y las zapatas en al menos cinco sitios ([IngeCivil 2025](https://www.ingecivil.net/2025/10/22/excel-para-diseno-de-zapata-aislada-calculo-estructural-paso-a-paso/)).

El criterio B cambia el orden frente a un ranking basado solo en popularidad. Escaleras y laboratorio de suelos quedan fuera aunque son populares, porque pesan poco en una consultora de infraestructura. Entran en su lugar dos planillas: la de agua potable y alcantarillado, que reúne las de Hardy Cross y alcantarillado de IngeCivil e ingenipra ([IngeCivil 2019](https://www.ingecivil.net/2019/03/25/planillas-excel-gratis-para-ingenieros-civiles/); [ingenipra](https://ingenipra.blogspot.com/p/planillas-excel.html)), y la de canales de riego y socavación.

Los taludes se agregan como módulo de la planilla de muros. No se encontró ninguna planilla hispana de taludes indexada, y la referencia libre más cercana es PNW-SLOPE, una herramienta Excel/VBA educativa ([ASEE](https://peer.asee.org/pnw-slope-a-new-educational-tool-for-geotechnical-engineers.pdf)).

Presas pequeñas, aeropuertos y adaptación climática no tienen una planilla de blog identificable en las notas. La adaptación climática se trata como módulo transversal. Presas y aeropuertos quedan como brechas declaradas (ver la última sección).

### Ranking Top 10: fuente, alcance y salto normativo

| # | Planilla | Fuente representativa | Qué calcula | Norma que sigue hoy | Norma 2026 que debe seguir |
|---|---|---|---|---|---|
| 1 | Zapata aislada (céntrica y excéntrica) y combinada | [CivilGeeks 2017](https://civilgeeks.com/2017/05/03/diseno-una-zapata-aislada-concreto-armado-excentricidad-ambas-direcciones-la-norma-aci-318/); [IngeCivil 2025](https://www.ingecivil.net/2025/10/22/excel-para-diseno-de-zapata-aislada-calculo-estructural-paso-a-paso/); [excel-ingenieria-civil 2015](http://excel-ingenieria-civil.blogspot.com/2015/05/xls-hoja-de-calculo-excel-para-diseno_24.html); [Civil Excel 2012](https://www.civilexcel.com/2012/08/diseno-de-zapatas-combinadas.html) | Dimensiones en planta, punzonamiento, corte en una dirección, flexión y armadura | ACI 318-11 de forma explícita en la lista de CivilGeeks; el resto no declara edición | ACI 318-19 con aclaraciones de 318-25; NB 1225001 (Bolivia); E.060 (Perú); NSR-10 Título C (Colombia) |
| 2 | Diseño de mezclas de hormigón | [Civil Excel 2026 (ACI 211.1-22)](https://www.civilexcel.com/2026/07/diseno-mezclas-aci-211-1-22-excel.html); [Cueva 2011](https://www.cuevadelcivil.com/2011/05/planilla-para-disenar-mezclas-de.html); [excel-ingenieria-civil 2014](http://excel-ingenieria-civil.blogspot.com/2014/01/xls-diseno-de-mezclas-de-concreto-en.html) | Dosificación por volumen absoluto y corrección por humedad | ACI 211.1-91 en las versiones de 2011 a 2016 | ACI PRC-211.1-22, con la relación a/mc por exposición enlazada a ACI 318-19 |
| 3 | Columna: diagrama de interacción | [CivilGeeks 2013](https://civilgeeks.com/2013/10/18/hoja-excel-para-diagrama-de-interaccion-de-columnas/); [excel-ingenieria-civil 2015](http://excel-ingenieria-civil.blogspot.com/2015/05/xls-hoja-de-calculo-excel-para-diseno.html); [Cueva (circular)](https://www.cuevadelcivil.com/2010/01/planillas-hojas-de-calculo-hechas-en.html) | Flexocompresión uniaxial; solo columnas rectangulares con armadura simétrica o de un tipo | Sin edición declarada (probablemente ACI 318-05/08/11) | ACI 318-19/25, Cap. 22 y Cap. 18 (sísmico); demanda sísmica según NBDS-2023 |
| 4 | Viga a flexión y corte | [CivilGeeks 2011](https://civilgeeks.com/2011/04/27/hoja-de-calculo-excel-para-diseno-vigas/); [CivilGeeks 2016 (ACI y RCDF)](https://civilgeeks.com/2016/06/13/hoja-excel-para-el-calculo-de-viga-simplemente-armada-por-aci-y-rcdf/); [Plantisheets NSR-10](https://plantisheets.com/construccion/diseno-vigas-estructurales-nsr-10) | Armadura simple o doble, estribos | Sin edición declarada; NSR-10 en Plantisheets | ACI 318-19/25 (corte con efecto de tamaño); NB 1225001; NSR-10 con los decretos de 2023 |
| 5 | Losa en dos direcciones | [Cueva, "Método 3 ACI"](https://www.cuevadelcivil.com/2010/01/planillas-hojas-de-calculo-hechas-en.html); [Librería (E.060)](https://www.libreriaingeniero.com/excel/planilla-de-diseno-de-losas-en-dos-direcciones) | Momentos por coeficientes y armadura | Método de coeficientes de la era ACI 318-63 | ACI 318-19 Cap. 8 (método directo o pórtico equivalente) o análisis por elementos finitos |
| 6 | Muro de contención, gaviones y taludes | [Civil Excel 2012](https://www.civilexcel.com/2012/02/diseno-de-gaviones-muro-de-contencion.html); [IngeCivil 2026](https://www.ingecivil.net/2026/01/07/excel-diseno-muros-gaviones-calculo-analisis-estabilidad/); referente externo: [PennDOT MSE](https://docs.penndot.pa.gov/Public/Bureaus/Bridge/EngineeringSpreadsheets/MSE-Wall/MSE-Wall-Spreadsheet_Users-Manual.pdf) | Deslizamiento, volteo y presiones; los taludes no están cubiertos | Sin edición declarada | ACI 318-19 para el fuste; AASHTO LRFD 10.ª ed. para muros viales; sismo según NBDS-2023; EN 1997-1:2024 como referente |
| 7 | Pavimento flexible y rígido | [IngeCivil 2025 (rígido AASHTO 93)](https://www.ingecivil.net/2025/10/09/diseno-de-pavimento-rigido-excel-gratis/); [CivilGeeks 2014 (AASHTO 93 / PCA 84)](https://civilgeeks.com/2014/05/07/planillas-hojas-de-calculo-programas-y-macros-hechas-en-excel-para-ingenieria-civil/) | ESAL, número estructural SN, espesor D, confiabilidad, drenaje, módulo k | AASHTO 93 y PCA 1984 | AASHTO 93 con el Suplemento 98 para rígidos, verificación mecanicista, Pavement ME 3.0 como referente, cargas por eje según D.S. 25629 y manual ABC |
| 8 | Alcantarilla cajón y cunetas | [Librería 2022 (AASHTO LRFD 2007)](https://www.libreriaingeniero.com/2022/06/diseno-estructural-de-alcantarillas-tipo-cajon.html); [excel-ingenieria 2017 (cunetas)](https://excel-ingenieria.blogspot.com/2017/01/xls-hoja-de-calculo-excel-para-diseno.html); [Proyectos Editables 2018](http://proyectos-de-ingenieria-editables.blogspot.com/2018/02/plantilla-en-excel-para-diseno-de.html) | Estructura del cajón; cuenca, caudal y sección de la cuneta | AASHTO LRFD 2007; formulación de cunetas sin edición declarada | AASHTO LRFD 10.ª ed. (estructura); HDS-5 y HY-8 8.0.1.2 (hidráulica); HEC-22 4.ª ed. (cunetas y sumideros) |
| 9 | Agua potable por gravedad y alcantarillado sanitario y pluvial | [IngeCivil 2019 (alcantarillado, Hardy Cross)](https://www.ingecivil.net/2019/03/25/planillas-excel-gratis-para-ingenieros-civiles/); [ingenipra (alcantarillado, agua por gravedad)](https://ingenipra.blogspot.com/p/planillas-excel.html) | Población, dotación, redes, Manning a sección parcial, metrados | Sin edición declarada | NB 689 y NB 688 con sus reglamentos (edición vigente sin verificar); verificación con EPANET 2.3 y SWMM 5.2.4; RAS Res. 0330 mod. 0799 y OS.050/OS.070 como referentes vecinos |
| 10 | Canal de riego, obras de toma y socavación | [ingenipra (canal, socavación)](https://ingenipra.blogspot.com/p/planillas-excel.html); [IngeCivil 2019 (canales, desarenadores, tomas, socavación)](https://www.ingecivil.net/2019/03/25/planillas-excel-gratis-para-ingenieros-civiles/); [excel-ingenieria-civil (socavación en pilas y estribos)](http://excel-ingenieria-civil.blogspot.com/) | Manning, sección óptima, socavación general y local | Sin edición declarada | Manning y criterios USBR; socavación según HEC-18 5.ª ed. (2012) más Lischtvan-Lebediev; contraste con HEC-RAS |

El cuadro siguiente traduce cada fila en trabajo concreto. Las láminas, sus formatos y sus escalas son **propuestas del redactor según la práctica habitual**. No se verificaron contra ninguna norma boliviana de presentación de planos.

| # | Cambios específicos a incorporar | Software destino de integración | Lámina DXF a generar automáticamente (formato y escala propuestos) |
|---|---|---|---|
| 1 | Factor de tamaño λs en punzonamiento y en corte en una dirección; Vc dependiente de ρw; excentricidad biaxial; combinadas; longitud de desarrollo; aplastamiento columna-zapata; selector de norma (318-19 o NB 1225001) | ETABS/SAP2000/SAFE: lectura de reacciones por OAPI | Planta + corte A-A + cuadro de armado, A3 a 1:25 (ya implementado en el prototipo) |
| 2 | Paso a unidades SI; materiales cementicios suplementarios (SCM) y aditivos; factor pasta/vacíos y eficiencia del cemento; recálculo de a/mc por clase de exposición; hoja de verificación contra los ejemplos de la guía | Base de datos de laboratorio (sin CAD) | Sin lámina: ficha de dosificación en PDF A4 |
| 3 | Columnas circulares y biaxiales; disposiciones de armadura arbitrarias; φ variable según deformación; confinamiento sísmico | ETABS/SAP2000 (esfuerzos de diseño por OAPI) | Cuadro de columnas con secciones a 1:20 y despiece, A1 o A3 |
| 4 | Corte con λs y Av,min de 318-19; longitudes de desarrollo y empalmes revisados por 318-25; planilla de fierros | ETABS/SAP2000 | Despiece longitudinal a 1:50 + secciones a 1:20 + planilla de fierros, A1 |
| 5 | Reemplazar el Método 3 por el método directo, el pórtico equivalente o franjas obtenidas de elementos finitos; verificación de flechas | SAFE/ETABS | Planta de armado superior e inferior a 1:50, A1 |
| 6 | Coulomb o Rankine más Mononobe-Okabe; diseño a resistencia del fuste; estabilidad global por Bishop simplificado, Spencer o Morgenstern-Price; presión de poros; coeficiente seudoestático | Software de taludes y Civil 3D (secciones del terreno) | Sección típica a 1:50 + armado a 1:25; perfil del talud a 1:200 |
| 7 | AASHTO 93 resuelto por iteración sin referencias circulares; Suplemento 98; ESAL desde espectros con límites del D.S. 25629; verificación mecanicista multicapa; nota de que AASHTO 93 es un método empírico | Civil 3D (espesores de capas en el corredor); IFC 4.3 | Secciones típicas de pavimento a 1:50 con detalle de capas a 1:10, A3 |
| 8 | Estructura según AASHTO LRFD 10.ª ed.; control de entrada y de salida según HDS-5; sobrevertido; velocidad de salida y disipadores; cuneta por Izzard con ancho de inundación según HEC-22 4.ª ed. (nueva ecuación de sumidero de bordillo); multiplicador climático | HY-8 8.0.1.2 (contraste); Civil 3D | Sección del cajón y armado a 1:25; perfil por el eje a 1:100; sección de cuneta a 1:20 |
| 9 | Proyección poblacional, factores k1 y k2, Hazen-Williams o Darcy-Weisbach, cámaras rompe-presión y tanque (NB 689); tensión tractiva mínima, Harmon o Babbitt e infiltración (NB 688); curvas IDF con factor climático | EPANET 2.3 (.inp con WNTR o epyt); SWMM 5.2.4 (.inp con swmmio o pyswmm); Civil 3D | Planta de red a 1:1000 o 1:2000; perfil longitudinal con guitarra a H 1:1000 / V 1:100, A1 |
| 10 | Flujo gradualmente variado (paso estándar); verificaciones de Froude y estabilidad; revestimiento por esfuerzo cortante; socavación por contracción, en pilas (HEC-18 con K1 a K4) y en estribos (NCHRP 24-20); caudal ajustado por clima | HEC-RAS 6.x / RAS 2025 (ras-commander, rashdf); HEC-HMS | Secciones típicas de canal a 1:50; perfil a H 1:1000 / V 1:100; sección de pila con socavación a 1:100 |

Quedan fuera por poco el laboratorio de suelos, que es popular y se repite en Civil Excel, IngeCivil y excel-ingenieria-civil ([Civil Excel 2013](https://www.civilexcel.com/2013/03/laboratorio-de-suelos-i.html)), y las escaleras ([Cueva](https://www.cuevadelcivil.com/2010/01/planillas-hojas-de-calculo-hechas-en.html)). Ninguna de las dos ofrece mucho de integración ni de lámina para el perfil de esta consultora.

## Cada familia exige un salto normativo distinto

Las planillas estructurales (1, 3, 4 y 5) cargan la deuda normativa más larga. ACI 318-25 salió en papel el 9 de julio de 2025 y es sobre todo una aclaración de 318-19 ([ENR](https://www.enr.com/articles/61066-aci-318-25-structural-concrete-code-update-adds-sustainability-guide-performance-based-wind-design)). Sus cambios documentados afectan a cuatro áreas. En anclajes, actualiza los factores φ y deja de admitir que la fricción por corte reemplace la verificación de arrancamiento ([STRUCTURE](https://www.structuremag.org/article/aci-318-25-changes-to-anchorage-and-reinforcing-bar-provisions/)). En armadura, revisa las clases de empalme mecánico y el desarrollo de barras con gancho y con cabeza ([ICC Parte 3](https://shop.iccsafe.org/part-3-an-overview-of-significant-changes-in-aci-318-25.html)). Además mejora los requisitos de fundaciones profundas y aclara el corte en muros en voladizo y de sótano ([ICC Parte 2](https://www.iccsafe.org/news-and-events-calendar/part-2-an-overview-of-significant-changes-in-aci-318-25-2/)).

El salto que más mueve los números de una zapata o una viga es otro: de 318-11 a 318-19. Ahí entran el factor de efecto de tamaño λs, el Vc que depende de ρw y los nuevos umbrales de Av,min. Ese dato procede del conocimiento previo de los investigadores y **no se confirmó con una fuente en esta sesión**. Hay un matiz importante para Bolivia. NB 1225001 es la norma de hormigón basada en ACI 318, y CYPE implementa sus ediciones de 2017 y 2020 ([CYPE 2020](https://info.cype.com/en/codes/nb-1225001-2020/)). Si su base es la de ACI 318-14, λs podría no ser exigible bajo la norma boliviana, y esto no está verificado. Por eso cada planilla estructural necesita un **selector de modo normativo** en lugar de una norma fija. La demanda sísmica debe venir de la NBDS-2023, aprobada por RM 271 el 27 de noviembre de 2023 ([GEM](https://www.globalquakemodel.org/seismic-regulations/bolivia)).

Para clientes vecinos, la situación es la siguiente:

- **Perú:** inició en 2026 la actualización de la E.030 mediante las RM 183-2026 y 217-2026-VIVIENDA. No se confirmó si ya existe un texto nuevo vigente ([El Peruano](https://busquedas.elperuano.pe/dispositivo/NL/2567673-1)). La E.060 sigue siendo, en esencia, el texto de 2009/2020 ([propuesta CIP](https://www.cip.org.pe/publicaciones/2021/enero/portal/e.060-concreto-armado-sencico.pdf)).
- **Colombia:** mantiene la NSR-10 con los decretos 1401 y 1580 de 2023, y hay una reforma en curso tras el sismo del 10 de agosto de 2026 ([Senado](https://www.senado.gov.co/index.php/el-senado/noticias/7535-tras-terremoto-del-10-de-agosto-propuesta-para-actualizar-normas-antisismicas-se-abre-paso-en-el-congreso)).

La losa en dos direcciones es el caso más extremo de obsolescencia. Su "Método 3 ACI" es el método de coeficientes de la era ACI 318-63, así que el cambio no es de ajuste sino de método: reemplazarlo por el análisis del Cap. 8 o por franjas tomadas de SAFE.

La planilla de mezclas (2) es la única que ya tiene un modelo moderno publicado. ACI PRC-211.1-22 reemplazó a 211.1-91 en julio de 2022. Incorpora SCM, aditivos y empaquetamiento de partículas, introduce el factor pasta/vacíos y los factores de eficiencia del cemento, y mantiene el método de volumen absoluto como primera aproximación que debe confirmarse con pastones de prueba ([Informed Infrastructure](https://informedinfrastructure.com/post/american-concrete-institute-publishes-updated-guide-to-selecting-proportions-for-normal-density-and-high-density-concrete)). La versión 2026 de Civil Excel declara la edición, trabaja en SI, muestra los nueve pasos, no usa macros y dice estar verificada contra los ejemplos de la guía ([Civil Excel](https://www.civilexcel.com/2026/07/diseno-mezclas-aci-211-1-22-excel.html)). Esa verificación es una afirmación del editor; el archivo no se abrió. La planilla debe tomarse como **plantilla de estilo** para las otras nueve. También muestra el riesgo de las copias en circulación: Civil Excel tuvo que corregir la selección de a/c por exposición en una planilla ajena de 2013 ([Civil Excel 2013](https://www.civilexcel.com/2013/09/diseno-de-mezcla-metodo-aci-comite-211.html)).

En la familia vial (7 y 8), el cambio es más de método que de norma.

- **Pavimentos:** AASHTO 93 sigue siendo el método contractual de facto. Muchas agencias de EE. UU. todavía lo usan ([NCAT](https://eng.auburn.edu/research/centers/ncat/newsroom/2025-fall/pavement-me-aldot)), y las tesis de la UMSA lo aplican junto con el manual de la ABC ([UMSA](https://repositorio.umsa.bo/handle/123456789/30653)). La planilla 2026 debe conservarlo, agregar el Suplemento 98 y una verificación mecanicista, y presentar Pavement ME 3.0 como el estado de la práctica. Pavement ME 3.0 es web, usa clima MERRA-2 y modelos recalibrados, y presentó errores de MSCR en el nivel 1 según una revisión de Purdue de julio de 2026 ([Purdue JTRP](https://docs.lib.purdue.edu/jtrp/1938)). Los límites de carga por eje en Bolivia vienen del D.S. 25629 ([UMSA](https://www.umsa.bo/documents/1745551/1817265/AN%C3%81LISIS+Y+PROCEDIMIENTO+PARA+UN+-ITVC.pdf/4f230c56-a535-90e3-89d1-b635e52b386c)).
- **Alcantarilla cajón, estructura:** debe pasar de AASHTO LRFD 2007 a la 10.ª edición, publicada a fines de 2024 e incorporada por referencia por la FHWA ([AASHTO Journal](https://aashtojournal.transportation.org/?p=35206); [FHWA](https://www.fhwa.dot.gov/bridge/structures/policy.cfm)).
- **Alcantarilla cajón, hidráulica:** debe reproducir HDS-5 y contrastarse con HY-8 8.0.1.2, de marzo de 2025 ([FHWA HY-8](https://www.fhwa.dot.gov/engineering/hydraulics/software/hy8)).
- **Cunetas:** HEC-22 4.ª ed. (FHWA-HIF-24-006, 2024) sustituye a la de 2009 ([FHWA](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/hif24006.pdf)). Una fuente secundaria advierte que cambió la ecuación de captación del sumidero de bordillo ([drainagecalculators](https://drainagecalculators.com/reference/hec-22/)); hay que confirmarlo en el PDF oficial.

En la familia hídrica (9 y 10), el salto lo da el software más que la norma boliviana.

- **Software:** EPANET 2.3 de OWA añade la válvula de control posicional y ya tiene el parche 2.3.1, aunque la página de la EPA seguía mostrando 2.2 ([OWA EPANET](https://github.com/openwateranalytics/epanet/wiki); [EPA](https://epa.gov/water-research/epanet)). SWMM está en 5.2.4 ([EPA SWMM](https://www.epa.gov/water-research/storm-water-management-model-swmm)).
- **Normas bolivianas:** la NB 689 figura catalogada como documento de 2004 ([FAOLEX](https://faolex.fao.org/docs/pdf/bol201432.pdf)). No se halló ninguna actualización 2024-2026 de la NB 689 ni de la NB 688.
- **Socavación:** no se encontró una 6.ª edición de HEC-18. La 5.ª (FHWA-HIF-12-003, 2012) sigue vigente ([FHWA](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/hif12003.pdf)), y HEC-RAS implementa sus ecuaciones de contracción, pila y estribo ([HEC-RAS 6.5](https://www.hec.usace.army.mil/confluence/rasdocs/ras1dtechref/6.5/estimating-scour-at-bridges)). Lischtvan-Lebediev sigue siendo el criterio clásico para socavación general ([UNAM](https://ru.dgb.unam.mx/bitstream/20.500.14330/TES01000186450/3/0186450.pdf)).
- **Adaptación climática:** entra como módulo transversal. Consiste en un multiplicador de lluvia de diseño elegible por el usuario y referido a los niveles de análisis de HEC-17 2.ª ed. ([ROSA P](https://rosap.ntl.bts.gov/view/dot/41313/dot_41313_DS1.pdf)). **No se encontró ningún factor regulatorio de mayoración climática** para Bolivia, Perú o Colombia, así que el valor queda a criterio del proyectista y debe declararse.

## Una sola corrida debe producir datos, memoria, lámina y DWG

### Por qué el núcleo no puede vivir dentro de Excel

En 2026 conviven dos capas de automatización. **Python in Excel** corre en la nube de Microsoft, requiere licencia M365, no accede a archivos locales y no admite paquetes fuera del conjunto curado ([Microsoft](https://support.microsoft.com/en-us/office/python-in-excel-availability-781383e6-86b9-4156-84fb-93e786f7cab0); [Microsoft Q&A](https://learn.microsoft.com/answers/a/12190090)). **xlwings Lite** es gratuito pero tampoco ve el sistema de archivos ([PyPI xlwings-utils](https://pypi.org/project/xlwings-utils/26.1.0/)). **Copilot en Excel**, el antiguo Agent Mode, es de disponibilidad general desde enero de 2026 ([Excel blog](https://techcommunity.microsoft.com/blog/excelblog/agent-mode-in-excel-is-now-generally-available-on-desktop/4457408)), pero no hay evidencia de que pueda controlar software de ingeniería externo.

Ninguna de las tres puede invocar ETABS, el ODA File Converter o los motores de SWMM y HEC-RAS instalados en disco. El cálculo integrado, por lo tanto, debe ejecutarse en un **proceso Python local** que lea el libro con openpyxl, o con xlwings cuando se necesita un enlace vivo por COM ([xlwings](https://fr.github.com/xlwings/xlwings)).

La razón de fondo es la calidad, no la comodidad. Los estudios de EuSpRIG y Panko estiman tasas de error de 1 a 5 % por celda, y un revisor individual detecta solo entre 40 y 60 % de los errores sembrados ([arXiv 0802.3457](https://arxiv.org/pdf/0802.3457.pdf); [arXiv 1009.2785](https://arxiv.org/pdf/1009.2785)). La guía de IStructE de julio de 2026 sobre "calculation models" pide separar entradas, cálculo y salidas y citar cláusulas, y ofrece un certificado de diseño y revisión ([IStructE](https://www.istructe.org/resources/technology-digital/calculation-models-spreadsheets/); [certificado](https://www.istructe.org/IStructE/media/Public/Resources/Calculation_model_design_and_check_certificate.pdf)).

### Arquitectura de referencia de la planilla integrada 2026

```
[1] DATOS (Excel .xlsx, hoja DATOS: clave | valor | unidad; celdas de entrada coloreadas, sin macros)
        │  openpyxl (archivo) · xlwings (COM, Windows) · adaptadores de software
        ▼
[2] CÁLCULO (módulo Python versionado en git)
        · selector de norma (ACI 318-19 / NB 1225001 / E.060 / NSR-10)
        · cada verificación = (valor demanda, valor capacidad, cláusula, CUMPLE/NO CUMPLE)
        · iteración explícita (sin referencias circulares) · hoja de VERIFICACIÓN contra ejemplo publicado
        ▼
[3] MEMORIA  → Excel RESULTADOS (magnitud | valor | unidad | cláusula)
             → DOCX/PDF (efficalc, handcalcs+forallpeople, docxtpl o Quarto)
        ▼
[4] LÁMINA DXF R2010 (ezdxf)
        · modelspace en mm a escala 1:1 · capas NCS · estilo de cota con DIMSCALE = escala
        · layout de papel (A3/A1) · VIEWPORT con escala exacta y bloqueado · capa de marcos no imprimible
        · bloque CAJETÍN con ATTDEF/ATTRIB · doc.audit() antes de guardar
        ▼
[5] ENTREGABLES  → DWG vía odafc + ODA File Converter (instalación aparte)
                 → PDF/PNG vía complemento de dibujo de ezdxf (o ploteo en CAD)
        ▼
[6] ADAPTADORES  ETABS/SAP2000/SAFE (OAPI por comtypes) · EPANET (WNTR, epyt) · SWMM (pyswmm, swmmio)
                 HEC-RAS (ras-commander, rashdf) · HEC-HMS (Jython, hms-commander) · IFC 4.3 (IfcOpenShell)
                 Civil 3D (.NET / Dynamo)
```

**Capa de dibujo.** ezdxf es MIT y su versión vigente en PyPI es la 1.4.5 ([PyPI](https://pypi.org/pypi/ezdxf/json)). No escribe DWG por sí mismo: necesita el complemento odafc y el ODA File Converter, que existe para Windows, macOS y Linux ([ezdxf odafc](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html)). Su CLI exporta a PNG, SVG y PDF ([manpage](https://manpages.debian.org/bookworm/python3-ezdxf/ezdxf.1)). Que el backend PyMuPDF del complemento de dibujo genere PDF vectorial con grosores de línea es conocimiento previo **no verificado** en esta sesión.

La elección de R2010 en lugar de R12 tiene una razón práctica: los layouts con VIEWPORT y escala controlada requieren R2000 o superior (también conocimiento previo no verificado). La skill local "mejora-planos-dxf" trae recetas auditadas contra ezdxf 1.4.4 para cajetín, ventanas, capas y perfiles.

**Adaptadores de cálculo.** El patrón es el mismo en todos los programas: tabla Excel, luego Python construye el modelo o llama a la API, ejecuta, lee resultados y escribe de vuelta en Excel y en el DXF.

- **ETABS y SAP2000** se conectan con `comtypes.client.CreateObject('ETABSv1.Helper')` ([neutralaxis](https://neutralaxis.github.io/ETABS/ETABS%20API/Getting_Started)). Esto ata el flujo a Windows con licencia.
- **Alcantarillado y aguas lluvia:** con pyswmm el motor se fija mediante extras (`pyswmm[swmm5.2.4]`) ([pyswmm](https://github.com/pyswmm/pyswmm)), y swmmio trabaja sobre los archivos .inp y .rpt ([swmmio](https://swmmio.readthedocs.io/en/v0.5.2/)).
- **HEC-RAS** se automatiza con ras-commander, cuyo valor por defecto ya pasó de HEC-RAS 6.6 a 7.0 ([ras-commander](https://ras-commander.readthedocs.io/en/latest/development/release-notes/)). Los resultados HDF5 se leen con rashdf ([rashdf](https://github.com/fema-ffrd/rashdf)).
- **IFC 4.3:** IfcOpenShell 0.8 incorporó IFC4X3 con alineamientos ([BlenderNation](https://www.blendernation.com/2024/09/01/bonsai-previously-blenderbim-add-on-v0-8-0-adds-blender-4-2-and-much-more/)), y la entidad IfcAlignment ya cubre trazado horizontal, vertical y peralte ([AEC Magazine](https://aecmag.com/collaboration/ifc-for-infrastructure/)).
- **Civil 3D:** la vía sería su API .NET o Dynamo, pero sus detalles son conocimiento previo **sin verificar**.

**Dónde corre cada flujo.** Los flujos basados en archivos (.inp, HDF5, IFC, DXF) corren en Linux y en integración continua. Los basados en COM (CSI, AutoCAD) requieren un escritorio Windows. Conviene que la consultora diseñe cada planilla para que la ruta por archivos sea siempre suficiente para producir la lámina.

**Memoria de cálculo.** efficalc (MIT) arma reportes imprimibles ([PyPI](https://pypi.org/project/efficalc/)), y handcalcs presenta cada fórmula primero en forma simbólica y luego sustituida ([handcalcs](https://awesome.ecosyste.ms/projects/github.com%2Fconnorferster%2Fhandcalcs)). Ningún repositorio abierto hace el ciclo completo Excel → diseño → DXF para zapatas, canales o perfiles de alcantarillado. etacad dibuja barras, estribos, vigas y columnas, pero tiene zapatas y losas solo en su hoja de ruta ([etacad](https://pypi.org/project/etacad)). En GitHub prácticamente no existen repositorios mantenidos de planillas hispanas. Una biblioteca versionada de estas diez sería **prácticamente única**.

## El prototipo de zapata aislada ya recorre toda la cadena

El archivo `/home/user/ANTIGRAVITY_BO/ingenieria/planillas2026/zapata_aislada.py` (448 líneas) implementa la arquitectura anterior para la planilla número 1. Es la **implementación de referencia** que las otras nueve deben copiar en estructura. Se leyó el código y se revisó la salida que dejó en `salida/`.

**Datos.** Una clase `Datos` contiene valores por defecto (PD = 600 kN, PL = 300 kN, qadm = 200 kPa neta, f'c = 21 MPa, fy = 420 MPa, columna de 400 × 400 mm, h inicial de 500 mm, recubrimiento de 75 mm, barras Ø16, Df = 1500 mm). Con la opción `--xlsx` los lee de la hoja `DATOS`, con la clave en la columna A y el valor en la B.

**Cálculo.** Sigue ACI 318-19 en SI y cita la cláusula de cada paso:

- carga mayorada Pu = máx(1,4D; 1,2D + 1,6L), cláusula 5.3.1;
- planta cuadrada B = L, obtenida de P/qadm y redondeada a 50 mm;
- punzonamiento con las tres expresiones de vc, el factor λs y αs = 40 (22.6.5.2 y 22.5.5.1.3);
- corte en una dirección con la expresión que depende de ρw^(1/3), (22.5.5.1(c));
- flexión en la cara de la columna (13.2.7.1);
- As,min = 0,0018·B·h;
- separación máxima = mín(3h; 450 mm).

La función `dimensionar()` sube h de 50 en 50 mm hasta que cumplan los cortes, igual que haría el ingeniero a mano.

**Resultado con los datos por defecto** (archivo `salida/zapata_Z-1.xlsx`):

| Magnitud | Valor |
|---|---|
| B = L | 2150 mm |
| h | 500 → 550 mm (d = 459 mm) |
| Pu | 1200 kN |
| qu | 259,6 kPa |
| Punzonamiento | Vu = 1008 kN ≤ φVc = 1502 kN |
| Corte en una dirección (gobierna) | Vu = 232 kN ≤ φVc = 246 kN |
| Mu | 214 kN·m |
| As requerida | 1250 mm² |
| As mínima (gobierna) | 2129 mm² |
| Armadura | 11 Ø16 a 198 mm en ambas direcciones |

Que el corte en una dirección, y no el punzonamiento, obligue a subir el canto es justamente un efecto de λs. Las planillas de 2011 no lo capturan.

**Memoria.** El libro de salida tiene dos hojas. `DATOS` marca las celdas de entrada con color y unidades. `RESULTADOS` tiene las columnas magnitud, valor, unidad y referencia de cláusula, más las notas de diseño.

**Lámina.** El DXF se crea en versión R2010 con unidades en mm y nueve capas de estilo NCS: S-FNDN-CONC, S-FNDN-RBAR, S-COLS-CONC, S-GRID-CNTR, C-TOPO-EXST, S-ANNO-DIMS, S-ANNO-TEXT, S-ANNO-TTLB y VIEWPORTS. La capa VIEWPORTS no se imprime. El estilo de cota `COTA_1_25` usa DIMSCALE = 25.

En el modelspace, a escala 1:1, se dibujan la planta con su parrilla de barras y el corte A-A, que incluye pedestal, N.T.N., hormigón pobre, barra con ganchos y cotas. El layout `EST-01` es un A3 horizontal de 420 × 297 mm con márgenes de 10 mm. Su ventana se dimensiona como extensión del modelo dividida por la escala y se **bloquea** (flag 16384). El script comprueba por aserción que la escala resultante sea exactamente 1:25. En el papel lleva además un cuadro de notas con los resultados y el bloque `CAJETIN` con cinco atributos: PROYECTO, CONTENIDO, LAMINA, ESCALA y FECHA.

Antes de guardar se ejecuta `doc.audit()`, y el script aborta si hay errores. Si el ODA File Converter está instalado exporta DWG R2018; si no lo está, el DXF queda como salida garantizada. Finalmente genera un PNG de control con el backend matplotlib. El PNG muestra la lámina completa y legible.

**Límites del prototipo, observados al revisarlo:**

- Solo resuelve zapatas cuadradas y céntricas, sin momentos ni excentricidad. Tampoco cubre zapatas combinadas, longitud de desarrollo, aplastamiento en la unión columna-zapata ni planilla de fierros.
- No tiene hoja de verificación contra un ejemplo publicado.
- No genera PDF; solo PNG.
- La ruta DWG **no se probó**: en este entorno `odafc.is_installed()` devuelve False y no hay ningún .dwg en `salida/`.
- El glifo "Ø" no se representa bien en el PNG (problema de fuente).
- Algunas filas de `RESULTADOS` no tienen cláusula.
- El cajetín no tiene campos de proyectista, revisor, registro profesional ni revisión.
- La λs está fija, sin selector para NB 1225001.
- El propio código advierte que la equivalencia con 318-25 para estas cláusulas está **"a confirmar contra el texto oficial"**.

## Cuatro fases llevan del prototipo a la biblioteca completa

La secuencia propuesta prioriza primero lo que destraba a todas las planillas: verificación de fuentes y una biblioteca común de dibujo y calidad. Después avanza por familias que comparten adaptadores. La duración de cada fase es indicativa y es juicio del redactor.

| Fase | Duración indicativa | Alcance | Criterio de salida |
|---|---|---|---|
| 0. Verificación | 1 mes | Habilitar acceso de red a civilexcel.com, cuevadelcivil.com, ingecivil.net, alfbim.com y los blogspot, y auditar 10 a 15 archivos (fórmulas fijas, unidades, protección, edición normativa). Obtener los textos vigentes de NB 1225001, NB 688/689 con sus reglamentos y el manual ABC, y el formato de lámina y cajetín exigido por los contratantes bolivianos | Cuadro de normas confirmado y plantilla de cajetín aprobada |
| 1. Núcleo estructural | 2–3 meses | Biblioteca común (capas, estilos de cota, cajetín, auditoría, registro de cambios, certificado de verificación inspirado en IStructE). Completar la planilla 1 (excéntrica, combinada, PDF y DWG probados) y hacer las 3, 4 y 5 con lectura de ETABS/SAFE por OAPI; la 2 como ficha PDF | Cada planilla reproduce un ejemplo publicado con diferencia documentada |
| 2. Saneamiento | 2–3 meses | Planilla 9: exportar e importar .inp de EPANET 2.3 y SWMM 5.2.4, y generar el perfil longitudinal con guitarra | El resultado de la red coincide con EPANET y SWMM en casos de prueba |
| 3. Vial | 2 meses | Planillas 7 y 8: AASHTO 93 + Suplemento 98, contraste con HY-8 8.0.1.2, cunetas según HEC-22 4.ª ed. y salida de secciones a Civil 3D o IFC 4.3 | Contraste con HY-8 dentro de la tolerancia que se fije |
| 4. Fluvial, riego y clima | 3 meses | Planillas 6 (con taludes) y 10 con HEC-RAS (ras-commander y rashdf). Módulo climático transversal. Investigación aparte para presas pequeñas y pavimentos aeroportuarios | Socavación y perfiles contrastados con HEC-RAS |

La fase 0 no es opcional. El inventario de este informe no pasó por ningún archivo real. Además, la referencia de calidad internacional sugiere publicar ejemplos de verificación paso a paso por módulo, como hace ENERCALC ([ENERCALC](https://enercalc.com/verifications/)). Una planilla firmable no puede apoyarse en fórmulas que nadie ha abierto.

## Lo que esta investigación no pudo verificar

**Acceso a los sitios.** Los subagentes **no pudieron abrir directamente** ningún blog del encargo: civilexcel.com, cuevadelcivil.com, ingecivil.net, alfbim.com y excel-ingenieria-civil.blogspot.com devolvieron "host not allowed". Todo el inventario sale de títulos, URL y resúmenes de índices de búsqueda. Lo que una página afirma sobre su planilla (por ejemplo "sin macros" o "verificada con los ejemplos ACI") es dicho del editor, no comprobado. **Ningún archivo se descargó ni se auditó a mano**, así que no se sabe si tienen valores fijos, si manejan unidades ni si están bloqueados.

**Fuentes sin verificar:**

- alfbim.com no se pudo resolver; nada de su contenido está verificado.
- El contenido del paquete de 100 plantillas de La Librería no se pudo detallar.
- El enlace de descarga de Proyectos de Ingeniería Editables estaba caído.
- La planilla de socavación de ingenipra no aparece indexada.
- No se pudo confirmar si la planilla de capacidad portante de excel-ingenieria-civil usa Terzaghi.
- Los paquetes pagados de Hotmart no tienen validación independiente, y un listado en FlipHTML5 fue marcado como sospechoso.

**Normas sin confirmar:**

- Edición vigente de NB 688 y NB 689 y de sus reglamentos técnicos.
- Existencia de una edición de NB 1225001 posterior a 2020 y su base ACI.
- Edición vigente del manual de carreteras de la ABC.
- Texto de la nueva E.030 peruana.
- Ecuaciones exactas de ACI 318-25, cuyos documentos completos no se pudieron descargar.
- Ediciones de HEC-20 y HEC-23.
- Año de lanzamiento de EPANET 2.3.
- Si SWMM 5.3 existe como motor.
- Estado de HEC-RAS: USACE habla de 6.6 como última versión 6.x y de RAS 2025, mientras que fuentes de terceros listan 6.7 y 7.0.

**Normas de presentación.** Las **normas bolivianas de presentación de planos (formato de lámina, contenido del cajetín, rotulación) no se verificaron**. Los formatos y escalas del Top 10 son propuestas habituales, no requisitos normativos.

**Áreas sin cubrir.** Presas pequeñas para riego y pavimentos aeroportuarios **no se investigaron con fuentes**, aunque forman parte de los servicios de la consultora. Tampoco se encontró ningún factor regulatorio andino de mayoración climática para curvas IDF.

**Ranking.** La popularidad se infirió de la repetición entre sitios, no de datos de descargas. Los pesos de la rúbrica son juicio del redactor.

## Conclusión

La brecha real no está en las fórmulas, que la mayoría de estas planillas reproduce aceptablemente para su época. Está en la **trazabilidad**: casi ninguna declara edición normativa, versión, autor ni verificación, y circulan copiadas entre sitios hasta perder el origen. Por eso el mayor valor de modernizarlas no es cambiar de ACI 318-11 a 318-19, sino convertir cada planilla en un artefacto versionado que haga cinco cosas: separar datos y cálculo, citar la cláusula de cada verificación, reproducir un ejemplo publicado, dibujar su propia lámina a escala y llevar un historial de cambios. Hecho así, es un producto que el ecosistema hispano, incluido GitHub, hoy no ofrece.

El prototipo de zapata demuestra que la cadena completa (Excel, cálculo, memoria, DXF R2010 con ventana bloqueada y cajetín con atributos) cabe en menos de 500 líneas sin licencias de CAD. El cuello de botella pasa entonces a ser normativo y local. Antes de escalar a las otras nueve planillas, la consultora necesita confirmar qué exigen hoy NB 1225001, NB 688/689, la ABC y los contratantes bolivianos sobre el formato de lámina. También necesita decidir de forma explícita, y dejar escrito en cada planilla, qué hará con ACI 318-19 donde la norma boliviana todavía no lo adopta.
