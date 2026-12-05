# 014 · Validación contra los ejemplos resueltos de HCanales (8 problemas del manual de usuario)
Agente: codex
Archivos: apps/frava-canal/test/hcanales.test.js
Depende de: 008 (integrada). Corre en paralelo con la 012: no comparten archivos.

Pruebas: `codex/tareas/014.pruebas.sh`

## Objetivo
El usuario aportó el manual de usuario de HCanales: Carpio Quispe, Á. G., *Manual de usuario HCANALES*, Facultad de
Ciencias Agrarias, E.F.P. Ingeniería Agrícola, basado en Villón Béjar, *Hidráulica de canales*. El manual trae 8
problemas resueltos con los resultados que muestra el programa. Claude los pasó por nuestro motor y coinciden al
cuarto decimal, salvo la diferencia de la parábola explicada abajo.

Esta tarea los convierte en **pruebas de regresión permanentes**. Solo se crea un archivo de prueba. **No** se cambia
ningún archivo de `src/`: si una prueba no pasa, no ajustes la tolerancia ni el motor. Repórtalo en tu mensaje final.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/canal.js`: `tiranteNormal({Q,S,n,z,b,seccion,diametro,p})`, `tiranteCritico({Q,z,b,seccion,diametro,p})` y `G`.
- `src/calc/secciones.js`: `propiedades(tipo, dims, y)` → `{A, P, T, …}` y `bMaxEficiencia(y, z)`.
- `test/canal.test.js`: estilo de las pruebas (`node:test`).

Para cada caso, calcula y con el motor y luego, con `propiedades`, A, P, R = A/P, T, V = Q/A, `Fr = V/√(g·A/T)`
y `E = y + V²/(2g)`. Compara cada magnitud con la tabla, con **tolerancia relativa de 1e-3**. HCanales
muestra 4 decimales, así que la tolerancia cubre el redondeo. Cada `test` lleva en el nombre el número de problema y la
página del manual.

## Casos (valores de HCanales copiados del manual)
| Problema (pág.) | Cálculo | Datos | Valores esperados |
|---|---|---|---|
| 1 (14) | normal, trapezoidal | Q=0.5, b=0.5, z=1, n=0.014, S=0.001 | y=0.5203, A=0.5309, P=1.9717, R=0.2693, T=1.5406, V=0.9418, Fr=0.5123, E=0.5655 |
| 2 (15) | normal, rectangular | Q=2, b=1.5, n=0.014, S=0.0008 | y=1.1241, A=1.6862, P=3.7482, R=0.4499, V=1.1861, Fr=0.3572, E=1.1958 |
| 3 (17) | normal, parabólica | Q=2.5, n=0.025, S=0.0005; espejo T=3 → p = 3²/(8·1.7354) | y=1.7354, A=3.4708, P=4.8026, R=0.7227, V=0.7203, Fr=0.2138, E=1.7618 |
| 4 (18–19) | normal, circular | Q=1.8, D=2, n=0.014, S=0.001 | y=0.8830, A=1.3373, P=2.9070, R=0.4600, T=1.9863, V=1.3460, Fr=0.5238, E=0.9753 |
| 5 (20) | máxima eficiencia, trapezoidal (sin redondear b) | Q=3, z=1, n=0.014, S=0.001 | y=1.0549, b=0.8739, A=2.0346, P=3.8575, R=0.5274, T=2.9836, V=1.4745, Fr=0.5701, E=1.1657 |
| 6 (22) | crítico, trapezoidal | Q=2.5, b=2, z=1.5 | y=0.4778, A=1.2981, P=3.7228, R=0.3487, T=3.4335, V=1.9258, Fr=1, E=0.6669 |
| 7 (23) | crítico, parabólica | Q=3; espejo T=4 → p = 4²/(8·0.5784) | y=0.5784, A=1.5425, V=1.9450, Fr=1, E=0.7712 (P y R, ver nota) |
| 8 (24) | crítico, circular | Q=5, D=2.5 | y=1.0033, A=1.8416, P=3.4303, R=0.5369, V=2.7150, Fr=1, E=1.3790 |

Notas:
- **Problema 5.** El motor redondea b a 0.05 m en modo eficiente. Aquí se valida la relación de Villón sin
  redondeo: halla y por bisección con `b = bMaxEficiencia(y, 1)` hasta que Manning dé Q=3 (escribe la bisección en la
  prueba). Comprueba también `R = y/2` (1e-9).
- **Problema 7: diferencia conocida.** Cuando y/T ≤ 0.25, HCanales usa el perímetro aproximado `P = T + 8y²/(3T)`
  (ecuación 27 del manual) y da P=4.2230. Nuestro motor usa el perímetro exacto (tarea 008), que da P≈4.2130.
  La prueba debe:
  1. comprobar que nuestro P difiere del exacto en menos de 1e-9. El exacto se calcula en la prueba con
     `X√(1+X²/p²) + p·asinh(X/p)`.
  2. comprobar que `T + 8y²/(3T)` da 4.2230 (1e-3), lo que documenta de dónde sale el número de HCanales.
  3. **no** comparar nuestro P ni R con 4.2230 y 0.3652.
  En el problema 3, y/T > 0.25 y HCanales usa la fórmula exacta (28). Por eso P coincide.
- **Problema 8:** en la captura no se lee bien el cuarto decimal de T. No lo compares; A, P, R y V bastan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- Todo `src/`. Este manual no tiene casos de resalto, remanso ni aforos.
- No agregar dependencias.
