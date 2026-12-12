# 073 · FRAVA Agua: tanque de almacenamiento y cámara rompe-presión (NB 689 y Reglamento, 2004)
Agente: codex
Archivos: apps/frava-agua/src/calc/tanque.js (nuevo), apps/frava-agua/src/calc/rompePresion.js (nuevo), apps/frava-agua/src/draw/memoriaTanque.js (nuevo), apps/frava-agua/src/draw/memoriaRompePresion.js (nuevo), apps/frava-agua/src/draw/planosAgua.js (nuevo), apps/frava-agua/src/draw/vista3dAgua.js (nuevo), apps/frava-agua/src/ui/pantallas/Tanque.js (nuevo), apps/frava-agua/src/ui/pantallas/RompePresion.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/tanque.test.js (nuevo), apps/frava-agua/test/rompePresion.test.js (nuevo), apps/frava-agua/src/draw/laminaAduccion.js, apps/frava-agua/test/laminaAduccion.test.js
Depende de: 072 (integrada).

Pruebas: `codex/tareas/073.pruebas.sh`

## Fuente

`codex/fuentes/saneamiento-agua-alcantarillado.md`:

- §2.7, tanques (NB 689, cap. 8);
- §2.6, fila «Cámara rompe-presión» (Reglamento 6.1.2, pp. 171–172).

Cada criterio va con su cita. **Lo que la fuente marca como «no encontrado» no se inventa:**

- la relación altura/diámetro del tanque la elige el usuario;
- el desnivel de la cámara rompe-presión sale de la 071, por presión.

## 1. Tanque (`calc/tanque.js`)

**Entradas:**

- Qmáx.d (l/s), por defecto el de Población;
- tipo de alimentación: gravedad o bombeo;
- coeficiente de regulación C, en % y dentro del rango normativo:
  - gravedad de 15 a 30 %, por defecto 25;
  - bombeo de 15 a 25 %;
- t en días, ≥ 1;
- incendio: sí o no, con Qi (10, 16 o 32 l/s según la densidad, o el que traiga Población) y la duración de 2 a 4 h;
- reserva: horas, por defecto 4;
- forma: circular o rectangular;
- altura de agua H (m), elegida por el usuario. Por defecto 2,50 m, con la nota «la NB 689 no fija relación
  altura/diámetro; criterio del proyectista»;
- en rectangular, la relación L/B (por defecto 1,0);
- número de unidades, por defecto 2 si el volumen es > 50 m³ (NB 689, 8.7).

**Cálculo** (NB 689, 8.5):

- Vr = C·Qmáx.d·t, con Qmáx.d en m³/d.
- Vi = 3,6·Qi·t.
- Vre = 3,6·Qmáx.d·t_res.
- **Capacidad = el mayor** de los tres. Claude lo verificó en el texto oficial de la NB 689, 8.5, p. 62: «debe ser
  igual al volumen que resulte mayor de las siguientes consideraciones: a) regulación, b) contra incendios,
  c) reserva». Cítalo así en la memoria.
  - Agrega el aviso «el proyectista deberá justificar las consideraciones» (8.5).
  - 8.5.4 permite otros volúmenes con justificación técnico-económica: menciónalo.
- **Geometría por unidad:**
  - D = √(4V/(πH)), o bien B y L;
  - revancha ≥ 0,20 m, y altura total = H + revancha.
- **Tuberías:**
  - **entrada:** diseñada para Qmáx.d/(n − 1) cuando n > 1;
  - **rebose:** con Q = Cd·A·√(2gh), Cd = 0,60 y diámetro ≥ el de entrada. Halla el diámetro comercial
    (`DIAMETROS_PVC` de la 071) para Qmáx.d con la carga sobre el rebose que dé el usuario (por defecto 0,10 m);
  - **limpieza:** A0 = 2·S·√h/(Cd·T·√(2g)), con T ≤ 4 h y Cd = 0,60. Elige el diámetro comercial;
  - **salida:** a 1/3–1/2 D sobre el fondo, mínimo 0,10 m.
- **Verificaciones y avisos** (con cita):
  - cámara de limpieza si V > 50 m³;
  - pendiente del fondo ≥ 1 %;
  - inspección de 0,60 × 0,60 m;
  - escalera interior si la altura es > 1,2 m;
  - distancias al alcantarillado de 30 o 45 m, como recordatorio;
  - fondo ≥ 0,50 m sobre el nivel freático: si el usuario lo da, se verifica.
