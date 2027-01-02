# Fuentes: diseño de agua potable por gravedad y alcantarillado sanitario y pluvial (Bolivia y referentes)

Fecha de la revisión: 2026-12-08. Esta versión **reemplaza** a la anterior, hecha solo con fragmentos de búsqueda.
Los valores de Bolivia (secciones 1 a 4) se copiaron del texto de los PDF oficiales descargados de
`https://www.anesapa.org/data/files/<nombre>.pdf`. Los referentes vecinos (sección 6) siguen sin verificar.

## Cómo leer este archivo

- **Confianza**: "verificado en texto oficial" = leído en el PDF completo, con numeral y página. Las fórmulas con
  radicales o exponentes se revisaron además en la imagen de la página. "fragmento" = sale de un resultado de
  búsqueda o de una copia no oficial; no programar sin verificar. "no encontrado" = se buscó en el texto completo y
  no está.
- **Página** = número impreso en el pie de la página, no el del visor de PDF. Equivalencias usadas:
  NB 689 norma: impresa = PDF − 1. Reglamento NB 689 vol. 1: impresa ≈ PDF − 2. NB 688.pdf: norma impresa = PDF − 15;
  reglamentos (mismo archivo) impresa = PDF − 130. RegDrenaje-Ago2010: impresa = PDF − 2.
- Abreviaturas de documentos:
  - **NB 689** = NB 689:2004 norma (NB689AguaPotableNORMA.pdf).
  - **Reg. 689** = Reglamento técnico de diseño para sistemas de agua potable, vol. 1 (NB689AguaPotableREGLAMvol01.pdf).
  - **NB 688** = NB 688:2007 norma; **Reg. 688** = reglamentos técnicos de abril de 2007 en el mismo PDF (NB688.pdf).
  - **Reg. Drenaje** = Reglamento técnico de diseño de sistemas de drenaje pluvial urbano, MMAyA, agosto de 2010
    (RegDrenaje-Ago2010.pdf; escaneado: el texto se obtuvo por OCR y se cotejó con la imagen).
- Las citas van entre comillas, copiadas del texto (≤ 25 palabras). Las erratas del original se dejan como están y se
  marcan con *(sic)*.
- Unidades: las de la norma. 1 m.c.a. ≈ 9,81 kPa. l/s = L/s.

## 0. Ediciones

| Documento | Edición | Estado | Qué usar en la app |
|---|---|---|---|
| NB 689 "Instalaciones de agua – Diseño para sistemas de agua potable" | Segunda revisión, 2004 (IBNORCA) | **Vigente.** No se encontró revisión posterior | Etiqueta "NB 689:2004" |
| Reglamentos técnicos NB 689, vols. 1 y 2 | 2004 | Van con la NB 689:2004 | Etiqueta "Reglamento NB 689 (2004)" |
| NB 688 "Diseño de sistemas de alcantarillado sanitario y pluvial" + reglamentos técnicos | Tercera revisión, abril de 2007 | **Es la base disponible**, pero la reemplaza la NB 688:2023 | Etiqueta obligatoria: **"NB 688 reglamento 2007; verificar contra NB 688:2023"** |
| NB 688:2023 "Diseño de sistemas de recolección y evacuación de aguas residuales y pluviales" | Cuarta revisión (IBNORCA), vigente desde el 2024-01-18; "anula y reemplaza a la NB 688:2007" | **Vigente. No se tiene su texto** (se vende en IBNORCA) | Ningún valor de este archivo viene de ella |
| Reglamento técnico de diseño de sistemas de drenaje pluvial urbano | Agosto de 2010 (R.M. de mayo de 2010; complementa a la NB 688-07) | Estado frente a la NB 688:2023 desconocido | Etiqueta "Reglamento drenaje pluvial 2010; verificar contra NB 688:2023" |

Fichas: NB 689:2004 https://www.ibnorca.org/tienda/catalogo/detalle-norma/nb-689:2004-nid=2356-12 ;
NB 688:2023 https://www.ibnorca.org/tienda/catalogo/detalle-norma/nb/nb-688:2023-nid=3860 ;
primer borrador NB 688 (jul. 2023): https://abiscochabamba.com/wp-content/uploads/2023/07/VF_Primer_Borrador_NB688_Ver2023_Socializacion-2.pdf

---

## 1. Contradicciones del archivo anterior, resueltas

| Tema | Antes | Lo que dice el texto oficial |
|---|---|---|
| Presión estática máxima en la red | 50 vs 70 m.c.a. | **Las dos cifras están en el texto, con alcances distintos.** NB 689, 9.5.5, p. 75: "La presión estática máxima en la red no debe ser superior a los 70 m.c.a." Reg. 689, 2.9 (5), p. 290 repite 70 m.c.a.; y 2.9 (6), p. 290: "La presión estática máxima permitida en tuberías de distribución será de 50 m.c.a." Con tolerancia (7), p. 291: hasta 10 % del área con estática ≤ 60 m.c.a. y hasta 5 % con ≤ 70 m.c.a. **Lectura para la app:** límite de diseño 50 m.c.a. en tuberías de distribución (Reglamento), tope absoluto 70 m.c.a. (Norma y Reglamento). Mostrar ambos. |
| Velocidad mínima en aducción | 0,30 vs 0,60 m/s | **Son dos cosas distintas.** Tuberías a presión: NB 689, 6.4.6.2, p. 48: "La velocidad mínima recomendada es de 0,30 m/s". Canales (aducción a superficie libre): NB 689, 6.4.6.1, p. 47: "La velocidad mínima debe ser de 0,60 m/s". |
| Caudal mínimo por tramo, alcantarillado sanitario | 1,5 vs 2,0 L/s | **No encontrado** en la NB 688:2007 ni en sus reglamentos de 2007. La NB 688:2007 usa la relación Qp/Qll y la tensión tractiva (sección 3.5). El 1,5 L/s es de Perú (OS.070) y Colombia (RAS), sin verificar. |
| Distancia máxima entre cámaras | 150 vs 200 m | **Depende del caso.** NB 688, 2.5.5, p. 61: 50–70 m con limpieza manual; 150 m con limpieza mecánica o hidráulica; "del orden de 200 m" en emisarios y colectores principales. Interceptores: NB 688, 3.6, p. 65: "no debe exceder de 200 m". Reg. 688 (elementos de inspección, 2.4, p. 59) da otra tabla por diámetro (70/100/150 m). Ver 3.7. |
| Velocidad máxima pluvial | 5 vs 8 m/s | **5,0 m/s.** NB 688, 4.5.6, p. 82 (colectores) y 6.9 (canales revestidos, p. 89); Reg. Drenaje, 4.4.6, p. 141. El valor 8 m/s **no aparece** en la NB 688:2007 ni en el Reg. Drenaje 2010. |
| Hidrantes cada 1 000 m | "> 10 000 hab" | Errata de la NB 689, 9.5.16, p. 79 ("mayores a 10 000"). El Reg. 689, 4.3, p. 301 dice > 100 000 hab. |
| Empuje pasivo del suelo | — | NB 689, 6.5.4, p. 50: 1,00 kgf/cm²; Reg. 689, 4.7, p. 303: 1,00 N/cm² (100 veces menor). Discrepancia de unidades; usar el valor del estudio geotécnico. |
| Tabla de métodos de proyección por rango | — | NB 689 Tabla 2.1 (p. 19) y NB 688 Tabla 2.3 (p. 44) dicen "Fuente NB 689" pero usan rangos distintos (ver 2.2). |

---

## 2. Agua potable – NB 689:2004 y su Reglamento

### 2.1 Período de diseño (años) – NB 689, 2.4, Tabla 2.4, p. 24 – verificado en texto oficial

| Componente | Población < 20 000 | Población > 20 000 |
|---|---|---|
| Obra de captación | 10 – 20 | 30 |
| Aducción | 20 | 30 |
| Pozos profundos | 10 | 15 – 20 |
| Estaciones de bombeo | 20 | 30 |
| Plantas de tratamiento | 15 – 20 | 20 – 30 |
| Tanques de almacenamiento | 20 | 20 – 30 |
| Redes de distribución | 20 | 30 |
| Equipos eléctricos | 5 – 10 | 5 – 10 |
| Equipos de combustión interna | 5 | 5 |

### 2.2 Proyección de población – NB 689, 2.3.1, pp. 18–19 – verificado en texto oficial

Fórmulas (verificadas en la imagen de la p. 18–19); Pf población futura, Po actual, i índice de crecimiento anual
(%), t años:

- Aritmético: Pf = Po·(1 + i·t/100)
- Geométrico: Pf = Po·(1 + i/100)^t
- Exponencial: Pf = Po·e^(i·t/100)
- Curva logística: Pf = L / (1 + m·e^(a·t)); L = (2·Po·P1·P2 − P1²·(Po + P2)) / (Po·P2 − P1²); m = (L − Po)/Po;
  a = (1/t1)·ln[Po·(L − P1) / (P1·(L − Po))]; censos equidistantes, t2 = 2·t1.
- Crecimiento negativo, 2.3.1 a), p. 18: "adoptar como mínimo un índice de crecimiento de 1%".
- 2.3.1.3: el proyectista puede usar otro criterio si lo justifica.

**Tabla 2.1, NB 689, p. 19 – métodos por tamaño de población** (verificada en imagen)

| Método | Hasta 5 000 | 5 001 – 20 000 | 20 001 – 100 000 | > 100 000 |
|---|---|---|---|---|
| Aritmético | X | X | – | – |
| Geométrico | X | X | X | X |
| Exponencial | X (2) | X (2) | X (1) | X |
| Curva logística | – | – | – | X |

(1) Optativo, recomendable. (2) Sujeto a justificación.

