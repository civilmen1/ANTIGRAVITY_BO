# 058 · Caída vertical: ancho b, transiciones, caída con obstáculos USBR y ventilación (Villón, cap. 4)
Agente: codex
Archivos: apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/test/rapidas.test.js, apps/frava-canal/src/draw/memoriaRapida.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js
Depende de: 057 (integrada).

Pruebas: `codex/tareas/058.pruebas.sh`

## Objetivo
La tarea 043 corrigió Ld con Rand, y agregó yp, Lt y el criterio de Sieñchin. Lo que aún falta de la revisión
(`codex/fuentes/villon-revision-modulos-existentes.md` §2, léela completa) son estas cuatro cosas:
1. **Sugerencia de ancho b** con las fórmulas del libro (pp. 67–68). **Reutiliza `sugerirAnchoRapida`** de la tarea
   055; no la copies.
2. **Transiciones rectas** de entrada y salida (p. 68), cuando se da el canal opcional `canal: { b, z, n, S }`.
   - Reutiliza `tiranteNormal` y la misma lógica de transición que `calcularRapida` (22.5°).
   - Si esa lógica está dentro de `calcularRapida`, extráela a una función común y úsala en los dos sitios.
3. **Caída con obstáculos (USBR, pp. 71–73)**, opción `obstaculos: true`. Solo las relaciones algebraicas en yc:
   - longitud mínima de la poza: L ≥ Ld + 2.55·yc;
   - ubicación de los obstáculos: Lob = Ld + 0.8·yc;
   - tirante aguas abajo mínimo: y₂ ≥ 2.15·yc;
   - altura de los obstáculos: 0.8·yc;
   - ancho y espaciamiento: 0.4·yc;
   - umbral final: 0.4·yc.

   Todos VERIFICADO, con p. 72. El nomograma de la fig. 4.4 **no** se implementa; avisa que Ld/Δh con obstáculos
   se toma de Rand como aproximación.
   - Si se da `tiranteAbajo` y es menor que 2.15·yc, avisa: «tirante aguas abajo insuficiente para caída con obstáculos».
4. **Aviso de ventilación (p. 70), siempre en caída vertical:** «Ventilar la cámara de aire bajo la lámina:
   agujeros en los muros o ensanchar la poza 10–20 cm por lado; colocar lloraderos en la pared vertical».

Además, el **escalón final y₂/6** queda marcado como «opcional según Villón, fig. 4.2», sin cambiar su valor ni
su fuente.

## Valores de referencia (ejemplo de la p. 74, cálculo de Claude; referencia derivada, no del libro)
**Datos:** Q = 0.5, dz = 0.80, b por Dadenkov = 0.765·Q^0.4 = 0.5798.

**Valores esperados** (tolerancia 1e-3 relativa):

| Magnitud | Valor |
|---|---|
| yc | 0.4232 |
| D | 0.14808 |
| Ld | 2.054 |
| y₁ | 0.1918 |
| y₂ | 0.7929 |
| yp | 0.5255 |
| L Sieñchin | 3.0055 |
| Lt | 5.0595 |
| Obstáculos: Lmín | 3.1333 |
| Obstáculos: Lob | 2.3926 |
| Obstáculos: y₂ mín | 0.9099 |
| Obstáculos: altura | 0.3386 |
| Obstáculos: ancho, espaciamiento y umbral | 0.1693 |

Con b empírica = 1.2516: Ld = 1.3556 y Lt = 3.4736.

Las sugerencias de b para Q = 0.5 deben coincidir con `sugerirAnchoRapida`: Dadenkov 0.5798, empírica 1.2516.

## UI y memoria
- **`herramientas.js`:** agrega a la caída vertical los campos opcionales del canal, `obstaculos` (sí/no) y
  `tiranteAbajo`. Respeta el filtro de `criterioResalto`.
- **`memoriaRapida.js`:** agrega una sección de caída con obstáculos con su tabla, la sección de transiciones y el
  aviso de ventilación.
- **Lámina:** sin cambios. Si quieres dibujar los obstáculos, es otra tarea.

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
- El nomograma de la fig. 4.4.
- Las caídas pequeñas de SENARA.
- Lámina y 3D.
- No cambiar Ld, y₁, y₂, yp ni Lt, que ya están verificados en la tarea 043.
- No agregar dependencias.
