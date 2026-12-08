# 072 · FRAVA Agua: lámina del perfil de aducción con guitarra (A3, PDF y DXF) y vista 3D
Agente: codex
Archivos: apps/frava-agua/src/draw/laminaAduccion.js (nuevo), apps/frava-agua/src/draw/vista3dAduccion.js (nuevo), apps/frava-agua/src/ui/pantallas/Aduccion.js, apps/frava-agua/src/ui/menu.js, apps/frava-agua/test/laminaAduccion.test.js (nuevo), apps/frava-agua/tools/validar_dxf_agua.py (nuevo), apps/frava-agua/tools/casos_agua.js (nuevo), apps/frava-agua/src/draw/perfilAduccion.js, apps/frava-agua/src/draw/memoriaAduccion.js, apps/frava-agua/src/ui/pantallas/Poblacion.js, apps/frava-agua/App.js, apps/frava-agua/test/aduccion.test.js
Depende de: 071 (integrada).

Pruebas: `codex/tareas/072.pruebas.sh`

## Contexto

- **Lee antes de escribir código:**
  - `apps/frava-canal/src/draw/{laminaA3,dxfLamina,controlDocumento,perfilRemanso,vista3d}.js`;
  - el armado de la lámina de remanso en `apps/frava-canal/src/draw/planos.js` (busca `datosRemanso` o su
    equivalente), que ya dibuja un perfil a escalas H y V distintas;
  - `apps/frava-canal/tools/validar_dxf.py`;
  - el resultado de `calcularAduccion` de la tarea 071.
- **Reglas de lámina de este repo:**
  - grosores de línea ISO 128;
  - sin la palabra «preliminar»;
  - cajetín con hoja «N DE M»;
  - la escala se elige de `ESCALAS` y se rotula «H 1:x · V 1:y»;
  - todo el dibujo queda dentro de su ventana.
- **Nota del redactor:** el informe del repo propone para la lámina H 1:1000 / V 1:100 en A1. Aquí la hoja es A3,
  la de la plantilla existente. Las escalas se eligen para que cada hoja cubra un tramo legible, y eso se dice en
  la nota de la lámina.

## 1. Lámina del perfil (`src/draw/laminaAduccion.js`)

**Partición del perfil:**

- `particionar(r, { escalaH })` parte el perfil en hojas.
- Cada hoja cubre la longitud que entra en la ventana de dibujo a la escala H elegida, con un solape de 0 m.
- La escala H es la menor de `ESCALAS` ≥ 1:1000 tal que se necesiten ≤ 8 hojas.
- La escala V se elige para que el desnivel de la hoja ocupe la altura disponible sobre la guitarra. Exageración
  V/H entre 5 y 20; ríndela en la nota.

**`laminaAduccionHtml(r, meta)`** devuelve `{ html, hojas }`. El html trae todas las hojas, una por página, con salto
de página.

**`dxfAduccion(r, meta, hoja)`** devuelve una hoja por archivo (la plantilla DXF tiene un solo layout):

- usa `dxfLaminaComun` sin copiarla;
- el nombre se arma con `nombreDxf('aduccion', 'AD-0N', fecha)`.

**Contenido de cada hoja:**

1. **Perfil:**
   - terreno (línea continua fina);
   - eje de la tubería (línea gruesa);
   - línea piezométrica (trazo azul discontinuo) y línea de carga estática (trazo y punto);
   - cámaras rompe-presión: símbolo y rótulo «CRP-n · prog. · cota»;
   - válvulas de aire: «VA» y diámetro;
   - purgas: «VP» y diámetro;
   - captación y tanque en los extremos;
   - cuadrícula de cotas cada 10 o 20 m según la escala V;
   - marcas de progresiva cada 100 m: «0+100».
2. **Guitarra**, con estas filas:
   - Progresiva;
   - Cota de terreno;
   - Cota de tubería (clave o eje; dilo en el rótulo);
   - Cota piezométrica;
   - Presión dinámica (m.c.a.);
   - Presión estática (m.c.a.);
   - Tramo, con diámetro, material y clase;
   - Pendiente del tramo (%).
   - Valores en los puntos del perfil y en los puntos singulares (cámaras y válvulas).
   - Si dos rótulos chocan, se rotan 90° o se omite el que no es singular. Prueba que no haya solapes.
3. **Cuadro de tramos:** D, L, hf, v, clase y estática máxima. Notas con las citas de la NB 689 y del Reglamento.

