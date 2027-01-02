# 115 · FRAVA Zapata versión 2: zapata combinada y cabezal de pilotes (motor)
Agente: codex
Archivos: apps/frava-zapata/src/calc/armado.js (nuevo), apps/frava-zapata/src/calc/combinada.js (nuevo), apps/frava-zapata/src/calc/cabezal.js (nuevo), apps/frava-zapata/src/calc/zapata.js (sólo para sacar funciones comunes), apps/frava-zapata/tools/casos_zapata.js, apps/frava-zapata/test/*.test.js (nuevos)
Depende de: 099 a 101 (integradas).
Pruebas: `codex/tareas/115.pruebas.sh`

## Pedido del usuario

> «Tipología: todas las disponibles en el mercado, con y sin pilotes.»

Esta tarea es sólo el **motor** de las dos tipologías que tienen fuente leída: la zapata combinada rectangular de dos
columnas y el cabezal rectangular sobre pilotes. Plan general y lo que queda pendiente: `codex/HOJA-DE-RUTA-V2.md`.
La zapata aislada (tipos `zapata` y `dimensionar`) no cambia.

## Antes de escribir código

- Lee `codex/fuentes/zapata.md` y `codex/fuentes/v2-hormigon.md` §9 (NSR-10 C.15, con páginas).
- Lee `apps/frava-zapata/src/calc/zapata.js` y **reutiliza**: cortante en una dirección, punzonamiento, acero por
  flexión, número de barras y separación. Si una función está dentro de `calcularZapata`, sácala a `armado.js` y
  úsala desde los tres motores; `zapata` debe seguir dando los mismos resultados.
- Lee `apps/frava-zapata/tools/validar_zapata_v2.py`. Es el validador independiente y define el contrato exacto:
  nombres de datos y resultados, valores por omisión, orden de las comprobaciones y casos inválidos. **No lo
  modifiques.** Si crees que tiene un error, dilo en tu mensaje final con el número que lo demuestra.
- Norma que se declara: «ACI 318-08, según el texto de NSR-10 Título C».

## 1. Zapata combinada (`combinada`)

Rectangular `L × B × h`, con dos columnas sobre el eje largo: la 1 a `a1` del borde izquierdo y la 2 a `s` de la 1.
Cargas axiales `PD1`, `PL1`, `PD2`, `PL2`; sin momentos.

**Alcance y fuente.** La norma no da procedimiento (C.15.10.1 y C.15.10.3). Se resuelve por estática con la hipótesis
de **zapata rígida y presión lineal**, y así debe decirlo la nota.

- **Servicio.** Peso de zapata y relleno como en `zapata`. Posición de la resultante de las columnas, excentricidad
  respecto al centro, `LIdeal = 2·xResultante` (largo con el que la presión sería uniforme), `qmax`, `qmin`. Si la
  resultante sale del tercio central, el caso se rechaza con un mensaje que pida alargar la zapata.
- **Resistencia.** Para cada combinación (1,4D; 1,2D + 1,6L), presión neta lineal a lo largo de `L` y columnas como
  cargas puntuales en su eje. Envolvente de:
  - momento con tracción abajo (`longitudinalInferior`) y con tracción arriba (`longitudinalSuperior`), evaluados en
    las cuatro caras de las columnas y en el punto de cortante nulo entre ellas;
  - cortante en una dirección a `d` de cada cara (se omiten las secciones entre columnas si no hay espacio);
  - punzonamiento de cada columna a `d/2`; si el perímetro sale por un extremo de la zapata, es de tres lados
    (`borde: true`, `αs = 30`) y se recorta en el borde;
  - flexión transversal bajo cada columna en una franja de ancho `cx + d` recortada en los bordes, o el ancho que dé
    el usuario (`franja1`, `franja2`).
- Acero mínimo de C.7.12.2 en todas las caras (C.15.10.4 y C.10.5.4) y separación máxima `mín(3h, 450)`.
  `transversalMinimo` es el acero por metro fuera de las franjas.

**Notas obligatorias:**
- «Zapata rígida con presión lineal: la norma no fija el procedimiento (C.15.10.3); el calculista confirma la
  hipótesis.»
- «El ancho de la franja transversal bajo cada columna (cx + d) es una hipótesis editable; la norma no lo fija.»
- «No se incluye el momento desbalanceado en el punzonamiento de la columna de borde (C.11.11.7).»
- «No se usa el Método Directo de Diseño (C.15.10.2).»

## 2. Cabezal de pilotes (`cabezal`)

Retícula de `nx × ny` pilotes (1 a 3 por lado, 2 a 9 en total) de diámetro `dp`, separaciones `sx` y `sy`, distancia
`borde` del eje del pilote al borde, columna centrada `cx × cy`, altura `h` y `empotramiento` del pilote (100 mm).
`Radm` es la capacidad admisible de un pilote: **la da el estudio geotécnico**, la app no la calcula.

- Cabezal rígido: `R = P/n ± Mx·x/Σx² ± My·y/Σy²` (C.15.2.2 y C.15.2.3). En servicio se suma el peso del cabezal;
  `cumpleCapacidad` y `sinTraccion`.
- Canto útil medido desde la cabeza del pilote: `h − empotramiento − recubrimiento − …`.
- Cortante en una dirección a `d` de la cara, con la fracción de C.15.5.4 para cada pilote.
- Punzonamiento de la columna a `d/2`, con la misma fracción medida respecto al perímetro crítico.
- Punzonamiento del pilote más cargado (C.11.11.1.2 y CR15.5): perímetro circular a `d/2`; si no cabe hasta el
  borde, cuarto de círculo más dos tramos rectos y, con una sola fila, además la sección recta a todo el ancho.
  `perimetrosSolapados` avisa cuando la separación es menor que `dp + d`.
- Flexión en la cara de la columna (C.15.4.2), con la reacción concentrada en el eje del pilote.
- `metodoSeccionalObligatorio` (C.15.5.3) y esfuerzo axial del pilote (C.15.11.3, propio de NSR-10).
- Altura sobre el refuerzo inferior no menor que 300 mm (C.15.7).

**Avisos** (cuando ocurre): un aviso por comprobación que no cumple; pilotes en tracción; perímetros solapados
(«el calculista revisa el perímetro conjunto, CR15.5»); cortante en una dirección igual a cero porque todos los
pilotes quedan dentro de la sección crítica («revise el cortante junto a la columna, CR15.5.4»).

**Notas obligatorias:**
- «La capacidad admisible del pilote es un dato del estudio geotécnico; esta app no la calcula.»
- «Cabezal rígido con pilotes articulados en su cabeza y reacción concentrada en el eje (C.15.2.3).»
- «Método seccional (C.11.11 y C.15.5.4). Si ningún pilote dista de la columna más de dos veces la altura sobre
  el pilote, C.15.5.3 permite también el modelo puntal-tensor del Apéndice C-A, que aquí no se usa.»
- «Los límites de esfuerzo del pilote son los de C.15.11.3, artículo propio de NSR-10.»
- «No se revisan el efecto de grupo, el asentamiento, la carga lateral ni el diseño del pilote.»

## Fuera de alcance

- Pantallas, memoria, lámina y web (tarea 116). Cualquier archivo fuera de `apps/frava-zapata`.
- Capacidad geotécnica del pilote, grupos, asentamientos, cabezales triangulares o de cinco pilotes, zapata con viga
  de equilibrio, losa de cimentación, micropilotes.
- Ninguna dependencia nueva.

## Pruebas de aceptación

`bash codex/tareas/115.pruebas.sh` debe terminar con código 0:

- `npm test` de `frava-zapata` (las pruebas anteriores siguen pasando; agrega las tuyas).
- `validar_zapata.py` y `validar_zapata_v2.py` con «0 fallas».
- Las memorias y la lámina de la versión 1 siguen validando.
