# Ficha de fuentes verificadas — Hormigón v2 (viga T, doble armadura, losa en una dirección, nervadas, zapatas sobre pilotes y combinadas)

Preparada a partir de los archivos de Google Drive del usuario (sólo lectura; no se modificó nada en Drive). Cada ítem indica **archivo + página del PDF**.
Las citas entre « » son literales; las fórmulas se reescriben en notación lineal sin cambiar coeficientes. Unidades SI (MPa, mm, N) salvo que se diga otra cosa.
Lo que no aparece en las fuentes se marca **«NO ENCONTRADO»**. Nada se completó de memoria; donde el redactor añade un dato que no viene de Drive lo dice
expresamente («no es fuente»). Complementa a `viga.md`, `losa.md` y `zapata.md` y no repite lo que ya está en ellas (se remite a su sección).

> **AVISO PRINCIPAL.** El libro de McCormac **no se pudo descargar** (12,8 MB; el conector de Drive rechaza archivos de más de 10 MB) y su lectura como
> texto sólo entrega las primeras 80 páginas del PDF (hasta la página 68 del libro, comienzo del cap. 3). Por eso **toda la parte B** (vigas T, doble
> armadura, losas en una dirección, zapatas combinadas, cabezales) queda **NO ENCONTRADO**: sólo se obtuvo el índice (§11). La parte A (NSR-10) está completa.

## 0. Fuentes usadas

| Abrev. | Archivo (Drive fileId) | Págs. | Naturaleza / edición / unidades |
|---|---|---|---|
| **NSR** | «3. Título C NSR-10 del Decreto 926.pdf» (1TlmeNCBjo3ZPO5rlXJN97ezzFyMLblpK) | 590 | NSR-10 Título C = ACI 318S-08 adaptado a Colombia. SI. Descargado completo (8,6 MB). |
| **McC** | «Diseño de concreto reforzado, 10ma Edición - Jack C. McCormac.pdf» (18w-vI7CyVTbdv4hZrkRzUw2xtCByl7xw) | 12,8 MB | 10.ª ed., ACI 318-14. Sólo 80 págs. leídas. |

Notas de lectura de **NSR**: página impresa «C-n» = página PDF n+12; se cita la **página PDF**. Columna izquierda = REGLAMENTO (obligatorio), derecha =
COMENTARIO (sin fuerza legal, NSR PDF p. 13). El texto se extrajo con `pdftotext -layout` y se leyó página por página.
Notas de lectura de **McC**: página del libro 68 = página PDF 80 aprox. (PDF ≈ libro + 12, deducido de los pies de página leídos; **no verificado** más allá).
Búsquedas en Drive por texto («McCormac», «vigas doblemente reforzadas», «zapatas combinadas», «cabezal de pilotes», «viga T»): no hay otro libro de hormigón.

## 1. Resistencia mínima del concreto estructural (NSR)

- **§C.1.1.1 (PDF p. 13):** «Para el concreto estructural, f'c no debe ser inferior a 17 MPa. No se establece un valor máximo para f'c salvo que se
  encuentre restringido por alguna disposición específica del Título C.»
- **§C.5.1.1 (PDF p. 79):** «Para concreto diseñado y construido de acuerdo con el Reglamento NSR-10, f'c no puede ser inferior a 17 MPa.»
- **§C.5.1.3 (PDF p. 79):** f'c se basa en ensayos a 28 días salvo que se especifique otra edad en planos o especificaciones.
- Concreto simple estructural, **§C.22.2.3 (PDF p. 422):** no menor que lo estipulado en C.1.1.1 (17 MPa) y los requisitos de durabilidad del Cap. C.4.
- Pilotes (sólo NSR, no ACI), **§C.15.11.5.4 y C.15.11.5.5 (PDF p. 308):** f'c mínimo antes de hincar = 21 MPa (prefabricado reforzado) y 28 MPa
  (prefabricado preesforzado). Tabla C.15.11-1 (pilotes vaciados en sitio): «Resistencia mínima del concreto, f'c 17.5 MPa» (resto de la tabla: §12.6).

## 2. Límites del espaciamiento del refuerzo — NSR §C.7.6 (PDF p. 107-108)

- **C.7.6.1:** «La distancia libre mínima entre barras paralelas de una capa debe ser db, pero no menor de 25 mm. Véase también C.3.3.2.»
- **C.7.6.2:** «Cuando el refuerzo paralelo se coloque en dos o más capas, las barras de las capas superiores deben colocarse exactamente sobre las de
  las capas inferiores, con una distancia libre entre capas no menor de 25 mm.»
- **C.7.6.3:** «En elementos a compresión reforzados con espirales o estribos, la distancia libre entre barras longitudinales no debe ser menor de
  1.5db, ni de 40 mm. Véase también C.3.3.2.»
