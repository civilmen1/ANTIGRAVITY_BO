# 034 · DXF de calidad entregable: un viewport por vista, escalas normalizadas, plumillas y tipos de línea
Agente: codex
Archivos: apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/laminaA3.js, apps/frava-canal/src/draw/seccion.js, apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/dxf.test.js, apps/frava-canal/test/planos.test.js
Depende de: 033 (integrada). Toca los mismos archivos de dibujo que la 032 y la 033, así que va después de las dos.

Pruebas: `codex/tareas/034.pruebas.sh`

## Objetivo
El usuario pidió auditar todos los planos DXF con la skill `mejora-planos-dxf`. Claude auditó los 28 DXF de
`tools/validar_dxf.py`.

**Ya cumplen, y no hay que tocarlo:**
- R2010 (`AC1024`);
- `audit()` sin errores;
- layout A3 de 420 × 297 con márgenes de 10 mm;
- viewport con escala controlada;
- cajetín como bloque `CAJETIN_FRAVA` con 6 atributos;
- capas NCS sin nada en la capa 0;
- texto entre 2.0 y 3.0 mm en el papel;
- `odafc` de la zapata protegido con `try/except`.

**Falla esto:**
1. **Las vistas no están a tamaño real en el modelo.** Hay un solo viewport por lámina, y cada vista (planta, cortes, detalle)
   se reescala en el modelspace con el factor `k` de su escala. Si se mide en CAD una vista que no es la principal, la
   medida sale mal. La regla confirmada de la skill dice: geometría a escala real en el modelspace, vista colocada con
   `add_viewport()`.
2. **Escalas no normalizadas.** Aparecen viewports a 1:132, 1:66, 1:458, 1:6922, 1:13622, y vistas a 1:41, 1:97 o 1:134. La
   regla confirmada dice: la escala resultante cae en una escala normalizada.
3. **Sin control de plumillas.** Todas las capas tienen `lineweight` por defecto (−3) y no hay CTB. Al plotear, la obra, el
   agua, las cotas y el texto salen todos del mismo espesor.
4. **Tipos de línea simulados.** Los ejes, las líneas ocultas, la línea de energía y la superficie aireada se dibujan como
   polilíneas partidas a mano (`segmentosTrazo`). La plantilla ya trae `CENTER`, `DASHED` y `HIDDEN`, pero no se usan. En CAD
   no se pueden cambiar ni reescalar con `LTSCALE`.
5. **Texto de 1.95 mm** en las láminas del canal: por debajo del mínimo de 2.0 mm de la propia app.

## Qué implementar
1. **Un viewport por vista.**
   - Cada vista de la lámina (planta, corte A–A, cortes transversales, detalle, isométrica) va en su propio viewport en el
     paperspace. El viewport tiene el tamaño y la posición que hoy ocupa la vista en el HTML.
   - Su `view_height` se deriva de la escala de la vista: `view_height = alto_viewport_mm × escala / 1000`, con el modelo en
     metros.
   - En el modelspace, cada vista se dibuja **a tamaño real (1 unidad = 1 m)** en su propia región, separada de las demás
     (por ejemplo, en columna, con un hueco de 20 % entre vistas).
   - **Perfiles con exageración vertical:** son la única excepción. Las ordenadas se multiplican por `H/V` en el modelo, y el
     título del viewport y una nota dicen `Ordenadas exageradas ×k en el modelo`.
   - **Rótulos y cotas:** su altura en el modelo es `altura_mm × escala / 1000` de **su** vista, no de la principal.
   - **Isométrica (sin escala):** va en su propio viewport. En el modelo se dibuja en una región aparte con un factor
     cualquiera, rotulado `Sin escala`.
   - **Marcos de los viewports:** van en la capa `VIEWPORTS`, que **no se plotea** (`plot = 0`).
   - **Paperspace:** solo el borde, el cajetín, el cuadro y las notas.
2. **Escalas normalizadas.** Toda escala, de lámina, de vista, H o V, se elige de
   `1:1, 1:2, 1:5, 1:10, 1:20, 1:25, 1:50, 1:75, 1:100, 1:125, 1:200, 1:250, 1:500, 1:750, 1:1000, 1:1250, 1:2000,
   1:2500, 1:5000, 1:10000, 1:20000`.
   - Se toma la menor que haga entrar la vista en su zona.
   - Usa `ESCALAS` y `elegirEscala` de `laminaA3.js`: si les falta algún valor, agrégalo ahí y no dupliques la lista.
   - El HTML y el DXF muestran la misma escala.
