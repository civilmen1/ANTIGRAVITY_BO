# 111 · FRAVA Viga versión 2: sección T y L, dos capas de barras y tabla de alternativas hasta 15 m
Agente: codex
Archivos: apps/frava-viga/src/calc/seccionT.js (nuevo), apps/frava-viga/src/calc/flexionT.js (nuevo), apps/frava-viga/src/calc/flechaT.js (nuevo), apps/frava-viga/src/calc/alternativas.js (nuevo), apps/frava-viga/src/calc/observaciones.js, apps/frava-viga/tools/casos_viga.js, apps/frava-viga/test/*.test.js (nuevos)
Depende de: 105 a 107 (integradas).
Pruebas: `codex/tareas/111.pruebas.sh`

## Pedido del usuario

> «Incluye un montón de soluciones para vigas de más luz, hasta 15 metros, distintas secciones, una variedad de
> hormigones desde H-10 hasta H-35.»

Esta tarea es sólo el **motor**. Las pantallas, la memoria y la lámina de la versión 2 van en la tarea 112.
Plan general: `codex/HOJA-DE-RUTA-V2.md`.

## Antes de escribir código

- Lee `codex/fuentes/viga.md` (§2, §3, §5, §6, §10) y `codex/fuentes/v2-hormigon.md` (§1, §2, §6, §7).
- Lee `apps/frava-viga/src/calc/*.js` y **reutiliza** `Es`, `areaBarra`, `momentoNominal` (su cálculo de β1 y φ),
  `resolverViga` y las utilidades `exigir`, `positivo`, `enRango`. No dupliques esas funciones.
- Lee `apps/frava-viga/tools/validar_viga_v2.py`. Es el validador independiente y define el contrato exacto: nombres
  de los datos, nombres de los resultados, valores por omisión y casos inválidos. **No lo modifiques.** Si crees que
  tiene un error, dilo en tu mensaje final con el número que lo demuestra.
- Norma que se declara: «ACI 318-08, según el texto de NSR-10 Título C». Nunca NB 1225001 ni ACI 318-19.
- Los tres tipos de caso de la versión 1 (`flexion`, `cortante`, `flecha`) no cambian de comportamiento.

## Qué se pide

Tres tipos de caso nuevos en `tools/casos_viga.js`: `flexionT`, `flechaT` y `alternativas`.

### 1. Sección (`seccionT.js`)

`forma`: `rectangular` (datos `b`, `h`), `T` y `L` (`bw`, `h`, `hf`, `L` en m, `alaLibre` en mm = distancia libre al
alma vecina) y `aislada` (`bw`, `h`, `hf`, `bf`).

- Ancho efectivo del ala (NSR-10 C.8.12):
  - T: `bf = mín(L/4, bw + 2·mín(8·hf, alaLibre/2))`.
  - L: `bf = bw + mín(L/12, 6·hf, alaLibre/2)`.
  - aislada: se exige `hf ≥ bw/2`; `bf = mín(bf dado, 4·bw)`.
- `f'c` entre 17 y 70 MPa (C.1.1.1). Con menos de 17 MPa el caso se rechaza.
- Capas de barras: `d1 = h − (recubrimiento + estribo) − db/2`; `d2 = d1 − db − separacionCapas`.
  `separacionCapas` vale 25 mm por omisión y no puede ser menor (C.7.6.2).
- Barras que caben en una capa (C.7.6.1): `nMax = ⌊anchoUtil / (db + máx(db, 25))⌋ + 1`, con
  `anchoUtil = bw − 2·(recubrimiento + estribo) − db`.
- Regla de llenado: primero la capa inferior hasta `nMax`; el resto va a la segunda capa. Máximo dos capas.

### 2. Flexión con ala comprimida (`flexionT`)

Resistencia deducida de las hipótesis de C.10.2 (bloque rectangular), con `d` = centro de gravedad del acero y
`dt = d1` para εt:

```
T = As·fy ;  a = T / (0,85·f'c·bf)
si a ≤ hf:  Mn = T·(d − a/2)
si a > hf:  Cf = 0,85·f'c·(bf − bw)·hf ;  a = (T − Cf)/(0,85·f'c·bw) ;  Mn = Cf·(d − hf/2) + (T − Cf)·(d − a/2)
```

- Acero mínimo con `bw` (C.10.5.1) y dispensa de 4/3 (C.10.5.3). Fisuración (C.10-4) con la separación de la capa
  inferior. Ductilidad `εt ≥ 0,004`. `cumpleCabida` si la capa inferior no supera `nMax`.
- Con `barras: [n1, n2]` se verifica ese arreglo. Sin `barras` se diseña: el **menor número total de barras** que,
  con la regla de llenado, da resistencia, acero mínimo y fisuración. Si ni con `2·nMax` barras alcanza, el
  resultado es `barras: null, cumple: false`.
- Alcance que debe quedar en las notas: sólo momento positivo (ala comprimida); no se cuenta acero de compresión.

### 3. Flecha (`flechaT`)

Igual que `flecha`, con estas diferencias:

- `Ig` e `yt` de la sección bruta con el ala efectiva; `Icr` con el eje neutro en el ala o en el alma.
- `apoyo`: `simple` (M = w·L²/8, δ = 5·w·L⁴/384·E·I, altura mínima L/16) o `voladizo` (M = w·L²/2, δ = w·L⁴/8·E·I,
  altura mínima L/8). El voladizo sólo admite sección rectangular.
- No hay acero de compresión: `lambda = xi`.

### 4. Tabla de alternativas (`alternativas`)

Datos: `L` (hasta 15 m), `apoyo`, `wD` (sin el peso propio), `wL`, `pesoUnitario` (kN/m³, dato obligatorio),
`hormigones: [{nombre, fc}]`, `secciones` (lista de formas con su geometría, sin `h`), `diametros`, `pasoAltura`
(50 mm por omisión), `alturaMaxima`, y los parámetros de flecha.

Una fila por cada hormigón y cada sección, en ese orden:

- `fc < 17 MPa` → `estado: 'no admisible'`, sin dimensiones. La nota debe decir que la norma declarada no admite
  hormigón estructural con menos de 17 MPa (C.1.1.1).
- Si no: se recorren las alturas múltiplos de `pasoAltura`, desde la mínima de la tabla C.9.5(a) hasta
  `alturaMaxima` (en T, L y aislada, siempre mayores que `hf`). En cada altura se prueban los diámetros en el orden
  dado. La solución de una altura y un diámetro es el **menor número de barras** con el que cumplen a la vez la
  flexión completa, `Vs ≤ Vs,máx` (C.11.4.7.9, con `Vu` en el apoyo) y la flecha. La primera que cumple es la fila.
- Cargas: `pesoPropio = pesoUnitario·bw·h` (el ala es losa y ya está en `wD`);
  `wu = máx(1,4·D, 1,2·D + 1,6·L)`; `Mu` y `Vu` según el apoyo.
- Cada fila que cumple trae: `h`, `bw`, `bf`, `pesoPropio`, `wu`, `Mu`, `Vu`, `diametro`, `barras`, `AsProvisto`,
  `phiMn`, `et`, `flechaViva`, `flechaTotal`, sus límites, `volumen` (m³ por metro, `bw·h`) y `acero` (kg por metro
  de acero longitudinal, 7850 kg/m³).
- Si ninguna altura cumple: `estado: 'sin solución'`, sin dimensiones.

## Fuera de alcance

- Pantallas, memoria, lámina, web y flujos de compilación (tarea 112).
- Vigas continuas, momento negativo en sección T, acero de compresión, vigas pretensadas, metálicas o mixtas.
- Cualquier archivo fuera de `apps/frava-viga`. Ninguna dependencia nueva.

## Pruebas de aceptación

`bash codex/tareas/111.pruebas.sh` debe terminar con código 0:

- `npm test` de `frava-viga` (las pruebas de la versión 1 siguen pasando; agrega las tuyas para los tres tipos).
- `validar_viga.py` (versión 1) y `validar_viga_v2.py` con «0 fallas».
