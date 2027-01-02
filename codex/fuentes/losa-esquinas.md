# Ficha · Losa sobre vigas o muros: refuerzo de las esquinas exteriores

Fuente: NSR-10 Título C, C.13.3.6 (PDF p. 264, hoja C-252) y su comentario (PDF pp. 264–265). La norma es la adaptación del ACI 318-08. Las demás reglas de armado son las de `losa.md`.

## 1. Qué pide la norma

| Artículo | Regla |
|---|---|
| C.13.3.6 | Las esquinas exteriores de losas sobre muros de borde, o con alguna viga de borde de αf > 1.0, llevan refuerzo arriba y abajo. |
| C.13.3.6.1 | Arriba y abajo debe resistir un momento igual al positivo máximo por unidad de ancho del panel. |
| C.13.3.6.2 | Arriba el momento gira alrededor de un eje perpendicular a la diagonal de la esquina; abajo, de uno paralelo a ella. |
| C.13.3.6.3 | Se extiende desde la esquina, en cada dirección, 1/5 de la luz más larga. |
| C.13.3.6.4 | Barras arriba paralelas a la diagonal y abajo perpendiculares. O bien dos capas paralelas a los bordes, arriba y abajo. |
| CR13.3.6 | La esquina tiende a levantarse; si el muro o la viga lo impide, aparecen esos momentos. El refuerzo a flexión en las dos direcciones puede servir para cumplir. |
| C.13.3.1 y C.13.3.2 | Cada capa lleva al menos el acero mínimo de C.7.12.2.1 y separación no mayor que 2h. La app usa además 450 mm. |
| C.13.3.3 y C.13.3.4 | Las barras se anclan en la viga o el muro de borde: 150 mm o más las de abajo, con gancho o doblez las de arriba. |

## 2. Qué esquinas son exteriores

Las que unen dos bordes discontinuos. En la lámina lb es horizontal y la vertical; N es el borde largo de arriba y E el corto de la derecha. Los bordes continuos de cada caso son los de `bordes` en `memoriaPanel.js`.

| Caso | Esquinas |
|---|---|
| 1 | NE, SE, SO, NO |
| 4 | SO |
| 6 | SE, SO |
| 7 | SO, NO |
| 2, 3, 5, 8, 9 | ninguna |

El método de C.13.9 ya exige bordes rígidos (αf ≥ 2 o muros). Por eso el refuerzo es obligatorio en esos casos y la app no lo pregunta.

## 3. Cálculo (opción de dos capas paralelas a los bordes)

- `M = max(MaPos, MbPos)`, kN·m/m. `lado = lb/5`, m.
- Cada capa se diseña para todo `M` por metro de ancho, con `dA` la paralela a la luz corta y `dB` la paralela a la larga.
- **Arriba:** dos capas nuevas, con la misma regla de armado de las franjas (`armarFranja`). Las barras de borde discontinuo no se descuentan, porque su longitud la fija el proyectista y puede no llegar a `lb/5`. Queda del lado seguro.
- **Abajo:** las barras del panel van de borde a borde y pasan por la esquina, así que cuentan (CR13.3.6).
  - `As` = acero requerido para `M` en esa dirección, con el mínimo.
  - `AsAdicional = max(0, As − AsProvisto del panel)`.
  - Si `AsAdicional > 10⁻⁶ mm²/m`: `s = min(1000·Ab/AsAdicional, sMax)`, hacia abajo a múltiplos de 10 mm. Con menos de 10 mm no hay armado viable y no cumple.
  - `φMn` y `εt` se revisan con la suma de los dos aceros.
- Cumple si en las cuatro capas `φMn ≥ M` y `εt ≥ 0.004`. El panel solo cumple si cumplen sus esquinas.

## 4. Piezas

Barras rectas de `lado` metros desde la cara de la viga o el muro. Por capa y esquina: `floor(lado/s) + 1`. El diámetro es el del panel. Ganchos y anclajes se suman aparte, como en las demás barras.

## 5. Ejemplo para comprobar

f'c = 25 MPa, fy = 420 MPa, recubrimiento 20 mm, Ø10, muerta adicional 1.5 kN/m². Calculado con `validar_losa.py`.

| Dato o resultado | Caso 1 · 4 × 5 m, h 160, viva 2 | Caso 7 · 5 × 5 m, h 150, viva 14 |
|---|---|---|
| MaPos / MbPos (kN·m/m) | 10.04 / 6.44 | 22.05 / 24.65 |
| M (kN·m/m) y lado (m) | 10.04 y 1.00 | 24.65 y 1.00 |
| Superior corta: As, s, φMn | 288 mm²/m, 270 mm, 14.53 | 545.17, 140, 25.33 |
| Superior larga: As, s, φMn | 288, 270, 13.43 | 597.74, 130, 24.90 |
| Inferior corta: panel, adicional, s | 290.89, 0, no lleva | 490.87, 54.30, 300 |
| Inferior larga: panel, adicional, s | 290.89, 0, no lleva | 604.15, 0, no lleva |

## 6. Lo que no cubre

Las barras diagonales, que la norma admite, no se dibujan. La luz más larga se toma como la luz libre larga, que es la que usa el método C.13.9.
