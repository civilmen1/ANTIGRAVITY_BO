# 136 · FRAVA Pavimento: rígido por PCA 1984 con espectro de ejes
Agente: codex
Archivos: apps/frava-pavimento/ (salvo los tools/validar_*.py)
Depende de: las tareas de pavimento rígido (integradas).
Pruebas: `codex/tareas/136.pruebas.sh`

## Pedido del usuario

> «Pavimento rígido y pavimento flexible con todo.» «Amplía todo con estas referencias.»

La app diseña el rígido por AASHTO 93. Se agrega el método de la PCA de 1984: fatiga y erosión con los pesos reales de los ejes.

## Antes de escribir código

- **Fuente:** `codex/fuentes/pca84.md` y las tablas `codex/fuentes/pca84-tablas.json`.
- **Contrato:** `apps/frava-pavimento/tools/validar_pca.py`, de Claude, **no se modifica**. `leer`, `analizar` y `pca` definen datos, límites, omisiones y
  nombres de resultados; `MEMORIAS` y `documentos`, las memorias. Ante una diferencia, manda el validador.
- Sigue los patrones de `apps/frava-pavimento/src` (`calc/rigido.js`, `ui/datos.js`, `draw/memoriaRigido.js`) y reutiliza lo que ya exista.

## 1. Motor

- `src/calc/tablasPca.js` (datos de la app, iguales al JSON; una prueba compara ambos) y `src/calc/pca.js`. `tools/casos_pavimento.js` acepta el tipo `pca`.
- `src/calc/rigido.js` y `losa.js` no cambian de resultados. Si `losa.js` ya tiene la curva de fatiga, compártela solo si da lo mismo.
- Las repeticiones ilimitadas se devuelven como `null` y se muestran como «ilimitado».
- **Avisos:** el espesor queda a menos de 10 mm de no cumplir (compara con la curva); no hay pasadores y rige la erosión; el espectro no incluye ejes de más de 80 kN
  simples; el resultado sale del borde de la tabla.
- **Notas** siempre: las de «No incluye», las fuentes, que el espectro y los límites legales de carga los da el proyecto, y cómo se obtuvo la ecuación de erosión.

## 2. App

- Obra nueva en el menú, grupo del pavimento rígido: `pca` · «Rígido PCA 1984» · «Espesor por fatiga y erosión con los pesos de los ejes» · entregable
  `['Memoria', 'CSV']`. Modos «Verificar» y «Buscar espesor».
- **Espectro de ejes** en una lista editable (tipo, carga, ejes por cada 1000 camiones), con agregar y quitar, e **importar y pegar desde Excel** con plantilla y
  exportación, reutilizando lo de `apps/frava-canal`. Carga en kN o en toneladas (1 t = 9,80665 kN).
- Tránsito: camiones totales, o TPDC con crecimiento, años, dirección y carril.
- Subbase opcional: granular o tratada con cemento, con el k combinado a la vista.
- Resultados: daño por fatiga y por erosión con barras hasta 100 %, qué rige, tabla por eje, sección a escala y curva «daño según el espesor».
- Botón **«Seguir con las juntas»**: abre la obra de juntas con el espesor y k ya puestos.
- Ejemplo inicial: `CALLE`. Si cambia un dato, el resultado anterior desaparece. Sin desbordes a 360 px.

## 3. Memorias

`tools/memorias_pavimento.js` agrega los cuatro casos de `MEMORIAS`, con sección y curva en SVG, y un `-ejes.csv` por caso (la planilla que se puede volver a
importar). Mismas secciones y firmas que la del rígido AASHTO, con las ecuaciones, las tablas interpoladas y un eje resuelto paso a paso.

## Fuera de alcance

- Tablas simplificadas por categoría, hormigón pobre, alabeo, CBR a k. Láminas nuevas.
- `.github/`, `web/`, los validadores de Claude, `codex/fuentes/` y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/136.pruebas.sh` debe terminar con código 0.
