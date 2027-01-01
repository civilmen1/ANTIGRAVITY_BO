# Unión columna–cimentación con momento

Ficha de la tarea 210. Norma: NSR-10 Título C (texto de ACI 318-08).

## 1. Lo que dice la norma

| Tema | Artículo | Regla |
|---|---|---|
| Momentos en la base | C.15.8.1.3 | El refuerzo que cruza la junta cumple C.12.17 |
| Acero mínimo en la junta | C.15.8.2.1 | 0.005 del área de la columna |
| Traslapo a tracción en columnas | C.12.17.2.2, C.12.17.2.3 | Clase B si se empalma más de la mitad de las barras o si el esfuerzo supera 0.5·fy |
| Clase B | C.12.15.1 | 1.3·ld, mínimo 300 mm, sin reducir por acero sobrante |
| Gancho en la zapata | C.12.5.2, C.12.5.3(a) | ldh = 0.24·fy·db/√f′c; factor 0.7 con 65 mm de recubrimiento lateral y 50 mm en la pata |
| Compresión en la zapata | C.12.3, C.12.1.1 | ldc; el gancho no cuenta |
| Flexión y axial | C.10.2, C.10.3.6, C.9.3.2 | Compatibilidad de deformaciones; φ de 0.65 a 0.90; tope axial 0.75 (NSR-10) |
| Cuantía | C.10.9.1 | Hasta 0.04 |
| Separación libre | C.7.6.3, C.7.6.4 | 1.5·db y 40 mm, también entre un traslapo y la barra vecina |
| Momento en el perímetro | C.11.11.7.1, C.11.11.7.2, CR11.11.7.2 | vu = Vu/(bo·d) + γv·Mu·c/J; γv = 1 − γf, con γf de C.13.5.3.2 |

## 2. Barras de la junta

Hay tracción si la resultante mayorada sale del núcleo de la columna: |Mx|/cx + |My|/cy > P/6. Si no la hay, siguen los pasadores mínimos a compresión.

Con tracción:

1. La sección de la junta es la columna con `n` barras iguales: `nx` en cada cara paralela a x y `ny` en cada cara paralela a y, esquinas incluidas; `n = 2·(nx + ny) − 4`. El eje de la barra está a `recubrimientoColumna + estriboColumna + dp/2` de la cara.
2. Separación de ejes mínima: `2·dp + máx(40; 1.5·dp)`, porque en el empalme hay dos barras juntas.
3. `0.005·Ag ≤ As ≤ 0.04·Ag`.
4. Para cada combinación se calculan `φMnx` y `φMny` con el axial `Pu` de esa combinación. Aprovechamiento: `|Mux|/φMnx + |Muy|/φMny ≤ 1`. La suma lineal es **criterio de proyecto**, del lado seguro: la superficie de interacción es convexa. Si `Pu` supera el tope axial, no cumple.
5. Se toma el menor `n` que cumple y, con ese `n`, el arreglo de menor aprovechamiento. Si dos quedan a menos de 1e-6, el de menor `nx`.
6. Traslapo: el mayor entre 1.3·ld (con f′c de la columna) y el de compresión, mínimo 300 mm.
7. Gancho: `h − recubrimiento − 2·db ≥ ldh` y, para compresión, el tramo recto ≥ ldc. No se reduce `ldh` por acero sobrante.

Las barras de la columna deben ser al menos las de la junta. La columna se diseña en FRAVA Columna.

`φMn` sale de `crearSeccion` de la app Columna. Contraste hecho con el validador, que resuelve la sección por su cuenta: columna de 40 × 40 cm, 4 y 3 Ø16 por cara, f′c 25, Pu 460 kN: 181.41 y 172.32 kN·m en los dos. Columna de 50 × 50 cm, 4 Ø25, Pu 1400 kN: 349.36 kN·m en los dos.

## 3. Punzonamiento con momento

Perímetro de columna interior a `d/2`, con `b1 = cx + d` y `b2 = cy + d`. En cada combinación se suman las dos direcciones, en la esquina más cargada.

- `J = d·b1³/6 + b1·d³/6 + d·b2·b1²/2`, y `γv = 1 − 1/(1 + ⅔·√(b1/b2))`. Para el otro eje se cambian los lados.
- **Zapata:** pasa por el perímetro lo de la columna menos lo que toma el suelo encerrado: `V = P·(1 − b1·b2/(B·L))`, `M = Mx·(1 − b1³·b2/(B³·L))`. Si hay despegue en esa combinación no se descuenta el suelo.
- **Cabezal:** cortante y momento de las reacciones de los pilotes que quedan fuera del perímetro, con la misma fracción de C.15.5.4.

La comprobación con presión máxima uniforme se mantiene: las dos deben cumplir.

## 4. Límites

Columna rectangular centrada con cargas verticales y momentos en los dos ejes. No cubre tracción axial neta, sismo (C.21.12), cortante por fricción en la junta (C.15.8.1.4: la app no pide fuerza horizontal), zapata corrida bajo muro, combinada ni medianera.
