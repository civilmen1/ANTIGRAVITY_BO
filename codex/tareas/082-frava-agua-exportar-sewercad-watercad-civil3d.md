# 082 · FRAVA Agua: exportar a SewerCAD/StormCAD, WaterCAD y Civil 3D
Agente: codex
Archivos: apps/frava-agua/src/draw/exportaciones.js (nuevo), apps/frava-agua/src/ui/Exportaciones.js (nuevo), apps/frava-agua/src/ui/pantallas/Sanitario.js, apps/frava-agua/src/ui/pantallas/Pluvial.js, apps/frava-agua/src/ui/pantallas/Red.js, apps/frava-agua/src/ui/pantallas/Aduccion.js, apps/frava-agua/tools/exportaciones_agua.js (nuevo), apps/frava-agua/test/exportaciones.test.js (nuevo)
Depende de: 081 (integrada).

Pruebas: `codex/tareas/082.pruebas.sh`

## Pedido del usuario

> «También genera un archivo para exportar a SewerCAD, WaterCAD, Autodesk Civil 3D.»

El usuario escribió «Autodesk plan3d». Se interpreta como **Civil 3D**, el producto de Autodesk para redes de tubería. Plant 3D es para plantas industriales.

Ya existen `redEpanetInp` (`draw/epanet.js`, red de distribución) y `redSwmmInp` (`draw/swmm.js`, colector sanitario), y el DXF georreferenciado de la red. Reutilízalos; no los dupliques.

`tools/validar_exportaciones.py` lo escribió Claude: léelo, porque define nombres de hojas, encabezados y comprobaciones. No lo modifiques.

## Formatos

Todos los archivos se generan desde el **resultado calculado** (`r`) de cada pantalla. Usan coordenadas UTM reales (ESTE = X, NORTE = Y), metros, L/s y diámetros en mm, con punto decimal y sin separador de miles.

**Labels**

- Usa el PUNTO de la tabla y el id del tramo (`C3-C4`).
- Si un label tiene espacios u otros caracteres fuera de `[A-Za-z0-9_.-]`, sanéalo como hace `redEpanetInp`: guion bajo y sufijo `_2` si se repite.
- Registra el cambio en la hoja `Parametros` (o como comentario en los XML y `.inp`).

### 1. SewerCAD (sanitario) y StormCAD/SewerCAD (pluvial): Excel para ModelBuilder

Archivos `sanitario-sewercad.xlsx` y `pluvial-sewercad.xlsx`, escritos con `escribirXlsx` de `calc/xlsx.js`. Encabezados en la fila 1, sin títulos encima.

| Hoja | Columnas (exactas) | Contenido |
|---|---|---|
| `Manholes` | `Label, X, Y, Ground Elevation, Rim Elevation, Invert Elevation` | todas las cámaras menos la de descarga final. Rim = terreno. Invert = fondo de cámara calculado (`camara.fondo`) |
| `Outfalls` | `Label, X, Y, Ground Elevation, Invert Elevation` | la cámara de descarga final (sin tramo saliente) |
| `Conduits` | `Label, Start Node, Stop Node, Length, Diameter, Manning n, Start Invert Elevation, Stop Invert Elevation` | un tramo por fila: L horizontal, D en mm y soleras del tramo calculadas (`fondoA`, `fondoB`). Con una caída en la cámara, la solera del tramo no coincide con el fondo de la cámara: exporta la del tramo |
| `Sanitary Loads` (solo sanitario) | `Label, Load Type, Base Flow` | carga local por cámara en L/s: el caudal que se incorpora en esa cámara, es decir el Q del tramo que sale menos la suma de los Q de los tramos que llegan. Load Type = `Known Flow`. La suma de Base Flow es igual al caudal de salida de la red (`r.Qsalida`) |
| `Catchments` (solo pluvial) | `Label, Outflow Node, Area, Runoff Coefficient` | una subcuenca por tramo con área: `Label` = `A-<tramo>`, `Outflow Node` = cámara de inicio del tramo, Area en ha y C del tramo |
| `Parametros` | libre | datos de diseño usados (población, dotación, coeficientes, IDF, período de retorno…), unidades de cada columna y los pasos de importación (abajo) |

Pasos que van en `Parametros`, en español:

1. Abre ModelBuilder y crea una conexión «Excel 2007».
2. Importa en orden Manholes, Outfalls y Conduits; después Sanitary Loads o Catchments.
3. Mapea las columnas por nombre y fija las unidades: m, mm y L/s.
4. Key field: `Label`.
5. Alternativa para el sanitario: el `.inp` de SWMM que ya exporta la app se puede importar en SewerGEMS/SewerCAD (File › Import › SWMM).

`n` del tramo: el `n` del resultado; en sanitario, el n que usa hoy el cálculo. No inventes valores por material.

**No** agregues alertas de diámetro mínimo de 200 mm. La app sigue la NB 688 (100 mm, ver `codex/fuentes`).

