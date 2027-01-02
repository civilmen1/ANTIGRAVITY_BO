# 132 · FRAVA Losa: pantalla, memoria, lámina y materiales de la losa con vigueta pretensada
Agente: codex
Archivos: apps/frava-losa/src/ui/menu.js, apps/frava-losa/src/ui/datos.js, apps/frava-losa/src/ui/pantallas/ (Vigueta.js nuevo y las piezas comunes que haga falta), apps/frava-losa/App.js (solo si registra pantallas), apps/frava-losa/src/draw/memoriaVigueta.js (nuevo), apps/frava-losa/src/draw/planoVigueta.js (nuevo), apps/frava-losa/src/draw/ (planosLosa.js, planoNervada.js, documentoLosa.js y acerosLosa.js, solo para compartir piezas), apps/frava-losa/tools/memorias_losa.js, apps/frava-losa/tools/planos_losa.js, apps/frava-losa/test/viguetaDocs.test.js (nuevo) y las pruebas del menú si cuentan obras
Depende de: 131 (motor `vigueta`, integrada).
Pruebas: `codex/tareas/132.pruebas.sh`

## Pedido del usuario

> «Todo tipo de losas: nervadas, losas aligeradas, con datos de viguetas del mercado de Bolivia.»

El motor `vigueta` ya elige la serie SOBOPRET. Falta que se pueda usar desde la app y que entregue documentos.

## Antes de escribir código

- Lee `apps/frava-losa/tools/validar_vigueta_docs.py` (de Claude, **no se modifica**): etiquetas exactas, secciones,
  geometría de la lámina, rótulos y planilla. Ese archivo es el contrato.
- Lee `codex/fuentes/viguetas-sobopret.md`.
- Lee y **reutiliza** `CalculoLosa.js`, `Nervada.js`, `memoriaNervada.js`, `documentoLosa.js`, `planoNervada.js` y
  `planosLosa.js`. El contorno de la sección es el mismo que el de la nervada con `hf = 50` y `bw = paso − ancho del
  complemento`: comparte esa función en lugar de copiarla.

## Pantalla

Obra nueva `vigueta`, «Losa aligerada con vigueta pretensada», después de `nervada`, con entregables
`['Memoria', 'Plano', 'DXF', 'Materiales']`.

- Paso y altura se eligen entre los pares que existen en el catálogo, con el tipo (simple o doble) a la vista. No se
  puede elegir un par que no existe.
- Serie: «Automática» (el motor recibe la entrada sin `serie`) o una de las disponibles para ese par.
- Luz libre, entrega en el apoyo (mm), f’c de la carpeta, carga muerta adicional, carga viva y factores.
- Resultados con el veredicto de cada control, y la tabla de alternativas: las 24 combinaciones con su serie mínima,
  peso propio y hormigón por m². Marca la elegida. En un teléfono de 360 px no debe cortarse.

## Memoria

Las secciones comunes más una sección «Alternativas» (tabla de 24 filas) antes de «Verificaciones». La sección Método
explica en frases cortas la carga mayorada, el momento de tramo simple comparado con el de la ficha, la estimación del
cortante sin contar el pretensado (C.11.2.1.1), el macizado y el acero de la carpeta (C.7.12). Un valor sin dato va «—».

Casos nuevos de `tools/memorias_losa.js`: `losa-vigueta`, `losa-vigueta-doble`, `losa-vigueta-corta` (serie elegida
insuficiente) y `losa-vigueta-sin-serie`.

## Lámina y materiales

Sección transversal de tres módulos, vista isométrica, rótulos, cajetín y notas con la mecánica existente. Dibuja la T
invertida de la ficha (base 110, alma 54, altura 114 mm) y los complementos como contornos con trazo fino. Notas: el
corte es esquemático, «El fabricante confirma cortante, flecha, contraflecha y apuntalamiento» y la fecha de la ficha.
Si no hay serie que cumpla ni serie elegida, no se genera la lámina y se dice por qué.

La planilla es de materiales, no de aceros: `<id>-materiales.csv`, con las cantidades del validador. La pantalla pide
`ancho` de la losa para calcularla.

## Fuera de alcance

- Los números del motor y el catálogo. Continuidad entre tramos, momentos negativos y precios.
- `.github/`, `web/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/132.pruebas.sh` debe terminar con código 0.
