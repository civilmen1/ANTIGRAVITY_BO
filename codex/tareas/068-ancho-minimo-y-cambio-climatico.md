# 068 · Ancho mínimo de 0.30 m, espesores mínimos de revestimiento y cambio climático en tomas
Agente: codex
Archivos: apps/frava-canal/src/calc/criterios.js (o el módulo de criterios que ya exista; si no, `src/calc/mantenimiento.js`, nuevo), apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/calc/revestimientos.js, apps/frava-canal/src/calc/remanso.js, apps/frava-canal/src/calc/transiciones.js, apps/frava-canal/src/calc/puenteCanal.js, apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/src/calc/alcantarilla.js, apps/frava-canal/src/calc/tomaCanal.js, apps/frava-canal/src/calc/infiltracion.js, apps/frava-canal/src/calc/desarenador.js, apps/frava-canal/src/calc/resalto.js, apps/frava-canal/src/calc/tomas.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/ui/variablesDiseno.js, apps/frava-canal/src/ui/pantallas/Tomas.js, apps/frava-canal/src/draw/memoriaToma.js, apps/frava-canal/test/*.test.js (solo agregar pruebas)
Depende de: 067 (integrada).

Pruebas: `codex/tareas/068.pruebas.sh`

## Pedido del usuario (ingeniero proyectista; criterio propio, fuente: el proyectista)
> «Cualquier canal que se vaya a diseñar deberá considerarse con dimensiones mínimas para su limpieza y
> mantenimiento: ningún canal podrá tener anchos menores a 30 cm, y si el programador lo pone hay que dejar la
> observación de que es muy angosto. Recomienda factores de seguridad debidos al cambio climático, en vista de que
> los caudales podrían estar disminuyendo, en tomas y otras obras, según publicaciones externas.»

## 1. Ancho mínimo de canal: 0.30 m
1. **Constante y función compartidas:**
   - Una sola constante `ANCHO_MINIMO_MANTENIMIENTO = 0.30` (m), con el comentario «Criterio del proyectista
     (FRAVA): ancho mínimo para limpieza y mantenimiento».
   - Una función `avisoAnchoMinimo(b, nombre = 'b')`. Si b < 0.30, devuelve: «Ancho {nombre} = {b} m menor que
     0.30 m: muy angosto para limpieza y mantenimiento (criterio del proyectista).»
   - Reutilízala en todos los módulos; **no** dupliques el texto.
2. **Dónde se aplica:** solo en anchos de **canales a superficie libre**. Es un **aviso**, no un error: el cálculo
   sigue.
   - canal (b de base);
   - remanso;
   - transiciones (bf y bc);
   - puente canal (b del conducto);
   - rápidas (b de la rápida y ancho de la poza);
   - alcantarilla (b del canal de llegada);
   - toma lateral (b del canal lateral);
   - infiltración (b);
   - desarenador (canal de llegada);
   - resalto (b, si la sección es rectangular o trapezoidal);
   - tomas (`anchoCanal`).
3. **Dónde no se aplica:**
   - vertederos, compuertas, orificios ni gargantas Parshall, que son estructuras de aforo;
   - conductos circulares (D);
   - sección triangular, que no tiene base.
4. **En `variablesDiseno.js`:** el mínimo de esos anchos sube de 0.05 a 0.30. Así «Optimizar diseño» nunca
   propone un canal más angosto, y si el usuario puso 0.20 lo lleva a 0.30.

## 2. Cambio climático en tomas
No hay un factor normativo único verificado. La app **no inventa un número**: pide el dato y avisa.

1. **Campo opcional nuevo en Tomas** (lateral, tirolesa y galería): `fcc` = «Reducción de caudal por cambio
   climático (%)», entre 0 y 80.
2. **Si `fcc` está vacío:** aviso informativo, siempre presente en tomas:
   «Cambio climático: no se consideró reducción del caudal disponible. Las proyecciones indican pérdida continua de
   glaciares en los Andes y menor disponibilidad de agua en estiaje (IPCC AR6 GT I, hoja regional de América
   Central y del Sur). Se recomienda verificar la toma con un caudal disponible reducido (dato fcc).»
3. **Si `fcc` tiene valor:** la toma se verifica con el agua disponible reducida.
   - Busca en `tomas.js` el dato que representa el **agua disponible en la fuente**: caudal del río o de diseño
     en la tirolesa, nivel de estiaje o carga del acuífero en la galería, nivel o caudal del río en la lateral.
   - Recalcula la verificación existente con ese dato × (1 − fcc/100).
   - Reporta en los resultados «Con reducción de {fcc} %: …», con el valor verificado y si la toma sigue captando
     el caudal de diseño.
   - Si un tipo no tiene un dato de fuente que reducir, explícalo en el aviso y anótalo en el PR. **No inventes
     una relación.**
   - Para la galería, aplica la reducción a la carga hidráulica disponible (H − h) y anota en el PR que es un
     criterio a verificar.
4. **Memoria:** sección «Consideración de cambio climático» con:
   - el fcc adoptado, o «no considerado»;
   - la referencia (IPCC AR6 WGI, Regional Fact Sheet – Central and South America, 2021);
   - el resultado de la verificación.
5. **«Optimizar diseño»:** `fcc` es dato del proyectista, **no** una variable de diseño. No lo muevas.

## 3. Espesor mínimo de revestimiento (fuente: `codex/fuentes/espesores-minimos-revestimiento.md`)
Agrega a cada revestimiento de `revestimientos.js` un `espesorMinimo` con su `fuente` y su estado. Si el espesor
ingresado es menor, sale el **aviso** «Espesor {e} m menor que el mínimo {emin} m para {revestimiento} ({fuente})».

| Revestimiento | espesorMinimo | Fuente |
|---|---|---|
| Concreto, sección rectangular | 0.089 m | NRCS CPS 428 |
| Concreto, otras secciones, v < 2.7 m/s | 0.051 m (clima frío, criterio conservador para los Andes) | NRCS CPS 428 |
| Concreto, otras secciones, 2.7 ≤ v ≤ 3.7 m/s | 0.064 m | NRCS CPS 428 |
| Geomembrana HDPE | 0.00076 m | NRCS CPS 428 |

- **Geomembrana:** agrega además el aviso informativo «Cubrir la geomembrana con ≥ 0.15 m de suelo (0.23 m con
  tránsito de ganado), partículas ≤ 10 mm (NRCS CPS 428)».
- **Mampostería, ladrillo, gaviones y hormigón ciclópeo:** sin mínimo con fuente. Aviso informativo «Espesor
  mínimo sin fuente verificada: definir según el pliego del proyecto».
- **No cambies** los espesores por defecto actuales.
- En «Optimizar diseño», el `espesor` del canal (si está como variable) no baja del mínimo.

## Pruebas
- Concreto rectangular de 0.075 m da el aviso de espesor mínimo; trapezoidal de 0.075 m con v < 2.7 m/s no lo da.
- HDPE de 0.0005 m da el aviso; el valor por defecto de 1.5 mm no lo da.
- **Ancho mínimo:**
  - Canal con b = 0.20 da el aviso de ancho mínimo; con b = 0.30 no lo da.
  - Lo mismo en transiciones (bf) y en la toma lateral.
  - Un vertedero de 0.20 m **no** da el aviso.
  - Optimizar sobre canal con b = 0.20 propone b ≥ 0.30.
- **Cambio climático:**
  - Tomas sin `fcc` dan el aviso de cambio climático.
  - Tirolesa con `fcc = 30` muestra la verificación reducida y su memoria incluye la sección.
- Todas las pruebas existentes siguen pasando. Si un caso de referencia queda con el aviso nuevo por b < 0.30,
  solo se acepta el aviso adicional: los valores no cambian.

## Fuera de alcance
- Cambiar fórmulas hidráulicas.
- Láminas.
