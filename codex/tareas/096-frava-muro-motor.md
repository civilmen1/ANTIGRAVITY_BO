# 096 · FRAVA Muro (app 6): motor de muros de contención, gaviones y taludes
Agente: codex
Archivos: apps/frava-muro/package.json (nuevo), apps/frava-muro/.gitignore (nuevo), apps/frava-muro/src/calc/empujes.js (nuevo), apps/frava-muro/src/calc/voladizo.js (nuevo), apps/frava-muro/src/calc/gravedad.js (nuevo), apps/frava-muro/src/calc/gavion.js (nuevo), apps/frava-muro/src/calc/talud.js (nuevo), apps/frava-muro/tools/casos_muro.js (nuevo), apps/frava-muro/test/*.test.js (nuevos)
Depende de: 093 (integrada; mismo formato de app sin interfaz).
Pruebas: `codex/tareas/096.pruebas.sh`

## Pedido del usuario

> «Sigue sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 6 del ranking es **muro de contención, gaviones y taludes**. Va en una app nueva, `apps/frava-muro`:

| Tarea | Contenido |
|---|---|
| **096** (esta) | Motor de cálculo, sin interfaz |
| 097 | Pantallas, memorias, web, APK y Expo Go |
| 098 | Láminas y exportaciones |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/muros-taludes.md`. Trae archivo y página de cada ecuación.
  - La **§8** dice cómo se combinan las ecuaciones en la app. Síguela al pie de la letra.
  - Cita en los comentarios la abreviatura y la página, por ejemplo `// MAN-4 p3, ec. 5.3`.
  - **No uses ninguna ecuación que no esté en la ficha.** Lo que la ficha marca «NO ENCONTRADO» queda fuera: capacidad
    portante de Vesic o Terzaghi, pasivo, armado, talud infinito.
  - La ficha anota erratas de las fuentes (§6.1, §6.2). Usa la forma corregida que indica la §8.
- `apps/frava-muro/tools/validar_muro.py` es de Claude. Léelo entero y no lo modifiques.
  - Define el contrato, los nombres de los campos, los valores por defecto, las validaciones y los casos.
  - Ante cualquier duda entre esta tarea y el validador, manda el validador.
- `apps/frava-pavimento/package.json`, `tools/casos_pavimento.js` y `.gitignore` de la 093: copia su formato.
- `apps/frava-agua/src/calc/tanque.js` (`positivo`) y `colector.js` (`bisecar`): reutilízalos con `require` relativo si
  los necesitas. No los copies.

## Unidades

kN, m, kPa y grados. Todo por metro de muro. Las fórmulas empíricas de juntas de gavión de MAN-4 están en t/m² y t/m³:
convierte con 9.80665 kN/t.

## Contrato `node tools/casos_muro.js entrada.json salida.json`

Toma una lista `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`. Cada tipo llama a una función
`calcularX(datos) → {ok, errores, avisos, notas, resultado}`. Con datos no válidos, `ok: false` y un mensaje en español.

### `tipo: 'empuje'` (`empujes.js`)

- **Datos:** `{phi, delta = 0, beta = 90, i = 0, kh = 0, kv = 0}`. `beta` es el ángulo del trasdós con la horizontal.
- **Resultado:** `{K0, KaRankine, KaRankineInclinado, KaCoulomb}` y, si `kh > 0`, `{theta, psi, KAE}` (θ en grados).
- **Ecuaciones:** ficha §1.1, §1.2, §1.3 y §1.6. En Mononobe-Okabe el ángulo del paramento es `90 − beta`.
- **Rechaza:** `i > phi`; `phi − θ − i < 0`; geometría sin solución.

### Bloque de estabilidad (común a los tres muros)

Cada muro devuelve un bloque `estatico` y, si `kh > 0`, un bloque `sismo`:

`{N, Mr, Mv, FSv, FSd, e, sigmaMax, sigmaMin, cumpleVuelco, cumpleDeslizamiento, cumpleExcentricidad, cumplePresion, cumple}`

- Momentos respecto de la arista inferior del frente. `e = B/2 − (Mr − Mv)/N`.
- Presiones: ficha §2.2. Trapecial si `|e| ≤ B/6`; triangular si no, con `sigmaMin = 0`. Si `|e| ≥ B/2`, `ok: false`.
- Mínimos: datos opcionales `fsVuelco`, `fsVuelcoSismo`, `fsDeslizamiento`, `fsDeslizamientoSismo`, `excentricidad` y
  `excentricidadSismo` (fracción de B), con los valores por defecto de la ficha §8.7.
- `cumplePresion`: `sigmaMax ≤ qadm` (estático) o `≤ qadmSismo` (sismo; si falta, `qadm`).
- El `cumple` del resultado es el de `estatico` y el de `sismo` a la vez.

### `tipo: 'voladizo'` (`voladizo.js`): ficha §8.4 y §8.6

- **Datos:** `{H, B, puntera, espesorCorona, espesorBase, espesorZapata, gamma, phi, i = 0, q = 0, gammaHormigon = 24, mu,
  qadm, qadmSismo, kh = 0, kv = 0, puntoSismo = 0.6, inerciaRelleno = true}`.
  - `H` es la altura total, con la zapata.
  - La pantalla tiene el trasdós vertical y el frente inclinado: `espesorCorona` arriba y `espesorBase` abajo.
  - Talón = `B − puntera − espesorBase`.
- **Empuje:** Rankine con relleno inclinado sobre el plano vertical del talón, de altura `Hv = H + talón·tan i`, paralelo
  al relleno. El de peso propio actúa a `Hv/3` y el de la sobrecarga, `Ka·q·Hv`, a `Hv/2`.
- **Pesos:** zapata, pantalla (rectángulo y triángulo) y relleno sobre el talón (rectángulo y cuña inclinada).
- **Sismo:** KAE con `δ = i` y paramento vertical. El incremento y las inercias van como dice la §8.6.
- **Resultado:** `{Ka, Hv, talon, Ea, Wmuro, Wrelleno, estatico, KAE, dEae, sismo, cumple}`. `Ea` incluye la sobrecarga.
- **Rechaza:** talón negativo; `espesorBase < espesorCorona`; `espesorZapata ≥ H`.

### `tipo: 'gravedad'` (`gravedad.js`): ficha §8.5 y §4.4, con `α = 0`

- **Datos:** `{H, B, corona, frente = 0, gammaMuro = 23, gamma, phi, delta = phi, i = 0, q = 0, mu, qadm, qadmSismo, kh, kv,
  puntoSismo}`.
  - Sección trapecial. `frente` es la proyección horizontal del paramento frontal.
  - El trasdós proyecta `B − corona − frente`.
- **Resultado:** `{beta, H, Ka, Ea, Ev, Eh, W, estatico, KAE, dEae, sismo, cumple}`. Los bloques llevan además `T`.

### `tipo: 'gavion'` (`gavion.js`): ficha §4.3, §4.4, §8.5 y §8.8

- **Datos:** `{hiladas: [{ancho, alto, desfase = 0}], alfa = 6, gammaGavion | (gammaPiedra, porosidad = 0.3), gamma, phi,
  delta = phi, i = 0, q = 0, mu, qadm, qadmSismo, kh, kv, puntoSismo, Pu = 8.6}`.
  - Las hiladas van de abajo arriba.
  - `desfase` es la distancia del frente de la hilada al frente de la primera.
  - `alfa` es la inclinación del muro hacia el relleno, de 0 a 10°.
- **Bloque exterior:** el mismo núcleo del muro de gravedad, ahora con `alfa`. El plano de empuje une el talón de la
  primera hilada con la arista superior trasera de la última.
- **Juntas:** una por cada hilada desde la segunda, con las hiladas que quedan encima y sin sismo:
  `{hilada, N, T, e, sigmaMax, sigmaAdm, tauMax, tauAdm, cumple}`.
- **Resultado:** el del muro de gravedad más `{gammaGavion, juntas}`. `cumple` incluye las juntas.

### `tipo: 'circulo'` y `tipo: 'talud'` (`talud.js`): ficha §5.1, §5.2 y §8.9

- **Datos comunes:** `{H, beta, gamma, c, phi, ru = 0, kh = 0, dovelas = 30, profundidadMax = H, fsMinimo}`.
  - `fsMinimo` vale 1.5 por defecto, o 1.1 si `kh > 0`.
- **Geometría:** pie del talud en (0, 0). El terreno es `y = 0` para `x ≤ 0`, sube con `beta` hasta la corona
  (`L = H/tan beta`, `y = H`) y sigue horizontal.
- **Círculo válido:**
  - centro por encima de la corona (`yc > H`);
  - punto más bajo no más hondo que `profundidadMax` bajo el pie;
  - corta el terreno en dos puntos; se toman el de menor y el de mayor abscisa.
- **Dovelas:** de igual ancho `b` entre esos dos puntos. Todo se evalúa en el centro de la dovela:
  - `h` = terreno − base, y debe ser positivo en todas;
  - `W = γ·b·h`;
  - `sin α = (x − xc)/R`;
  - `u = ru·γ·h`;
  - `yg` = base + `h/2`.
- **Bishop:**
  - arranca con el FS de Fellenius;
  - termina con `|ΔFS| < 1e-6`;
  - el círculo se descarta si alguna dovela tiene `mα < 0.2`.
- **`circulo`:** datos `{xc, yc, R}`. Resultado `{FS, FSfellenius, cumple}`. `FSfellenius` es `null` si `kh > 0`.
- **`talud`:** busca el círculo válido de menor FS de Bishop. Resultado `{FS, FSfellenius, xc, yc, R, cumple}`.
  - Usa una malla de centros y radios y después refina alrededor del mejor.
  - El validador recalcula el círculo que devuelves y exige que tu FS no supere el mínimo de su propia malla gruesa.
  - Debe tardar menos de 2 s por talud.

## Pruebas propias (`test/*.test.js`)

Al menos una por cada valor impreso de la ficha que el validador usa en su autoprueba (Coulomb 0.5088 y 0.4098, Rankine
inclinado 0.3847, KAE 0.3966 y 0.393) y por cada rechazo.

## Pruebas de aceptación

`bash codex/tareas/096.pruebas.sh`.

## Fuera de alcance

- Interfaz, memorias, láminas y web.
- Capacidad portante calculada, pasivo, dentellón, armado, subpresión y empuje de agua.
- Taludes estratificados y superficies no circulares.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md`, `codex/revisiones/` ni otras apps.
- Si crees que un criterio de la ficha está mal, anótalo en el PR; no lo cambies.