3. **Plumillas por `lineweight` de capa**, en la plantilla (`tools/plantilla_dxf.py`, regenerando `plantillaLamina.js`) y
   en las capas nuevas:

   | Capa | lineweight |
   |---|---|
   | `C-CANL-REVS` (obra) | 0.50 mm |
   | `C-CANL-AGUA` | 0.25 mm |
   | `C-TOPO-EXST` | 0.18 mm |
   | `C-ANNO-DIMS` | 0.18 mm |
   | `C-ANNO-TEXT` | 0.25 mm |
   | `C-ANNO-TTLB` | 0.35 mm |
   | `C-ANNO-ISOM` | 0.18 mm |
   | `C-CANL-HTCH`, `C-CANL-JNTA` | 0.13 mm |
   | `VIEWPORTS` | 0.13 mm, sin plotear |

   - Para que el espesor se vea, el layout debe imprimir con espesores (`plot_flags`).
   - Agrega una capa **`C-ANNO-MURO`** a 0.50 mm para la corona de muro y la cota `H muro`, que es el dato principal pedido
     por el usuario.
   - Estos espesores son un **criterio de trabajo** (US National CAD Standard, sin verificación adversarial): ponlo en una
     nota de la memoria técnica del repositorio (`apps/frava-canal/tools/README` o un comentario en
     `plantilla_dxf.py`), no en la lámina.
4. **Tipos de línea reales.** Reemplaza `segmentosTrazo` en el DXF por entidades con `linetype`:
   - `CENTER` para los ejes;
   - `DASHED` para la línea de energía, la superficie aireada, el tirante crítico y las líneas de corte;
   - `HIDDEN` para lo oculto.
   - Fija `$LTSCALE` y `$PSLTSCALE = 1` para que se vean bien en cada viewport.
   - En el HTML/PDF sigue siendo `stroke-dasharray`.
5. **Texto:** escalera fija de alturas en el papel:
   - 2.0 mm para el texto normal y las cotas;
   - 2.5 mm para los títulos de vista;
   - 3.5 mm para el título de la lámina;
   - nada por debajo de 2.0 mm.
   - Una sola fuente de texto más la negrita de la altura de muro.

## `tools/validar_dxf.py`
Agrega comprobaciones automáticas para los 28 casos:
- Hay un viewport por vista, y cada escala `height/view_height` cae en la lista normalizada (tolerancia 1e-6), salvo los
  marcados como `Sin escala`.
- Ninguna altura de texto en el papel es menor que 2.0 mm.
- Todas las capas usadas tienen `lineweight` mayor que 0, y `VIEWPORTS` no se plotea.
- Hay al menos una entidad con `linetype` `CENTER` o `DASHED` en las láminas que tienen ejes o línea de energía.
- **Medición real:** en la planta y en un corte transversal de cada lámina, la distancia en el modelo entre los extremos de
  la cota `b` es igual a `b` (tolerancia 1 mm).
- Renderiza los **layouts de papel** (no el modelspace) a PNG y **míralos**: cada viewport debe mostrar su vista completa,
  sin recortes.

## Pruebas (`test/dxf.test.js`, `test/planos.test.js`)
- Para cada lámina, el DXF tiene tantos VIEWPORT (además del de papel) como vistas tiene el HTML.
- Las escalas de los rótulos `Esc. 1:x` del HTML pertenecen a la lista normalizada.
- No queda ninguna llamada a `segmentosTrazo` en la ruta del DXF.

Las pruebas existentes pasan. Las que fijan la disposición o las escalas anteriores pueden adaptarse solo en lo que cambió.
Dilo en el mensaje final.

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
- `src/calc/`, `vista3d.js`, `src/ui/` y las memorias.
- DWG nativo: la app entrega DXF; `odafc` queda solo en la zapata.
- Nombres de capa con código de estado NCS (`-N`, `-E`): no se cambian sin el pliego del contratante.
- No agregar dependencias.
