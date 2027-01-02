# 009 · Resalto hidráulico en las 5 secciones: tirantes conjugados, pérdida, longitud y tipo
Agente: codex
Archivos: apps/frava-canal/src/calc/resalto.js, apps/frava-canal/src/draw/memoriaResalto.js, apps/frava-canal/test/resalto.test.js
Depende de: 008 (integrada: `centroide` de las 5 secciones)

Pruebas: `codex/tareas/009.pruebas.sh`

## Objetivo
Es una herramienta que hoy falta, comparada con HCanales V3.0 (menú "Resalto hidráulico"). Calcula el resalto en
secciones rectangular, trapezoidal, triangular, parabólica y circular. Se usa al pie de una rápida, de un vertedor de
demasías o aguas abajo de una compuerta. Esta tarea entrega **el motor y la memoria HTML**. La pantalla va en la 012;
**no** toques `App.js`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `src/calc/secciones.js`: `propiedades(tipo, dims, y)` y `centroide(tipo, dims, y)`. Reutilízalas.
- `src/calc/canal.js`: `G` y `tiranteCritico`.
- `src/calc/remanso.js`: estilo del motor y la bisección.
- `src/draw/perfilRemanso.js` y `memoria.js`: estilo de SVG y memoria. No los modifiques.

## Ecuaciones
1. **Ecuación general (fuerza específica)**, Villón (HCanales 3.0), "Ecuación general del resalto":
   `M(y) = Q²/(g·A) + A·ȳ`, con ȳ la profundidad del centroide del área mojada.
   - Los tirantes conjugados cumplen `M(y1) = M(y2)`, con `y1 < yc < y2`.
   - Dado y1 (supercrítico), hallar y2 en `(yc, y_max)` por bisección. También el inverso: dado y2, hallar y1 en `(0, yc)`.
   - En circular, `y < 0.938·D`. Si el conjugado no cabe, el conducto entra en carga: error claro.
2. **Energía:** `E = y + Q²/(2gA²)`, pérdida `ΔE = E1 − E2` y eficiencia `E2/E1`.
3. **Froude:** `Fr = V/√(g·A/T)`. Exige `Fr1 > 1`; si no, error `No hay resalto: el flujo de entrada no es supercrítico`.
4. **Tipo de resalto** según Fr1: `<1.7` ondular, `1.7–2.5` débil, `2.5–4.5` oscilante, `4.5–9` estable y
   `>9` fuerte. Fuente: Chow (1959), *Open-Channel Hydraulics*, cap. 15. Si el rango es oscilante, avisa:
   `Resalto oscilante: produce ondas aguas abajo; evitar en el diseño`.
5. **Longitud del resalto.** No hay fuente verificada en el repositorio, así que todas van `SELECCIONADO` y la memoria
   dice `verificar`:
   - Rectangular: `L = 6.9·(y2 − y1)`, fórmula práctica usual.
   - Trapezoidal: `L = K·(y2 − y1)`, con K según el talud (tabla de Sieñchin, citada en textos de hidráulica de canales):
     | z | 0 | 0.5 | 0.75 | 1.0 | 1.25 | 1.5 |
     |---|---|---|---|---|---|---|
     | K | 5.0 | 7.9 | 9.2 | 10.6 | 12.6 | 15.0 |
     Interpola linealmente. Fuera de 0 ≤ z ≤ 1.5, `L = null` con aviso.
   - Triangular, parabólica y circular: `L = null` y el aviso
     `Sin fórmula de longitud verificada para esta sección; estimar con ensayo o bibliografía específica`.

## Qué implementar
- `src/calc/resalto.js`:
  - `calcularResalto({ seccion, dims, Q, y1 })` o `({ seccion, dims, Q, y2 })` →
    `{ ok, errores, avisos, y1, y2, yc, Fr1, Fr2, V1, V2, E1, E2, dE, eficiencia, altura: y2 − y1, L, fuenteL, estadoL, tipo, M1, M2 }`;
  - `fuerzaEspecifica(seccion, dims, Q, y)`, exportada para las pruebas.
- `src/draw/memoriaResalto.js`:
  - `svgResalto(r)`: esquema longitudinal con la superficie que sube de y1 a y2 a lo largo de L (o de un largo
    indicativo con la leyenda `L no calculada`), la línea de energía con ΔE acotado, y y1 e y2 acotados;
  - `memoriaResaltoHtml(r, meta)`: memoria A4 con datos, ecuaciones con fuente, resultados, tipo, avisos y el esquema.

## Pruebas (`test/resalto.test.js`)
- Rectangular contra Bélanger, `y2/y1 = (√(1 + 8·Fr1²) − 1)/2`, con tolerancia 1e-6. Casos: b = 2, Q = 5 e
  y1 = 0.25, 0.40 y 0.60.
- Rectangular: `ΔE = (y2 − y1)³ / (4·y1·y2)`, con tolerancia 1e-6.
- Trapezoidal con z = 0 da lo mismo que rectangular con el mismo b.
- En las 5 secciones, `|M(y1) − M(y2)| / M(y1) < 1e-9`, `y1 < yc < y2` y `dE > 0`.
- El inverso desde y2 devuelve el mismo y1 con tolerancia 1e-8.
- Con Fr1 ≤ 1 da `ok: false`. Circular con conjugado que no cabe da `ok: false`.
- Tipo: casos con Fr1 de 1.5, 2, 3, 6 y 10 → ondular, débil, oscilante, estable y fuerte.
- Longitud: trapezoidal con z = 0.625 interpola K = 8.55. Triangular da `L = null` con su aviso.
- La memoria y el SVG no contienen `undefined`, `NaN` ni `null` como texto (L null se muestra como `—`).

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```

## Fuera de alcance
- `App.js`, `src/ui/` y los archivos existentes de `src/calc/` y `src/draw/`.
- Diseño de pozas disipadoras USBR (tipos I a IV) y de umbrales: es una tarea futura.
- No agregar dependencias.
