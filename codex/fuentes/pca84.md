# Pavimento rígido por PCA 1984: fatiga y erosión con espectro de ejes

Pedido: «Pavimento rígido y pavimento flexible con todo».

## Documentos leídos

| Clave | Documento | Uso |
|---|---|---|
| DAP-05 | L. R. Vásquez Varela, «Método de la PCA de 1984», U. Nacional de Colombia, Manizales (Drive del usuario) | Tablas 6a a 8b, ecuaciones de fatiga, LSF, ejemplo «Diseño 1A» |
| MUST | Universidad Mustansiriyah, «Rigid Pavement Design, PCA method», con tablas y figuras de Huang (2004) | Contraste de tablas; tablas de subbase; ejemplo con h = 4, 6 y 8 plg; factor de crecimiento |

Tablas en `pca84-tablas.json`. Se corrigieron tres celdas del curso, comparando con MUST: 8a tándem 5,0 plg y k 100, 2,98 (dice 3,98);
8b tándem 4,5 plg y k 300, 3,16 (dice 2,16); 7a simple 7,0 plg y k 100, 2,99 (dice 2,98).

## Reglas

- Interpolación lineal en espesor y en k. Rango: 4 a 14 plg (101,6 a 355,6 mm) y 50 a 700 psi/plg. 1 psi/plg = 0,2713 MN/m³; 1 kip = 4,4482 kN; 1 psi = 6,8948 kPa.
- Carga de cálculo = carga por eje × LSF: 1,0 calles y vías de poco tránsito pesado; 1,1 carreteras y arterias; 1,2 interestatales y multicarril; 1,3 casos especiales.
- **Fatiga** (Packard y Tayabji): SR = σeq/MR × (P/P0)^0,94, con P0 = 18, 36 y 54 kip para eje simple, tándem y trídem.
  SR ≥ 0,55: N = 10^(11,737 − 12,077·SR); 0,45 < SR < 0,55: N = [4,2577/(SR − 0,4325)]^3,268; SR ≤ 0,45: ilimitado.
- **Erosión:** x = (P/P0)²·10^FE/41,35 − 9; log(C2·N) = 14,524 − 6,777·x^0,103; ilimitado si x ≤ 0. C2 = 0,06 sin berma de hormigón y 0,94 con berma.
- El daño de cada mecanismo es Σ n/N y debe ser ≤ 100 %.
- El 0,94, el 41,35 y el C2 no están en los documentos leídos: son la forma algebraica de las figuras 5, 6a y 6b, conocida por la literatura del método. Se
  aceptan porque reproducen las lecturas de las figuras:

| Eje simple, kip (LSF 1,2) | 36,0 | 33,6 | 31,2 | 28,8 | Tándem 62,4 | 57,6 | 48,0 | 38,4 |
|---|---|---|---|---|---|---|---|---|
| Fatiga, figura | 27 000 | 77 000 | 230 000 | 1 200 000 | 1 100 000 | ilimitado | ilimitado | ilimitado |
| Fatiga, ecuación | 24 800 | 71 600 | 218 000 | 1 090 000 | 961 000 | ilimitado | ilimitado | ilimitado |
| Erosión, figura | 1,5 M | 2,2 M | 3,5 M | 5,9 M | 0,92 M | 1,5 M | 4,6 M | 24 M |
| Erosión, ecuación | 1,49 M | 2,25 M | 3,59 M | 6,07 M | 0,89 M | 1,42 M | 4,41 M | 22,6 M |

- **k con subbase:** tablas de MUST para subbase granular (4 a 12 plg) y tratada con cemento (4 a 10 plg; k de 50 a 200). Fuera de la tabla, el usuario da k.
- **Repeticiones** = ejes por cada 1000 camiones × camiones en el carril de diseño / 1000. Camiones = TPDC × G × D × C × 365 × años, con
  G = (1 + r)^(años/2), que reproduce la tabla 6.12 de MUST (4 % y 20 años: 1,5). TPDC: camiones de seis ruedas o más, en ambos sentidos, el primer año.
- CBR a k: no se ofrece una fórmula. El curso solo dice que existen correlaciones, y la regla k ≈ 10·CBR del archivo del usuario viene de una página sin norma.

## No incluye

Tablas simplificadas por categorías de tránsito (espectros de EE. UU., texto del curso ilegible en parte), subbase de hormigón pobre, alabeo.