**Discrepancia:** NB 688, Tabla 2.3, p. 44 (que cita "Fuente NB 689") usa los rangos Hasta 2 000 | 2 001–10 000 |
10 001–100 000 | > 100 000: Aritmético X, X, –, –; Geométrico X, X, X, X; Exponencial –, X (2), X (1), X; Logística
solo > 100 000. Para agua potable usar la tabla de la NB 689.

### 2.3 Dotación media diaria (l/hab·d) – NB 689, 2.3.2, Tabla 2.2, p. 21 – verificado en texto oficial

Sistemas nuevos con conexiones domiciliarias. La misma tabla está en NB 688, Tabla 2.4, p. 45.

| Zona | Hasta 500 | 501 – 2 000 (1) | 2 001 – 5 000 | 5 001 – 20 000 | 20 001 – 100 000 (2) | Más de 100 000 |
|---|---|---|---|---|---|---|
| Altiplano | 30 – 50 | 30 – 70 | 50 – 80 | 80 – 100 | 100 – 150 | 150 – 200 |
| Valles | 50 – 70 | 50 – 90 | 70 – 100 | 100 – 140 | 150 – 200 | 200 – 250 |
| Llanos | 70 – 90 | 70 – 110 | 90 – 120 | 120 – 180 | 200 – 250 | 250 – 350 |

(1) "Justificar a través de un estudio social". (2) "Justificar a través de un estudio socio-económico".

- Dotación baja, p. 22: "En caso de establecer una dotación menor a 30 l/hab-d, no se deben considerar conexiones
  domiciliarias, solamente piletas públicas."
- Dotación futura, 2.3.2.2, p. 22: "incremento anual entre el 0,50% y el 2% de la dotación media diaria";
  Df = Do·(1 + d/100)^t.
- Pérdidas, 2.3.2 d), p. 21: se consideran "como un porcentaje de los anteriores consumos" (físicas y comerciales).
  **No fija un porcentaje** (agua no contabilizada: no encontrado).

### 2.4 Caudales de diseño – NB 689, 2.3.3, pp. 22–24 – verificado en texto oficial

| Ítem | Valor | Numeral, página | Cita |
|---|---|---|---|
| Caudal medio diario | Qmd = Pf·Df / 86 400 (l/s) | 2.3.3.1, p. 22 | — |
| Caudal máximo diario | Qmáx.d = k1·Qmd; k1 = 1,20 a 1,50 | 2.3.3.2, p. 23 | "k1 = 1,20 a 1,50" |
| Caudal máximo horario | Qmáx.h = k2·Qmáx.d; k2 en Tabla 2.3 | 2.3.3.3, p. 23 | — |
| Incendio < 10 000 hab | No se considera | 2.3.3.5, pp. 23–24 | "no es necesario y resulta antieconómico" |
| Incendio 10 000 – 100 000 hab | Se debe considerar; el proyectista puede justificar no hacerlo | 2.3.3.5 | — |
| Incendio > 100 000 hab | Se debe considerar (volumen en tanque e hidrantes) | 2.3.3.5 | — |

**Tabla 2.3, NB 689, p. 23 – coeficiente k2** (igual a NB 688 Tabla 2.7)

| Población (hab) | k2 |
|---|---|
| Hasta 2 000 | 2,20 – 2,00 |
| 2 001 – 10 000 | 2,00 – 1,80 |
| 10 001 – 100 000 | 1,80 – 1,50 |
| Más de 100 000 | 1,50 |

### 2.5 Captación de vertientes – NB 689, 5.4.4, pp. 36–37 – verificado en texto oficial

Cámara hermética con criba, rebose, limpieza, ventilación, zanja de coronamiento y cerco. Tubería de salida al
menos 0,10 m sobre el fondo; criba con orificios de 2 a 5 mm; piso con pendiente ≥ 1,50 %; tubería de limpieza un
diámetro comercial mayor que la aducción; tapa sanitaria 0,60 × 0,60 m; drenes con orificios de 2 a 4 mm en grava de
1 a 8 cm.

### 2.5.1 Reglamento técnico de diseño de obras de captación (Reg. 689, vol. 1, pp. 55–78) – verificado en texto oficial

| Ítem | Valor | Documento, numeral, página | Cita / nota |
|---|---|---|---|
| Caudal captado, ríos | ≥ Qmáx.h si no hay tanque ni planta; ≥ Qmáx.d si los hay | 2.4.1 (1), p. 60 | — |
| Límite ambiental, ríos | Promedio diario < 20 % del caudal mínimo diario del río (Tr ≥ 5 años), salvo justificación o convenio | 2.4.1 (2), p. 60; RMCH Ley 1333, art. 48 | "menores al 20% del caudal mínimo diario del río" |
| Reja, área efectiva | 1,50 a 2,0 veces el área necesaria para Q | 2.5.1 (3), p. 60 | — |
| Reja, variables | At, As = n·t·l, Af, c = 1,5–2,0, k = 0,82 rect. / 0,90 circ. / 0,98 parab., va = 0,60–1,00 m/s | 2.5.1 (4), pp. 60–61 | **La ecuación no aparece en el PDF oficial (pp. 60–61, la imagen falta); solo la lista de variables.** Reconstrucción adoptada: At = As + Af; Af = c·Q/(k·va) |
| Dos rejas | Gruesa 2,0–2,5 cm; fina 3–5 mm; separación ≥ 0,80 m con canal de limpieza; barras paralelas al flujo; vertical o 45°–60° | 2.5.1 (5)–(8), p. 61 | — |
| Tubería-filtro | Orificios pasan 2·Q; ranuras 1–5 mm; L = 2Q/(Af·v), v = 0,10–0,15 m/s; profundidad ≥ 1 m; ramales a ≥ 1,50 m | 2.5.2, pp. 61–62 | — |
| Lecho filtrante | Áridos 6–40 mm, capas ≥ 0,20 m; colmatación 30 % para pérdida de carga | 2.5.3, pp. 62–63 | — |
| Canales | v ≥ 0,60 m/s; b = 1,5–2,5 y | 2.5.4, p. 63 | — |
| Cámara colectora, sólidos | Vs = c·t·Q/ρ; t ≤ 30 d; ρ = 1 800–2 200 kg/m³ | 2.5.5, p. 63 | — |
| Presa derivadora | Q estiaje y crecida Tr ≥ 10 años; vertedero Tr ≥ 20 años; perfil Creager (Tabla 1, Azevedo Netto); FS vuelco ≥ 2,00, deslizamiento ≥ 1,50 | 2.6.1, pp. 65–66 | — |
| Captación de vertiente, caudal | ≥ Qmáx.h sin tanque ni planta; ≥ Qmáx.d con ellos | 3.4, p. 72 | — |
| Tipos de vertiente | De fondo, de ladera, de bofedal | 3.5.1, p. 73 | — |
| Dispositivos | Cámara hermética, criba, rebose al nivel del afloramiento, aducción con válvula, limpieza, ventilación con malla, zanja de coronamiento, cerco | 3.5.2 (4), p. 73 | — |
| Salida | ≥ 0,10 m sobre el fondo; criba con orificios de 2–5 mm; diámetro por el caudal de diseño | 3.5.2 (5b), p. 73 | — |
| Rebose | Sin retrocargar el manantial; evacua el caudal máximo de la vertiente | 3.5.2 (5c), p. 73 | — |
| Limpieza | Al nivel del piso; piso ≥ 1,50 %; un diámetro comercial mayor que la aducción | 3.5.2 (5e), p. 74 | — |
| Tapa | 0,60 × 0,60 m hermética | 3.5.2 (5g), p. 74 | — |
| Bofedal o línea | Tubos con ranuras de 2–4 mm en dren de grava de 1–8 cm | 3.5.2 (9), p. 74 | — |
| Revestimiento | Impermeabilizante interior ≥ 2 cm | 3.5.2 (10), p. 74 | — |

El reglamento no da fórmulas de dimensionamiento de la cámara de vertiente (velocidad en los orificios de la pantalla,
altura de agua sobre la salida, distancia al afloramiento). La referencia práctica más usada en la región es Agüero
Pittman, R. (1997), *Agua potable para poblaciones rurales*, SER, Lima, cap. 4 (§6, no es norma boliviana):
- velocidad de paso por los orificios ≤ 0,60 m/s;
- altura de agua sobre la salida H = 1,56·v²/(2g), mínimo 0,30 m;
- altura total Ht = A + B + H + D + E, con A = 0,10 m de sedimentos, B = diámetro de salida, D ≥ 0,03 m y E = 0,10–0,30 m de borde libre;
- canastilla de diámetro 2·Dc y longitud de 3·Dc a 6·Dc.

### 2.6 Aducción – NB 689, cap. 6, pp. 45–50, y Reg. 689 – verificado en texto oficial

