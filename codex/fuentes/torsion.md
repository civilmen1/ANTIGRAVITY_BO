# Torsión en vigas de hormigón armado

Fuente: NSR-10, Título C (texto en español de ACI 318-08, SI). Ecuaciones leídas por Claude en la imagen de cada página. λ = 1 (peso normal), φ = 0.75 (C.9.3.2.3).

| Tema | Fórmula | Artículo | Página |
|---|---|---|---|
| Límite de √f'c | √f'c ≤ 8.3 MPa en resistencias | C.11.1.2 | C-165 |
| Umbral | Tu < φ·0.083·√f'c·(Acp²/pcp) permite despreciar la torsión | C.11.5.1(a) | C-180 |
| Ala | se cuenta según C.13.2.4; se puede ignorar si baja Acp²/pcp | C.11.5.1.1 | C-181 |
| Vuelo del ala | proyección de la viga bajo o sobre la losa, la mayor, ≤ 4 espesores de losa | C.13.2.4 | — |
| Equilibrio | se diseña con todo Tu | C.11.5.2.1 | C-182 |
| Compatibilidad | se permite reducir Tu a φ·0.33·√f'c·(Acp²/pcp) y redistribuir | C.11.5.2.2(a) | C-182 |
| Sección crítica | a d de la cara; en la cara si hay torque concentrado dentro de d | C.11.5.2.4 | C-183 |
| Sección maciza | √((Vu/(bw·d))² + (Tu·ph/(1.7·Aoh²))²) ≤ φ(Vc/(bw·d) + 0.66√f'c) | C.11-18 | C-184 |
| Fluencia | fy y fyt ≤ 420 MPa | C.11.5.3.4 | C-185 |
| Resistencia | φTn ≥ Tu; Tn = 2·Ao·At·fyt·cot θ/s; Ao = 0.85·Aoh; θ = 45° | C.11-20, C.11-21 | C-185 |
| Longitudinal | Al = (At/s)·ph·(fyt/fy)·cot²θ, con el At/s calculado | C.11-22 | C-186 |
| Suma de estribos | (Av + 2At)/s; con más de dos ramas, las interiores no sirven a torsión | C.11.5.3.8 y su comentario | C-187, C-188 |
| Zona comprimida | se permite descontar Mu/(0.9·d·fy) | C.11.5.3.9 | C-188 |
| Detalle | estribos cerrados, gancho de 135° o sísmico; longitudinal anclado en los dos extremos | C.11.5.4.1 a C.11.5.4.3 | C-189 |
| Estribo mínimo | Av + 2At = 0.062√f'c·bw·s/fyt, no menos de 0.35·bw·s/fyt | C.11-23 | C-190 |
| Longitudinal mínimo | Al,mín = 0.42√f'c·Acp/fy − (At/s)·ph·fyt/fy, con At/s ≥ 0.175·bw/fyt | C.11-24 | C-190 |
| Separación | estribos ≤ ph/8 y 300 mm | C.11.5.6.1 | C-191 |
| Barras | en el perímetro, a 300 mm como máximo, una en cada esquina, db ≥ 0.042·s y ≥ 10 mm | C.11.5.6.2 | C-191 |
| Prolongación | bt + d más allá del punto requerido | C.11.5.6.3 | C-191 |

## Decisiones de Claude para la tarea 223

- Con más de dos ramas, cada rama toma `Av/ramas` del cortante y las exteriores además `At`. Con dos ramas coincide con el comentario CR11.5.3.8.
- El estribo mínimo se comprueba con las dos ramas exteriores, que es lo seguro.
- El acero longitudinal se reparte por igual a lo largo del perímetro del estribo, como indica CR11.5.3.7. Así su centroide queda en el de la sección.
- No se usa el descuento de C.11.5.3.9: la sección puede trabajar con menos momento que el ingresado.
