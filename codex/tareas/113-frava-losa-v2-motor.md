# 113 · FRAVA Losa versión 2: losa maciza en una dirección, voladizo y losa nervada vaciada en sitio
Agente: codex
Archivos: apps/frava-losa/src/calc/tramo.js (nuevo), apps/frava-losa/src/calc/unaDireccion.js (nuevo), apps/frava-losa/src/calc/nervada.js (nuevo), apps/frava-losa/src/calc/notas.js, apps/frava-losa/tools/casos_losa.js, apps/frava-losa/test/*.test.js (nuevos)
Depende de: 108 a 110 (integradas).
Pruebas: `codex/tareas/113.pruebas.sh`

## Pedido del usuario

> «Todo tipo de losas: nervadas, aligeradas con datos de viguetas del mercado de Bolivia, losas macizas, apoyadas en
> suelos, en vigas perimetrales o en voladizo.»

Esta tarea es sólo el **motor** de tres de esos tipos, los que tienen fuente leída. Plan general y lo que queda
pendiente: `codex/HOJA-DE-RUTA-V2.md`. La losa maciza sobre vigas perimetrales en dos direcciones ya existe (tipo
`panel`) y no cambia.

## Antes de escribir código

- Lee `codex/fuentes/losa.md` (coeficientes de C.13.5.5 en las líneas 238 a 252, y §4) y
  `codex/fuentes/v2-hormigon.md` (§2, §4, §5 y §6).
- Lee `apps/frava-losa/src/calc/panel.js` y **reutiliza** lo que ya hay: `momentoNominal` y `areaBarra` de
  `frava-viga`, `exigir`, `resolverCaso`, `positivo`, `enRango`. Si la función `armarFranja` de `panel.js` te sirve,
  sácala a un módulo común en lugar de copiarla; `panel` debe seguir dando los mismos resultados.
- Lee `apps/frava-losa/tools/validar_losa_v2.py`. Es el validador independiente y define el contrato exacto:
  nombres de datos y resultados, valores por omisión y casos inválidos. **No lo modifiques.** Si crees que tiene un
  error, dilo en tu mensaje final con el número que lo demuestra.
- Norma que se declara: «ACI 318-08, según el texto de NSR-10 Título C». En la losa nervada la nota debe añadir:
  «Los límites dimensionales son los de NSR-10 C.8.13, que la propia norma declara distintos de los de ACI 318.»

## Qué se pide

Dos tipos de caso nuevos en `tools/casos_losa.js`: `unaDireccion` y `nervada`.

### 1. Tramo y coeficientes (comunes a los dos)

`tramo`: `simple`, `voladizo`, `extremo` o `interior`. Con `extremo` e `interior` se usan los coeficientes
aproximados de C.13.5.5.3 y se piden `vanos` (2 o más; `interior` exige 3 o más) y, en `extremo`, `apoyoExterior`
(`libre`, `viga` o `columna`).

| Tramo | M positivo | M negativo interior | M negativo exterior | Cortante |
|---|---|---|---|---|
| simple | wu·ℓn²/8 | — | — | wu·ℓn/2 |
| voladizo | — | wu·ℓn²/2 | — | wu·ℓn |
| extremo | 1/11 (libre) o 1/14 | 1/9 (2 vanos) o 1/10 | — (libre), 1/24 (viga), 1/16 (columna) | 1,15·wu·ℓn/2 |
| interior | 1/16 | 1/11 | — | wu·ℓn/2 |

- Si `ℓn ≤ 3 m`, el negativo interior es 1/12.
- Condición (d) de C.13.5.5.3: si la carga viva supera tres veces la muerta (con peso propio), el caso `extremo` o
  `interior` se rechaza con mensaje. Las condiciones (b), (c) y (e) van como notas: son del calculista.
- El voladizo guarda su momento en `negativoInterior`.

### 2. Losa maciza en una dirección (`unaDireccion`)

Franja de un metro. Datos: `h`, `ln` (m), cargas en kN/m² como en `panel`, `recubrimiento` 20 mm, `diametro`.

- Acero mínimo de C.10.5.4 (el de retracción y temperatura) y separación máxima `mín(3·h, 450)` (C.7.6.5).
- Cada franja (`positivo`, `negativoInterior`, `negativoExterior`) trae lo mismo que las de `panel`.
- Acero de repartición: `temperatura: {As, s}` con `s ≤ mín(5·h, 450)`, redondeada hacia abajo a 10 mm.
- Cortante como viga ancha: `φVc = 0,75·0,17·√f'c·b·d ≥ Vu`.
- Espesor mínimo de la tabla C.9.5(a): ℓ/20, ℓ/24, ℓ/28, ℓ/10, por `(0,4 + fy/700)`. Como aquí no se calculan
  flechas, `cumpleEspesor` forma parte de `cumple`, y el aviso debe decirlo.

### 3. Losa nervada en una dirección (`nervada`)

Datos: `h` (altura total), `hf` (loseta), `bw` (ancho del nervio), `s` (separación entre ejes de nervios),
`aligeramiento` (`permanente` o `removible`), `pesoAligeramiento` (kN/m², 0 por omisión), `ln`, cargas, `diametro`.

- `geometria` (NSR-10 C.8.13): `bw ≥ 100 mm`; `h ≤ 5·bw`; `s ≤ mín(2,5·h, 1200)`; loseta mínima
  `máx(40, libre/20)` con aligeramiento permanente y `máx(50, libre/12)` con encofrado removible, con
  `libre = s − bw`. Cada límite con su bandera y una bandera `cumple`.
  - La norma dice «altura no mayor de 5 veces su ancho promedio» sin precisar si es la del nervio o la total. Se
    toma la **total**, que es lo más exigente, y la nota lo dice.
- Viguetas de repartición (C.8.13.3.1): `separacionRiostras = mín(10·h, 4000)` y `riostras` = las necesarias en `ln`.
- Peso propio por m²: `pesoHormigon·(hf + bw·(h − hf)/s) + pesoAligeramiento`. Carga por nervio: `wu = qu·s`.
- Momento positivo: sección T con `bf = mín(s, ℓn/4, bw + 16·hf)` (C.8.12.2), una sola capa, de 1 a `nMax` barras
  del diámetro dado (cabida según C.7.6.1, con recubrimiento de 20 mm y sin estribo). Se adopta el menor número
  de barras que da resistencia y acero mínimo (C.10.5.1 con `bw`, y dispensa de 4/3).
- Momento negativo: sección rectangular `bw`; se entrega el **área** de acero superior por nervio, no barras. En
  voladizo, el mínimo usa `mín(2·bw, bf)` en lugar de `bw` (C.10.5.2).
- Cortante sin estribos, con el aumento del 10 % (C.8.13.8): `φVc = 0,75·1,10·0,17·√f'c·bw·d ≥ Vu`.
- Loseta: `loseta: {As, sMax}` con la cuantía de C.7.12 sobre `hf`.
- Espesor mínimo de la tabla C.9.5(a) para losas nervadas: ℓ/16, ℓ/18,5, ℓ/21, ℓ/8.
- Notas obligatorias: integridad estructural (C.7.13.2.1: al menos una barra inferior continua); la vigueta de
  repartición se diseña aparte (C.8.13.3.2); si la geometría no cumple, se diseña como losa y vigas (C.8.13.4).

## Fuera de alcance

- Pantallas, memoria, lámina, web y flujos de compilación (tarea 114).
- Losa aligerada con vigueta pretensada (falta el catálogo del fabricante), losa sobre el terreno, losa nervada en
  dos direcciones, cálculo de flechas.
- Cualquier archivo fuera de `apps/frava-losa`. Ninguna dependencia nueva.

## Pruebas de aceptación

`bash codex/tareas/113.pruebas.sh` debe terminar con código 0:

- `npm test` de `frava-losa` (las pruebas de la versión 1 siguen pasando; agrega las tuyas para los dos tipos).
- `validar_losa.py` (versión 1) y `validar_losa_v2.py` con «0 fallas».
- Las memorias y la lámina de la versión 1 siguen validando.
