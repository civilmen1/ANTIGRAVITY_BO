# Pavimento flexible: módulo de la base y la subbase con el modelo k-θ

Fuente: L. R. Vásquez Varela, DAP-03 «Método AASHTO 1993, pavimentos flexibles», U. Nacional de Colombia, Manizales (Drive del usuario), pp. 61 a 65, 72, 73, 78 y 79.

## Modelo

E = k1 · θ^k2, con E, k1 y θ en psi (pp. 63 y 65). k1 y k2 salen del ensayo de módulo resiliente; la app no propone valores.

| Humedad | Base k1 | Base k2 | Subbase k1 | Subbase k2 |
|---|---|---|---|---|
| Seca | 6000–10 000 | 0.5–0.7 | 6000–10 000 | 0.4–0.6 |
| Húmeda | 4000–6000 | 0.5–0.7 | 4000–6000 | 0.4–0.6 |
| Saturada | 2000–4000 | 0.5–0.7 | 1500–4000 | 0.4–0.6 |

θ de la base, psi (p. 63):

| Concreto asfáltico, plg | Mr 3000 psi | 7500 | 15 000 |
|---|---|---|---|
| Menos de 2 | 20 | 25 | 30 |
| 2–4 | 10 | 15 | 20 |
| 4–6 | 5 | 10 | 15 |
| Más de 6 | 5 | 5 | 5 |

θ de la subbase, psi (p. 65): 10 con menos de 2 plg, 7.5 de 2 a 4 y 5 con más de 4. Vale para subbases de 6 a 12 plg.

## Cómo se lee entre columnas

El texto no lo dice, pero el ejemplo 2 (p. 79) da θ = 7.272 con Mr = 5161 psi y 10.478 con 9090 psi, para 6 y 5.5 plg de carpeta. Esos valores son los de la **recta de mínimos cuadrados** por los tres puntos de la fila 4–6:

θ = θ̄ + b·(Mr − 8500), con b = Σ(x − 8500)(θ − θ̄)/73 500 000 = 0.00081633 y θ̄ = 10 → 7.274 y 10.482.

La interpolación lineal da 7.40 y 11.06 y no reproduce el ejemplo. Se usa la recta. Las filas 1 a 3 tienen la misma pendiente, con θ̄ = 25, 15 y 10; la fila 4 es constante.

- El ejemplo pone 6 plg en la fila 4–6, así que un borde pertenece a la fila más delgada, salvo 2 plg, que ya no es «menos de 2».
- Rango de Mr: 3000 a 15 000 psi (20.7 a 103.4 MPa). Debajo no se calcula. Encima se usa θ de 15 000, que da un módulo menor.

## Iteración

θ depende del espesor de carpeta adoptado, y ese espesor depende del módulo de la base. Se parte de la fila más delgada; se diseña; si la carpeta adoptada cae en otra fila, se repite con ella. Un θ menor da un módulo menor y una carpeta igual o mayor, así que el proceso solo avanza hacia carpetas más gruesas y termina en cuatro pasos como máximo.

## Ejemplo 2, p. 79

W18 = 4 000 000; R = 90 %; So = 0.442; PSI de 4.2 a 1.5; a1 = 0.44; m = 1. Base k1 = 8000 y k2 = 0.6; subbase k1 = 8000 y k2 = 0.5 (deducidos de los módulos publicados).

| Mr, psi | θ base | E base | E subbase | SN1 | SN2 | SN3 | Carpeta | Base | Subbase |
|---|---|---|---|---|---|---|---|---|---|
| 5161 | 7.272 | 26 308 | 17 889 | 2.580 | 2.939 | 4.360 | 6.0 plg | 6.0 | 8.0 |
| 9090 | 10.478 | 32 754 | 17 889 | 2.391 | 2.939 | 3.659 | 5.5 plg | 6.0 | 6.0 |

El mínimo de subbase del ejemplo es 6 plg.

## No incluye

Análisis multicapa, ahuellamiento ni fatiga. Las fuentes leídas traen los programas (KENPAVE, BISAR) y no las soluciones.
