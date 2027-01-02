# 202 · Agua: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-agua/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/202.pruebas.sh`

Lee antes: `codex/tareas/{200,201}-*.md` y `codex/revisiones/{199,200,201}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usan `apps/frava-losa/` y `apps/frava-canal/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Agua `App.js`, `metro.config.js`, `src/ui/{menu,iconos,ejemplos,datosPoblacion}.js`, `src/ui/pantallas/{Aduccion,Red,Sanitario,Pluvial}.js`, `src/calc/{aduccion,red,sanitario,pluvial,tuberias}.js`, `tools/{casos_agua,memorias_agua}.js`, `tools/validar_costos_agua.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare alternativas de una misma obra de agua (material, clase y diámetros de la tubería, trazado, tipo de red) y elija la de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Si al módulo compartido le falta algo, dilo en el resumen en lugar de cambiarlo.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo propio «Costos», al final del menú, con su trazo. Se comporta como en Losa: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las alternativas vacías se llaman «Alternativa 1» y «Alternativa 2». Conecta `useCostos` sin perder lo que `conectar` ya entrega (población y aducción).

### Transferencia

Botón «Llevar a la comparación económica» en Aducción, Red, Alcantarillado sanitario y Drenaje pluvial, activo cuando `r.ok`. Las otras obras no llevan botón. Un solo componente para las cuatro.

Junto al botón, salvo en Red, el campo opcional «Ancho de zanja» (m), «Dato del proyectista. Sin él no se calcula la excavación.» Si se escribe un valor que no es positivo, el botón se desactiva y se dice por qué. Este dato no entra en los motores ni en las memorias de diseño.

- **Origen:** el tipo (`aduccion-`, `red-`, `sanitario-`, `pluvial-`) y las decisiones del proyectista. Los datos de demanda y lo que calcula la app no entran: la misma alternativa con otra demanda se actualiza conservando sus precios; otra decisión se agrega.
  - Aducción: material, presión de trabajo, recubrimiento, diámetros y longitud del primer tramo escritos (o automático) y longitud horizontal del trazado en metros enteros.
  - Red: abierta o cerrada, material y diámetros por tramo cuando no son los automáticos.
  - Sanitario: diámetro mínimo y diámetros por tramo escritos.
  - Pluvial: tirante relativo máximo, `n` y diámetros por tramo escritos.
- **Nombre:** `Aducción · PVC · 90 m.c.a. · Ø automático`, `Aducción · PVC · 90 m.c.a. · Ø 101.6 / 76.2 mm`, `Red cerrada · PVC · Ø automático`, `Red abierta · PVC · Ø elegidos`, `Colector sanitario · Ø automático`, `Colector pluvial · Ø elegidos`.
- **`cumple`:** en Aducción, `r.ok` y todas las `verificaciones`; en las otras, `r.ok`.
- **`condiciones`:** Aducción `caudal` (l/s) y `desnivel` (nivel inicial menos cota de llegada, m); Red `caudal` (`Qdemanda`); Sanitario `poblacion` (hab); Pluvial `area` (suma de `area_ha`, ha) y `retorno` (años). Nombres: «Caudal», «Desnivel», «Población», «Área drenada», «Período de retorno».

Cantidades **de la obra completa**, en este orden. Una cantidad nula no genera partida.

| Obra | Partidas |
|---|---|
| Aducción | una por diámetro, en el orden de los tramos: `Tubería PVC Ø 101.6 mm · 90 m.c.a.` (m); `Cámara rompe-presión` (ud); `Ventosa` (ud); `Purga` (ud); `Excavación` (m³) |
| Red | una por material y diámetro, de mayor a menor diámetro: `Tubería PVC Ø 50.8 mm` (m) |
| Sanitario y pluvial | una por diámetro, de mayor a menor: `Tubería Ø 200 mm` (m); `Cámara de inspección: base y tapa` (ud); `Cuerpo de cámara` (m, suma de profundidades); `Caída en cámara · ` y su `tipoCaida`, una por tipo en orden de aparición (ud, las `caidas` de más de 1e-6 m); `Excavación` (m³) |

- Longitud de tubería: `Lincl` en red y colectores. En la aducción, la longitud inclinada entre puntos consecutivos de `r.puntos` (`x` y `tubo`), con el diámetro del tramo al que pertenecen.
- Excavación: ancho por la suma de longitud horizontal × promedio de las profundidades extremas. Profundidad = terreno menos fondo del tubo (`terreno − tubo`; en colectores, el terreno de la cámara `a` menos `fondoA` y el de la cámara `b` menos `fondoB`).

Recomendación: «Compara alternativas de la misma obra, con la misma demanda y el mismo nivel de servicio.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son de la obra completa. No incluyen accesorios, anclajes, cama de apoyo, relleno, reposición de pavimento ni pruebas. Agrégalos como partidas si cambian entre alternativas.»
- Sin partida de excavación en alguna: «La excavación no está incluida en «…».» con los nombres.
- Con excavación en alguna: «La excavación usa un solo ancho de zanja y llega hasta el fondo interior del tubo. No incluye la excavación de las cámaras.»
- Con colectores: «Los sumideros y las conexiones domiciliarias no están incluidos.»
- Con obras de tipos distintos: «Hay obras de distinto tipo. Compara aducción con aducción, red con red y colector con colector.»

### Memoria, CSV y Excel

Como en Losa, con el código y el pie de Agua. Sin referencias a otras apps, salvo el título de la publicación de la FHWA. La recomendación final habla de limpieza y purga de la tubería, mantenimiento de válvulas y cámaras, detección de fugas y limpieza de colectores, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_costos_agua.js`, nuevo, con la forma de `casos_losa.js` (`entrada.json salida.json`): tipos `costos` y `costos-diseno`. Este recibe `{ tipo, datos, anchoZanja }`, donde `datos` es la entrada del motor de esa obra, y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`). En la red, `automatico: false` con `diametrosPorTramo` son diámetros elegidos.
- `tools/memorias_costos_agua.js`, nuevo: `costos-fhwa` y `costos-disenos` (la misma aducción en PVC, acero galvanizado y hierro dúctil, con ancho de zanja y «Precios ficticios para probar el cálculo» como fuente), `.html`, `.json` y `.csv` en `tools/salida/memorias_costos_agua/`.
- Pruebas propias en `test/`: las cuatro obras, el mismo diseño con otra demanda conserva los precios, obras de distinto tipo, los avisos, ancho de zanja vacío e inválido y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; bombeo y energía; costear fugas; transferir tanque, captación, cámaras o sumideros; cambiar los motores, láminas o memorias de diseño; las demás apps; `web/`; `.github/`.
