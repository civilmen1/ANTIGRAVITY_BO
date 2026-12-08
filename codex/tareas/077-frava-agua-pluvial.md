# 077 · FRAVA Agua: drenaje pluvial (método racional, IDF con ajuste climático opcional, colectores y sumideros)
Agente: codex
Archivos: apps/frava-agua/src/calc/pluvial.js (nuevo), apps/frava-agua/src/calc/sumideros.js (nuevo), apps/frava-agua/src/draw/memoriaPluvial.js (nuevo), apps/frava-agua/src/draw/esquemasPluvial.js (nuevo), apps/frava-agua/src/ui/pantallas/Pluvial.js (nuevo), apps/frava-agua/src/ui/pantallas/Sumidero.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/pluvial.test.js (nuevo), apps/frava-agua/test/sumideros.test.js (nuevo), apps/frava-agua/src/draw/laminaColector.js, apps/frava-agua/src/draw/perfilComun.js, apps/frava-agua/src/draw/laminaCamara.js (nuevo), apps/frava-agua/src/ui/pantallas/Sanitario.js, apps/frava-agua/test/laminaColector.test.js, apps/frava-agua/test/laminaCamara.test.js (nuevo)
Depende de: 076 (integrada).

Pruebas: `codex/tareas/077.pruebas.sh`

## 0. Correcciones de la 076 encontradas por Claude al revisar (hazlas primero: pluvial reutiliza esta lámina)

El `.inp` de SWMM es correcto: lo corrí con swmm-toolkit 5.2 y el error de continuidad es ≈ 0 %. La lámina de aducción no se rompió con `perfilComun.js`.

La lámina del colector (`tools/salida/colector_caidas_AS-01.png`, `colector_largo_AS-02.png`) no es entregable. Tiene cinco defectos:

1. **La guitarra no está alineada con el perfil.**
   - Hoy las columnas van equiespaciadas (`paso = (DERECHA − divisor)/n`). Cada columna debe estar en la abscisa real de su cámara, igual que en `laminaAduccion.js`, con la misma escala horizontal del perfil.
   - En AS-02 la cámara C6 está en x≈280 en el perfil y en x≈318 en la guitarra.
   - La columna «T5 (cont.)» va en el borde izquierdo de la hoja (abscisa de inicio), no como una cámara más.
   - Prueba: para cada cámara de cada hoja, |x_guitarra − x_perfil| < 0,5 mm.
2. **Rótulos con líneas de referencia diagonales.** Es el mismo defecto que se corrigió en la 072.
   - El nombre de la cámara va directamente sobre ella, con una línea de referencia vertical desde la tapa.
   - Si dos rótulos se tocan, se escalonan en altura, como en aducción.
   - Prueba: todas las líneas de referencia tienen Δx = 0.
3. **Falta el eje de cotas y la grilla.** Agrega lo mismo que tiene la lámina de aducción:
   - eje vertical de cotas con valores redondos;
   - líneas de grilla horizontales y verticales en las progresivas redondas;
   - rótulos de progresiva bajo el perfil.
   - Reutiliza el código de `laminaAduccion.js`/`perfilComun.js`: si el trazado de la grilla está en `laminaAduccion.js`, muévelo a `perfilComun.js` y úsalo desde las dos láminas. No lo copies.
4. **El perfil queda flotando en el tercio superior y separado de la guitarra.**
   - La ventana de cotas debe ocupar todo el alto entre `TECHO` y la guitarra, igual que en aducción.
   - La escala vertical se elige para llenar ese alto, con exageración ≤ 20×.
5. **Falta la lámina de la cámara de inspección.** Regla del usuario: toda estructura lleva planta, al menos 2 cortes, 3D y altura de muros, con grosores ISO 128.
   - Crea `src/draw/laminaCamara.js` (código CI-01), con el mismo formato que la lámina de la CRP en `planosAgua.js`. Reutiliza sus funciones; no las copies. Contenido:
     - planta con boca de 0,60 m y cámara de 1,20 m de diámetro interior;
     - corte A-A en el eje del colector, con entrada, salida, canaleta y caída si existe;
     - corte B-B transversal;
     - 3D de `vista3dCamara.js`;
     - cuadro con profundidad, diámetros y cotas de fondo;
     - notas con cita NB 688:2007, 2.5.8 y el Reglamento de elementos de inspección, y el rótulo «NB 688 reglamento 2007; verificar contra NB 688:2023».
   - La cámara dibujada es la más profunda de la red, o la que se elija en la pantalla.
   - Agrega el entregable «Lámina cámara» en `Sanitario.js`.
   - Agrega casos a `tools/casos_agua.js` (con caída y sin caída) para que `validar_dxf_agua.py` los audite.
   - Prueba (`test/laminaCamara.test.js`): el SVG contiene «PLANTA», «CORTE A-A», «CORTE B-B» y «3D»; las cotas de fondo coinciden con `calcularSanitario`.