## 2. Vista 3D (`src/draw/vista3dAduccion.js`)

- Usa las primitivas de `frava-canal/src/draw/vista3d.js` (`extruir`, `escenaDatos`, `cara`). No las copies.
- Escena:
  - franja de terreno a lo largo del perfil;
  - tubería como prisma de sección pequeña exagerada y rotulada;
  - captación y tanque como cajas;
  - cámaras rompe-presión como cajas pequeñas;
  - válvulas como marcas.
- La exageración vertical es la misma de la lámina y va rotulada.
- Debe aceptar `opciones` de giro, elevación y zoom como las vistas 3D de canal, para usarla en `PanelDiseno`.

## 3. Pantalla

- `Aduccion.js` agrega al panel la vista «3D» (primera) y deja «Perfil» y «Presiones».
- Agrega `BotonesPlano` con un selector de hoja (`Opciones` 1..N) para el DXF.
- `menu.js`: entregables `['Memoria', 'Perfil', 'DXF', '3D']`.

## 4. Validación de DXF

- `tools/validar_dxf_agua.py` sigue el patrón de `frava-canal/tools/validar_dxf.py`.
- Para 3 casos de `tools/casos_agua.js`, genera cada hoja y comprueba:
  - `doc.audit()` sin errores;
  - todas las vistas dentro de sus ventanas;
  - render a PNG en `tools/salida/`.
- Los 3 casos son:
  - corto: 600 m, sin cámaras;
  - largo: 4 km con 3 cámaras y altos y bajos;
  - uno de 2 diámetros.
- Agrega `tools/salida/` al `.gitignore` de FRAVA Agua.

## 5. Pruebas

- La partición cubre todo el perfil sin huecos: la suma de las longitudes de las hojas es igual a L.
- La escala H pertenece a `ESCALAS`, y el número de hojas es ≤ 8 para el caso largo.
- Ningún rótulo de la guitarra se solapa (cajas de texto estimadas).
- Todo dibujo cae dentro de su ventana.
- Cada CRP, VA y VP del resultado aparece rotulado en su hoja.
- El html no contiene «preliminar».
- El cajetín dice «HOJA n DE N».

## 6. Correcciones de la 071 encontradas por Claude al revisar

Caso de revisión: perfil de 4 km, Q = 4,5 l/s, PVC clase 9. Da 4 cámaras rompe-presión y 2 purgas, y el cálculo
está bien. Falla la presentación:

1. **Números con demasiados decimales y formato inglés** en la memoria y el SVG:
   - Hoy salen «0,9867626 m/s», «3.849,324», «55,56745», «0.0» y «4000.0».
   - Formato es-BO en todo: cotas y presiones con 2 decimales, v con 2, J con 5, hf con 2 y progresivas como
     «1+154,85».
   - Los ejes del perfil se rotulan con valores redondos: cotas cada 10, 20 o 50 m; progresivas cada 500 o 1 000 m.
   - Agrega una prueba que falle si aparece un número con más de 5 cifras decimales en la memoria.
2. **Rótulo de la exageración:** «Escala V = 4,676349 × H» pasa a «Exageración vertical ≈ 4,7×».
3. **Vista «Presiones»:**
   - eje X por progresiva (no por índice de punto) y eje Y con valores;
   - marca los puntos de cámara.
4. **Memoria, golpe de ariete sin espesor:** cuando no se da e, escribe «Celeridad no calculada: falta el espesor de
   la tubería e» y pon el campo e en la pantalla.
5. **Memoria, tabla de trazabilidad:**
   - Hoy la columna Dato muestra claves internas («hw», «dw», «piezo») y Valor y Unidad vacíos.
   - Usa nombres legibles («Pérdida por Hazen-Williams», etc.), con su valor y su unidad.
   - Elimina las filas del método no usado.
6. **Caudal por defecto desde Población** (observación de la revisión 071):
   - `Poblacion.js` publica su último resultado a través de `App.js`, en un estado compartido simple.
   - `Aduccion.js` precarga Q con Qmáx.d, o con Qmáx.h si el destino es la red, y lo dice: «de Población y caudales».
   - El usuario puede sobrescribirlo.

## Fuera de alcance

- Cambiar el cálculo de la 071.
- Cambiar los módulos compartidos de canal. Si hiciera falta, anótalo en el PR y no lo hagas.
- Agregar dependencias.
