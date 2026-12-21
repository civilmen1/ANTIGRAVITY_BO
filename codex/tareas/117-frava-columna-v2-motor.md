# 117 · FRAVA Columna versión 2: sección circular y refuerzo transversal (motor)
Agente: codex
Archivos: apps/frava-columna/src/calc/seccion.js, apps/frava-columna/src/calc/circular.js (nuevo), apps/frava-columna/src/calc/transversal.js (nuevo), apps/frava-columna/src/calc/diagrama.js, apps/frava-columna/src/calc/verificar.js, apps/frava-columna/src/calc/esbeltez.js, apps/frava-columna/src/calc/observaciones.js, apps/frava-columna/tools/casos_columna.js, apps/frava-columna/test/*.test.js (nuevos)
Depende de: 102 a 104 (integradas).
Pruebas: `codex/tareas/117.pruebas.sh`

## Pedido del usuario

> «Columnas: tipos de secciones; madera y acero sólo con perfiles armados con material disponible en Bolivia.»

Esta tarea es sólo el **motor** de lo que tiene fuente leída: la columna circular de hormigón y el refuerzo
transversal (estribos y espiral). Las columnas de acero y de madera siguen bloqueadas: no hay norma de diseño ni lista
de perfiles y planchas en la biblioteca (`codex/HOJA-DE-RUTA-V2.md`).

## Antes de escribir código

- Lee `codex/fuentes/columna.md` y los artículos que cita la cabecera de
  `apps/frava-columna/tools/validar_columna_v2.py` (C.10.10.1.2, C.10.9.2, C.10.9.3, C.7.10.4 y C.7.10.5).
- Lee `apps/frava-columna/src/calc/` completo y **reutiliza**: `φ` variable, búsqueda del punto del diagrama por
  excentricidad, `φPn,máx`, cuantías. La sección circular sólo cambia la geometría (capas de acero y bloque de
  compresión); no dupliques lo demás.
- Lee `validar_columna_v2.py`: define el contrato exacto. **No lo modifiques**, ni `validar_columna.py`.

## 1. Sección circular en los tipos existentes

`diagrama`, `verificar` y `esbeltez` aceptan `seccion: 'circular'` con `D` en lugar de `b` y `h`. Sin `seccion`, o con
`'rectangular'`, todo sigue igual que hoy.

- **Armado:** `{barras, diametro, recubrimiento, estribo}`: `barras` iguales repartidas en un círculo, con una barra
  en la fibra más comprimida. Mínimo 4 con estribos y 6 con espiral (C.10.9.2); menos se rechaza con mensaje.
- **Bloque de compresión:** segmento circular de altura `a = β1·c ≤ D`. Área `R²(θ − sen θ·cos θ)` con
  `θ = arccos((R − a)/R)`, y su centro de gravedad a `2R·sen³θ / [3(θ − sen θ·cos θ)]` del centro.
- **Diagrama:** los mismos puntos y la misma curva de 26 puntos que la rectangular, con `D` en el lugar de `h`.
- **Verificar:** los dos momentos se componen, `Mu = √(Mux² + Muy²)`; no se usa Bresler y `biaxial` es `false`. El
  resultado trae además `Mu`.
- **Esbeltez:** `r = 0,25·D` (C.10.10.1.2), `Ig = π·D⁴/64` y `M2,mín = Pu·(15 + 0,03·D)`.

**Notas nuevas (sección circular):**
- «Barras iguales repartidas en un círculo, con una barra en la fibra más comprimida; con pocas barras la resistencia
  cambia algo según el giro del armado.»
- «En la sección circular los momentos en X y en Y se componen en uno solo.»

## 2. Refuerzo transversal (`transversal`, tipo nuevo)

Datos: `seccion`, `b` y `h` o `D`, `diametroLongitudinal`, `diametroTransversal`, `refuerzoTransversal` (`estribos` o
`espiral`) y `separacion` (entre ejes; en la espiral es el paso).

- **Estribos (C.7.10.5):** diámetro mínimo 10 mm con barras longitudinales de hasta 32 mm y 12 mm con mayores;
  separación máxima `mín(16·db longitudinal, 48·db estribo, menor dimensión de la columna)`.
- **Espiral (C.7.10.4 y C.10.9.3), sólo en sección circular:**
  - diámetro mínimo 10 mm; paso libre (`separacion − diámetro`) entre 25 y 75 mm;
  - núcleo `Dc = D − 2·recubrimiento`, medido al exterior de la espiral;
  - cuantía mínima `0,45·(Ag/Ach − 1)·f'c/fyt`, con `fyt ≤ 700 MPa`;
  - cuantía provista `4·Asp·(Dc − db)/(Dc²·paso)` (volumen de espiral entre volumen de núcleo) y el paso máximo que
    da la cuantía mínima.

**Notas:** «Requisitos generales de C.7.10; no incluye los de disipación de energía del Capítulo C.21 (sismo).» y, en
estribos, «No se revisa la disposición de ganchos y ramas de C.7.10.5.3.».
**Avisos:** uno por comprobación que no cumple.

## Fuera de alcance

- Pantallas, memoria, lámina y web (tarea 118). Columnas de acero, madera o mixtas. Pórticos con desplazamiento
  lateral. Cualquier archivo fuera de `apps/frava-columna`. Ninguna dependencia nueva.

## Pruebas de aceptación

`bash codex/tareas/117.pruebas.sh` debe terminar con código 0:

- `npm test` de `frava-columna` (las pruebas anteriores siguen pasando; agrega las tuyas).
- `validar_columna.py` y `validar_columna_v2.py` con «0 fallas».
- Las memorias y la lámina de la versión 1 siguen validando.
