# 045 · Lámina de la galería filtrante: planta, perfil, cortes, detalles y 3D
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/src/ui/pantallas/Tomas.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 043 y 044 (integradas).

Pruebas: `codex/tareas/045.pruebas.sh`

## Objetivo
Rehacer `tomaGaleria` (`planos.js`) con los resultados de la tarea 044, siguiendo las figuras de M1
(OPS/CEPIS/02.61). Fuente: `codex/fuentes/galerias-filtrantes-cepis-2002.md`, §10.

Reglas de lámina del usuario:
- Vista 3D.
- Planta.
- Al menos dos cortes, longitudinal y transversal.
- Altura de muros claramente acotada.
- Grosores de línea según ISO 128: 0.18 / 0.35 / 0.70 mm.
- Sin nota de «preliminar».

## Contenido de la lámina
1. **Planta** (esquemática; M1 no trae planta tipo, rotúlala «esquema»):
   - Eje del dren con su longitud Ldis y la flecha de pendiente.
   - Cámaras de inspección en sus progresivas, cuadrados de 1.20 m, con su número.
   - Pozo colector al final.
   - Ancho de la zanja y franja de la geomembrana (2·ancho).
   - Flecha del flujo subterráneo, perpendicular al dren.
   - Rótulo «distancia ≥ 15 m a fuentes de contaminación».
   - Líneas de corte A-A (longitudinal) y B-B (transversal).
2. **Corte A-A, perfil longitudinal** (fig. 9.1 y 9.5):
   - Terreno, nivel estático, nivel de estiaje y nivel dinámico.
   - Clave y fondo del dren con su pendiente S.
   - Fondo de la zanja.
   - Cámaras y pozo colector con su profundidad acotada.
   - Fuste de 0.50 m sobre el terreno.
   - Fondo de 0.60 m bajo el dren.
   - Estrato impermeable si H está definido.
   - Cotas de s, Hd y H.
3. **Corte B-B, transversal** (fig. 9.3 y 9.6):
   - Zanja de ancho mínimo, con el tubo de diámetro D.
   - Tres capas del forro con espesor y granulometría rotulados.
   - Material seleccionado y relleno hasta 0.30 m bajo el terreno.
   - Sello de arcilla de 0.30 m.
   - Geomembrana de ancho 2·zanja y camellón de 0.10 m.
   - Nivel estático y carga mínima de 0.30 m sobre el dren, acotada.
4. **Detalle del dren** (fig. 9.2):
   - Tramo de tubo con los agujeros de Ø 10 mm en tresbolillo.
   - Rotular el área abierta (%) y los agujeros por metro.
5. **Detalle de cámara de inspección y pozo colector** (fig. 9.7 y 9.8):
   - Corte con tapa de 0.60 m, escalines si la profundidad pasa de 1.50 m y fondo arenero de 0.60 m.
   - **Altura de pared acotada.**
   - Válvula en el pozo.
6. **Vista 3D** (`vista3d.js`, `escenaDatos` común; respeta el giro de 100° de la tarea 042):
   - Zanja con la sección del forro, tubo, cámaras como prismas y pozo.
   - Terreno cortado para ver el interior.
7. **Cuadro de resultados:** caso de acuífero, q, Q, Ldis, D, V, Ve, A, capas y cámaras.

## Pantalla (`src/ui/pantallas/Tomas.js`)
La tarea 044 dejó en `herramientas.js` estas piezas, que la pantalla todavía no usa:
- `TIPOS_CAPTACION`
- `DIAMETROS_MINIMOS_GALERIA`
- `camposGaleria(d)`

Para que el usuario las vea, en la galería:
- Muestra el selector «Tipo de captación».
- Muestra solo los campos del caso elegido.
- Muestra los opcionales: S, n, Dmin, Ve, NEestiaje, anchoZanja y D85acuifero.
- Muestra los resultados de conducto, orificios, forro, zanja, cámaras y pozo.
- Reutiliza los componentes de `piezas.js`. No crees componentes nuevos si ya existe uno equivalente.

En la lámina de prueba de `validar_dxf.py`, agrega un caso `TomaGaleriaCepis` con el Ej. 3 `superior` (K = 0.0005,
H = 15, s = 2, r = 0.1, i = 0.112, Lgaleria = 100, NEestiaje = 1.5), además del caso existente.

## Pruebas
- `planos.test.js`:
  - La lámina de galería tiene las capas y textos de: planta, A-A, B-B, detalle de dren, detalle de cámara, 3D.
  - Las cotas de 0.30 (carga mínima), 0.60 (arenero) y la altura de pared están presentes.
- `vista3d.test.js`: la escena de la galería no tiene NaN y tiene el número de cámaras + 1 prismas (las cámaras y el
  pozo).
- `validar_dxf.py`: la galería pasa la auditoría; mira el PNG. No se permiten textos encimados ni vistas fuera del
  marco.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Cambiar cálculos (son de la tarea 044).
- Entibado (fig. 10.1 ilegible).
- No agregar dependencias.