No cambies `sanitario.js`, `colector.js` ni `swmm.js`.

## Fuente y rótulo

- La fuente es `codex/fuentes/saneamiento-agua-alcantarillado.md` §4: NB 688:2007 cap. 4 y 6, Reglamento de cunetas
  y sumideros, y Reglamento técnico de diseño de sistemas de drenaje pluvial urbano, MMAyA 2010.
- Rótulo: «NB 688 reglamento 2007 / Reglamento drenaje pluvial 2010; verificar contra NB 688:2023».
- **Discrepancias ya resueltas en la fuente, que se respetan:**
  - **Tensión tractiva y pendientes mínimas:** usa 1,5 Pa y la Tabla 4.5 del Reglamento de Drenaje (p. 141), no la
    Tabla 4.9 de la NB 688. La NB 688 repite allí la del sanitario, calculada con 1 Pa.
  - **Velocidad máxima:** 5,0 m/s. No existe el límite de 8 m/s.
  - **Kirpich:** viene del Reglamento de Drenaje 2010, 3.8.8 b), y no de la NB 688.

## 1. Caudal (`calc/pluvial.js`)

**Método y límites de área:**

- `racional({ C, i, A })`: Q = C·i·A/360, con Q en m³/s, i en mm/h y A en ha. Equivale a Q = 0,278·C·i·A con A en
  km².
- **Límites del método** (NB 688, Tabla 4.1):
  - A < 50 ha: racional;
  - de 50 a 500 ha: aviso de que corresponde el racional modificado (no implementado en esta tarea) y factor de
    reducción por área de la Tabla 4.3;
  - más de 500 ha: error, con otro método.

**Coeficiente de escorrentía:**

- `Cponderado([{ area, C }])`.
- Selector de superficies con los rangos de la NB 688 Tablas 4.4 y 4.5, y del Reglamento de Drenaje Tablas 3.9 y
  3.10, transcritos de la fuente.
- La Tabla 4.5 de la NB 688 da el hormigón en 0,40–0,50, que parece bajo. Muéstralo así impreso, junto al
  0,80–0,95 del Reglamento de Drenaje, y que el usuario elija.

**Intensidad:**

- `IDF`: las 8 ecuaciones de la NB 688, 4.4.5, transcritas exactas, con su rango de validez.
  - Avisos si f o t caen fuera del rango.
  - Modo «ecuación propia», I = c·f^m/t^n, para otras estaciones; el Reglamento de Drenaje, Anexo E, tiene más.
- **Ajuste por cambio climático:**
  - Campo «factor de mayoración de la intensidad por cambio climático», por defecto **1,00 (sin ajuste)**.
  - Lleva una nota fija: «La NB 688:2007 y el Reglamento de drenaje 2010 no fijan un factor por cambio climático».
  - Opciones de referencia, rotuladas como internacionales y no bolivianas:
    - Environment Agency (Inglaterra) 2016: +20 % central y +40 % upper end, horizonte 2080;
    - Dinamarca SVK Skrift 30: 1,2 para T = 2, 1,3 para T = 10 y 1,4 para T = 100.
  - Con un factor distinto de 1, la memoria cita la referencia elegida.
  - El valor numérico de cada opción sale de la fuente §6.3, con su nivel de confianza «fragmento». No lo cambies.

**Período de retorno:**

- Tabla 4.2, con mínimo, aceptable y recomendado.
- Aviso si el Tr adoptado es menor que el mínimo para el tipo de tramo; el Reglamento de Drenaje pide «igual o
  mayor».

**Tiempo de concentración:**

- tc = te + tt; tt = L/(60·V).
- te por FAA, Kerby (Tabla 4.6) o SCS (Tabla 4.7). Kirpich con la reducción opcional del 40 % urbano.
- Límites:
  - te ≥ 5 min;
  - tc en cámaras de arranque de 10 a 20 min (NB 688, p. 77). Si sale fuera, se recorta y se avisa.
- Iteración del tt con la velocidad del tramo hasta ± 10 %.

## 2. Red de colectores pluviales (en `pluvial.js`)

**Entrada:**

- Mismo formato de cámaras y tramos que la 075.
- Cada tramo suma `area_ha` y `C` propios: área tributaria directa.
- Reutiliza las funciones de `colector.js` y de la red sanitaria. **No copies:** si hace falta parametrizar τ, la
  tabla de pendientes o el diámetro mínimo, hazlo en `colector.js` o `sanitario.js` (agrégalos a tus archivos). Las
  pruebas de la 075 deben seguir pasando.

