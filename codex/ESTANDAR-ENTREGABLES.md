# Estándar de entregables FRAVA: 3D, presentación y conexión con otros paquetes

Memoria permanente del proyecto. Lo pidió el usuario: «recuerda el formato de 3D, la forma de presentar y la
conexión con otros paquetes». **Toda app nueva y toda tarea que genere memorias, láminas o exportaciones lo cumple.**
Cada regla cita la tarea donde se decidió y verificó. Si una regla cambia, se cambia aquí primero, con la tarea que la
cambia.

## 1. Entrega por app

- Cada app sale en **APK Android** (`.github/workflows/frava-<app>-apk.yml`), en **Expo Go**
  (`frava-<app>-expo-go.yml`) y en **versión web** en `https://apps.frava.tech/<app>/` (tarea 088).
- La web se arma con `web/construir.sh`, tiene una tarjeta en la portada y la comprueba `web/validar_web.js`.
- El código de cálculo común vive en `apps/frava-canal/src/` y se importa por ruta relativa. No se copia (`codex/ROLES.md`).
- Unidades SI, punto decimal, coordenadas UTM reales (ESTE = X, NORTE = Y).

## 2. Memoria de cálculo (HTML → PDF)

Contrato verificado por `tools/validar_memorias_*.py` (tareas 086 y 090):

1. La primera sección (`<h2>`) es **«Datos de entrada»**: la tabla tal como se ingresó y la tabla
   «Datos generales» con `Dato | Valor | Unidad | Origen`. «Origen» dice «Ingresado» o «Por defecto · <cita>».
2. Le siguen los resultados con rótulos fijos y decimales fijos por magnitud, las **Verificaciones**
   (cumple / no cumple, con el límite y su fuente) y las **Observaciones** (cada aviso del cálculo aparece aquí).
3. Si existe un Cuadro 1 oficial (NB 688, Reglamento pluvial 2010), sus columnas se respetan en el mismo orden
   (`codex/fuentes/memorias-entrada-salida.md`).
4. Hay citas de la fuente en el texto: documento, edición, ecuación o tabla, y página. Por ejemplo,
   FHWA-HIF-12-026 Ec. A.1 o NB 688 p. 29. No se inventa normativa boliviana. Si un criterio es del proyectista,
   se dice así (p. ej. el multiplicador climático, citando HEC-17 2.ª ed.).
5. La sección «Control del documento» lleva el código del documento (`FA-`, `FC-`, `FV-`…), `Rev. n`, un cuadro de
   firmas y el **historial de revisiones** completo (tarea 035).
6. Al pie va `FRAVA <App> v<versión>`. **Nunca** aparece la palabra «preliminar».
7. Si hay sensibilidad o desempeño (p. ej. Q/Qd = 0.5 … 1.5), va en una tabla aparte (`class="desempeno"`).

8. **Una sola base** (`documentoHtml` en `apps/frava-canal/src/draw/controlDocumento.js`): numera las secciones y pone el resumen, el control
   y «Página n de m». Una memoria nueva no arma su propia página. Lo comprueba `web/validar_documentos.js` (tareas 146 y 147).
9. **Resumen** en la primera página: veredicto, comprobación que rige con su uso, y de 2 a 6 datos que irían al plano (hasta dos decimales).
   Rige una comprobación de resistencia, estabilidad, servicio o hidráulica; las medidas mínimas de detalle solo si no cumplen.
   Con algún «Aviso» o «No verificado» dice «Con observaciones».
