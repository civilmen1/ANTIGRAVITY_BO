# 163 · Desarrollo numérico en Agua y Mezclas
Agente: codex
Archivos: apps/frava-agua/src/draw/, apps/frava-agua/test/, apps/frava-mezclas/src/draw/, apps/frava-mezclas/test/, apps/frava-canal/src/draw/, apps/frava-canal/test/, apps/frava-muro/src/draw/, apps/frava-muro/test/
Depende de: 162.
Pruebas: `codex/tareas/163.pruebas.sh`

Son las dos últimas apps. Lee `codex/tareas/156-desarrollo-numerico.md` (contrato), `codex/tareas/161-desarrollo-canal-1.md` (sección «Reglas»: sigue valiendo), `codex/revisiones/162.md`, `codex/revisiones/155.md` y la sección «Desarrollo numérico» de `codex/ESTANDAR-ENTREGABLES.md`.

## A. Remates

- Los dos de `codex/revisiones/162.md` (Canal) y los tres de `codex/revisiones/155.md` (cámara de inspección, aducción y talud). Los nombres de código no salen en ningún texto.
- Aducción, memoria: la columna «Tubo» es la solera y la lámina acota el eje. Escribe «Solera» en la memoria.

## B. Agua: desarrollo numérico en nueve memorias

- **Población**: Pf con cada método que la app calcula, el índice si sale de censos, Df, Qmd, k2 si se interpola, Qmáx.d, Qmáx.h e incendio. La memoria ya muestra algunas cuentas: pásalas a esta sección, sin repetirlas en resultados.
- **Captación**: Ac, v, H, Ht y su redondeo, canastilla (longitud, área de criba y orificios), pantalla (Af, orificios y ancho), rebose con Manning (θ, A, R y comprobación de Q) y sólidos si se piden.
- **Aducción**: por tramo de tubería, área, v, J y hf. Piezométrica, presión dinámica y estática de los puntos que se verifican. El diámetro elegido con el motivo de los rechazados, si lo eligió la app. Celeridad y golpe de ariete cuando hay espesor. Bombeo, si la entrada lo usa.
- **Tanque**: Vr, Vi, Vre, el mayor, capacidad y geometría por unidad, muros, caudal de entrada, rebose (diámetro calculado, mínimo y comercial) y limpieza.
- **Cámara rompe-presión**: V, S, L, L₁, L₂ y sus mínimos, vertedero de Francis, cresta, rebose y limpieza.
- **Red**: por tramo, resistencia, v y hf con el caudal final. Cierre de cada malla con Σh y Σ(h/Q). Balance de caudales de cada nudo. Piezométrica, presión y estática de cada nudo. Si es abierta, los caudales acumulados.
- **Sanitario**: QMD, M, QMH, Qinf, QCE, Qmáx y qu. Por tramo, S, Qll y Vll a tubo lleno, h/D comprobado con Manning, v, Vc y τ. Fondo y profundidad de cámaras.
- **Pluvial**: A, C ponderado, I con c, m, n y Tr, Te, Tt, tc y Q por tramo. Después, lo mismo que en sanitario. Se muestran los valores de la última iteración, y el paso lo dice.
- **Sumidero**: z, Q₀ de Izzard, Q admisible, régimen y ecuación usados (ventana, reja o combinado), factor de seguridad, q, cada distancia y la adoptada.

**Muchos tramos o nudos.** Con 8 o menos se desarrolla el primero completo y, en los demás, un paso por cada valor que se verifica. Con más de 8 se desarrollan completos el primero y el que rige en cada verificación, y una línea dice cuáles se muestran; el resto queda en las tablas.

**Cuadros 1.** Los encabezados, el orden y los decimales de los Cuadros 1 de Sanitario y Pluvial son oficiales: no cambian.

## C. Mezclas

- **Diseño**: f'cr de las tres reglas, a/c por interpolación con sus puntos, límites de durabilidad, agua y aire de tabla con sus argumentos y descuentos, cemento, grava, arena por volumen o por peso, suma de volúmenes igual a 1000 L, correcciones de humedad, dosificación por bolsa, volúmenes sueltos y totales. La regla elegida va completa; en las otras dos, f'cr, a/c, cemento y arena.
- **Catálogo**: f'cr, a/c, cemento, arena y agua por añadir de cada hormigón. Lo común a todos se escribe una vez.

## Reglas

- Reutiliza `desarrolloHtml`, `grupoPasos` y los pasos de Canal (`desarrolloHidraulico.js`) donde la fórmula sea la misma.
- `desarrollo.test.js` en Agua y en Mezclas, con todas las ramas: cada método de población, red abierta y cerrada, tanque circular y rectangular, sumidero en pendiente y en punto bajo, con y sin aire, por peso y por volumen. No llama a Python: la publicación de estas apps no lo prepara.
- Un valor que hoy sale en una memoria sigue saliendo, salvo los que se redondean.

## Fuera de alcance

`src/calc/`, pantallas, exportaciones a otros programas, dependencias y `web/`. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps. `bash codex/tareas/163.pruebas.sh` termina sin otra falla que «ya no aparecen N números de las tablas» por los redondeos (la referencia es de Claude); pega su salida y di qué números son. Después lee completos los once PDF de Agua y Mezclas en `web/capturas/documentos/`.