**Criterios pluviales:**

- n según el material (Tabla 4.8);
- diámetro mínimo de 200 mm (150 mm justificado en tramos iniciales);
- τ ≥ 1,5 Pa, con Qp/Qll = 0,10;
- v ≤ 5,0 m/s;
- recubrimiento de 1,00 m;
- profundidad máxima de 6,00 m;
- caída máxima en cámara de 2,5 m.

**Acumulación:** el tc en cada cámara es el mayor de los caminos que llegan; la intensidad se recalcula con ese tc,
y A·C se acumula.

**Sistema combinado:** si el usuario indica el caudal sanitario del tramo y supera el 5 % del pluvial, se suman
(NB 688, cap. 5).

## 3. Cunetas y sumideros (`calc/sumideros.js`)

- **Izzard:** Qo = 0,375·I^(1/2)·(z/n)·y^(8/3), con z = 1/pendiente transversal y Qadm = F·Qo.
  - Valores de la Tabla 2 del Reglamento: altura máxima del agua en el cordón de 0,13 m y velocidad de 0,75 a
    3,0 m/s.
- **Tipo de sumidero según la pendiente:**
  - ventana con I ≤ 5 %;
  - combinado con 5–10 %;
  - reja con I ≥ 10 %.
- **Capacidad:**
  - ventana en pendiente por Hsiung-Li;
  - en punto bajo, como vertedero u orificio, con las fórmulas de la fuente;
  - coeficientes de seguridad de la Tabla 4.
- **Espaciamiento:**
  - Tabla 3 según la pendiente;
  - 50 m como máximo en calles de más de 20 m;
  - la capacidad exige espaciamiento = Qadm/(C·i·ancho por metro). Se adopta el menor.
- **Conexión:** D ≥ 200 mm, pendiente > 2 % y L ≤ 15 m.

## 4. Pantallas y salidas

- **Menú:**
  - `pluvial`, «Drenaje pluvial», «Método racional, curvas IDF, tiempo de concentración y colectores (NB 688)»;
  - `sumidero`, «Cunetas y sumideros», «Capacidad de cuneta (Izzard), tipo y espaciamiento de sumideros».
  - Grupo «Drenaje pluvial», con su ícono.
- **`PanelDiseno`:**
  - pluvial: Planta, Perfil y una vista «Curva IDF» (I contra t para el Tr elegido, con y sin factor climático);
  - sumidero: Sección de cuneta, 3D del sumidero y Planta con el espaciamiento.
  - Usa las primitivas 3D de canal.
- **Láminas:** pluvial reutiliza `laminaColector` de la 076 (perfil con guitarra) y sumidero usa A3 con 3D, planta y
  2 cortes, con DXF. Agrega casos a `validar_dxf_agua.py`.
- **`BotonOptimizar`:**
  - mueve C dentro del rango de la superficie elegida, los diámetros impuestos y el ancho de la ventana;
  - nunca mueve el área, la topografía, el Tr mínimo ni el factor climático.
- **Memorias:** fórmulas, tablas, observaciones, trazabilidad legible y firmas. Formato es-BO, sin «preliminar».

## 5. Pruebas

1. **IDF La Paz**, t = 10 min y f = 2 años con la ecuación para f ≤ 5:
   - I = 113,362·2^0,6655/10^0,8371, calculado a mano;
   - con factor 1,2, I sale multiplicado.
2. **Santa Cruz**, t = 15 y f = 5: I = 393,70·5^0,3556/15^0,7016.
3. **Racional:**
   - C = 0,6, i = 100 mm/h y A = 2 ha dan Q = 0,3333 m³/s;
   - A = 60 ha da aviso;
   - A = 600 ha da error.
4. **Kirpich:** L = 0,8 km y S = 0,05 dan tc = 3,989·0,8^0,77·0,05^−0,385; con urbano, ×0,6.
5. **Pendiente mínima pluvial:** reproduce la Tabla 4.5 del Reglamento de Drenaje para D = 0,20, 0,50 y 1,00, con
   ±0,02 ‰ (el valor de 1,5 Pa sale de Smín = 1,1964·D⁻¹).
6. **Red de 4 cámaras:**
   - el tc crece aguas abajo;
   - la intensidad decrece;
   - τ ≥ 1,5 Pa;
   - v ≤ 5.
7. **Izzard:** caso a mano y elección del tipo de sumidero por pendiente (3 casos).
8. **Rótulo y textos:** el rótulo y la nota «no fijan un factor por cambio climático» están presentes; no aparece
   «preliminar».

## Fuera de alcance

- Racional modificado e hidrograma unitario: solo el aviso.
- Detención y retención.
- Agregar dependencias npm.
