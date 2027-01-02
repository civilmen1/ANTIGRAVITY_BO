# 105 · FRAVA Viga (app 4): motor de flexión, cortante y flecha de una viga rectangular
Agente: codex
Archivos: apps/frava-viga/package.json (nuevo), apps/frava-viga/.gitignore (nuevo), apps/frava-viga/src/calc/seccion.js (nuevo), apps/frava-viga/src/calc/flexion.js (nuevo), apps/frava-viga/src/calc/cortante.js (nuevo), apps/frava-viga/src/calc/flecha.js (nuevo), apps/frava-viga/tools/casos_viga.js (nuevo), apps/frava-viga/test/*.test.js (nuevos)
Depende de: 099 (integrada; mismo formato de app sin interfaz).
Pruebas: `codex/tareas/105.pruebas.sh`

## Pedido del usuario

> «Sigue sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 4 del ranking es la **viga de hormigón armado**. Va en una app nueva, `apps/frava-viga`:

| Tarea | Contenido |
|---|---|
| **105** (esta) | Motor de cálculo, sin interfaz |
| 106 | Pantallas, memoria, web, APK y Expo Go |
| 107 | Lámina de armado y exportaciones |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/viga.md`.
  - La **§10** dice cómo se combinan las ecuaciones en la app. Síguela al pie de la letra.
  - La norma que se declara es «ACI 318-08, según el texto de NSR-10 Título C». No escribas que cumple NB 1225001 ni
    ACI 318-19.
  - Cita en los comentarios la sección, por ejemplo `// NSR-10 C.11.2.1.1 (C.11-3)`.
  - No uses ninguna ecuación que no esté en la ficha.
- `apps/frava-viga/tools/validar_viga.py` es de Claude. Léelo entero y no lo modifiques.
  - Define el contrato, los campos, los valores por defecto, las validaciones y los casos.
  - Ante cualquier duda entre esta tarea y el validador, manda el validador.
- `apps/frava-zapata/package.json`, `tools/casos_zapata.js` y `.gitignore` de la 099: copia su formato.
- Reutiliza con `require` relativo lo que ya existe (`positivo`, `enRango`, `exigir`, `resolverCaso`, `beta1` y el área
  de una barra si ya están en otra app). Búscalos antes de escribir; no los copies.

## Unidades

mm, MPa, kN y kN·m. Luces en m, cargas en kN/m, flechas en mm, inercias en mm⁴.

## Contrato `node tools/casos_viga.js entrada.json salida.json`

Toma una lista `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`. Con datos no válidos, `ok: false` y un
mensaje en español.

### Sección (`seccion.js`), común a los tres tipos

- **Datos:** `{b, h, fc = 21, fy = 420, recubrimiento = 40, estribo = 10, diametro = 16}`.
- `d = h − recubrimiento − estribo − diametro/2`.
- **Rechaza:** datos no positivos; `fc` fuera de 17–70 MPa; `fy` fuera de 280–550 MPa; `diametro` fuera de 10–32 mm;
  `d ≤ 0`; ancho útil `b − 2·(recubrimiento + estribo) − diametro ≤ 0`.

### `tipo: 'flexion'` (`flexion.js`): ficha §2, §3, §6 y §10.4 a §10.6

- **Datos:** los de la sección más `{Mu, barras}`. `barras` es opcional: si viene, se revisa ese armado; si no, la app
  elige el número de barras.
- **Resultado:** `{d, AsMin, ld, AsReq, As, barras, AsProvisto, a, c, et, phi, Mn, phiMn, separacion, sMaxFisuracion,
  cumpleResistencia, cumpleDuctilidad, cumpleMinimo, cumpleFisuracion, cumple}`.
  - `AsReq`: acero que da `φMn = Mu` con `φ = 0,90`.
  - `As = max(AsReq, min(AsMin, 4/3·AsReq))` (C.10.5.3).
  - `barras`: las necesarias para cubrir `As`, mínimo 2.
  - `separacion`: entre ejes de barras, `(ancho útil)/(barras − 1)`.
  - `sMaxFisuracion`: (C.10-4) con `fs = 2/3·fy` y `cc = recubrimiento + estribo`.
  - `ld`: longitud de desarrollo de la ficha §7, caso simplificado.
- **Sección insuficiente** (no existe `AsReq` real):
  - sin `barras`: `{d, AsMin, ld, AsReq: null, As: null, barras: null, cumple: false}`. No es un rechazo.
  - con `barras`: `AsReq` y `As` nulos y el resto calculado con el armado dado.
- **Rechaza:** `Mu ≤ 0`; `barras` no entero o menor que 2.

### `tipo: 'cortante'` (`cortante.js`): ficha §4 y §10.7

- **Datos:** los de la sección más `{Vu, fyt = 420, ramas = 2}`. `fyt` se limita a 420 MPa en el cálculo.
- **Resultado:** `{d, Vc, phiVc, Av, VsMax, estribos, Vs, sMinimo, sMaximo, sCalculo, s, phiVn, cumple}`.
  - `estribos`: `'ninguno'` si `Vu ≤ 0,5·φVc`; `'minimo'` si `Vu ≤ φVc`; `'calculo'` en otro caso.
  - Con `'ninguno'`: `Vs = 0`, `s = null`, `phiVn = phiVc` y no se devuelven `sMinimo`, `sMaximo` ni `sCalculo`.
  - `sMinimo`: separación que da `Av,mín` (C.11-13). `sMaximo`: `d/2` y 600 mm, o la mitad si `Vs > 0,33·√f'c·bw·d`.
  - `sCalculo`: `Av·fyt·d/Vs`; `null` con estribos mínimos.
  - `s`: el menor de los tres, redondeado hacia abajo a múltiplos de 10 mm.
  - `phiVn = 0,75·(Vc + Av·fyt·d/s)`. `cumple = Vs ≤ VsMax`.
- **Rechaza:** `Vu < 0`; `ramas < 2`; `s < 10 mm`.

### `tipo: 'flecha'` (`flecha.js`): ficha §5 y §10.8

- **Datos:** los de la sección más `{L, wD, wL = 0, barras, fraccionSostenida = 0, xi = 2.0, AsCompresion = 0,
  limiteViva = 360, limiteTotal = 240}`.
- **Resultado:** `{d, Ec, n, Ig, Mcr, x, Icr, MaD, MaDL, IeD, IeDL, IeS, flechaD, flechaDL, flechaViva, lambda,
  flechaDiferida, flechaTotal, limiteViva, limiteTotal, hMinimo, cumpleViva, cumpleTotal, cumple}`.
  - `IeS` es la inercia efectiva con la carga sostenida `wD + fraccionSostenida·wL`.
  - `flechaViva = flechaDL − flechaD`. `flechaDiferida = lambda·(flecha de la carga sostenida)`.
  - `flechaTotal = flechaDiferida + flechaViva`.
  - `limiteViva` y `limiteTotal` se devuelven en mm (`L/360`, `L/240`).
  - `hMinimo`: tabla C.9.5(a), viga simplemente apoyada, con la corrección por `fy`.
- **Rechaza:** `L ≤ 0`; `wD ≤ 0`; `wL < 0`; `barras < 2`; `fraccionSostenida` fuera de 0–1; `xi` fuera de 1–2;
  `AsCompresion < 0`.

## Pruebas propias (`test/*.test.js`)

Los ejemplos de la ficha §8 (McCormac 2.10, 2.49 y 2.51; sección agrietada 2.3; el caso de control de `As,mín` y `Vc`), la
dispensa de 4/3, una viga con `εt < 0,004`, los tres estados de `estribos` y una prueba por cada rechazo.

## Pruebas de aceptación

`bash codex/tareas/105.pruebas.sh`.

## Fuera de alcance

- Interfaz, memoria, lámina y web.
- Viga T, acero de compresión por resistencia, torsión, vigas continuas y diagramas de momentos.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni otras apps.
- Si crees que un criterio de la ficha está mal, anótalo en el PR; no lo cambies.
