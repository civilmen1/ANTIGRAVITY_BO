# Tareas para Codex

Flujo: Claude escribe la tarea → Codex la implementa en `codex/NNN-*` con PR en borrador → Claude
revisa y deja el resultado en `codex/revisiones/NNN.md`. Detalle en
`.claude/skills/colega-civil/references/codex.md`.

Para lanzar una tarea en Codex: `Ejecuta codex/tareas/NNN-nombre.md`.

Roles y reglas para no duplicar código: [`../ROLES.md`](../ROLES.md).

| N.º | Tarea | Agente | Archivos | Estado |
|---|---|---|---|---|
| 001 | [Lámina DXF R2010 de FRAVA Canal](001-lamina-dxf-frava-canal.md) | codex | `src/draw/dxfLamina.js`, `seccion.js` (dxfSeccion), `App.js` (descarga DXF), pruebas y `tools/` del DXF | ACEPTADA · integrada (1 ronda) |
| 002 | [Canal de tierra sin revestimiento](002-canal-tierra-sin-revestimiento.md) | codex | `calc/canal.js`, `draw/` (seccion, dxfLamina, memoria, plantilla), `App.js` (espesor y cómputos), pruebas | ACEPTADA · integrada (1 ronda) |
| 003 | [Motor: 4 secciones, revestimientos y criterio automático](003-motor-secciones-revestimientos.md) | codex | `src/calc/` (canal, secciones, revestimientos), `test/canal.test.js`, `test/secciones.test.js` | ACEPTADA · integrada (1 ronda) |
| 004 | [Paleta de colores](004-paleta-de-colores.md) | codex | `src/ui/tema.js`, `piezas.js`, `Registro.js`, `test/tema.test.js` | ACEPTADA · integrada (1 ronda) |
| 005 | [Dibujo de las 4 secciones y revestimientos](005-dibujo-secciones-revestimientos.md) | codex | `src/draw/`, `tools/` del DXF, `test/dxf.test.js`, `casosDxf.js`, `memoria.test.js` | ACEPTADA · integrada (2 rondas) |
| 006 | [Pantalla: sección primero, unidad de pendiente y vista previa](006-pantalla-secciones-pendiente-vista-previa.md) | codex | `App.js`, `src/ui/formulario.js`, `test/formulario.test.js` | ACEPTADA · integrada (1 ronda) |
| 007 | [Criterios de Villón: taludes, solera sugerida, n de mampostería](007-criterios-villon.md) | codex | `src/calc/` (revestimientos, criterios, canal), `src/ui/formulario.js`, `App.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 008 | [Sección parabólica (tirante normal, dibujo, pantalla)](008-seccion-parabolica.md) | codex | `src/calc/secciones.js`, `canal.js`, `revestimientos.js`, `src/draw/`, `formulario.js`, `App.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 009 | [Resalto hidráulico en las 5 secciones](009-resalto-hidraulico.md) | codex | `src/calc/resalto.js`, `src/draw/memoriaResalto.js`, `test/resalto.test.js` | ACEPTADA · integrada (1 ronda) |
| 010 | [Curva de remanso: directo por tramos y tramos fijos, perfil y memoria](010-curva-de-remanso.md) | codex | `src/calc/remanso.js`, `src/draw/perfilRemanso.js`, `test/remanso.test.js` | ACEPTADA · integrada (3 rondas) |
| 011 | [Medición de caudales: orificio, compuerta, Francis, Thomson, Parshall](011-medicion-de-caudales.md) | codex | `src/calc/aforos.js`, `src/draw/memoriaAforo.js`, `test/aforos.test.js` | ACEPTADA · integrada (1 ronda) |
| 012 | [Pantallas y navegación: Canal · Resalto · Remanso · Caudales](012-pantallas-y-navegacion.md) | codex | `App.js`, `src/ui/herramientas.js`, `documento.js`, `src/ui/pantallas/`, `test/herramientas.test.js` | ACEPTADA · integrada (1 ronda) |
| 013 | [Cotas coherentes: Tc corona y T espejo](013-cotas-espejo-y-corona.md) | codex | `src/draw/seccion.js`, `dxfLamina.js`, `test/dxf.test.js` | ACEPTADA · integrada (1 ronda) |
| 014 | [Validación contra los 8 problemas del manual de HCanales](014-validacion-contra-hcanales.md) | codex | `test/hcanales.test.js` | ACEPTADA · integrada (1 ronda) |
| 015 | [Memorias con control documental ISO 9001 y módulo común](015-memorias-control-documental-iso.md) | codex | `src/draw/controlDocumento.js`, las 4 memorias, `App.js` (meta), `test/controlDocumento.test.js`, `test/memoria.test.js` | ACEPTADA · integrada (1 ronda) |
| 016 | [Vistas 3D isométricas de las 4 herramientas y en las memorias](016-vistas-3d.md) | codex | `src/draw/vista3d.js`, las 4 memorias, `test/vista3d.test.js` | ACEPTADA · integrada (1 ronda) |
| 017 | [Planos A3 y DXF para Resalto, Remanso y Caudales con lámina común](017-planos-todos-los-modulos.md) | codex | `src/draw/laminaA3.js`, `planos.js`, `seccion.js`, `dxfLamina.js`, plantilla y `tools/`, `test/planos.test.js`, `test/dxf.test.js` | ACEPTADA · integrada (1 ronda) |
| 018 | [Pantallas: vista 3D en la previsualización y planos PDF/DXF en todos los módulos](018-pantallas-3d-y-planos.md) | codex | `App.js`, `src/ui/documento.js`, `src/ui/pantallas/`, `test/herramientas.test.js` | ACEPTADA · integrada (1 ronda) |
| 019 | [Quitar el sello PRELIMINAR de las memorias](019-quitar-sello-preliminar.md) | codex | `src/draw/controlDocumento.js`, `test/controlDocumento.test.js` | ACEPTADA · integrada (1 ronda) |
| 020 | [Pulir vistas 3D: tubo circular, remanso legible, flecha de flujo](020-pulir-vistas-3d.md) | codex | `src/draw/vista3d.js`, `test/vista3d.test.js` | ACEPTADA · integrada (1 ronda) |
| 021 | [Pulir planos RH-01, RM-01 y AF-01](021-pulir-planos.md) | codex | `src/draw/planos.js`, `test/planos.test.js`, `tools/validar_dxf.py` | ACEPTADA · integrada (2 rondas) |
| 022 | [Vertederos Creager (WES), cresta ancha y lateral (De Marchi): motor y memoria](022-vertederos-creager-cresta-ancha-lateral.md) | codex | `src/calc/aforos.js`, `src/draw/memoriaAforo.js`, `test/aforos.test.js` | ACEPTADA · integrada (1 ronda) |
| 023 | [Plano AF-01 y vista 3D de los vertederos nuevos](023-dibujo-vertederos-nuevos.md) | codex | `src/draw/planos.js`, `vista3d.js`, `tools/validar_dxf.py`, `test/planos.test.js`, `test/vista3d.test.js` | ACEPTADA · integrada (2 corridas) |
| 024 | [Pantalla Caudales: vertederos nuevos](024-pantalla-vertederos-nuevos.md) | codex | `src/ui/herramientas.js`, `src/ui/pantallas/Caudales.js`, `test/herramientas.test.js` | ACEPTADA · integrada (2 rondas) |
| 025 | [Obras de toma: lateral con azud, tirolesa y galería filtrante (motor y memoria)](025-obras-de-toma.md) | codex | `src/calc/tomas.js`, `src/draw/memoriaToma.js`, `test/tomas.test.js` | ACEPTADA · integrada (1 ronda) |
| 026 | [Rápidas: lisa, pozas SAF/USBR II/IV, escalonada y caída (motor y memoria)](026-rapidas.md) | codex | `src/calc/rapidas.js`, `src/draw/memoriaRapida.js`, `test/rapidas.test.js` | ACEPTADA · integrada (1 ronda) |
| 027 | [Planos TO-01 y RA-01 (PDF y DXF) de tomas y rápidas](027-planos-tomas-rapidas.md) | codex | `src/draw/planos.js`, `tools/validar_dxf.py`, `test/planos.test.js` | ACEPTADA · integrada (5 rondas) |
| 028 | [Vistas 3D de tomas y rápidas y en sus memorias](028-3d-tomas-rapidas.md) | codex | `src/draw/vista3d.js`, `memoriaToma.js`, `memoriaRapida.js`, `test/vista3d.test.js` | ACEPTADA · integrada (revisión manual + 2 rondas) |
| 029 | [Pantallas de obras de toma y de rápidas](029-pantallas-tomas-rapidas.md) | codex | `App.js`, `src/ui/herramientas.js`, `src/ui/pantallas/Tomas.js`, `Rapidas.js`, `test/herramientas.test.js` | ACEPTADA · integrada (1 ronda) |
| 030 | [Vista 3D como datos para las láminas](030-3d-para-laminas.md) | codex | `src/draw/vista3d.js`, `test/vista3d.test.js` | ACEPTADA · integrada (1 ronda) |
| 031 | [Altura de muros en todos los motores](031-altura-de-muros.md) | codex | `src/calc/*` (canal, resalto, remanso, aforos, tomas, rápidas) y sus pruebas | ACEPTADA · integrada (2 rondas) |
| 032 | [Láminas completas: canal, resalto, remanso y aforos](032-laminas-completas-canal-resalto-remanso-aforo.md) | codex | `planos.js`, `seccion.js`, `laminaA3.js`, `dxfLamina.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (revisión manual + 3 rondas) |
| 033 | [Láminas completas: tomas y rápidas](033-laminas-completas-tomas-rapidas.md) | codex | `planos.js`, `validar_dxf.py`, `test/planos.test.js` | ACEPTADA · integrada (4 rondas) |
| 034 | [DXF de calidad entregable: viewports, escalas normalizadas, grosores ISO 128 y tipos de línea](034-dxf-calidad-entregable.md) | codex | `dxfLamina.js`, `planos.js`, `laminaA3.js`, `seccion.js`, `plantilla_dxf.py`, `plantillaLamina.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 035 | [Cajetín: número de hoja, revisión e historial de revisiones](035-cajetin-hoja-y-revision.md) | codex | `laminaA3.js`, `planos.js`, `dxfLamina.js`, `plantilla_dxf.py`, `plantillaLamina.js`, `controlDocumento.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 036 | [Revisión del documento en el teléfono](036-revision-en-pantalla.md) | codex | `App.js`, `src/ui/Revision.js`, `src/ui/revisiones.js`, `test/revision.test.js` | ACEPTADA · integrada (1 ronda) |
| 037 | [Velocidades permisibles (French / Fortier y Scobey) y parábola por espejo T](037-velocidades-y-parabola-por-T.md) | codex | `revestimientos.js`, `canal.js`, `formulario.js`, `App.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 038 | [Poza USBR III (EM-25) y bordo libre de pozas con fuente](038-poza-usbr-iii-y-bordo-de-pozas.md) | codex | `rapidas.js`, `memoriaRapida.js`, `herramientas.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 039 | [Parshall a escala (USBR Fig. 8-9) y selector de bordo de poza](039-parshall-a-escala-y-selector-bl.md) | codex | `aforos.js`, `planos.js`, `vista3d.js`, `memoriaAforo.js`, `Rapidas.js`, `herramientas.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (3 rondas) |
| 040 | [Diseño de aforador Parshall en canal](040-diseno-parshall-en-canal.md) | codex | `aforos.js`, `herramientas.js`, `Caudales.js`, `planos.js`, `memoriaAforo.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 041 | [Menú principal y rediseño «2030»](041-menu-principal-y-rediseno.md) | codex | `App.js`, `menu.js`, `Inicio.js`, `iconos.js`, `tema.js`, `piezas.js`, `herramientas.js`, `planos.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 042 | [Girar vistas 3D 100° horario sobre Z](042-giro-vistas-3d-100.md) | codex | `vista3d.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 043 | [Corregir caída vertical (Ld de Rand) según Villón](043-correccion-caida-vertical-villon.md) | codex | `rapidas.js`, `memoriaRapida.js`, `planos.js`, `vista3d.js`, `herramientas.js`, pruebas | ACEPTADA · integrada (2 rondas) |
| 044 | [Galería filtrante CEPIS/OPS: casos y componentes](044-galeria-filtrante-cepis.md) | codex | `tomas.js`, `memoriaToma.js`, `herramientas.js`, pruebas | ACEPTADA · integrada (2 rondas) |
| 045 | [Lámina y pantalla de la galería filtrante](045-planos-galeria-filtrante.md) | codex | `planos.js`, `vista3d.js`, `Tomas.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 046 | [Lámina de galería a escala H/V](046-galeria-lamina-a-escala.md) | codex | `planos.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 047 | [Módulo Transiciones (Villón cap. 1)](047-transiciones-villon.md) | codex | `transiciones.js`, `memoriaTransicion.js`, `Transiciones.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 048 | [Módulo Desarenador (Villón cap. 6)](048-desarenador-villon.md) | codex | `desarenador.js`, `memoriaDesarenador.js`, `Desarenador.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 049 | [Módulo Puente canal (Villón cap. 7)](049-puente-canal-villon.md) | codex | `puenteCanal.js`, `memoriaPuenteCanal.js`, `PuenteCanal.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 050 | [Módulo Sifón invertido (Villón cap. 8)](050-sifon-invertido-villon.md) | codex | `sifon.js`, `memoriaSifon.js`, `Sifon.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 051 | [Módulo Alcantarilla (Villón cap. 9)](051-alcantarilla-villon.md) | codex | `alcantarilla.js`, `memoriaAlcantarilla.js`, `Alcantarilla.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (3 rondas) |
| 052 | [Pulido de láminas de obras de arte](052-pulido-laminas-obras-de-arte.md) | codex | planos.js, planos.test.js, validar_dxf.py | ACEPTADA · integrada (1 ronda) |
| 053 | [Pérdidas por infiltración (Villón cap. 2)](053-perdidas-infiltracion-villon.md) | codex | `infiltracion.js`, `memoriaInfiltracion.js`, `Infiltracion.js`, `menu.js`, `iconos.js`, `App.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 054 | [Toma de canal a canal (Villón cap. 10)](054-toma-canal-a-canal-villon.md) | codex | `tomaCanal.js`, `memoriaTomaCanal.js`, `TomaCanal.js`, `sifon.js`, `menu.js`, `iconos.js`, `App.js`, `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 055 | [Rápida: curvas I-II, trayectoria y colchón (Villón cap. 3)](055-rapida-villon-colchon.md) | codex | `rapidas.js`, `memoriaRapida.js`, `herramientas.js`, `Rapidas.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 056 | [Lámina de la rápida según Villón](056-lamina-rapida-villon.md) | codex | `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 057 | [Vertedero lateral según Villón](057-vertedero-lateral-villon.md) | codex | `aforos.js`, `herramientas.js`, `memoriaAforo.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 058 | [Caída vertical completa según Villón](058-caida-vertical-completa-villon.md) | codex | `rapidas.js`, `memoriaRapida.js`, `herramientas.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 059 | [Vertedero lateral (Villón): pantalla y lámina](059-vertedero-lateral-villon-pantalla-lamina.md) | codex | `Caudales.js`, `herramientas.js`, `planos.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 060 | [Lámina de la caída vertical según Villón](060-lamina-caida-vertical-villon.md) | codex | `planos.js`, `vista3d.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 061 | [Vertedero lateral (Villón): régimen supercrítico](061-vertedero-lateral-supercritico.md) | codex | `aforos.js`, `herramientas.js`, `Caudales.js`, `memoriaAforo.js`, `planos.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (1 ronda) |
| 062 | [Rápida trapezoidal](062-rapida-trapezoidal.md) | codex | `rapidas.js`, `memoriaRapida.js`, `herramientas.js`, `planos.js`, `validar_dxf.py`, pruebas | ACEPTADA · integrada (2 rondas) |
| 063 | [Esquema fijo y 3D girable](063-esquema-fijo-3d-girable.md) | codex | `App.js`, `panelEsquema.js`, pantallas, `vista3d.js`, `encuadre.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 064 | [Planta en el panel, todas las estructuras](064-planta-en-panel-todas.md) | codex | `planos.js`, `vista3d.js`, pantallas, `App.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 065 | [Rótulos de planta en el panel](065-rotulos-planta-panel.md) | codex | `planos.js` (svgPlanta), pruebas | ACEPTADA · integrada (1 ronda) |
| 066 | [Optimizar diseño](066-optimizar-diseno.md) | codex | `optimizar.js`, `variablesDiseno.js`, pantallas, pruebas | ACEPTADA · integrada (1 ronda) |
| 067 | [Pulido de Optimizar](067-optimizar-pulido.md) | codex | `optimizar.js`, `variablesDiseno.js`, pruebas | ACEPTADA · integrada (1 ronda) |
| 068 | [Ancho mínimo, espesores y cambio climático](068-ancho-minimo-y-cambio-climatico.md) | codex | módulos de cálculo, `revestimientos.js`, `variablesDiseno.js`, tomas, pruebas | ACEPTADA · integrada (3 rondas) |
| 070 | FRAVA Agua (app 9/10): estructura y Población y caudales (NB 689) | codex | apps/frava-agua/**, frava-canal Inicio/iconos/menu/leads | ACEPTADA · integrada (2 rondas) |
| 071 | FRAVA Agua: aducción por gravedad (NB 689, Reglamento) | codex | apps/frava-agua calc/draw/pantallas aducción y tuberías | ACEPTADA · integrada (1 ronda) |
| 072 | FRAVA Agua: lámina del perfil de aducción con guitarra, DXF y 3D; correcciones de la 071 | codex | laminaAduccion, vista3dAduccion, Aduccion, tools DXF agua | ACEPTADA · integrada (2 rondas) |
| 073 | FRAVA Agua: tanque de almacenamiento y cámara rompe-presión | codex | tanque, rompePresion, planosAgua, vista3dAgua, pantallas | ACEPTADA · integrada (5 rondas) |
| 074 | FRAVA Agua: red de distribución (Hardy Cross) y EPANET; correcciones CRP/tanque | codex | red, epanet, plantaRed, memoriaRed, Red | ACEPTADA · integrada (2 rondas) |
| 075 | FRAVA Agua: alcantarillado sanitario (caudales, colectores, NB 688 2007); correcciones planta de red | codex | sanitario, colector, memoriaSanitario, Sanitario, plantaRed | ACEPTADA · integrada (1 ronda) |
| 076 | FRAVA Agua: lámina del colector, SWMM .inp, 3D cámara de inspección; memorias con encabezado y numeración propios | codex | laminaColector, swmm, vista3dCamara, documentoAgua, memorias agua | ACEPTADA · integrada (2 rondas) |
| 077 | FRAVA Agua: drenaje pluvial (racional, IDF, colectores, sumideros); lámina del colector alineada y lámina de cámara | codex | pluvial, sumideros, Pluvial, Sumidero, laminaColector, laminaCamara | ACEPTADA · integrada (1 ronda) |
| 078 | FRAVA Agua: captación de vertiente y toma de río (Reglamento de captación); correcciones pluvial y cámara | codex | captacion, planosCaptacion, Captacion, pluvial, laminaCamara | ACEPTADA · integrada (5 rondas) |
| 079 | FRAVA Agua: cierre — tubería de salida y canaleta en el corte de la cámara de inspección | codex | laminaCamara | ACEPTADA · integrada (1 ronda) |
| 080 | FRAVA Agua: entrada de todas las redes por tabla PUNTO, NORTE, ESTE, Z, DESCRIPCIÓN, ANT. 1–4 | codex | tablaPuntos, TablaPuntos, Red, Sanitario, Pluvial, Aduccion | ACEPTADA · integrada (1 ronda) |
| 081 | FRAVA Agua: plantilla Excel por red; copiar, pegar e importar .xlsx/.csv por encabezados; MATERIAL/C en red y n/escurrimiento en pluvial | codex | tablaPuntos, plantillas, xlsx, TablaPuntos | ACEPTADA · integrada (1 ronda) |
| 082 | FRAVA Agua: exportar a SewerCAD/StormCAD (ModelBuilder), WaterCAD (ModelBuilder + EPANET) y Civil 3D (LandXML, PNEZD, polilíneas 3D) | codex | exportaciones, Exportaciones, Sanitario, Pluvial, Red, Aduccion | ACEPTADA · integrada (1 ronda) |
| 083 | FRAVA Agua: planilla SewerCAD/StormCAD para verificar el diseño (hojas Verificacion, Comparacion y Resultados SewerCAD, Known Flow) | codex | exportaciones, xlsx | ACEPTADA · integrada (1 ronda) |
| 084 | FRAVA Agua: Plant 3D — P&ID esquemático DXF, listas para Data Manager y PCF (PLANTPCFTOPIPE); formato numérico de verificación | codex | plant3d, exportaciones, xlsx | ACEPTADA · integrada (2 rondas) |
| 085 | FRAVA Agua: Plant 3D — codos/tees PCF con geometría real (sin piezas de longitud cero) y P&ID sin superposiciones, con símbolos de válvula y cuadro de datos | codex | plant3d | ACEPTADA · integrada (1 ronda) |
| 086 | FRAVA Agua: memorias alineadas con los Cuadros 1 (NB 688 sanitario, Reg. 2010 pluvial), «Datos de entrada» en todas, verificación por nudo/tramo en red; área tributaria opcional en sanitario | codex | sanitario, tablaPuntos, memorias, pantallas | ACEPTADA · integrada (1 ronda) |
| 087 | FRAVA Agua: decimales del Cuadro 1 sanitario (área 3, qu 4 en L/s·ha / 6 en L/s·m) | codex | memoriaSanitario | ACEPTADA · integrada (1 ronda) |
| 088 | FRAVA web: Agua y Canal como sitio estático en apps.frava.com.bo (react-native-web, archivos/descargas/impresión por plataforma, portada, construir.sh) | codex | app.json, *.web.js, web/ | ACEPTADA · implementada por Claude |
| 089 | FRAVA Vial (app 8): motor hidráulico de alcantarilla cajón (HDS-5: control de entrada y salida, remanso, sobrevertido, velocidad de salida) y cuneta en V (HEC-22 4.ª ed.), multiplicador climático | codex | apps/frava-vial/src/calc, tools/casos_vial.js | ACEPTADA · integrada (1 ronda) |
| 090 | FRAVA Vial: app Expo (pantallas cajón y cuneta, registro), memorias con curva de desempeño, versión web /vial/; estado hidráulico con Qcajon en sobrevertido | codex | apps/frava-vial, web/construir.sh, web/inicio | ACEPTADA · integrada (5 rondas; validador corregido por Claude) |
| 091 | FRAVA Vial: estructura de la alcantarilla cajón (AASHTO LRFD 7.ª ed.): cargas DC/EV/EH/LS/LL+IM, marco, envolvente, armadura, cortante, fisuración y suelo; pantalla y memoria | codex | apps/frava-vial | ACEPTADA · integrada (1 ronda) |
| 092 | FRAVA Vial: láminas A3 DXF del cajón (corte con armado, perfil, isométrica) y de la cuneta; LandXML 1.2 y DXF 3D georreferenciado para Civil 3D | codex | apps/frava-vial | ACEPTADA · integrada (5 rondas; la traba fue del validador) |
| 093 | FRAVA Pavimento (app 7): motor AASHTO 1993 flexible y rígido: LEF, tránsito W18, SN por capas, k compuesto y espesor de losa | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 094 | FRAVA Pavimento: app Expo (tránsito, flexible y rígido), memorias FP-, web en /pavimento/ | codex | apps/frava-pavimento, web | ACEPTADA · integrada (1 ronda) |
| 095 | FRAVA Pavimento: lámina A3 de sección típica y detalle de capas; CSV de parámetros para el corredor de Civil 3D | codex | apps/frava-pavimento, apps/frava-canal (plantilla) | ACEPTADA · integrada (1 ronda) |
| 096 | FRAVA Muro (app 6): motor de empujes, muro en voladizo, gravedad, gavión y taludes (Bishop) | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 097 | FRAVA Muro: app Expo (voladizo, gravedad, gavión y talud), memorias FM-, web en /muro/ | codex | apps/frava-muro, web | ACEPTADA · integrada (1 ronda) |
| 098 | FRAVA Muro: láminas del muro en voladizo, de gravedad, de gaviones y del talud con su círculo crítico | codex | apps/frava-muro, plantilla de láminas | ACEPTADA · integrada (5 rondas; el defecto era del validador de Claude) |
| 099 | FRAVA Zapata (app 1): motor de zapata aislada (presiones, cortante, punzonamiento, flexión, dimensionado) | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 100 | FRAVA Zapata: app Expo con pantallas, memorias de cálculo y versión web | codex | apps/frava-zapata, web | ACEPTADA · integrada (1 ronda) |
| 101 | FRAVA Zapata: lámina de la zapata con su armado y planilla de aceros | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 102 | FRAVA Columna (app 3): motor del diagrama de interacción, verificación uniaxial y biaxial (Bresler) y esbeltez | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 103 | FRAVA Columna: app Expo con el diagrama de interacción dibujado, memorias y versión web | codex | apps/frava-columna, web | ACEPTADA · integrada (1 ronda) |
| 104 | FRAVA Columna: lámina de la columna con su diagrama y planilla de aceros | codex | apps/frava-columna, plantilla de láminas | ACEPTADA · integrada (1 ronda) |
| 105 | FRAVA Viga (app 4): motor de flexión, cortante con estribos y flecha (Branson) de una viga rectangular | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 106 | FRAVA Viga: app Expo con pantallas, memorias de cálculo y versión web | codex | apps/frava-viga, web | ACEPTADA · integrada (1 ronda) |
| 107 | FRAVA Viga: lámina de la viga con su armado y planilla de aceros | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 108 | FRAVA Losa (app 5): motor de la losa en dos direcciones por coeficientes (Método 3) y del método directo | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 109 | FRAVA Losa: app Expo con pantallas, memorias de cálculo y versión web | codex | apps/frava-losa, web | ACEPTADA · integrada (1 ronda) |
| 110 | FRAVA Losa: lámina del panel con su armado y planilla de aceros | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 111 | FRAVA Viga versión 2: sección T y L, dos capas y tabla de alternativas hasta 15 m | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 112 | FRAVA Viga versión 2: pantallas y memorias de sección T y L, dos capas y alternativas hasta 15 m | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 113 | FRAVA Losa versión 2: maciza en una dirección, voladizo y nervada vaciada en sitio (motor) | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 114 | FRAVA Losa versión 2: pantallas y memorias de losa en una dirección, voladizo y nervada | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 115 | FRAVA Zapata versión 2: zapata combinada y cabezal de pilotes (motor) | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 116 | FRAVA Zapata versión 2: pantallas y memorias de zapata combinada y cabezal; acero mínimo según fy | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 117 | FRAVA Columna versión 2: sección circular y refuerzo transversal (motor) | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 118 | FRAVA Columna versión 2: pantallas y memorias de la sección circular y del refuerzo transversal | codex | apps/frava-columna, web | ACEPTADA · integrada (1 ronda) |
| 119 | FRAVA Muro versión 2: armado del muro en voladizo (motor) | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 120 | FRAVA Muro versión 2: pantalla y memoria del armado del muro en voladizo | codex | apps/frava-muro, web | ACEPTADA · integrada (1 ronda) |
| 121 | FRAVA Pavimento versión 2: análisis de la losa rígida, juntas, pasadores y barras de amarre (motor) | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 122 | FRAVA Pavimento versión 2: pantallas y memorias de la losa rígida, juntas, pasadores y barras de amarre | codex | apps/frava-pavimento, web | ACEPTADA · integrada (1 ronda) |
| 123 | FRAVA Muro versión 2: lámina del armado del muro en voladizo | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 124 | FRAVA Columna versión 2: lámina y planilla de aceros de la columna circular | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 125 | FRAVA Viga versión 2: lámina y planilla de aceros de la viga T, L y de dos capas | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 126 | FRAVA Losa versión 2: lámina y planilla de aceros de la losa en una dirección y de la losa nervada | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 127 | FRAVA Zapata versión 2: lámina y planilla de aceros de la zapata combinada y del cabezal de pilotes | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 128 | FRAVA Pavimento versión 2: lámina y planilla de las juntas del pavimento de hormigón | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 129 | Portada web: apps por especialidad e ícono propio para cada una | antigravity | web/inicio | ACEPTADA · integrada (1 ronda) |
| 130 | FRAVA Columna: nombres de ingeniería en lugar de nombres internos | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 131 | FRAVA Losa: vigueta pretensada SOBOPRET (motor) | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 132 | FRAVA Losa: vigueta pretensada, pantalla, memoria, lámina y materiales | codex | apps/frava-losa | ACEPTADA · integrada (2 rondas con código) |
| 133 | FRAVA Mezclas: app nueva, ACI 211.1 comparado con la norma boliviana | codex | apps/frava-mezclas | ACEPTADA · integrada (1 ronda con código) |
| 134 | FRAVA Columna: acero armado y madera, motor, pantallas y memorias | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 135 | FRAVA Zapata: capacidad del pilote y del grupo desde los estratos | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 136 | FRAVA Pavimento: rígido por PCA 1984, fatiga y erosión con espectro de ejes | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 137 | FRAVA Pavimento: pisos industriales sobre suelo con macrofibra (TR34) | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 138 | FRAVA Columna: lámina, DXF y materiales de las columnas de acero y madera | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 139 | FRAVA Zapata: lámina, DXF y materiales del pilote y del grupo | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 140 | Portada web: FRAVA Mezclas y las funciones de la versión 2 | antigravity | web/inicio | ACEPTADA · integrada (1 ronda) |
| 141 | Ícono propio en cada app y rótulos de la memoria de pisos | codex | apps/*/assets, apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 142 | Rediseño de la portada: buscador, filtros y modo claro y oscuro | antigravity | web/inicio | ACEPTADA · integrada (1 ronda) |
| 143 | Pulido visual de la portada: barra superior, espaciado y un solo color de enlace | antigravity | web/inicio | ACEPTADA · integrada (1 ronda) |
| 144 | Rediseño de las diez apps con el estilo de la portada | codex | apps/frava-canal/src/ui, apps/*/App.js, apps/*/src/ui | ACEPTADA · integrada (1 ronda) |
| 145 | Modo oscuro en las diez apps | codex | apps/frava-canal/src/ui, apps/*/App.js, apps/*/src/ui | ACEPTADA · integrada (1 ronda) |
| 146 | Memorias: resumen, valor calculado frente al límite y formato único | codex | apps/*/src/draw (memorias), apps/*/src/ui | ACEPTADA · integrada con la 147 (1 ronda) |
| 147 | Memorias: segunda vuelta de la 146 (flexión, cortante, qué rige y resumen) | codex | apps/*/src/draw (memorias), apps/*/src/ui, apps/*/test | ACEPTADA · integrada (1 ronda) |
| 148 | Láminas de Viga, Zapata, Columna, Losa y Muro: hoja aprovechada, texto ISO 3098 y armado en 3D | codex | apps/*/src/draw (láminas), apps/*/test | ACEPTADA · integrada (1 ronda) |
| 149 | Láminas de Vial, Pavimento y Agua con la composición nueva, y remates de las estructurales | codex | apps/*/src/draw (láminas), apps/*/test | CAMBIOS · sigue en la 150 |
| 150 | Láminas de Vial, Pavimento y Agua: segunda vuelta de la 149 | codex | apps/*/src/draw (láminas), apps/*/test | ACEPTADA · integrada (1 ronda) |
| 151 | Láminas de Canal con la composición nueva, y remates de Vial y Agua | codex | apps/frava-canal/src/draw (láminas), apps/frava-{vial,agua}/src/draw, test | CAMBIOS · sigue en la 152 |
| 152 | Láminas de Canal, segunda vuelta | codex | apps/frava-canal/src/draw (láminas), apps/frava-{vial,agua}/src/draw, test | CAMBIOS · sigue en la 153 |
| 153 | Cada texto en su cota (láminas de Canal) | codex | apps/frava-canal/src/draw/planos.js, test | ACEPTADA · integrada (1 ronda) |
| 154 | Todas las herramientas abren con un ejemplo resuelto | codex | apps/frava-agua (ui, draw), apps/frava-{muro,zapata,losa} (ui) | SIGUE EN 155 |
| 155 | Flechas de corte y remates de Agua | codex | apps/frava-agua (ui, draw), apps/frava-{muro,zapata,losa} | ACEPTADA · integrada (1 ronda) |
| 156 | Memorias con desarrollo numérico (zapata aislada y viga) | codex | apps/frava-canal/src/draw/controlDocumento.js, apps/frava-{zapata,viga}/src/draw, test | ACEPTADA · integrada con la 157 |
| 157 | Desarrollo numérico: cifras y el resto de zapatas y vigas | codex | apps/frava-canal/src/draw/controlDocumento.js, apps/frava-{zapata,viga}/src/draw, test | ACEPTADA · integrada (1 ronda) |
| 158 | Desarrollo numérico en muros y losas | codex | apps/frava-{canal,muro,losa,viga,zapata}/src/draw, test; muro/src/calc/talud.js | ACEPTADA · integrada (1 ronda) |
| 159 | Desarrollo numérico en columnas; láminas de acero y madera | codex | apps/frava-columna/src/draw, apps/frava-{canal,zapata,viga,losa,muro}/src/draw | ACEPTADA · integrada (1 ronda) |
| 160 | Desarrollo numérico en pavimentos y obras viales | codex | apps/frava-{pavimento,vial,columna}/src/draw, vial/src/calc/cajonEstructura.js | ACEPTADA · integrada (1 ronda) |
| 161 | Desarrollo numérico en Canal: flujo, transiciones y cruces | codex | apps/frava-canal/src/draw, apps/frava-pavimento/src/draw/desarrolloPiso.js | CAMBIOS · sigue en la 162 |
| 162 | Desarrollo numérico en Canal: tomas, rápidas, aforos y obras | codex | apps/frava-canal/src/draw, apps/frava-canal/test | ACEPTADA · integrada (1 ronda) |
| 163 | Desarrollo numérico en Agua y Mezclas | codex | apps/frava-agua/src/draw, apps/frava-mezclas/src/draw | CAMBIOS · sigue en la 164 |
| 164 | Verificaciones completas en Agua y cierre de la 163 | codex | apps/frava-agua/src/draw, apps/frava-agua/test | ACEPTADA · integrada (1 ronda) |
| 165 | Agua: la aducción pasa sus datos al tanque y a la cámara rompe presión | codex | apps/frava-agua/App.js, src/ui, src/draw, test | ACEPTADA · integrada (1 ronda) |
| 166 | Agua: cámaras de purga de aire y de purga de lodos | codex | apps/frava-agua (src/calc/camarasPurga.js, src/ui, src/draw, test) | Integrada con la 168 |
| 167 | Cierre de las cámaras de purga: planos legibles y dos reglas de cálculo | codex | apps/frava-agua (src/calc/camarasPurga.js, src/ui, src/draw, test) | Integrada con la 168 |
| 168 | Cámaras de aire con destino tanque y campos que no se vacían | codex | apps/frava-agua (src/calc/camarasPurga.js, src/ui, src/draw, test) | ACEPTADA · integrada (1 ronda) |
| 169 | DXF legibles sobre fondo oscuro y sobre papel | codex | plantilla y dxfLamina.js de Canal; src/draw de las apps con planos | ACEPTADA · integrada (1 ronda) |
| 170 | Vista previa 3D, planta y perfil, y mapas de isovalores: base común y Zapata | codex | apps/frava-canal (isovalores.js, vista3d.js, panelEsquema.js), apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 171 | Mezclas asfálticas en caliente por el método Marshall | codex | apps/frava-mezclas | Integrada con la 180 |
| 172 | Muro: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 173 | Columna: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 174 | Viga: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 175 | Losa: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 176 | Pavimento: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 177 | Vial: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-vial | ACEPTADA · integrada (1 ronda) |
| 178 | Canal: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-canal | ACEPTADA · integrada (1 ronda) |
| 179 | Agua: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-agua | ACEPTADA · integrada (1 ronda) |
| 180 | Mezclas: vista previa 3D, planta y perfil, mapas de isovalores y gráficas de diseño | codex | apps/frava-mezclas | ACEPTADA · integrada (1 ronda) |
| 182 | Portada: Mezclas también diseña asfalto | antigravity | web/inicio | ACEPTADA · integrada (1 ronda) |
| 181 | Cámaras de purga legibles en el celular y tres detalles de los mapas | codex | apps/frava-agua | ACEPTADA · integrada (1 ronda) |
| 183 | Agua: cuatro requisitos de la NB 689 en purgas y ventosas | codex | apps/frava-agua | ACEPTADA · integrada (1 ronda) |
| 184 | Columna: separación, grapas y empalmes de las barras longitudinales | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 185 | Columna: cortante y separación de estribos | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 186 | Columna: requisitos sísmicos de confinamiento | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 187 | Viga: cabida de las barras, anclajes, empalmes y acero de piel | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 188 | Viga: requisitos sísmicos de vigas de pórtico (DMO y DES) | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 189 | Losa: losa sin vigas con armado y punzonamiento, y separación por fisuración | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 190 | Zapata: aplastamiento, pasadores y anclaje de las barras | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 191 | Muro: combinaciones con sismo, gancho de la pantalla y planilla | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 192 | Pavimento: bases tratadas, época húmeda y seca, y contraste del tránsito | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 193 | Mezclas: aire medido, cemento para sulfatos, cloruros y mezclas de prueba | codex | apps/frava-mezclas | ACEPTADA · integrada (1 ronda) |
| 194 | Pavimento: comparación económica de alternativas por costo de ciclo de vida | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 195 | Todas las apps: dos decimales como máximo | codex | apps/frava-* | ACEPTADA · integrada (1 ronda) |
| 196 | Muro: comparación económica por costo de ciclo de vida | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 197 | Zapata: comparación económica por costo de ciclo de vida | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 198 | Columna: comparación económica por costo de ciclo de vida | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 199 | Viga: comparación económica por costo de ciclo de vida | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 200 | Losa: comparación económica por costo de ciclo de vida | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 201 | Canal: comparación económica por costo de ciclo de vida | codex | apps/frava-canal | ACEPTADA · integrada (1 ronda) |
| 202 | Agua: comparación económica por costo de ciclo de vida | codex | apps/frava-agua | ACEPTADA · integrada (1 ronda) |
| 203 | Vial: comparación económica por costo de ciclo de vida | codex | apps/frava-vial | ACEPTADA · integrada (1 ronda) |
| 204 | Mezclas: comparación económica por costo de ciclo de vida | codex | apps/frava-mezclas | ACEPTADA · integrada (1 ronda) |
| 205 | Muro: empuje de agua y dentellón en el muro en voladizo | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 206 | Muro: armado con agua, acero del dentellón y fisuración de la zapata | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 207 | Zapata: medianera con viga de enlace | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 208 | Zapata: corrida bajo muro | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 209 | Zapata: losa de cimentación | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 210 | Zapata: unión a tracción y punzonamiento con momento | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 211 | Losa: ábaco y descolgado en la losa sin vigas | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 212 | Losa: estribos de punzonamiento en la losa sin vigas | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 213 | Losa: refuerzo de las esquinas exteriores del panel | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 215 | Blood: el cálculo del panel de Losa en WebAssembly (piloto) | codex | blood/losa | ACEPTADA · integrada (1 ronda) |
| 216 | Pavimento flexible: módulo de base y subbase con el modelo k-θ | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 217 | Losa: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-losa | ACEPTADA · integrada (1 ronda) |
| 218 | Viga: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 219 | Zapata: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-zapata | ACEPTADA · integrada (1 ronda) |
| 220 | Muro: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-muro | ACEPTADA · integrada (1 ronda) |
| 221 | Columna: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 222 | Pavimento y Vial: cuantías en Verificaciones y separación de barras en cm | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |
| 223 | Viga: torsión combinada con cortante y flexión | codex | apps/frava-viga | ACEPTADA · integrada (1 ronda) |
| 224 | Columna: nudo viga–columna y columna fuerte–viga débil | codex | apps/frava-columna | ACEPTADA · integrada (1 ronda) |
| 225 | Agua: estación de bombeo e impulsión | codex | apps/frava-agua | ACEPTADA · integrada (1 ronda) |
| 226 | Pavimento flexible: verificación mecanicista (fatiga y ahuellamiento) | codex | apps/frava-pavimento | ACEPTADA · integrada (1 ronda) |

## Ciclo automático

Subir `codex/tareas/NNN-nombre.md` + `codex/tareas/NNN.pruebas.sh` a `cl_lfg/exciting-allen-0yl9w5` dispara
`.github/workflows/ciclo-codex-claude.yml`: Codex implementa → pruebas → Claude revisa → repite hasta
ACEPTADA (máx. 5 rondas). También se lanza a mano: Actions → ciclo-codex-claude → Run workflow.
