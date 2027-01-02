# 224 · Columna: nudo viga–columna y columna fuerte–viga débil
Agente: codex
Archivos: apps/frava-columna/App.js, apps/frava-columna/src/, apps/frava-columna/test/, apps/frava-columna/tools/ (menos `validar_*.py`), apps/frava-viga/src/calc/vigaSismica.js (solo la línea `module.exports`)
Pruebas: `codex/tareas/224.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md`, `codex/fuentes/nudo-viga-columna.md`, `tools/validar_nudo_columna.js`, `apps/frava-columna/src/` (calc, draw y ui), y de Viga `src/calc/` (vigaSismica, seccion, detalle, flexion) y `src/draw/armadoSismico.js`.

Las reglas, con su página, están en `codex/fuentes/nudo-viga-columna.md`. No agregues otras ni cambies coeficientes.

## 1. Entrada

Obra nueva `nudo`, «Nudo viga–columna», en el grupo Hormigón, después de `verificar`. Los demás cálculos no cambian: en `src/calc` solo agregas `nudo.js`. De `vigaSismica.js` exportas además `resistencia`, sin tocar nada más.

Columna rectangular con estribos. Se revisa un plano del pórtico: `h` es el lado paralelo a la viga y `b` el perpendicular. El usuario repite el cálculo para el otro plano.

- `disipacion`: `'especial'` o `'moderada'`. `fc`, `fy`, `fyt`: los mismos para vigas y columna.
- Columna: `b`, `h` y `armado` (`barrasX`, `barrasY`, `diametro`, `recubrimiento`, `estribo`). `columnaSuperior` (booleano). Cargas axiales mayoradas en kN, compresión positiva: `PuInfMin`, `PuInfMax` y, con columna superior, `PuSupMin`, `PuSupMax`. `H`: distancia entre puntos de inflexión, en m, solo con columna superior.
- Vigas del plano: `nVigas` (2 interior, 1 extremo), `bv`, `hv`, `nSup`, `dSup`, `nInf`, `dInf`, `recViga`, `deViga`, `AsLosa` (mm², ≥ 0) y `excentricidad` (mm, ≥ 0 y < b/2). Si hay dos, son iguales.
- Vigas transversales: `nTrans` (0, 1 o 2) y, si hay, `bt` y `ht`.

Cantidades enteras de dos o más barras por cara. Barras de viga de hasta Ø36. `PuMin ≤ PuMax`. Es un error que `PuMax` supere `φPn,máx` o que `PuMin` baje de `−0.9·Ast·fy`: el mensaje envía a «Verificar».

Valores iniciales: especial, fc 28, fy 420, fyt 420, columna 500 × 500 con 4 × 4 Ø20, recubrimiento 40, estribo 10, con columna superior, PuInf 900 a 1500, PuSup 700 a 1200, H 3, dos vigas de 300 × 500 con 4 Ø20 arriba y 3 Ø20 abajo, recViga 40, deViga 10, AsLosa 0, excentricidad 0, nTrans 2, bt 300, ht 500.

## 2. Cálculo

`calcularNudo(datos)`, con la misma forma de salida que los demás. mm, mm², kN, kN·m. `R = mín(√f'c; 8.3)`.

1. Viga: `dSupViga` y `dInfViga`, los cantos útiles, con `seccionViga`. `AsSup`, `AsInf`. `MnNeg` con `AsSup + AsLosa` en tracción (a la altura de las barras superiores) y `AsInf` en la otra cara. `MnPos` con `AsInf` en tracción y `AsSup` en la otra. `MprNeg` y `MprPos`, igual con `1.25·fy`. Todos con `resistencia`.
2. Columna: `Mn` nominal en la curva de `crearSeccion` para `Pn = Pu` (bisección). `MncInf` y `MncSup`: el menor de los dos extremos. `SumaMnc` suma las columnas que hay (`MncSup = 0` si no hay superior). `SumaMnb = MnNeg + MnPos` con dos vigas y `máx(MnNeg; MnPos)` con una. `relacion = SumaMnc/SumaMnb`. `exigeFuerte`: siempre en DMO; en DES, si el mayor `PuMax` supera `Ag·f'c/10`. `cumpleFuerte = !exigeFuerte || relacion ≥ 1.2`.
3. Cortante del nudo: `Tneg = 1.25·fy·(AsSup + AsLosa)`, `Tpos = 1.25·fy·AsInf`. Dos vigas: `Vcol = (MprNeg + MprPos)/H`, `Vj = Tneg + Tpos − Vcol`. Una viga: los dos sentidos por separado, `T − Mpr/H`, y rige el mayor; `Vcol` es el de ese sentido. Sin columna superior, `Vcol = 0`.
4. Caras confinadas: `Hj = máx(hv; ht)` (o `hv` sin transversales). `cubreLongitudinal`: `mín(bv; b)·hv/(b·Hj) ≥ 0.75`. `cubreTransversal`: hay y `mín(bt; h)·ht/(h·Hj) ≥ 0.75`. `gamma = 1.7` si cubren las cuatro; `1.2` si cubren las dos longitudinales o las dos transversales; `1.0` en los demás casos.
5. `bj = b` si `bv ≥ b`; si no, `mín(b; bv + h; 2·(b/2 − excentricidad))`. `Aj = bj·h`. `phiVn = 0.85·gamma·R·Aj`. `exigeCortante` solo en DES. `cumpleCortante = !exigeCortante || phiVn ≥ Vj`.
6. Estribos del nudo. Usa `detalleColumna` y `sismoColumna` (sin cortante) y no repitas sus fórmulas. DES: `reducido` si `nVigas = nTrans = 2`, `bv ≥ 0.75·b`, `bt ≥ 0.75·h` y `hv = ht`. `sNudo` es el menor de `limiteGeometrico` y `porCuantia`, o de 150 y el doble de `porCuantia` si `reducido`. DMO: el menor de `limiteEstribos` y `Av·mín(fyt; 420)/(máx(0.062·√f'c; 0.35)·ancho)` en cada dirección, con `Av = (2 + grapas)·At` y los anchos `b` (grapasX) y `h` (grapasY). Siempre hacia abajo a 10 mm. `cumplePaso = sNudo ≥ 10`. `nEstribos = ⌈Hj/sNudo⌉`, o `null`.
7. Anclaje. Dos vigas en DES: `hRequerido = 20·máx(dSup; dInf)`, `cumpleAnclaje = h ≥ hRequerido`. Dos en DMO: sin exigencia, `null` y `true`. Una viga: `ldhSup` y `ldhInf` (C.21-9 en DES, el `ldh` de `detalleFlexion` en DMO), `ldhDisponible = h − recubrimiento − estribo`, `cumpleAnclaje` si caben los dos.
8. `cumpleVigas`: cada cara con `As` entre `máx(0.25·√f'c; 1.4)·bv·d/fy` y `0.025·bv·d`, y barras dentro de `nMaxCapa`. La losa no cuenta aquí. `cumpleColumna`: `cumpleGeometria`, `cumpleCuantia`, `cumpleHx`, `cumpleDiametro` y `cumpleHormigon` de `sismoColumna`, y `cumpleSeparacion`.