10. **Verificaciones** en tabla `Comprobación | Calculado | Límite | Estado | Uso`. Calculado y límite van en la misma magnitud y con unidad.
11. Punto decimal y miles sin separador en todo el documento, también en gráficos y observaciones.
12. **Dos decimales como máximo.** Lo pidió el usuario: «todo cálculo con dos decimales máximo». Rige en memorias, láminas, gráficos, mapas, pantallas y planillas:
    - Un valor distinto de cero y menor de 0.1 lleva **dos cifras significativas** (n = 0.014, cuantía 0.0018): con dos decimales se leería 0.01 o 0.00.
    - Los datos salen como los escribió el proyectista (0.125 m) y las constantes, como en la fuente (0.375, 9.80665). No son resultados.
    - Se redondea solo al escribir. El cálculo conserva todas las cifras y la memoria lo dice.
    - Si el redondeo iguala un «No cumple» con su límite, se redondea hacia el lado que falla: 1.496 frente a 1.5 se escribe 1.49.
    - Los archivos de intercambio (DXF, LandXML, SWMM, INP, planillas de WaterCAD y SewerCAD, Plant 3D) conservan su precisión.
    Lo comprueban `web/decimales.js` y `web/desarrollo.js` (tarea 195).

### Desarrollo numérico

Después de «Método y ecuaciones» va «Desarrollo numérico»: cada resultado con su ecuación, la sustitución con números y el
valor con unidad, en el orden del cálculo y por la rama que usó el programa. Todo valor de «Verificaciones» sale de un paso o es un
dato de entrada. Lo que se obtiene por iteración se comprueba reemplazándolo en su ecuación. Lo revisa `web/desarrollo.js`.
13. **Cuantías siempre revisadas.** Lo pidió el usuario: «revisar las cuantías siempre y la separación de barras en cm». Cada refuerzo de hormigón armado
    lleva en Verificaciones su cuantía colocada, la mínima y, si la norma la limita, la máxima, en %, con el artículo. La colocada y su límite usan la misma
    área (`b·d` o `b·h`, la que use la norma) y la memoria dice cuál. Si el máximo de flexión sale de la deformación εt, la fila lo dice. Una cuantía fuera de
    límites hace que el diseño no cumpla y avisa qué cambiar. Se compara con el valor completo, no con el redondeado.
14. **Separación de barras en cm.** Barras, estribos, espirales, pasadores y sus límites: `Ø10 c/27 cm`. Rige en pantalla (también al ingresar el dato),
    memoria, lámina, DXF, planilla y CSV (`Separacion_cm`). El diámetro, el recubrimiento y las cotas de sección siguen en mm. El cálculo interno y los
    diseños guardados no cambian de unidad: se convierte al mostrar y al leer el campo.

## 3. Láminas (PDF y DXF iguales)

Reglas de las tareas 034 y 035 y de la skill `mejora-planos-dxf`:

- **Formato.** DXF **R2010** (`AC1024`), `audit()` sin errores, A3 horizontal de 420 × 297 mm con márgenes de 10 mm.
- **Modelo y escalas.**
  - Modelo a **tamaño real (1 unidad = 1 m)**, con un viewport por vista y `view_height = alto_mm × escala / 1000`.
  - Las escalas son normalizadas: 1:1 · 1:2 · 1:5 · 1:10 · 1:20 · 1:25 · 1:50 · 1:75 · 1:100 · 1:125 · 1:200 ·
    1:250 · 1:500 · 1:750 · 1:1000 · 1:1250 · 1:2000 · 1:2500 · 1:5000 · 1:10000 · 1:20000.
  - Un perfil con exageración vertical lo declara en el título del viewport: `Ordenadas exageradas ×k`.
- **Grosores ISO 128.** Hay tres grosores, en proporción 1:2:4:
  - **0.70** para la obra cortada;
  - **0.35** para la obra vista y el cajetín;
  - **0.18** para el agua, el terreno, las cotas, los ejes y el texto de 2.5 mm;
  - **0.13** para achurados, juntas y viewports, que no se plotean.
  - Lleva la nota «Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm)».
- **Tipos de línea y texto.** Se usan los tipos de línea reales `CENTER`, `DASHED` y `HIDDEN`, no trazos simulados.
  El texto sigue ISO 3098 y usa las alturas **2.5, 3.5, 5, 7 y 10 mm** en el papel.
