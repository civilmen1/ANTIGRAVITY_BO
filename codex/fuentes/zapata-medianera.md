# Zapata medianera con viga de enlace

Ficha de la tarea 207. La biblioteca trae los requisitos de la norma, pero **no** un procedimiento resuelto para este tipo de zapata. El reparto de cargas se deduce aquí por estática y se declara como hipótesis.

## 1. Lo que dice la norma (NSR-10 Título C, texto de ACI 318-08)

| Tema | Artículo | Regla |
|---|---|---|
| Distribución de presiones | C.15.10.1 y su comentario | Cualquier hipótesis compatible con el suelo, la estructura y la mecánica de suelos. No fija procedimiento. |
| Método Directo | C.15.10.2 | No se usa en zapatas combinadas ni losas de cimentación. |
| Dimensión de la viga | C.15.13.3.1 | Mayor dimensión ≥ luz/20 (DES), luz/30 (DMO), luz/40 (DMI). |
| Acero longitudinal | C.15.13.2 | Continuo y capaz de desarrollar fy por anclaje en la columna exterior del vano final. |
| Estribos | C.15.13.4 | Cerrados en toda la longitud, a no más de la mitad de la menor dimensión ni de 300 mm. |
| Fuerza axial sísmica | C.15.13.1(a) | Remite a A.3.6.4.2, que **no** está en la biblioteca: queda fuera y la app lo avisa. |
| Flexión, cortante y fisuración | C.10.2 a C.10.6, C.11 | Los de una viga: los mismos de FRAVA Viga (`codex/fuentes/viga.md` §10). |
| Zapatas | C.15.4 a C.15.8, C.7.12.2 | Los de `codex/fuentes/zapata.md`. |
| Gancho | C.12.5 | ldh con 0.7 si el recubrimiento lateral es ≥ 65 mm. |

DES, DMO y DMI son categorías colombianas. Los elige el calculista; la app no las asocia a zonas de Bolivia.

## 2. Hipótesis

1. La viga es rígida y no se apoya en el suelo entre zapatas (material compresible debajo).
2. La zapata exterior no gira: su presión es uniforme.
3. Las columnas entregan solo carga vertical. Los momentos de columna quedan fuera.
4. El peso propio de la viga entre zapatas se reparte por mitades. El relleno sobre ese tramo lo toma el suelo.
5. La viga cruza toda la zapata exterior, desde el lindero, y termina en la cara interior (derecha) de la columna 2.

## 3. Estática

`x` desde el lindero. `e = B1/2 − a1`.

- Momentos respecto al eje de la columna 2: `R1·(s − e) = P1·s` → `R1 = P1·s/(s − e)`.
- `ΔR = R1 − P1 = P1·e/(s − e)`; la columna 2 se alivia: `R2 = P2 − ΔR`.
- Bajo la zapata exterior, `w = R1/B1`: `V(x) = w·x − P1` y `M(x) = P1·(x − a1) − w·x²/2` (tracción arriba positiva).
- Cortante nulo en `x0 = P1/w`. El momento de diseño está en `máx(x0; a1 + c1x/2)`.
- Entre zapatas `V = ΔR`. El momento baja linealmente hasta cero en el eje de la columna 2.

Comprobación: en `x = a1 + s`, `M = P1·s − R1·(a1 + s − B1/2) = P1·s − R1·(s − e) = 0` ✔.

## 4. Criterios de proyecto (no son de norma)

- El alivio `ΔR` **no** se descuenta en la zapata interior: se diseña con `P2` completa.
- Levantamiento de la columna 2: `ΔR` mayorada ≤ `0.9·PD2`, sin contar pesos propios.
- Momento abajo de la viga: el mayor entre el voladizo hacia el lindero `w·(a1 − c1x/2)²/2` y el peso propio como tramo simple `Wv·Lc/8`.
- El cortante entre zapatas suma la mitad del peso propio de la viga.
- La zapata exterior trabaja como dos voladizos desde las caras de la viga. No hay punzonamiento: la viga la cruza entera y recibe la columna.
- Si la separación pasa de C.10.6.4, se agregan barras en la viga hasta cumplirla.
- El acero inferior de la viga va sobre las barras de la zapata exterior: su recubrimiento es `recubrimiento + diametro`.
