# Losa de cimentación

Ficha de la tarea 209. Norma: NSR-10 Título C (texto de ACI 318-08), la única completa en la biblioteca.

## 1. Lo que dice la norma

| Tema | Artículo | Regla |
|---|---|---|
| Combinaciones | C.9.2.1 | 1.4D y 1.2D + 1.6L |
| Presión del suelo | C.15.2.2, C.15.10.1, C.15.10.3 | Cargas de servicio y presión admisible. Distribución acorde con las propiedades del suelo y de la estructura |
| Método directo de losas | C.15.10.2 | No se admite en losas de cimentación |
| Acero mínimo | C.15.10.4, C.7.12.2 | Cuantía de retracción en cada dirección, sumando las dos caras; separación ≤ 450 mm |
| Altura | C.15.7 | ≥ 150 mm sobre el acero inferior |
| Cortante en una dirección | C.11.11.1.1, C.11.2.1.1 | A `d` de las caras; φ = 0.75 |
| Punzonamiento | C.11.11.2.1 | Menor de las tres ecuaciones, con αs 40, 30 o 20 |
| Momento en el perímetro | C.11.11.7.1, C.11.11.7.2 | Fracción `γv = 1 − γf` por excentricidad del cortante; `γf` de C.13.5.3.2 |
| Empalmes | C.12.15.1, C.12.2.4 | Clase B. Factor 1.3 en las barras superiores con más de 300 mm de hormigón debajo |
| Pasadores | C.15.8.2.1 | 0.005 del área de la columna |
| Módulo y Poisson del hormigón | C.8.5.1, CR8.5.1 | `Ec = 4700·√f′c` MPa; ν = 0.20 |

√f′c se limita a 8.3 MPa en cortante (C.11.1.2), no en `Ec`.

## 2. Modelo: placa sobre resortes

La losa es una placa delgada elástica apoyada en resortes independientes (Winkler). `k` es el coeficiente de balasto **del estudio geotécnico para el ancho real de la losa**; no se corrige ni se propone un valor.

- Malla rectangular con líneas en los bordes, los ejes y las caras de columna. Cada tramo se divide en `⌈tramo/malla⌉` partes iguales.
- Elemento rectangular de 12 grados de libertad: `w`, `w,x` y `w,y` en cada esquina. Polinomio `1, x, y, x², xy, y², x³, x²y, xy², y³, x³y, xy³`. Rigidez con integración de Gauss de 3 × 3.
- `D = Ec·h³/(12·(1 − ν²))`, sección bruta.
- Resorte en cada nodo: `k` por su área tributaria.
- Carga de columna en los nueve nodos de su sección, con pesos ¼-½-¼ en cada dirección (reparto uniforme con la regla del trapecio).
- Descenso `w` positivo. `Mx = −D·(w,xx + ν·w,yy)`, `My = −D·(w,yy + ν·w,xx)`, `Mxy = −D·(1 − ν)·w,xy`; positivo es tracción abajo. En cada nodo se promedian los elementos que lo tocan.
- Muerta y viva se resuelven aparte y se combinan.
- El peso propio y la sobrecarga son uniformes: pasan directo al suelo, sin flexión.

Presión de servicio: `q = k·w + γh·h + sobrecarga`. Asiento: `q/k`.

Comprobaciones:
- Carga puntual en una placa muy grande: `w0 = P·l²/(8·D)`, con `l = (D/k)^¼` (Westergaard). Con malla de `l/2`, el modelo da 0.4 % más.
- Suma de reacciones igual a la carga.
- Con losa muy rígida y suelo muy blando, la presión es la de la hipótesis rígida: `q = P/(A·B)·(1 ± 6ex/A ± 6ey/B)`.

## 3. Diseño

- **Fajas.** Faja de columnas: un cuarto de la luz a cada lado del eje, y hasta el borde en los ejes extremos. El resto es faja central.
- **Momento de la faja:** en cada línea de malla transversal, promedio a lo ancho de la faja de `máx(0; M + |Mxy|)` abajo y `máx(0; −M + |Mxy|)` arriba. Entre nodos es lineal. Se toma el mayor entre combinaciones y líneas; no cuentan las que caen dentro de una columna. Rige el mayor de todas las fajas del mismo tipo.
- **Acero:** por metro. Mínimo por cara: la mitad de la cuantía de retracción. Separación redondeada hacia abajo a 10 mm, ≤ 3h y 450 mm.
- **Cortante en una dirección:** la losa entera, cortada a `d` de cada cara de columna. `V` es la reacción acumulada menos las columnas que quedan a un lado. No cuentan las secciones a menos de `d` de otra columna.
- **Punzonamiento:** se prueban los perímetros posibles de cada columna (interior, borde, esquina) y rige el de mayor uso. `R` es `k·w` en el eje por el área encerrada. `V = Pu − R`. El momento en el centroide del perímetro es `M = Pu·(xc − xg) − R·(xa − xg)`: `xc` columna, `xa` centroide del área, `xg` centroide del perímetro. `vu = V/(bo·d) + Σ γv·M·c/J`, mayor valor en los vértices. `J` como en el comentario CR11.11.7.

## 4. Criterios de proyecto (no son de norma)

1. Losa rectangular de espesor constante, ejes ortogonales, una columna en cada cruce y todas iguales.
2. Las columnas entregan solo carga vertical. Los momentos y el sismo quedan fuera.
3. El voladizo de cada lado es igual en los dos extremos.
4. Contacto total en servicio. Si `q` sale negativa, el modelo lineal deja de valer.
5. Sin armadura de cortante: si no cumple, se aumenta `h`.
6. El asiento de Winkler no cuenta la influencia entre zonas cargadas ni la consolidación. Los asientos admisibles los fija el estudio geotécnico.
7. La memoria repite el cálculo con `k/2` y `2k`, porque `k` es el dato más incierto.
8. Barras corridas en todo el largo, arriba y abajo.
