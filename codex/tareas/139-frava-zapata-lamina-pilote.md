# 139 · FRAVA Zapata: lámina, DXF y materiales del pilote y del grupo
Agente: codex
Archivos: apps/frava-zapata/ (salvo los tools/validar_*.py)
Depende de: 135 y 138 (integradas).
Pruebas: `codex/tareas/139.pruebas.sh`

## Pedido del usuario

> «Tipología: todas las disponibles, con y sin pilotes.» «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 135 dejó el cálculo y la memoria del pilote. Faltan la lámina A3, el DXF y la planilla de materiales.

## Antes de escribir código

- **Contrato:** `apps/frava-zapata/tools/validar_planos_pilote.py`, de Claude, **no se modifica**. Su encabezado y las funciones `perfil_ok`, `planta_ok`, `revisar_dxf`,
  `materiales` y `memorias` definen geometría, capas, rótulos, planilla y los diez casos. Ante una diferencia, manda el validador.
- Lee `planosZapata.js`, `planoCabezal.js`, `graficosPilote.js`, `memoriaPilote.js` y `codex/ESTANDAR-ENTREGABLES.md`. **Reutiliza** el cajetín, el cuadro, la vista
  isométrica, `elegirEscala` y los botones de lámina. Las capas `S-STEL` y `S-WOOD` ya existen en la plantilla común.

## 1. Lámina del tipo `pilote`

- **Perfil** a escala: estratos con nombre, cota de su base, γ y cu o φ; pilote, profundidad de la cabeza, longitud y nivel freático. Distingue arcilla y arena por un
  tramado claro en capa de anotación y marca los tramos con fricción negativa.
- **Planta del grupo** acotada, con separación y borde del bloque cuando se revisa como bloque. Sin grupo, la sección del pilote.
- **Curva** «Capacidad según la longitud» con ejes rotulados y el punto de la longitud elegida.
- **Vista isométrica** sombreada con `vista3d`: los pilotes del grupo atravesando los estratos.
- **Cuadro** con los resultados que pide el validador y qué criterio rige.
- **Notas:** fuentes de la capacidad; confirmar con ensayo de carga; no incluye asentamiento ni carga lateral; en hormigón, la armadura del pilote no está calculada y la define el
  proyectista.

## 2. Materiales y app

- `<id>-materiales.csv` con las filas del validador. `tools/planos_zapata.js` acepta `pilote`; los demás tipos no cambian.
- La pantalla del pilote ofrece lámina, DXF y materiales, y `menu.js` lo dice en el entregable con los nombres que ya usa la app. Sin desbordes a 360 px.

## 3. Ajuste en la memoria de la 135

- Tablas de datos y de estratos con nombres de ingeniería: «Estrato», «Tipo de suelo», «Espesor», «Peso específico γ», «Peso específico saturado γsat», «Cohesión no drenada cu»,
  «Cohesión residual», «Ángulo de fricción φ», «Fricción negativa»; valores «Cohesivo», «Granular», «Hormigón», «Excavado».
- Las columnas opcionales vacías en todos los estratos no se muestran. Si alguna tiene datos, las celdas vacías dicen «por defecto».
- La planilla de importación de estratos conserva sus encabezados actuales.

## Fuera de alcance

- Los números del motor. Armadura del pilote, asentamiento y carga lateral.
- `.github/`, `web/`, los validadores de Claude, `codex/fuentes/` y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/139.pruebas.sh` debe terminar con código 0.
