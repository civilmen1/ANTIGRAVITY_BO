# 024 · Pantalla Caudales: vertederos Creager, cresta ancha y lateral
Agente: codex
Archivos: apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/test/herramientas.test.js
Depende de: 022 (integrada). Corre en paralelo con la 023: no comparten archivos.

Pruebas: `codex/tareas/024.pruebas.sh`

## Objetivo
La pantalla Caudales debe ofrecer los tres tipos nuevos del motor (tarea 022) con sus campos, sus valores opcionales y
sus modos de cálculo. La UI solo convierte textos a números y llama al motor. **No** copies fórmulas ni coeficientes
por defecto: si un campo opcional queda vacío, no se envía y el motor aplica su valor por defecto.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/ui/herramientas.js`: `TIPOS_AFORO`, `CAMPOS_AFORO`, `INICIAL_AFORO`, `camposAforo`, `entradaAforo` (hoy
  solo `Hb` es opcional) y `calcularAforoUI`;
- `src/ui/pantallas/Caudales.js`: etiquetas de los campos, selector de modo, resultados, coeficientes y avisos;
- `src/calc/aforos.js`: nombres de entrada de `creager` (`L, h, P, Hd, N, Kp, Ka, C`), `crestaAncha`
  (`b, Lc, h, P, h2, Cd`) y `lateral` (`B, P, Q1, y1, L, Cm`), más `resolverCarga` y `resolverLongitud`.

## Qué implementar

### 1. `herramientas.js`
- **`TIPOS_AFORO`:** agrega `['creager', 'Vertedero Creager']`, `['crestaAncha', 'Vertedero de cresta ancha']` y
  `['lateral', 'Vertedero lateral']`.
- **`CAMPOS_AFORO`:**
  - `creager: ['L', 'P', 'Hd', 'N', 'Kp', 'Ka', 'C']`;
  - `crestaAncha: ['b', 'Lc', 'P', 'h2', 'Cd']`;
  - `lateral: ['B', 'P', 'Q1', 'y1', 'Cm']`.
- **Campos opcionales:** agrega `OPCIONALES_AFORO = ['Hb', 'P', 'Hd', 'h2', 'Cd', 'Cm', 'C', 'Kp', 'Ka']`.
  - `entradaAforo` omite el campo si el texto está vacío, en lugar de mandar `NaN`.
  - **Excepción:** en `lateral`, `P` es obligatorio; si está vacío, se manda `NaN` y el motor da el error.
  - Ojo: `Cd` hoy existe en orificio con valor inicial `'0.61'`. Debe seguir funcionando igual.
- **Modos:**
  - `lateral` usa `modo: 'Q'` (calcula el caudal vertido con L) y `modo: 'L'` (calcula L con el caudal vertido
    deseado);
  - en `camposAforo`, la variable de `lateral` es `L`, y en modo `L` el campo es `Q`;
  - `calcularAforoUI` llama a `resolverLongitud` en ese caso;
  - Creager y cresta ancha usan `h` como los demás vertederos.
- **`INICIAL_AFORO`:** agrega los textos iniciales sin cambiar los que ya existen:
  - `Lc: '1'`, `B: '2'`, `Q1: '2'`;
  - `P`, `Hd`, `h2`, `C`, `Kp`, `Ka` y `Cm` vacíos.
  - **Conflicto:** `L` y `y1` ya existen con `'1'`, y `P` vacío impide calcular `lateral` en el arranque. Si esto
    obliga a otro valor por tipo, haz que el cambio de tipo en `Caudales.js` cargue los valores iniciales del tipo
    elegido desde una tabla `INICIAL_POR_TIPO` en `herramientas.js`. Los casos que deben dar `ok`:
    - creager `L=10, h=1`;
    - crestaAncha `b=2, Lc=1, h=0.30`;
    - lateral `B=2, P=0.5, Q1=2, y1=1, L=1`.

### 2. `Caudales.js`
- **Etiquetas en español, con unidad:**
  - `P`: `Altura del paramento P (m)`;
  - `Hd`: `Carga de diseño Hd (m), opcional`;
  - `Kp` y `Ka`: `Coef. de pilas Kp, opcional` y `Coef. de estribos Ka, opcional`;
  - `C`: `Coeficiente C, opcional`;
  - `Lc`: `Longitud de cresta Lc (m)`;
  - `h2`: `Carga aguas abajo h2 (m), opcional`;
  - `B`: `Ancho del canal B (m)`;
  - `Q1`: `Caudal de llegada Q1 (m³/s)`;
  - `y1`: `Tirante aguas arriba y1 (m)`;
  - `Cm`: `Coeficiente de De Marchi Cm, opcional`.
- **Selector de modo:**
  - `lateral`: `Caudal vertido Q` / `Longitud L`;
  - Creager y cresta ancha: `Caudal Q` / `Carga h`, igual que Francis.
- **Resultados:**
  - Creager: Q, He y Le;
  - cresta ancha: Q, H, Cd y H/Lc;
  - lateral: Q vertido, Q2, y2, E y F1.
- Los coeficientes con su estado y los avisos, como hoy. La vista 3D, la memoria y los planos siguen como están
  (botones de la tarea 018).

## Pruebas (`test/herramientas.test.js`)
- Los 3 casos iniciales por tipo dan `ok: true`.
- `entradaAforo` en Creager con Hd vacío **no** incluye `Hd`. Con `"1,5"` lee 1.5.
- En cresta ancha, `h2` vacío no se envía, y con `h2 = '0.25'` y `h = '0.30'` aparece el aviso de sumergencia.
- En `lateral`:
  - modo `L` con `Q = '0.65615'` (y Cm = 0.6) da L ≈ 1 (1e-3);
  - con P vacío da `ok: false`.
- Orificio con `Cd: '0.61'` sigue igual. Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/` y `src/draw/` (tareas 022 y 023), y `App.js`.
- No agregar dependencias.
