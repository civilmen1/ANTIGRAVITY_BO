# 187 · Viga: cabida de las barras, anclajes, empalmes y acero de piel
Agente: codex
Archivos: apps/frava-viga/src/, apps/frava-viga/test/, apps/frava-viga/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/187.pruebas.sh`

Lee antes: `apps/frava-viga/src/calc/` (flexion, flexionT, flecha, flechaT, seccion, seccionT, observaciones), `src/draw/` (desarrolloViga, memoriaFlexion, memoriaFlexionT, acerosViga, planosViga, vistasViga), `src/ui/`, `apps/frava-columna/src/calc/detalle.js` y `tools/validar_detalle_viga.js`.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 0. Error que corrige

En «Flexión» rectangular no se revisa si las barras caben. Con b = 200, h = 500, f'c = 25 y Mu = 180 da 7 Ø16 con separación libre de −2 mm y dice «Cumple». Es lo primero que hay que arreglar.

## 1. Cálculo

Módulo nuevo `src/calc/detalle.js`, usado por `flexion` y `flexionT`. Longitudes en mm.

En `flexion`:
- `separacionLibre = separacion − db`, `separacionMinima = máx(db; 25)` (C.7.6.1, p. 107), `nMaxCapa` con la fórmula que ya está en `seccionT.js` (compártela) y `cumpleCabida = barras ≤ nMaxCapa`. `cumple` la incluye.
- Si no caben, aviso con el máximo por capa y la salida: aumentar b, usar barras mayores o dos capas en «Sección T», forma rectangular. No cambies el número de barras ni agregues capas solo.

En `flexion` y `flexionT`, cuando hay barras, `resultado.detalle`:
- `ld` = máx(300; fy·db/(K·√f'c)), con `√f'c ≤ 8.3` (C.12.1.2, p. 229). Si la separación libre de la capa inferior ≥ db, K = 2.1 hasta Ø20 y 1.7 para mayores. En otro caso K = 1.4 y 1.1 (C.12.2.2, p. 230).
- `ldSuperior`: igual con el factor 1.3 dentro del máximo, para barras con más de 300 mm de hormigón fresco debajo (C.12.2.4, p. 232).
- `ldh` = máx(0.24·fy·db/√f'c; 8·db; 150), gancho estándar, sin los factores de reducción de C.12.5.3 (C.12.5.1 y C.12.5.2, p. 234).
- `empalme` y `empalmeSuperior`: clase B, máx(300; 1.3·ld), con la ld sin su mínimo de 300 (C.12.15.1, p. 252).
- `piel`: `null` si h ≤ 900. Si h > 900 (C.10.6.7, p. 157), `{ zona, n, separacion }` por cara: `zona = h/2 − (h − d1)`, con d1 el canto de la capa inferior, `n = ⌈zona/s⌉` con `s` la de C.10-4 y `fs = 2·fy/3`, `separacion = zona/n`. `cc` es la misma de la cara en tracción.

`resultado.ld` de `flexion` sigue existiendo y vale lo mismo que `detalle.ld`. Cuando la flexión no tiene barras se deja la de hoy, con `√f'c ≤ 8.3`, y no hay `detalle`.

Avisos sin incumplimiento, en todos los cálculos de sección: recubrimiento < 40 mm (C.7.7.1, p. 109). En `flecha` y `flechaT`, si las barras indicadas no caben.

Notas en `flexion` y `flexionT`: apoyos laterales a no más de 50·b, con el valor en metros (C.10.4.1, p. 155, b es el ancho de la cara comprimida). Al menos 1/3 de las barras inferiores en vigas simples, o 1/4 en continuas, se prolonga 150 mm dentro del apoyo (C.12.11.1, p. 245). La separación mínima también rige entre empalmes (C.7.6.4, p. 107).

## 2. Entregables

- Pantalla: los valores de `detalle`, con nombres claros («Gancho estándar», «Empalme de barras inferiores»…).
- Memoria: desarrollo numérico de cada valor y control «Cabida · C.7.6.1» en `flexion`.
- Lámina y DXF: ld, gancho y empalme en el cuadro o en las notas. Si no caben las barras, nota de que no cumple.
- Acero de piel, si `piel` no es nulo: dato nuevo `diametroPiel` (por defecto 10, solo visible con h > 900), dibujado en la sección, el alzado y la vista 3D, y fila «Piel» en la planilla con `2·n` barras. La norma no fija el diámetro: dilo en una nota y no lo cuentes en la resistencia.
- Nada se solapa ni se quita.

Las pruebas de `apps/frava-viga/test/` que esperen exactamente lo que cambia esta tarea (huellas de contenido, filas de memoria) puedes actualizarlas. Explica cada una en tu mensaje final. No toques las demás. `web/` no se toca: si su referencia queda atrás, dilo.

## Fuera de alcance

Requisitos sísmicos (C.21), torsión (C.11.5), acero de compresión y corte de barras por diagrama de momentos.
