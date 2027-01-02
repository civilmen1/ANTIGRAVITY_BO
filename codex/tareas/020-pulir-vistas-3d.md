# 020 · Pulir las vistas 3D: tubo circular, perfil de remanso legible y flecha de flujo en el dibujo
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/vista3d.test.js
Depende de: 016 (integrada). Corre en paralelo con la 017: no comparten archivos.

Pruebas: `codex/tareas/020.pruebas.sh`

## Objetivo
Claude dibujó las 8 vistas de la 016 (canal trapezoidal y circular, resalto, remanso, francis, thomson, compuerta y
parshall) y las revisó una por una. Seis se ven bien. Hay que corregir 3 defectos visuales. No cambies los números ni
los rótulos de cotas.

## Defectos y corrección
1. **Canal circular.**
   - El tubo se dibuja con un anillo de líneas oscuras por cada faceta, lo que forma una mancha negra. Las caras de una
     superficie curva **no** llevan trazo entre facetas: usa `trazo: 'none'` (o el mismo color del relleno) en las caras
     de la extrusión del arco. Deja el contorno solo en las tapas y en las aristas de silueta.
   - El plano del terreno corta el tubo por la mitad. En circular, el terreno va a nivel `H + e` (corona del tubo
     enterrado) o se omite el plano superior y se dibuja una zanja recortada. El tubo no debe quedar atravesado.
2. **Remanso.** Con L = 1280 m, la exageración de ×102 deja una rampa ilegible.
   - Limita la relación largo/ancho dibujado: el largo en pantalla nunca pasa de unas 4 veces el ancho dibujado.
   - Para eso usa una escala longitudinal comprimida con el rótulo `H comprimida`. La exageración vertical se limita a lo
     necesario para que la diferencia entre y inicial y final se vea, como mínimo un 15 % de la altura del dibujo.
   - El rótulo dice las dos escalas, por ejemplo `Esc. V = k × H`.
   - Las paredes no tapan la superficie: corte en el lado cercano, como en el resalto.
3. **Flecha de flujo.**
   - Reemplaza el texto `Flujo ↗` por una flecha 3D **dentro de la escena**, sobre la superficie del agua, apuntando en
     +x (el eje del canal), con la palabra `Flujo` a su lado.
   - En la compuerta, el vertedero y el orificio, la flecha va aguas arriba de la estructura.

## Pruebas (`test/vista3d.test.js`)
- Circular: las caras del arco no llevan `stroke` oscuro. Cuenta los polígonos con el color `tinta` y comprueba que
  sean menos de 10.
- Remanso con el caso inicial (L = 1280): la caja de la escena cumple que ancho/alto del dibujo de la superficie
  ≤ 4 y el SVG contiene `H comprimida`.
- Las 4 vistas contienen la flecha: un `<polygon` o `<path` con la clase o el id `flujo`, y no el texto `Flujo ↗`.
- Las pruebas existentes siguen pasando.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- Las memorias, `App.js` y `src/ui/`. No agregar dependencias.