| Ítem | Valor | Documento, numeral, página | Cita / nota |
|---|---|---|---|
| Caudal de diseño | Por gravedad a tanque o planta: Qmáx.d. Directo a la red: Qmáx.h. Por bombeo: Qmáx.d y horas de bombeo | NB 689, 6.4.1, p. 45 | — |
| Velocidad mínima en canales | 0,60 m/s (flujo subcrítico, Fr < 1) | NB 689, 6.4.6.1, p. 47 | "La velocidad mínima debe ser de 0,60 m/s" |
| Velocidad mínima en tuberías a presión | 0,30 m/s | NB 689, 6.4.6.2, p. 48; Reg. 689, 3.5.5, p. 144 | "La velocidad mínima recomendada es de 0,30 m/s" |
| Velocidad máxima en impulsión | 2,00 m/s | NB 689, p. 48 | — |
| Velocidad máxima con riesgo de golpe de ariete | < 1,50 m/s | NB 689, p. 48 | "se recomienda que la velocidad máxima sea menor a 1,50 m/s" |
| Fórmulas de pérdida de carga | Flamant, Darcy-Weisbach, Hazen-Williams; pérdidas localizadas por longitud equivalente (pueden omitirse en gravedad) | NB 689, 6.4.7.2, p. 48 | — |
| Presión estática máxima | ≤ 80 % de la presión de trabajo del fabricante | NB 689, 6.4.8, pp. 48–49; Reg. 689, 3.5.9, p. 150 | — |
| Presión mínima | 2 m.c.a., salvo extremos ligados a tanque o cámara a presión atmosférica | NB 689, 6.4.8 | — |
| Línea piezométrica | ≥ 2,00 m sobre la generatriz superior y ≥ 1,00 m sobre el terreno | Reg. 689, 3.5.11, p. 151 | — |
| Diámetro mínimo, canal cerrado circular | 100 mm; en presión, por estudio técnico-económico | NB 689, 6.4.9, p. 49 | — |
| Profundidad mínima | ≥ 0,60 m sobre la clave; 1,00 m en cultivos, cruces de caminos, ferrocarril y aeropuertos. PVC y PEAD siempre enterradas | NB 689, 6.5.1, p. 49 | — |
| Pendiente mínima | 0,04 % con el aire en el sentido del flujo; 0,10 – 0,15 % en sentido contrario | NB 689, 9.5.13, p. 77; Reg. 689, 3.5.7 | — |
| Válvulas de aire y purga | Aire en puntos altos, purga en puntos bajos. Se puede omitir la de aire si el tanque está más bajo y los bolsones quedan ≥ 10 m bajo el nivel dinámico | NB 689, 6.5.2, pp. 49–50 | — |
| Diámetro de la purga (desagüe) | D/4 a D/3, mínimo 75 mm en tuberías > 100 mm; en < 100 mm, el mismo diámetro | NB 689, 6.5.2; Reg. 689, 5.2.3, pp. 168–169 | — |
| Ventosas | Diámetro 1/4 a 1/6 del de la tubería; mínimo 50 mm (DN ≤ 100) y 75 mm (DN > 100); vaciado del tramo ≤ 30 min, llenado ≤ 60 min | Reg. 689, 5.2.2, pp. 167–168 | — |
| Columna de ventilación | Si las presiones bajan de 4 m.c.a. | Reg. 689, 5.2.4 | — |
| Reducción de presión | Válvulas reductoras o cámaras rompe-presión | NB 689, 6.5.3, p. 50 | — |
| Cámara rompe-presión | "dos cámaras interconectadas por un vertedero sumergido"; primera cámara 2/3 de la longitud; retención 5 a 10 min. **Desnivel fijo entre cámaras: no encontrado** (se ubican según la presión de trabajo) | Reg. 689, 6.1.2, pp. 171–172 | — |
| Anclajes | F = 2·π·p·R²·sen(α/2) en codos; F = π·p·R² en tees y tapones; anclaje obligatorio en pendientes > 60° | Reg. 689, 6.2, p. 172 | — |
| Empuje pasivo máximo del suelo | 1,00 kgf/cm² (Norma) / 1,00 N/cm² (Reglamento 4.7, p. 303) | NB 689, 6.5.4, p. 50 | Discrepancia de unidades |

**Tabla 6.2, NB 689, p. 47 – velocidad máxima en tuberías (m/s)** (= Reg. 689 Tabla 7, p. 143)

| Material | V máx |
|---|---|
| Tubería revestida de hormigón simple | 3,00 |
| Hormigón centrifugado | 3,50 |
| Asbesto cemento | 5,00 |
| PVC | 5,00 |
| Hierro fundido | 5,00 |
| Acero galvanizado | 5,00 |
| Acero | 5,00 |

**Tabla 6.1, NB 689, p. 47 – velocidad máxima en canales revestidos (m/s), tirante 0,5 m / 1,0 m**
(Fuente citada: Llanusa y Viamonte. Se transcribe tal cual; algunos valores parecen erratas, p. ej. piedra
H5–H15 baja de 7,40 a 3,70 al aumentar el tirante.)

| Revestimiento | Tirante 0,5 m | Tirante 1,0 m |
|---|---|---|
| Hormigón H10 | 12,50 | 13,80 |
| Hormigón H15 | 14,00 | 15,60 |
| Hormigón H20 | 15,60 | 17,30 |
| Hormigón H30 | 19,20 | 21,20 |
| Mampostería de piedra H5 – H15 | 7,40 | 3,70 *(sic)* |
| Mampostería de piedra H25 | 6,30 | 7,40 |
| Mampostería de piedra H10 | 4,30 | 5,00 |
| Gaviones de espesor ≥ 0,50 m | 4,70 | 5,50 |
| Piedras grandes | 3,00 | 3,50 |
| Capas de piedra y arcilla de 10 – 15 cm | 2,40 | 2,80 |
| Suelo apisonado con piedra de 15 – 20 cm | 2,60 | 3,00 |
| Suelo apisonado con piedra de 20 – 30 cm | 3,00 | 3,60 |
| Capa doble de piedra de 15 – 20 cm | 3,00 | 3,50 |
| Capa doble de piedra de 20 – 30 cm | 3,10 | 3,70 |

**Fórmulas hidráulicas del Reg. 689 (cap. aducciones)**

- Flamant, 3.5.8.1, p. 145: el texto imprime St = 4·b·v^(7/2) / D^(3/2) *(sic)*; la forma clásica es
  J = 4·b·v^(7/4) / D^(5/4). Tabla 8, b: hierro o acero 0,00023; nuevos metálicos 0,000185; concreto 0,000185;
  PVC 0,00140 (asumido) *(probable errata por 0,000140)*. **Verificar antes de programar.**
- Darcy-Weisbach, 3.5.8.2, pp. 145–147: hf = f·L·v² / (D·2g); laminar f = 64/Re; Colebrook
  1/√f = −2·log(k/(3,7·D) + 2,51/(Re·√f)); Swamee-Jain f = 0,25 / [log(k/(3,71·D) + 5,74/Re^0,9)]².
  Tabla 9, rugosidad k (mm): acero galvanizado 0,13; acero soldado con revestimiento 0,05; asbesto cemento 0,10;
  hierro fundido nuevo 1 *(como está impreso)*; hierro fundido usado 15–20 años 1 – 5; hierro dúctil con
  revestimiento de cemento 0,50; PVC / PEAD 0,01.
  Tabla 12, p. 148, viscosidad cinemática (×10⁻⁶ m²/s): 0 °C 1,792; 10 °C 1,308; 15 °C 1,141; 20 °C 1,007.
- Hazen-Williams, 3.5.8.3, p. 148: Q = 0,28·C·D^2,63·J^0,54 (como está impreso; Q m³/s, D m, J m/m). Tabla 13, p. 149, C
  (fuente Azevedo Netto): acero galvanizado 125; acero soldado con revestimiento 130; asbesto cemento 120; hierro
  fundido nuevo 100; hierro fundido usado 60 – 100; hierro dúctil con revestimiento 120; PVC o PE 140.
  Tabla 14, p. 149: longitudes equivalentes de accesorios (existe; no transcrita).
- Deflexión máxima en juntas, Reg. 689 Tabla 15, p. 150 (= Tabla 2 de redes, p. 296): 100 – 300 mm 3°0';
  400 mm 2°40'; 450 mm 2°25'; 500 mm 2°10'; 600 mm 1°45'; 750 mm 1°25'; 900 mm 1°10'; 1 000 mm 1°5'.

**Golpe de ariete, Reg. 689, 3.6 (p. 153) y 4.4 (pp. 159–165)**: sobrepresión + presión estática < presión nominal
de la tubería; análisis obligatorio en aducciones nuevas por bombeo y por gravedad; presión de emergencia
≤ 1,50 × presión admisible; sin dispositivos de protección ≤ 4/3 de la presión de servicio; estudio detallado si
L < 20 × carga, v > 1,00 m/s, presiones > 2/3 de la admisible o cierre < 5 s.
Anexo E, p. 200: celeridad a = √(K/ρ) / √(1 + K·D·c/(E·e)); K ≈ 2,10·10⁸ kgf/m²; E (kgf/m²): asbesto cemento
0,30·10¹⁰; acero 2,10·10¹⁰; hormigón 0,20·10¹⁰; fierro fundido 1,20·10¹⁰; fierro fundido nodular 1,70·10¹⁰; poliéster
0,18·10¹⁰; µ ≈ 0,30. Anexo D, p. 194: Tr = 2L/a. Anexo G, pp. 205–206 (Allievi): ρ = a·Vo/(2g·Ho); θ = a·T/(2L).

### 2.7 Tanques de almacenamiento – NB 689, cap. 8, pp. 61–70 – verificado en texto oficial

