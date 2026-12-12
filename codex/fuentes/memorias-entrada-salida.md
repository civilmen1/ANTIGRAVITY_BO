# Datos de entrada y de salida en las memorias de cálculo de redes

Fuentes verificadas en los PDF oficiales (ANESAPA) el 2026-12-11:

- **NB 688 Reglamentos (2007).** Reglamento técnico de diseño para sistemas de alcantarillado condominial: §11 «Cálculo hidráulico» (p. 28) y **Cuadro 1 «Cálculo hidráulico para un proyecto de alcantarillado sanitario»** (p. 29, pág. PDF 159). Áreas tributarias: p. 27 (pág. PDF 157). Información básica por tramo: p. 38–39 (PDF 168–169).
- **Reglamento técnico de diseño de sistemas de drenaje pluvial urbano (agosto 2010).** §4.8 «Cálculo hidráulico de colectores» (p. 149) y **Cuadro 1 «Cálculo hidráulico para un proyecto de alcantarillado pluvial»** (p. 150, pág. PDF 152, escaneada). Anexo B.2 «Memorias de cálculo» (p. 256, PDF 258).
- **NB 689 Reglamentos, vol. 1 (2004).**
  - Aducción por gravedad: §3.5 (p. 142).
  - Red de distribución: §2.9 presiones (p. 290), §2.10 velocidades (p. 291), §2.12.2 redes cerradas (p. 292).

Búsqueda de planillas Excel en línea: no hay una planilla oficial boliviana descargable para NB 688 o NB 689. Las halladas son tesis y planillas de otros países (Pavco Wavin con RAS 0330/2017 de Colombia; TEC de Costa Rica; EPN de Ecuador). Sirven solo de referencia. **La referencia normativa son los Cuadros 1 citados.**

## Regla general (Reg. drenaje 2010, Anexo B.2)

> «Para que en el futuro eventualmente se pueda reconstituir los cálculos, todos los elementos básicos que dieron origen a estos deben estar contenidos en las memorias de cálculo de forma explícita […] En el caso que se utilice procesamiento automático de información, debe entregarse una descripción detallada de los principios en que se basa el procesamiento automático, así como una descripción de los datos de entrada y salida en el proceso.»

Consecuencia: cada memoria debe tener una sección **Datos de entrada** separada de **Resultados**. La sección de entrada lleva:

- la tabla de puntos tal como se ingresó (PUNTO, NORTE, ESTE, Z, DESCRIPCIÓN, ANT. 1–4 y columnas extra);
- los datos generales de la pantalla;
- el origen de cada valor por defecto.

## NB 688 · Cuadro 1 · Alcantarillado sanitario (26 columnas)

| N° | Columna | Unidad | Entrada / salida |
|---|---|---|---|
| 1–2 | Cámara De / A | N° | entrada (ANT. → PUNTO) |
| 3 | Identificación del área propia | tramo | entrada |
| 4 | Área tributaria propia A | ha | **entrada** |
| 5 | Área tributaria acumulada | ha | salida |
| 6 | Caudal unitario qu | L/s·ha | salida (QMH / ΣA) |
| 7–8 | Máxima agua residual doméstica: propio qu·A, acumulado | L/s | salida |
| 9–10 | Conexiones erradas: propio, acumulado | L/s | salida |
| 11–12 | Infiltración: propio, acumulado | L/s | salida |
| 13 | Caudal máximo Qmáx = 8 + 10 + 12 | L/s | salida |
| 14–15 | Cota terreno inicial, final | msnm | entrada (Z) |
| 16–17 | Cota solera inicial, final | msnm | salida |
| 18 | Longitud L | m | salida (de N, E) |
| 19 | Pendiente S | ‰ | salida |
| 20 | Diámetro D | m | salida (o entrada si se impone) |
| 21–22 | Sección llena: capacidad Qll, velocidad Vll | L/s, m/s | salida |
| 23 | Qp/Qll | — | salida |
| 24 | Velocidad real Vp | m/s | salida |
| 25 | Relación de tirante h/D | — | salida |
| 26 | Tensión tractiva | Pa | salida |

