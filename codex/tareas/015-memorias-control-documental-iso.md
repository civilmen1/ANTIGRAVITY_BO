# 015 · Memorias de cálculo con control documental (ISO 9001) y módulo común sin código duplicado
Agente: codex
Archivos: apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/src/draw/memoria.js, apps/frava-canal/src/draw/memoriaResalto.js, apps/frava-canal/src/draw/perfilRemanso.js, apps/frava-canal/src/draw/memoriaAforo.js, apps/frava-canal/App.js, apps/frava-canal/test/controlDocumento.test.js, apps/frava-canal/test/memoria.test.js
Depende de: 009, 010, 011, 012 (integradas)

Pruebas: `codex/tareas/015.pruebas.sh`

## Objetivo
El usuario pidió aplicar ISO 9001 e ISO/IEC 25010/25001 a las memorias de cálculo. La matriz completa está en
`apps/frava-canal/docs/CALIDAD.md`. Esta tarea cubre los hallazgos que se resuelven en el código de las 4 memorias
(canal, resalto, remanso y aforo):

| Hallazgo | Requisito |
|---|---|
| H1. El código del documento es `Date.now()`: el mismo cálculo da otro código cada vez y no se puede rastrear | ISO 9001 §7.5.2 (identificación) y §7.5.3 (control) |
| H2. Las memorias no tienen revisión ni casillas de elaboró, revisó y aprobó | ISO 9001 §7.5.2 (revisión y aprobación) y §8.3.4 (revisión del diseño) |
| H3. No dicen con qué versión del programa se calcularon | ISO 9001 §7.1.5 y §7.5.3 (trazabilidad) |
| H4. Los coeficientes y criterios no muestran, en un solo lugar, su fuente y su estado (VERIFICADO, SELECCIONADO o DERIVADO) | ISO 9001 §8.3.3 (entradas del diseño) |
| H5. No declaran la evidencia de verificación y validación del método (Bélanger, HCanales, USBR…) | ISO 9001 §8.3.4 y §7.1.5.2; ISO/IEC 25010, exactitud funcional |
| H6. `esc`, `fila`, `fecha` y el formato de números están copiados en los 4 archivos. Rompe la regla de oro | ISO/IEC 25010, mantenibilidad (modularidad y reusabilidad) |

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- las 4 memorias: `src/draw/memoria.js`, `memoriaResalto.js`, `perfilRemanso.js` (memoriaRemansoHtml) y
  `memoriaAforo.js`. Lee cómo cada una arma su cabecera, sus tablas y su CSS;
- `App.js`: la función `meta(p)`;
- `src/config.js`: `APP_VERSION`. Es un módulo ES y las memorias son CommonJS, así que la versión llega por `meta.version`;
- `src/ui/tema.js`: la paleta. La memoria del canal todavía usa colores viejos (`#0B6B3A`, `#B3261E`, `#F4F1E8`).

## Qué implementar

### 1. `src/draw/controlDocumento.js` (CommonJS, funciones puras): el único lugar de estas utilidades
- `esc(s)`, `num(x, d)` (con `—` para null/undefined/NaN) y `fila(etiqueta, valor, unidad)`.
- `CSS_BASE`: el estilo A4 común, con los colores de la paleta de `tema.js` copiados como constantes y un comentario
  que diga de dónde vienen. Cada memoria puede agregar reglas propias.
- `codigoDocumento(tipo, entrada)`:
  - formato `FC-<TIPO>-<6 caracteres hex>`, con TIPO `CAN`, `RES`, `REM` o `AFO`;
  - el hash es FNV-1a de 32 bits sobre el JSON de `entrada` con las claves ordenadas;
  - es **determinístico**: los mismos datos dan el mismo código y un dato distinto da otro código.
- `cabecera({ titulo, subtitulo, codigo, meta })`:
  - campos: proyecto, ubicación, solicitante, código, `Rev. <meta.revision ?? 0>`, fecha y
    `FRAVA Canal v<meta.version ?? 's/v'>`;
  - el sello de estado `PRELIMINAR · NO VÁLIDO PARA CONSTRUCCIÓN SIN FIRMA`.
- `tablaTrazabilidad(items)`: `items = [{ dato, valor, unidad, fuente, estado }]`. Muestra el estado con color: ok para
  VERIFICADO, aviso para SELECCIONADO y DERIVADO.