| Ítem | Valor | Numeral, página | Cita |
|---|---|---|---|
| Capacidad | El mayor de regulación, incendio y reserva | 8.5, p. 62 | "debe ser igual al volumen que resulte mayor" |
| Regulación | Gravedad 15 – 30 % del consumo máximo diario; bombeo 15 – 25 %. Vr = C·Qmáx.d·t (Qmáx.d en m³/d; t ≥ 1 día) | 8.5.1, p. 63 | — |
| Incendio | Qi = 10 l/s (< 100 hab/ha), 16 l/s (100 – 300 hab/ha), 32 l/s (> 300 hab/ha); duración 2 a 4 h; Vi = 3,6·Qi·t (m³, l/s, h) | 8.5.2, pp. 63–64 | "entre 2 horas y 4 horas" |
| Reserva | 4 h de Qmáx.d; Vre = 3,6·Qmáx.d·t | 8.5.3, p. 64 | "4 horas de consumo correspondiente al caudal máximo diario" |
| Ubicación | Fondo ≥ 0,50 m sobre nivel freático o de inundación; a > 30 m de alcantarillado en suelo impermeable y > 45 m en permeable (el Reglamento, p. 259, permite la mitad con drenaje perimetral) | 8.7, pp. 64–65 | — |
| Número de unidades | Al menos 2; > 50 m³: dos o más tanques; drenaje inferior en áreas ≤ 500 m² | 8.7 | — |
| Entrada | Para Qmáx.d/(n − 1); generatriz de entrada a ≥ 0,05 m sobre la de rebose; by-pass si < 50 m³ | 8.8.2, pp. 66–67 | — |
| Salida | Velocidad ≤ 1,5 × la de la tubería siguiente; pérdida ≤ 0,50 m; a 1/3 – 1/2 D sobre el fondo, mínimo 0,10 m | 8.8.2 | — |
| Rebose | Q = Cd·A·√(2gh), Cd = 0,60; diámetro ≥ el de entrada; sin válvula | 8.8.2 | — |
| Limpieza | Cámara si > 50 m³; fondo con pendiente ≥ 1 %; A0 = 2·S·√h / (Cd·T·√(2g)), Cd 0,60 – 0,65 (verificado en imagen, p. 67); no descargar al alcantarillado sanitario | 8.8.2, p. 67 | "en un período no mayor a 4 horas" |
| Revancha | ≥ 0,20 m | p. 68 (= Reg. 689, p. 255–259) | "no debe ser menor a 0,20 m" |
| Otros | Coladores con abertura ≤ 5 cm y área 50 % mayor; rejilla si la profundidad > 1,0 m; cubierta con pendiente ≥ 2 %; inspección 0,60 × 0,60 m con bordes 5 cm sobre la cubierta; medidor para > 10 000 hab; escalera interior si altura > 1,2 m, peldaños ≤ 0,30 m | pp. 68 – 70 | — |
| Relación altura/diámetro | **No encontrado** | — | — |

### 2.8 Red de distribución – NB 689, cap. 9, pp. 71–79, y Reg. 689 – verificado en texto oficial

| Ítem | Valor | Documento, numeral, página | Cita |
|---|---|---|---|
| Caudal de diseño | El mayor de Qmáx.h o Qmáx.d + incendio | NB 689, 9.5.1, p. 72 | — |
| Distribución a nudos | Área unitaria, densidad, longitud unitaria, repartición media, número de familias. Redes abiertas > 30 conexiones: métodos de redes cerradas; < 30: simultaneidad | NB 689, 9.5.1 | — |
| Caudal mínimo por pileta o conexión / ramal | ≥ 0,10 l/s | NB 689, p. 74; 9.5.8 | — |
| Pileta pública | Qpp = N·(Dc/24)·Cp·Fu·(1/Ef) (l/h); N = 50 (2 grifos, 25 personas por grifo); Cp 1,10 – 1,40; Ef 0,7 – 0,9; Fu = 24/t con t 2 – 12 h | Reg. 689, 2.5.4, p. 289 | — |
| Presión dinámica mínima (demanda máxima horaria) | ≤ 2 000 hab: 5,00 m.c.a.; 2 001 – 10 000: 10,00; > 10 000: 13,00 | NB 689, 9.5.5, pp. 74–75; Reg. 689, 2.9, p. 290 | — |
| Tolerancia de presión dinámica (2 000 – 10 000 hab) | < 10 m.c.a. en hasta 10 % del área si > 8, y 5 % si > 6 m.c.a. | Reg. 689, 2.9 (7), p. 291 | — |
| Presión estática máxima | 70 m.c.a. (Norma y Reglamento) y 50 m.c.a. en tuberías de distribución (Reglamento); ver sección 1 | NB 689, 9.5.5, p. 75; Reg. 689, 2.9 (5)(6), p. 290 | "no debe ser superior a los 70 m.c.a." / "será de 50 m.c.a." |
| Velocidad | Mínima 0,30 m/s; máxima 2,00 m/s | NB 689, 9.5.6, p. 75; Reg. 689, 2.10, p. 291 | — |
| Velocidad "ideal" (Mougnie) | El texto imprime V = 1,5·(D + 0,05)^0,05 *(sic; la forma usual es ^0,5)*, aplicable con presiones de 20 a 50 m.c.a. Verificar | Reg. 689, 2.10 (4), p. 291 | — |
| Diámetro mínimo, redes cerradas | < 2 000 hab: 1"; 2 001 – 20 000: 1 1/2"; > 20 000: 2" | NB 689, 9.5.7, p. 75 | — |
| Diámetro mínimo, redes abiertas | 1"; ramales 3/4" en < 2 000 hab | NB 689, 9.5.7 | — |
| Cálculo | Flamant, Darcy, H-W; Hardy Cross, Newton-Raphson o matricial; error ≤ 0,10 m.c.a. y 0,10 l/s por malla; anillos ≤ 1 km por lado; pérdidas del orden de 10 m/km | NB 689, 9.5.8, pp. 75–76 | — |
| Hardy Cross | q = −Σj / (1,85·Σα·L·Q^0,85); α = 1/(0,2788·C·D^2,63) | Reg. 689, 2.12, pp. 292–293 | — |
| Rugosidad equivalente | ≥ 10⁻³ m en redes nuevas; 3·10⁻³ m en existentes | Reg. 689, 2.12 | — |
| Longitud de secundarias | ≤ 300 m alimentadas por un extremo; ≤ 600 m por dos. Principales > 400 mm sin conexiones | Reg. 689, 2.13, p. 294 | — |
| Separación agua – alcantarillado | 1,50 m en planta; agua ≥ 0,30 m por encima; doble tubería si la vía tiene > 18 m | NB 689, 9.5.9, pp. 76–77 | — |
| Profundidad mínima a la clave | 0,80 m; tráfico pesado 1,00 m; rural 0,60 m | NB 689, 9.5.14, pp. 77–78 | — |
| Válvulas de control | Cada 1 500 m (< 250 hab/ha) / 800 m (> 250 hab/ha); ventosas en puntos altos y donde el ángulo ≥ 30°; rural < 2 000 hab: una válvula a la entrada | NB 689, 9.5.15, p. 78 | — |
| Hidrantes | En tuberías ≥ 75 mm; separación ≤ 500 m (10 000 – 100 000 hab) y ≤ 1 000 m (> 100 000 hab) | NB 689, 9.5.16, p. 79; Reg. 689, 4.3, p. 301 | — |
| Macromedidores | Poblaciones > 2 000 hab | Reg. 689, 4.5, p. 302 | — |
| Pileta pública | Vivienda más lejana a ≤ 200 m; plataforma con pendiente 2 – 5 % | Reg. 689, 6.2, p. 306 | — |
| Conexión domiciliaria | Componentes mínimos: conexión, tubería, válvulas antes y después del medidor, medidor, accesorios, caja | Reg. 689, cap. 5, p. 305 | — |

**Reg. 689, Tabla 3, p. 298 – profundidad y ancho de zanja (m)**

| Ubicación | Profundidad mínima | Ancho, φ 12,7 – 76 mm | Ancho, φ 100 – 200 mm |
|---|---|---|---|
| Calles en área rural | 0,60 | 0,40 | 0,50 |
| Áreas de cultivo y tráfico liviano | 0,80 | 0,60 | 0,70 |
| Tráfico pesado | 1,00 | 0,60 | 0,70 |

Con temperaturas < 5 °C se aumenta la profundidad.

---

## 3. Alcantarillado sanitario – NB 688:2007 y reglamentos de 2007

> Etiqueta obligatoria en la app: **"NB 688 reglamento 2007; verificar contra NB 688:2023"**. Todo lo de esta
> sección está verificado en el texto oficial de 2007, que ya no es la edición vigente.

### 3.1 Período de diseño (años) – NB 688, Tabla 2.1, p. 42

| Componente | < 20 000 hab | > 20 000 hab |
|---|---|---|
| Interceptores y emisarios | 20 | 30 |
| Plantas de tratamiento | 15 a 20 | 20 a 30 |
| Estaciones de bombeo | 20 | 30 |
| Colectores | 20 | 30 |
| Equipos eléctricos | 5 a 10 | 5 a 10 |
| Equipos de combustión interna | 5 | 5 |

Población: mismas fórmulas que la NB 689 (Tabla 2.2, p. 43), crecimiento negativo → 1 % mínimo; Tabla 2.3, p. 44
(ver la discrepancia en 2.2).

### 3.2 Dotación y coeficiente de retorno

- Dotación, 2.3.3, p. 45: Tabla 2.4 igual a la NB 689 Tabla 2.2 (ver 2.3); es el "consumo de agua efectivo per
  cápita, sin tomar en cuenta las pérdidas". Dotación futura 0,5 – 2,0 % anual (2.3.3.1, p. 46).
- Coeficiente de retorno, 2.3.4, p. 46: "Se deben utilizar valores entre el 60 % al 80 % de la dotación de agua
  potable." (Reg. 688 sanitario, pp. 22–24: igual, 60 – 80 %.)
- Personas por vivienda para la fórmula por lotes: 3,5 – 10 (Reg. 688 sanitario).

### 3.3 Caudales – NB 688, 2.3.5 a 2.3.8, pp. 46–50

| Ítem | Valor | Numeral, página | Cita |
|---|---|---|---|
| Caudal medio diario doméstico | QMD = C·P·Dot / 86 400 = C·N·to·Dot / 86 400 = C·a·d·Dot / 86 400 (L/s) | 2.3.5.1, pp. 46–47 | — |
| Conexiones erradas | 5 a 10 % del caudal máximo horario doméstico | 2.3.5.6, p. 48 | "del 5 % al 10 % del caudal máximo horario de aguas residuales domésticas" |
| Caudal máximo horario | QMH = M·QMD | 2.3.7, p. 50 | — |
| Caudal de diseño | QDT = QMH + QINF + QCE + ΣQDC | 2.3.8, p. 50 | — |