- **Diseño estructural de los muros y la losa:** fuera de alcance. Pon un aviso fijo «diseño estructural no
  incluido».

## 2. Cámara rompe-presión (`calc/rompePresion.js`)

**Entradas:**

- Q (l/s);
- tiempo de retención de 5 a 10 min, por defecto 5;
- altura útil del agua, elegida por el usuario: por defecto 0,60 m, como criterio del proyectista;
- ancho B, por defecto igual al largo de la segunda cámara;
- diámetros de las tuberías de entrada y salida (por defecto, los de la aducción).

**Cálculo** (Reglamento 6.1.2):

- volumen = Q·t;
- dos cámaras interconectadas por un vertedero sumergido;
- la primera cámara ocupa 2/3 de la longitud total;
- carga sobre el vertedero por Francis, citada desde canal: `apps/frava-canal/src/calc/aforos.js` ya la tiene, así
  que reutilízala;
- tapa de inspección de 0,60 × 0,60 m (NB 689, 5.4.4, como en vertientes; indica la analogía);
- rebose y limpieza con el mismo criterio que en el tanque.

## 3. Pantallas, planos y 3D

**Menú:**

- `tanque`: «Tanque de almacenamiento», «Volúmenes de regulación, incendio y reserva, dimensiones y tuberías
  (NB 689)».
- `rompePresion`: «Cámara rompe-presión», «Dimensiona la cámara con vertedero sumergido (Reglamento NB 689)».
- Las dos con entregables `['Memoria', 'Plano A3', 'DXF', '3D']` y su ícono.

**Pantallas:**

- `PanelDiseno` con las vistas 3D, Planta y Corte.
- Cada lámina A3 lleva 3D, planta, al menos 2 cortes (A-A y B-B), la altura de los muros rotulada, cotas, tuberías y
  notas con citas.
- `src/draw/planosAgua.js` usa `laminaA3Html` y `dxfLaminaComun` de canal. `vista3dAgua.js` usa las primitivas de
  `vista3d.js` de canal.
- Grosores de línea ISO 128.
- `BotonOptimizar` mueve solo C, H, L/B, el tiempo de retención y la altura útil. Nunca mueve los caudales.
- Memorias con trazabilidad y firmas, sin «preliminar».
- Agrega 2 casos por obra a `tools/casos_agua.js`; `validar_dxf_agua.py` debe pasarlos.

## 4. Pruebas

1. **Tanque:**
   - Qmáx.d = 16,66186 l/s; gravedad; C = 25 %; t = 1 d.
   - Vr = 0,25·1 439,58 = 359,895 m³.
   - Reserva de 4 h: 3,6·16,66186·4 = 239,93 m³.
   - Sin incendio: capacidad de 359,895 m³ según la regla «el mayor».
   - Con 2 unidades y H = 2,5: D = √(4·179,95/(π·2,5)) = 9,573 m.
2. **Incendio:** Qi = 16, 2 h da Vi = 115,2 m³.
3. **Errores:** C = 35 % con gravedad; T de limpieza de 5 h; H ≤ 0.
4. **Cámara rompe-presión:** Q = 2 l/s y 5 min dan V = 0,6 m³. La primera cámara mide 2/3 de L.
5. **Láminas:**
   - contienen «A-A», «B-B» y «3D»;
   - pasan `validar_dxf_agua.py`;
   - no llevan «preliminar».

## 5. Corrección de la 072 encontrada por Claude al revisar

Hoja `largo_AD-02` del perfil de aducción:

- **Rótulos de cámaras y válvulas:** las líneas guía (naranjas) cruzan el dibujo en diagonal desde la parte alta hasta
  el punto. Usa líneas guía **verticales** y cortas, con el rótulo justo encima del punto y desplazado solo si choca
  con otro, rotando 90° si hace falta.
- **Guitarra:** «0+520,00» y «0+600,00» casi se tocan en la fila de progresivas. Aplica la misma regla de no
  solape que en las otras filas y pruébalo.

## Fuera de alcance

- Diseño estructural.
- Tanque elevado.
- Bombeo.
- Agregar dependencias.
