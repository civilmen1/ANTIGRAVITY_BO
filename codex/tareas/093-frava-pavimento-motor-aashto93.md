# 093 · FRAVA Pavimento (app 7): motor AASHTO 1993 para pavimento flexible y rígido
Agente: codex
Archivos: apps/frava-pavimento/package.json (nuevo), apps/frava-pavimento/src/calc/aashto93.js (nuevo), apps/frava-pavimento/src/calc/transito.js (nuevo), apps/frava-pavimento/src/calc/flexible.js (nuevo), apps/frava-pavimento/src/calc/rigido.js (nuevo), apps/frava-pavimento/tools/casos_pavimento.js (nuevo), apps/frava-pavimento/test/*.test.js (nuevos), apps/frava-pavimento/.gitignore (nuevo)
Depende de: 090 (integrada).
Pruebas: `codex/tareas/093.pruebas.sh`

## Pedido del usuario

> «Luego sin parar hasta terminar todas las app.» «Usa nuestra librería de Google Drive.»

La app 7 del ranking (`reports/Top diez planillas Excel ingeniería civil.md`) es el **pavimento AASHTO 93**, flexible y
rígido. Se hace en una app nueva, `apps/frava-pavimento`, en tres tareas:

| Tarea | Contenido |
|---|---|
| **093** (esta) | Motor de cálculo, sin interfaz |
| 094 | Pantallas, memorias, web, APK y Expo Go |
| 095 | Láminas (sección típica 1:50, detalle de capas 1:10) y exportación a Civil 3D |

## Antes de escribir código

- **Fuente única:** `codex/fuentes/pavimentos-aashto93.md`. Es la ficha que Claude preparó con los PDF de la
  biblioteca de Drive del usuario y trae archivo y página de cada ecuación.
  - Cita en los comentarios la abreviatura y la página, por ejemplo `// DAP-03 p. 42`.
  - **No uses ninguna ecuación que no esté en esa ficha.** Lo que la ficha marca «NO ENCONTRADO» queda fuera.
- `apps/frava-pavimento/tools/validar_pavimento.py` es de Claude. Léelo y no lo modifiques.
  - Define el contrato de `casos_pavimento.js`, los nombres de los campos, las unidades y los casos de control.
  - Su autoprueba confirma que sus ecuaciones reproducen las 7 590 celdas de las tablas LEF y los ejemplos B1, B3 y B5.
- `apps/frava-vial/package.json`, `apps/frava-vial/tools/casos_vial.js` y `apps/frava-vial/.gitignore`: copia su
  formato.
  - Por ahora solo hacen falta `name`, `version`, `private` y `scripts.test` (`node --test test/*.test.js`), sin
    dependencias. La 094 agrega Expo.
- `apps/frava-agua/src/calc/colector.js` (`bisecar`) y `apps/frava-agua/src/calc/tanque.js` (`positivo`): reutilízalos
  con `require` relativo, como hace `frava-vial`. No los copies.

## Unidades

La app trabaja en SI y convierte adentro, porque las ecuaciones de AASHTO 93 están en unidades inglesas.

| Magnitud | Unidad en la app | Conversión |
|---|---|---|
| Cargas por eje | t | kips = t / 0.45359237 |
| Módulos (Mr, E, S'c, Ec) | MPa | psi = MPa × 145.0377377 |
| k | MPa/m | MPa/m = pci × 0.2714471 |
| Espesores | cm | in = cm / 2.54 |
| Profundidad de la roca | m | — |

## Contrato `node tools/casos_pavimento.js entrada.json salida.json`

Toma una lista de `{id, tipo, datos}` y escribe una lista `{id, ok, errores, resultado}`, como `casos_vial.js`. Cada
tipo llama a una función `calcularX(datos) → {ok, errores, avisos, notas, resultado}`.

### `tipo: 'lef'`: factor de equivalencia de carga (`aashto93.js`, `factorEquivalencia`)

- **Datos:** `{pavimento: 'flexible'|'rigido', eje: 'sencillo'|'tandem'|'tridem', cargaT, pt, SN | D}`, con D en cm.
- **Ecuaciones:** flexible DAP-03 p. 46 y rígido DAP-04 p. 12, literales de la ficha §3.4. L2 = 1, 2 o 3.
- **Resultado:** `{LEF}`.
- **Validación:** el eje debe ser uno de los tres; `cargaT`, SN y D, positivos; pt, menor que pi (4.2 flexible, 4.5
  rígido) y mayor que 1.5.

### `tipo: 'transito'`: tránsito de diseño W18 (`transito.js`)

- **Datos:** `{pavimento, SN | D, pt, anios, crecimiento, DS = 0.5, DL = 1.0, vehiculos: [{nombre, tmda, ejes: [{tipo, cargaT}]}]}`.
  - `crecimiento` es la tasa anual en decimal y puede ser 0.
  - DS = 0.5 y DL = 1.0 son los valores del TESA Guayaramerín (TESA-9 §9.5.2). Van como valores por defecto
    editables.
- **Cálculo:**
  - factorVehiculo = Σ LEF de sus ejes;
  - W18 = Σ tmda · 365 · G · DS · DL · factorVehiculo;
  - G = n si la tasa es 0, y ((1 + g)ⁿ − 1)/g si no.
- G es la suma de una serie geométrica y la ficha no trae una fórmula de crecimiento. Agrega a `notas`: «Factor de
  crecimiento por interés compuesto, criterio del proyectista: la fuente no trae fórmula».
- Agrega también a `notas`: «Cargas por eje ingresadas por el proyectista; verifique los límites legales vigentes
  (D.S. 25629 no disponible en la biblioteca)».
- **Resultado:** `{G, W18, filas: [{nombre, factorVehiculo, W18}]}`.

### `tipo: 'flexible'` (`flexible.js`)

**Datos:**

| Campo | Contenido | Por defecto / validación |
|---|---|---|
| `W18` | ejes equivalentes | > 0 |
| `R` | confiabilidad en % | de 50 a 99.999 |
| `So` | desviación estándar | > 0; aviso fuera de 0.40–0.50 |
| `pi`, `pt` | serviciabilidad inicial y final | pi = 4.2; 1.5 < pt < pi |
| `Mr` o `CBR` | subrasante: Mr en MPa, o CBR | con CBR: Mr = 1500·CBR psi (DAP-03 p. 59), solo si CBR < 10; con CBR ≥ 10 sin Mr, error que pide Mr |
| `carpeta` | `{a}` o `{E}` en MPa | con E: a1 = 0.40·log10(E/435 000 psi) + 0.44, entre 0.20 y 0.44 (DAP-03 p. 60) |
| `base` | `{E | CBR, a?, m = 1}` | con CBR: E = 4511·CBR^0.4189 psi (p. 61); sin `a`: a2 = 0.249·log10(E) − 0.977 (p. 61) |
| `subbase` | `{E | CBR, a?, m = 1}` | con CBR: E = 5229·CBR^0.2963 psi (p. 64); sin `a`: a3 = 0.227·log10(E) − 0.839 (p. 64) |
| `redondeo` | paso de los espesores en cm | 1.0 |
| `subbaseMin` | espesor mínimo de la subbase en cm | 10.16 (4 in, DAP-03 p. 77) |

**Cálculo:**
- **Zr:** cuantil normal estándar, Zr = Φ⁻¹(1 − R/100). Implementa la inversa con un error menor que 1e-9: Acklam con
  un paso de Newton, o bisección sobre `erf`. La tabla de DAP-03 p. 53 sirve para las pruebas.
- **SN:** resuelve la ecuación de DAP-03 p. 42 por bisección hasta |ΔSN| < 1e-7 entre 0 y 30. No uses el paso de
  0.001 de la macro.
- **Método por capas (DAP-03 p. 72–73, ficha §1.7):**
  - SN1 con el E de la base, SN2 con el E de la subbase y SN3 con el Mr de la subrasante;
  - D1 = máx(⌈SN1/a1⌉, mínimo de carpeta);
  - D2 = máx(⌈(SN2 − SN1*)/(a2·m2)⌉, mínimo de base);
  - D3 = máx(⌈(SN3 − SN1* − SN2*)/(a3·m3)⌉, `subbaseMin`);
  - ⌈ ⌉ redondea hacia arriba al paso, con tolerancia 1e-9 en el cociente. Los mínimos salen de la tabla de DAP-03
    p. 73 según W18, en cm;
  - un requerido negativo vale 0.
- **Resultado:** `{Zr, Mr (MPa), SN1, SN2, SN3, capas: [{a, m, Dreq, D, SN}] × 3, SNtotal, cumple}`.
  - `Dreq` y `D` en cm; `SN` = a·m·D/2.54;
  - `cumple` = SNtotal ≥ SN3. En la carpeta, m = 1.
- **Avisos:**
  - E de la base > 40 000 psi: «el método por capas vale hasta 40 ksi (DAP-03 p. 73)»;
  - E de la base o de la subbase calculado con CBR fuera de su rango de validez (15–30 ksi y 10–20 ksi).

### `tipo: 'rigido'` (`rigido.js`)

**Datos:**

| Campo | Contenido | Por defecto / validación |
|---|---|---|
| `W18`, `R`, `So` | como en el flexible | aviso de So fuera de 0.30–0.40 |
| `pi`, `pt` | serviciabilidad | pi = 4.5; 1.5 < pt < pi |
| `Sc` | módulo de rotura promedio en MPa | > 0 |
| `Ec` o `fc` | Ec en MPa, o f'c en MPa | con fc: Ec = 57 000·√(f'c psi) (DAP-04 p. 31) |
| `J`, `Cd` | transferencia y drenaje | J > 0; Cd = 1.0 |
| `k` o `Mr` | k de diseño en MPa/m, o Mr en MPa | con Mr se calcula k (abajo) |
| `subbase` | `{espesor (cm), E (MPa)}` | opcional |
| `roca` | profundidad de la capa rígida en m | opcional |
| `LS` | pérdida de soporte | 0, 1, 2 o 3; otro valor es error |

**k de diseño:**
- **k∞:**
  - sin subbase: k∞ = Mr/19.4 (DAP-04 p. 23);
  - con subbase: la ecuación de p. 24, con tope de 1500 pci y aviso si ESB/Mr > 4.
- **Capa rígida:** si `roca` < 120 in, krf con la ecuación de p. 25–26 y k = krf; si no, k = k∞.
- **Pérdida de soporte:** con el ajuste de p. 30 según LS.
- Con `k` dado, ese es el k de diseño final: no se aplica LS, y k∞ y krf son `null`.

**Espesor:**
- D se resuelve con la ecuación de DAP-04 p. 11 por bisección entre 3 y 40 in.
- D adoptado = ⌈D a 0.5 in⌉ (p. 41).
- Aviso si D sale de 5–14 in.

**Resultado:** `{Zr, Ec (MPa), kInf, kRf, k (MPa/m), Dreq (cm), D (cm)}`.

**Notas:**
- «AASHTO 93 es un método empírico.»
- «El Suplemento 1998 no se aplica: no está en la biblioteca.»

## Pruebas `test/*.test.js`

- **LEF:** valores de las tablas, por ejemplo flexible SN 3, pt 2.5: sencillo de 22 kips → 2.17, tándem de
  36 kips → 1.38. Más rígido D 8 in, pt 2.0, sencillo de 22 kips → 2.35.
- **Zr:** contra la tabla de DAP-03 p. 53 (R 80 → −0.8416; R 90 → −1.2816; R 99.9 → −3.0902).
- **Ejemplos resueltos:**
  - B1: SN3 ≈ 2.610 y SN1 ≈ 2.000 (±0.005);
  - B3: SN1 2.524, SN2 3.114 y SN3 4.545; espesores de 6.0, 6.0 y 10.5 in con redondeo de 1.27 cm;
  - B5: k∞ ≈ 262 pci, krf ≈ 329 pci, keff ≈ 109 pci y D 8.81 → 9.0 in.
- **Errores:** entradas inválidas (R, pt, CBR ≥ 10 sin Mr, LS no entero, eje desconocido) dan errores en español.

## Pruebas de aceptación

`bash codex/tareas/093.pruebas.sh`. Deben pasar, también las de Canal, Agua y Vial.

## Fuera de alcance

- Pantallas, memorias, láminas y web: van en la 094 y la 095.
- Suplemento 1998, verificación mecanicista y límites del D.S. 25629: la ficha los marca no encontrados.
- Refuerzos y rehabilitación.
- No modifiques `tools/validar_*.py`, `codex/fuentes/`, `.github/`, `AGENTS.md` ni `codex/revisiones/`.
- Si crees que una ecuación de la ficha está mal, dilo en el PR con la fuente; no la cambies.