**Tabla 2.5, NB 688, p. 48 – infiltración qinf (L/s·m)** (fuente: Waldo Peñaranda, 1993)

| Nivel freático | Hormigón, unión de hormigón | Hormigón, anillo de goma | Plástico, unión de hormigón | Plástico, anillo de goma |
|---|---|---|---|---|
| Bajo | 0,0005 | 0,0002 | 0,00010 | 0,00005 |
| Alto | 0,0008 | 0,0002 | 0,00015 | 0,00005 |

**Coeficiente de punta M, NB 688, 2.3.6, pp. 48–50** (fórmulas verificadas en imagen, p. 49)

- Harmon: M = 1 + 14 / (4 + √P), P en miles de habitantes, con 2 ≤ M ≤ 3,8.
- Babbit: M = 5 / P^0,20, P en miles.
- Harmon y Babbit: "válidas para poblaciones de 1 000 hab a 1000 000 hab". Pöpel: 5 000 a 250 000.
- Flores: M = 3,5 / P^0,10, P en habitantes.
- M = k1·k2, con k1 = 1,2 – 1,5 y k2 de la Tabla 2.7 (= NB 689 Tabla 2.3).

Tabla 2.6, Pöpel:

| Población (miles) | M |
|---|---|
| < 5 | 2,40 – 2,00 |
| 5 – 10 | 2,00 – 1,85 |
| 10 – 50 | 1,85 – 1,60 |
| 50 – 250 | 1,60 – 1,33 |
| > 250 | 1,33 |

### 3.4 Hidráulica de colectores – NB 688, 2.4, pp. 51–58

