# 026 · Motor y memoria de rápidas: lisa (perfil, aire y muros), pozas SAF / USBR II / USBR IV y rápida escalonada
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/test/rapidas.test.js
Depende de: 009 (resalto, integrada). Corre en paralelo con la 025: no comparten archivos. El plano, la vista 3D y la pantalla
van en las tareas 027, 028 y 029.

Pruebas: `codex/tareas/026.pruebas.sh`

## Objetivo
El usuario pidió el diseño de rápidas: lisas con sus pozas USBR, y escalonadas. Esta tarea crea el motor `src/calc/rapidas.js`
y su memoria. Cada fórmula lleva su fuente y su estado:
- **VERIFICADO:** reproduce un caso resuelto de la fuente o de la planilla del usuario.
- **SELECCIONADO:** valor elegido de la fuente; la memoria dice `verificar`.

**No inventes valores.** Lo que dice "leído de figura" se copia tal cual de esta tarea.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Reutiliza, sin copiar:
- `src/calc/resalto.js`: `calcularResalto({seccion:'rectangular', dims:{b}, Q, y1})` → y2, Fr1, L…;
- `src/calc/canal.js`: `G`;
- `src/calc/aforos.js`: el patrón `coeficiente` y `{ok, errores, avisos, coeficientes, entrada}`;
- `src/draw/controlDocumento.js`: la estructura de las memorias. El texto `RAP` de `VALIDACION` ya existe; usa
  `seccionValidacion('RAP')` y el código `FC-RAP-…`. **No** modifiques ese archivo;
- `src/draw/memoriaAforo.js`: el modelo de memoria con esquema SVG.

## Qué implementar: `src/calc/rapidas.js` (CommonJS, funciones puras)

### 1. `calcularRapida({ Q, b, n, S0, longitud, cotaInicio?, dx?, alfa = 1, tipoPoza?, dn? })`: rápida lisa rectangular
Método de la planilla del usuario "Perfil hidráulico en la rápida de descarga – obra de seguridad de Carabuco" (Anexo 9), que
es el paso estándar con tramos fijos (Rocha, *Hidráulica de tuberías y canales*, §8.7).

1. **Control:** tirante crítico al inicio, `yc = (q²/g)^(1/3)` con `q = Q/b`. El perfil arranca en `y0 = yc` redondeado a cm,
   como la planilla.
   - Este redondeo es una entrada `y0` opcional: si no viene, usa `yc` sin redondear.
   - Las pruebas de Carabuco pasan `y0 = 0.69`.
2. **Paso estándar** con `θ = atan(S0)`:
   - `E = d·cosθ + α·V²/(2g)`, con d el tirante normal a la solera y `V = Q/(b·d)`;
   - `Sf = (n·V/R^(2/3))²`;
   - en cada tramo `Δx` horizontal, resuelve `d2` (rama supercrítica, `d2 < d1`) con
     `E1 + S0·Δx = E2 + ((Sf1 + Sf2)/2)·Δx`, por bisección;
   - `dx` por defecto: `longitud/22`;
   - para cada fila devuelve `x`, `d`, `A`, `P`, `R`, `V`, `E`, `Sf`, `F = V/√(g·d)`, `B%`, `da` y `muro`.
3. **Aire incorporado** (Douma, citado en la planilla como USACE EM 1110-2-1603; SELECCIONADO):
   - `B% = 10·√(0.2·V²/(g·R) − 1)` si el radicando es mayor que 0; si no, 0;
   - `da = d·(1 + B%/100)`.
4. **Altura de muros** (planilla Carabuco; es la forma del bordo libre de rápidas del USBR, *Design of Small Canal
   Structures*; SELECCIONADO, `verificar`):
   - `muro = d + 0.60 + 0.037·V·d^(1/3)`;
   - devuelve también `muroAire = da + 0.60 + 0.037·V·da^(1/3)` como alternativa conservadora, con un aviso.
