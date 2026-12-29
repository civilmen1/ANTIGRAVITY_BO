# 185 · Columna: cortante y separación de estribos
Agente: codex
Archivos: apps/frava-columna/src/, apps/frava-columna/test/, apps/frava-columna/tools/ (menos `validar_*.py`), apps/frava-viga/src/calc/cortante.js
Pruebas: `codex/tareas/185.pruebas.sh`

Lee antes: `apps/frava-columna/src/calc/verificar.js`, `detalle.js`, `transversal.js`, `src/draw/` (acerosColumna, planosColumna, documentoColumna, desarrolloColumna, memoriaVerificar), `src/ui/datos.js`, `src/ui/pantallas/Verificar.js` y `CalculoColumna.js`, `apps/frava-viga/src/calc/cortante.js` y `tools/validar_cortante_columna.js`.

Fuente: NSR-10 Título C (texto de ACI 318-08), leída por Claude. Páginas del PDF.

## 1. Cálculo

En «Verificar» se agregan `Vux`, `Vuy` (kN, por defecto 0) y `fyt` (MPa, por defecto 420). `Vux` acompaña a Mux y es paralelo a h; `Vuy` acompaña a Muy y es paralelo a b. El signo no importa. Con los dos en cero el resultado es el de hoy, sin `cortante`.

`resultado.cortante = { x, y, separacionMaxima }`. Cada dirección con cortante distinto de cero trae `d, Vc, phiVc, Av, VsMax, Vs, sMinimo, sMaximo, sCalculo, s, cumple` (fuerzas en kN, longitudes en mm, áreas en mm²):

- `Vc = 0.17·(1 + Nu/(14·Ag))·√f'c·bw·d`, con Nu = Pu en N. C.11.2.1.2, p. 181. `√f'c ≤ 8.3 MPa`. C.11.1.2, p. 177.
- Para x: `bw = b`, `d = h − d0`, `Av = (2 + grapasX)·Ab`. Para y: `bw = h`, `d = b − d0`, `Av = (2 + grapasY)·Ab`.
- Circular: `bw = D`, `d = 0.8·D`, `Av = 2·Ab`. C.11.2.3, p. 182 y C.11.4.7.3, p. 190. Se usa un solo cortante `√(Vux² + Vuy²)` en `x`.
- Lo demás es lo que ya hace Viga: φ = 0.75 (C.9.3.2.3, p. 138), `fyt ≤ 420` (C.11.4.2, p. 186), separación máxima (C.11.4.5, p. 187), refuerzo mínimo si `Vu > 0.5·φVc` (C.11.4.6, pp. 187–189), `Vs = Av·fyt·d/s` (C.11.4.7.2, p. 190) y `Vs ≤ 0.66·√f'c·bw·d` (C.11.4.7.9, p. 191).

**No copies ese cálculo.** Saca de `apps/frava-viga/src/calc/cortante.js` una función común que reciba `bw`, `d`, `Vc` y `Av`, y úsala en las dos apps. Los resultados de Viga no cambian.

`separacionMaxima` (mm) es la menor entre la `s` de cada dirección que la necesite y el confinamiento. Con estribos, `mín(16·db, 48·de, b, h)` (C.7.10.5.2, p. 115); reutiliza lo que hace `transversal.js`. Con espiral solo cuenta el cortante, porque su paso lo rige C.10.9.3. Redondea hacia abajo a 10 mm. Si ninguna dirección la necesita y hay espiral, es `null`.

`cumple` del resultado también exige que cada dirección cumpla. Si el cortante no cabe, aviso con C.11.4.7.9.

Con Vux y Vuy a la vez en sección rectangular, nota: cada dirección se revisa por separado. Otra nota: Vu y Pu deben ser de la misma combinación, y no se incluyen los requisitos sísmicos de C.21.

## 2. Pantalla, memoria, lámina y planilla

- Campos en «Solicitaciones», con ayuda que diga a qué cara es paralelo cada cortante.
- La separación de estribos de la obra se compara con `separacionMaxima`. Si es mayor, aviso claro en la pantalla y en las notas de la lámina, con el valor que hace falta. No cambies el dato del usuario.
- Memoria: desarrollo numérico por dirección (fórmula, sustitución y resultado) y control «Vu ≤ φVn» con la separación adoptada, y control de separación.
- Lámina: Vux y Vuy en el cuadro de datos cuando no son cero, sin quitar ninguna fila actual ni solapar textos.

## Fuera de alcance

Requisitos sísmicos (C.21), torsión, tracción axial y mapas nuevos.
