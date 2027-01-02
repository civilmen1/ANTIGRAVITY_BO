# 149 · Láminas de Vial, Pavimento y Agua con la composición nueva, y remates de las estructurales
Agente: codex
Archivos: apps/frava-canal/src/draw/{laminaA3,dxfLamina,vista3d}.js, láminas de apps/frava-{vial,pavimento,agua}/src/draw/, láminas y planillas de apps/frava-{viga,zapata,columna,losa,muro}/src/draw/, apps/*/test/
Depende de: 148 (integrada).
Pruebas: `codex/tareas/149.pruebas.sh`

## Problema

La tarea 148 dejó bien las láminas estructurales. Vial, Pavimento y Agua siguen con la composición vieja: media hoja vacía, hasta trece alturas de texto y rótulos de 2 mm.
Además, la planilla de aceros que ahora aparece en la hoja **no avisa que sus longitudes son rectas**. Quien compre con ella pedirá acero de menos.

## Contrato

- Lee `codex/revisiones/148.md` y `revisarLamina` en `web/validar_documentos.js`. El validador y su referencia no se modifican.
- Usa `estructural()` de `laminaA3.js` y `proyectarArmado()` de `vista3d.js`. No escribas otra composición. Si el nombre `estructural` ya no describe lo que hace, renómbralo en todos sus usos.
- `src/calc/` y las memorias no cambian. **Ningún valor que hoy muestra una lámina desaparece.** PDF y DXF muestran lo mismo.
- No inventes armado, pendientes, espesores ni juntas que el cálculo o los datos no definan.

## Qué hacer

### A. Remates de las láminas estructurales

1. Bajo la planilla de aceros: «Longitudes rectas, sin ganchos, empalmes ni anclajes.» En todas las láminas que llevan planilla, también en el DXF.
2. Ningún texto cruzado por una línea: «0.0» y «138.5» en el diagrama de interacción, «Simple» en la losa, «0.75» y «1.11» en la zapata combinada. «P1» del detalle de la columna no toca el contorno.
3. Muro armado: quita de «Especificaciones del armado» lo que ya dice el cuadro de datos. Si no queda nada propio, elimina el bloque y usa el sitio para agrandar la planta o la sección.
4. Muro de gravedad y gaviones: dibuja Ea en la sección, como en voladizo, con su punto de aplicación.
5. Títulos de vistas de una misma fila a la misma altura, y ningún subrayado tocando otra vista.
6. DXF: «SECCIÓN» y «VISTA ISOMÉTRICA» con tilde; el texto del cuadro de revisiones no toca sus líneas.
7. Proyecto sin nombre: «Sin nombre de proyecto» en todas las apps, no solo en Viga. Hoy sale «Cimentaciones», «Losas», «Columnas», «Contención y taludes».

### B. Vial

1. Cajón: sección con celdas, espesores, cartelas si existen y armado con posiciones P1, P2…; isométrica cortada, corta y legible, con el armado; tabla de armado por elemento. Sin nombres internos como «vSalida».
2. La segunda hoja del cajón está casi vacía: perfil longitudinal con rasante, solera, pendiente y Hf pegados a sus líneas, más planta e isométrica del conducto completo.
3. Cuneta: sección a escala mayor con taludes z1 y z2, tirante, borde libre si existe y ancho de espejo de agua; planta del tramo con su pendiente y sentido del flujo; isométrica del tramo.

### C. Pavimento

1. Flexible: paquete estructural con cada capa achurada, su espesor acotado y su nombre al lado; sección transversal con calzada, bermas y pendientes si son datos; isométrica escalonada que muestre las capas.
2. Rígido: losa, base y subrasante igual que arriba; planta de losas con juntas, pasajuntas y barras de amarre si están definidas; detalle de junta; isométrica escalonada.
3. «Berma» y los demás rótulos, junto a lo que nombran.

### D. Agua

1. Sumidero, colector, cámara, captación, aducción y tanque: misma composición, tres vistas como mínimo con isométrica y punto decimal en todos los valores («31.95 l/s», no «31,95»).
2. La web solo abre hoy la lámina del sumidero. Genera las demás con las herramientas de `apps/frava-agua/tools/` y revísalas con las mismas reglas.

## Fuera de alcance

Láminas de Canal (tarea siguiente), memorias, cálculos, `web/`, `.github/`, `tools/validar_*.py` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/149.pruebas.sh` debe terminar con código 0. Después **abre los PDF** de todas las láminas tocadas, incluidas las de Agua que la web no abre, y corrige lo que se vea mal:
un rótulo lejos de su objeto, una vista diminuta o un dibujo apretado junto a un hueco son fallas aunque la prueba pase.