### 2. WaterCAD (red de distribución y aducción): Excel para ModelBuilder y EPANET

Archivos `red-watercad.xlsx` y `aduccion-watercad.xlsx`:

| Hoja | Columnas (exactas) |
|---|---|
| `Junctions` | `Label, X, Y, Elevation, Demand` (Demand en L/s) |
| `Reservoirs` | `Label, X, Y, Elevation` (nivel de agua) |
| `Pipes` | `Label, Start Node, Stop Node, Length, Diameter, Material, Hazen-Williams C` (Diameter en mm, el D calculado o impuesto) |
| `Parametros` | datos de diseño, unidades y pasos: ModelBuilder › Excel; importar Reservoirs y Junctions antes que Pipes. Alternativa: WaterCAD › File › Import › EPANET con el `.inp` |

**Red de distribución.** Los nudos y tramos de `r`. El `.inp` ya existe (`redEpanetInp`); se ofrece en el mismo menú.

**Aducción, nuevo `aduccion.inp` (EPANET 2.2).**

- **Nudos:** los puntos de la tabla en su orden, con coordenadas reales.
- **Inicio:** `[RESERVOIRS]` con el nivel inicial (`r.entrada.inicial` o el que use el cálculo).
- **Final:** una unión con la demanda Q (L/s).
- **Tubos:** uno por tramo entre puntos consecutivos, con L horizontal, el D calculado para esa progresiva y el C del material.
  - Si la combinación de diámetros cambia dentro de un tramo, parte el tramo en la progresiva del cambio con un nudo intermedio, con coordenadas y cota interpoladas linealmente.
- **Cámaras rompe presión (`r.camaras`):** en su progresiva, interpola coordenadas y cota y pon una válvula **PBV** cuyo setting sea la carga que la cámara disipa según la app, de modo que aguas abajo la piezométrica coincida con la de la app.
  - Si con Darcy-Weisbach no puedes reproducir la app en EPANET, exporta con `Headloss D-W` y la rugosidad en mm.
  - Si no puedes reproducirla de ninguna manera, dilo en el PR. No ajustes el validador.
- **Opciones:** `[OPTIONS] Units LPS`, `Headloss H-W` o `D-W` según el método de la pantalla.

`resumen.json` (ver §5) trae las presiones de la app en cada nudo del `.inp`. El validador simula con WNTR y exige una diferencia de 0,10 m como máximo.

### 3. Civil 3D

**Redes por gravedad (sanitario y pluvial): LandXML 1.2 con pipe network.** Archivos `sanitario-civil3d.xml` y `pluvial-civil3d.xml`. Civil 3D los importa con Insertar › LandXML y crea la red de tuberías.

```xml
<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="AAAA-MM-DD" time="hh:mm:ss">
  <Units><Metric areaUnit="squareMeter" linearUnit="meter" volumeUnit="cubicMeter"
    temperatureUnit="celsius" pressureUnit="kiloPascals" diameterUnit="millimeter"/></Units>
  <Project name="…"/>
  <Application name="FRAVA Agua" version="…"/>
  <PipeNetworks>
    <PipeNetwork name="Sanitario" pipeNetType="sanitary">   <!-- pluvial: name="Pluvial" pipeNetType="storm" -->
      <Structs>
        <Struct name="C1" elevRim="3802.400" elevSump="3801.200">
          <Center>8175000.250 590000.500</Center>            <!-- NORTE ESTE -->
          <CircStruct diameter="1200"/>                        <!-- diámetro interior de la cámara que usa la app -->
          <Invert elev="3801.200" flowDir="out" refPipe="C1-C2"/>
        </Struct>
      </Structs>
      <Pipes>
        <Pipe name="C1-C2" refStart="C1" refEnd="C2" length="80.000" slope="0.012">
          <CircPipe diameter="200" thickness="…" material="PVC"/>
        </Pipe>
      </Pipes>
    </PipeNetwork>
  </PipeNetworks>
</LandXML>
```

- `Center` va en orden **Norte Este**, como pide LandXML.
- Cada `Struct` lleva un `Invert` por tubo: `flowDir="out"` en la cámara de inicio con la solera inicial del tramo, y `flowDir="in"` en la de llegada con la solera final.
- `elevSump` = fondo de la cámara.
- Diámetro de cámara: el que use `laminaCamara.js` o el criterio ya codificado. Si no hay uno, no pongas `CircStruct`, pero entonces dilo en el PR.
- Material: el de la pantalla. `thickness` solo si la app lo conoce; si no, omítelo.

**Redes a presión (red y aducción).** Civil 3D no importa redes a presión desde LandXML. Se entregan:

