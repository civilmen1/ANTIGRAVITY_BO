# 098 · FRAVA Muro: láminas del muro en voladizo, de gravedad, de gaviones y del talud
Agente: codex
Archivos: apps/frava-muro/src/draw/planosMuro.js (nuevo), apps/frava-muro/src/draw/planoTalud.js (nuevo), apps/frava-muro/tools/planos_muro.js (nuevo), apps/frava-muro/src/ui/pantallas/, apps/frava-muro/src/ui/menu.js, apps/frava-muro/src/draw/documentoMuro.js, apps/frava-muro/src/draw/memoria*.js, apps/frava-muro/test/planosMuro.test.js (nuevo), apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js
Depende de: 097, 095 y 104 (integradas).
Pruebas: `codex/tareas/098.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 096 y la 097 dejaron el cálculo, las pantallas y las memorias de FRAVA Muro. Faltan las láminas.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- `apps/frava-muro/tools/validar_planos_muro.py`. Es de Claude y no se modifica. Define el contrato, las capas, los
  rótulos, la convención del modelo y los casos. Reutiliza las reglas comunes de
  `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092), `apps/frava-pavimento/src/draw/planosPavimento.js` (095) y
  `apps/frava-zapata/src/draw/planosZapata.js` (101): la misma mecánica de láminas con `dxfLaminaComun`, varias
  ventanas con cajetín «Indicadas» y la vista isométrica con `vista3d`. Reutilízalas; no las copies.

## Capas nuevas

Agrégalas a la plantilla como hicieron la 095 y la 104 (`plantilla_dxf.py` y `plantillaLamina.js` regenerada):

| Capa | Color ACI | Grosor | Uso |
|---|---|---|---|
| `C-WALL-GABN` | 7 | 0.70 mm | Hiladas de gaviones, en corte |
| `C-TOPO-SLIP` | 1 | 0.35 mm | Superficie de falla del talud |

Los muros de hormigón van en `S-CONC` y el terreno en `C-TOPO-EXST`, que ya existen. Los validadores DXF de las otras
apps deben seguir pasando.

## Contrato `node tools/planos_muro.js entrada.json carpeta`

La entrada es una lista de `{id, tipo, proyecto, datos}`:
- `tipo` es `voladizo`, `gravedad`, `gavion`, `talud` o `circulo`;
- `datos` es la entrada de ese cálculo del motor de la 096.

Escribe, por caso:
- en los tres muros, `<id>-muro.dxf`;
- en `talud` y `circulo`, `<id>-talud.dxf` y `<id>-talud.json` con `{FS, xc, yc, R}` del círculo dibujado.

Si el cálculo da `ok: false`, termina con código ≠ 0 y un mensaje en español.

## Reglas comunes de las láminas (092, 095 y 101)

- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Muro v…` y `ESCALA` = `Indicadas`;
- cada ventana lleva dentro su rótulo `Escala 1:N` con escala normalizada (`elegirEscala`), o `Sin escala`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar»;
- cada lámina lleva «SECCIÓN», «VISTA ISOMÉTRICA» («Sin escala», al menos 8 trazos en `C-ANNO-ISOM`), cuadro de datos
  y notas.

**Convención del modelo.** El frente del muro va a la izquierda y el relleno a la derecha.

## 1. Muro en voladizo (`<id>-muro.dxf`)

- Un solo contorno cerrado en `S-CONC`, con el origen en la arista inferior de la puntera. Vértices:
  `(0, 0)`, `(B, 0)`, `(B, hz)`, `(p + tb, hz)`, `(p + tb, H)`, `(p + tb − tc, H)`, `(p, hz)`, `(0, hz)`.
  Aquí `p` = puntera, `tb` = espesor en la base, `tc` = espesor en la corona y `hz` = espesor de la zapata. El trasdós es
  vertical y el paramento frontal lleva la inclinación, como en el motor.
- Línea del relleno en `C-TOPO-EXST`: nace en `(p + tb, H)` y sube con la inclinación `i` al menos hasta `x = B`.
- Cotas de `H`, `B` y `hz` con dos decimales; también puntera, talón y espesores.
- El empuje activo dibujado como diagrama o flecha, con su valor.

## 2. Muro de gravedad (`<id>-muro.dxf`)

- Contorno cerrado en `S-CONC`: `(0, 0)`, `(B, 0)`, `(frente + corona, H)`, `(frente, H)`.
- Línea del relleno en `C-TOPO-EXST` desde `(frente + corona, H)`, con la inclinación `i`, al menos hasta `x = B`.
- Cotas de `H`, `B` y la corona con dos decimales.

## 3. Muro de gaviones (`<id>-muro.dxf`)

- Cada hilada es un rectángulo cerrado de cuatro vértices en `C-WALL-GABN`, de `ancho × alto`.
- Sin girar, la hilada ocupa `x` de `desfase` a `desfase + ancho` y se apila sobre la anterior. Después todo el muro
  gira `alfa` grados alrededor de la arista inferior del frente, de modo que el talón baja: el muro se recuesta sobre
  el relleno, como lo calcula el motor.
- Línea del relleno en `C-TOPO-EXST` desde la arista superior del trasdós.
- Rótulos: la inclinación como `{alfa}°`, el ancho de la base y la altura total sin girar, con dos decimales.
- El cuadro de datos agrega el peso unitario del gavión y la comprobación de cada junta.

## Cuadro de datos de los tres muros

- filas rotuladas «FS vuelco» y «FS deslizamiento» con dos decimales, y la presión máxima con un decimal, del caso
  estático; si hay sismo, las mismas tres del caso sísmico en otra columna;
- los mínimos aplicados, `Ka`, el empuje y la norma o fuente de la ficha;
- el veredicto global: «Cumple» o «No cumple». Si cumple, la lámina no contiene el texto «No cumple».

## 4. Talud (`<id>-talud.dxf` y `<id>-talud.json`)

Sirve para `talud` (busca el círculo crítico) y para `circulo` (dibuja el que se da).

- Terreno en `C-TOPO-EXST`, una sola polilínea abierta: tramo horizontal antes del pie, el pie, la corona en
  `(L, H)` respecto del pie, con `L = H / tan β`, y tramo horizontal después. El talud sube hacia la derecha. Los
  tramos horizontales alcanzan para contener el arco.
- Superficie de falla en `C-TOPO-SLIP`: una entidad `ARC` con centro `(xc, yc)` respecto del pie, radio `R` y extremos
  sobre el terreno; es el arco inferior, de menos de 180°.
- El centro marcado, un radio dibujado y las dovelas en trazo fino (`C-ANNO-DIMS`).
- Rótulos con este texto exacto: `FS = {FS con 3 decimales}`, `FS mínimo = {con 2 decimales}`, `R = {R con 2 decimales}`
  y la altura `H` con dos decimales.
- Cuadro de datos: `γ`, `c`, `φ`, `β`, `ru`, `kh`, método (Bishop simplificado), FS de Fellenius cuando existe, y el
  veredicto «Cumple» o «No cumple».
- La vista isométrica muestra el talud con la traza de la falla.

## 5. Pantallas

- Las cuatro pantallas (Voladizo, Gravedad, Gavión y Talud) agregan la sección «Plano» con `BotonesPlano`
  (Ver plano, PDF A3 y DXF), debajo de la memoria. Sin plano si el cálculo da `ok: false`.
- En el menú, los entregables de esas obras pasan a `['Memoria', 'Plano', 'DXF']`.

## 6. Corrección pendiente de la 097: redondeo en la memoria

La tabla «Datos de entrada» de las memorias muestra valores sin redondear (por ejemplo, fricción de base
0.5095254494944288). Muéstralos con 4 decimales como máximo y sin ceros de relleno. `validar_memorias_muro.py` ahora
lo comprueba: ningún número de la memoria lleva 7 decimales o más. No cambies ningún cálculo.

## Pruebas de aceptación

`bash codex/tareas/098.pruebas.sh`. Deben pasar todas, también los validadores DXF de las otras apps.

## Fuera de alcance

- IFC y modelos de Revit.
- Armado del muro en voladizo: el motor no lo calcula.
- Exportaciones a otros programas de estabilidad de taludes.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni los cálculos de la 096.
