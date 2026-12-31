# 196 · Muro: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-muro/, apps/frava-pavimento/, apps/frava-canal/src/costos/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/196.pruebas.sh`

Lee antes: `codex/fuentes/costo-ciclo-vida.md`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7), `codex/tareas/194-*.md`, `codex/revisiones/194.md`, el módulo de costos de Pavimento (`src/calc/costos.js`, `src/draw/{tablaCostos,memoriaCostos,graficasCostos,desarrolloCostos}.js`, `src/ui/datosCostos.js`, `src/ui/pantallas/{Costos,Planilla}.js`, `App.js`) y en Muro `App.js`, `src/ui/{menu,datos,PanelMuro}.js`, `src/ui/pantallas/{CalculoMuro,Armado,Voladizo}.js`, `src/draw/{acerosMuro,documentoMuro}.js`, `tools/{casos,memorias}_muro.js`, `tools/validar_costos_muro.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare un muro armado, uno de gravedad y uno de gaviones y vea cuál cumple al menor costo total en valor presente. El criterio lo fijó el usuario para todo diseño, así que el mismo módulo servirá después en las demás apps.

## 2. Un solo módulo

Pasa a `apps/frava-canal/src/costos/` lo que no es propio de pavimentos: el cálculo, las tablas, las gráficas, el desarrollo, las secciones de la memoria y la pantalla. Usa `git mv` para conservar la historia. Pavimento y Muro lo importan; no quedan copias. El módulo común no importa nada de una app: muda también lo que necesite (`Cuadro`, `Planilla`, `serieSvg`) o recíbelo por la configuración.

Cada app entrega una configuración con lo suyo: orígenes, datos vacíos, constructor del documento, panel de vistas, si admite partidas por espesor y área, textos propios y avisos propios. Para Pavimento **nada cambia**: mismos textos, avisos, números, claves de los botones y documentos. Los avisos «Período menor de 35 años» y «no incluye ninguna rehabilitación» son solo de Pavimento.

## 3. Muro: obra nueva `costos`, «Comparación económica»

- Va al final del menú, con su trazo, y abre sin precios, tasa ni período: «Comparación económica no realizada» y lo que falta.
- «Cargar ejemplo» trae el mismo ejemplo publicado por la FHWA. El texto dice que los importes no son precios de Bolivia.
- Partidas solo por cantidad y unidad. Se admite precio 0 para lo que no corresponde.
- Las vistas son las cuatro gráficas del módulo, como en Pavimento.

### Transferencia

Armado, Gravedad y Gaviones llevan el botón «Llevar a la comparación económica», con el mismo comportamiento que en Pavimento (actualiza la alternativa de ese origen, conserva los precios y los datos escritos, no mezcla con el ejemplo y avisa al llegar a seis). Voladizo no transfiere: dice «El costo del muro armado se compara desde Armado, donde se conoce el acero.»

Cantidades **por metro de muro**, en este orden:

| Origen | Partidas |
|---|---|
| `armado` | Hormigón (m³): B·z + (tb + tc)/2·(H − z). Acero de refuerzo (kg): total de `planillaMuro` sin redondear. Encofrado (m²): (H − z) + √((H − z)² + (tb − tc)²) + 2·z |
| `gravedad` | Hormigón ciclópeo o mampostería (m³): área del trapecio. Encofrado (m²): las dos caras, √(H² + frente²) + √(H² + (B − corona − frente)²) |
| `gavion` | Gaviones (m³): Σ ancho·alto de las hiladas |

- El nombre de la partida de hormigón lleva f′c y la del acero fy. El precio queda vacío.
- Si no hay planilla porque el armado no se resuelve, la cantidad de acero queda vacía.
- **`cumple` de Armado exige las dos cosas**: el armado y la estabilidad (vuelco, deslizamiento, excentricidad y presión) con los mismos datos, los criterios iniciales de «Muro en voladizo» (`criterios`) y la presión admisible con sismo igual a `qadm`. Un muro bien armado que vuelca no puede ganar. La pantalla y la memoria dicen de dónde salió el cumplimiento.
- La alternativa guarda `condiciones: { H, gamma, phi, i, q, kh, qadm }`. En gaviones H es la suma de altos. Si dos alternativas que las tienen difieren, hay un aviso: «Las condiciones de diseño no son iguales · Altura H: 5 m en «Muro armado», 4 m en «Gaviones». Compara muros que resuelvan el mismo tramo.» Entra en el resultado, la pantalla y la memoria.
- Aviso fijo cuando hay partidas transferidas: «Las cantidades son por metro de muro y no incluyen excavación, relleno, drenaje ni juntas. Agrégalos como partidas si cambian entre alternativas.» La memoria repite «por metro de muro» en los datos.

### Memoria, CSV y Excel

Las mismas secciones y tablas que en Pavimento, con el código y el pie de Muro. Sin espesores, compactación ni otra referencia a pavimentos, salvo el título de la publicación de la FHWA. La recomendación final habla de drenaje, juntas, corrosión de la malla o del refuerzo y mantenimiento del muro, sin cifras.

## 4. Herramientas y pruebas

- `tools/casos_muro.js`: tipo `costos` (motor) y tipo `costos-diseno`, que recibe `{ origen, datos }` y devuelve como `resultado` la alternativa transferida más `aceroPlanilla` (kg sin redondear o `null`).
- `tools/memorias_muro.js`: `costos-fhwa` (el ejemplo) y `costos-disenos` (los tres muros transferidos con sus datos iniciales y precios de prueba, «Precios ficticios para probar el cálculo» como fuente).
- Pruebas propias en `apps/frava-muro/test/`: transferencia de los tres orígenes, armado que cumple con estabilidad que no cumple, repetir la transferencia sin perder precios, condiciones distintas y apertura sin resultado. Si una prueba general exige que toda obra abra calculada, trata `costos` como en Pavimento: vacía no da resultado y el ejemplo sí.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; cambiar los motores de Muro; excavación, relleno y drenaje calculados; las demás apps; `web/`.