- **Capas.** Van con nombres NCS (`C-…`) y no hay nada en la capa 0.
- **Cajetín.** Es el bloque `CAJETIN_FRAVA` con atributos `LAMINA`, `FECHA`, `HOJA`, `REV` y `VERSION`:
  - muestra «HOJA n DE m» y `<código> · REV. n`;
  - el cuadro de revisiones tiene las 3 más recientes;
  - el código de lámina cabe en el cajetín (≤ 8 caracteres).
- **Contenido.**
  - Por obra: planta, corte(s), detalle y **vista 3D isométrica** («Sin escala»), más un cuadro de datos con los
    resultados de la memoria.
  - Sin «preliminar». Antes de entregar, se renderiza a PNG y se mira la lámina.
- **DWG.** No se genera nativo. Se convierte con ODA File Converter (`odafc`) si está instalado; si no, se
  entrega el DXF.

## 4. Formato 3D

| Uso | Formato | Dónde |
|---|---|---|
| Vista 3D en lámina y en pantalla | Proyección **isométrica** en SVG desde una escena de caras 3D (`apps/frava-canal/src/draw/vista3d.js`, giro −100° y elevación arctan(1/√2)). Se reutiliza; no se reescribe | PDF y DXF de cada obra |
| Tubería 3D para Plant 3D | **PCF**, un archivo por línea, con accesorios de geometría real: codo de radio largo R = 1.5·DN y c = R·tan(θ/2); tee con puertos a 1.0·DN; ningún tubo termina en un `CENTRE-POINT` (tareas 084 y 085) | `PLANTPCFTOPIPE` |
| Redes de tubería en Civil 3D | **LandXML 1.2** `PipeNetworks` (tarea 082) | Civil 3D › Insertar › LandXML |
| Obras lineales (alcantarillas, cunetas, perfiles) en Civil 3D | DXF georreferenciado en UTM más LandXML (perfil y alineamiento), a definir en cada tarea con la ayuda de Autodesk verificada | tarea 092 en adelante |

## 5. Conexión con otros paquetes

Todo sale del **resultado calculado** de la pantalla, en UTM, m, L/s y mm (tarea 082):

| Paquete | Archivo | Detalle |
|---|---|---|
| SewerCAD / StormCAD | `*-sewercad.xlsx` para ModelBuilder | hojas `Manholes`, `Outfalls`, `Conduits`, `Sanitary Loads` / `Catchments` y `Parametros`, que trae los pasos de importación en español |
| SewerGEMS / SWMM | `.inp` de SWMM (`draw/swmm.js`) | File › Import › SWMM |
| WaterCAD / EPANET | `*-watercad.xlsx` y `.inp` de EPANET (`draw/epanet.js`) | `Junctions`, `Reservoirs`, `Pipes`… |
| Civil 3D | LandXML 1.2 y DXF georreferenciado | ver § 4 |
| Plant 3D | P&ID esquemático en DXF, listas `Lines`, `Equipment` y `Valves` para el Data Manager (solo actualiza objetos existentes) y PCF | tareas 084 y 085 |
| Excel | plantilla descargable, copiar y pegar, importar xlsx o csv; si una red necesita más datos, se piden en la planilla | apps de agua y canal |
| Verificación cruzada | planilla de verificación con SewerCAD (tarea 083) | — |
| Planilla de aceros (hormigón armado) | `<id>-aceros.csv` en UTF-8, con la fila `Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg` y una fila `Total` | Barras rectas y estribos por su cara exterior, con acero de 7850 kg/m³. No incluye anclajes, empalmes ni ganchos: los agrega el calculista (tareas 101, 104, 107 y 110) |

Cada exportación tiene un validador independiente escrito por Claude (`tools/validar_*.py`), que Codex no modifica.

## 6. Vista previa y gráficas de diseño

Lo pidió el usuario: vista previa 3D, planta y perfil en todas las apps, y mapas de isovalores «siempre con los decimales» (tareas 170 en adelante), con dos como máximo (§2, punto 12).

