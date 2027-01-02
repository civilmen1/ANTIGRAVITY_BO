# 066 · Botón «Optimizar diseño»: ajustar al valor más cercano sin errores ni observaciones
Agente: codex
Archivos: apps/frava-canal/src/calc/optimizar.js (nuevo), apps/frava-canal/src/ui/variablesDiseno.js (nuevo), apps/frava-canal/src/ui/optimizar.js (nuevo), apps/frava-canal/src/ui/pantallas/*.js, apps/frava-canal/App.js, apps/frava-canal/test/optimizar.test.js (nuevo), apps/frava-canal/test/variablesDiseno.test.js (nuevo)
Depende de: 065 (integrada).

Pruebas: `codex/tareas/066.pruebas.sh`

## Pedido del usuario (resumen fiel)
> «Una vez que el usuario carga todas las unidades siguen saliendo algunos errores. Debería tener un botón de
> rearmar, recalcular u optimizar. Si no hay ningún error ni observación, no pasa nada. Cuando se aprieta, se deben
> optar por los valores más cercanos a los introducidos: optimizar el cálculo. La memoria se puede sacar sin
> optimizar, pero siempre sale con observaciones; para evitarlas necesitamos el botón de optimización de diseño.»

## 1. Motor genérico (`src/calc/optimizar.js`, CommonJS puro, sin React)
Exporta `optimizarDiseno({ datos, calcular, variables, maxEvaluaciones = 600 })`.
- **`datos`:** el estado de la pantalla, el mismo objeto de textos `d` que usa `useHerramienta`.
- **`calcular(d)`:** la función que ya tiene cada pantalla. Devuelve `{ ok, errores, avisos }`.
- **`variables`:** solo las **variables de diseño** que se pueden mover (§2). Cada una es:
  - `{ campo, min, max, paso }` si es numérica;
  - `{ campo, opciones: [...] }` si es discreta, por ejemplo diámetros comerciales o un selector.
- **Costo de un `d`:**
  - 1000 × (número de errores, o 1 si `ok` es falso y no hay errores listados);
  - más 10 × (número de avisos **corregibles**);
  - más Σ((x − x₀)/s)², con s = máx(|x₀|, 10·paso);
  - más 1 por cada variable discreta distinta de la original.
  - Un **aviso corregible** es el que no aparece en **todos** los `d` evaluados. Mantén un conteo y, al final,
    clasifica como «informativos» los avisos presentes en el inicio y en el resultado que nunca desaparecieron.
    Simplificación válida: cuenta todos los avisos en el costo, porque los que no dependen de los datos suman lo
    mismo en todos los puntos.
- **Búsqueda determinista por patrones:**
  - Parte de x₀ redondeado al paso.
  - Recorre pasos de 16, 8, 4, 2 y 1 × `paso`.
  - En cada paso prueba +/− por variable y acepta cada mejora.
  - Las discretas se recorren completas por variable.
  - Repite mientras mejore, hasta `maxEvaluaciones`.
  - Nunca sale de [min, max].
  - Escribe los números con los decimales del paso; usa `.` como separador.
- **Devuelve:**
  `{ datos, cambios: [{ campo, antes, despues }], antes: { errores, avisos }, despues: { errores, avisos }, informativos, evaluaciones, mejoro }`.
- **Si el inicio no tiene errores ni avisos:** devuelve `mejoro: false` y `cambios: []` sin evaluar nada más.
- **Si no logra quitar todo:** devuelve lo mejor que encontró y lo que queda.

## 2. Variables de diseño por pantalla (`src/ui/variablesDiseno.js`)
Exporta `VARIABLES_DISENO[idPantalla](d)`, que devuelve la lista de variables para el estado actual. Por ejemplo,
según el tipo de rápida o de aforo elegido.

**Regla de ingeniería, no negociable:**
- **Nunca** se mueven los datos del sitio o del problema:
  - caudales (Q, Q₀);
  - Manning de materiales existentes;
  - pendiente del canal existente;
  - cotas, niveles y terreno;
  - longitudes impuestas por el sitio: L del sifón, del puente canal, del tramo de infiltración, ancho del camino;
  - propiedades del sedimento y del suelo.
- **Solo** se mueven las dimensiones que decide el proyectista: anchos (b, B), taludes de obra nueva, alturas y
  bordos, diámetros comerciales, longitudes de transición y de poza, espaciamientos, número de barrotes, tipo de
  poza, revestimiento sí/no y el tipo de entrada Ke.
- Si dudas de un campo, **déjalo fijo** y anótalo en el PR.
- **Rangos:** razonables y con la fuente del criterio cuando exista. Por ejemplo, el talud según el material de
  la tabla que ya usa la app.
- **Pasos comerciales:**
  - 0.05 m en anchos;
  - 0.25 en taludes;
  - 0.01 m en alturas;
  - diámetros de la lista `DIAMETROS` de `sifon.js`.

Cubre las 13 pantallas: canal, remanso, infiltración, tomas (cada tipo), rápidas (cada tipo), resalto, caudales
(cada tipo), transiciones, desarenador, puente canal, sifón, alcantarilla y toma lateral.

## 3. Interfaz (`src/ui/optimizar.js`)
Componente `BotonOptimizar({ acento, d, setD, calcular, variables })`, colocado en cada pantalla justo antes de
los botones de memoria y plano.
- **Visibilidad:** solo aparece si el cálculo actual tiene errores o avisos. Si está limpio, en su lugar va el
  texto «Diseño sin observaciones».
- **Al tocar «Optimizar diseño»:**
  1. corre el motor sin bloquear la pantalla de golpe: `setTimeout(…, 0)` y un indicador;
  2. muestra una tabla «Campo · Antes → Después», con la etiqueta legible de cada campo;
  3. muestra cuántas observaciones quedan y cuáles son informativas, es decir, que no dependen de los datos;
  4. ofrece los botones «Aplicar» y «Descartar».
- **«Aplicar»:** hace `setD(resultado.datos)`. El esquema fijo y los resultados se actualizan solos.
- **Si no hay mejora posible:** «No se encontró un ajuste cercano que elimine las observaciones», con la lista de
  las que quedan.
- **La memoria y el plano siguen disponibles siempre**, optimizado o no. No cambies `BotonesMemoria` ni
  `BotonesPlano`.

## 4. Pruebas
- **`optimizar.test.js`, sobre un `calcular` sintético:**
  1. Con `x < 2` da error y con `x > 5` da aviso. Desde `x = 1.3` llega a `x = 2.0`, el valor válido más
     cercano.
  2. Desde `x = 3` (limpio) no evalúa nada y `mejoro` es falso.
  3. Respeta min y max.
  4. Una variable discreta elige la opción válida más cercana.
  5. Un aviso que nunca desaparece queda en `informativos`.
  6. El resultado es determinista (dos corridas dan lo mismo).
- **`variablesDiseno.test.js`:**
  1. Las 13 pantallas tienen variables.
  2. Ninguna incluye Q, Q0, n del canal existente, S del canal existente, cotas ni L de sitio.
  3. Para cada pantalla hay **al menos un caso real** (datos de las pruebas existentes, ligeramente alterados) con
     error o aviso corregible que el motor elimina o reduce. El caso queda documentado en la prueba.

## Fuera de alcance
- Cambiar criterios o fórmulas de cálculo.
- Cambiar memorias o láminas.
- Dependencias nuevas.
