# 121 · FRAVA Pavimento versión 2: análisis de la losa rígida, juntas, pasadores y barras de amarre (motor)
Agente: codex
Archivos: apps/frava-pavimento/src/calc/losa.js (nuevo), apps/frava-pavimento/src/calc/juntas.js (nuevo), apps/frava-pavimento/src/calc/pasadores.js (nuevo), apps/frava-pavimento/src/calc/amarre.js (nuevo), apps/frava-pavimento/tools/casos_pavimento.js, apps/frava-pavimento/test/*.test.js (nuevos)
Depende de: 093 a 095 (integradas).
Pruebas: `codex/tareas/121.pruebas.sh`

## Pedido del usuario

> «Pavimento rígido y pavimento flexible con todo.»

La versión 1 da el espesor por AASHTO 93. Esta tarea es sólo el **motor** de lo que ahora tiene fuente leída para el
pavimento rígido: esfuerzos en la losa, juntas, pasadores y barras de amarre. `lef`, `transito`, `flexible` y
`rigido` no cambian.

## Antes de escribir código

- Lee `codex/fuentes/v2-pavimento.md`, secciones (a), (b), (c) y (e): fórmulas, tablas, páginas, ejemplos resueltos y
  las advertencias (la errata de `β²` en b.3, el admisible ACI con el diámetro en pulgadas).
- Lee `apps/frava-pavimento/tools/validar_pavimento_v2.py` completo. Es el validador independiente y define el
  contrato exacto: nombres de datos y resultados, unidades, valores por omisión, intervalos y casos inválidos. **No
  lo modifiques.** Si crees que tiene un error, dilo en tu mensaje final con el número que lo demuestra.
- Lee `apps/frava-pavimento/src/calc/rigido.js` y **reutiliza** su forma de validar y de devolver
  `{ok, errores, resultado}` con `notas` y `avisos`.
- Fuente que se declara en `notas`: «Métodos de análisis de pavimentos rígidos (Westergaard, Bradbury, Friberg,
  PCA y FHWA), según las láminas de curso de la biblioteca del proyecto».

## Tipos nuevos

Los cuatro comparten el radio de rigidez relativa `l` (una sola función).

**`losa`.** Esfuerzo (kPa) y deflexión (mm) por una carga circular en la esquina (Westergaard e Ioannides), el
interior y el borde (círculo y semicírculo). Si vienen `L`, `W` y las temperaturas, agrega `alabeo` (Bradbury). Si
viene `Sc`, agrega `fatiga` con la relación de esfuerzos del borde y las repeticiones admisibles de la PCA
(`null` e `ilimitada: true` cuando SR ≤ 0,45).

**`juntas`.** Longitud máxima de losa (`mín(5·l; 4,5 m)`), abertura de la junta, longitud con la que la abertura
llega a 1 mm, si hay trabazón de agregados y tracción por fricción con el soporte.

**`pasadores`.** Diámetro y longitud de la tabla PCA 1975 (la primera fila cuyo espesor alcanza al de la losa),
reparto de la carga entre pasadores (50 % transferido, reparto lineal hasta `1,8·l`, carga sobre el primer pasador
si `posicion` es `borde` o sobre el del centro si es `interior`) y esfuerzo portante de Friberg contra el admisible.

**`amarre`.** Acero por metro de junta, separación (múltiplo de 5 cm, máximo 1,20 m), longitud por adherencia
(2,4 MPa) y longitud de la tabla FHWA cuando la barra y el grado están en ella.

**Notas obligatorias:**
- `losa`: «Las deflexiones de las fórmulas cerradas difieren de 17 a 30 % de un cálculo por elementos finitos; los
  esfuerzos, hasta 3 %.» y «El esfuerzo de alabeo se informa aparte; la fuente no da una regla para sumarlo al de
  la carga.»
- `losa` con fatiga: «La fatiga usa el esfuerzo de borde de una sola carga; no es el método de espesores de la PCA.»
- `juntas`: «La separación de juntas longitudinales y la relación largo/ancho no tienen criterio numérico en la
  fuente.»
- `pasadores`: «Kc por omisión es el valor superior del intervalo de la fuente (409 GPa/m), que da el mayor
  esfuerzo; la abertura de 2,5 mm es la del ejemplo. Ambos son editables.» y «La fuente no dice cuándo son
  obligatorios los pasadores.»
- `amarre`: «El esfuerzo de trabajo del acero va de 0,67 a 0,75 de fy según la fuente; por omisión 0,75.» y
  «Ninguna barra debe quedar a menos de 40 cm de una junta transversal.»

**Avisos:** uno por cada comprobación que no cumple (`cumpleLongitud`, `trabazon`, `cumple` del pasador).

## `casos_pavimento.js`

Agrega los cuatro tipos.

## Fuera de alcance

- Pantallas, memorias, láminas y `web/` (tarea 122). Acero de losas reforzadas, Road Note 31 y curvas CBR.
- `.github/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/121.pruebas.sh` debe terminar con código 0.
