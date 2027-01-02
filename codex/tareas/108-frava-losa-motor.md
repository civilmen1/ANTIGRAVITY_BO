# 108 · FRAVA Losa (app 5): motor de la losa en dos direcciones por coeficientes y del método directo
Agente: codex
Archivos: apps/frava-losa/package.json (nuevo), apps/frava-losa/src/calc/coeficientes.js (nuevo), apps/frava-losa/src/calc/tablasMetodo3.js (nuevo), apps/frava-losa/src/calc/panel.js (nuevo), apps/frava-losa/src/calc/directo.js (nuevo), apps/frava-losa/tools/casos_losa.js (nuevo), apps/frava-losa/test/*.test.js (nuevos)
Depende de: 105 (integrada; mismo formato de app sin interfaz).
Pruebas: `codex/tareas/108.pruebas.sh`

## Pedido del usuario

> «Sigue sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 5 del ranking es la **losa en dos direcciones**. Va en una app nueva, `apps/frava-losa`:

| Tarea | Contenido |
|---|---|
| **108** (esta) | Motor de cálculo, sin interfaz |
| 109 | Pantallas, memoria, web, APK y Expo Go |
| 110 | Lámina de armado y exportaciones |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/losa.md`.
  - La **§8** dice cómo se combinan las ecuaciones en la app. Síguela al pie de la letra.
  - La norma que se declara es «ACI 318-08, según el texto de NSR-10 Título C». No escribas que cumple NB 1225001 ni
    ACI 318-19.
  - Cita en los comentarios la sección, por ejemplo `// NSR-10 C.13.9.6 (C.13-8)`.
  - No uses ninguna ecuación que no esté en la ficha.
- **Tablas:** `codex/fuentes/losa_metodo3_nsr10.csv` tiene las cuatro tablas C.13.9-1 a C.13.9-4.
  - Cópialas a `src/calc/tablasMetodo3.js` como datos, sin cambiar ningún valor. `-` pasa a `null`.
  - Una prueba propia compara el módulo con el CSV, valor por valor.
- `apps/frava-losa/tools/validar_losa.py` es de Claude. Léelo entero y no lo modifiques.
  - Define el contrato, los campos, los valores por defecto, las validaciones y los casos.
  - Ante cualquier duda entre esta tarea y el validador, manda el validador.
- `apps/frava-viga` (tarea 105): copia el formato de `package.json` y `tools/casos_viga.js`. El `.gitignore` ya existe.
- Reutiliza con `require` relativo lo que ya existe (`positivo`, `enRango`, `exigir`, `resolverCaso`, y `beta1` o el
  factor φ si `frava-viga` los exporta). Búscalos antes de escribir; no los copies.

## Unidades

Luces en m, cargas en kN/m², momentos en kN·m/m (kN·m en el método directo), cortantes y cargas de viga en kN/m,
espesores y separaciones en mm, acero en mm²/m.

## Contrato `node tools/casos_losa.js entrada.json salida.json`

Toma una lista `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`. Con datos no válidos, `ok: false` y un
mensaje en español.

### `tipo: 'panel'` (`panel.js` y `coeficientes.js`): ficha §2, §4, §5 y §8.2 a §8.8

- **Datos:** `{la, lb, caso, h, fc = 21, fy = 420, recubrimiento = 20, diametro = 10, cargaMuerta = 0, cargaViva,
  pesoHormigon = 24, factorMuerta = 1.2, factorViva = 1.6}`.
- **Resultado:** `{m, pesoPropio, qDu, qLu, qu, coeficientes, momentos, dA, dB, AsMin, sMax, armado, cortante,
  cargaVigaLarga, cargaVigaCorta, hMinimo, cumpleEspesor, cumple}`.
  - `coeficientes`: `{CaNeg, CbNeg, CaPosD, CbPosD, CaPosL, CbPosL, qa, qb}`; `null` donde la tabla no tiene valor.
  - `momentos`: `{MaNeg, MbNeg, MaPos, MbPos, MaNegDiscontinuo, MbNegDiscontinuo}`.
    - `MaNeg` es `null` si la dirección corta no tiene ningún borde continuo.
    - `MaNegDiscontinuo` es `null` si sus dos bordes son continuos. Igual para `b`.
  - `armado`: `{aNeg, aPos, aNegDiscontinuo, bNeg, bPos, bNegDiscontinuo}`; cada uno es `null` si su momento es `null`, o
    `{M, d, AsReq, As, sCalculo, s, AsProvisto, et, phiMn, cumple}`.
    - `As = max(AsReq, AsMin)`. `sCalculo = 1000·(área de la barra)/As`.
    - `s`: el menor entre `sCalculo` y `sMax`, redondeado hacia abajo a múltiplos de 10 mm.
    - Si la sección no alcanza (no existe `AsReq`): `{M, d, AsReq: null, As: null, s: null, cumple: false}`.
  - `cortante`: `{Vua, Vub, phiVca, phiVcb, cumple}`.
  - `cumple`: espesor, cortante y todas las franjas.
- **Rechaza:** `caso` que no sea un entero de 1 a 9; datos no positivos; cargas negativas; `fc` fuera de 17–70 MPa; `fy`
  fuera de 280–550 MPa; `diametro` fuera de 8–25 mm; `la > lb`; `la/lb < 0,5`; `dB ≤ 0`.

### `tipo: 'directo'` (`directo.js`): ficha §3 y §8.9

- **Datos:** `{qu, l1, l2, ln, vano = 'interior' | 'extremo', bordeExterior = 'sinVigaDeBorde', betaT = 0}`.
  - `bordeExterior`: `'noRestringido'`, `'sinVigaDeBorde'`, `'conVigaDeBorde'` o `'restringido'`; solo cuenta en el vano
    extremo.
- **Resultado:** `{lnEfectiva, Mo, momentos, anchoFranjaColumna, anchoFranjaCentral, franjaColumna, franjaCentral}`.
  - `lnEfectiva = max(ln, 0,65·l1)`.
  - `momentos`, `franjaColumna` y `franjaCentral`: `{negInterior, positivo, negExterior}`; `negExterior` es `null` en el
    vano interior.
  - `anchoFranjaColumna = 2·0,25·min(l1, l2)`.
- **Rechaza:** datos no positivos; `ln > l1`; `l2/l1` fuera de 0,5–2; `vano` o `bordeExterior` desconocidos; `betaT < 0`.

## Pruebas propias (`test/*.test.js`)

El caso de regresión de la ficha §6 (panel caso 2 de 4 × 5 m y `Mo = 185,15 kN·m`), las tablas contra el CSV, la
interpolación en `m = 0,825`, `qa + qb = 1`, un panel con borde discontinuo y una prueba por cada rechazo.

## Pruebas de aceptación

`bash codex/tareas/108.pruebas.sh`.

## Fuera de alcance

- Interfaz, memoria, lámina y web.
- Losas nervadas, losa en una dirección, punzonamiento, pórtico equivalente, flechas calculadas y franjas de columna del
  método de coeficientes.
- No modifiques `tools/validar_*.py`, `codex/fuentes/`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni otras apps.
- Si crees que un criterio de la ficha está mal, anótalo en el PR; no lo cambies.