5. **Poza al pie:**
   - `y1` y `V1` = última fila; `F1`;
   - `y2` con `calcularResalto` (Bélanger);
   - aplicabilidad (French, *Hidráulica de canales abiertos*, sec. 9.3, págs. 440–448):
     - F1 < 1.7: `sin poza (resalto ondular)`;
     - SAF: 1.7 ≤ F1 ≤ 17;
     - USBR IV: 2.5 ≤ F1 ≤ 4.5;
     - USBR II: F1 > 4.5, para caída ≤ 61 m y q ≤ 46 m³/s/m;
     - devuelve `pozasAplicables` y la recomendada: II si F1 > 4.5, IV si 2.5–4.5, SAF si 1.7–2.5. `tipoPoza` permite
       elegir otra entre las aplicables;
   - dimensiones, con D1 = y1 y D2 = y2:
     - **SAF** (Blaisdell, en French, ec. 9.3.12–9.3.16):
       - `LB = 4.5·y2/F1^0.76`;
       - bloques de entrada y dentellones de altura y1, con ancho y separación `0.75·y1`;
       - dentellones a `LB/3`;
       - umbral final `c = 0.07·y2`;
       - tirante de agua abajo requerido `y2'`: `(1.10 − F1²/120)·y2` para 1.7–5.5, `0.85·y2` para 5.5–11 y
         `(1.00 − F1²/800)·y2` para 11–17;
       - bordo `y2/3`.
     - **USBR II** (Bradley y Peterka 1957, en French, fig. 9.32):
       - bloques `h = w = s = y1`, a `0.5·y1` de la pared;
       - umbral dentado de altura `0.2·y2`, con ancho y separación de dientes `0.15·y2` y talud 2:1;
       - tirante de agua abajo `≥ 1.05·y2`;
       - longitud con `L/y2` interpolado linealmente en la tabla **leída de figura**:

         | F1 | 4 | 6 | 8 | 10 | 12 | 14 |
         |---|---|---|---|---|---|---|
         | L/y2 | 3.6 | 4.0 | 4.2 | 4.3 | 4.3 | 4.25 |

         Fuera del rango, el valor del extremo y un aviso. SELECCIONADO, `leído de figura, verificar`.
     - **USBR IV** (en French, fig. 9.33):
       - al menos 3 bloques de altura `2·y1`, ancho máximo `y1` y separación `2.5·ancho`;
       - tirante de agua abajo `1.05–1.10·y2` (usa 1.10);
       - longitud = la del resalto libre, `6.9·(y2 − y1)` (Rocha, ec. 7-95, VERIFICADO).
   - si viene `dn` (tirante del canal aguas abajo), compara con el requerido y da el aviso
     `Tirante aguas abajo insuficiente: profundizar la poza en ΔZ = …`, con `ΔZ = requerido − dn`.
   - USBR III: aviso `USBR III no implementado: falta la fuente (EM-25)`.

### 2. `calcularEscalonada({ Q, b, h, l, alturaTotal?, ce = 0.54, fe = 0.43, factorMuro = 1.2 })`: rápida escalonada
Fórmulas de Chanson (1994; *The Hydraulics of Stepped Chutes and Spillways*, 2001), tal como las reproduce la planilla del
usuario "Anexo 3 – Análisis hidráulico escalonada". Todas son SELECCIONADO, `verificar con Chanson (2001)`. Los valores `ce`
y `fe` vienen de la planilla.
- `q = Q/b`, `yc = (q²/g)^(1/3)`, `θ = atan(h/l)`, `ks = h·cos θ`.
- **Régimen:**
  - inicio del flujo rasante `dc_onset = h·(1.057 − 0.465·h/l)`;
  - si `yc < dc_onset`: aviso `Flujo escalón a escalón (nappe): las fórmulas de flujo rasante no aplican`, y sigue
    calculando para comparar con la planilla.
