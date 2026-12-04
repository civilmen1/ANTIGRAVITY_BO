# 001 · Lámina DXF R2010 de FRAVA Canal
Agente: codex
Archivos: apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/seccion.js (solo dxfSeccion), apps/frava-canal/App.js (solo la descarga DXF), apps/frava-canal/test/dxf.test.js, apps/frava-canal/test/casosDxf.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/.gitignore
Depende de: ninguna


Rama: la crea el ciclo automático (`codex/001-lamina-dxf-frava-canal`). Pruebas: `codex/tareas/001.pruebas.sh`.

## Objetivo
Hoy el botón "SECCIÓN PARA CAD · DXF" de la app entrega un DXF R12 que solo tiene espacio modelo.
Tiene que entregar **la misma lámina A3 del PDF, editable en CAD**: DXF R2010 con el layout `CR-01`,
una ventana a escala normalizada, cotas, cuadro de datos, notas y un cajetín hecho con bloque y
atributos.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/draw/seccion.js`: `geometria()`, `dibujo()` (cotas y rótulos del PDF), `extension()`,
  `escalaNormalizada()`, `laminaHtml()` (lámina PDF: textos, filas del cuadro, notas, junta) y el
  `dxfSeccion()` R12 actual, que se reemplaza.
- `tools/plantilla_dxf.py`: genera con ezdxf la estructura del papel (layout, viewport, cajetín,
  cuadro, notas) y la guarda en `src/draw/plantillaLamina.js`. **Léelo entero**: ahí están las
  marcas que hay que reemplazar.
- `src/draw/plantillaLamina.js`: `{ meta, dxf }`. `meta` trae `vp` (viewport: centro y tamaño en mm
  de hoja), `msp` (handle del BLOCK_RECORD del espacio modelo), `handseed` (próximo handle libre, hex)
  y `centinelas` (los tres números a reemplazar, como texto).
- `App.js`, líneas ~82–84: llamada actual a `dxfSeccion(r)`.
- `test/canal.test.js`: estilo de pruebas (`node:test`).

## Qué implementar

### 1. `src/draw/dxfLamina.js` (CommonJS)
`dxfLamina(r, meta = {})` → `{ escala, dxf }`, con `r` = resultado de `calcularCanal()` y
`meta = { proyecto, usuario, fecha }`, igual que `laminaHtml`.

1. **Escala:** `s = escalaNormalizada(r, 262 - 30, 150 - 45)`, la misma regla que el PDF.
2. **Ventana:** reemplazar en el texto de la plantilla cada centinela (aparece una sola vez):
   - `centinelas.vh` → `view_height = 150 * s / 1000` (metros de modelo que caben en 150 mm de papel).
   - `centinelas.vcx`, `centinelas.vcy` → centro de `extension(r)`: `xmin + w/2`, `ymin + h/2`.
   Comprobación: `altura_viewport_mm / view_height_m = 1000 / s`.
3. **Textos del papel:** reemplazar los tokens de la plantilla.
   - `__SUBTITULO__` → `Canal trapezoidal · flujo uniforme · Manning · Esc. 1:${s}`.
   - `__F0__`…`__F11__` → los valores de `filas` de `laminaHtml`, en el mismo orden.
   - `__N0__`…`__N5__` → las 6 notas de `laminaHtml`, con su número (`1. …`).
   - `__JUNTA__` → `losa e = X cm · junta c/3.00 m`.
   - Atributos del cajetín: `__PROYECTO__` (mayúsculas, máx. 60), `__CONTENIDO__`
     (`SECCIÓN TÍPICA DE CANAL <REVESTIMIENTO>`), `__ELABORADO__` (máx. 34), `__ESCALA__` (`1:${s}`),
     `__LAMINA__` (`CR-01`), `__FECHA__` (`meta.fecha` o la fecha de hoy `es-BO`).
   - Limpia todo texto del usuario: sin `\r`, `\n` ni caracteres de control, y recortado. Un valor
     de DXF no puede ocupar más de una línea.
   - Si queda algún `__…__` sin reemplazar, lanza un error.
4. **Espacio modelo (metros):** genera las entidades e insértalas justo antes del
   `  0\nENDSEC` que cierra la sección `ENTITIES`.
   - Cada entidad lleva handle nuevo (hex, consecutivo desde `meta.handseed`) y `330` = `meta.msp`.
     Al final, actualiza `$HANDSEED` del HEADER con el siguiente handle libre.
   - Sin código `67` (eso marca papel). Formato de grupos igual al de la plantilla: código alineado a
     la derecha en 3 caracteres, `\n` como separador, con los marcadores de subclase de R2010:
     `AcDbEntity`, y luego `AcDbLine`, `AcDbPolyline`, `AcDbText` (dos veces, como en la plantilla)
     o `AcDbHatch`.
   - Copia la estructura del HATCH SOLID que ya trae la plantilla (`2 SOLID`, `70 1`, `91 1`,
     `92 3`, `72 0`, `73 1`, `93 n`, vértices, `97 0`, `75 0`, `76 1`, `98 0`).
   - **Altura de texto en el modelo = mm de papel × s / 1000.** Nada de números mágicos: una función
     `alturaModelo(mm, s)`.
   - Estilo de texto `FRAVA`.

   | Capa | Contenido |
   |---|---|
   | `C-CANL-REVS` | LWPOLYLINE cerrada del revestimiento: `exterior` + `interior` invertido (como `anillo` en `dibujo`). |
   | `C-CANL-HTCH` | HATCH SOLID del mismo anillo, color 9. |
   | `C-CANL-AGUA` | LINE de la superficie del agua; HATCH SOLID del área mojada, color 151; símbolo N.A. (triángulo invertido cerrado, 2.5 mm de papel) y TEXT `N.A.` de 2.0 mm. |
   | `C-TOPO-EXST` | LWPOLYLINE `terrenoIzq` y `terrenoDer`. |
   | `C-ANNO-DIMS` | Las cotas que dibuja `dibujo()` para la lámina (b, T, H, y, BL), con la misma posición y desplazamientos: líneas de extensión, línea de cota, marcas oblicuas a 45° de 1.5 mm y texto de 2.5 mm. También `1 : z` del talud y los rótulos de banqueta, camino y revestimiento (la lámina no es `compacto`). |
   | `C-ANNO-TEXT` | Escala gráfica de 1 m bajo la sección: 4 tramos de 0.25 m y 1.6 mm de alto, alternando HATCH lleno y vacío, con rótulos `0` y `1 m` de 2.2 mm. |

   Las cotas van como líneas y texto, **no** como entidades DIMENSION (exigirían bloques
   anónimos). Déjalo anotado en un comentario.
5. Todo el contenido del modelo tiene que caer dentro de la ventana: rectángulo de
   `262 * s / 1000` × `150 * s / 1000` m centrado en (`vcx`, `vcy`).

### 2. `src/draw/seccion.js`
- Borra el `dxfSeccion` R12. Exporta `dxfSeccion(r, meta)` como alias que devuelve
  `dxfLamina(r, meta).dxf`, para no romper importaciones.
- Actualiza el comentario de cabecera.

### 3. `App.js`
- `dxfSeccion(r, meta)` con el mismo `meta` que recibe la lámina PDF (proyecto, usuario, fecha).
- Nombre del archivo: `canal_CR-01_${Date.now()}.dxf`. El `mimeType` no cambia.

### 4. Pruebas
- `test/dxf.test.js` (`node:test`), con tres casos:
  - A: Q=0.5, S=0.001, z=1, concreto, modo eficiente.
  - B: Q=10, S=0.0005, z=2, tierra, b=3.
  - C: Q=0.05, S=0.002, z=1, concreto.
  Para cada caso verifica:
  - empieza con `  0\nSECTION` y termina con `EOF`;
  - contiene `AC1024`;
  - no quedan `__` ni ninguno de los 3 centinelas;
  - los handles (grupo `5`) no se repiten;
  - `$HANDSEED` es mayor que todos los handles;
  - `ESCALA` del cajetín es `1:s` con la `s` de `escalaNormalizada`.
- `tools/validar_dxf.py`: escribe los 3 DXF (llama a node) en `tools/salida/` (agrégalo a
  `.gitignore`). Para cada uno:
  - `ezdxf.readfile` y `doc.audit()` sin errores;
  - el layout activo es `CR-01`;
  - el viewport de la capa `VIEWPORTS` cumple `height / view_height == 1000 / s` (tolerancia 1e-6);
  - el INSERT `CAJETIN_FRAVA` tiene los 6 atributos;
  - el bounding box (`ezdxf.bbox`) del espacio modelo cae dentro de la ventana;
  - renderiza el layout `CR-01` a PNG con `ezdxf.addons.drawing` + matplotlib (`tools/salida/caso_X.png`).

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```
Todo debe pasar y los tres PNG deben adjuntarse al PR.

## Fuera de alcance
- No tocar `src/calc/canal.js`, `laminaHtml`, `memoria.js`, `backend-hf/`, `.github/`, ni el registro de usuarios.
- No agregar dependencias npm. Python: solo `ezdxf` y `matplotlib`, que ya están.
- `tools/plantilla_dxf.py` solo puede cambiarse si hace falta; en ese caso regenera
  `plantillaLamina.js` con el script (nunca a mano) y explica el motivo en el PR.

## Criterio de dibujo (procedencia)
Escalas, alturas de texto y capas siguen la skill `mejora-planos-dxf`. Los nombres de capa usan el
formato NCS (US National CAD Standard), adoptado por **SELECCIONADO**. No está verificado contra
ningún estándar de presentación boliviano; no inventes uno.
