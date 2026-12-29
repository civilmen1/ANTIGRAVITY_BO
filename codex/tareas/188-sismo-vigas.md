# 188 · Viga: requisitos sísmicos de vigas de pórtico (DMO y DES)
Agente: codex
Archivos: apps/frava-viga/App.js, apps/frava-viga/src/, apps/frava-viga/test/, apps/frava-viga/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/188.pruebas.sh`

Lee antes: `apps/frava-viga/src/calc/` (cortante, detalle, seccion, seccionT, observaciones), `src/draw/` (documentoViga, desarrolloViga, planosViga, acerosViga, vistasViga), `src/ui/`, `App.js`, `apps/frava-columna/src/calc/sismo.js` y `tools/validar_sismo_viga.js`.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 1. Entrada

Obra nueva `sismica`, «Viga de pórtico sísmico». Los demás cálculos no cambian. Sección rectangular, una capa de barras arriba y otra abajo, con el mismo armado en los dos apoyos.

`disipacion` (`'moderada'` DMO o `'especial'` DES), `b`, `h`, `ln` (luz libre, m), `c1` (lado de la columna paralelo a la viga, mm), `c2` (lado perpendicular, mm), `excentricidad` (mm), `fc`, `fy`, `fyt`, `recubrimiento`, `estribo`, `ramas`, `diametroSup`, `nSupApoyo`, `nSupCentro`, `diametroInf`, `nInfApoyo`, `nInfCentro`, `wu` (carga gravitacional mayorada, kN/m), `VuAnalisis` (cortante mayor del análisis, kN).

Valores iniciales: DMO, 300 × 500, ln 5.4, c1 = c2 = 400, excentricidad 0, 21, 420, 420, 40, 10, 2 ramas, 3 Ø20 en el apoyo y 2 Ø20 en el centro arriba, 2 Ø20 en ambos abajo, wu 25, VuAnalisis 100. Las barras del centro son las que siguen continuas: no pueden ser más que las del apoyo arriba, ni menos de 2. Abajo las del apoyo no pueden ser más que las del centro.

## 2. Cálculo

`src/calc/vigaSismica.js`, `calcularSismica(datos)` con la misma forma de salida que los demás. Longitudes en mm, momentos en kN·m, fuerzas en kN. `d` se calcula por cara. `dMin` es la menor de las dos.

- Momento de una sección con acero traccionado `As` a esfuerzo `ft` y acero comprimido `As'`: `T = As·ft`, `0.85·f'c·β1·b·c + As'·fs' = T`, `fs' = 600·(c − d')/c` entre `−ft` y `fy`, `a = β1·c`, `M = 0.85·f'c·a·b·(d − a/2) + As'·fs'·(d − d')`. No se descuenta el hormigón desplazado por las barras. Hipótesis de C.10.2 (pp. 149–150). `ft = fy` para Mn y `1.25·fy` para Mpr (definición de Mpr, p. 30 y C.21.5.4.1, p. 387).
- `MnNegApoyo`, `MnPosApoyo`, `MnNegCentro`, `MnPosCentro`, y `MprNeg`, `MprPos` en el apoyo.
- `Msismo`: con DES `MprNeg + MprPos`, con DMO `MnNegApoyo + MnPosApoyo`. `Vsismo = Msismo/ln`. `Vgravedad = wu·ln/2`. `Ve = Vsismo + Vgravedad` (C.21.5.4.1, pp. 387–388 y C.21.3.3(a), p. 377). `Vdiseno = máx(Ve; VuAnalisis)`.
- `longitudConfinada = 2·h` (C.21.3.4.6, p. 378 y C.21.5.3.1, p. 386).
- `sinVc`: DES y `Vsismo ≥ Vdiseno/2`, con Pu = 0 (C.21.5.4.2, p. 390). En ese caso Vc = 0 dentro de 2h.
- `separacionConfinada`: la menor de `dMin/4`, `8·db menor`, `24·de`, 300 (C.21.3.4.6, p. 378 y C.21.5.3.2, p. 387) y la del cortante con `Vdiseno`.
- `Vcentro = Vdiseno − wu·mín(2h; ln/2)`. `separacionCentral`: la menor de `dMin/2` (C.21.3.4.8, p. 379 y C.21.5.3.4, p. 387) y la del cortante con `Vcentro` y Vc normal. Nunca menor que `separacionConfinada`.
- El cortante sale de `dimensionarCortante`, con φ = 0.75. Las dos separaciones se redondean hacia abajo a 10 mm. Si `Vs > VsMax` no cumple.
- `estribosPorExtremo = ⌈(2h − 50)/sc⌉ + 1`, el primero a 50 mm de la cara. Si `R = ln − 2·(50 + (estribosPorExtremo − 1)·sc) > 0`, `totalEstribos = 2·estribosPorExtremo + ⌈R/s⌉ − 1`. Si no, `⌈(ln − 100)/sc⌉ + 1`, con `estribosPorExtremo = null`.
- `ramasMinimas`: cada barra de esquina y una sí y una no apoyadas, y ninguna a más de 150 mm libres de una apoyada (C.7.10.5.3, p. 115, por C.21.3.4.7 y C.21.5.3.3). Por cara, con `n` barras y separación libre `sl`: `n` si `sl > 150`, y si no `⌈(n − 1)/2⌉ + 1`. Rige la mayor de las dos caras en el apoyo.
- `ldhNudo` por cara, `{ superior, inferior }`: DES `máx(8·db; 150; fy·db/(5.4·√f'c))` (C.21-9, p. 398). DMO la de `detalle.js`.
- `empalme`, solo DES: `{ separacion, inferior, superior, disponible, cabe }`, con `separacion` = `mín(dMin/4; 100)` redondeada como las otras (C.21.5.2.3, p. 385), los empalmes de `detalle.js` de cada cara, `disponible = ln − 4·h` y `cabe` si alcanza para los dos. La cara superior usa el factor 1.3 solo si `h − recubrimiento − estribo − db > 300`. En DMO es `null`.

Verificaciones, cada una con su aviso y su cita. `cumple` las reúne:
- `cumpleGeometria`. DMO: `b ≥ 200` (C.21.3.4.1) y `excentricidad ≤ 0.25·c2` (C.21.3.4.2, p. 378). DES: `ln ≥ 4·d` con el d mayor (C.21.5.1.2), `b ≥ mín(0.3·h; 250)` (C.21.5.1.3, p. 383) y `b ≤ c2 + 2·mín(c2; 0.75·c1)` (C.21.5.1.4, p. 384).
- `cumpleHormigon`: DES `f'c ≥ 21` (C.21.1.4.2, p. 372).
- `cumpleCuantia`: en las cuatro secciones, `As ≥ máx(0.25·√f'c; 1.4)·b·d/fy` y `As ≤ 0.025·b·d` (C.21.3.4.3, p. 378 y C.21.5.2.1, p. 385). No apliques la dispensa de C.10.5.3 y dilo en una nota.
- `cumpleBarras`: DMO, continuas de al menos 12 mm (C.21.3.4.3).
- `cumpleCabida`: las dos caras, con la función de `detalle.js` o `seccionT.js`.
- `cumpleMomentos`: `MnPosApoyo ≥ MnNegApoyo/3` y `MnNegCentro`, `MnPosCentro ≥ máx(MnNegApoyo; MnPosApoyo)/5` en DMO (C.21.3.4.4, p. 378). Con 1/2 y 1/4 en DES (C.21.5.2.2, p. 385). El texto en español de C.21.5.2.2 dice «debe ser menor a un cuarto»: es una errata evidente, dilo en una nota.
- `cumpleEstribo`: `estribo ≥ 10` (C.21.3.4.6). `cumpleRamas`. `cumpleCortante`.
- `cumpleNudo`: DES `c1 ≥ 20·db` mayor, para barras que atraviesan el nudo (C.21.7.2.3, p. 396).

Aviso sin incumplimiento si `cabe` es falso, y si `ldhNudo` no entra en `c1 − recubrimiento − estribo` en caso de apoyo extremo.

Notas: la capacidad de disipación la define el estudio sísmico del proyecto. En DMO se usa C.21.3.3(a), que queda del lado seguro frente a elegir la menor con (b). En los elementos con losa, el acero de la losa puede aumentar Mpr y no se cuenta. Ningún empalme dentro del nudo (C.21.3.4.5) y en DES tampoco a menos de 2h de la cara. No se revisan el cortante del nudo ni columna fuerte–viga débil. No menciones zonas ni normas de Bolivia: no hay fuente leída.

## 3. Entregables

- Pantalla nueva con todos los datos y resultados con nombres claros. Reutiliza las piezas que ya existen.
- Memoria con desarrollo numérico y un control por verificación.
- Lámina A3 y DXF: alzado con las barras de arriba y de abajo, continuas y de apoyo, los estribos en sus dos separaciones, la cota de 2h y el primer estribo a 50 mm. Sección en el apoyo y sección en el centro. Vista 3D con el mismo armado. Cuadro de datos y planilla de aceros con los `totalEstribos`. Las barras de apoyo que no siguen se dibujan hasta `ln/4 + d` desde la cara, con la nota «longitud de corte por confirmar con el diagrama de momentos» (criterio de dibujo, no de la norma).
- CSV de aceros. La longitud continua es `ln + 2·c1`. Las barras de apoyo miden `c1 + ln/4 + d` cada una.
- Nada se solapa ni se quita. Sigue `codex/ESTANDAR-ENTREGABLES.md`.

`web/` no se toca. Si su referencia queda atrás, dilo.

## Fuera de alcance

Torsión, vigas T, presfuerzo, cortante del nudo, columna fuerte–viga débil y diagrama de momentos.
