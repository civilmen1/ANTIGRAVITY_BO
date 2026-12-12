# 084 · FRAVA Agua: AutoCAD Plant 3D — P&ID del sistema, listas para el Data Manager y PCF para tubería 3D
Agente: codex
Archivos: apps/frava-agua/src/draw/plant3d.js (nuevo), apps/frava-agua/src/draw/exportaciones.js, apps/frava-agua/src/calc/xlsx.js, apps/frava-agua/src/ui/Exportaciones.js, apps/frava-agua/src/ui/pantallas/Aduccion.js, apps/frava-agua/src/ui/pantallas/Red.js, apps/frava-agua/tools/exportaciones_agua.js, apps/frava-agua/test/plant3d.test.js (nuevo)
Depende de: 082 y 083 (integradas). El usuario confirmó que se mantienen también las exportaciones a Civil 3D de la 082.

Pruebas: `codex/tareas/084.pruebas.sh`

## Pedido del usuario

> «Para hacer P&ID en Plant 3D.»

## Qué admite Plant 3D (verificado en la ayuda de Autodesk)

- **Tubería 3D desde PCF.** El comando `PLANTPCFTOPIPE` (Inicio › Inserción de piezas › PCF to Pipe) crea tubería 3D a partir de archivos PCF de Plant 3D o de otros programas. Los specs del PCF que no tengan equivalente en el proyecto se mapean o caen en un spec comodín (placeholder), y quedan anotados en `\Plant_3D_Models\logs`.
  Ayuda: «About importing PCF files into the 3D model»; «PCF to Pipe dialog box».
- **P&ID.** El Data Manager importa XLS, XLSX y CSV, pero solo **actualiza propiedades de objetos que ya existen** en el proyecto: los empareja por PnPID y por el nombre de hoja de una exportación previa. **No crea símbolos inteligentes.** No hay una vía documentada para generar un P&ID inteligente desde Excel; haría falta un complemento con el SDK de Plant (.NET), que queda fuera de esta tarea.

Por eso la tarea entrega tres cosas:

1. un **P&ID esquemático en DXF** del sistema, para usar de base, calcar o convertir;
2. las **listas de líneas, equipos y válvulas** en Excel, para llenar las propiedades después de dibujar los símbolos inteligentes;
3. un **PCF por línea** para crear la tubería 3D con `PLANTPCFTOPIPE`.

## 1. P&ID esquemático (`sistema-pid.dxf`)

Diagrama de flujo del sistema por gravedad, sin escala y de izquierda a derecha:

> captación → aducción (válvulas de aire y de purga, cámaras rompe presión) → tanque → red de distribución, más el colector sanitario y la descarga si existen

Datos de cada componente:

- **Símbolos:** bloques simples dibujados con el mismo generador DXF de la app.
  - Válvula de compuerta y válvula de aire: ISA 5.1 o ISO 10628. Cita en el PR la figura de la norma que sigas. Si no la tienes, dibuja un rectángulo rotulado y dilo en el PR.
  - Cámara rompe presión, tanque, captación y medidor: rectángulo rotulado.
- **Etiquetas:** cada línea lleva `<servicio>-<DN>-<material>-<n°>`, por ejemplo `AP-110-PVC-001`. Los equipos llevan `CAP-01`, `CRP-01`, `TK-01`; las válvulas `VA-01` (aire), `VP-01` (purga) y `VC-01` (compuerta).
- **Capas:** `PID-LINEA`, `PID-EQUIPO`, `PID-VALVULA`, `PID-TEXTO`, con plumillas ISO 128 como en las láminas actuales.
- **Formato:** R2010, A3 horizontal, con cajetín de la app (`documentoAgua`). Sin la palabra «preliminar».

## 2. Listas para el Data Manager (`sistema-listas-pid.xlsx`)

Hojas con encabezados en inglés, como los de una exportación por defecto del Data Manager:

| Hoja | Columnas |
|---|---|
| `Lines` | Tag, Service, Size (mm), Spec, Material, From, To, Length (m), Design Flow (L/s), Max Static Pressure (m), Velocity (m/s) |
| `Equipment` | Tag, Type, Description, Elevation (m), Easting, Northing, Capacity |
| `Valves` | Tag, Type, Size (mm), Line Tag, Station (m), Elevation (m) |
| `Instrucciones` | ver abajo |

La hoja `Instrucciones` explica:

- el Data Manager solo actualiza objetos existentes;
- primero hay que dibujar los símbolos con estos Tags;
- después, exportar desde el Data Manager, copiar las columnas y reimportar;
- no se deben renombrar las hojas exportadas.

**Datos:** salen del resultado de la app.

- Aducción: tramos por diámetro, válvulas de aire y de purga, cámaras rompe presión.
- Tanque: volumen y cota.
- Captación: el tipo y su caudal.
- Red: un resumen por diámetro.

