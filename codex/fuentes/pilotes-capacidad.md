# Pilotes: capacidad geotécnica a compresión, grupo y fricción negativa

Pedido: «Todas las tipologías, con y sin pilotes», «un motor completo como GEO5». El cabezal ya existe; faltaba la capacidad del pilote.

## Documentos leídos

| Clave | Documento | Uso |
|---|---|---|
| ALVA | J. Alva Hurtado, «Cimentaciones Profundas» (UNI, Lima) | Qs = α·c·As, Nc = 9, α = 0,45 excavado con tope de 100 kPa, Qadm, fricción negativa, separación, densidades por φ |
| FINE | Ayuda en línea de GEO5, «NAVFAC DM 7.2» (Fine), que cita NAVFAC DM 7.2, 1984 | Nq, K, δ, α, profundidad crítica, bloque y eficiencia del grupo |
| MAN13 / MAN17 | Manuales de ingeniería GEO5 n.º 13 y n.º 17 | Ejemplos de contraste |
| NSR | NSR-10 C.15.11.3 | Límite de esfuerzo del pilote de hormigón: 0,25·f’c·Ag en servicio |

El original de NAVFAC DM 7.2 no se abrió: se cita «según la ayuda de GEO5».

## Reglas

- **Esfuerzo efectivo** σ'v lineal por tramos; γ sobre el nivel freático y γsat − 9,81 debajo.
- **Fuste cohesivo:** α·cu·As. Excavado: α = 0,45 y adhesión ≤ 100 kPa (ALVA). Hincado: tabla NAVFAC interpolada en cu, hasta 192 kPa.
- **Fuste granular:** K·σ'v·tan δ·As, con σ'v constante bajo la profundidad crítica.
- **Punta:** 9·cu·Ab (con L/d ≥ 4) o Nq·σ'v·Ab con el mismo tope de profundidad crítica. MAN13 no limita la punta: hay una opción para reproducirlo.
- **Profundidad crítica** = kdc·d: 10 (suelta), 15 (media), 20 (densa). Densidad según φ, como el gráfico de ALVA: < 30°, 30° a 36°, > 36°.
- **K a compresión:** excavado con d < 0,70 m: 0,7; mayor diámetro: lo da el estudio. Hincado: 1,0 (rango 1,0–1,5, extremo bajo); acero: 0,5 (perfil H, rango 0,5–1,0, extremo bajo).
- **δ:** 0,75·φ en hormigón y madera; 20° en acero.

| φ | 26 | 28 | 30 | 31 | 32 | 33 | 34 | 35 | 36 | 37 | 38 | 39 | 40 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Nq hincado | 10 | 15 | 21 | 24 | 29 | 35 | 42 | 50 | 62 | 77 | 86 | 120 | 145 |
| Nq excavado | 5 | 8 | 10 | 12 | 14 | 17 | 21 | 25 | 30 | 38 | 43 | 60 | 72 |

| cu (kPa) | 0 | 12 | 24 | 48 | 96 | 192 |
|---|---|---|---|---|---|---|
| α hormigón y madera | 0 → 1,00 | 1,00 | 0,96 | 0,75 | 0,48 | 0,33 |
| α acero | 0 → 1,00 | 1,00 | 0,92 | 0,70 | 0,36 | 0,19 |

La tabla sube de 0 a 1 entre cu = 0 y 12 kPa; se transcribe así.

- **Admisible:** el menor de (Qs + Qb)/2,5 y Qs/1,5 + Qb/3,0 (ALVA).
- **Fricción negativa** (ALVA): 0,45·H·α·(Cp + Cr)·S con α = 1. El tramo no aporta a Qs y la fuerza se suma a la carga.
- **Grupo, suelo granular o mixto:** La Barré (Converse-Labarre): η = 1 − ψ·[(nx−1)ny + (ny−1)nx]/(90·nx·ny), ψ = arctan(d/s) en grados. ALVA admite η = 1 en
  granular; se usa La Barré por ser más prudente.
- **Grupo, todo cohesivo:** el menor entre n pilotes aislados y el bloque: Rg = 2L(bx + by)·cus + Ncg·cub·bx·by; Ncg = 5(1 + 0,2bx/by)(1 + 0,2L/bx)
  si L/bx ≤ 2,5, y 7,5(1 + 0,2bx/by) si es mayor; bx es el lado menor. El bloque se toma a filo exterior de los pilotes (FINE lo toma un diámetro más
  afuera de los ejes: menos prudente).
- **Separación:** excavados, ≥ 3 diámetros entre ejes (ALVA).

## Contraste

MAN13 (d 1,0 m, L 12 m; 6 m de arcilla cu 50, α 0,60, γ 18,5 y 6 m de arena φ 29,5°, γ 17,5; kdc 1; Nq 10; coeficiente parcial 1,1): Rs 676,82 y Rb 1542,24 kN.
La formulación da 676,8 y 1542,2. MAN17: η La Barré 0,84 con 2×2.

En el archivo del usuario, la tabla del manual 17 dice 3502,91 / 8001,87 / 8863,55 kN; el manual dice 7491,90 / 20 840,41 / 19 501,36 kN para el grupo. No se usan.

## No incluye

Asentamiento (ALVA: en granular, el ensayo de carga es el único método confiable), carga lateral, tracción, roca, fórmulas de hinca, CPT/SPT, licuación y capas
blandas bajo la punta. El peso propio del pilote se informa y no se descuenta.
