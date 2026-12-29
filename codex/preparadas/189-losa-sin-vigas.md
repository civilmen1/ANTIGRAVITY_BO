# 189 · Losa: losa sin vigas con armado y punzonamiento, y separación por fisuración
Agente: codex
Archivos: apps/frava-losa/App.js, apps/frava-losa/src/, apps/frava-losa/test/, apps/frava-losa/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/189.pruebas.sh`

Lee antes: `apps/frava-losa/src/` completo, `apps/frava-viga/src/calc/` (flexion, detalle, seccion), `codex/ESTANDAR-ENTREGABLES.md` y `tools/validar_losa_sin_vigas.js`, que fija nombres, unidades y resultados.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 1. Correcciones a lo que ya existe

- `unaDireccion`: `sMax` también respeta el control de fisuración, `mín(380·280/fs − 2.5·cc; 300·280/fs)` con `fs = 2·fy/3` y `cc` el recubrimiento (C.10.6.4, p. 157, que por C.10.6.1 vale para losas en una dirección). Hoy admite hasta 450 mm donde la norma da 300. `seccionViga` ya tiene esta expresión, pero pide estribo y barra de 10 mm o más: escríbela en Losa y no toques Viga.
- `tramo`: `√f'c ≤ 8.3 MPa` en φVc (C.11.1.2), como en `panel`.
- La memoria de la losa en una dirección muestra el límite nuevo con su cita.