Si alguna pantalla no está calculada, sus filas no aparecen.

## 3. PCF por línea (`aduccion.pcf`, `red.pcf`)

Formato PCF de Alias/ISOGEN:

- **Cabecera:** `ISOGEN-FILES ISOGEN.FLS`, `UNITS-BORE MM`, `UNITS-CO-ORDS MM`, `UNITS-WEIGHT KGS`, `UNITS-BOLT-DIA MM`, `UNITS-BOLT-LENGTH MM`.
- **Por línea:** `PIPELINE-REFERENCE <Tag>` y `PIPING-SPEC <material>`.
- **Componentes:**
  - `PIPE` con dos `END-POINT x y z DN` por tramo;
  - `ELBOW` con `CENTRE-POINT` en los quiebres del trazado (planta o perfil) mayores a 5°;
  - `TEE` en los nudos de la red donde se unen 3 tramos;
  - `VALVE` (`SKEY VVFL`) en las válvulas de purga y de compuerta, y las de aire como `VALVE` en una `TEE` con su DN.
- **Coordenadas.** Las UTM en mm tienen 10 cifras y pierden precisión en el modelo. Usa un origen local: resta el mínimo ESTE y el mínimo NORTE, redondeados a 1 000 m.
  - Escribe ese origen en un comentario al inicio del archivo (`MESSAGE-ROUND …` o línea que empiece con un espacio) y en `Parametros`.
  - Z = cota del eje de la tubería en mm (terreno menos recubrimiento), como en las polilíneas 3D de la 082.
- **Comprobación:** al leer el PCF y sumar el desplazamiento de origen, se recuperan las coordenadas UTM del eje con un error menor a 1 mm.

## 4. Interfaz

En el bloque «Exportar a otros programas»:

- **Aducción:** «Plant 3D: P&ID (.dxf)», «Plant 3D: listas P&ID (.xlsx)», «Plant 3D: tubería (PCF)».
- **Red:** «Plant 3D: tubería (PCF)».

Ayuda: «PCF: en Plant 3D usa PCF to Pipe (PLANTPCFTOPIPE) y mapea el spec. P&ID: el DXF es un esquema; los símbolos inteligentes se dibujan en Plant 3D y las listas se cargan con el Data Manager».

## 5. Pruebas

1. **PCF:** cabecera exacta y un `PIPE` por tramo. Los `END-POINT` encadenan: el final de un componente es el inicio del siguiente, salvo en las `TEE`. El DN coincide con el D del tramo. Al sumar el origen se recupera la coordenada UTM (error < 1 mm).
2. **DXF:** pasa `ezdxf audit`, tiene las capas `PID-*` y contiene un texto por cada Tag de las listas.
3. **Listas:** cada Tag de `Valves` y `Equipment` aparece en el DXF. El número de válvulas de aire y de purga es el de `r.valvulasAire` y `r.purgas`, y el de cámaras rompe presión el de `r.camaras`.

## 6. Archivos de salida y `resumen.json`

`tools/exportaciones_agua.js` escribe también en `tools/salida/exportaciones/` los archivos `sistema-pid.dxf`, `sistema-listas-pid.xlsx`, `aduccion.pcf` y `red.pcf`, con los mismos casos de la 082. El caso de aducción tiene válvulas de aire, purgas y al menos una CRP. Agrega a `resumen.json`, tomado del resultado de la app y no de los archivos:

```json
"plant3d": {
  "origen": [E0, N0],
  "valvulasAire": N, "purgas": N, "crp": N,
  "aduccion_tubos": N_tramos, "red_tubos": N_tramos,
  "aduccion_puntos": { "<PUNTO>": [ESTE, NORTE, cota_eje], … },
  "red_puntos": { "<PUNTO>": [ESTE, NORTE, cota_eje], … },
  "aduccion_extremos_libres": 2, "red_extremos_libres": N_nudos_con_un_solo_tramo
}
```

`cota_eje` es la cota del eje de la tubería que se usa en el PCF, en m. `tools/validar_plant3d.py` (de Claude) revisa estos archivos; léelo y no lo modifiques. Agrégalo a las pruebas como `python3 tools/validar_plant3d.py`.

## 7. Formato numérico de las hojas de verificación (pendiente de la 083)

En `Verificacion` y `Comparacion` de los Excel de SewerCAD los números salen sin redondear. Agrega a `escribirXlsx` formatos numéricos por columna (`numFmt`) sin cambiar el valor guardado:

- 2 decimales: longitudes, cotas, Q, velocidades y alturas;
- 3 decimales: pendiente ‰, h/D y Qp/Qll;
- 0 decimales: diámetros;
- 2 decimales: diferencias.

Las pruebas de la 083 deben seguir pasando.

## Fuera de alcance

- Complemento .NET o AutoLISP para crear símbolos inteligentes de P&ID.
- Archivos `.dwg` nativos.
- Cambios en motores o criterios.