El caudal de cada tramo **puede** obtenerse por área tributaria: caudal unitario × área (Reg. p. 27, «pueden ser obtenidos»). La infiltración es por longitud: qinf en L/s/m (NB 688 Tabla 2.5).

## Reglamento drenaje 2010 · Cuadro 1 · Alcantarillado pluvial (26 columnas)

| N° | Columna | Unidad | Entrada / salida |
|---|---|---|---|
| 1–2 | Cámara De / A | N° | entrada |
| 3 | Identificación del área propia | tramo | entrada |
| 4 | Área tributaria propia A | ha | **entrada** |
| 5 | Área tributaria acumulada | ha | salida |
| 6 | Tiempo de entrada Te | min | salida (o entrada) |
| 7 | Tiempo en colector Tt | min | salida |
| 8 | Intensidad I | mm/h | salida |
| 9 | Coeficiente de escurrimiento C | — | **entrada** |
| 10 | Caudal máximo Qmax | L/s | salida |
| 11–12 | Cota terreno inicial, final | msnm | entrada (Z) |
| 13–14 | Cota solera inicial, final | msnm | salida |
| 15–16 | Altura de cámara inicial, final | m | salida |
| 17 | Caída | m | salida |
| 18 | Longitud L | m | salida |
| 19 | Pendiente S | ‰ | salida |
| 20 | Diámetro D | m | salida |
| 21–22 | Sección llena Qll, Vll | L/s, m/s | salida |
| 23 | Qp/Qll | — | salida |
| 24 | Velocidad real Vp | m/s | salida |
| 25 | h/D | — | salida |
| 26 | Tensión tractiva | Pa | salida |

## NB 689 · Red de distribución y aducción

**Red, entradas:**

- nudos (N, E, Z, demanda);
- tramos (de/a, material, C);
- reservorio con su nivel;
- población;
- caudal de diseño (QMH).

**Red, salidas a verificar:**

- **presión dinámica mínima con QMH:** 5 / 10 / 13 m.c.a. según población (§2.9 (1));
- **presión estática máxima:** 50 m.c.a., con excepciones hasta 70 (§2.9 (5–7));
- **velocidad:** 0,30–2,00 m/s (§2.10);
- **cierre por malla:** ≤ 0,10 m.c.a. y ≤ 0,10 L/s (§2.12.2 (2));
- **pérdida unitaria:** preferentemente ≈ 10 m/km (§2.12.2 (4)).

**Aducción a presión** (§3.5 (1)), elementos del diseño:

- trazado;
- caudal de diseño;
- cotas;
- material y clase de tubería;
- velocidad;
- diámetros mínimos;
- pendientes;
- cálculo hidráulico y pérdidas;
- presiones máximas y mínimas;
- accesorios;
- profundidad;
- cámaras.

Captación y conductos (§2.5.4 (3)): la memoria incluye criterios, fórmulas, tablas, ábacos y el trazado de la línea piezométrica.

## Diferencias con las memorias de FRAVA Agua (estado tras la tarea 081)

| Memoria | Falta respecto de la fuente |
|---|---|
| Todas | Sección «Datos de entrada» con la tabla de puntos ingresada (N, E, Z, ANT., columnas extra) y el origen de cada valor por defecto (Anexo B.2). |
| Sanitario | Entrada «Área tributaria propia (ha)» por tramo: hoy el caudal se reparte por longitud. Columnas 4–13 del Cuadro 1 (A propia y acumulada, qu, doméstico, conexiones erradas e infiltración propios y acumulados), cotas de terreno inicial y final, Qll, Vll y Qp/Qll. |
| Pluvial | Columnas L, cotas de terreno inicial y final, altura de cámara inicial y final por tramo, Qll, Vll y Qp/Qll. El resto ya existe repartido en dos tablas. |
| Red | Verificación por nudo y por tramo (OK / observación) de presión mínima, estática máxima y velocidad; cierre en L/s por malla junto al cierre en m. |
| Aducción | Ya cumple en lo esencial (perfil, piezométrica, presiones, accesorios, verificaciones, ariete); falta la tabla de puntos de entrada. |
