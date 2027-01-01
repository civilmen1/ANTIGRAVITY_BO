# 207 · Zapata: medianera con viga de enlace
Agente: codex
Archivos: apps/frava-zapata/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/207.pruebas.sh`

Lee antes: `codex/fuentes/zapata-medianera.md` (completa), `codex/fuentes/zapata.md` §11, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7), `apps/frava-zapata/tools/validar_zapata_medianera.py`; en Zapata `src/calc/{armado,union,zapata,combinada}.js`, `src/ui/`, `src/draw/`, `tools/`, `App.js`; en Viga `src/calc/{seccion,flexion,cortante,detalle}.js` y su despiece de estribos. No modifiques los validadores, los cálculos que ya existen ni Viga.

## 1. Objetivo

Obra nueva `medianera`, «Zapata medianera con viga de enlace», después de la combinada en el menú: zapata exterior al borde del lindero, viga de enlace y zapata interior, con cálculo, 3D, planta, perfil, mapas, memoria, lámina, DXF, planilla y paso a la comparación económica. Lo demás no cambia.

## 2. Cálculo (`src/calc/medianera.js`, `calcularMedianera`)

Entradas (m, kN, kPa, MPa; barras y recubrimientos en mm): `B1, L1, h1, a1, c1x, c1y` (exterior; B1 perpendicular al lindero, `a1` del lindero al eje), `B2, L2, h2, c2x, c2y` (interior), `s` entre ejes, `bv, hv`, `PD1, PL1, PD2, PL2`, `qadm`, `Df` (hv), `gammaSuelo` 18, `gammaHormigon` 24, `fc` 21, `fy` 420, `fcColumna` (fc), `recubrimiento` 75, `diametro` 16, `diametroPasador` 16, `recubrimientoViga` 60, `diametroViga` 20, `estribo` 10, `disipacion` `'DES' | 'DMO' | 'DMI'` (DES).

Errores con mensaje que diga qué cambiar: datos no positivos (las PL admiten 0), `Df < hv`, `hv < máx(h1, h2)`, columna 1 fuera de la zapata o más ancha que la viga, viga tan ancha como una zapata, `e ≤ 0` («no es medianera: use la zapata aislada»), `Lc ≤ 0` («las zapatas se tocan: use la combinada»), materiales fuera de rango, estribos a menos de 10 mm.

Salida, con estos nombres (el validador es la referencia exacta):

- `e = B1/2 − a1`, `Lc = s + a1 − B1 − B2/2`, `Wv` (peso de la viga entre zapatas), `W1` (zapata exterior, viga sobre ella y relleno), `R1`, `DeltaR`, `R2` de servicio, `q1 = (R1 + Wv/2 + W1)/(B1·L1)`, `cumplePresion1`.
- `rigidez {minimo, provisto, cumple}`: C.15.13.3.1, con `s` como luz.
- `levantamiento {demanda, disponible, cumple}`.
- `viga.superior` y `viga.inferior`: el diseño de flexión de FRAVA Viga, con `Mu`. La inferior usa `recubrimiento + diametro` como recubrimiento, porque va sobre el acero de la zapata. Si no cumple la separación por fisuración, sube el número de barras al menor que la cumple y vuelve a verificar.
- `viga.cortante {Vu, phiVc, Vs, sAmarre, s, cumple}`: Vu es el mayor entre las secciones a `d` de las dos caras de la columna 1 que caigan bajo la zapata, y el tramo entre zapatas (`ΔR + fd·Wv/2`). `sAmarre` es el tope de C.15.13.4 redondeado a 10 mm hacia abajo; `s`, el menor entre ese y el de cálculo. Estribos cerrados en toda la viga.
- `viga.anclajeExterior` y `anclajeInterior {disponible, ldh, cabe, cumple}`: gancho para fy completa, sin reducir por acero en exceso. Disponible desde la cara interior de la columna 1 hasta el lindero, y el ancho de la columna 2, menos recubrimiento y estribo.
- `zapata1 {qu, vuelo, d, cortante, flexion, secundario, anclaje, aplastamiento, pasadores, cumpleAltura}`: voladizos `(L1 − bv)/2`; barras principales abajo, paralelas al lindero; secundario mínimo. El aplastamiento y los pasadores de la columna 1 se calculan en la viga, con altura `hv`.
- `interior`: `calcularZapata` con `P2` completa, más `Wv/2` y la diferencia de peso de la viga sobre esa zapata, en PD.
- `cumple`, `avisos` y `notas`. Notas: hipótesis de la ficha §2, criterios del §4 y lo que queda fuera: fuerza axial sísmica de la viga (C.15.13.1), momentos de columna y asentamientos diferenciales. DES, DMO y DMI son categorías de NSR-10: las elige el calculista.

Reutiliza lo que existe. No copies fórmulas de Viga, `armado.js`, `union.js` ni `zapata.js`; si la API pública no alcanza, arma los datos para usarla.

## 3. Pantalla

Datos iniciales: los de `BASE` del validador, con `gammaSuelo` 18 y `gammaHormigon` 24. Formulario por grupos: Lindero y zapata exterior, Zapata interior, Viga de enlace, Cargas, Suelo, Materiales. Bajo `qadm`, «del estudio geotécnico». Resultados: reparto de cargas, presiones, viga, zapata exterior, zapata interior y uniones. Cada «No cumple» dice qué dato cambiar.

Mapas con sus decimales: presión exterior contra `B1` y `L1`, y uso de la viga (el mayor de flexión y cortante) contra `B1` y `hv`; cada uno con la línea del límite y el punto de diseño.

## 4. Documentos

- **Memoria** con el formato de las demás: datos, método con citas (`C.15.10`, `C.15.13.1`, `C.15.13.2`, `C.15.13.3.1`, `C.15.13.4`, las de viga y zapata), desarrollo numérico paso a paso, diagramas de cortante y momento de la viga con las dos combinaciones, resultados, verificaciones y observaciones. Las palabras «hipótesis», «lindero» y «levantamiento» aparecen donde corresponde.
- **Lámina y DXF:** PLANTA con la línea de lindero rotulada, las dos zapatas, la viga y las columnas; CORTE A-A por el eje de la viga con suelo, material compresible bajo el tramo libre, niveles y acero; sección de la viga con sus barras y estribos; VISTA ISOMÉTRICA; planilla. Cotas de `s`, `hv` y las zapatas con dos decimales. Estribos como `Ø10 c/250`. Nada se monta y las barras quedan dentro del hormigón.
- **Planilla** (mismo CSV), posiciones: `Viga superior`, `Viga inferior`, `Estribos`, `Zapata 1 · transversal` (barras de L1), `Zapata 1 · longitudinal` (barras de B1), `Zapata 2 · X`, `Zapata 2 · Y`, `Pasadores C1`, `Pasadores C2`. La viga va del lindero a la cara derecha de la columna 2; sus barras llevan gancho en los dos extremos. Los estribos cubren todo ese largo.
- **Costos:** origen `medianera`, con las condiciones de la combinada para poder compararlas. Hormigón sin contar dos veces los cruces; encofrado de las zapatas en todo su contorno más los dos costados de la viga que sobresalen; excavación de las zapatas y de la franja de la viga hasta `Df`. El validador trae las cantidades. El acero es el total de la planilla.
- Todo resultado escrito lleva dos decimales como máximo.

## 5. Herramientas y pruebas

- `tools/casos_zapata.js` y `tools/planos_zapata.js`: tipo `medianera`. `tools/memorias_zapata.js`: `medianera-base`, `medianera-dmi` y `medianera-no-cumple`.
- `test/`: equilibrio y cierre del momento, medianera rechazada sin excentricidad, kilos de planilla iguales a los del costo, y ruta completa de la pantalla.

## Fuera de alcance

Viga apoyada en el suelo, momentos de columna, sismo en la viga, viga entre más de dos columnas, zapata corrida y losa de cimentación. Dependencias nuevas.
