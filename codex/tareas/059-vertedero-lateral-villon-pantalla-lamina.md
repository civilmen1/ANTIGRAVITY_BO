# 059 · Vertedero lateral (Villón): pantalla y lámina AF-01, y dos retoques de láminas
Agente: codex
Archivos: apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 058 (integrada).

Pruebas: `codex/tareas/059.pruebas.sh`

## Objetivo
La tarea 057 dejó el tipo `lateralVillon` listo en el cálculo, la memoria y `herramientas.js`, pero tiene dos pendientes
(`codex/revisiones/057.md`, «Observaciones»):
1. No aparece en la pantalla `Caudales.js`. Se exportó aparte como `OPCION_LATERAL_VILLON` y no entró a `TIPOS_AFORO`.
2. No tiene lámina.

Además, quedan dos retoques menores de la tarea 052 (`codex/revisiones/052.md`).

## 1. Pantalla
- Agrega `OPCION_LATERAL_VILLON` a `TIPOS_AFORO` y quita la exportación aparte, si ya no hace falta.
- En `Caudales.js`, muestra los campos de `lateralVillon` con etiquetas y unidades:
  - b (m), z, n, S, a (m), L (m) o Qv (m³/s) según el modo, y1 (m), Q1 (m³/s, opcional);
  - selector `coeficienteM` (teórica / Bazin / valor), con `mUsuario` cuando se elige valor;
  - `taludCresta`, dL.
- Resultados en pantalla: Qv, Q0, y0, Q1, y1, m promedio, k y los avisos.
- Reutiliza los componentes de formulario que ya usa la pantalla. No crees componentes nuevos si alguno existente
  sirve.

## 2. Lámina AF-01 para `lateralVillon` (escalas «Indicadas»)
1. **Vista isométrica** con el giro de 100°: el canal trapezoidal con el vertedero lateral en un costado.
2. **Planta:** el canal, el vertedero de longitud L con la cresta marcada, el sentido del flujo y las líneas de corte.
3. **Corte A-A, perfil a lo largo de la cresta:**
   - el perfil de la lámina de agua, de y0 a y1, con los puntos cada 0.5 m del resultado;
   - la cresta a la altura a;
   - las cargas h₀ y h₁ acotadas.
4. **Corte B-B, sección trapezoidal por el vertedero:**
   - b, z, y1, la cresta a;
   - la barrera con su talud de cresta;
   - la **altura de muro** del lado opuesto, con `bordoLibreUSBR`.
5. **Cuadro de datos:**
   - Q0, Q1, Qv, L, a, m y k;
   - la altura de muro, marcada DERIVADO.

Reutiliza la función de corte trapezoidal de canal que ya existe en `planos.js`, y no dupliques la de la lámina
`lateral`. Agrega el caso `LateralVillon` a `validar_dxf.py`, con el ejemplo de la p. 95: b = 2, z = 1,
n = 0.015, S = 0.001, a = 0.85, L = 6, y1 = 1.05.

## 3. Retoques de la tarea 052
- **TR-01, perfil:** separa el rótulo «ΔH = …» de su línea de cota para que no quede pegado.
- **PC-01, corte B-B del puente canal:** hoy está a 1:200. Usa la mayor escala de `ESCALAS` que entre en su ventana.

## Pruebas
- **`herramientas.test.js`:** `TIPOS_AFORO` incluye `lateralVillon`, y `calcularAforoUI` con los campos de texto
  devuelve Qv = 0.7554 ± 1e-4.
- **`planos.test.js`:**
  - la lámina de `lateralVillon` trae escala «Indicadas», los cortes A-A y B-B y los textos Qv, h₀, h₁ y H muro;
  - el corte B-B de PC-01 queda a una escala mayor que 1:200.
- Corre `python3 tools/validar_dxf.py` y **mira** `caso_LateralVillon.png`, `caso_TransicionVillon.png` y
  `caso_PuenteCanalVillon.png`. Describe lo que ves en el mensaje final.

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
- Cálculos: `aforos.js` no se toca.
- El `lateral` de De Marchi y su lámina.
- No agregar dependencias.