- **Vista previa.** Toda obra con geometría muestra en pantalla `3D | Planta | Perfil | Mapa` con `PanelDiseno` (`apps/frava-canal/src/ui/panelEsquema.js`).
  Las vistas salen de las mismas funciones que dibujan la lámina: si cambia la lámina, cambia la vista. El 3D gira, se acerca y se restablece.
- **Mapa de isovalores.** Un solo módulo, `apps/frava-canal/src/draw/isovalores.js`. Cada app entrega los datos del mapa, no su dibujo.
  - Cada isolínea lleva su valor, con decimales fijos por magnitud: presión 1, esfuerzo 2, uso 2, porcentaje 2, longitud 2, velocidad 2, fuerza 1.
  - Escala de color de un solo tono, de claro a oscuro. Con valores positivos y negativos, dos tonos y gris neutro en cero. Nunca arcoíris.
  - Ejes con nombre y unidad, punto de diseño marcado con su valor, máximo y mínimo rotulados. La isolínea límite (p. ej. uso = 1.00) va más gruesa y en ocre.
  - Donde el cálculo no es válido, el mapa queda en blanco y la leyenda lo dice. No se interpola sobre esa zona.
  - Los valores salen del cálculo de la app evaluado en la malla. Un mapa no introduce criterios nuevos; si usa otra teoría, cita la fuente.
- **Memoria.** La sección «Gráficas de diseño» lleva los mapas y curvas de la obra. Cada figura tiene título, unidades, qué datos quedan fijos y una frase
  que dice cómo leerla. El valor en el punto de diseño es el mismo de «Resultados».

## 7. Criterio de decisión: costo de ciclo de vida

Lo pidió el usuario como «criterio a cumplir para todo diseño»:

> Para un mismo período de análisis, elegir la alternativa que cumpla el nivel de servicio exigido al menor costo total en valor presente.

Rige en todo diseño que elija entre alternativas, en cualquier disciplina. El método, sus páginas y el ejemplo de contraste están en
`codex/fuentes/costo-ciclo-vida.md`.

1. **Primero cumple, después cuesta.** Una alternativa que falla una comprobación de norma queda fuera antes de comparar costos.
   Ningún factor de seguridad ni requisito de durabilidad se reduce para abaratar.
2. **Comparación pareja.** Mismo nivel de servicio, mismo período de análisis, misma fecha de precios y misma tasa para todas.
   Se comparan al menos dos alternativas; si solo una cumple, la memoria lo dice.
3. **Costo total.** Inversión, mantenimiento, rehabilitaciones y reposición, menos el valor residual. Los costos del usuario van aparte.
4. **Datos con origen.** Los precios, las intervenciones con su año y la tasa los ingresa el proyectista con fuente y fecha. La app no trae precios
   ni tasas por omisión: si faltan, dice «Comparación económica no realizada» y el diseño técnico sigue siendo válido.
5. **Sensibilidad.** Como mínimo a la tasa de descuento. Si la alternativa elegida cambia dentro del intervalo revisado, la memoria lo avisa con la tasa
   a la que cambia.
6. **Memoria.** La sección «Comparación económica» lleva la tabla de alternativas (cumple, inversión, valor presente, costo anual), el flujo por año, el
   desarrollo numérico y la decisión en una frase.

Los otros temas de la lámina del usuario se cumplen en obra y en la contratación. Donde haya especificaciones o control de calidad, se incluyen: verificar
espesor y grado de compactación por capa, programar y presupuestar la conservación, vincular pagos a niveles de servicio verificables y aceptar alternativas
que demuestren un desempeño igual o superior.

La primera app que lo aplica es Pavimento, en «Comparación económica» (tarea 194). Se incorpora a las demás por tareas y con la misma forma. Mientras tanto,
las memorias de las otras apps no afirman que una solución sea la más económica.
