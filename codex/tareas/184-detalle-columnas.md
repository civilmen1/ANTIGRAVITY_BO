# 184 · Columna: separación, grapas y empalmes de las barras longitudinales
Agente: codex
Archivos: apps/frava-columna/src/, apps/frava-columna/test/, apps/frava-columna/tools/, apps/frava-muro/src/draw/, apps/frava-zapata/src/draw/, apps/frava-mezclas/src/draw/, apps/frava-viga/src/draw/
Pruebas: `codex/tareas/184.pruebas.sh`

Lee antes: `apps/frava-columna/src/calc/` (seccion, circular, verificar, diagrama, transversal), `src/draw/acerosColumna.js`, `planosColumna.js`, `documentoColumna.js`, `memoriaTransversal.js`, `desarrolloColumna.js` y `tools/validar_requisitos_columna.js`.

Fuente: NSR-10 Título C (texto de ACI 318-08), leída por Claude página por página. Las páginas son las del PDF, como en el resto de las memorias. Hoy la app acepta un armado cuyas barras no caben con la separación exigida, y no dice cuáles necesitan grapa ni cuánto se empalman.

## 1. Función nueva `src/calc/detalle.js`

Una sola función para «Diagrama» y «Verificar», en sección rectangular y circular. El resultado de ambos agrega:

- `detalle.separacion`: `{ x, y }` en rectangular y `{ x }` en circular, distancia libre en mm entre barras vecinas. En rectangular, `(b − 2·d0)/(barrasX − 1) − db` y su equivalente en y. En circular, la cuerda entre centros menos `db`.
- `detalle.separacionMinima = máx(1.5·db, 40)`. C.7.6.3, p. 107.
- `cumpleSeparacion`, y un aviso con la cita cuando es falso. En «Verificar» también hace falso `cumple`.
- `detalle.grapasX` y `detalle.grapasY`: barras interiores de una cara que necesitan apoyo lateral (C.7.10.5.3, p. 115). Las esquinas ya lo tienen. Si la separación libre pasa de 150 mm se apoyan todas las interiores; si no, una sí y una no: `floor((n − 2)/2)`. `grapasX` cuenta sobre `barrasX` (grapas paralelas a h) y `grapasY` sobre `barrasY`. Con estribo circular o espiral son 0.
- Aviso si el recubrimiento es menor de 40 mm (C.7.7.1, pp. 108–109). Es aviso, no error.

Solo en «Verificar», `detalle.empalme = { traccion, longitud }`, en mm:

- `traccion` es verdadero si, en el punto del diagrama con la excentricidad de Pu y Mu, alguna barra queda en tracción (`c < dt`). En biaxial basta con que ocurra en un eje. Con momento nulo es falso.
- Compresión (C.12.16.1, p. 255): `0.071·fy·db` si fy ≤ 420, o `(0.13·fy − 24)·db`; con f'c < 21 se multiplica por 4/3. Mínimo 300 mm.
- Tracción, clase B (C.12.15.1, p. 252 y C.12.17.2, p. 257): `1.3·ld`, con `ld = fy·db/(k·√f'c)`, k = 2.1 hasta 20 mm y 1.7 para mayores (tabla C.12.2.2). Mínimo 300 mm. Se supone que todas las barras se empalman en la misma sección.
- Aviso si con las barras empalmadas la separación libre (`separación − db`) baja del mínimo. C.7.6.4, p. 107.

No cambies ningún resultado que ya existe.

## 2. Dibujo, despiece y memoria

- Las grapas salen en la sección, en el corte 3D, en el DXF y en el CSV de aceros, con el diámetro del estribo y la misma separación. Longitud: la dimensión paralela menos dos recubrimientos. La planilla sigue sin contar ganchos.
- La elección debe ser simétrica cuando el número de barras lo permita, y nunca dejar dos barras seguidas sin apoyo.
- Lámina: nota «Primer estribo a no más de s/2 de la zapata o losa (C.7.10.5.4)» y la longitud de empalme en «Verificar».
- Memoria y pantalla: separación libre frente al mínimo, grapas por dirección y empalme, con su desarrollo numérico (fórmula, sustitución y resultado).
- La nota de `transversal.js` sobre C.7.10.5.3 debe remitir a «Verificar», que ahora sí lo revisa.

## 3. Páginas mal citadas

El artículo y el valor son correctos; solo cambia la página:

| Artículo | Página del PDF |
|---|---|
| C.4.4.1 | 77 |
| C.7.10.4 | 114–115 |
| C.7.10.5 | 115–116 |
| C.7.12.2.1 | 117 |
| C.8.5.2 | 125 |
| C.9.2.1 y C.9-2 | 134 |
| C.9.3.2.3 | 138 |
| C.10.5.4 | 156 |
| C.10.9.2 y C.10.9.3 | 161 |
| C.10.10.1.2 | 162 |
| C.15.8 | 303 |

Corrígelas donde aparezcan en Columna, Muro, Zapata, Viga y Mezclas. En estas cuatro solo cambia textos de `src/draw`; no toques su `src/calc`.

## Fuera de alcance

Cortante de la columna (C.11), requisitos sísmicos (C.21), paquetes de barras y barras dobladas por cambio de sección.