`panel`, `directo`, `nervada` (salvo √f'c) y `vigueta` no cambian de resultados.

## 2. Obra nueva `sinVigas`, «Losa sin vigas: armado y punzonamiento»

`directo` sigue como cálculo rápido de momentos. La obra nueva diseña un panel completo en las dos direcciones. Reutiliza `repartirMomentos` y el armado de `panel`; no copies fórmulas.

Entrada: `l1`, `l2` (luces entre ejes, m), `c1`, `c2` (lados de la columna según 1 y 2, mm), `h`, `vano1`, `vano2` (`'interior'` o `'extremo'`), `vanos1`, `vanos2` (vanos continuos), `fc`, `fy`, `recubrimiento`, `diametro`, `cargaMuerta`, `cargaViva`, `pesoHormigon`, `factorMuerta`, `factorViva`.
Iniciales: 6, 5.5, 450, 450, 220, extremo, interior, 3, 3, 25, 420, 20, 12, 1.5, 2, 24, 1.2, 1.6.
Sin ábacos, capiteles ni vigas de borde. Las columnas de borde y de esquina quedan al ras del borde de la losa. Vanos contiguos iguales.

`src/calc/sinVigas.js`, `calcularSinVigas(datos)`, con la misma forma de salida que las demás. Rechaza `fy` fuera de 280–520, que es el rango de la tabla C.9.5(c).

- `hMinimo`: tabla C.9.5(c) (p. 145), sin ábacos, con la mayor de las dos luces libres. Con algún vano extremo, panel exterior sin viga de borde: ln/33, ln/30 y ln/28 para fy 280, 420 y 520. Si no, ln/36, ln/33 y ln/31. Entre esos valores se interpola el espesor, no el divisor. No menos de 125 mm (C.9.5.3.2, p. 144).
- `cumpleMetodo`: tres vanos o más en cada dirección, relación de luces ≤ 2 y carga viva ≤ 2 veces la muerta, sin mayorar (C.13.6.1, p. 272).
- `direcciones[i]`: `Mo` y reparto con `repartirMomentos` (C.13.6.2 a C.13.6.6, pp. 273–277; borde sin viga, βt = 0). Franja de columna de ancho `0.5·mín(l1; l2)`; el resto es franja central. `d`: la capa exterior va en la dirección de mayor luz libre (la 1 si son iguales) y la otra pierde un diámetro.
- Cada franja y sección: `M` en el ancho completo de la franja (kN·m), `AsReq`, `As` con el mínimo de C.7.12.2.1 (C.13.3.1), `s ≤ mín(2h; 450)` (C.13.3.2, p. 263) redondeada hacia abajo a 10 mm, `barras = ⌈ancho/s⌉`, `AsProvisto`, `phiMn` y `cumple`. Si `s` queda por debajo de `db + máx(25; db)` (C.7.6.1, p. 107), no hay solución: `s = null`.
- `cortante` como viga ancha, a `d` de la cara (C.11.11.1.1, p. 215): `Vu = qu·l2·(ln/2 − d)` en todo el ancho, y en vano extremo más `(0.70 − 0.26)·Mo/ln`. Ese término es equilibrio del vano, no un artículo; dilo así.
- `dPunzonamiento = h − recubrimiento − diametro`, media de las dos capas.
- `columnas`: siempre la interior; una de borde por cada dirección con vano extremo; la de esquina si lo son las dos. Sección crítica a `d/2` (C.11.11.1.2), `Vu` con la carga del área aferente menos la de dentro de la sección crítica, y en la interior más el término de equilibrio de cada vano extremo. `phiVc` con la menor de C.11-31 a C.11-33 (p. 216), αs 40, 30 y 20, φ = 0.75. `phiVn` es ese valor en MPa.
- `transferencias` de momento por dirección (C.11.11.7, pp. 225–226, y C.13.5.3, pp. 268–270):
  - `M` en la dirección normal al borde: `0.3·Mo` (C.13.6.3.6, p. 275). En las demás: `0.07·0.5·qLu·l2·ln²`, que es C.13-7 (p. 278) con vanos iguales. En borde y esquina se usa el ancho aferente de esa columna.
  - `gammaF` de C.13-1, `gammaV = 1 − gammaF`, y `vu = Vu/Ac ± gammaV·M·c/J`, en valor absoluto y en las dos caras. `J` de la columna interior: fórmula del comentario (p. 226). La del borde se deduce igual, con centroide propio de los tres lados.
  - Borde, dirección normal: si por excentricidad no pasa y `Vu ≤ 0.75·φVc`, se permite `gammaF = 1` (C.13.5.3.3(a), p. 269). `modo` dice cuál se usó: `'excentricidad'` o `'flexion'`.
  - Esquina: la app solo la acepta con `gammaF = 1`, que exige `Vu ≤ 0.5·φVc`. Si no, no cumple y el aviso pide más espesor o columna. No analiza la excentricidad en dos ejes; dilo en una nota.
  - `gammaF·M` se resiste en `c + 3h`, o `c + 1.5h` si la columna está en un borde paralelo a esa dirección (C.13.5.3.2). `AsDisponible` es el acero superior de la franja de columna dentro de ese ancho y `barrasExtra` lo que falta (C.13.5.3.4, p. 270). Con las barras añadidas, εt ≥ 0.004.
- `cumpleEspesor`, `cumpleMetodo`, `cumpleFlexion`, `cumpleCortante`, `cumplePunzonamiento`, `cumpleTransferencia`; `cumple` las reúne. Cada incumplimiento da un aviso con su cita y dice qué cambiar.
- Longitudes de la figura C.13.3.8, sin ábacos (p. 266), desde la cara del apoyo: franja de columna arriba, la mitad de las barras a 0.30·ln y el resto a 0.20·ln; franja central arriba, todas a 0.22·ln; franja de columna abajo, todas continuas; franja central abajo, la mitad continuas y el resto puede cortarse a 0.15·ln del eje interior. Abajo, 150 mm dentro del apoyo exterior.
- `ldh` del gancho en el borde (C.13.3.4) y empalme clase B de las barras inferiores (C.13.3.8.5, p. 265), con las funciones de `detalle.js` de Viga. Aviso si el gancho no entra en la columna de borde.

Notas: solo cargas de gravedad (C.13.6.1.5), no sirve como sistema de resistencia sísmica (C.13.1.9, p. 262); columnas desalineadas hasta 10 % y luces contiguas hasta un tercio; sin aberturas cerca de las columnas (C.11.11.6, p. 225); al menos dos barras inferiores por dirección pasan dentro del refuerzo de la columna (C.13.3.8.5); el borde paralelo a una dirección usa el mismo armado por metro. Sin refuerzo de cortante. No menciones normas de Bolivia: no hay fuente leída.

## 3. Entregables

- Pantalla, memoria con desarrollo numérico y un control por verificación, vista previa y mapa de isovalores (vu máximo entre φvc según `h` y el lado de la columna, con dos decimales).
- Lámina A3 y DXF: planta del panel con franjas acotadas y barras superiores e inferiores, corte por la franja de columna y por la central con las longitudes de la figura, detalle de la columna que rige con la sección crítica, las barras extra y las dos barras de integridad, vista 3D con el mismo armado, cuadro de datos y planilla.
- La planilla y el CSV cuentan lo dibujado: un panel con sus dos apoyos por dirección. Las barras sobre apoyos interiores son compartidas con el panel vecino; dilo en una nota para no contarlas dos veces. Las barras extra van en su fila.
- Nada se solapa ni se quita. Sigue `codex/ESTANDAR-ENTREGABLES.md`.
- Si una prueba fija la lista del menú, actualízala con la obra nueva. Deja `npm test` en 0 fallas.

`web/` no se toca. Sus referencias quedarán atrás por la obra nueva y por el límite de separación; Claude las actualiza.

## Fuera de alcance

Ábacos, capiteles, vigas de borde, estribos o pernos de punzonamiento, aberturas, pórtico equivalente, flechas calculadas y sismo.
