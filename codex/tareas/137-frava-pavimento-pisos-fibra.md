# 137 · FRAVA Pavimento: pisos industriales sobre suelo con macrofibra
Agente: codex
Archivos: apps/frava-pavimento/ (salvo los tools/validar_*.py)
Depende de: 136 (integrada).
Pruebas: `codex/tareas/137.pruebas.sh`

## Pedido del usuario

> «Losas apoyadas en suelos.» «Amplía todo con estas referencias» (archivo de pavimentos, losas, fibras y MEF).

## Antes de escribir código

- **Fuente:** `codex/fuentes/pisos-fibra-tr34.md`.
- **Contrato:** `apps/frava-pavimento/tools/validar_piso.py`, de Claude, **no se modifica**. `leer`, `losa`, `flexion`, `punzon`, `pasador` y `analizar` definen
  datos, límites, omisiones y nombres de resultados; `MEMORIAS` y `documentos`, las memorias. Ante una diferencia, manda el validador.
- Sigue los patrones de la app y reutiliza lo de `losa.js` y `pasadores.js` cuando dé lo mismo.

## 1. Motor

- `src/calc/piso.js` y, si hace falta, `src/calc/pisoCapacidad.js`. `tools/casos_pavimento.js` acepta el tipo `piso`.
- **Avisos:** la separación de apoyos es menor que 2h y se tomó una sola carga; la junta rige; fR1 menor que 1,5 MPa o fR4 menor que 1,0 MPa (referencia citada para la
  declaración de fibras estructurales; confirmar con el pliego); la carga está en borde o esquina libre y conviene un pasador o una viga de borde.
- **Notas** siempre: las de «No incluye», que fR1 y fR4 salen del ensayo EN 14651, que TR34 se cita según la guía de un fabricante, y que las microfibras no cuentan
  como refuerzo.

## 2. App

- Obra nueva, grupo «Pisos industriales»: `piso` · «Piso con macrofibra» · «Estanterías, montacargas y apilado sobre losa apoyada en el suelo» · entregable
  `['Memoria', 'CSV']`. Modos «Verificar» y «Buscar espesor».
- **Cargas** en una lista editable con los campos de cada tipo, y plantilla de Excel para importar, pegar y exportar (reutiliza la de la tarea 136).
- Dibujo en planta con las cargas en su posición (interior, borde, esquina, junta) y sección con el espesor, los pasadores y la fibra.
- Resultados: tabla de cargas con solicitación, capacidad y relación de flexión y de punzonamiento, qué rige, detalle del pasador y curva «relación según el espesor».
- Ejemplo inicial: `BASE`. Si cambia un dato, el resultado anterior desaparece. Sin desbordes a 360 px.

## 3. Memorias

`tools/memorias_pavimento.js` agrega los cuatro casos de `MEMORIAS`, con planta y curva en SVG, y un `-cargas.csv` por caso. Mismas secciones y firmas que las demás.
La carga que rige se resuelve paso a paso.

## 4. Ajustes en la memoria de la 136

- En la tabla «Daño según el espesor», un daño mayor de 1000 % se escribe «> 1000», sin notación científica. El motor no cambia.
- En la sección y en la curva, el texto debe verse del tamaño del texto del documento (hoy casi lo triplica). Usa la misma medida en los dibujos de `piso`.

## Fuera de alcance

- Marcas y dosis de fibra. Elementos finitos. Láminas y DXF.
- `.github/`, `web/`, los validadores de Claude, `codex/fuentes/` y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/137.pruebas.sh` debe terminar con código 0.
