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
3. **Sin control de grosores.** Todas las capas tienen `lineweight` por defecto (−3) y no hay CTB. Al plotear, la obra, el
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
3. **Grosores de línea diferenciados según la normativa de dibujo técnico** (pedido expreso del usuario). Se usa la serie
   ISO 128 (0.13 · 0.18 · 0.25 · 0.35 · 0.50 · 0.70 · 1.0 mm). Para dibujo de construcción se usan tres grosores en proporción
   **fina : gruesa : extragruesa = 1 : 2 : 4** (ISO 128-23, citado de fuentes secundarias). Grupo adoptado para A3:
   **0.18 / 0.35 / 0.70 mm**. El texto se rige por ISO 3098, con trazo = h/10.

   | Grosor | mm | Qué se dibuja | Capa DXF |
   |---|---|---|---|
   | Extragruesa | 0.70 | contorno de la obra **cortada** por el plano de corte (muros, solera, losa, azud y pozas en los cortes A–A, B–B…); borde de la lámina | `C-CANL-SECT` (nueva) |
   | Gruesa | 0.35 | contorno de la obra **vista** no cortada (planta, elevaciones, aristas detrás del corte); **corona de muro**; divisiones del cajetín | `C-CANL-REVS`, `C-ANNO-MURO` (nueva) |
   | Fina | 0.18 | superficie del agua y niveles; terreno; cotas y líneas de cota; líneas de referencia; ejes (`CENTER`); ocultas (`HIDDEN`); línea de energía y de tirante crítico (`DASHED`); líneas de corte en planta | `C-CANL-AGUA`, `C-TOPO-EXST`, `C-ANNO-DIMS` |
   | Muy fina | 0.13 | achurados y rellenos; juntas; marcos de viewport (sin plotear) | `C-CANL-HTCH`, `C-CANL-JNTA`, `C-ANNO-ISOM`, `VIEWPORTS` |
   | Texto | h/10 | 2.0 mm → 0.18; 2.5 mm → 0.25; 3.5 mm → 0.35 | `C-ANNO-TEXT`, `C-ANNO-TTLB` |

   Hay que aplicarlo en dos lugares:
   - **DXF:** `lineweight` por capa en la plantilla (`tools/plantilla_dxf.py`, regenerando `plantillaLamina.js`). Las
     entidades quedan en `BYLAYER`. El layout imprime con espesores (`plot_flags`).
   - **HTML/PDF:** los mismos grosores, con `stroke-width` en mm de papel, para que el PDF y el DXF impriman igual.

   Para eso, `planos.js` distingue en cada vista lo **cortado** de lo **visto**: cada trazo de obra lleva `corte: true` o
   `false`, y el corte va en `C-CANL-SECT`. En la planta nada es cortado, salvo los muros si se dibujan en corte horizontal.
   En los cortes transversales y longitudinales, los muros, la solera y la obra que toca el plano de corte son cortados.

   Las alturas de muro son el dato principal del plano, así que:
   - la corona de muro va en gruesa, en `C-ANNO-MURO`;
   - el muro cortado va en extragruesa;
   - la cota `H muro` va en `C-ANNO-MURO`, con texto en negrita.

   Pon en una nota de la lámina: `Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm)`. Las fuentes de esta
   tabla son secundarias: no cites la cláusula de ISO 128-23 en la lámina.
4. **Tipos de línea reales.** Reemplaza `segmentosTrazo` en el DXF por entidades con `linetype`:
   - `CENTER` para los ejes;
   - `DASHED` para la línea de energía, la superficie aireada, el tirante crítico y las líneas de corte;
   - `HIDDEN` para lo oculto.
   - Fija `$LTSCALE` y `$PSLTSCALE = 1` para que se vean bien en cada viewport.
   - En el HTML/PDF sigue siendo `stroke-dasharray`.
5. **Texto (ISO 3098, trazo h/10):** escalera fija de alturas en el papel:
   - 2.0 mm para el texto normal y las cotas;
   - 2.5 mm para los títulos de vista;
   - 3.5 mm para el título de la lámina;
   - nada por debajo de 2.0 mm.
   - Una sola fuente de texto más la negrita de la altura de muro.

## Pendiente de la 033 (corregir aquí)
- **Toma lateral (`TO-01`):** el título `PLANTA · RÍO ABREVIADO · Esc. …` se monta con el título `VENTANA Y TRANSICIÓN`.
  `L azud = 40.000 m` y los rótulos de la isométrica (`α = 77.41°`) tocan la planta. Con un viewport por vista, ningún
  título ni rótulo puede salir de su viewport.
- Agrega en `validar_dxf.py` una comprobación de que las cajas de texto de cada vista quedan dentro de su viewport.

## `tools/validar_dxf.py`
Agrega comprobaciones automáticas para los 28 casos:
- Hay un viewport por vista, y cada escala `height/view_height` cae en la lista normalizada (tolerancia 1e-6), salvo los
  marcados como `Sin escala`.
- Ninguna altura de texto en el papel es menor que 2.0 mm.
- Todas las capas usadas tienen el `lineweight` de la tabla del punto 3, y `VIEWPORTS` no se plotea.
- En cada corte hay entidades en `C-CANL-SECT` (0.70), y en cada planta no hay ninguna salvo los muros en corte.
- La corona de muro y la cota `H muro` están en `C-ANNO-MURO`.
- Hay al menos tres grosores distintos en cada lámina, y su proporción es 1:2:4.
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