- **C.7.6.4:** la limitación de distancia libre se aplica también entre un empalme por traslapo y los empalmes o barras adyacentes.
- **C.7.6.5:** «En muros y losas, exceptuando las losas nervadas, la separación del refuerzo principal por flexión no debe ser mayor de 3 veces el
  espesor del muro o de la losa, ni de 450 mm, excepto que en secciones críticas de losas en dos direcciones no debe exceder 2 veces el espesor de la
  losa (véase el Capítulo C.13). Cuando se trate de refuerzo de temperatura en losas la separación máxima no debe exceder 5 veces el espesor de la
  losa ni 450 mm (véase C.7.12).»
- **C.7.6.6 Paquetes de barras:**
  - C.7.6.6.1: máximo **4 barras** por paquete. C.7.6.6.2: los paquetes deben estar dentro de estribos.
  - C.7.6.6.3: en vigas, las barras mayores a No. 11 (1-3/8") ó 36M (36 mm) no deben agruparse en paquetes.
  - C.7.6.6.4: en flexión, cada barra de un paquete que termina dentro del vano se corta en lugares diferentes separados al menos **40·db**.
  - C.7.6.6.5: para espaciamiento y recubrimiento basados en db, el paquete se trata «como una sola barra de diámetro equivalente al que se deduzca
    del área total de las barras del paquete».
- C.7.6.7 (tendones y ductos de preesforzado, PDF p. 108): no transcrito (fuera del alcance de las apps).
- La referencia a C.3.3.2 (tamaño máximo del agregado frente a la separación libre) **no se leyó** → ver §12.7.

## 3. Recubrimientos — NSR §C.7.7.1 (PDF p. 108-109), concreto construido en sitio no preesforzado

Confirma lo ya anotado en `viga.md` línea 43. Texto: «A menos que en C.7.7.6 ó C.7.7.8 se exija un recubrimiento mayor de concreto, el recubrimiento
especificado para el refuerzo no debe ser menor que lo siguiente»:
```
condición;elemento / barras;recubrimiento_mm
(a) colocado contra el suelo y expuesto permanentemente a él;todos;75
(b) expuesto a suelo o a la intemperie;barras No.6 (20M) a No.18 (55M);50
(b) expuesto a suelo o a la intemperie;barras No.5 (16M), alambre MW200 ó MD200 (16 mm) y menores;40
(c) no expuesto ni en contacto con el suelo;losas, muros, viguetas: barras No.14 (45M) y No.18 (55M);40
(c) no expuesto ni en contacto con el suelo;losas, muros, viguetas: barras No.11 (36M) y menores;20
(c) no expuesto ni en contacto con el suelo;vigas, columnas: armadura principal, estribos, espirales;40
(c) no expuesto ni en contacto con el suelo;cáscaras y placas plegadas: barra No.6 (20M) y mayores;20
(c) no expuesto ni en contacto con el suelo;cáscaras y placas plegadas: barras No.5 (16M), MW200/MD200 y menores;13
```
Comentario CR7.7 (PDF p. 108): el recubrimiento se mide «hasta el borde exterior de los estribos o espirales, si el refuerzo transversal abraza las
barras principales; hasta la capa exterior de barras, si se emplea más de una capa sin estribos».

## 4. Coeficientes aproximados de momento y cortante (NSR)

**DIFERENCIA NSR-10 / ACI 318-08: en NSR-10 no existe el artículo C.8.3.3.** El Capítulo C.8.3 sólo tiene C.8.3.1 y C.8.3.2 (PDF p. 122). El comentario
CR8.3.1 (PDF p. 122) lo explica: «En la sección correspondiente 8.3 del Reglamento ACI 318 se presentan unos métodos aproximados que no se consideraron
apropiados en la redacción de la versión anterior del Reglamento colombiano NSR-98 y se limitó su uso únicamente a losas de entrepiso y se movieron al
Capítulo C.13 de losas. Para esta nueva versión del Reglamento NSR-10 se ha mantenido la misma filosofía de restringir su uso únicamente a losas de
entrepiso.» → Según NSR-10 los coeficientes **no son aplicables a vigas continuas**, sólo a losas en una dirección (macizas o aligeradas).

**§C.13.5.5 «Análisis aproximado para losas en una dirección» (PDF p. 270-271):**
- C.13.5.5.1: «Las losas que trabajan en una dirección, macizas o aligeradas, construidas monolíticamente con sus apoyos, pueden analizarse como
  losas continuas sobre apoyos simples, con luces iguales a las luces libres de la losa y despreciando el ancho de las vigas y su efecto torsional.»
- C.13.5.5.2: si la rigidez torsional de la viga de apoyo extrema o de los apoyos intermedios influye en los momentos de la vigueta, debe tomarse en
  cuenta; el análisis puede hacerse por los métodos del Cap. C.8 «o bien utilizar los valores aproximados de C.13.5.5.3».
- C.13.5.5.3, condiciones (todas): «(a) Haya dos o más vanos, (b) Los vanos son aproximadamente iguales, sin que el mayor de los vanos adyacentes
  exceda en más de 20 por ciento al menor, (c) Las cargas estén uniformemente distribuidas, (d) La carga viva no mayorada L no exceda en 3 veces la
  carga muerta no mayorada D, y (e) Los elementos sean prismáticos.» «Para el cálculo de los momentos negativos, ℓn se toma como el promedio de las
  luces libres de los vanos adyacentes.»
- Tabla de coeficientes (PDF p. 271): **ya transcrita en `losa.md` líneas 238-252** (1/11, 1/14, 1/16; 1/9, 1/10, 1/11, 1/12; 1/24, 1/16;
  cortante 1.15·wu·ℓn/2 y wu·ℓn/2). Releída y coincide. Precisión del texto para el coeficiente 1/12: «Losas con luces que no excedan de 3 m, y vigas en
  las cuales la relación entre la suma de las rigideces de las columnas y la rigidez de la viga exceda de 8 en cada extremo del vano».
- Redistribución: §C.8.4.1 (PDF p. 123) empieza «Excepto cuando se empleen valores aproximados de los momentos…» → **no se redistribuyen** los momentos
  obtenidos con estos coeficientes (lo repite el comentario, PDF p. 124).
- §C.8.4.1-C.8.4.2 (PDF p. 123), para análisis elástico: reducción de momentos ≤ 1000·εt por ciento, máximo 20 %, y sólo si εt ≥ 0.0075 en la sección.

## 5. Viguetas en losas nervadas — NSR §C.8.13 (PDF p. 130-132)

**DIFERENCIA NSR-10 / ACI 318-08 declarada por la propia norma.** Comentario CR8.13 (PDF p. 130): «Estas limitaciones dimensionales del Reglamento
NSR-10 se han ajustado a la práctica nacional y varían con respecto a las limitaciones homólogas del Reglamento ACI 318.» El texto de ACI 318-08 §8.13
**no está en Drive**, así que la comparación artículo por artículo queda NO ENCONTRADO (§12.8). Transcripción de NSR-10:

- **C.8.13.1:** «La losa nervada consiste en una combinación monolítica o prefabricada de viguetas regularmente espaciadas en una o dos direcciones, y
  una losa colocada en la parte superior que actúa también en una dirección o en dos direcciones ortogonales. La loseta puede ser parcialmente
  prefabricada, pero como mínimo una parte de su espesor debe ser vaciado en sitio.»
- **Segundo párrafo, numerado otra vez «C.8.13.1» en el PDF (errata de numeración del original, PDF p. 130-131):** «Los nervios principales y los
  nervios transversales o riostras, de losas nervadas en una dirección, no pueden tenerse en cuenta para efectos de rigidez ante fuerzas horizontales
  del sistema de resistencia sísmica. El elemento, paralelo a la viguetería, que enlaza las columnas, debe cumplir los requisitos para vigas dados en
  el Capítulo C.21 y su rigidez puede tenerse en cuenta en el análisis ante cargas horizontales.»
- **C.8.13.2 (ancho y altura del nervio):** «El ancho de las nervaduras no debe ser menor de 100 mm en su parte superior y su ancho promedio no puede
  ser menor de 80 mm; y debe tener una altura no mayor de 5 veces su ancho promedio.»
- **C.8.13.3 (separación, medida CENTRO A CENTRO, no libre):** «Para losas nervadas en una dirección, la separación máxima entre nervios, medida centro a
  centro, no puede ser mayor que 2.5 veces el espesor total de la losa, sin exceder 1.20 m. Para losas nervadas en dos direcciones, la separación máxima
  entre nervios, medida centro a centro, no puede ser mayor que 3.5 veces el espesor total de la losa, sin exceder 1.50 m.»
  - C.8.13.3.1: en una dirección «deben colocarse viguetas transversales de repartición con una separación libre máxima de 10 veces el espesor total de
    la losa, sin exceder 4.0 m».
  - C.8.13.3.2: esas viguetas transversales se diseñan a flexión y cortante para «transportar la carga total (muerta más viva) de cada nervio a los dos
    nervios adyacentes».
  - C.8.13.3.3: en los elementos donde se apoyen las viguetas de repartición se considera «una carga aferente equivalente al doble de la carga total que
    lleva un nervio típico principal».
- **C.8.13.4:** «Las losas nervadas que no cumplan con las limitaciones de C.8.13.1 a C.8.13.3, deben diseñarse como losas y vigas.»
- **C.8.13.5 (aligeramientos permanentes):** «Cuando se empleen aligeramientos fabricados con arcilla cocida u concreto que tengan una resistencia
  unitaria a la compresión por lo menos igual al f'c de las viguetas:»
  - C.8.13.5.1: se permite incluir la pared vertical del aligeramiento en contacto con la vigueta en los cálculos de resistencia al cortante y momento
    negativo. «Ninguna otra parte de los aligeramientos debe incluirse en los cálculos de resistencia.»
  - C.8.13.5.2 (espesor de la loseta): «La porción vaciada en sitio de la loseta superior debe tener al menos 45 mm de espesor, pero ésta no debe ser
    menor de 1/20 de la distancia libre entre los nervios. El espesor de la losa de concreto vaciada en sitio sobre aligeramientos permanentes de concreto,
    de arcilla cocida, o plaquetas prefabricadas, la parte vaciada en sitio del espesor mínimo de la loseta superior puede reducirse a 40 mm.» (sic)
  - C.8.13.5.3: en una dirección, refuerzo en la losa normal a las nervaduras según C.7.12 (retracción y temperatura; cuantías en `losa.md` línea 45).
- **C.8.13.6 (encofrados o aligeramientos removibles que no cumplan C.8.13.5):**
  - C.8.13.6.1: «El espesor de la losa no debe ser menor que 1/12 de la distancia libre entre las nervaduras, ni menor de 50 mm.»
  - C.8.13.6.2: refuerzo perpendicular a las viguetas el requerido por flexión, considerando concentraciones de carga, «pero no menor que el que se
    estipula en C.7.12».
- **C.8.13.7:** con ductos o tuberías embebidos (C.6.3), el espesor de la losa en cualquier punto ≥ altura total del ducto + 25 mm.
- **C.8.13.8 (cortante):** «En losas nervadas, puede considerarse que Vc es un 10 por ciento mayor que lo especificado en el Capítulo C.11.»
  Comentario CR8.13.8: se justifica por el buen comportamiento observado y por «la redistribución de las cargas vivas locales a los nervios adyacentes».
- Comentario CR8.13.3 (PDF p. 131): el límite de espaciamiento existe por la disposición que permite mayor cortante y **menor recubrimiento** en estos
  elementos repetitivos (viguetas: 20 mm, §3).
- **Integridad estructural, §C.7.13.2.1 (PDF p. 119):** «En la construcción con viguetas, como se define en C.8.13.1 a C.8.13.3, al menos una barra de la
  parte inferior debe ser continua o debe empalmarse por traslapo con un empalme por traslapo de tracción Clase B, o un empalme mecánico o soldado que
  cumpla con C.12.14.3, y en los apoyos no continuos debe ser anclado para desarrollar fy en la cara del apoyo usando un gancho estándar que cumpla con
  C.12.5 o una barra corrugada con cabeza que cumpla con C.12.6.»
- Ancho efectivo del ala: §C.8.12 en `viga.md` líneas 62-63. Adición leída ahora (PDF p. 130): **C.8.12.4**, viga T aislada: espesor del ala ≥ 1/2 del
  ancho del alma y ancho efectivo ≤ 4 veces el ancho del alma. **C.8.12.5**: si el refuerzo principal de la losa-ala es paralelo a la viga (excluyendo
  viguetas), refuerzo transversal superior diseñado con el ala en voladizo, espaciado ≤ 5 veces el espesor de la losa y ≤ 450 mm.

## 6. Acero mínimo con ala en tracción, distribución en alas y vigas de gran altura (NSR)

- **§C.10.5.2 (PDF p. 155):** «Para los elementos estáticamente determinados con el ala en tracción, As,min no debe ser menor que el valor dado por la
  ecuación (C.10-3) reemplazando bw por 2bw o el ancho del ala, el que sea menor.» (C.10-3): `As,min = 0.25·√f'c/fy·bw·d ≥ 1.4·bw·d/fy`.
  Comentario: el refuerzo necesario es «alrededor del doble» del de una sección rectangular; importa «particularmente para voladizos».
- **§C.10.5.3 (PDF p. 155):** C.10.5.1 y C.10.5.2 no se aplican si el As proporcionado es al menos un tercio superior al requerido por análisis.
- **§C.10.5.4 (PDF p. 156):** losas estructurales y zapatas de espesor uniforme: As,min = el de C.7.12.2.1; espaciamiento ≤ 3 veces el espesor y 450 mm.
- **§C.10.6.6 (PDF p. 157):** «Cuando las alas de las vigas T están en tracción, parte del refuerzo de tracción por flexión debe distribuirse sobre un
  ancho efectivo del ala como se define en C.8.12 o un ancho igual a 1/10 de la luz, el que sea menor. Si el ancho efectivo del ala excede de 1/10 de la
  luz, se debe colocar algún refuerzo longitudinal en las zonas más externas del ala.»
- **§C.10.6.7 (PDF p. 157-158):** si h de una viga o vigueta > 900 mm, refuerzo superficial longitudinal en ambas caras laterales dentro de h/2 desde la
  cara de tracción, con el espaciamiento s de C.10.6.4 (cc medido a la cara lateral).
- **§C.10.7.1 (PDF p. 158), vigas de gran altura:** «son elementos cargados en una cara y apoyados en la cara opuesta de manera que se pueden desarrollar
  puntales de compresión entre las cargas y los soportes, y tienen: (a) luz libre, ℓn, igual o menor a cuatro veces la altura total del elemento, o
  (b) regiones con cargas concentradas a menos de dos veces la altura del elemento medido desde la sección de apoyo.» Deben diseñarse con la
  distribución no lineal de deformaciones o con el Apéndice C-A (puntal-tensor); «Debe tenerse en cuenta el pandeo lateral». C.10.7.2: Vn según C.11.7.
  → Uso en la app: si `ℓn ≤ 4·h` avisar que la teoría de viga no aplica (la norma no da un método de flexión detallado, CR10.7, PDF p. 158).
- **§C.10.4.1 (PDF p. 155):** separación entre apoyos laterales de una viga ≤ 50 veces el menor ancho b del ala o cara de compresión.

## 7. Cálculo de deflexiones en una dirección — NSR §C.9.5.2.2 a C.9.5.2.6 (PDF p. 142-143)

- **C.9.5.2.2:** las deflexiones inmediatas se calculan con los métodos usuales de deflexiones elásticas «tomando en consideración los efectos de la
  fisuración y del refuerzo en la rigidez del elemento».
- **C.9.5.2.3:** con Ec de C.8.5.1 y el momento de inercia efectivo, sin tomarlo mayor que Ig:
```
Ie  = (Mcr/Ma)³·Ig + [1 − (Mcr/Ma)³]·Icr      (C.9-8)      Ie ≤ Ig
Mcr = fr·Ig/yt                                (C.9-9)
fr  = 0.62·λ·√f'c                             (C.9-10)     concreto de peso normal λ = 1
Ec  = 4700·√f'c   (densidad normal) ;  Ec = wc^1.5·0.043·√f'c  para wc entre 1440 y 2560 kg/m³      (C.8.5.1, PDF p. 124)
```
- **C.9.5.2.4 (tramos continuos):** «Para elementos continuos se permite tomar Ie como el promedio de los valores obtenidos de la ecuación (C.9-8) para
  las secciones críticas de momento positivo y negativo. Para elementos prismáticos, se permite tomar Ie como el valor obtenido de la ecuación (C.9-8) en
  el centro de la luz para tramos simples y continuos, y en el punto de apoyo para voladizos.»
  Comentario CR9.5.2.4: el reglamento «sugiere el promedio simple»; usar el centro del vano en prismáticos continuos es satisfactorio.
  La fórmula ponderada (0.70/0.15/0.15 u otra) **no aparece** en NSR-10 → §12.9.
- **C.9.5.2.5 (largo plazo):** la deflexión adicional por flujo plástico y retracción = deflexión inmediata por carga permanente × λΔ:
```
λΔ = ξ / (1 + 50·ρ')     (C.9-11)     ρ' en la mitad de la luz (tramos simples y continuos) y en el apoyo (voladizos)
ξ: 5 años o más = 2.0 ; 12 meses = 1.4 ; 6 meses = 1.2 ; 3 meses = 1.0
```
  Comentario CR9.5.2.5: la carga a considerar es «la carga permanente y la porción de la carga viva sostenida».
- **C.9.5.2.6:** la deflexión calculada no debe exceder los límites de la tabla C.9.5(b) (en `viga.md` línea 108). Comentario CR9.5.2.6: puede restarse
  la parte de la deflexión que ocurre antes de unir los elementos no estructurales.

## 8. Cortante en vigas (NSR) — ya está en `viga.md`

Comprobado con grep: `viga.md` líneas 78-88 ya contienen (C.11-3) `Vc = 0.17·λ·√f'c·bw·d` (§C.11.2.1.1), (C.11-4), (C.11-5), (C.11-15), el máximo
`Vs ≤ 0.66·√f'c·bw·d` (C.11.4.7.9), las separaciones de C.11.4.5.1 y C.11.4.5.3 y Av,mín (C.11-13). Releído §C.11.2.1.1 en PDF p. 181: coincide.
Única adición: **§C.11.2.1.3 (PDF p. 181):** con tracción axial significativa, Vc = 0 salvo análisis más detallado con C.11.2.2.3.
Para nervadas: Vc de (C.11-3) × 1.10 (§C.8.13.8, sección 5).

## 9. Zapatas sobre pilotes, cabezales y zapatas combinadas — NSR Cap. C.15 (PDF p. 299-309)

- **C.15.1.1 (PDF p. 299):** el capítulo se usa en zapatas aisladas «y, cuando sean aplicables, a zapatas combinadas, zapatas sobre pilotes, losas de
  cimentación, pilotes, cajones de cimentación (caissons), muros y estructuras de contención y vigas de amarre de la cimentación».
- **C.15.2.2 (PDF p. 299):** el área de la base «o el número y distribución de pilotes» se determina con fuerzas y momentos **no mayorados** y con la
  resistencia admisible del suelo o la capacidad admisible de los pilotes (mecánica de suelos).
- **C.15.2.3 (PDF p. 299):** «El cálculo de los momentos y esfuerzos de cortante para zapatas apoyadas sobre pilotes puede basarse en la suposición de
  que la reacción de cualquier pilote está concentrada en el centro del mismo.»
- **C.15.5.3 (PDF p. 301-302):** «Cuando la distancia entre el eje de cualquier pilote y el eje de la columna es mayor a dos veces la distancia entre la
  parte superior del cabezal de los pilotes y la parte superior del pilote, el cabezal de los pilotes debe cumplir con C.11.11 y C.15.5.4. Otros
  cabezales de pilotes deben cumplir ya sea con el Apéndice C-A, o ambos C.11.11, y C.15.5.4. Si se usa el Apéndice C-A, la resistencia a la compresión
  efectiva del concreto de los puntales, fce, debe determinarse usando C-A.3.2.2(b).»
- **C.15.5.4 (PDF p. 302):** cortante en cualquier sección de una zapata sobre pilotes:
  - C.15.5.4.1: la reacción **total** de todo pilote con su centro a `dpile/2` o más hacia **afuera** de la sección produce cortante en ella.
  - C.15.5.4.2: la reacción de todo pilote con su centro a `dpile/2` o más hacia **adentro** de la sección **no** produce cortante en ella.
  - C.15.5.4.3: posiciones intermedias → interpolación lineal entre el valor total (a dpile/2 hacia afuera) y cero (a dpile/2 hacia adentro).
  - En fórmula (reescritura del redactor): `fracción = clamp(0.5 + x/dpile, 0, 1)`, con x = distancia del centro del pilote a la sección, positiva afuera.
- Comentario CR15.5.1-CR15.5.2 (PDF p. 301): el cortante alrededor de pilotes individuales se revisa con C.11.11.1.2; si los perímetros se superponen,
  bo es la porción de la envolvente más pequeña de los perímetros individuales que realmente resiste el cortante (fig. CR15.5).
  CR15.5.3: los cabezales con pilotes en más de un plano pueden diseñarse con modelos puntal-tensor tridimensionales (Apéndice C-A).
  CR15.5.4: con pilotes dentro de d o d/2 del borde de la columna hay que considerar un límite superior de cortante junto a la columna (remite al CRSI).
- **C.15.7 (PDF p. 302):** «La altura de las zapatas sobre el refuerzo inferior no debe ser menor de 150 mm para zapatas apoyadas sobre el suelo, ni
  menor de 300 mm en el caso de zapatas apoyadas sobre pilotes.»
- **C.15.6 (PDF p. 302):** desarrollo del refuerzo según Cap. C.12; secciones críticas = las de C.15.4.2 y donde cambie la sección o el refuerzo.
- **C.15.10 Zapatas combinadas y losas de cimentación (PDF p. 305-306):**
  - C.15.10.1: las zapatas que soporten más de una columna, pedestal o muro «deben diseñarse para resistir las cargas mayoradas y las reacciones
    inducidas, de acuerdo con los requisitos de diseño apropiados de este Reglamento».
  - C.15.10.2: «El Método Directo de Diseño del Capítulo C.13 no debe utilizarse para el diseño de zapatas combinadas y losas de cimentación.»
  - C.15.10.3: la distribución del esfuerzo del terreno «debe estar de acuerdo con las propiedades del suelo y la estructura, y con principios
    establecidos de mecánica de suelos».
  - C.15.10.4: «El acero de refuerzo mínimo en losas de cimentación no preesforzadas debe cumplir con los requisitos de C.7.12.2 en cada dirección
    principal. El espaciamiento máximo no debe exceder 450 mm.»
  - La norma **no da procedimiento** de zapata combinada (resultante centrada, viga invertida): eso es de libro de texto → §12.4.
- **Artículos propios de NSR-10 (no homólogos de ACI 318-08, que termina el Cap. 15 en 15.10):**
  - **C.15.11 Pilotes y cajones (PDF p. 306-309).** C.15.11.2: el refuerzo longitudinal del pilote se ancla en la zapata o dado, como mínimo, la longitud
    de desarrollo en tracción sin reducción por refuerzo en exceso. C.15.11.3, esfuerzos axiales máximos sobre el pilote:
    `D + L ≤ 0.25·f'c·Ag` (C.15-2); `1.2D + 1.6L ≤ 0.35·f'c·Ag` (C.15-3); `D + L + 0.7E ≤ 0.33·f'c·Ag` (C.15-4);
    `1.2D + 1.0L + 1.0E ≤ 0.35·f'c·Ag` (C.15-5); tracción por sismo `−1.0D + E ≤ 0.9·fy·Ast` (C.15-6).
    C.15.11.5.3 y C.15.11.5.4: cuantía longitudinal mínima 0.01 (tubería rellena, en la parte superior; prefabricado reforzado, en toda la longitud).
  - **C.15.12 Muros de contención (PDF p. 309):** se diseñan con el Título C; empujes y parámetros los define el estudio geotécnico (Título H).
  - **C.15.13 Vigas de amarre (PDF p. 309):** fuerzas axiales de A.3.6.4.2; C.15.13.3.1: mayor dimensión ≥ luz/20 para DES (resto no transcrito).

## 10. Concreto simple estructural y losas sobre el terreno (NSR)

- **§C.1.1.7 (PDF p. 16):** «El Título C no rige para el diseño y construcción de losas sobre el terreno, a menos que la losa transmita cargas
  verticales o fuerzas laterales provenientes de otras partes de la estructura al suelo.» Comentario: remite a ACI 360 «Design of Slabs-on-Ground».
- Comentario CR10.5.4 (PDF p. 156): «las losas que se apoyan sobre el terreno no se consideran losas estructurales, a menos que transmitan cargas
  verticales de otras partes de la estructura al suelo»; las losas de cimentación sí deben cumplir el As,min de C.10.5.4.
- **§C.22.1.1 (PDF p. 421):** el Cap. C.22 da «los requisitos mínimos para el diseño y construcción de elementos de concreto simple estructural
  (vaciados en sitio o prefabricados)». C.22.1.3: rige, cuando sea aplicable, en arcos, estructuras subterráneas de servicios, muros de gravedad y
  muros de protección.
- **§C.22.2.1 (PDF p. 421-422):** su uso se limita a «(a) Elementos que están apoyados de manera continua sobre el suelo o que están apoyados sobre otros
  elementos estructurales capaces de proporcionarles un apoyo vertical continuo; (b) Elementos en los cuales el efecto de arco genera compresión bajo
  todas las condiciones de carga; (c) Muros y pedestales.» «No está permitido el uso de columnas de concreto simple estructural.»
- **§C.22.2.2:** no controla pilas y pilotes construidos en sitio y embebidos en el terreno. **§C.22.2.3:** f'c mínimo = el de C.1.1.1 (17 MPa), §1.
- §C.22.4 (PDF p. 423): diseño con relaciones esfuerzo-deformación lineales; no se asigna resistencia al acero presente (C.22.4.5); en concreto
  construido contra el suelo, h se toma **50 mm menor** que la dimensión real (C.22.4.7). Resistencias de C.22.5 y zapatas de C.22.7: no leídas (§12.7).
- En NSR-10 Título C **no hay** un artículo de diseño de losas sobre el terreno (espesor, juntas, k de subrasante): sólo la exclusión de C.1.1.7.

## 11. McCormac 10.ª ed. — sólo el índice (libro PDF no descargable)

Lo único legible de los capítulos pedidos es el índice (texto de las primeras 80 páginas). Páginas **del libro**; la página PDF se estima sumando 12
(sin verificar). El libro declara ACI 318-14 (prefacio) y usa unidades US con secciones «Ejemplo(s) con unidades SI» por capítulo.
```
cap;sección;título;página_libro;página_PDF_estimada
4;4.2;Diseño de vigas rectangulares;87;99
4;4.7;Losas en una dirección;102;114
4;4.8;Vigas en voladizo y vigas continuas;105;117
4;4.9;Ejemplo con unidades SI;106;118
5;5.1;Vigas T;115;127
5;5.2;Análisis de vigas T;117;129
5;5.3;Otros métodos para analizar vigas T;121;133
5;5.4;Diseño de vigas T;122;134
5;5.5;Diseño de vigas T para momentos negativos;128;140
5;5.6;Vigas L;130;142
5;5.7;Acero de compresión;130;142
5;5.8;Diseño de vigas doblemente reforzadas;135;147
5;5.9;Ejemplos con unidades SI;139;151
12;12.9;Zapatas rectangulares aisladas;370;382
12;12.10;Zapatas combinadas;373;385
12;12.11;Diseño de zapatas con asentamientos iguales;379;391
12;12.12;Zapatas sometidas a cargas axiales y momentos;381;393
12;12.15;Ejemplo con unidades SI;387;399
```
El índice del cap. 12 (secciones 12.1 a 12.16) **no tiene** ninguna sección de cabezales de pilotes ni de zapatas sobre pilotes; las palabras «pilote» y
«cabezal» no aparecen en las 80 páginas leídas. Lo ya extraído de los caps. 1-2 (análisis elástico, Mn de sección no rectangular) está en `viga.md`.

## 12. NO ENCONTRADO

1. **McCormac cap. 5, vigas T por resistencia (a > hf):** fórmulas y ejemplo resuelto. Motivo: archivo de 12,8 MB, descarga rechazada (> 10 MB).
2. **McCormac cap. 5, vigas doblemente armadas** (acero de compresión que fluye y que no fluye): fórmulas y ejemplo. Mismo motivo.
3. **McCormac cap. 4, losas en una dirección** (§4.7) y ejemplo SI (§4.9). Mismo motivo.
4. **McCormac cap. 12, zapatas combinadas rectangulares** (§12.10): procedimiento y ejemplo. Mismo motivo. NSR-10 sólo da las cláusulas de §9.
5. **Cabezales de pilotes en McCormac:** el índice no los incluye (§11); no se pudo confirmar leyendo el capítulo.
6. Tabla C.15.11-1 de NSR-10 completa (cuantías, número de barras, estribos de pilotes vaciados en sitio, PDF p. 308): la extracción de texto perdió las
   columnas; sólo se leyó «f'c 17.5 MPa», «cuantía longitudinal mínima 0.0025» y «pero no menos de 4 m», sin poder asignarlas a DMI/DMO/DES.
7. NSR §C.3.3.2 (tamaño máximo del agregado), §C.22.5 y §C.22.7 (resistencias y zapatas de concreto simple), Apéndice C-A (puntal-tensor): existen en
   el PDF pero no se leyeron en esta pasada (no pedidos o fuera de alcance).
8. Texto de **ACI 318-08 §8.3.3 y §8.13** para comparar con NSR-10: no está en Drive.
9. Ie ponderado para tramos continuos (p. ej. 0.70·Im + 0.15·(Ie1 + Ie2)): no figura en NSR-10; sólo el promedio simple o el valor del centro de la luz.
10. Ejemplos numéricos de regresión para cualquiera de los temas de esta ficha: **ninguno** proviene de Drive.

## 13. Advertencias

1. **Coeficientes aproximados sólo para losas (NSR-10).** Quien espere «ACI 8.3.3 para vigas continuas y losas» debe saber que NSR-10 suprimió ese
   artículo y lo dejó en C.13.5.5 restringido a losas en una dirección (CR8.3.1, PDF p. 122). Una app de **viga continua** no puede citar NSR-10 para
   esos coeficientes; una de **losa en una dirección o vigueta** sí. La tabla conserva una fila que menciona «vigas» (coeficiente 1/12), herencia del ACI.
2. **Nervadas: límites de NSR-10, no de ACI.** NSR-10 mide la separación **centro a centro** (≤ 2.5·h y 1.20 m en una dirección; ≤ 3.5·h y 1.50 m en
   dos), admite ancho promedio de 80 mm con 100 mm arriba, altura ≤ 5 veces el ancho promedio, loseta ≥ 45 mm y 1/20 de la luz libre (40 mm sobre
   aligeramiento permanente) y exige viguetas de repartición. El redactor recuerda, **sin fuente en Drive**, que ACI 318-08 §8.13 usa otros valores
   (ancho ≥ 100 mm, altura ≤ 3.5 veces el ancho mínimo, separación **libre** ≤ 750 mm, loseta ≥ 1/12 de la luz libre y 40 ó 50 mm): no programar esos
   números sin conseguir el texto de ACI o de NB 1225001. Si la app declara «ACI 318-08 según NSR-10» debe usar los de §5 y decirlo en la memoria.
3. **Numeración duplicada C.8.13.1** y redacción defectuosa de C.8.13.5.2 en el original (se transcribió tal cual, «sic»).
4. **Errata del original en C.15.4.4 (PDF p. 300-301):** remite a «15.4.4.1 y 15.4.4.2» y numera la ecuación «(15-1)» sin la «C.»; es la (C.15-1)
   `γs = 2/(β + 1)` ya recogida en `zapata.md`.
5. **Edición de norma.** Igual que en `viga.md`: todo lo marcado NSR es ACI 318-08 adaptado, no ACI 318-19 ni NB 1225001. McCormac 10.ª ed. sigue
   ACI 318-14: cuando se consiga, sus ejemplos pueden diferir de NSR-10 en φ, en la numeración y en detalles; hay que contrastarlos antes de usarlos como
   casos de regresión.
6. **f'c mínimo 17 MPa** es de NSR-10 §C.1.1.1 y §C.5.1.1; no se verificó en Drive qué exige NB 1225001.
7. **Páginas PDF de McCormac (§11) son estimadas** (libro + 12) a partir de un solo punto de referencia; confirmar al abrir el archivo.
8. Para tener la parte B hace falta que el usuario facilite el libro en un archivo de menos de 10 MB (p. ej. sólo los caps. 4, 5 y 12) o como texto.
