# Columnas de acero armadas y columnas de madera: ficha de fuentes

Pedido: «Columnas, tipos de secciones madera y acero, solo con perfiles armados, con material disponible en Bolivia.»

## Documentos

| Clave | Documento | Uso |
|---|---|---|
| APNB-A | IBNORCA, APNB 1225004-1 «Estructuras de Acero» (anteproyecto, norma en estudio; basado en ANSI/AISC 360) | Tabla B4.1a (p. 64-65), E.1 a E.4 (p. 82-85), E.6 (p. 86-91) |
| ONUDI | ONUDI, «Normas y reglamentos para el diseño y construcción con madera en Latinoamérica y el Caribe», tabla 2 (p. 46), que cita ININVI NTE 101 (1988) | Esfuerzos admisibles y módulos de los grupos A, B y C |
| UAGRM | Hoyos, «Estructuras de madera», UAGRM, **según la transcripción entregada por el usuario** (el documento original no se pudo abrir) | Esbeltez, clasificación, fórmulas y K |
| ACERO-U | Archivo del usuario «Acero estructural en Bolivia» | Calidades (A36: Fy 250) y perfiles que se consiguen |

## Acero: alcance

Solo compresión axial centrada (capítulo E). Cuatro formas armadas:

| Forma | Piezas | Unión |
|---|---|---|
| `cuatro-angulares` | 4 L de alas iguales en las esquinas | celosía en las cuatro caras |
| `dos-canales` | 2 canales, alas hacia adentro o hacia afuera | celosía en dos caras |
| `cajon` | 4 planchas de igual espesor | soldadura continua |
| `i-soldada` | 3 planchas | soldadura continua |

- **Ángulos y planchas:** propiedades por geometría exacta, sin redondeos de laminación (del lado seguro: L100×6 da 9,14 kg/m y el
  catálogo 9,26).
- **Canales:** área, inercias y centroide los escribe el usuario desde el catálogo del proveedor. El archivo del usuario solo trae
  altura, ala y peso: **no se incluye una tabla de inercias que no se verificó**.
- E = 200 000 MPa, G = 77 200 MPa, φc = 0,90.
- **Elementos esbeltos** (E.7) fuera de alcance: si una pared supera λr, no hay resistencia y se pide mayor espesor.
- **Pandeo torsional** (E4-4): solo en la I soldada. El cajón es cerrado y las celosías triangulan la sección.
- **Esbeltez modificada** (E6-1, E6-2): se aplica al eje cuyo pandeo deforma la celosía, con Ki = 0,86 («otros casos»), a = distancia
  entre nudos sobre un mismo cordón y ri = radio mínimo del componente. E.6 dice «dos secciones»; para cuatro angulares se
  aplica por cara (criterio del proyectista, declarado en la memoria).
- **Componente** (E.6.2): a/ri ≤ 3/4 de la esbeltez que controla. **Miembro:** KL/r ≤ 200.
- **Celosía** (E.6.2 g, h): cortante del 2 % de φPn, repartido en las dos caras paralelas; L/r ≤ 140 (simple) o ≤ 200 (doble); en la doble
  la longitud es 70 %. Se recomienda ≥ 60° (simple) y ≥ 45° (doble) con el eje del miembro, y celosía doble o de angulares si la
  distancia entre líneas pasa de 400 mm: son **avisos**, porque el texto dice «preferiblemente».
- **Placas de asiento** (E.6.2 f): extremas de longitud ≥ distancia entre líneas de unión; intermedias, la mitad. El texto dice espesor
  «no menor que un quinto» de esa distancia, lo que daría placas de 60 mm para 300 mm. Parece una errata y **no se verifica**: la memoria
  informa la longitud, transcribe la frase y pide que el proyectista fije el espesor.
- **No incluye:** flexión (capítulos F y H), columnas solo con presillas, soldaduras y pernos (J), placa base (J.8), pórticos (C).

## Madera

Esfuerzos **admisibles** (cargas de servicio, sin mayorar), kg/cm² → MPa × 0,0980665. ONUDI confirma los 21 valores del archivo.

| | fm | ft | fc‖ | fc⊥ | fv | Emín | Eprom |
|---|---|---|---|---|---|---|---|
| A | 210 | 145 | 145 | 40 | 15 | 95 000 | 130 000 |
| B | 150 | 105 | 110 | 28 | 12 | 75 000 | 100 000 |
| C | 100 | 75 | 80 | 15 | 8 | 55 000 | 90 000 |

λ = K·L/r, r = lado/√12 (o D/4 en circular). Corta λ ≤ 34,64: fc = fc‖. Intermedia hasta λc = 2,22·√(Emín/fc‖): fc = fc‖·[1 − ⅓(λ/λc)⁴].
Larga: fc = π²·Emín/(3λ²). λ ≤ 100 definitiva, ≤ 150 provisional. Las dos ramas empalman en λc (⅔·fc‖), y la larga es Euler con factor 3.

K recomendado: articulada–articulada 1,00; empotrada–empotrada 0,65; empotrada–articulada 0,80; empotrada–libre 2,10; con desplazamiento 1,20 y 2,00.

Apoyo sobre madera: N/área ≤ fc⊥. **No incluye** flexocompresión: el amplificador del manual de la JUNAC no se pudo leer. El grupo lo elige el
usuario: ninguna fuente leída asigna grupo a tajibo, almendrillo u otra especie boliviana.

Reproduce la tabla del archivo del usuario: A λ=100 → 31,3; B λ=60 → 68,5; C λ=50 → 65,5 kg/cm².
