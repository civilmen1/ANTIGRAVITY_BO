# 092 · FRAVA Vial: láminas DXF del cajón y la cuneta, y exportación a Civil 3D
Agente: codex
Archivos: apps/frava-vial/src/draw/planosVial.js (nuevo), apps/frava-vial/src/draw/civil3dVial.js (nuevo), apps/frava-vial/tools/planos_vial.js (nuevo), apps/frava-vial/src/ui/pantallas/Cajon.js, apps/frava-vial/src/ui/pantallas/Estructura.js, apps/frava-vial/src/ui/pantallas/Cuneta.js, apps/frava-vial/src/ui/pantallas/CalculoVial.js, apps/frava-vial/test/planosVial.test.js (nuevo), apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js
Depende de: 091 (integrada).
Pruebas: `codex/tareas/092.pruebas.sh`

## Pedido del usuario

> «Luego sin parar hasta terminar todas las app.» «Recuerda el formato de 3D, la forma de presentar y la conexión
> con otros paquetes.»

La 089 a la 091 dejaron la hidráulica y la estructura del cajón y la cuneta. Esta tarea agrega lo que se entrega
al contratante y a otros programas:

- las láminas A3 en DXF (y su HTML/PDF);
- el LandXML para Civil 3D;
- un DXF georreferenciado en 3D.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas», «Formatos 3D» y «Conexiones». Manda en formato,
  escalas, grosores, cajetín y vista isométrica.
- `apps/frava-vial/tools/validar_planos_vial.py`. Lo escribió Claude y **no lo modifiques**. Es la referencia
  independiente: define el contrato, los nombres de archivo, las capas y cada comprobación. Importa a
  `validar_estructura.py` y `validar_hidraulica.py` para los valores esperados.
- `apps/frava-vial/tools/esquemas/LandXML-1.2.xsd`: el esquema oficial con el que se valida el LandXML.
- Para reutilizar y no duplicar:
  - `apps/frava-canal/src/draw/dxfLamina.js` (`dxfLaminaComun`), `laminaA3.js` (`elegirEscala`, `ESCALAS`,
    `laminaA3Html`), `controlDocumento.js` (`datosRevision`), `planos.js` (`vista`, `laminaCompleta` y la vista de
    la alcantarilla del canal) y `vista3d.js` (isométrica);
  - `apps/frava-agua/src/draw/planosCaptacion.js` y `plantaRed.js`, que ya reutilizan la lámina del canal desde
    otra app;
  - `apps/frava-agua/src/draw/exportaciones.js`: `colectorLandXml` (LandXML) y `tuberiasDxf` (DXF 3D mínimo en
    R2010).

## Contrato `node tools/planos_vial.js entrada.json carpeta`

La entrada es una lista de casos con esta forma (ver `casos()` del validador):

| Campo | Contenido |
|---|---|
| `id` | nombre base de los archivos |
| `tipo` | `'cajon'` o `'cuneta'` |
| `proyecto` | texto del cajetín |
| `hidraulica` | (cajón) entrada de `calcularCajonHidraulica` |
| `estructura` | (cajón) entrada de `calcularCajonEstructura` |
| `georef` | (cajón) `{este, norte, azimut}`: centro de la boca de entrada sobre el eje, en m; azimut del eje aguas abajo en grados desde el norte, horario |
| `datos` | (cuneta) entrada de `calcularCuneta` |

Reglas:
- `luz` y `altura` de la estructura deben ser iguales a `B` y `D` de la hidráulica, y `celdas` igual a `nCeldas`
  (1 por defecto). Si no, o si un cálculo da `ok: false`, el programa termina con código ≠ 0 y un mensaje en
  español.
- Archivos que escribe en `carpeta`:
  - por cada cajón: `<id>-seccion.dxf`, `<id>-perfil.dxf`, `<id>-civil3d.dxf` y `<id>.xml`;
  - por cada cuneta: `<id>-seccion.dxf`.
- Las funciones que generan cada archivo viven en `src/draw/planosVial.js` y `src/draw/civil3dVial.js`. La pantalla y
  la herramienta usan las mismas.

## 1. Láminas A3 (`src/draw/planosVial.js`)