`cumple` reúne `cumpleFuerte`, `cumpleCortante`, `cumplePaso`, `cumpleAnclaje`, `cumpleVigas` y `cumpleColumna`. Cada una que falle lleva un aviso con su artículo y qué cambiar. Si falla la columna fuerte, el aviso nombra también la alternativa de C.21.6.2.3 o C.21.3.6.3.

Notas: un solo plano, repetir para el otro. Las cargas axiales son las de las combinaciones sísmicas. El ala comprimida no se cuenta en `MnPos`. Si `bv > b`, las barras fuera del núcleo necesitan el refuerzo de C.21.7.3.3. En DES con `Pu ≤ Ag·f'c/10` no se exige C.21-4 (C.21.6.1). En DMO, `phiVn` es una referencia. Las cantidades de la planilla son solo las del nudo. La disipación la define el estudio sísmico. En «Verificar», la nota que dice que no se revisa el nudo ahora remite a esta obra; es el único cambio permitido en `sismo.js`.

## 3. Entregables

- Pantalla con los datos agrupados (nudo, columna, cargas, vigas, transversales), sin campos que no apliquen. Separaciones en cm.
- `src/draw/memoriaNudo.js`, con `memoriaNudoHtml(entrada, resultado, meta)`: desarrollo numérico de todo lo anterior, con la ecuación o el artículo de cada paso, y un control por comprobación. Lo que no se exige va como referencia, sin veredicto.
- Cuantías en Verificaciones, en %: `Cuantía mínima` y `máxima · longitudinal de columna` (1 y 4 %). `Cuantía mínima` y `máxima · viga superior` y `· viga inferior` (sobre `bv·d`, máxima 2.5 %). En DES, `Cuantía mínima · confinamiento X` (`100·(2 + grapasX)·At/(sNudo·bc)`, con `bc = b − 2·recubrimiento`) e `Y` (con `hc` y `grapasY`); límite `100·factor·f'c/mín(fyt; 700)`, a la mitad si `reducido`. En DMO, `Cuantía mínima · estribos X` e `Y` (`100·Av/(ancho·sNudo)`).
- Gráficas: curva nominal `Mn–Pn` con los puntos usados, y esquema de fuerzas del nudo (`Tneg`, `Tpos`, `Vcol`, `Vj`) con sus valores.
- `src/draw/planosNudo.js`, con `planoNudoHtml(caso, meta)` y `planoNudoDxf(caso, meta)` (`caso = { entrada, resultado }`): lámina A3 con alzado del nudo (columna, vigas, barras pasantes o con gancho de 90° dentro del núcleo, estribos a `sNudo`), sección de la columna con sus grapas, 3D del conjunto con las vigas transversales y cuadro de datos con el veredicto. Si la transversal es una sola o no hay viga a un lado, el dibujo lo muestra. Planilla de los estribos y grapas del nudo.
- Ejemplos de la obra en `tools/memorias_columna.js` y `tools/planos_columna.js`. Si una prueba existente lista las obras, agrega `nudo`; no cambies lo demás de esas pruebas.

`web/` no se toca. Si su referencia queda atrás, dilo.

## Fuera de alcance

Columna circular o con espiral, vigas distintas a cada lado, hormigón liviano, nudos prefabricados, cortante por capacidad de la columna y columnas bajo muros discontinuos.

## Pruebas de aceptación

`bash codex/tareas/224.pruebas.sh`
