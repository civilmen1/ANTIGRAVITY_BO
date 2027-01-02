# Estación de bombeo e impulsión de agua potable (Bolivia)

Fuentes, leídas por Claude en el texto de los PDF oficiales de www.anesapa.org (página impresa):
- **NB 689:2004**, capítulo 7.
- **Reg. EB**: Reglamento técnico de diseño de estaciones de bombeo, en el volumen 1 del Reglamento de la NB 689.
- **Reg. A**: Reglamento de aducciones, en el mismo volumen.

| Tema | Regla | Fuente |
|---|---|---|
| Caudal con tanque posterior | Qb = Qmáx.d·24/N | NB 689, 7.5, p. 52 |
| Horas de bombeo | se aconseja menos de 12 h al día | Reg. A, 4.3.2 (2), p. 156 |
| Altura total | Hb = hs + hi + Δhs + Δhi; con bomba sumergible, Hb = hi + Δhi. Se puede sumar una presión mínima de llegada | NB 689, 7.7 a), p. 53; Reg. EB, 2.7.1, p. 221 |
| Pérdidas | Darcy-Weisbach o Hazen-Williams; en accesorios, Ks·v²/(2g) | Reg. EB, 2.7.1, p. 222, y 2.8.1 e), p. 231 |
| Potencia | Pb = Qb·Hb/(75·η) en CV, con Qb en L/s y η = η motor · η bomba | Reg. EB, 2.7.2, p. 222 |
| Eficiencia de la bomba | mayor a 70 % | Reg. EB, 2.7.2 (3), p. 222 |
| CNPS disponible | Hatm − (Hvap + Hs + ΔHs) | NB 689, 7.6.1, p. 52 |
| Margen de CNPS | disponible − requerida ≥ 0.30 m en todos los puntos de operación | NB 689, 7.7.1.1, p. 54 |
| Altura de succión | bomba no sumergible si hs < 4 m | NB 689, Tabla 7.1, p. 55 |
| Sumergencia | S ≥ 2.5·D + 0.10 y S > 2.5·v²/(2g) + 0.20 | NB 689, 7.6.2, p. 53 |
| Sumergencia en la cámara | mayor a 1.5·d y no menos de 0.50 m | Reg. EB, 2.7.5 (3) a), p. 227 |
| Holgura bajo la succión | entre 0.5·d y 1.5·d | Reg. EB, 2.7.5 (3) b), p. 227 |
| Velocidad en la succión | entre 0.60 y 0.90 m/s | Reg. A, 4.3.3.1 b), p. 156 |
| Velocidad máxima en la succión | por diámetro, abajo | Reg. EB, Tabla 4, p. 231 |
| Diámetro de succión | mayor que el de impulsión | Reg. EB, 2.8.3.1 e), p. 234 |
| Velocidad en la impulsión | 0.30 a 2.00 m/s; recomendable menos de 1.50 con riesgo de ariete | NB 689, 6.4.6.2, p. 48 |
| Diámetro económico | D = 1.30·X^(1/4)·√Qb, con X = N/24 | Reg. A, 4.3.4 (2), p. 157 |
| Diámetro en distancias largas | comparar diámetros, potencia, energía y costos | Reg. EB, 2.8.3.2 (5), p. 235 |
| Unidades activas | menos de 2000 hab: una del 100 %. 2000 a 5000: una del 100 % o dos del 50 %. 5000 a 20 000: dos del 50 %. Más de 20 000: tres del 50 % | NB 689, 7.7.2, pp. 56–57 |
| Reserva | una unidad igual | NB 689, 7.7.2 |
| Grupo electrógeno | desde 5000 hab con energía eléctrica: 50 % de los equipos | NB 689, 7.7.2 c) y d) |
| Cámara con almacenamiento | Va = Qmáx.d·T, con T el descanso más largo | Reg. EB, 2.7.5 (2) c) ii), p. 227 |
| Celeridad | Anexo E, ya programada en `tuberias.js` | Reg. A, p. 200 |
| Onda de presión | ΔH = a·ΔV/g; Tr = 2L/a | Reg. A, Anexo D, (12) y (15), p. 194 |
| Caudal para el ariete | 105 % del de proyecto | Reg. A, 4.4.5.1 (2), p. 163 |
| Sin dispositivos | presión máxima ≤ 4/3 de la de servicio; en régimen, menor que la de servicio | Reg. A, 4.4.3 (2), p. 162 |
| Presión mínima | no menor que la atmosférica en tubería flexible | Reg. A, 4.4.4, p. 162 |
| Presión estática | ≤ 80 % de la de trabajo | NB 689, 6.4.8, p. 48 |
| Estudio detallado | L < 20 veces la carga, v > 1.00 m/s o presión > 2/3 de la admisible | Reg. A, 4.4.5.1 (1), p. 163 |

**Tabla 1, presión atmosférica** (Reg. EB, p. 219), altitud en m y presión en m.c.a.: 0 10.3; 500 9.7; 1000 9.1; 1500 8.6; 2000 8.1; 2500 7.6; 3000 7.1; 3500 6.7; 4000 6.3; 4500 5.9; 5000 5.5; 5500 5.2; 6000 4.9.

**Tabla 2, presión de vapor** (Reg. EB, p. 220), °C y m: 0 0.06; 5 0.09; 10 0.12; 15 0.17; 20 0.25; 25 0.33; 30 0.44; 35 0.58; 40 0.76.

**Tabla 4, velocidad máxima de succión** (Reg. EB, p. 231), mm y m/s: 50 0.75; 75 1.10; 100 1.30; 150 1.45; 200 1.60; 250 1.60; 300 1.70; 400 o mayor 1.80.

**Tabla 6, Ks** (Reg. EB, p. 232): rejilla 0.75; válvula de pie 1.75; entrada normal 0.50; codo de 90° 0.90; codo de 45° 0.40; curva de 90° 0.40; curva de 45° 0.20; reducción gradual 0.15; ampliación gradual 0.30; válvula de compuerta 0.20; válvula de retención 2.50; T de paso directo 0.60; salida de tubo 1.00.

## Decisiones de Claude para la tarea 225

- g = 9.81 m/s², el de la app.
- Los dos reglamentos dan límites distintos para la succión. Se cumplen ambos: entre 0.60 m/s y el menor de 0.90 y la Tabla 4. Entre diámetros de la tabla vale el de la fila inferior.
- Una población de 5000 habitantes cae en dos tramos de la norma: se usa el más exigente.
- Con dos o tres unidades del 50 %, trabajan dos a la vez. Cada bomba tiene su succión; la impulsión es común.
- El ariete se acota con la parada instantánea, sin inercia de la bomba. Es la envolvente más desfavorable en la salida de la bomba. Si no cabe, se necesita un dispositivo de protección con su propio estudio (Anexo F o método de las características).
- El rango de k de Bresse que imprime el reglamento (1.00 a 4.40) no se usa. Con N = 24 la otra fórmula da k = 1.30.
- La energía anual usa el caudal medio, Qmáx.d/k1. Los precios, la tarifa y la tasa los pone el usuario.
- El Reg. EB, 2.8.3.2 (4), p. 235, imprime la misma fórmula con X⁴. Se toma como errata: con 12 h daría un diámetro 13 veces menor que el del Reg. A. La memoria cita el Reg. A.
