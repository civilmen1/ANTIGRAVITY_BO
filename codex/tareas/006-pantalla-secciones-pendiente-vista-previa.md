# 006 · Pantalla: tipo de sección primero, revestimientos, unidad de pendiente y vista previa antes de exportar
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/formulario.js, apps/frava-canal/test/formulario.test.js
Depende de: 003, 004 y 005 (integradas)

Pruebas: `codex/tareas/006.pruebas.sh`

## Objetivo
El motor (003), la paleta (004) y el dibujo (005) ya soportan 4 secciones, 6 revestimientos, suelos y el criterio
automático. La pantalla (`App.js`) todavía pide los datos del trapecio de siempre. Pedidos del usuario:
1. **Lo primero es definir el tipo de sección:** trapezoidal, triangular, rectangular o circular.
2. Elegir entre **todos los revestimientos** compatibles con esa sección.
3. **Pendiente con selector de unidad: % o m/m.** Agrega también ‰, que es la unidad del cuadro de la lámina.
4. **Vista previa de la memoria y del plano antes de exportar.**
5. Usar la **paleta nueva**.
6. Criterio de diseño automático: los revestidos a máxima eficiencia y los sin revestir a mínima infiltración.
   La pantalla lo muestra y deja cambiarlo a "Lo pongo yo".

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`:
- `App.js`, entero.
- `src/calc/canal.js` y `revestimientos.js`: `calcularCanal`, `REVESTIMIENTOS`, `SUELOS`, `SECCIONES`, `compatible`,
  `pendienteAmm` y `pendienteDesdeMm`. Lee qué campos acepta `calcularCanal` (`seccion`, `suelo`, `diametro` y `modo`).
- `src/ui/piezas.js` (`Campo`, `Opciones`, `Boton` y `Titulo`) y `src/ui/tema.js` (`C` y `F`).
- `src/draw/seccion.js` y `memoria.js`: `svgSeccion`, `laminaHtml`, `memoriaHtml` y `dxfSeccion`.

## Qué implementar

### 1. `src/ui/formulario.js` (nuevo, sin React, CommonJS)
La lógica de la pantalla va aquí, para poder probarla con `node --test`:
- `opcionesRevestimiento(seccion)` → `[[clave, etiqueta]]`, solo con los compatibles (usa `compatible`). La etiqueta es `Nombre · n 0.014`.
  Para tierra la etiqueta es `Tierra (sin revestir)`, sin n, porque el n depende del suelo.
- `normalizar(datos)`: si el revestimiento elegido ya no es compatible con la sección nueva, cambia al primer
  compatible. Hace lo mismo con el modo si deja de aplicar. Devuelve los datos corregidos.
- `entradaMotor(datos)` → el objeto para `calcularCanal`:
  - convierte la pendiente con `pendienteAmm(valor, unidad)`, el espesor de cm a m y el diámetro en m;
  - acepta coma decimal;
  - manda **siempre** `seccion` y, con tierra, `suelo`;
  - no manda `z` en `rectangular` ni en `circular`, y no manda `b` en `triangular` ni en `circular`.
- `camposVisibles(datos)` → lista de claves de campos a mostrar:
  - z: trapezoidal y triangular;
  - b: trapezoidal y rectangular, solo en modo `fijo`;
  - D: circular en modo `fijo`;
  - espesor: revestidos excepto geomembrana; en geomembrana se muestra fijo `1.5 mm`;
  - suelo: solo tierra.
- `cambiarUnidadPendiente(datos, unidadNueva)`: convierte el **valor escrito** a la nueva unidad para que la
  pendiente no cambie. Ejemplo: `0.001 m/m` → `0.1 %` → `1 ‰`.

### 2. `App.js`, en este orden de pantalla
1. **01 · Tipo de sección**: `Opciones` con las 4, cada una con un icono SVG chico de su forma
   (`react-native-svg`, que ya está instalado). Va **primero**, antes que todo dato.
2. **02 · Datos del canal**:
   - Caudal Q.
   - Pendiente S, con un selector de unidad `m/m | % | ‰` al lado del campo (usa `Opciones` compacto o
     un selector propio en `formulario.js` + `App.js`). La ayuda debajo muestra la equivalencia en vivo, p. ej. `= 0.10 % = 1.00 ‰`.
   - Revestimiento (solo los compatibles). Con tierra, debajo, el **tipo de suelo** (`SUELOS`), mostrando su vMax.
   - Talud, espesor y diámetro según `camposVisibles`.
   - Criterio: `Opciones` con `Automático (recomendado)` y `Lo pongo yo`. Debajo, en una línea, el criterio
     resuelto que devuelve el motor (`r.criterio`), p. ej. `Mínima infiltración (canal sin revestir)`.
   - Bordo libre y longitud: como hoy.
3. **03 · Resultado**: como hoy. En circular muestra `Ø D` en vez de `ANCHO b`. Muestra la cantidad de
   revestimiento con su unidad (`r.cantidadRevestimiento`, `r.unidadRevestimiento`) en lugar de "Concreto".
   Las verificaciones no cumplidas que no son error (`talud`) van en color `C.aviso`.
4. **04 · Vista previa y descarga**: para memoria y plano, dos botones por fila:
   `VER` (vista previa) y `DESCARGAR PDF` (lo de hoy).
   - Vista previa con **`Print.printAsync({ html })`** de `expo-print`, que ya está instalado. En Android abre la
     vista previa del sistema con el documento renderizado. **No agregues `react-native-webview`** ni otra dependencia.
   - Plano A3: pasa el mismo html de `laminaHtml`, con `width: 1191` y `height: 842`, como en la exportación.
   - DXF: no tiene vista previa propia. El botón `VER` del DXF muestra la vista previa del plano PDF, que tiene
     la misma lámina. Explícalo con un texto chico bajo el botón.
   - La vista previa **no** pide registro (`Registro`). Solo `DESCARGAR` sigue pidiéndolo, como hoy.
5. **Paleta:**
   - reemplaza en `App.js` todo color escrito a mano por claves de `C`: celdas en `C.blanco` y la figura en `C.blanco` con borde `C.tinta`;
   - las tarjetas de resultado van en `C.aguaClara`;
   - el botón DXF usa `C.obra` como acento.
   Los colores regionales (`region.color`) siguen como hoy.
6. `INICIAL`: sección `trapezoidal`, pendiente `1` con unidad `‰`, concreto, modo `automatico` y suelo `franco_firme`.
   El resto como hoy.
7. `resumen()` (registro de descargas): agrega `seccion` y `suelo`. No agregues datos personales nuevos.

### 3. Pruebas (`test/formulario.test.js`)
- Con `circular`, los revestimientos ofrecidos no incluyen `tierra` ni `geomembrana`. Con `trapezoidal` se ofrecen los 6.
- `normalizar`: tierra + cambio a rectangular → el revestimiento pasa a uno compatible.
- `entradaMotor`:
  - con `0,5` y `%` da `S = 0.005`;
  - en circular no manda `z` ni `b`;
  - con tierra manda `suelo`.
- `cambiarUnidadPendiente`: ida y vuelta m/m → % → ‰ → m/m sin perder precisión (tolerancia 1e-12).
- `camposVisibles`: triangular no tiene `b`; circular en modo fijo tiene `D` y no tiene `z`.
- Por cada combinación compatible (sección × revestimiento) y con los datos de `INICIAL` adaptados con `normalizar`,
  `calcularCanal(entradaMotor(d)).ok === true`. Usa Q = 0.5 y S = 1 ‰.
  Si alguna combinación falla, **no** la saques de la prueba: repórtalo en tu mensaje final.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- No tocar `src/calc/`, `src/draw/`, `tools/`, `src/ui/tema.js`, `piezas.js`, `Registro.js` ni `backend-hf/`.
  Si te falta algo de esos archivos, anótalo en tu mensaje final y Claude abre otra tarea.
- No agregar dependencias.
- No cambiar el flujo de registro ni los datos que se envían, salvo `seccion` y `suelo` en `resumen()`.