Común a las tres láminas:
- Se arman con `dxfLaminaComun` y su HTML con `laminaA3Html`, como hace Agua:
  - A3 en R2010, modelo en metros, una ventana por vista;
  - cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Vial v<versión de app.json>`;
  - código de lámina de 8 caracteres como máximo;
  - `ESCALA` = `1:<escala>` con una escala de `ESCALAS`;
  - cuadro de revisiones (`datosRevision`).
- **Nunca** «preliminar». Incluye la nota de grosores ISO 128, como el canal.
- Texto ≥ 2.0 mm en papel. Sin textos solapados, ni en el papel ni dentro de las ventanas.
- **Capas nuevas:** agrégalas a `CAPAS` de `apps/frava-canal/tools/plantilla_dxf.py` y regenera
  `src/draw/plantillaLamina.js` con ese mismo script. No borres ni cambies las capas que ya existen.

  | Capa | Color ACI | Grosor (mm) | Uso |
  |---|---|---|---|
  | `S-CONC` | 7 | 0.70 | contorno de hormigón |
  | `S-CONC-RBAR` | 1 | 0.35 | armadura |
  | `C-STRM-INVT` | 5 | 0.35 | solera |
  | `C-ROAD-DTCH` | 7 | 0.70 | cuneta |

  Todas las capas que lleven dibujo deben tener 0.13, 0.18, 0.35 o 0.70 mm.
- Toda entidad del modelo cae dentro de una sola ventana.
- Todas las ventanas van a la escala del cajetín, salvo la isométrica, que lleva el rótulo «Sin escala» dentro de su
  ventana.

### 1.1 Corte transversal del cajón (`<id>-seccion.dxf`), escala sugerida 1:25

- **Hormigón (`S-CONC`):**
  - un contorno cerrado de Bc × Hc, con Bc = n·S + (n + 1)·tw y Hc = H + ts + tb;
  - un contorno cerrado de S × H por celda, con la losa inferior de espesor tb y la superior de ts;
  - sin chaflanes en esta versión.
  - Relleno (hatch) con la capa de relleno de material ya existente.
- **Armadura (`S-CONC-RBAR`):**
  - una línea por cara de cada elemento: losa superior, losa inferior y cada muro, en las dos caras;
  - posición: a rec + db/2 de la cara, con el recubrimiento y la barra de la 091;
  - ningún vértice puede quedar a menos del recubrimiento de una cara de hormigón.
- **Rótulos:**
  - en cada cara, `Ø{diam} c/{sep en cm}` con el mismo formato que la memoria de la 091;
  - si una cara no cumple, «No cumple» en su lugar.
- **Cotas:**
  - S, H, tw, ts y tb con dos decimales (`1.50`, `0.25`);
  - el relleno sobre la losa como `Hf = 2.50 m`, con la línea de rasante en `C-TOPO-EXST`.
- **Vista isométrica** del cajón (largo L de la hidráulica):
  - trazos en `C-ANNO-ISOM` con la proyección de `vista3d.js` (giro −100°, elevación arctan(1/√2));
  - rótulos «VISTA ISOMÉTRICA» y «Sin escala».
- **Cuadro de datos (filas del cajetín):**
  - f'c, fy, recubrimientos, Fe, cumplimiento del corte y qmax/qadm;
  - Q, HW, control y vSalida de la hidráulica.

### 1.2 Perfil longitudinal por el eje (`<id>-perfil.dxf`), escala sugerida 1:100

- La **misma** escala en horizontal y vertical, para que el modelo siga en metros.
- **Solera en `C-STRM-INVT`:** una polilínea de ΔX = L y ΔY = −S·L, sin quiebres.
- Losas, muros de cabeza esquemáticos y rasante.
- Nivel de agua a la entrada (cota + HW).
- **Rótulos:**
  - cotas de entrada y salida con dos decimales;
  - `HW = {HW:.2f} m`, `L = {L:.2f} m` y `S = {S·100:.2f} %`.

### 1.3 Sección de la cuneta (`<id>-seccion.dxf`)

- Sección en V en `C-ROAD-DTCH`: tres vértices, profundidad h y anchos h·z1 y h·z2 a cada lado del fondo.
- Lámina del agua a la altura y.
- **Rótulos:** `y = {y:.3f} m` y `T = {T:.2f} m`, del cálculo de la 090.
- Escala: la que entre en la ventana (`elegirEscala`).

## 2. Civil 3D (`src/draw/civil3dVial.js`)

### 2.1 LandXML 1.2 (`<id>.xml`)

Debe validar contra `tools/esquemas/LandXML-1.2.xsd`. Toma la estructura de `colectorLandXml`.

- `Units/Metric` con `linearUnit="meter"` y `diameterUnit="millimeter"`.
- Una `PipeNetwork` con `pipeNetType="storm"`.
- **Dos `Struct`:**

  | Struct | Elemento | `Center` (texto «N E», 3 decimales) | `Invert` |
  |---|---|---|---|
  | Entrada | `<InletStruct/>` | `georef` | uno por celda, `elev` = cotaEntrada, `flowDir="out"` |
  | Salida | `<OutletStruct/>` | `georef` + L·(sen az, cos az) | uno por celda, `elev` = cotaEntrada − S·L, `flowDir="in"` |

  En cada una:
  - `elevRim` = cota de solera + H + ts + Hf (rasante);
  - `elevSump` = cota de solera − tb.
- **Un `Pipe` por celda** (nombres únicos), de la entrada a la salida:
  - `length` = L y `slope` = S;
  - `<RectPipe width="{S·1000}" height="{H·1000}" thickness="{tw·1000}" mannings="{n}"/>`, en mm.
- En el texto de la pantalla, anota que antes de importar se elige en Civil 3D la lista de piezas
  («Pipe Network Import Settings → Parts List») con una familia rectangular. Fuente: ayuda de Civil 3D 2027,
  «Import Tab (LandXML Settings Dialog Box)».

### 2.2 DXF georreferenciado 3D (`<id>-civil3d.dxf`)

- R2010, `$INSUNITS = 6`, solo espacio modelo, en coordenadas reales Este/Norte/cota. Generaliza `tuberiasDxf`.
- **Ejes de celda:** por cada celda, una polilínea 3D en `C-STRM-INVT` desde la solera de entrada hasta la de salida.
  - Va sobre el eje de esa celda, desplazado en perpendicular al eje del cajón
    −Bc/2 + tw + S/2 + i·(S + tw) (i = 0 … n − 1).
- **Huella:** una polilínea cerrada en `S-CONC` de Bc × L con sus cuatro esquinas reales.

## 3. Pantallas

- **`Cajon.js` y `Estructura.js`:** agrega la sección «Plano» con `BotonesPlano` (Ver plano, PDF A3, DXF) para el
  corte y para el perfil.
  - Agrega además los botones «LandXML (Civil 3D)» y «DXF 3D georreferenciado».
  - Estos piden Este, Norte y azimut, con un valor por defecto de 0 y una nota que diga que deben ser las coordenadas
    de la boca de entrada.
  - Los planos del cajón necesitan la estructura y la hidráulica. La pantalla de estructura toma B, D y celdas de la
    hidráulica cargada, o indica en un aviso que falta.
- **`Cuneta.js`:** la sección «Plano» de su lámina.
- Comparte los archivos con `compartirDxf` y su equivalente para XML. No dupliques `documento.js`.

## 4. Pruebas `test/planosVial.test.js`

- `dxfLaminaComun` recibe las vistas del cajón, sin errores.
- La isométrica cae en su propia ventana.
- El LandXML:
  - tiene un `RectPipe` por celda;
  - coloca la salida a L del inicio con el azimut dado, en los cuatro cuadrantes.
- La entrada inconsistente (B ≠ luz) da error.

## Pruebas de aceptación

`bash codex/tareas/092.pruebas.sh`. Tienen que pasar todas, también las de Canal y Agua, la exportación Android y la
web. Si cambias la plantilla, los DXF de Canal y Agua deben seguir pasando sus validadores.

## Fuera de alcance

- Aleros, cabezales con armado y chaflanes.
- Cuantías y planilla de fierros.
- Plant 3D.
- Alineamiento y perfil de la carretera.
- No modifiques `tools/validar_*.py`, `tools/esquemas/`, `.github/`, `AGENTS.md` ni `codex/revisiones/`.
- No cambies los cálculos de la 089 a la 091. Si un rótulo pedido no coincide con lo que calcula la app, dilo en
  el PR.
