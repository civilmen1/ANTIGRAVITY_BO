# Pavimento flexible: verificación mecanicista-empírica

Fuentes, todas de L. R. Vásquez Varela, U. Nacional de Colombia, Manizales (Drive del usuario):

- **DAP-06**: método mecanicista-empírico, 63 pp.
- **LEA**: «04-01 Métodos de análisis», 57 pp. Teoría de capas elásticas.
- **UNLEA**: póster de Vásquez-Varela y García-Orozco (ASCE, 2019).

## Modelo (LEA pp. 14 a 25; DAP-06 p. 6)

Capas elásticas, homogéneas e isótropas, sin peso, infinitas en planta. La subrasante es semiinfinita. Interfaces adheridas. Carga circular uniforme. Método de Burmister con la función de esfuerzos de Huang:

- ρ = r/H, λ = z/H, α = a/H; H es la profundidad de la subrasante. Con J0 = J0(mρ), J1 = J1(mρ), P = e^(−m(λi − λ)), Q = e^(−m(λ − λi−1)), ν de la capa:
- σz* = −m·J0·{[A − C(1 − 2ν − mλ)]·P + [B + D(1 − 2ν + mλ)]·Q}
- U = [A + C(1 + mλ)]·P + [B − D(1 − mλ)]·Q; W = 2ν·m·J0·(C·P − D·Q)
- σr* = (m·J0 − J1/ρ)·U + W; σθ* = (J1/ρ)·U + W. En ρ = 0, J1/ρ = m/2.
- τrz* = m·J1·{[A + C(2ν + mλ)]·P − [B − D(2ν − mλ)]·Q}
- uz* = −(1 + ν)/E·H·J0·{[A − C(2 − 4ν − mλ)]·P − [B + D(2 − 4ν + mλ)]·Q}
- ur* = (1 + ν)/E·H·J1·U
- R = q·α·∫₀^∞ (R*/m)·J1(mα) dm. Con estas expresiones la tracción sale positiva; se cambia el signo para presentar la compresión positiva.
- Constantes por cada m: en la superficie σz* = −m·J0 y τ* = 0; continuidad de σz, τrz, uz y ur en cada interfaz; A = C = 0 en la subrasante.

La integral se hace por tramos entre ceros de las funciones de Bessel (LEA p. 23). En la superficie converge despacio.

## Carga (DAP-06 pp. 48 y 49)

Semieje de rueda doble: q = P/(4·π·a²), separación entre centros D = 3a.

| Modelo | P, t | a, cm | D, cm | q, kgf/cm² |
|---|---|---|---|---|
| MOPT Unicauca | 8.2 | 10.8 | 32.4 | 5.594 |
| Asphalt Institute | 8.164 | 11.5 | 34.5 | 4.912 |
| Shell | 8.156 | 10.5 | 31.5 | 5.887 |
| Guía Francesa | 13.26 | 12.5 | 37.5 | 6.752 |

Puntos: A, bajo una rueda sola; B, bajo una rueda de la pareja; C, en el centro de la pareja. Se superponen los efectos. En la línea de las ruedas, B suma r = 0 y r = D; C suma dos veces r = D/2. La tracción horizontal de diseño es la mayor entre las direcciones radial y tangencial de los tres puntos.

## Criterios

- **Fatiga del asfalto**, Asphalt Institute 1982 (DAP-06 pp. 9 y 29): Nf = C·0.414·(1/εt)^3.291·(1/E)^0.854, E en kPa, εt en el fondo de la carpeta. Agrietamiento de 20 % o más del área (p. 46). C es el factor de la mezcla que muestra WinDEPAV (p. 47); la fuente no da su fórmula. Por defecto 1.
- **Fatiga de la base tratada con cemento**, Arellano y Thompson 1998 (p. 33): log N = 67.07 − 6.96·log E − 18·log με, con E en MPa hasta 10 000; encima, N = (150/με)^18. με en el fondo de la base.
- **Ahuellamiento**, Asphalt Institute 1982 (pp. 9, 34 y 35): Nd = 1.365·10⁻⁹·(1/εz)^4.477, εz en la cara superior de la subrasante. Huella de 13 mm.
- La p. 9 lista la misma ley para bases y subbases granulares, pero los ejemplos 1 a 4 solo la aplican a la subrasante. En la app es dato informativo, sin veredicto.
- **Deflexión**, Asphalt Institute (p. 38): Nad = (25.64/uz)^4.196, uz en mm bajo un eje de 80 kN. Informativo: los ejemplos no la usan.
- **Tránsito** (p. 46): N = W18·F.S., F.S. = 10^(−Zr·√(So² + Sw²)). Con 50 % de confiabilidad, 1.
- **Daño** = N/Nadm, y cumple si no pasa de 1 (p. 5).
- **Espesor de carpeta**: curva de daño contra espesor (p. 62).
- ν = 0.35 en asfalto y granulares, 0.45 en la subrasante (p. 47, valores del ejemplo).

## Comprobación

| Caso | Fuente | Motor de referencia |
|---|---|---|
| Tricapa, LEA p. 57 (PITRA-PAVE): σz1, σr1, εr1 | 414.595 kPa; 102.576 kPa; 184.704 με | 414.595; 102.576; 184.704 |
| Ídem: σz2, σr3, εz3 | 38.8564; 11.5061; 781.436 | 38.8564; 11.5061; 781.436 |
| Ejemplo 1, DAP-06 p. 50 (WinDEPAV): εt carpeta, εz por interfaz | 206; 475, 324, 350, 316, 476 με | 206.0; 475.4, 323.5, 350.1, 316.2, 475.5 |
| Ídem: deflexión en el centro | 65.25/100 mm | 65.25 |
| Ejemplo 2, p. 54: εt, εz subrasante, deflexión | 184; 384; 59.53 | 183.5; 383.6; 59.53 |

WinDEPAV da Nf = 1.6014·10⁶ en el ejemplo 1; con C = 1 sale 1.647·10⁶, porque su coeficiente incluye C = 0.972. Con ese C coinciden.

`tools/validar_mecanicista.json` trae 60 casos y 12 curvas del motor de referencia (Python, con escritura y cuadratura propias).
