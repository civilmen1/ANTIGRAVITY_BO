# 099 · FRAVA Zapata (app 1): motor de zapata aislada
Agente: codex
Archivos: apps/frava-zapata/package.json (nuevo), apps/frava-zapata/.gitignore (nuevo), apps/frava-zapata/src/calc/zapata.js (nuevo), apps/frava-zapata/src/calc/dimensionar.js (nuevo), apps/frava-zapata/tools/casos_zapata.js (nuevo), apps/frava-zapata/test/*.test.js (nuevos)
Depende de: 096 (integrada; mismo formato de app sin interfaz).
Pruebas: `codex/tareas/099.pruebas.sh`

## Pedido del usuario

> «Sigue sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 1 del ranking es la **zapata aislada**. Va en una app nueva, `apps/frava-zapata`:

| Tarea | Contenido |
|---|---|
| **099** (esta) | Motor de cálculo, sin interfaz |
| 100 | Pantallas, memoria, web, APK y Expo Go |
| 101 | Lámina de armado y exportaciones |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/zapata.md`.
  - La **§11** dice cómo se combinan las ecuaciones en la app. Síguela al pie de la letra.
  - La norma que se declara es «ACI 318-08, según el texto de NSR-10 Título C». No escribas que cumple NB 1225001 ni
    ACI 318-19.
  - Cita en los comentarios la sección, por ejemplo `// NSR-10 C.11.11.2.1 (C.11-33)`.
  - No uses ninguna ecuación que no esté en la ficha. Zapata combinada, sismo y despegue en dos direcciones quedan fuera.
- `apps/frava-zapata/tools/validar_zapata.py` es de Claude. Léelo entero y no lo modifiques.
  - Define el contrato, los campos, los valores por defecto, las validaciones y los casos.
  - Ante cualquier duda entre esta tarea y el validador, manda el validador.
- `apps/frava-muro/package.json`, `tools/casos_muro.js` y `.gitignore` de la 096: copia su formato.
- `apps/frava-agua/src/calc/tanque.js` (`positivo`): reutilízalo con `require` relativo. No lo copies.

## Unidades

| Magnitud | Unidad |
|---|---|
| Cargas y momentos | kN, kN·m |
| Dimensiones | m |
| Presiones | kPa |
| f'c, fy | MPa |
| Recubrimiento, diámetro, cantos útiles, longitudes de desarrollo, separaciones | mm |
| Áreas de acero | mm² |

## Contrato `node tools/casos_zapata.js entrada.json salida.json`

Toma una lista `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`. Con datos no válidos, `ok: false` y un
mensaje en español.

### `tipo: 'zapata'` (`zapata.js`, `calcularZapata`)

- **Datos:** `{B, L, h, cx, cy, PD, PL = 0, MxD = 0, MxL = 0, MyD = 0, MyL = 0, qadm, Df = h, fc = 21, fy = 420,
  fcColumna = fc, recubrimiento = 75, diametro = 16, gammaSuelo = 18, gammaHormigon = 24}`.
  - `B` y `cx` van en la dirección `x`; `L` y `cy`, en `y`.
  - `Mx` produce excentricidad en `x`. Los momentos entran con su valor absoluto.
- **Servicio:** ficha §11.3 y §11.4. Resultado `{Wzapata, Wsuelo, Ptotal, ex, ey, qmax, qmin, contactoTotal, cumplePresion}`.
- **Presión de diseño:** ficha §11.5. Combinaciones `'1.4D'` y `'1.2D + 1.6L'`. Resultado `{combinacion, Pu, qu}`:
  `combinacion` es la de mayor `qu` y `Pu` es el mayor axial mayorado.
- **Cantos útiles:** `{dx, dy, d}` (§11.6).
- **Cortante en una dirección** (§3), a `d` de la cara: `cortanteX` y `cortanteY`, cada uno `{Vu, phiVc, cumple}`.
- **Punzonamiento** (§4), a `d/2`, columna interior (`αs = 40`): `punzonamiento: {bo, Vu, phiVc, cumple}`.
- **Flexión** (§5), en la cara de la columna: `flexionX` y `flexionY`, cada uno
  `{Mu, AsReq, AsMin, As, barras, separacion, cumple}`.
  - `flexionX` es el acero paralelo a `x`, repartido en el ancho `L`.
  - `barras` cubre `As` y respeta la separación máxima (el menor de `3h` y 450 mm), con dos barras como mínimo.
  - `separacion = (ancho − 2·recubrimiento − diametro)/(barras − 1)`.
  - Si la sección no alcanza, `cumple: false` y los campos de acero van en `null`. No es un rechazo.
- **Reparto en la dirección corta** (§5, ec. 15-1): `gammaS`.
- **Aplastamiento y pasadores** (§7, §11.8): `aplastamiento: {phiPnbColumna, phiPnbZapata, AsPasadores, cumple}`.
- **Desarrollo** (§6, §11.9): `desarrollo: {ld, disponibleX, disponibleY, cumple}`. Si no cumple, aviso de gancho.
- **Altura mínima** (§5, C.15.7): `cumpleAltura`, con `dy ≥ 150 mm`.
- **`cumple`:** presión, contacto total, los dos cortantes, punzonamiento, las dos flexiones, aplastamiento y altura.
- **Rechaza:** datos no positivos; `Df < h`; columna que no cabe; despegue con excentricidad en dos direcciones; resultante
  fuera de la zapata; `fc`, `fy` o `diametro` fuera de rango (ver el validador).

### `tipo: 'dimensionar'` (`dimensionar.js`, `dimensionarZapata`)

- **Datos:** los de `zapata` sin `B`, `L` ni `h`, más `{relacion = 1, hMin = 0.30}`. `relacion` es `L/B`, de 0.5 a 3.
- **Tanteo de 5 en 5 cm**, exactamente como `dimensionar` del validador:
  1. `h` arranca en `hMin`.
  2. `B` arranca en el mayor de 0.60 m y `cx + 0.10` redondeado hacia arriba; `L` es `relacion·B` redondeado hacia arriba.
  3. Se toma la primera `B` (hasta 10 m) que cumple presión y contacto total.
  4. Si con esa planta fallan el cortante, el punzonamiento, la flexión o la altura mínima, `h` sube 5 cm (hasta 2 m) y
     se vuelve al paso 2. El aplastamiento no entra en el tanteo, porque no depende de `h`.
- **Resultado:** el de `zapata` más `{B, L, h}`.

## Pruebas propias (`test/*.test.js`)

Al menos una por cada valor de control de la ficha §9 que el validador usa en su autoprueba y una por cada rechazo.

## Pruebas de aceptación

`bash codex/tareas/099.pruebas.sh`.

## Fuera de alcance

- Interfaz, memoria, lámina y web.
- Zapata combinada, de borde o de esquina; sismo y viento; pilotes.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni otras apps.
- Si crees que un criterio de la ficha está mal, anótalo en el PR; no lo cambies.
