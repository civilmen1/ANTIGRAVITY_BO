# Nudo viga–columna de pórtico resistente a momento

Fuente: NSR-10, Título C (texto en español de ACI 318-08, SI). Leído por Claude en la imagen o el texto de cada página. Hormigón de peso normal.

| Tema | Regla | Artículo | Página |
|---|---|---|---|
| Columna fuerte–viga débil | ΣMnc ≥ 1.2·ΣMnb, en la cara del nudo y en las dos direcciones del plano | C.21-4, en C.21.6.2.2 (DES) y C.21.3.6.2 (DMO) | C-379, C-369 |
| Mnc | con la carga axial mayorada que da la menor resistencia a flexión | C.21.6.2.2 | C-379 |
| Mnb | cuenta el acero de la losa dentro del ancho efectivo si está desarrollado | C.21.6.2.2 | C-379 |
| Alcance en DES | pórticos con Pu > Ag·f'c/10 en alguna combinación | C.21.6.1 | C-378 |
| Si no cumple | se ignora la columna en rigidez y resistencia: C.21.13 (DES); en DMO, confinar hasta la cimentación y máximo 10 % de las columnas del piso | C.21.6.2.3, C.21.3.6.3 | C-379, C-370 |
| Fuerzas en el nudo | el acero de tracción de las vigas trabaja a 1.25·fy | C.21.7.2.1 | C-383 |
| Anclaje | la barra que termina en la columna llega a la cara lejana del núcleo confinado | C.21.7.2.2 | C-384 |
| Barra pasante | dimensión de la columna ≥ 20·db | C.21.7.2.3 | C-384 |
| Confinamiento | Ash de C.21.6.4.4 y separación de C.21.6.4.3 dentro del nudo | C.21.7.3.1 | C-384 |
| Cuatro vigas | con anchos ≥ 3/4 del de la columna, la mitad de Ash y separación de hasta 150 mm, en la altura de la viga más baja | C.21.7.3.2 | C-384 |
| Cortante | Vn = γ·√f'c·Aj, con γ = 1.7 (cuatro caras), 1.2 (tres, o dos opuestas), 1.0 (otros) | C.21.7.4.1 | C-385 |
| Cara confinada | la viga cubre al menos 3/4 de la cara | C.21.7.4.1 | C-385 |
| Aj | profundidad h por ancho efectivo: el de la columna, o el menor de b + h y dos veces la distancia menor del eje de la viga al lado de la columna | C.21.7.4.1 y figura CR21.7.4 | C-385 |
| φ del nudo | 0.85 | C.9.3.4(c) | C-127 |
| Gancho, DES | ldh = máx(fy·db/(5.4√f'c); 8·db; 150), hasta Ø36 | C.21-9 | C-386 |
| Nudo en DMO | estribos no menores que C.11-13 en la altura de la viga más alta | C.21.3.5.12 y C.11.10.2 | C-369, C-203 |

## Decisiones de Claude para la tarea 224

- `Mn(P)` es cóncava, así que la menor resistencia entre `PuMin` y `PuMax` está en uno de los dos extremos: se calculan ambos.
- El cortante sale del equilibrio del nudo: tracción de una viga más compresión de la opuesta menos el cortante de la columna superior, `ΣMpr/H`. `H` es la distancia entre puntos de inflexión. No se suma el momento que va de la cara al eje, lo que deja `Vcol` algo menor y el nudo del lado seguro. Sin columna superior, `Vcol = 0`.
- `√f'c` se limita a 8.3 MPa en la resistencia del nudo, como en C.11.1.2. Es más seguro.
- La mitad de Ash se usa solo si las cuatro vigas tienen la misma altura.
- En DMO la norma no exige la resistencia de C.21.7.4. Se muestra como referencia y no cambia el veredicto.
- En momento positivo no se cuenta el ala comprimida de la losa. El cambio en `Mnb` es pequeño, pero va en una nota.