| Ítem | Valor | Numeral, página | Cita |
|---|---|---|---|
| Colebrook-White | V = −2·log(2,51·ν / (D·√(2gDS)) + (K/D)/3,71)·√(2gDS); ν = 1,31·10⁻⁶ m²/s a 10 °C | 2.4.1, p. 51 | — |
| Rugosidad K (Tabla 2.8) | PVC 0,10 mm; hormigón 0,30; fierro fundido sin revestimiento 0,25; con revestimiento 0,125 (Azevedo Netto 1998) | 2.4.1, p. 51 | — |
| Manning | V = (1/n)·RH^(2/3)·S^(1/2); sección llena V = 0,397/n·D^(2/3)·S^(1/2), Q = 0,312/n·D^(8/3)·S^(1/2) | 2.4.1, pp. 51–52 | — |
| n de Manning | 0,013 para cualquier material | 2.4.2, p. 53 | — |
| Diámetro mínimo | 100 mm (4") en sistemas convencionales y no convencionales (condominial, simplificado, modular); 50 mm en pequeño diámetro sin arrastre de sólidos | 2.4.3, p. 53 | — |
| Tensión tractiva mínima | 1 Pa; tramos iniciales ≥ 0,60 Pa; τ = ρ·g·RH·S | 2.4.4, p. 54 | — |
| Shields | τ = f·(γa − γw)·d90–95; f 0,04 – 0,8 (0,05 – 0,06 con arena en suspensión); valor adoptado 0,10 kg/m² | 2.4.4, pp. 54–55 | — |
| Pendiente mínima | Smín = τmín / (ρ·g·RH), con Qp/Qll = 0,10 – 0,15 (recomendado 0,15); para 0,15: θ = 123,10°, h/D = 0,2618, RH = 0,1525·D | 2.4.5, pp. 55–58 | — |
| Pendiente máxima | La que da 5,0 m/s con el caudal final | 2.4.6, p. 58 | "velocidad final en la tubería de 5,0 m/s" |
| Tirante máximo | 75 % de D | 2.4.7, p. 58 | — |
| Velocidad crítica | Si Vf > Vc = 6·√(g·RH), tirante ≤ 50 % | 2.4.8, p. 58 | — |
| Velocidad mínima fija | **No hay**: se usa tensión tractiva | — | — |
| Caudal mínimo por tramo (1,5 o 2,0 L/s) | **No encontrado** | — | — |

**Tabla 2.9, NB 688, p. 57 – pendiente mínima con Qp/Qll = 0,10** (τ = 1 Pa, n = 0,013; S en ‰, V en m/s, Q en L/s a
sección llena)

| D (plg) | D (m) | S (‰) | V | Q |
|---|---|---|---|---|
| 4 | 0,10 | 7,98 | 0,59 | 4,61 |
| 6 | 0,15 | 5,32 | 0,63 | 11,11 |
| 8 | 0,20 | 3,99 | 0,66 | 20,71 |
| 10 | 0,25 | 3,19 | 0,68 | 33,59 |
| 12 | 0,30 | 2,66 | 0,71 | 49,86 |
| 14 | 0,35 | 2,28 | 0,72 | 69,63 |
| 16 | 0,40 | 1,99 | 0,74 | 93,00 |
| 18 | 0,45 | 1,77 | 0,75 | 120,03 |
| 20 | 0,50 | 1,60 | 0,77 | 150,81 |
| 22 | 0,55 | 1,45 | 0,78 | 185,41 |
| 24 | 0,60 | 1,33 | 0,79 | 223,87 |
| 26 | 0,65 | 1,23 | 0,80 | 266,27 |
| 28 | 0,70 | 1,14 | 0,81 | 312,65 |
| 30 | 0,75 | 1,06 | 0,82 | 363,06 |
| 32 | 0,80 | 1,00 | 0,83 | 417,54 |
| 34 | 0,85 | 0,94 | 0,84 | 476,15 |
| 36 | 0,90 | 0,89 | 0,85 | 538,93 |
| 38 | 0,95 | 0,84 | 0,85 | 605,91 |
| 40 | 1,00 | 0,80 | 0,86 | 677,13 |

**Tabla 2.10, NB 688, p. 57 – pendiente mínima con Qp/Qll = 0,15** (mismas columnas)

| D (plg) | D (m) | S (‰) | V | Q |
|---|---|---|---|---|
| 4 | 0,10 | 6,68 | 0,54 | 4,22 |
| 6 | 0,15 | 4,46 | 0,58 | 10,17 |
| 8 | 0,20 | 3,34 | 0,60 | 18,96 |
| 10 | 0,25 | 2,67 | 0,63 | 30,75 |
| 12 | 0,30 | 2,23 | 0,65 | 45,65 |
| 14 | 0,35 | 1,91 | 0,66 | 63,75 |
| 16 | 0,40 | 1,67 | 0,68 | 85,13 |
| 18 | 0,45 | 1,49 | 0,69 | 109,88 |
| 20 | 0,50 | 1,34 | 0,70 | 138,06 |
| 22 | 0,55 | 1,22 | 0,71 | 169,73 |
| 24 | 0,60 | 1,11 | 0,72 | 204,94 |
| 26 | 0,65 | 1,03 | 0,73 | 243,75 |
| 28 | 0,70 | 0,95 | 0,74 | 286,21 |
| 30 | 0,75 | 0,89 | 0,75 | 332,36 |
| 32 | 0,80 | 0,84 | 0,76 | 382,42 |
| 34 | 0,85 | 0,79 | 0,77 | 435,89 |
| 36 | 0,90 | 0,74 | 0,78 | 493,36 |
| 38 | 0,95 | 0,70 | 0,78 | 554,67 |
| 40 | 1,00 | 0,67 | 0,79 | 619,87 |

**Tabla 2.11, NB 688, p. 58 – pendiente mínima para otras relaciones (τ = 1,0 Pa; D en m; Smín en ‰)**

| Qp/Qll | h/D | R/D | Smín (‰) | Vll (m/s) | Qll (m³/s) |
|---|---|---|---|---|---|
| 0,10 | 0,2136 | 0,1278 | 0,7976·D⁻¹ | 0,8622·D^0,1667 | 0,6771·D^2,1667 |
| 0,15 | 0,2618 | 0,1525 | 0,6684·D⁻¹ | 0,7892·D^0,1667 | 0,6199·D^2,1667 |
| 0,25 | 0,3408 | 0,1895 | 0,5379·D⁻¹ | 0,7080·D^0,1667 | 0,5561·D^2,1667 |
| 0,35 | 0,4084 | 0,2175 | 0,4687·D⁻¹ | 0,6609·D^0,1667 | 0,5190·D^2,1667 |

### 3.5 Instalación – NB 688, 2.5, pp. 59–63

| Ítem | Valor | Numeral, página |
|---|---|---|
| Recubrimiento mínimo a la clave (Tabla 2.12) | Vías peatonales o zonas verdes 0,75 m; vías vehiculares 1,00 m. PVC con deformación ≤ 7,5 %. Colectores por debajo de las tuberías de agua | 2.5.1.1, p. 59 |
| Pendiente de la conexión domiciliaria | ≥ 2 % | 2.5.1.2, p. 59 |
| Profundidad máxima | 5 m (más, con garantías) | 2.5.2, p. 59 |
| Separación sanitario – pluvial | 1,00 m entre ejes; Sh = ds/2 + 0,50 + dp/2; Sv = ds/2 + 0,30 + dp/2; el sanitario va más profundo | 2.5.3, p. 60 |
| Cámaras: diámetro interno | ≥ 1,20 m; boca 0,60 m | 2.5.8, p. 62 |
| Caídas | > 0,75 m: tubería de caída con codo de 90°; > 300 mm: conexión directa a 45°; desnivel hasta 0,40 m con canaleta rápida | 2.5.10, pp. 62–63 |
| Diámetro de la conexión domiciliaria | ≤ el del colector; esquema típico 4" PVC al 2 % | Reg. 688 conexiones, pp. 81–82 |

**Tabla 2.13, NB 688, p. 62 – ancho de zanja (m)**

| D (mm) | Hasta 2 m, sin entibado | Hasta 2 m, con entibado | 2 – 4 m, sin | 2 – 4 m, con | 4 – 5 m, sin | 4 – 5 m, con |
|---|---|---|---|---|---|---|
| 100 | 0,50 | 0,60 | 0,65 | 0,75 | 0,75 | 0,95 |
| 150 | 0,60 | 0,70 | 0,70 | 0,80 | 0,80 | 1,00 |
| 200 | 0,65 | 0,75 | 0,75 | 0,85 | 0,85 | 1,05 |
| 250 | 0,70 | 0,80 | 0,80 | 0,90 | 0,90 | 1,10 |
| 300 | 0,80 | 0,90 | 0,90 | 1,00 | 1,00 | 1,20 |
| 400 | 0,90 | 1,00 | 1,00 | 1,10 | 1,10 | 1,30 |
| 450 | 0,95 | 1,05 | 1,05 | 1,15 | 1,15 | 1,35 |
| 500 | 1,00 | 1,10 | 1,10 | 1,20 | 1,20 | 1,40 |
| 550 | 1,10 | 1,20 | 1,20 | 1,30 | 1,30 | 1,50 |
| 600 | 1,15 | 1,25 | 1,25 | 1,40 | 1,35 | 1,60 |
| 700 | 1,25 | 1,35 | 1,35 | 1,50 | 1,45 | 1,70 |
| 800 | 1,35 | 1,45 | 1,45 | 1,60 | 1,55 | 1,80 |
| 900 | 1,50 | 1,60 | 1,60 | 1,75 | 1,70 | 1,95 |
| 1 000 | 1,60 | 1,70 | 1,70 | 1,85 | 1,80 | 2,05 |
| 1 100 | 1,80 | 1,90 | 1,90 | 2,05 | 2,00 | 2,25 |

### 3.6 Alcantarillado condominial – Reg. 688, anexo, pp. 39–42

Ramal: profundidad mínima recomendada 0,45 m; diámetro 100 mm. Tabla 1: profundidad < 0,80 m → caja CjI-CP45
(0,45 × 0,45 m, hasta 0,60 m de profundidad); 0,80 – 1,20 m → caja CjI-CP60 (0,60 × 0,60 m, hasta 1,20 m);
> 1,20 m → cámara CI-120 (1,20 m con chimenea de 0,60 m).

### 3.7 Distancia entre elementos de inspección

| Fuente | Valor | Cita |
|---|---|---|
| NB 688, 2.5.5, p. 61 | 50 – 70 m con limpieza manual; 150 m con limpieza mecánica o hidráulica | "50 m a 70 m, si la limpieza de los colectores es manual y debe ser de 150 m, si es mecánica o hidráulica" |
| NB 688, 2.5.5, p. 61 | Emisarios y colectores principales: del orden de 200 m | "del orden de 200 m" |
| NB 688, 2.5.5, p. 61 | Terminales de limpieza (TL, TiL) ≤ 150 m en tuberías hasta 300 mm; cajas de paso si pendiente > 0,67 % y profundidad ≤ 1,5 m | "en ningún caso deben ser mayores a 150 m para tuberías de hasta 300 mm" |
| NB 688, 3.6, p. 65 (interceptores) | ≤ 200 m | "distancia máxima entre cámaras de inspección no debe exceder de 200 m" |
| NB 688, 3.10, p. 67 (interceptores) | > 1 200 mm: 200 m; 400 – 1 200 mm: 120 – 150 m; < 400 mm: 100 m; tapas 0,60 m (≤ 600 mm) y 0,90 m (> 600 mm) | — |
| Reg. 688 elementos de inspección, 2.4, p. 59 | 70 m para 100 – 400 mm; 100 m para visitables > 700 mm; 150 m para > 1 000 mm. Limpieza manual 50 – 70 m; mecánica 100 – 150 m; visitables 150 – 200 m | "70 metros para colectores de pequeño diámetro 100 mm a 400 mm" |

Otros datos del Reg. 688 de inspección (pp. 55–59): cámara de 1,20 m de base (acepta 1,0 m), boca 0,60 m, fondo con
pendiente ≥ 2 %; TiL-R con desnivel < 0,70 m y profundidad ≤ 3,0 m; cajas de paso hasta 45°, profundidad ≤ 3,0 m,
no si la pendiente es < 0,70 % (150 mm) o < 0,50 % (200 mm); caída interior si H − (Dc − Da) < 0,80 m; caída
exterior entre 0,80 y 2,00 m.

### 3.8 Interceptores – NB 688, cap. 3, pp. 64–67

Contribución pluvial adicional ≤ 6 L/s·km; deflexión máxima 30°; tapa 0,60 m y chimenea 0,90 m; distancias en 3.7.

---

## 4. Alcantarillado pluvial – NB 688:2007 (cap. 4 y 6), Reg. 688 y Reg. Drenaje 2010

> Etiqueta en la app: **"NB 688 reglamento 2007 / Reglamento drenaje pluvial 2010; verificar contra NB 688:2023"**.

### 4.1 Caudal de diseño – NB 688, 4.4.3, pp. 69–70

- Método racional: Q = C·i·A (L/s, L/s·ha, ha) o Q = 0,278·C·i·A (m³/s, mm/h, km²); "adecuado para áreas de drenaje
  pequeñas hasta de 50 ha".
- Tabla 4.1: A < 50 ha → racional; 50 – 500 ha → racional modificado; > 500 ha → otros métodos (hidrograma
  unitario).
- Reg. Drenaje, 3.6 (cuencas urbanas): cuenca pequeña si tc < 1 h y/o A ≤ 2,5 km²; grande si tc > 12 h y/o
  A > 1 000 km². Racional modificado en 3.8.9.2 (p. 112) e hidrograma unitario (p. 113) — no transcritos.

### 4.2 Intensidad de lluvia – NB 688, 4.4.5, pp. 71–72 (ecuaciones verificadas en imagen, p. 71)

I = c·f^m / t^n (I en mm/h, t en min, f en años).

| Ciudad | Ecuación | Validez |
|---|---|---|
| El Alto | I = 101,3006·f^0,2897 / t^0,6670 | f < 2 años; tc inicial 10 min |
| El Alto | I = 113·f^0,6655 / t^0,8371 | f > 2 años |
| La Paz | I = 48,9213·f^0,1055 / t^0,2822 | 5 ≤ t ≤ 45 min; f ≥ 5 años |
| La Paz | I = 113,362·f^0,6655 / t^0,8371 | t > 5 min; f ≤ 5 años |
| Sucre | I = 180,2457·f^0,33096 / t^0,70310 | — |
| Oruro | I = 81,3954·f^0,31156 / t^0,68496 | — |
| Trinidad | I = 209,80·f^0,504 / t^0,637 | — |
| Santa Cruz | I = 393,70·f^0,3556 / t^0,7016 | p. 72 |

Intensidades de contribución (NB 688, p. 71): Oruro (390 mm/año) 62 L/s·ha; Cochabamba (460) 83; La Paz (580) 95;
Santa Cruz (1 100) 166; Cobija (1 750) 200. El Reg. Drenaje 2010 trae curvas IDF de más estaciones en su Anexo E
(no transcrito).

### 4.3 Período de retorno

NB 688, 4.4.6, p. 72: 1 – 2 años redes urbanas y suburbanas; 2 – 5 zonas residenciales y comerciales; 10 años
colectores de segundo orden; 20 – 50 emisarios; 100 ríos principales.

**Tabla 4.2, NB 688, p. 73 (= Reg. Drenaje Tabla 3.8, p. 95) – período de retorno o grado de protección (años)**
(verificada en imagen)

| Característica del área de drenaje | Mínimo | Aceptable | Recomendado |
|---|---|---|---|
| Tramos iniciales en zonas residenciales, área tributaria < 2 ha | 2 | 2 | 3 |
| Tramos iniciales en zonas comerciales o industriales, < 2 ha | 2 | 3 | 5 |
| Tramos con área tributaria entre 2 y 10 ha | 2 | 3 | 5 |
| Tramos con área tributaria > 10 ha | 5 | 5 | 10 |
| Canales abiertos en zonas planas que drenan > 1 000 ha (*) | 10 | 25 | 25 |
| Canales abiertos en zonas montañosas o a media ladera, > 1 000 ha | 25 | 25 | 50 |

(*) Parte revestida a 10 años, más borde libre a 100 años. Reg. Drenaje: el período adoptado "debe ser igual o mayor
al presentado en la tabla 3.8". El Reg. Drenaje (Tabla 3.6, p. 95) agrega Tr según vida útil y riesgo admisible
(p. ej. riesgo 0,10 y 25 años de vida útil → Tr = 238 años); no se usa como mínimo normativo.

**Tabla 4.3, NB 688, p. 73 – factor de reducción por área**: 50 – 100 ha 0,99; 100 – 200 ha 0,95; 200 – 400 ha 0,93;
400 – 800 ha 0,90; 800 – 1 600 ha 0,88.

### 4.4 Coeficiente de escorrentía C

C ponderado por áreas (NB 688, 4.4.8, p. 74).

**Tabla 4.4, NB 688, p. 74 – según tipo de zona**

| Zona | C |
|---|---|
| Zonas centrales densamente construidas, con vías pavimentadas | 0,70 – 0,90 |
| Zonas adyacentes al centro | 0,70 |
| Zonas residenciales con construcciones cerradas y vías pavimentadas | 0,65 |
| Zonas residenciales medianamente habitadas | 0,55 – 0,65 |
| Zonas residenciales de pequeña densidad | 0,35 – 0,55 |
| Barrios con jardines y vías empedradas | 0,30 |
| Superficies arborizadas, parques, jardines, campos deportivos | 0,10 – 0,20 |
| Zonas rurales | 0,40 – 0,60 |

**Tabla 4.5, NB 688, p. 75 – según tipo de superficie**

| Superficie | C |
|---|---|
| Tejados | 0,70 – 0,95 |
| Vías empedradas | 0,25 – 0,40 |
| Pavimentos y superficies de hormigón | 0,40 – 0,50 *(así impreso; bajo frente a la Tabla 3.10 del Reg. Drenaje)* |
| Vías y paseos enripiados | 0,15 – 0,30 |
| Superficies no pavimentadas, lotes vacíos | 0,10 – 0,30 |
| Parqueos, jardines, gramados | 0,00 – 0,25 |

**Reg. Drenaje, Tabla 3.9, p. 96 – C para Tr 5 – 10 años (PMSP, Wilken 1978)**: edificación muy densa 0,70 – 0,95;
no muy densa 0,60 – 0,70; con pocas superficies libres 0,50 – 0,60; con muchas superficies libres 0,25 – 0,50;
suburbios con alguna edificación 0,10 – 0,25; bosques, parques y campos de deporte 0,05 – 0,20.

**Reg. Drenaje, Tabla 3.10, p. 96 – valores medios (ASCE Manual Nº 37)** (OCR cotejado con el texto): comercial
centro 0,70 – 0,95, alrededores 0,50 – 0,70; residencial unifamiliar 0,30 – 0,50, predios aislados 0,40 – 0,60,
predios "germinados" 0,60 – 0,70, suburbano 0,25 – 0,40; industrial poco denso 0,50 – 0,80, muy denso 0,60 – 0,90;
parques y cementerios 0,10 – 0,25; campos de juego 0,20 – 0,40; pavimento asfaltado 0,70 – 0,95, hormigonado
0,80 – 0,95; aceras 0,85; tejados 0,75 – 0,95; césped sobre suelo permeable: pendiente < 2 % 0,05 – 0,10, 2 – 7 %
0,10 – 0,15, > 7 % 0,15 – 0,20. (Tablas 3.11 a 3.13: C rural, C según crecimiento urbano, Cv; no transcritas.)

### 4.5 Tiempo de concentración – NB 688, 4.4.9, pp. 75–77

- tc = te + tt; tt = Lc / (60·Vm).
- FAA: te = 0,707·(1,1 − C)·L^(1/2) / S^(1/3).
- Kerby: te = 1,44·(L·m / S^(1/2))^0,467. Tabla 4.6, m: superficie impermeable 0,02; suelo sin cobertura compacto y
  liso 0,10; superficie moderadamente rugosa 0,20; pastos ralos 0,30; arborización 0,70; pastos densos 0,80.
- SCS: te = L / (60·Ve), Ve = a·S^(1/2). Tabla 4.7, a: bosque denso 0,70; pastos y patios 2,00; áreas cultivadas en
  surcos 2,70; suelos desnudos 3,15; áreas pavimentadas y tramos iniciales de quebradas 6,50.
- Iteración hasta ± 10 %. Límites, p. 77: "tiempo de concentración mínimo en cámaras de arranque es 10 minutos y
  máximo 20 minutos. El tiempo de entrada mínimo es 5 minutos."
- Kirpich: **no está en la NB 688:2007**. Sí en el Reg. Drenaje, 3.8.8 b), p. 101 (verificado en imagen):
  tc = 3,989·L^0,77·S^−0,385 (tc en min, L en km, S en m/m); cuencas rurales de 3 – 10 % de pendiente y ≤ 0,5 km²;
  recomienda reducir tc un 40 % en cuencas urbanas. El Reg. Drenaje lista además California Culverts, DER/SP
  Kirpich, FAA, onda cinemática, SCS, Dooge, Bransby-Williams y Johnstone (p. 98; no transcritas).

