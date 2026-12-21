# 102 · FRAVA Columna (app 3): motor del diagrama de interacción, verificación y esbeltez
Agente: codex
Archivos: apps/frava-columna/package.json (nuevo), apps/frava-columna/.gitignore (nuevo), apps/frava-columna/src/calc/seccion.js (nuevo), apps/frava-columna/src/calc/diagrama.js (nuevo), apps/frava-columna/src/calc/verificar.js (nuevo), apps/frava-columna/src/calc/esbeltez.js (nuevo), apps/frava-columna/tools/casos_columna.js (nuevo), apps/frava-columna/test/*.test.js (nuevos)
Depende de: 099 (integrada; mismo formato de app sin interfaz).
Pruebas: `codex/tareas/102.pruebas.sh`

## Pedido del usuario

> «Sigue sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 3 del ranking es la **columna con diagrama de interacción**. Va en una app nueva, `apps/frava-columna`:

| Tarea | Contenido |
|---|---|
| **102** (esta) | Motor de cálculo, sin interfaz |
| 103 | Pantallas con el diagrama dibujado, memoria, web, APK y Expo Go |
| 104 | Lámina de armado y exportaciones |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/columna.md`.
  - La **§10** dice cómo se combinan las ecuaciones en la app. Síguela al pie de la letra.
  - La norma que se declara es «ACI 318-08, según el texto de NSR-10 Título C». No escribas que cumple NB 1225001 ni
    ACI 318-19.
  - `factorPnMax` y `cuantiaMax` son parámetros de norma editables, con los valores por defecto de NSR-10 (§10.2).
  - Cita en los comentarios la sección, por ejemplo `// NSR-10 C.10.3.6 (C.10-2)`.
  - No uses ninguna ecuación que no esté en la ficha.
- `apps/frava-columna/tools/validar_columna.py` es de Claude. Léelo entero y no lo modifiques.
  - Define el contrato, los campos, los valores por defecto, las validaciones y los casos.
  - Ante cualquier duda entre esta tarea y el validador, manda el validador.
- `apps/frava-zapata/package.json`, `tools/casos_zapata.js` y `.gitignore` de la 099: copia su formato.
- Reutiliza con `require` relativo lo que ya existe: `positivo` y `enRango` (`frava-agua`), `bisecar`
  (`frava-agua/src/calc/colector.js`), `exigir` y `resolverCaso` (`frava-muro`). No los copies.

## Unidades

mm, MPa, kN y kN·m. `EI` se devuelve en kN·m².

## Contrato `node tools/casos_columna.js entrada.json salida.json`

Toma una lista `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`. Con datos no válidos, `ok: false` y un
mensaje en español.

### Sección (`seccion.js`), común a `diagrama` y `verificar`

- **Datos:** `{b, h, fc = 21, fy = 420, refuerzoTransversal = 'estribos' | 'espiral', factorPnMax, cuantiaMax = 0.04,
  armado: {barrasX, barrasY, diametro, recubrimiento = 40, estribo = 10}}`.
  - `factorPnMax` vale por defecto 0.75 con estribos y 0.80 con espiral.
  - `barrasX` es el número de barras en cada cara perpendicular a `h`; `barrasY`, en cada cara lateral, contando las de
    esquina. Mínimo 2 en cada una.
- **Capas de acero** para la flexión en la dirección de `h`:
  - primera capa a `d0 = recubrimiento + estribo + diametro/2`;
  - `barrasY` capas equidistantes entre `d0` y `h − d0`;
  - las capas extremas llevan `barrasX` barras y las intermedias, 2.
- **Punto del diagrama para un eje neutro `c`** (ficha §2 y §3): `{c, Pn, Mn, et, phi, phiPn, phiMn}`.
  - `a = min(β1·c, h)`.
  - No se descuenta el hormigón desplazado.
  - `εty = fy/Es`.

### `tipo: 'diagrama'` (`diagrama.js`)

**Resultado:** `{Ast, cuantia, cumpleCuantia, beta1, Po, phiPnMax, balanceado, traccionControlada, traccionPura, curva}`.
- `balanceado`: el punto con `c = 0.003·dt/(0.003 + εty)`.
- `traccionControlada`: el punto con `εt = 0.005`, es decir `c = 0.375·dt`.
- `traccionPura`: `{Pn: −Ast·fy, phiPn: −0.9·Ast·fy}`.
- `curva`: 26 puntos, con `c = h·(1.30 − 0.05·i)` para `i` de 0 a 25.

### `tipo: 'verificar'` (`verificar.js`): ficha §10.5 y §10.6

- **Datos:** los de la sección más `{Pu, Mux = 0, Muy = 0}`. `Mux` flexiona en la dirección de `h`; `Muy`, en la de `b`.
- **Una dirección** (`Muy = 0`): `{cuantia, cumpleCuantia, Po, phiPnMax, phiPn, phiMn, biaxial: false, relacion, cumple}`.
  - `phiPn` y `phiMn` son los del punto del diagrama con excentricidad `Mux/Pu`; `phiPn` no supera `phiPnMax`.
  - Con `Mux = 0`, `phiPn = phiPnMax` y `phiMn = 0`.
- **Dos direcciones:** además `{phiPnx, phiPny}` y `biaxial: true`, sin `phiMn`.
  - Para `phiPny` la sección se gira: se intercambian `b` con `h` y `barrasX` con `barrasY`.
  - Bresler con resistencias de diseño (§10.6), limitado por `phiPnMax`.
- `relacion = Pu/phiPn`. `cumple` exige `relacion ≤ 1` y la cuantía dentro de límites.
- **Rechaza:** `Pu ≤ 0`.

### `tipo: 'esbeltez'` (`esbeltez.js`): ficha §6 y §10.7

- **Datos:** `{b, h, fc = 21, lu, k = 1, Pu, M2, M1 = 0, betaDns = 0.6, cargaTransversal = false}`.
  - `M1` lleva signo: positivo en curvatura simple. `|M1| ≤ M2`.
- **Resultado:** `{esbeltez, limite, esbelta, M2min}` y:
  - si no es esbelta: `{delta: 1, Mc: M2, cumple: true}`;
  - si es esbelta: `{Cm, EI, Pc, delta, Mc, cumple}`, con `Mc = delta·max(M2, M2min)` y `cumple = delta ≤ 1.4`.
- **Rechaza:** `Pu ≥ 0.75·Pc`.

## Pruebas propias (`test/*.test.js`)

El caso de control de la ficha §8 (los cuatro puntos, `Po` y `φPn,máx`), `β1` con 35 MPa, la excentricidad mínima de 24 mm
y una prueba por cada rechazo.

## Pruebas de aceptación

`bash codex/tareas/102.pruebas.sh`.

## Fuera de alcance

- Interfaz, memoria, lámina y web.
- Columnas circulares, pórticos con desplazamiento lateral, tracción, cortante y estribos.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni otras apps.
- Si crees que un criterio de la ficha está mal, anótalo en el PR; no lo cambies.
