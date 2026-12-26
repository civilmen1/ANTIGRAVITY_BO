# 162 · Desarrollo numérico en Canal: tomas, rápidas, aforos y obras
Agente: codex
Archivos: apps/frava-canal/src/draw/, apps/frava-canal/test/, apps/frava-pavimento/src/draw/desarrolloPiso.js, apps/frava-pavimento/test/
Depende de: 161 (no está integrada; esta tarea la incluye).
Pruebas: `codex/tareas/162.pruebas.sh`

Empieza con la entrega de la 161:

```bash
git fetch origin codex/161-desarrollo-canal-1
git checkout FETCH_HEAD -- apps/frava-canal/src/draw apps/frava-canal/test apps/frava-pavimento/src/draw/desarrolloPiso.js apps/frava-pavimento/test
```

Lee `codex/revisiones/161.md`, `codex/tareas/161-desarrollo-canal-1.md` (reglas, siguen valiendo) y `codex/revisiones/153.md`.

## A. Correcciones

Los cuatro puntos de `codex/revisiones/161.md` y los dos remates de láminas de `codex/revisiones/153.md` (Creager A–A y caída con obstáculos). `npm test` de Canal termina con 0 fallas.

## B. Desarrollo numérico en las otras seis memorias de Canal

- **Tomas** (todas las del menú): ventana con reja, s y su interpolación, b, espacios, barrotes, ancho total, α, transición y radio; azud con H₀ y la carga sobre la cresta; colchón, con la última pasada completa y d₁ comprobado con su ecuación. En la toma tirolesa y la galería de infiltración, todas las ecuaciones del método.
- **Toma lateral** (`tomaCanal`): los dos tirantes normales con su comprobación, área, diámetro comercial con el motivo de los rechazados, v, hv, Δh, las dos opciones de Sme, caja, cotas, longitudes, pendiente de salida y muros.
- **Rápidas y caídas**: q, yc, θ, un tramo completo del perfil con sus dos secciones y el balance de energía, aireación y muro, sección al pie, y₂ y la poza elegida con bloques, amortiguadores y umbral. En la caída, todas sus longitudes y los obstáculos si los hay. En la sección trapezoidal, la rama que corresponde.
- **Desarenador**: velocidad de Camp, las tres velocidades de caída y su promedio, cámara, las tres longitudes y la adoptada, transición, vertedero (α comprobado con su ecuación), lavado, compuerta y muro.
- **Puente canal**: sección 4, ancho crítico y adoptado, transiciones, las tres ecuaciones de energía comprobadas con los tirantes hallados, cotas, Froude, paredes, muros y remanso.
- **Aforos** (todas las estructuras del menú): cada ecuación con sus coeficientes. Si el coeficiente sale de una tabla o figura, se muestra con sus argumentos. En el Parshall, también la corrección por sumergencia; en Creager, la carga y el perfil; en el lateral, los pasos del método usado.

En las seis, resultados, tablas y datos salen redondeados como en la 161. Hoy hay «77.40841 °», «0.6871321 m» y «0.1645746 m³/s».

## Fuera de alcance

`src/calc/`, pantallas, exportaciones, dependencias, `web/` y las otras apps. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`desarrollo.test.js` de Canal cubre todas las ramas y estructuras, sin Python. `bash codex/tareas/162.pruebas.sh` termina sin otra falla que «ya no aparecen N números de las tablas» por los redondeos y la columna que esta tarea pide cambiar (la referencia es de Claude); pega su salida y di qué números son. `npm test` termina en 0 en las diez apps. No entregues con pruebas en rojo: si una prueba vieja contradice la tarea, actualízala y dilo. Después lee completos los seis PDF en `web/capturas/documentos/`.
