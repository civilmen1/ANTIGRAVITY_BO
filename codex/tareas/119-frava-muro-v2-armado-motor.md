# 119 · FRAVA Muro versión 2: armado del muro en voladizo (motor)
Agente: codex
Archivos: apps/frava-muro/src/calc/armado.js (nuevo), apps/frava-muro/src/calc/voladizo.js (sólo para sacar funciones comunes), apps/frava-muro/tools/casos_muro.js, apps/frava-muro/test/*.test.js (nuevos)
Depende de: 096 a 098 (integradas).
Pruebas: `codex/tareas/119.pruebas.sh`

## Pedido del usuario

> «Agregar un motor completo como GEO5; lleguemos a un súper modelo.»

La versión 1 comprueba la estabilidad del muro en voladizo pero no lo arma. Esta tarea es sólo el **motor** del
armado: pantalla, puntera, talón, refuerzo horizontal y de temperatura. La estabilidad (`voladizo`) no cambia. Lo que
sigue sin fuente (capacidad portante, presión de agua, pilotes) está en `codex/HOJA-DE-RUTA-V2.md`.

## Antes de escribir código

- Lee `apps/frava-muro/tools/validar_muro_v2.py` completo. Es el validador independiente y define el contrato
  exacto: nombres de datos y resultados, valores por omisión, hipótesis, artículos y casos inválidos. **No lo
  modifiques.** Si crees que tiene un error, dilo en tu mensaje final con el número que lo demuestra.
- Lee `apps/frava-muro/src/calc/voladizo.js` y `empujes.js` y **reutiliza** la validación, la geometría, los pesos y
  `rankineInclinado`. Si algo está dentro de `calcularVoladizo`, sácalo a una función común; `voladizo` debe seguir
  dando los mismos resultados.
- Busca en `apps/frava-zapata/src/calc/armado.js` y `apps/frava-viga/src/calc/` las funciones de acero por flexión,
  `β1` y cuantía mínima según `fy`, y **reutilízalas** con `require` en lugar de copiarlas.
- Norma que se declara: «ACI 318-08, según el texto de NSR-10 Título C».

## Tipo nuevo `armado`

Datos: los de `voladizo` más `fc` (21), `fy` (420), `recubrimientoPantalla` (50), `recubrimientoZapata` (75),
`diametroPantalla` (16), `diametroZapata` (16), `diametroHorizontal` (12) y `diametroTemperatura` (12), en MPa y mm.
`fc` de 17 a 70 MPa y `fy` de 280 a 550. Todo por metro de muro.

**Mayoración.** C.9.2.1, ecuación (C.9-2): 1,2 al peso del hormigón y del relleno y 1,6 al empuje del suelo y de la
sobrecarga.

**Pantalla.** Voladizo de altura `H − espesorZapata`, con el empuje activo de la versión 1 (componente horizontal).
Cortante y momento en la base. Acero vertical por flexión con el mínimo de C.10.5.1 y la salvedad de C.10.5.3.
Separación en múltiplos de 10 mm, sin pasar de `mín(3·espesorBase, 450)`; distancia libre según C.7.6.1.

**Refuerzo horizontal de la pantalla** (`horizontal`). C.14.3.3 sobre el espesor medio; dos capas si
`espesorBase > 0,25 m` (C.14.3.4); separación máxima `mín(3·espesorCorona, 450)`.

**Zapata.** Presión lineal bajo la base con las cargas mayoradas (zapata rígida). Dos casos y su envolvente: sin el
peso de la sobrecarga sobre el talón y con él. Si la resultante mayorada sale de la base, el caso se rechaza.
- `puntera`: voladizo desde la cara delantera de la pantalla; momento en la cara y cortante a `d` de ella.
- `talonZapata`: voladizo desde la cara trasera; momento y cortante en la cara; `cara` dice si la tracción queda
  arriba (`superior`) o abajo (`inferior`).
- Mínimo de C.7.12.2.1 (C.10.5.4) y separación máxima `mín(3·espesorZapata, 450)`.
- `temperatura`: acero a lo largo del muro, C.7.12.2.1, separación máxima `mín(5·espesorZapata, 450)`.
- `mayorado`: `Nu`, `eu`, `quPuntera` y `quTalon` del primer caso.

Cuando la sección no alcanza por flexión, `As`, `separacion` y `AsProvisto` van en `null` y el elemento no cumple; no
es un caso inválido.

**Notas obligatorias** (en `notas`, además de la norma):
- «Combinación U = 1,2·D + 1,6·(L + H) (C.9-2). La combinación sísmica no se evalúa en el armado.»
- «Zapata rígida con presión lineal: la norma no fija el procedimiento de análisis del muro; el calculista confirma
  la hipótesis.»
- «No se cuenta el suelo sobre la puntera ni el empuje pasivo.»
- «No se revisan el anclaje, los empalmes ni el dentellón.»

**Avisos:** uno por cada comprobación que no cumple, diciendo cuál y en qué elemento, y uno si `kh > 0` («El armado
no incluye el sismo»).

## `casos_muro.js`

Agrega `['armado', calcularArmado]`.

## Fuera de alcance

- Pantallas, memorias, láminas y `web/` (tarea 120). Muros con contrafuertes, de sótano o anclados.
- `.github/`, los validadores de Claude y las demás apps (salvo `require` de funciones existentes).

## Pruebas de aceptación

`bash codex/tareas/119.pruebas.sh` debe terminar con código 0.
