# 225 · Agua: estación de bombeo e impulsión
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/, apps/frava-agua/test/, apps/frava-agua/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/225.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md`, `codex/fuentes/bombeo.md`, `tools/validar_bombeo_agua.js`, y de Agua `src/calc/` (tuberias, aduccion, tanque), `src/draw/` (documentoAgua, memoriaTanque, planosAgua, graficasAgua, mapasAgua, vistasAgua) y `src/ui/` (ejemplos, useEjemplo, pantallas/Tanque y Captacion).

Las reglas, tablas y páginas están en `codex/fuentes/bombeo.md`. No agregues otras ni cambies valores.

## 1. Entrada

Obra nueva `bombeo`, «Estación de bombeo», en Agua potable, después de `aduccion`. Los demás cálculos no cambian: en `src/calc` solo agregas `bombeo.js`, que reutiliza `tuberias.js`.

`calcularBombeo(d)`, con datos numéricos en estas unidades:

- Servicio: `Qmaxd` (L/s; en pantalla se propone el de «Población y caudales»), `horas` (0 a 24), `habitantes`, `unidades` activas (1, 2 o 3), `tipo` (`'horizontal'` o `'sumergible'`).
- Niveles, en m: `cotaMinima` del agua, `cotaBomba` (eje, solo horizontal), `cotaLlegada`, `residual` (≥ 0). `altitud` (0 a 6000) y `temperatura` (0 a 40 °C; con Darcy hasta 20).
- Succión, solo horizontal: `Ds` interior y `Ls` en m, `accesoriosS`, `sumergencia` y `holgura` en m, `cnpsRequerida` en m.
- Impulsión: `D` interior y `L` en m, `accesoriosI`, `material` (los de `MATERIALES`, también para la succión), `metodo` (`'hw'` o `'dw'`), `e` en m, `E` en kgf/m² si el material no lo trae, `presionTrabajo` en m.c.a., `proteccion` (booleano: hay dispositivo con su propio estudio).
- `accesoriosS` y `accesoriosI`: cantidades enteras por pieza, con las claves `rejilla`, `pie`, `entrada`, `codo90`, `codo45`, `curva90`, `curva45`, `reduccion`, `ampliacion`, `compuerta`, `retencion`, `tDirecto`, `salida`.
- `etaBomba` y `etaMotor`, en fracción.
- `curva`: `null` o tres puntos `[q, H]` de una bomba, en L/s y m, con `q ≥ 0` creciente y `H` decreciente.
- Cámara: `almacena` (booleano), `descanso` en h (solo si almacena), `largo` y `ancho` en m.
- `economia`: `null` o `{ alternativas: [[D, precio por m], …], tarifa por kWh, tasa anual en fracción ≥ 0, anios, k1 ≥ 1 }`, con una a seis alternativas.

Valida todo con mensajes claros. La llegada debe quedar sobre el agua y, en horizontal, sobre la bomba.

La pantalla pide diámetros, espesores y holgura en mm o cm como las demás, y convierte. Ejemplo inicial: Qmaxd 5, 12 h, 4000 habitantes, una unidad horizontal, cotas 100, 102.5 y 152, residual 0, altitud 2500, 15 °C, Ds 0.127, Ls 6, succión con pie, curva90 y reduccion, sumergencia 0.60, holgura 0.15, CNPS 3, D 0.1016, L 800, impulsión con ampliacion, retencion, compuerta, 4 curva45 y salida, PVC, Hazen-Williams, e 0.0045, E 3e8, presión 90, sin protección, eficiencias 0.75 y 0.90, curva (0, 92), (8, 78), (12, 64), cámara sin almacenamiento de 2 × 2 m, sin economía. `E`, la CNPS y la curva van rotuladas como ejemplo que reemplaza el dato del fabricante.

## 2. Cálculo

Salida `{ ok, errores, avisos, notas, entrada, … }`, como los demás de Agua. En m, L/s, m/s, kW.

1. `Qb`, `enMarcha = mín(unidades; 2)`, `qUnidad = Qb/enMarcha`. `minUnidades` (1, 2 o 3 por población), `cumpleUnidades`, `instaladas = unidades + 1`.
2. `hs = cotaBomba − cotaMinima` (negativa si la bomba está ahogada) y `hi = cotaLlegada − cotaBomba`; en sumergible, `hs = 0` y `hi = cotaLlegada − cotaMinima`. `vs` y `perdidaS` con `qUnidad`; `v` y `perdidaI` con `Qb`; cada pérdida suma fricción y accesorios. `Hb = hs + hi + perdidaS + perdidaI + residual`.
3. Succión (horizontal): `vsMax = mín(0.90; Tabla 4)`. `cumpleSuccion`: velocidad en rango, `Ds > D`, `hs < 4` y holgura en rango. `sumergenciaMin`, el mayor de los cuatro límites, y `cumpleSumergencia`. En sumergible van como `null` y `true`, con una nota que remite al fabricante.
4. Impulsión: `cumpleVelocidad` (0.30 a 2.00), aviso sobre 1.50, `Deconomico`.
5. Curva: parábola por los tres puntos. `Qop` es el cruce de las bombas en marcha con la curva del sistema, dentro de los caudales dados, y `Hop`. `cumpleCurva`: existe y `Qop ≥ Qb`. Sin curva, `null` y `true`, con aviso.
6. CNPS (horizontal): `Hatm` y `Hvap` interpolados. `cnps` con la pérdida de succión del mayor entre `Qb` y `Qop`. `cumpleCnps`: `cnps ≥ cnpsRequerida + 0.30`.
7. Potencia: `potenciaUnidad` (CV y kW, con 1 CV = 0.73549875 kW), con `qUnidad` y `Hb`. `potenciaMarcha`, la de las unidades en marcha. `cumpleEficiencia`: `etaBomba > 0.70`. `grupo`: kW de la mitad de las instaladas desde 5000 habitantes, o `null`. `energiaDia = potenciaMarcha·horas` y `energiaM3`.
8. Ariete: `a` con `celeridad` y su anclaje por defecto, `Tr`, `vAriete = 1.05·v`, `dH`, `estatica = hi`. `Hmax = estatica + dH`, `Hmin = estatica − dH`. `necesitaProteccion` si `Hmax > 4/3·presionTrabajo` o `Hmin < 0`. `cumpleAriete = !necesitaProteccion || proteccion`. `cumplePresion`: `estatica ≤ 0.8·presionTrabajo` y `hi + perdidaI + residual ≤ presionTrabajo`. `motivos` del estudio detallado, con `Hb` como carga y la mayor presión en régimen.
9. Cámara: `volumen = Qmaxd·descanso·3.6` m³, `alturaUtil`, `cotaFondo = cotaMinima − sumergencia − holgura` y `cotaMaxima`. Sin almacenamiento, volumen 0. En sumergible, la sumergencia y la holgura son datos igual, sin control.
10. Economía: por alternativa, `v`, `Hb`, `energia` anual con el volumen de `Qmaxd/k1`, `inversion = precio·L`, `energiaVP`, `total` y `valida` (velocidad en rango y presión en régimen admisible). `recomendada` es el índice de la válida de menor total, o `null`. Aviso si `D` no es la recomendada.

`cumple` reúne todos los `cumple…`. Cada uno que falle lleva un aviso con su cita y qué cambiar.

Notas: la presión mínima se revisa en la salida de la bomba, y los puntos altos del perfil se revisan aparte. La energía es la del día de máximo consumo. La potencia comercial del motor la define el fabricante. El costo no incluye bombas ni operación si son comunes. El caudal de la fuente debe cubrir el bombeo si no hay almacenamiento.

## 3. Entregables

- Pantalla agrupada, sin campos que no apliquen, con «Cargar ejemplo» como las demás.
- `src/draw/memoriaBombeo.js`, `memoriaBombeoHtml(r, meta)`: desarrollo numérico completo con la cita de cada paso, tabla de accesorios, un control por comprobación, tabla económica si hay y texto «Cumple» o «No cumple». El ariete que necesita protección lo dice claro, aunque ya la tenga.
- Gráficas: curva del sistema y de las bombas con el punto de operación; línea piezométrica en régimen con la envolvente del ariete; mapa de isovalores de `Hb` con `D` y `Qb`.
- `src/draw/planosBombeo.js`, `laminaBombeoHtml(r, meta)` y `dxfBombeo(r, meta)`: lámina A3 con corte de la estación (cámara, niveles con cota, succión con sumergencia y holgura, bomba, retención y compuerta en ese orden, impulsión y llegada), planta con las unidades instaladas y la reserva, 3D y cuadro de datos. En sumergible, la bomba va dentro de la cámara.
- Ejemplos en `tools/memorias_agua.js` y en las láminas de `tools/`. Si una prueba existente lista las obras, agrega `bombeo`; no cambies lo demás.

`web/` no se toca. Si su referencia queda atrás, dilo.

## Fuera de alcance

Bombas en serie, pozos profundos con abatimiento, bombeo directo a la red, perfil detallado, método de las características, selección de marca y diseño estructural de la cámara.

## Pruebas de aceptación

`bash codex/tareas/225.pruebas.sh`
