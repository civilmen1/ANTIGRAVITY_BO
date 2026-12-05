# 056 · Lámina de la rápida con transiciones, trayectoria y colchón (Villón, cap. 3)
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 055 (integrada).

Pruebas: `codex/tareas/056.pruebas.sh`

## Objetivo
La tarea 055 agregó a `calcularRapida` estos resultados:
- transiciones de entrada y salida;
- curvas I y II;
- trayectoria;
- colchón: elevación, h y L de Sieñchin.

Esta tarea los dibuja en la lámina RA-01 y en la vista 3D, **cuando existen**. Las rápidas sin cotas se siguen
dibujando igual que hoy.

**Reutiliza:**
- La lámina RA-01 actual.
- La función de transición en planta de `transiciones.js` / `planos.js`.
- `laminaEscalasIndicadas`.
- `escenaDatos` con el giro de 100°.

## Lámina RA-01
1. **Planta:**
   - canal de llegada;
   - transición de entrada (22.5°, longitud acotada);
   - rápida de ancho b;
   - trayectoria;
   - colchón con su longitud L;
   - transición de salida;
   - canal de salida.

   Incluye líneas de corte A-A (eje), B-B (rápida) y C-C (colchón).
2. **Perfil A-A:**
   - fondo con sus cotas: inicio, fin de la rápida, colchón y canal de salida;
   - lámina de agua;
   - curva de la trayectoria;
   - colchón con su profundidad h y y₁, y₂ acotados;
   - **altura de muro** de la rápida y del colchón;
   - escalas H y V exageradas, como en los otros perfiles.
3. **Corte B-B** (rápida rectangular): b, tirante y altura de muro.
4. **Corte C-C** (colchón): ancho, y₂, BL y altura de muro.
5. **Gráfico pequeño de las curvas I y II**: dibuja solo el tramo de `colchon.tablaCurvas` con y₁ entre 0.5·y₁ y el
   tirante al fin de la rápida; la tabla empieza en 0.01 m y ahí la curva I da cotas absurdas (−326). Muestra (elevación contra y₁), con el punto de cruce rotulado: y₁ y la
   elevación. Es opcional si no cabe; en ese caso, una tabla en el cuadro.
6. **Cuadro de datos:** b sugerido y usado, y₁, y₂, elevación del colchón, h, L de Sieñchin, longitud de la
   trayectoria y altura de muro (DERIVADO).
7. **Escalas:** «Indicadas» cuando las vistas tengan escalas distintas.

Grosores según ISO 128, sin la palabra «preliminar».

## Vista 3D
Agrega:
- transiciones;
- trayectoria, como superficie curva del fondo;
- colchón rebajado.

Respeta el giro de 100°.

## Caso de validación
- Agrega a `validar_dxf.py` el caso `RapidaVillon` con los datos del ejemplo de la p. 63 que usa la tarea 055.
- Corre `python3 tools/validar_dxf.py`, mira `caso_RapidaVillon.png` y describe lo que ves en el mensaje final.
- Revisa también que `caso_RapidaLisa.png` y `caso_RapidaUSBRIII.png` no cambien su contenido.

## Pruebas
- `planos.test.js`:
  - RA-01 con cotas trae los textos de y₁, y₂, h y «Trayectoria»;
  - trae los cortes A-A, B-B y C-C;
  - la escala es «Indicadas».
- `vista3d.test.js`: con colchón, la escena tiene un sólido de colchón más bajo que el fin de la rápida.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Cálculos: no cambies `rapidas.js`.
- Rápida trapezoidal.
- No agregar dependencias.
