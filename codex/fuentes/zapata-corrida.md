# Zapata corrida bajo muro

Ficha de la tarea 208. Norma: NSR-10 Título C (texto de ACI 318-08), la única completa en la biblioteca.

## 1. Lo que dice la norma

| Tema | Artículo | Regla |
|---|---|---|
| Combinaciones | C.9.2.1 | 1.4D y 1.2D + 1.6L |
| Área de la base | C.15.2.2 | Cargas de servicio y presión admisible |
| Sección crítica a flexión | C.15.4.2 | Muro de hormigón: la cara. Albañilería: el punto medio entre el eje y el borde del muro |
| Sección crítica a cortante | C.15.5.2, C.11.11.1.1 | A `d` de la cara del muro |
| Reparto del acero | C.15.4.3 | Uniforme en zapatas en una dirección |
| Acero mínimo | C.10.5.4, C.7.12.2 | Cuantía de retracción, separación ≤ 3h y 450 mm, en las dos direcciones |
| Altura | C.15.7 | ≥ 150 mm sobre el acero |
| Empalme del longitudinal | C.12.15.1 | Clase B: 1.3 ld, con ld sin su mínimo; ≥ 300 mm |
| Pasadores del muro de hormigón | C.15.8.2.2 → C.14.3.2 | 0.0012 (Ø ≤ 16 mm y fy ≥ 420 MPa) o 0.0015 de la sección del muro |
| Separación de pasadores | C.14.3.5, C.14.3.4 | ≤ 3t y 450 mm; dos capas si t > 250 mm |
| Hormigón simple: espesor | C.22.7.4, C.22.4.7 | h ≥ 200 mm; se calcula con h − 50 mm por vaciarse contra el suelo |
| Hormigón simple: flexión | C.22.5.1 (C.22-2) | φMn = 0.60·0.42·√f′c·Sm |
| Hormigón simple: cortante | C.22.7.6.2 (C.22-9) | φVn = 0.60·0.11·√f′c·b·h, a una altura de la cara |
| Hormigón simple: aplastamiento | C.22.5.5, C.9.3.5 | φ = 0.60 en la zapata |
| Hormigón simple y sismo | C.22.10.1 | En estructuras DES no se admite, salvo viviendas ligeras o con dos barras continuas ≥ 12 mm y 0.002 de la sección |

√f′c se limita a 8.3 MPa (C.11.1.2).

## 2. Cálculo, por metro de muro

`W = γh·B·h + γs·(B − t)·(Df − h)`, `P = PD + PL + W`, `e = |MD + ML|/P`.

- `e ≤ B/6`: `q = P/B ± 6M/B²`. Con más excentricidad hay despegue: `qmáx = 2P/(3(B/2 − e))`. Si `e ≥ B/2`, vuelca.
- Para resistencia se usa la presión neta máxima `qu` de las cargas mayoradas, uniforme en todo el vuelo. Es el mismo criterio, del lado seguro, de la zapata aislada.
- `a = (B − t)/2` para cortante. Para el momento, `v = a` (hormigón) o `v = a + t/4` (albañilería). `Mu = qu·v²/2`.
- El acero se cuenta para el tramo de largo `L`, con recubrimiento en los extremos.
- Barras longitudinales: si el tramo útil pasa de la barra comercial, `n = ⌈(útil − barra)/(barra − empalme)⌉` empalmes.

## 3. Criterios de proyecto (no son de norma)

- Muro centrado, zapata rígida, presión lineal. Contacto total en servicio (`e ≤ B/6`).
- En el aplastamiento no se cuenta el aumento por apoyo más ancho: la zapata no crece a lo largo del muro (C.10.14.1 pide que lo sea en todos los lados).
- La resistencia de la albañilería queda fuera: no hay norma de mampostería en la biblioteca. Solo se revisa la zapata.
- El hormigón ciclópeo queda fuera: C.22 trata el hormigón simple y no da su resistencia.
- Barra comercial de 12 m, editable.
- Comparar armada y simple con las mismas cargas da la alternativa de menor costo que cumple (criterio general, `costo-ciclo-vida.md`).
