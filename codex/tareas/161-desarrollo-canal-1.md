# 161 · Desarrollo numérico en Canal: flujo, transiciones y cruces
Agente: codex
Archivos: apps/frava-canal/src/draw/, apps/frava-canal/test/, apps/frava-pavimento/src/draw/desarrolloPiso.js, apps/frava-pavimento/test/
Depende de: 160.
Pruebas: `codex/tareas/161.pruebas.sh`

Lee `codex/tareas/156-desarrollo-numerico.md` (contrato), `codex/tareas/157-desarrollo-zapatas-vigas.md` (cifras y reglas), `codex/revisiones/160.md` y la sección «Desarrollo numérico» de `codex/ESTANDAR-ENTREGABLES.md`.

## A. Remates

Los dos de `codex/revisiones/160.md`. El de las tablas se arregla en `controlDocumento.js`, para todas las apps.

## B. Desarrollo numérico en siete memorias de Canal

- **Canal**: b óptimo si se usó, A, P, R, T, comprobación de Q con Manning, tirante crítico con su comprobación Q²·T/(g·A³) = 1, V, Fr, E, bordo libre con la conversión a pies y la interpolación de C, altura total y su redondeo, revestimiento y excavación por metro.
- **Resalto**: A, centroide, V, Fr y E en las dos secciones, M₁ y M₂, yc con su comprobación, ΔE, eficiencia y longitud. El residuo se muestra como porcentaje redondeado, no como «1.327e-16».
- **Remanso**: yn e yc con su comprobación; un tramo completo (el primero) con A, P, R, V, E y Sf en sus dos secciones, Sf media y Δx; la longitud total como suma de la tabla.
- **Transiciones**: Tc, Tf, longitudes, redondeo, C₁, yf con su comprobación; una sección intermedia completa (t, b, Z, Δh, A, T, V, E, bordo libre y muro) y la comprobación de su energía con la anterior; el Froude de cada sección, uno por paso, porque todos se verifican.
- **Infiltración**: geometría y v, todas las fórmulas de la comparación con sus unidades, el método elegido, r inicial, r final y r aplicado, Qf, pérdida total, eficiencia y tasa diaria.
- **Alcantarilla**: tirante normal con su comprobación, D, área, v, hv, NAEA, cotas A a F, L y su redondeo, SE, hfE, hT1, NASA, L1, L2, Hinds, taludes, hT2 y las verificaciones.
- **Sifón**: yn con su comprobación, D de la serie, v, Le, Li, cada pérdida, energía de las seis secciones, comprobación de la energía de cada tirante obtenido por bisección, hT, ΔZ, 1.25 hf, ahogamientos, cotas del barril y alturas de muro.

En las siete, resultados, tablas y datos salen con las cifras que un ingeniero escribe: 3 decimales en metros, 2 a 4 en lo demás. Hoy hay «1.020668 m», «0.005180215 km⁻¹» y «6.14335e-4». El cálculo sigue usando el valor completo.

## Reglas

- El desarrollo sigue la rama que usó el cálculo: canal rectangular, trapezoidal, triangular o circular; Q, y o b buscado; remanso aguas arriba o abajo.
- Reutiliza `desarrolloHtml` y `grupoPasos`. Área, perímetro, tirante normal, crítico y bordo libre se escriben una vez y los usan las demás memorias, también las de la próxima tarea (tomas, rápidas, desarenador, puente canal, toma lateral y aforos).
- Todo valor de «Calculado» sale de un paso o es un dato de entrada. Un valor de tabla se muestra con su tabla y sus argumentos.
- `desarrollo.test.js` en Canal, con todas las secciones y ramas. No llama a Python: la publicación de Canal no lo prepara.
- Un valor que hoy sale en una memoria sigue saliendo, salvo los que se redondean.

## Fuera de alcance

`src/calc/`, pantallas, láminas, exportaciones, dependencias, `web/`, las otras seis memorias de Canal y las otras apps. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/161.pruebas.sh` termina con código 0; pega su salida. Después lee completos los siete PDF en `web/capturas/documentos/`.
