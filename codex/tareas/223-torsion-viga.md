# 223 · Viga: torsión combinada con cortante y flexión
Agente: codex
Archivos: apps/frava-viga/App.js, apps/frava-viga/src/, apps/frava-viga/test/, apps/frava-viga/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/223.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md`, `codex/fuentes/torsion.md`, `apps/frava-viga/src/calc/` (cortante, flexion, detalle, seccion, observaciones), `src/draw/` (documentoViga, memoriaCortante, memoriaSismica, cuantiasViga, armadoSismico, planosViga, acerosViga, graficasViga, vistasViga), `src/ui/` y `tools/validar_torsion_viga.js`.

Las fórmulas, con su página, están en `codex/fuentes/torsion.md`. No agregues otras ni cambies coeficientes.

## 1. Entrada

Obra nueva `torsion`, «Torsión, cortante y flexión», después de `sismica`. Los demás cálculos no cambian: en `src/calc` solo agregas `torsion.js` y el alcance en `observaciones.js`. Revisa una sección rectangular maciza, de hormigón de peso normal, sin presfuerzo ni carga axial.

`b`, `h`, `fc`, `fy`, `fyt`, `recubrimiento`, `estribo`, `ramas` (entero ≥ 2), `diametro` (barras de la cara en tracción), `diametroTorsion` (barras de la otra cara y de los lados), `caraTraccion` (`'superior'` o `'inferior'`), `Mu` (kN·m, ≥ 0), `Vu` (kN, ≥ 0), `Tu` (kN·m, ≥ 0), `origen` (`'equilibrio'` o `'compatibilidad'`), `ladosAla` (0, 1 o 2) y `hf` (mm, solo si hay ala; menor que `h`).

Valores iniciales: 300 × 500, fc 21, fy 420, fyt 420, recubrimiento 40, estribo 10, 2 ramas, diametro 20, diametroTorsion 12, cara superior, Mu 100, Vu 90, Tu 15, equilibrio, sin ala, hf 150. `Mu`, `Vu` y `Tu` actúan a la vez en la misma sección.

## 2. Cálculo

`calcularTorsion(datos)`, con la misma forma de salida que los demás. Longitudes en mm, áreas en mm², `Atr` y `Avs` en mm²/mm, fuerzas en kN, momentos en kN·m. `d`, con la barra de la cara en tracción. `fyd = mín(fyt; 420)`, `fyl = mín(fy; 420)` para el acero longitudinal de torsión. `R = mín(√f'c; 8.3)`.

1. Sección bruta: `Acp = b·h`, `pcp = 2(b + h)`. Con ala, `vuelo = mín(h − hf; 4·hf)` por lado, `Acp + lados·vuelo·hf` y `pcp + 2·lados·vuelo`. El ala se usa solo si `Acp²/pcp` no baja: `usaAla`.
2. `Tumbral = 0.75·0.083·R·Acp²/pcp`. `Tmaximo = 0.75·0.33·R·Acp²/pcp`. `Td = Tu` en equilibrio y `mín(Tu; Tmaximo)` en compatibilidad. `considera = Tu ≥ Tumbral`.
3. Estribo cerrado, a su eje: `xo = b − 2·recubrimiento − estribo`, `yo = h − 2·recubrimiento − estribo`, `Aoh = xo·yo`, `ph = 2(xo + yo)`, `Ao = 0.85·Aoh`, `θ = 45°`.
4. Sección: `esfuerzo = √((Vu/(b·d))² + (Td·ph/(1.7·Aoh²))²)`, `esfuerzoMax = 0.75·(Vc/(b·d) + 0.66·R)`. `cumpleSeccion`. `cumpleCortante`: `Vs ≤ VsMax`, de `dimensionarCortante`.
5. Estribos: `Atr = Td/(0.75·2·Ao·fyd)`, `Avs = Vs/(fyd·d)` con el `Vs` de `dimensionarCortante`. La rama exterior toma su parte del cortante más la torsión: `sCalculo = Ab/(Avs/ramas + Atr)`. `sMinimo = 2·Ab·fyd/máx(0.062·√f'c·b; 0.35·b)`, con las dos ramas exteriores. `sTorsion = mín(ph/8; 300)`. `sCortante = sMaximo` de `dimensionarCortante`, si exige estribos. `s`: la menor, hacia abajo a 10 mm. Si `s < 10`, el caso es un error como en cortante.
6. `phiTn = 0.75·2·Ao·(Ab − Avs·s/ramas)·fyd/s` y `cumpleTorsion` (`phiTn ≥ Td`).
7. Acero longitudinal de torsión: `Al = Atr·ph·fyd/fyl`. `AlMin = 0.42·√f'c·Acp/fyl − máx(Atr; 0.175·b/fyd)·ph·fyd/fyl`, nunca negativo. `AlReq = máx(Al; AlMin)`.
8. Reparto por igual en el perímetro. `niveles` intermedios entre las dos caras, con dos barras cada uno. `AlCara = AlReq·(xo + yo/(niveles + 1))/ph` en cada cara y `AlLado = AlReq·yo/(niveles + 1)/ph` por barra lateral. `sepLimite = 300`, o `mín(300; sMaxFisuracion)` si `h > 900`. `niveles` es el menor entero con `yo/(niveles + 1) ≤ sepLimite` y `AlLado ≤` área de una barra lateral. Si su separación libre baja de 25 mm, `cumpleLateral = false`.
9. Flexión: `AsReq` y `AsMin` de la misma ecuación de `flexion.js` (reutiliza, no copies), `AsFlexion = máx(AsReq; mín(AsMin; 4/3·AsReq))` y 0 si `Mu = 0`. Cara en tracción: `nTraccion` = el mayor de 2, `⌈xo/300⌉ + 1`, el que pide `AsFlexion + AlCara` y, con `Mu > 0`, el de fisuración. Cara comprimida: `nCompresion` = el mayor de 2, `⌈xo/300⌉ + 1` y el que pide `AlCara`.
10. Comprobaciones: `cumpleFlexion` (`φMn ≥ Mu` con el acero de tracción menos `AlCara`), `cumpleDuctilidad` (`εt ≥ 0.004` con todo el acero de esa cara), `cumpleCabida` (las dos caras), `cumpleDiametro` (los dos diámetros ≥ `máx(10; 0.042·s)`), `cumpleLateral`. Si la sección no alcanza a flexión, `armado = false`, sin barras y sin plano.
11. `prolongacion = b + d`. Anclaje de cada diámetro con `detalle.js`.

Con `considera = false`: `Td = Atr = Al = AlReq = niveles = 0`, `phiTn = null`, estribos solo por cortante (`s` puede ser `null`), caras con flexión y dos barras como mínimo, y una nota que lo diga. Si además `h > 900`, otra nota remite a «Flexión» para el acero de piel de C.10.6.7. `cumple` reúne todas las comprobaciones. Cada una que falle lleva un aviso con su artículo y qué cambiar.

Notas: estribos cerrados con gancho de 135° alrededor de una barra longitudinal. El refuerzo de torsión sigue `b + d` más allá del punto donde deja de ser necesario y se ancla en los dos extremos. Las secciones a menos de `d` del apoyo se diseñan con los valores a `d`, salvo torque concentrado en ese tramo, que se toma en la cara. En compatibilidad, los momentos y cortantes redistribuidos van a los elementos vecinos. No se descuenta acero en la zona comprimida, aunque C.11.5.3.9 lo permite. Con ramas interiores, solo las exteriores cuentan para torsión. En equilibrio `Tu` no se reduce.

## 3. Entregables

- Pantalla con todos los datos, el origen del torque explicado en una frase cada uno, y resultados con nombres claros. Las separaciones, en cm.
- `src/draw/memoriaTorsion.js`, con `torsion` y `memoriaTorsionHtml`: desarrollo numérico de todo lo anterior y un control por comprobación. Cada paso cita su ecuación: C.11-18, C.11-21, C.11-22, C.11-23 y C.11-24, y los artículos.
- Cuantías en Verificaciones, en %, como en las demás obras: `Cuantía mínima · estribos cerrados` (`100·2·Ab/(b·s)`, C.11.5.5.2), `Cuantía mínima · longitudinal de torsión` (`100·AlDispuesto/Acp`, C.11.5.5.3, donde `AlDispuesto` es todo el acero longitudinal menos `AsFlexion`; límite `100·AlMin/Acp`), y `Cuantía mínima` y `máxima · tracción`. La de tracción usa todo el acero de esa cara y no aparece con `Mu = 0`. Si la torsión se desprecia, va la cuantía de estribos por cortante que ya existe.
- Gráfica de interacción cortante–torsión: curva del límite de la sección y el punto de diseño.
- `src/draw/armadoTorsion.js`, con `armadoTorsion(entrada, r)` para `planoVigaHtml` y `planoVigaDxf`: lámina A3 con sección acotada (barras de las dos caras, laterales y ramas), alzado de un tramo típico de 1.5 m con los estribos a su separación, 3D del mismo tramo y cuadro de datos con el veredicto. El tramo lleva el rótulo «Tramo típico; longitud según el diagrama de torsión». Planilla de aceros por metro de viga.
- Ejemplos de la obra en `tools/memorias_viga.js` y `tools/planos_viga.js`. Agrega `torsion` al final de la lista de `test/memoriasV2.test.js`; no cambies lo demás de las pruebas existentes.

`web/` no se toca. Si su referencia queda atrás, dilo.

## Fuera de alcance

Secciones huecas, presfuerzo, carga axial, θ distinto de 45°, flexión en el ala, requisitos sísmicos, cálculo de `Tu` en un pórtico y elementos T aislados.

## Pruebas de aceptación

`bash codex/tareas/223.pruebas.sh`
