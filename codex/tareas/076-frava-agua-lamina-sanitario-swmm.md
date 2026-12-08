# 076 · FRAVA Agua: lámina del colector sanitario con guitarra, DXF, archivo SWMM y 3D de cámara de inspección
Agente: codex
Archivos: apps/frava-agua/src/draw/laminaColector.js (nuevo), apps/frava-agua/src/draw/swmm.js (nuevo), apps/frava-agua/src/draw/vista3dCamara.js (nuevo), apps/frava-agua/src/ui/pantallas/Sanitario.js, apps/frava-agua/src/ui/menu.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/laminaColector.test.js (nuevo), apps/frava-agua/test/swmm.test.js (nuevo), apps/frava-agua/src/draw/documentoAgua.js (nuevo), apps/frava-agua/src/draw/memoriaSanitario.js, apps/frava-agua/src/draw/memoriaRed.js, apps/frava-agua/src/draw/memoriaTanque.js, apps/frava-agua/src/draw/memoriaRompePresion.js, apps/frava-agua/src/draw/memoriaAduccion.js, apps/frava-agua/src/draw/memoriaPoblacion.js, apps/frava-agua/test/documentoAgua.test.js (nuevo)
Depende de: 075 (integrada).

Pruebas: `codex/tareas/076.pruebas.sh`

## Contexto

- Reutiliza el armado de láminas de perfil de la 072 (`laminaAduccion.js`): partición en hojas, guitarra y
  escalas.
  - **Si una función de la 072 sirve igual, impórtala; no la copies.**
  - Si hay que generalizarla, mueve la parte común a `src/draw/perfilComun.js` (nuevo; agrégalo a tus archivos) y
    haz que la 072 la use. Las pruebas de la 072 deben seguir pasando.
- Rótulo obligatorio: «NB 688 reglamento 2007; verificar contra NB 688:2023».
- Fuente: §3 de `codex/fuentes/saneamiento-agua-alcantarillado.md`.

## 1. Lámina del colector (`laminaColector.js`)

**Contenido:**

- Perfil longitudinal del camino más largo hasta la descarga.
  - Si el usuario elige otro colector en la pantalla (selector de cámara de inicio), se dibuja ese.
- **Dibujo:**
  - terreno;
  - clave y fondo del tubo (dos líneas);
  - cámaras como rectángulos verticales hasta el terreno, con su número;
  - caídas, con su tipo rotulado;
  - empalmes por cambio de diámetro.
- **Guitarra:**
  - cámara;
  - progresiva;
  - cota de terreno;
  - cota de fondo (llegada y salida, si difieren por caída);
  - profundidad;
  - L del tramo;
  - D (mm);
  - S (‰);
  - Q (l/s);
  - v (m/s);
  - y/D;
  - τ (Pa).
- Cuadro de cámaras con profundidad y tipo de caída.
- Notas con las citas de la NB 688.

**Escalas y salida:**

- H y V de `ESCALAS`, con la misma lógica de partición que la 072, y la exageración rotulada.
- Salen `laminaColectorHtml(r, meta)` → `{ html, hojas }` y `dxfColector(r, meta, hoja)`, este con `dxfLaminaComun`.

## 2. Exportar a SWMM 5.2 (`swmm.js`)

`redSwmmInp(r, meta)` arma el `.inp` del manual EPA/600/R-22/030.

**Secciones:**

- `[TITLE]`.
- `[OPTIONS]`:
  - `FLOW_UNITS LPS`;
  - `INFILTRATION HORTON`;
  - `FLOW_ROUTING DYNWAVE`;
  - `START_DATE`, `END_DATE` y pasos razonables;
  - `LINK_OFFSETS DEPTH`.
- `[JUNCTIONS]`: cámaras, con elevación de fondo y `MaxDepth` igual a la profundidad.
- `[OUTFALLS]`: la descarga, `FREE`.
- `[CONDUITS]`: tramos con su longitud, Manning 0,013 y offsets de entrada y salida por caídas.
- `[XSECTIONS]`: `CIRCULAR`, con el diámetro en m.
- `[INFLOWS]` o `[DWF]`: caudal de diseño QDT como `DWF FLOW` por cámara, según su contribución, en l/s.
- `[COORDINATES]`.
- `[END]`.

Sanea los ids (sin espacios, ≤ 31 caracteres).

**Prueba:**