### 4.6 Hidráulica de colectores pluviales – NB 688, 4.5, pp. 78–82, y Reg. Drenaje, 4.4, pp. 137–141

| Ítem | Valor | Documento, numeral, página | Cita |
|---|---|---|---|
| n de Manning (Tabla 4.8 NB 688 = Tabla 4.4 Reg. Drenaje) | Hormigón liso 0,011; hormigón con superficie de mortero 0,013; PVC 0,010; metal corrugado 0,024 | NB 688, 4.5.2, p. 78; Reg. Drenaje, 4.4.2, p. 137 | — |
| Diámetro mínimo | 200 mm (8"); 150 mm (6") en tramos iniciales, justificado | NB 688, 4.5.3, p. 78; Reg. Drenaje, 4.4.3, p. 137 | — |
| Tensión tractiva mínima | 1,5 Pa (transporte del 95 % del material granular) | NB 688, 4.5.4.1, p. 78; Reg. Drenaje, 4.4.4.1, p. 138 | "la tensión tractiva mínima admisible para sistemas de alcantarillado pluvial debe ser de 1,5 Pa" |
| Relación de caudales | Qp/Qll = 0,10 | NB 688, 4.5.5; Reg. Drenaje, 4.4.5, p. 139 | — |
| Velocidad máxima | 5,0 m/s con el caudal futuro | NB 688, 4.5.6, p. 82; Reg. Drenaje, 4.4.6, p. 141 | "velocidad en la tubería igual a 5,0 m/s para un caudal futuro de proyecto" |
| Tirante | Circulares como conductos libres; rectangulares con colchón de aire de 0,10 m | NB 688, 4.5.7; Reg. Drenaje, 4.4.7, p. 141 | — |
| Recubrimiento mínimo | 1,00 m; hasta 0,50 m justificado | NB 688, 4.6.1.1, p. 82; Reg. Drenaje, 4.5.1.1, p. 142 | — |
| Conexión domiciliaria pluvial | ≥ 100 mm | Reg. Drenaje, 4.5.1.2, p. 142 | — |
| Profundidad máxima | 6,00 m | NB 688, 4.6.2 | — |
| Secciones | Circular hasta 1,20 m (hasta 2,0 m); rectangular con lados ≤ 3,00 m; no canalizaciones abiertas en zona urbana | NB 688, 4.6.4 | — |
| Cámaras | 1,20 m de diámetro, boca 0,60 m | NB 688, 4.6.9, p. 83 | — |
| Caída máxima en cámara | 2,5 m (más, con estudio de disipación) | NB 688, 4.6.13, p. 84; Reg. Drenaje, 4.5.13, p. 143 | — |
| Velocidad máxima en canales revestidos | 5,0 m/s | NB 688, 6.9, p. 89 | "La velocidad máxima del agua no debe exceder de 5,0 m/s" |
| 8 m/s | **No encontrado** en NB 688:2007 ni en Reg. Drenaje 2010 | — | — |

**Tabla 4.5, Reg. Drenaje, p. 141 – pendiente mínima pluvial, Qp/Qll = 0,10, τ = 1,5 Pa, n = 0,013** (verificada en
imagen; S en ‰, V en m/s, Q en L/s a sección llena)

| D (plg) | D (m) | S (‰) | V | Q |
|---|---|---|---|---|
| 6 | 0,15 | 7,98 | 0,77 | 13,60 |
| 8 | 0,20 | 5,98 | 0,81 | 25,37 |
| 10 | 0,25 | 4,79 | 0,84 | 41,14 |
| 12 | 0,30 | 3,99 | 0,86 | 61,06 |
| 14 | 0,35 | 3,42 | 0,89 | 85,28 |
| 16 | 0,40 | 2,99 | 0,91 | 113,89 |
| 18 | 0,45 | 2,66 | 0,92 | 147,00 |
| 20 | 0,50 | 2,39 | 0,94 | 184,70 |
| 22 | 0,55 | 2,18 | 0,96 | 227,07 |
| 24 | 0,60 | 1,99 | 0,97 | 274,18 |
| 26 | 0,65 | 1,84 | 0,98 | 326,10 |
| 28 | 0,70 | 1,71 | 0,99 | 382,90 |
| 30 | 0,75 | 1,60 | 1,01 | 444,64 |
| 32 | 0,80 | 1,50 | 1,02 | 511,37 |
| 34 | 0,85 | 1,41 | 1,03 | 583,15 |
| 36 | 0,90 | 1,33 | 1,04 | 660,04 |
| 38 | 0,95 | 1,26 | 1,05 | 742,07 |
| 40 | 1,00 | 1,20 | 1,06 | 829,30 |

**Discrepancia:** la NB 688, Tabla 4.9 (p. 81) repite para el pluvial la Tabla 2.9 del sanitario (calculada con
τ = 1 Pa), en contradicción con su propio 4.5.4.1 (1,5 Pa). El Reg. Drenaje 2010 la corrige con la tabla de arriba.
Usar la del Reg. Drenaje.

**Tabla 4.10 NB 688, p. 81 (= Tabla 4.6 Reg. Drenaje, p. 141) – τ = 1,5 Pa; D en m**

| Qp/Qll | h/D | R/D | Smín (‰) | Vll (m/s) | Qll (m³/s) |
|---|---|---|---|---|---|
| 0,10 | 0,2136 | 0,1278 | 1,1964·D⁻¹ | 1,0559·D^0,1667 | 0,8293·D^2,1667 |
| 0,15 | 0,2618 | 0,1525 | 1,0027·D⁻¹ | 0,9666·D^0,1667 | 0,7592·D^2,1667 |
| 0,25 | 0,3408 | 0,1895 | 0,8069·D⁻¹ | 0,8671·D^0,1667 | 0,6811·D^2,1667 |
| 0,35 | 0,4084 | 0,2175 | 0,7030·D⁻¹ | 0,8094·D^0,1667 | 0,6357·D^2,1667 |

### 4.7 Sistema combinado y obras especiales – NB 688, caps. 5 y 6, pp. 86–90

