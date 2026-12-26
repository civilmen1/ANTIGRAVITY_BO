# 123 · FRAVA Muro versión 2: lámina del armado del muro en voladizo
Agente: codex
Archivos: apps/frava-muro/src/draw/planosMuro.js, apps/frava-muro/src/draw/planoArmado.js (nuevo), apps/frava-muro/tools/planos_muro.js, apps/frava-muro/src/ui/pantallas/Armado.js, apps/frava-muro/src/ui/menu.js, apps/frava-muro/test/planoArmado.test.js (nuevo)
Depende de: 098, 119 y 120 (integradas).
Pruebas: `codex/tareas/123.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 120 dejó la pantalla y la memoria del armado. Falta su lámina A3 y el DXF.

## Antes de escribir código

- Lee `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Formato 3D».
- Lee `apps/frava-muro/tools/validar_planos_muro_v2.py` (de Claude, **no se modifica**): contrato, capas, posición
  exacta de cada barra, rótulos y casos. Reutiliza la convención de `validar_planos_muro.py`.
- Lee `apps/frava-muro/src/draw/planosMuro.js` (sección del muro en voladizo, relleno, cuadro de datos, isométrica)
  y `apps/frava-muro/src/draw/croquisArmado.js`. **Reutiliza** la sección del voladizo; no la copies.
- Lee `apps/frava-columna/src/draw/planosColumna.js` y `apps/frava-losa/src/draw/planosLosa.js`: cómo dibujan
  barras en `S-CONC-RBAR` (ya existe en la plantilla).

## Contrato

`node tools/planos_muro.js entrada.json carpeta` acepta además `tipo: "armado"` con `datos` = la entrada del
cálculo `armado`, y escribe `<id>-armado.dxf`.

## Contenido de la lámina (A3, cajetín «Indicadas»)

**Ventana «SECCIÓN»** con su escala normalizada:
- Contorno del muro en `S-CONC` y relleno en `C-TOPO-EXST`, como en la lámina del voladizo, con cotas H, B y
  espesor de zapata.
- En `S-CONC-RBAR`, con el eje de la barra a recubrimiento + Ø/2 de su cara:
  - barra vertical de la pantalla junto a la cara del relleno, anclada en la zapata y hasta la corona;
  - barra inferior de la puntera, de borde a pantalla;
  - barra del talón en la cara que da el cálculo (`talonZapata.cara`), de la pantalla al borde;
  - en corte, como círculos del diámetro real: barras horizontales de la pantalla (una o dos capas, según
    `horizontal.capas`) a su separación, y barras de temperatura de la zapata a su separación.
- Un rótulo con directriz por armadura: «Pantalla Ø16 c/130», «Horizontal Ø12 c/320 · dos capas», «Puntera Ø16
  c/220», «Talón Ø16 c/90 · cara superior», «Temperatura Ø12 c/120» (separaciones en mm). Si una armadura no tiene
  separación (el acero no cabe), el rótulo es «Talón: no cabe» (o la parte que sea).

**Cuadro de datos:** `f'c = 25 MPa`, `fy = 420 MPa`, «Recubrimiento de pantalla 50 mm», «Recubrimiento de zapata
75 mm», norma «ACI 318-08, según NSR-10 Título C», veredicto («Cumple» o «No cumple») y la nota «Anclajes y
empalmes: no verificados por el programa; el proyectista los define según C.12.»

**Ventana «VISTA ISOMÉTRICA»** con `vista3d`, como las otras láminas del muro.

Rige el resto de las reglas comunes: texto ≥ 2,0 mm en papel, grosores ISO 128, sin solapes, sin «preliminar».

## App

`menu.js`: la obra `armado` pasa a tener entregables `['Memoria', 'Plano', 'DXF']`. `Armado.js` ofrece la lámina y
el DXF igual que la pantalla del voladizo (mismos componentes).

## Fuera de alcance

- Los números del motor y la memoria. Longitudes de anclaje, empalmes, despiece y dentellón.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/123.pruebas.sh` debe terminar con código 0.