- `seccionValidacion(tipo)`: texto fijo por herramienta, sin inventar nada:
  - `CAN`: "Tirante normal y crítico reproducen los 8 problemas resueltos del manual de usuario de HCanales
    (Carpio Quispe, basado en Villón) con diferencia ≤ 0.1 %; prueba automática `test/hcanales.test.js`. Diferencia
    conocida: en parábolas con y/T ≤ 0.25 HCanales usa el perímetro aproximado; FRAVA usa el exacto.";
  - `RES`: "Tirantes conjugados en sección rectangular idénticos a la ecuación de Bélanger (1e-6) y pérdida igual a
    (y2−y1)³/(4·y1·y2); conservación de la fuerza específica |M1−M2|/M1 < 1e-9 en las 5 secciones.";
  - `REM`: "Métodos directo y de tramos fijos consistentes entre sí (< 1 mm) y residuo de energía < 1e-6 por tramo;
    longitud contrastada con integración de Simpson + Manning (< 0.1 %).";
  - `AFO`: "Ecuaciones y coeficientes con fuente indicada en la tabla; Parshall con la ecuación USBR (Water Measurement
    Manual, 3.ª ed.) y comprobación de la tabla métrica usual."
- `cuadroFirmas(meta)`:
  - tabla con 3 columnas: Elaboró, Revisó y Aprobó;
  - filas: nombre, registro profesional (SIB), firma y fecha;
  - Elaboró trae `Cálculo: FRAVA Canal v<versión>` y `meta.usuario` si lo hay; el resto en blanco para llenar a mano.
- `pie(codigo, meta)`: código, revisión, `Página generada automáticamente` y la nota de que la memoria no reemplaza
  la revisión y firma de un ingeniero civil habilitado.

### 2. Las 4 memorias
- Borra sus `esc`, `fila`, `fecha`, `f`, `fmt` y `formato` locales y usa los de `controlDocumento.js`.
- Usa `cabecera`, `codigoDocumento` (con la entrada del motor: `r.entrada` o la que corresponda), `tablaTrazabilidad`,
  `seccionValidacion`, `cuadroFirmas` y `pie`. `meta.codigo`, si viene, sigue teniendo prioridad.
- Las secciones van numeradas y en el mismo orden en las 4:
  1. Datos;
  2. Método y ecuaciones;
  3. Resultados;
  4. Verificaciones: las de hoy;
  5. Trazabilidad de datos y criterios: n, talud, vMax, vMin, bordo libre, coeficientes de aforo, K de longitud,
     etc., con fuente y estado tal como están en `src/calc/`. **No** cambies valores ni estados;
  6. Validación del método;
  7. Alcance y limitaciones;
  8. Control del documento (firmas).
- Fuera de la cabecera, no cambies números ni textos técnicos. El esquema SVG sigue igual.

### 3. `App.js`
En `meta(p)`, agrega `version: APP_VERSION` (importada de `./src/config`) y `revision: 0`. No toques nada más.

## Pruebas
- `test/controlDocumento.test.js`:
  - `codigoDocumento('CAN', x)` es determinístico, cambia si cambia Q y no depende del orden de las claves;
  - cumple el formato `^FC-(CAN|RES|REM|AFO)-[0-9A-F]{6}$`;
  - `esc` escapa `<&>"`;
  - `num(null)` y `num(NaN)` dan `—`.
- Para cada una de las 4 memorias, con un caso `ok`:
  - contiene `Rev. 0`, `Elaboró`, `Revisó`, `Aprobó`, `Trazabilidad`, `Validación`, `PRELIMINAR` y el código en
    formato FC;
  - las 8 secciones aparecen numeradas y en orden;
  - no contiene `undefined`, `NaN` ni `null`.
- Regla de oro: una prueba lee los 4 archivos de memoria y comprueba que **ninguno** define `const esc` ni `function esc`.
- Las pruebas que ya existen siguen pasando sin cambiar sus tolerancias. Si `memoria.test.js` buscaba un texto que
  cambió de lugar, ajusta solo la búsqueda y explícalo en tu mensaje final.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, la lámina y el DXF (`seccion.js`, `dxfLamina.js` y la plantilla), y las pantallas.
- Firma digital, numeración de páginas y registro de revisiones guardado en el teléfono: tareas futuras
  (ver `docs/CALIDAD.md`).
- No agregar dependencias.
