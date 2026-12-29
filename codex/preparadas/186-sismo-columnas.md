# 186 · Columna: requisitos sísmicos de confinamiento
Agente: codex
Archivos: apps/frava-columna/src/, apps/frava-columna/test/, apps/frava-columna/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/186.pruebas.sh`

Lee antes: `apps/frava-columna/src/calc/` (verificar, cortante, detalle, transversal, circular), `src/draw/` (acerosColumna, planosColumna, cortanteColumna, desarrolloColumna, documentoColumna, memoriaVerificar), `src/ui/datos.js`, `src/ui/pantallas/Verificar.js` y `CalculoColumna.js`, y `tools/validar_sismo_columna.js`.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 1. Entrada

En «Verificar» se agrega `disipacion`: `'minima'` (por defecto, DMI), `'moderada'` (DMO) o `'especial'` (DES), y `lu`, luz libre en mm (inicial 2700), que solo se muestra y se usa con DMO o DES. Con `'minima'` o sin el dato, el resultado es exactamente el de hoy.

## 2. Cálculo

Módulo nuevo `src/calc/sismo.js`. `resultado.sismo` con longitudes en mm:

- `longitudConfinada` (Lo): DMO `máx(lu/6; b; h; 500)` (C.21.3.5.6, p. 380). DES `máx(b; h; lu/6; 450)` (C.21.6.4.1, p. 392). En circular la dimensión es D.
- `hx`: mayor distancia entre ejes de ramas apoyadas, en las dos direcciones. El paso es separación libre + diámetro. Si se apoyan todas las barras interiores es un paso, si se alternan son dos. Máximo 350 mm (C.21.3.5.8, p. 380 y C.21.6.4.2, p. 393). En circular no se calcula y es `null`.
- `separacionConfinada` (sc), en Lo, la menor de:
  - DMO con estribos: `8·db; 16·de; menor dimensión/3; 150` (C.21.3.5.6, pp. 379–380).
  - DES: `menor dimensión/4; 6·db; so`, con `so = 100 + (350 − hx)/3` entre 100 y 150 (C.21.6.4.3, p. 393). En circular se toma `so = 100`, el valor más exigente, y se dice en una nota.
  - Cuantía rectangular, por dirección: `Ash = (2 + grapas)·Ab`, `s = Ash·fyt/(bc·f'c·máx(k1·(Ag/Ach − 1); k2))`. DMO k1 = 0.20 y k2 = 0.06 (C.21-2 y C.21-3, p. 380). DES k1 = 0.30 y k2 = 0.09 (C.21-7 y C.21-8, pp. 393–394). Las grapas X son paralelas a h, así que `bc = b − 2·rec`. Las Y usan `bc = h − 2·rec`. `Ach = (b − 2·rec)·(h − 2·rec)`, a los bordes exteriores (definiciones, pp. 25–26).
  - Cuantía circular, con estribos o espiral: `ρs,mín = máx(k·f'c/fyt; 0.45·(Ag/Ach − 1)·f'c/fyt)`, k = 0.08 en DMO (C.21-1, p. 379) y 0.12 en DES (C.21-6, p. 393). Reutiliza de `transversal.js` el producto cuantía × paso.
  - `fyt ≤ 700` en estas cuantías (C.21.1.5.4, p. 373).
  - La separación por cortante de cada dirección, si hay Vu. En DES con `Pu < Ag·f'c/20` se toma Vc = 0 dentro de Lo, sin comprobar la otra condición, que queda del lado seguro (C.21.6.5.2, p. 395).
  - Con espiral, además paso libre ≤ 75 mm (C.7.10.4.3, p. 114): `75 + de`. En DMO con espiral no se aplican los límites `8·db; 16·de; …`.
- `separacionCentral`, fuera de Lo: DMO `2·sc` (C.21.3.5.11, p. 381). DES `mín(6·db; 150)` (C.21.6.4.5, p. 394). Nunca mayor que el confinamiento de C.7.10.5.2 ni que la separación por cortante. Con espiral es igual a `sc`, porque el paso es único.
- `separacionEmpalme`: solo DES con estribos, la de `menor dimensión/4; 6·db; so` (C.21.6.3.2, pp. 391–392). En otro caso `null`.
- Las tres se redondean hacia abajo a 10 mm, al final.
- `cumpleGeometria`: DMO menor dimensión ≥ 250 (C.21.3.5.1, p. 379). DES ≥ 300 y relación ≥ 0.4 (C.21.6.1.1 y C.21.6.1.2, p. 390). `cumpleCuantia`: 1 % a 4 % (C.21.3.5.2, p. 379 y C.21.6.3.1, p. 391). `cumpleHx`. `cumpleDiametro`: estribo ≥ 10 mm (C.21.3.5.8, p. 380 y C.7.10.5.1, p. 115). `cumpleHormigon`: DES f'c ≥ 21 (C.21.1.4.2, p. 372). `cumple` reúne todas y exige `sc > 0`. Con espiral, `sc ≥ 25 + de`. Un aviso claro con su cita por cada una que falle. `resultado.cumple` la incluye.
- El empalme se calcula siempre a tracción (C.21.3.5.3, p. 379 y C.21.6.3.2, pp. 391–392).
- Aviso sin incumplimiento si DES y `Pu ≤ Ag·f'c/10`: el elemento se diseña como viga (C.21.6.1, p. 390).

Notas, solo con DMO o DES: la capacidad de disipación la define el estudio sísmico del proyecto. Vu debe incluir el cortante por capacidad (C.21.3.3, p. 377, o C.21.6.5.1, p. 395). No se revisan la columna fuerte–viga débil, el nudo ni las columnas bajo muros discontinuos. No menciones zonas ni normas de Bolivia: no hay fuente leída.

## 3. Entregables

- Pantalla: «Capacidad de disipación» y luz libre. La separación de obra pasa a ser la de la zona central y se compara con `separacionCentral`. No cambies el dato del usuario.
- Despiece, sección, vista 3D, detalle transversal y DXF con dos zonas si hay `sismo` y estribos: `sc` en Lo desde cada extremo de la barra y la separación de obra en el centro. Con altura H: `n = ⌈Lo/sc⌉` intervalos por extremo, `R = H − 2·n·sc`. Si R > 0 hay `2·(n + 1) + ⌈R/s⌉ − 1` estribos. Si no, `⌊H/sc⌋ + 1`. Las grapas van en cada nivel. Si la obra usa una separación menor que `sc`, se usa la de obra en toda la altura.
- Lámina: cota de Lo, rótulo «c/sc en Lo» y «c/s en el centro», y nota de que el empalme va en la mitad central. En DES, su separación máxima. Sin solapes ni filas quitadas.
- Memoria: desarrollo numérico y controles de cada requisito.

## Fuera de alcance

Columna fuerte–viga débil, nudos, cortante por capacidad, tracción axial, perfiles metálicos y madera.
