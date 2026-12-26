# 042 · Girar las vistas 3D 100° en sentido horario sobre el eje vertical Z
Agente: codex
Archivos: apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/vista3d.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 041 (integrada).

Pruebas: `codex/tareas/042.pruebas.sh`

## Objetivo
El usuario pide: «gira los esquemas 3D 100° sobre el eje Z o de elevación, en horario».

Todas las vistas 3D (pantalla y lámina) pasan por `escenaDatos` en `vista3d.js`, que proyecta con `isometrica(orientar(p))`.
Agrega en ese único lugar un giro en planta de **100° en sentido horario visto desde arriba** (eje Z hacia arriba).
No toques cada obra por separado.

## Qué implementar
- Constante exportada `GIRO_Z_GRADOS = -100`: negativo es horario visto desde +Z.
- Función exportada `girarZ([x, y, z], grados)` que devuelve `[x·cosθ − y·sinθ, x·sinθ + y·cosθ, z]`, con θ en
  radianes.
- `orientar` aplica primero el giro que ya existe (`desdeAguasAbajo`) y después `girarZ(·, GIRO_Z_GRADOS)`.
- La profundidad del ordenamiento (`profundidad`) y la flecha de flujo (`flechaFlujo`) usan **el mismo** `orientar`,
  para que el pintor siga ordenando bien las caras.
- El sombreado (`sombrear`) sigue igual: la luz queda fija al modelo.
- Los rótulos de cabecera no cambian.

## Pruebas (`test/vista3d.test.js`)
- `girarZ([1, 0, 0], -100)` ≈ `[cos100°, −sin100°, 0]` = `[−0.173648…, −0.984807…, 0]`, con tolerancia 1e-12.
- `girarZ` conserva z y la longitud en planta.
- Para un punto `p`, `escenaDatos` proyecta igual que `isometrica(girarZ(p, -100))`. Ajusta las pruebas que fijaban
  coordenadas proyectadas sin giro y anota cuáles en el mensaje final; no las borres.
- Todas las vistas 3D (canal, resalto, remanso, aforos, tomas, rápidas y Parshall) generan coordenadas finitas, sin
  `NaN`.

## Revisión visual
Corre `python3 tools/validar_dxf.py` y **mira** los PNG de canal, rápida USBR III, toma y Parshall.
- Si alguna cara queda mal ordenada (una pared lejana tapa a una cercana) con el giro nuevo, corrígelo en el criterio
  de profundidad común, no con excepciones por obra.
- Si la isométrica ya no entra en su ventana de la lámina, ajusta el encuadre (`encajar`), no la escala de la lámina.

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
- Cambiar cálculos o la geometría de las obras.
- Agregar controles de giro en la pantalla.
- No agregar dependencias.
