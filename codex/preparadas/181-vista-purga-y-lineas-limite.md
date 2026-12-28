# 181 · Cámaras de purga legibles en el celular y tres detalles de los mapas
Agente: codex
Archivos: apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-pavimento/src/draw/mapasPavimento.js, apps/frava-pavimento/test/, apps/frava-columna/src/draw/mapasColumna.js, apps/frava-columna/src/draw/graficasColumna.js, apps/frava-columna/test/
Pruebas: `codex/tareas/181.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md`, `apps/frava-agua/src/draw/planoPurga.js`, `planosAgua.js` (`vistaOrtogonalAgua`), `mapasAgua.js`, `svgGrupo` en `apps/frava-canal/src/draw/vista3d.js` y `tools/validar_purga_vista.js`.

## 1. Vista previa de las cámaras de purga

En un teléfono de 360 px, «Planta» y «Perfil» salen con letra de 4.1 px y no se leen. La causa es que la vista previa usa la distribución de la lámina A3, con todas sus llamadas, y `svgGrupo` la deja en su marco por el rótulo «Esc. 1:».

- La vista previa (`planoPurga(r, {}, 'planta' | 'corte')`) lleva solo las cotas principales, con letra legible:
  - Planta: interior, exterior, muro y boca.
  - Perfil: interior (altura), recubrimiento, ventilación, eje, y la descarga en lodos.
- Sin números de llamada ni «Esc. 1:»: la numeración pertenece al cuadro de accesorios, que solo está en la lámina.
- Recorta el espacio vacío: el dibujo llena el panel. En el perfil, si la ventilación alarga demasiado el dibujo, acórtala con símbolo de rotura y conserva su cota real.
- Toda la geometría sale de `modeloPurga`, como hoy. **La lámina A3, su DXF y la memoria no cambian.**
- Un solo separador decimal en el mismo dibujo: hoy se mezclan «0,20 m» y «0.60 m». Sigue el que ya usa la pantalla de Agua.

`tools/validar_purga_vista.js` mide el dibujo en el panel real: letra de 8.5 px o más, sin textos encimados ni cortados y con las cotas pedidas, en lodos, lodos grande y aire.

## 2. Mapa «Vaciado» de la purga de lodos

Media malla sale en blanco: al subir el diámetro interior `D` con el exterior `De` fijo, `D` supera a `De` y el motor lo rechaza. Al variar `D` en el mapa, conserva el espesor de pared (`De − D` del diseño) para que `De` lo acompañe, y dilo en la nota. El tiempo no depende de `De`, así que los valores no cambian.

## 3. Líneas límite y decimales

- Pavimento, `juntas/abertura`: la nota pide comparar con 1.00 mm, pero el mapa no dibuja esa línea. Agrégala como límite, tomando el valor de donde ya lo define la app si existe.
- Columna, `amplificacion`: con momentos que dan Cm bajo, δ = 1.40 ocurre fuera de la malla y la línea no se ve. Amplía el rango de `Pu` lo justo para incluirla cuando exista, sin pasar de 0.75·Pc.
- Columna: δ sale con 2 decimales en el mapa y con 3 en la gráfica. Usa en los dos los decimales de la memoria.

## Fuera de alcance

`src/calc/`, las láminas, los DXF y las demás apps. No agregues dependencias ni toques `tools/`.
