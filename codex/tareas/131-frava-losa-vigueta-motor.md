# 131 · FRAVA Losa: losa aligerada con vigueta pretensada SOBOPRET (motor)
Agente: codex
Archivos: apps/frava-losa/src/calc/catalogoSobopret.js (nuevo), apps/frava-losa/src/calc/vigueta.js (nuevo), apps/frava-losa/src/calc/notas.js, apps/frava-losa/tools/casos_losa.js, apps/frava-losa/test/vigueta.test.js (nuevo)
Depende de: 113 a 126 (integradas).
Pruebas: `codex/tareas/131.pruebas.sh`

## Pedido del usuario

> «Losas aligeradas, con datos de viguetas del mercado de Bolivia.»

Sólo el **motor**. La pantalla, la memoria y la lámina van en tareas posteriores.

## Antes de escribir código

- Lee completo `codex/fuentes/viguetas-sobopret.md` y `codex/fuentes/viguetas-sobopret.csv`. Son la única fuente.
- Lee `apps/frava-losa/tools/validar_losa_vigueta.py`: define el contrato exacto (nombres, unidades, valores por
  omisión, casos inválidos y textos de las notas). **No lo modifiques.** Si crees que tiene un error, dilo en tu
  mensaje final con el número que lo demuestra.
- Reutiliza `exigir`, `resolverCaso`, `positivo`, `enRango` y `refuerzoTemperatura` (`tramo.js`).

## Qué se pide

Tipo de caso nuevo `vigueta` en `tools/casos_losa.js`.

### 1. Catálogo (`catalogoSobopret.js`)

Las 24 filas del CSV, con los momentos en kg·m/m como en la ficha y conversión en el cálculo (1 kg = 9,80665 N). La
celda paso 710 / H 170 / VT50 va como `null`: en la ficha es menor que VT40 de la misma fila. Una prueba tuya debe
comparar el catálogo con el CSV celda por celda. Exporta también fabricante, fechas de las fichas y los datos de la
vigueta (110 × 54 × 114 mm, 17 kg/m, 8,50 m), que usarán la memoria y la lámina.

### 2. Cálculo (`vigueta.js`), tramo simplemente apoyado

Datos: `paso`, `h` (mm, una combinación de la ficha), `ln` (m), `apoyo` (entrega en cada extremo, mm, sin valor por
omisión), `fc` de la carpeta (21), `cargaMuerta` (0), `cargaViva`, `factorMuerta` (1,2), `factorViva` (1,6),
`serie` opcional.

- Peso propio: el de la tabla. `qu = fD·(pp + cm) + fL·cv`; `Mu = qu·ln²/8` por metro.
- Flexión: momento de tabla ≥ Mu, para cada serie. `serieMinima` es la primera, de VT10 a VT60, que cumple. `serie` es
  la pedida o, si no se pide, la mínima. Sin serie que alcance: `null` y aviso.
- Cortante por nervio, como hormigón sin pretensar: `wu = qu·paso/1000`, `Vu = wu·ln/2`, `d = 0,80·h`,
  `bw = paso − anchoComplemento`, `φVc = 0,75·0,17·√f'c·bw·d`. `macizado` = longitud desde cada apoyo donde
  `V > φVc`, hacia arriba a 0,05 m. `cumpleCortante` compara Vu con la resistencia del ancho macizo (el paso).
- Largo: `ln + 2·apoyo ≤ 8,50 m`.
- Carpeta: acero de C.7.12 sobre 50 mm (fy 420). Cantidades por m²: viguetas (m), complementos (m), hormigón (m³).
- `alternativas`: las 24 combinaciones de la ficha con su peso, su `Mu` y su serie mínima, para la misma luz y cargas.

### 3. Notas y avisos

Con palabras sencillas, sin nombres internos del código:

- Fuente: ficha de SOBOCE de marzo de 2025 y diciembre de 2025.
- La ficha no dice si su momento es resistente o admisible; por eso se compara con el momento mayorado.
- SOBOCE no publica cortante por serie. El cortante es una estimación con C.11.2.1.1 y d de C.11.3.1, sin contar el
  pretensado; el fabricante debe confirmarlo.
- No se verifican flecha, contraflecha, momentos negativos ni apuntalamiento. El fabricante debe confirmarlos.
- Si hay macizado, aviso con su longitud y con que su peso adicional no está en la carga.
- En paso 710 / H 170, aviso de que VT50 no se usa y por qué.

## Fuera de alcance

- Pantallas, memoria, lámina, versión, web y flujos. Los otros tipos de losa: mismos resultados.
- Viguetas de otros fabricantes (no publican momentos). Vanos continuos.
- Cualquier archivo fuera de `apps/frava-losa`. Ninguna dependencia nueva.

## Pruebas de aceptación

`bash codex/tareas/131.pruebas.sh` debe terminar con código 0.