- **Inicio de aireación:**
  - `F* = q/√(g·sinθ·ks³)`;
  - `LI = 9.719·sinθ^0.0796·F*^0.713·ks`;
  - `di = 0.4034·sinθ^(−0.04)·F*^0.592·ks`;
  - si `alturaTotal` viene y `LI` supera la longitud inclinada de la rápida, aviso `El flujo no llega a airearse`.
- **Flujo uniforme aireado:**
  - `do = (fe·q²/(8·g·sinθ))^(1/3)`;
  - `y90 = do/(1 − ce)`;
  - `V = q/do`;
  - muro `= factorMuro·y90`.
- **Energía residual** (Chanson): `Hres = do·cosθ + V²/(2g)`, con `do` el tirante de agua clara.

### 3. `calcularCaidaVertical({ Q, b, dz })` (Rand 1955, en French, sec. 9.4; error ≤ 5 %; VERIFICADO contra la ecuación)
- `yc = (q²/g)^(1/3)` y `D = yc/dz`;
- `y1 = dz·0.54·D^1.275`;
- `y2 = dz·1.66·D^0.81`;
- `Ld = dz·4.30·D^0.09`;
- `Lj = 6.9·(y2 − y1)`;
- escalón final `y2/6`.

## Memoria (`src/draw/memoriaRapida.js`)
`memoriaRapidaHtml(r, meta)` para los tres tipos, con `r.tipo` = `rapida`, `escalonada` o `caida`:
- las 8 secciones numeradas;
- tabla del perfil: la primera fila, cada 5 tramos y la última;
- dimensiones de la poza;
- trazabilidad de cada coeficiente con su estado;
- esquema SVG de 320×130: perfil de la rápida con la poza, escalones y caída.
- **Alcance:**
  - el diseño estructural, la subpresión y la socavación no se calculan;
  - USBR III y el disipador de impacto (VI) quedan pendientes de fuente.

## Pruebas (`test/rapidas.test.js`)
Los valores de referencia los verificó Claude.
- **Carabuco:** `Q=4.46, b=2.5, n=0.015, S0=0.27, y0=0.69, dx=0.7164, 22 tramos`.
  - Los tirantes deben ser: x=0.72 → 0.467, x=1.43 → 0.406 y la fila final (x=15.76) → 0.210, con 0.005 m de tolerancia.
    La planilla da 0.47, 0.41 y 0.21.
  - Muro final ≈ 0.996 (0.01). La planilla da 1.00.
  - `B%` final ≈ 26.8 (0.5). La planilla da 26.67.
- **Escalonada (Anexo 3):** `Q=0.20583255, b=0.6, h=0.5, l=0.6667`. Tolerancia 0.2 %; la planilla usó g ≈ 9.82.
  - `yc = 0.22892`, `dc_onset = 0.35413`, `F* = 0.55893`;
  - `LI = 2.4654`, `di = 0.11671`;
  - `do = 0.10243`, `y90 = 0.22268`, muro `0.26721`;
  - aparece el aviso de flujo nappe.
- **Poza:**
  - con `F1 = 8`, USBR II da `L/y2 = 4.2`; con `F1 = 9`, 4.25;
  - con `F1 = 3`, la recomendada es USBR IV;
  - SAF con `F1 = 5`: `LB = 4.5·y2/5^0.76`.
- **Caída:** `Q=1, b=1, dz=2` → los valores de las 4 fórmulas de Rand calculados a mano en la prueba.
- **Memoria:** los 3 tipos dan `ok`, tienen las 8 secciones, `Trazabilidad`, las fuentes (`French`, `Chanson`, `Carabuco`,
  `Rocha`) y ningún `undefined`, `NaN` ni `null`.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Plano, vista 3D y pantalla (027, 028 y 029).
- `controlDocumento.js`, `resalto.js` y `remanso.js`: solo se usan.
- Secciones no rectangulares de rápida, deflector o salto de esquí, USBR III, VI y IX, y socavación.
- No agregar dependencias.