- analizador mínimo: secciones presentes, conteos y unidades;
- si `pip install swmm-toolkit` o `pyswmm` está disponible, el script de pruebas corre SWMM real 1 hora con el
  caso y verifica que no haya errores de continuidad > 1 %;
- si no está disponible, lo omite con un aviso. No agregues dependencias npm.

## 3. 3D de la cámara de inspección (`vista3dCamara.js`)

**Geometría:**

- cilindro de diámetro interior de 1,20 m (NB 688, 2.5.8) aproximado por prismas;
- cono o losa reductora;
- boca de 0,60 m;
- tubos de entrada y salida con sus diámetros y cotas;
- caída si existe;
- canaleta de fondo.
- Profundidad de la cámara elegida en la pantalla.

**Requisitos:**

- Usa las primitivas de `frava-canal/src/draw/vista3d.js`.
- Acepta las `opciones` de giro, elevación y zoom.
- Va primera en el `PanelDiseno` de `Sanitario.js` («3D cámara»).

## 4. Pantalla y menú

- Agrega los botones de plano (PDF y DXF por hoja) y «Archivo SWMM (.inp)».
- Entregables `['Memoria', 'Planta', 'Perfil', 'DXF', 'SWMM', '3D']`.

## 5. Pruebas

- Partición sin huecos y ≤ 8 hojas en el caso largo, de 30 cámaras.
- Guitarra sin solapes.
- Cada cámara rotulada en su hoja.
- `validar_dxf_agua.py` con 2 casos nuevos.
- SWMM con sus secciones, conteos y offsets iguales a las caídas.
- 3D con cara de boca de 0,60 m y diámetro de 1,20 m (mide sobre la geometría).
- Sin «preliminar».
- Rótulo NB 688 presente.

## 6. Correcciones de la 075 encontradas por Claude al revisar: encabezado y numeración de las memorias

Revisé la memoria sanitaria renderizada con una red de 6 cámaras. La hidráulica es correcta:
- QMD = 9,1033 L/s; Harmon M = 3,0401; QDT = 30,458 L/s.
- Los coeficientes de Smín corresponden a q/Q de la Tabla 2.11.

El documento tiene defectos que vienen de usar directamente los helpers de `frava-canal/src/draw/controlDocumento.js`:

1. **Proyecto por defecto «Canal de riego».** `cabecera` usa ese valor cuando `meta.proyecto` está vacío.
2. **Programa «FRAVA Agua vs/v».** Sin `meta.version`, el helper escribe «s/v», y el `replaceAll` de «FRAVA Canal v» lo deja en «vs/v».
3. **Numeración incoherente.** Hay un `<h2>Trazabilidad</h2>` vacío seguido de «5. Trazabilidad de datos y criterios», y después «8. Control del documento». Las demás secciones no llevan número.
4. **«Observaciones» vacía** cuando no hay avisos.

Corrección, sin tocar `frava-canal` (lo usan otras apps):

- Crea `src/draw/documentoAgua.js`, que envuelve `cabecera`, `tablaTrazabilidad`, `cuadroFirmas` y `pie`. El envoltorio:
  - pone el proyecto por defecto según la obra: «Sistema de agua potable» en población, aducción, tanque, CRP y red; «Sistema de alcantarillado sanitario» en sanitario;
  - pone la versión por defecto: la `expo.version` de `apps/frava-agua/app.json`, leída con `require`;
  - cambia «FRAVA Canal» por «FRAVA Agua»;
  - numera todas las secciones `<h2>` de la memoria en orden 1, 2, 3… Elimina los números fijos que traen los helpers;
  - escribe «Sin observaciones.» cuando la lista está vacía.
- Usa el envoltorio en las seis memorias de agua: población, aducción, tanque, CRP, red y sanitario.
  - Quita los `replace`/`replaceAll` sueltos que hoy parchan cada memoria.
  - Quita el `<h2>Trazabilidad</h2>` duplicado.
- Prueba (`test/documentoAgua.test.js`): por cada una de las seis memorias, generada con `meta = {}`:
  - no contiene «Canal de riego», «vs/v», «s/v» ni «FRAVA Canal»;
  - los números de sus `<h2>` son 1, 2, 3… sin saltos ni repeticiones;
  - no tiene dos `<h2>` seguidos sin contenido entre ellos.

No cambies cálculos ni textos normativos.

## Fuera de alcance

- Cambiar el cálculo de la 075.
- Pluvial.
- Agregar dependencias npm.
