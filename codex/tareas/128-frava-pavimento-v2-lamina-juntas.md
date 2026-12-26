# 128 · FRAVA Pavimento versión 2: lámina y planilla de las juntas del pavimento de hormigón
Agente: codex
Archivos: apps/frava-pavimento/src/draw/planoJuntas.js (nuevo), apps/frava-pavimento/src/draw/planillaJuntas.js (nuevo), apps/frava-pavimento/src/draw/planosPavimento.js (solo para exportar lo que se reutilice), apps/frava-pavimento/tools/planos_pavimento.js, apps/frava-pavimento/src/ui/menu.js, apps/frava-pavimento/src/ui/pantallas/ (pantalla nueva de la lámina de juntas y su registro), apps/frava-pavimento/test/planoJuntas.test.js (nuevo)
Depende de: 095, 121 y 122 (integradas).
Pruebas: `codex/tareas/128.pruebas.sh`

## Pedido del usuario

> «Pavimento rígido y pavimento flexible con todo.» · «Recuerda el formato de 3D, la forma de presentar y la
> conexión con otros paquetes.»

La versión 2 calcula juntas, pasadores y barras de amarre, con memoria. Falta la lámina que los lleva a la obra.

## Antes de escribir código

- Lee `apps/frava-pavimento/tools/validar_planos_pavimento_v2.py` (de Claude, **no se modifica**): contrato,
  convención de la planta y de los detalles, rótulos exactos, planilla y los cinco casos.
- Lee `codex/fuentes/v2-pavimento.md`, secciones (b) y (c): de ahí salen la tabla de pasadores, la separación y
  longitud de las barras de amarre y la regla de los 0,40 m.
- Lee `src/draw/planosPavimento.js`, `src/calc/pasadores.js` y `src/calc/amarre.js`. **Reutiliza** la mecánica de
  lámina y los dos motores; no recalcules nada en el dibujo.

## Contrato

`node tools/planos_pavimento.js entrada.json carpeta` acepta además `tipo` = `juntas`:

```json
{"id": "…", "proyecto": "…", "tipo": "juntas", "via": {"carriles": 2, "anchoCarril": 3.6}, "L": 4.5,
 "pasadores": {…entrada de calcularPasadores…}, "amarre": {…entrada de calcularAmarre…}}
```

Escribe `<id>-juntas.dxf` y `<id>-juntas.csv`. Si alguno de los dos cálculos da error, o los dos espesores `h` no
coinciden, el caso se rechaza con mensaje.

## Lámina A3 (capas `C-ROAD-PAVE` 0,70, `C-ROAD-JOIN` 0,35, `C-ROAD-RBAR` 0,35)

- **PLANTA** de tres losas seguidas: rectángulo cerrado `3·L × carriles·anchoCarril` en `C-ROAD-PAVE`. En
  `C-ROAD-JOIN`, una `LINE` por junta transversal interior (en `L` y `2·L`, de borde a borde) y por junta
  longitudinal (entre carriles, de extremo a extremo). En `C-ROAD-RBAR`, una `LINE` por barra:
  - pasadores, horizontales, de la longitud de la tabla, centrados en la junta; en cada carril
    `n = redondeo(anchoCarril / separación)`, el primero a media separación del borde del carril;
  - barras de amarre, verticales, centradas en la junta longitudinal; en cada losa
    `nt = entero((L − 0,80) / separación) + 1`, centradas en la losa, de modo que ninguna queda a menos de 0,40 m
    de una junta transversal. Acota esa distancia con el rótulo `0.40 m` (mínimo).
  - Con un solo carril no hay junta longitudinal ni barras de amarre, ni su detalle, ni su fila en la planilla.
- **JUNTA TRANSVERSAL** (detalle): rectángulo cerrado de alto `h` en `C-ROAD-PAVE`, la junta como `LINE` vertical
  en `C-ROAD-JOIN` y el pasador como `LINE` horizontal de su longitud, a media altura, centrado en la junta.
- **JUNTA LONGITUDINAL** (detalle): igual, con la barra de amarre.
- **Rótulos:** `Pasadores lisos Ø31.8 mm c/0.30 m, L = 0.46 m`,
  `Barras de amarre corrugadas Ø12.7 mm c/1.20 m, L = 0.81 m`, `h = 0.25 m`, cotas L y ancho de carril (dos
  decimales), `Esfuerzo portante 8.2 MPa` con su admisible y el veredicto del pasador (`Cumple` / `No cumple`).
- **Cuadro de datos:** espesor, k, carga de rueda, f'c, fy de la barra de amarre, tracción en la junta, radio de
  rigidez relativa.
- **Notas obligatorias:**
  - «Pasadores a media altura de la losa, con una mitad engrasada.»
  - «Ninguna barra de amarre a menos de 0,40 m de una junta transversal.»
  - «El corte y el sello de las juntas los define la especificación del proyecto.»
  - «La fuente no da una regla para decidir cuándo se exigen pasadores; lo decide el calculista.»
- Sin vista isométrica: la lámina es de planta y detalles.

## Planilla `<id>-juntas.csv`

Encabezado `Elemento,Diametro_mm,Separacion_m,Longitud_m,Cantidad_por_km,Peso_kg_por_km`. Por kilómetro de calzada,
con `losas = techo(1000 / L)`:

- `Pasadores`: `losas · carriles · n`.
- `Barras de amarre`: `losas · (carriles − 1) · nt` (se omite con un carril).
- `Total` (solo el peso). Acero de 7850 kg/m³.

## App

Obra nueva `laminaJuntas`, «Lámina de juntas», en el grupo «Losa de hormigón», con entregables `Plano`, `DXF` y
`Planilla`. Pide: carriles, ancho de carril, longitud de losa, espesor, k, E, carga de rueda, f'c, separación de
pasadores, diámetro y fy de la barra de amarre. Reutiliza los componentes de entrega de la pantalla del pavimento
rígido. Si un cálculo da error, lo muestra y no ofrece archivos.

## Fuera de alcance

- Los números de los motores y las memorias. Acero de losas reforzadas, juntas de expansión y de construcción,
  sello, canastillas.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/128.pruebas.sh` debe terminar con código 0.