Combinado: si el caudal sanitario > 5 % del pluvial, se suman (p. 86). Caídas > 0,75 m con bajante ≥ 200 mm;
> 900 mm con transición escalonada. Canales con pendiente ≤ 8 %: borde libre ≥ 30 % del tirante; cerrados con
tirante ≤ 90 %. Disipadores: de impacto para ≤ 5,0 m³/s, de resalto para > 5,0 m³/s; velocidad aguas abajo
≤ 1,5 m/s; entrega revestida 20 m y protección 50 m. Sifones invertidos D ≥ 150 mm. Quebradas no urbanizables:
frecuencia mínima 5 años.

### 4.8 Cunetas y sumideros – Reg. 688 de cunetas y sumideros, pp. 193–217

- Izzard: Qo = 0,375·I^(1/2)·(z/n)·yo^(8/3) (m³/s; 375 si Q en L/s). Pendiente transversal 2 %; interceptar del
  orden de 100 L/s. Capacidad admisible Qadm = F·Qo (Figura 6, p. ej. F = 0,80).
- Tabla 1, n de cunetas: hormigón con buen acabado 0,012; asfalto liso 0,013; asfalto áspero 0,016; lechada
  frotachada 0,014; alisado 0,016; áspero 0,020; adoquines 0,020; sumar 0,002 – 0,005 si la pendiente es ≤ 2 %.
- Tabla 2, p. 200 (máx / mín / usual): pendiente longitudinal del pavimento – / – / 0,4 %; transversal del pavimento
  2,5 / 1,0 / 2,0 %; transversal de la cuneta 10,05 *(sic)* / 2,0 / 5,0 %; Manning 0,025 / 0,012 / 0,016; altura del
  cordón 0,20 / 0,10 / 0,15 m; agua en el cordón máx 0,13 m; velocidad en la cuneta 3,0 / 0,75 m/s; ancho de cuneta
  0,60 m sin estacionamiento y 0,90 m con estacionamiento.
- Tipos: de ventana (longitud ≥ 1,5 m, depresión ≥ 2,5 cm, no en pendiente > 3 %); de reja (pendiente ≥ 3 %,
  separación entre barras ≤ 2,5 cm); combinado (área efectiva 67 %). Elección: lateral con I ≤ 5 %, reja con
  I ≥ 10 %, combinado con 5 – 10 %.
- Espaciamiento, 4.4, pp. 206–207: pares cada 40 – 60 m o cada 300 – 800 m². Tabla 3: pendiente 0,4 % → 50 m;
  0,4 – 0,6 % → 60 m; 0,6 – 1,0 % → 70 m; 1,0 – 3,0 % → 80 m; calles de más de 20 m de ancho: máx 50 m.
- Conexión del sumidero: D ≥ 200 mm, pendiente > 2 %, longitud ≤ 15 m.
- Ventana en pendiente (4.5.1): L 0,60 – 1,50 m; Hsiung-Li Q/L = (K + C)·√(g·y³), K = 0,23 (z = 12) y 0,20 (z = 24 y
  48), C = 0,45/1,12^M, M = L·F²/(a·tg θ).
- Puntos bajos (verificado en imagen): ventana como vertedero Q/L = 1,703·√(y³); como orificio
  Q/L = 3,101·h·√(y − 0,5·h); reja como vertedero (y ≤ 12 cm) Q/P = 1,655·√(y³); como orificio (y ≥ 42 cm)
  Q/A = 2,91·√y; coeficiente de seguridad 2,0.
- Tabla 4, coeficientes de seguridad: punto bajo – simples 1,25, rejas 2,00, combinados 1,50; punto intermedio –
  simples 1,25, reja longitudinal 1,65, reja transversal 2,00, combinado longitudinal 1,50, combinado transversal
  1,80.

### 4.9 Cambio climático en la lluvia de diseño (Bolivia)

**No encontrado.** Ni la NB 688:2007 ni el Reg. Drenaje 2010 traen un factor de mayoración por cambio climático
(el "factor climático Y" del Reg. Drenaje, p. 116, es un parámetro de un método hidrológico, no un ajuste por
cambio climático). Ver referencias internacionales en 6.3.

---

## 5. Valores buscados y no encontrados en los textos bolivianos

1. Caudal mínimo por tramo en alcantarillado sanitario (1,5 o 2,0 L/s): no está en NB 688:2007 ni en sus reglamentos.
2. Velocidad máxima pluvial de 8 m/s: no está (el valor es 5,0 m/s).
3. Porcentaje fijo de pérdidas o agua no contabilizada (NB 689 lo deja como porcentaje a justificar).
4. Relación altura/diámetro de tanques.
5. Desnivel fijo entre cámaras rompe-presión.
6. Kirpich en la NB 688:2007 (solo está en el Reg. Drenaje 2010).
7. Factor de cambio climático boliviano para curvas IDF.
8. **Todo valor de la NB 688:2023** (vigente): no se tiene el texto.

---

## 6. Referentes vecinos e internacionales (NO son norma boliviana; sin verificar en texto oficial)

Confianza de toda esta sección: **fragmento** (resultados de búsqueda o copias no oficiales). No programar sin
leer el texto oficial.

### 6.1 Colombia – RAS, Resolución 0330 de 2017 (modificada por la Res. 0799 de 2021)
PDF: https://normas.cra.gov.co/gestor/docs/pdf/resolucion_minviviendact_0330_2017.pdf

Período de diseño 25 años (art. 40). Dotación neta máxima: > 2 000 m s. n. m. 120; 1 000 – 2 000: 130; < 1 000: 140
L/hab·d (art. 43). Pérdidas técnicas ≤ 25 % (art. 44). Presión dinámica mínima 10 m.c.a. (≤ 12 500 hab) y 15 m.c.a.
(> 12 500); estática máxima 50 m.c.a. Diámetro mínimo de red 75 mm urbano, 50 mm rural. Sanitario: diámetro
interno mínimo 170 mm (conexión 140 mm); esfuerzo cortante mínimo 1,0 Pa; velocidad máxima 5,0 m/s; tirante ≤ 80 %;
caudal mínimo 1,5 L/s. Pluvial: esfuerzo cortante mínimo 2,0 Pa; Tr 3 años (residencial < 2 ha) y 5 años
(comercial < 2 ha y 2 – 10 ha); tc mínimo entre 3 y 10 min.

### 6.2 Perú – RNE (DS 010-2009-VIVIENDA)

OS.050: presión estática máxima 50 m; dinámica mínima 10 m (piletas 3,50 m); velocidad máxima 3 m/s (5 m/s
justificado); diámetro mínimo 75 mm vivienda. OS.070: tensión tractiva mínima 1,0 Pa con n = 0,013; caudal mínimo
1,5 L/s; conexión ≥ 100 mm, principales ≥ 160 mm. OS.060: método racional en cuencas ≤ 13 km²; Tr 2 – 10 años
(sistema menor) y 25 años (mayor); velocidad mínima 0,90 m/s a tubo lleno; C de asfalto 0,73 (2 años) a 0,95 (100).
Enlaces: OS.050 https://cdn-web.construccion.org/normas/rne2012/rne2006/files/titulo2/03_OS/RNE2009_OS_050.pdf ;
OS.070 https://cdn.www.gob.pe/uploads/document/file/2366336/23%20OS.070%20REDES%20DE%20AGUA%20RESIDUALES%20DS%20N%C2%B0%20010-2009.pdf ;
OS.060 https://www.saludarequipa.gob.pe/desa/archivos/Normas_Legales/saneamiento/OS.060.pdf

### 6.3 Factores de cambio climático para la lluvia de diseño (internacional)

- Environment Agency (Inglaterra), guía 2016, intensidad pico, horizonte 2080s: central +20 %, upper end +40 %
  (reemplazada en mayo de 2022 por valores por cuenca, UKCP18, hasta ~+50 % upper end para AEP 1 %):
  https://www.gov.uk/guidance/flood-risk-assessments-climate-change-allowances
- Dinamarca, SVK Skrift 30 (2014): factor 1,2 (T = 2 años), 1,3 (T = 10), 1,4 (T = 100); modelo regional
  reemplazado por Skrift 32 (2023).

### 6.4 Herramientas

- EPANET: última versión oficial EPA 2.2 (2020; manual EPA/600/R-20/133); línea OWA en GitHub 2.3.x
  (https://github.com/OpenWaterAnalytics/epanet/releases). Formato .inp de texto con secciones [JUNCTIONS],
  [RESERVOIRS], [TANKS], [PIPES], [PUMPS], [VALVES], [OPTIONS]; en 2.2, DEMAND MODEL (DDA/PDA).
- SWMM: 5.2.4 (agosto de 2023); User's Manual 5.2, EPA/600/R-22/030:
  https://www.epa.gov/system/files/documents/2022-04/swmm-users-manual-version-5.2.pdf

---

## 7. PDF usados

- NB 689:2004 norma: https://www.anesapa.org/data/files/NB689AguaPotableNORMA.pdf
- Reglamento NB 689, vol. 1: https://www.anesapa.org/data/files/NB689AguaPotableREGLAMvol01.pdf
- Reglamento NB 689, vol. 2: https://www.anesapa.org/data/files/NB689AguaPotableREGLAMvol02.pdf
- NB 688:2007 + reglamentos: https://www.anesapa.org/data/files/NB688.pdf
- Reglamento de drenaje pluvial urbano (2010): https://www.anesapa.org/data/files/RegDrenaje-Ago2010.pdf
- Otros: Reglamento Nacional de Instalaciones Sanitarias (2011) https://www.anesapa.org/data/files/REGInsSanitarias-jul2011.pdf ;
  SIARH NB 689 https://datos.siarh.gob.bo/biblioteca/230 ; NB 688 https://datos.siarh.gob.bo/biblioteca/282