- **`red-tuberias3d.dxf` y `aduccion-tuberias3d.dxf`:** una `POLYLINE` 3D por tramo, por el eje de la tubería: cota de terreno menos el recubrimiento de la pantalla (aducción), o cota del nudo menos recubrimiento (red, 1,00 m si la pantalla no tiene ese dato; anótalo en `Parametros`).
  - Capa `TUB-<diámetro mm>`, por ejemplo `TUB-110`.
  - R2010, coordenadas UTM en model space, sin layout ni cajetín.
  - En Civil 3D: «Crear red a presión desde objeto».
- **Puntos PNEZD de las 4 redes:** `red-puntos.csv`, `aduccion-puntos.csv`, `sanitario-puntos.csv` y `pluvial-puntos.csv`.
  - Formato `P,N,E,Z,D` separado por coma, sin encabezado, con punto decimal.
  - Una fila por PUNTO de la tabla con su cota de terreno; D = DESCRIPCIÓN, o el PUNTO si está vacía.
  - Es el formato «PNEZD (comma delimited)» de Civil 3D.

## 4. Interfaz

`ui/Exportaciones.js`: un bloque «Exportar a otros programas», bajo los botones de memoria y planos de cada pantalla (Sanitario, Pluvial, Red, Aducción). Cada botón genera el archivo y lo comparte con `pedirDescarga(…, 'exportar-<formato>-<red>')`:

| Pantalla | Botones |
|---|---|
| Sanitario | SewerCAD (.xlsx) · SWMM (.inp), el que ya existe, movido aquí · Civil 3D (LandXML) · Puntos PNEZD (.csv) |
| Pluvial | StormCAD/SewerCAD (.xlsx) · Civil 3D (LandXML) · Puntos PNEZD (.csv) |
| Red | WaterCAD (.xlsx) · EPANET/WaterCAD (.inp), el que ya existe, movido aquí · Civil 3D polilíneas 3D (.dxf) · Puntos PNEZD (.csv) |
| Aducción | WaterCAD (.xlsx) · EPANET/WaterCAD (.inp) · Civil 3D polilíneas 3D (.dxf) · Puntos PNEZD (.csv) |

- Los botones quedan deshabilitados si el cálculo no es válido.
- Una línea de ayuda por programa, por ejemplo «SewerCAD: ModelBuilder › Excel; importa Manholes, Outfalls y Conduits en ese orden».
- Usa `escribirBytes` y `escribirTexto` existentes, con los tipos MIME: xlsx, `application/xml`, `text/plain` y `text/csv`.
- El `.dxf` usa el generador DXF ya existente en el repositorio (`draw/planosAgua.js` o el de canal, `dxf.js`). Revisa cuál admite POLYLINE 3D; si ninguno, agrega una función pequeña en `exportaciones.js` que escriba R2010 con las tablas mínimas y pase `ezdxf.audit`.

## 5. Herramienta y pruebas

`tools/exportaciones_agua.js`:

- calcula los casos `colector_largo` (sanitario), `colector_pluvial`, `red_cerrada` y un caso de aducción **con al menos una cámara rompe presión** de `tools/casos_agua.js`;
- escribe en `tools/salida/exportaciones/` los 14 archivos de arriba y `resumen.json`:

```json
{ "sanitario": { "camaras": N, "tramos": N, "puntos": N, "Qsalida": L/s },
  "pluvial":   { "camaras": N, "tramos": N, "puntos": N, "area_ha": ha },
  "red":       { "tramos": N, "puntos": N, "demanda": L/s },
  "aduccion":  { "tramos": N_tubos_dxf, "puntos": N, "demanda": L/s, "presiones": { "<nudo .inp>": m.c.a., … } } }
```

`resumen.json` sale del resultado de la app, no de los archivos exportados.

`test/exportaciones.test.js`:

1. Encabezados y hojas exactos de cada xlsx (leídos con `leerXlsx`).
2. Sanitario: suma de Base Flow = `r.Qsalida`; una sola fila en Outfalls; soleras de Conduits = `fondoA` y `fondoB`.
3. Pluvial: suma de áreas = área total de la tabla; Outflow Node = cámara de inicio.
4. LandXML: está bien formado (parsea el texto con una expresión regular sencilla o reutiliza el lector de `xlsx.js`); `Center` en orden N E; un `Invert` out y uno in por tubo.
5. Labels con espacio (`C 1`) se sanean sin colisiones y quedan registrados.
6. PNEZD: el número de filas es el número de puntos y el orden es P,N,E,Z,D.
7. `aduccion.inp`: tiene un PBV por cámara rompe presión y nudos intermedios en los cambios de diámetro.

## Fuera de alcance

- Cambios en motores, criterios, memorias o láminas.
- Archivos nativos `.stsw`/`.wtg` de Bentley, `.dwg` o pressure networks nativas de Civil 3D.
- Importar desde esos programas.
- Tocar `apps/frava-canal`, `.github/`, `tools/validar_exportaciones.py` o `tools/validar_plantillas.py`.
- Dependencias nuevas.
