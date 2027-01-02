# Catálogo funcional inicial y selección de herramientas

No es un ranking mundial ni una afirmación de cuota de mercado. Es una lista semilla de herramientas candidatas; verifica documentación oficial, disponibilidad, versión, licencia, API y adecuación antes de utilizarlas. La inclusión no significa que estén instaladas o conectadas.

| Área | Candidatos comerciales | Candidatos abiertos o gratuitos a verificar |
|---|---|---|
| Edificios y estructuras | ETABS, SAP2000, SAFE, Robot, RFEM, CYPECAD | OpenSees, Code_Aster, CalculiX |
| Puentes | CSiBridge, MIDAS Civil, SOFiSTiK | OpenSees y flujos específicos verificados |
| Geotecnia | PLAXIS, GeoStudio, FLAC, Rocscience | Herramientas abiertas específicas según problema |
| Hidrología e inundación | InfoWorks ICM, MIKE | HEC-HMS, HEC-RAS, SWMM |
| Redes | WaterGEMS, SewerGEMS, InfoWorks ICM | EPANET, SWMM |
| Vías y terreno | Civil 3D, OpenRoads Designer | QGIS, GRASS GIS y extensiones verificadas |
| GIS y teledetección | ArcGIS Pro, servicios de Earth Engine según condiciones | QGIS, GDAL, rasterio, GeoPandas |
| BIM y coordinación | Revit, Tekla Structures, Navisworks | Bonsai, IfcOpenShell, FreeCAD |
| Programación y documentación | Excel, herramientas de planificación y costos disponibles localmente | Python, NumPy, SciPy, pandas, SymPy, Jupyter, python-docx, openpyxl, ReportLab |

No todos los candidatos abiertos sustituyen funcionalmente a los comerciales. Selecciona por prestaciones verificadas y casos de prueba, no por equivalencia nominal.

## Fuentes oficiales iniciales comprobadas para esta versión
- CSI: https://www.csiamerica.com/developer — confirma API para ETABS, SAP2000, CSiBridge y SAFE; consultar ayuda de la versión instalada para firmas.
- CSI OAPI FAQ: https://wiki.csiamerica.com/display/kb/OAPI+FAQ — ubicación de documentación de API.
- USACE: https://www.hec.usace.army.mil/confluence/rasdocs — manuales de usuario y referencia de HEC-RAS.
- Bentley: https://www.bentley.com/es/ — catálogo inicial para localizar páginas de PLAXIS y OpenRoads; validar detalles en sus manuales.

## Registro de compatibilidad
Herramienta | Versión instalada | Versión oficial consultada | Sistema operativo | Licencia | API/formato | Operación requerida | Prueba ejecutada | Resultado | Fecha.
Si una capacidad no está comprobada, no generes una llamada supuestamente ejecutable como si estuviera validada.

## Selección
Primero lo disponible y suficiente. Para tareas simples usa cálculo analítico o script trazable; para mecanismos complejos un solver apropiado. No migres un proyecto estable a la última versión sin verificar cambios de resultados y compatibilidad.
