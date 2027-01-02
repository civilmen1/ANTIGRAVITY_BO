# 060 · Lámina de la caída vertical con transiciones, cámara de aire y obstáculos (Villón, cap. 4)
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 059 (integrada).

Pruebas: `codex/tareas/060.pruebas.sh`

## Objetivo
Las tareas 043 y 058 agregaron a `calcularCaidaVertical` lo siguiente:
- Ld, yp, Lt y Sieñchin;
- las transiciones (con `canal`);
- la caída con obstáculos (con `obstaculos: true`).

La lámina RA-01 de la caída sigue con el dibujo anterior. Esta tarea dibuja esos resultados **cuando existen**. Una
caída sin canal ni obstáculos se sigue dibujando igual que hoy.

**Reutiliza** lo mismo que la lámina de la rápida de la tarea 056:
- la función de transición en planta;
- `laminaEscalasIndicadas`;
- `escenaDatos` con el giro de 100°.

## Lámina RA-01, caída vertical
1. **Planta:**
   - canal de llegada;
   - transición de entrada (22.5°, longitud acotada);
   - sección de control de ancho b;
   - poza con Ld y la longitud del resalto acotadas;
   - transición de salida;
   - líneas de corte A-A, B-B y C-C.

   Con obstáculos, dibuja la fila de dados en Lob, con su ancho y su espaciamiento, y el umbral final.
2. **Perfil A-A:**
   - la caída dz;
   - la lámina vertiente;
   - la cámara de aire con yp acotado;
   - y₁ y y₂;
   - Ld, la longitud del resalto y Lt;
   - la **altura de muro** de la poza.

   Con obstáculos, agrega:
   - los dados (altura 0.8·yc) en Lob;
   - el umbral final (0.4·yc);
   - L mínima = Ld + 2.55·yc.
3. **Corte B-B, sección de control:** b, yc y altura de muro.
4. **Corte C-C, poza:** ancho, y₂, BL y altura de muro. Con obstáculos, el alzado de los dados.
5. **Cuadro de datos:**
   - D, Ld, y₁, y₂, yp, Lt y b;
   - las longitudes de las transiciones;
   - los datos de los obstáculos;
   - la altura de muro (DERIVADO).
6. **Nota de ventilación** de la p. 70, con el texto del aviso del cálculo.
7. Escalas «Indicadas» cuando las vistas tengan escalas distintas. Grosores según ISO 128, sin la palabra
   «preliminar».

## Vista 3D
- Agrega las transiciones, los dados y el umbral.
- Respeta el giro de 100°.

## Casos de validación
Agrega a `validar_dxf.py` dos casos con el ejemplo de la p. 74 (Q = 0.5, dz = 0.80, b = 0.5798):
- **`CaidaVillon`:** con `canal: { b: 0.5, z: 1, n: 0.025, S: 0.001 }`. Es un supuesto de Claude; anótalo en la
  nota de la lámina.
- **`CaidaVillonObstaculos`:** lo mismo, más `obstaculos: true`.

Mira `caso_CaidaVillon.png`, `caso_CaidaVillonObstaculos.png` y `caso_RapidaCaida.png`. Este último no debe
cambiar. Describe lo que ves en el mensaje final.

## Pruebas
- **`planos.test.js`:**
  - con canal, RA-01 de la caída trae las líneas de corte, «Transición» y los textos yp, Ld y Lt;
  - con obstáculos, trae «Obstáculos» y «Umbral final»;
  - la escala es «Indicadas» cuando corresponde.
- **`vista3d.test.js`:** con obstáculos, la escena tiene tantos sólidos de dado como calcule el número de dados que
  caben en b, con ancho y espaciamiento de 0.4·yc.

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
- El nomograma de la fig. 4.4.
- No agregar dependencias.
