# 012 · Pantallas y navegación: Canal · Resalto · Remanso · Caudales
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/ui/documento.js, apps/frava-canal/src/ui/pantallas/Resalto.js, apps/frava-canal/src/ui/pantallas/Remanso.js, apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/test/herramientas.test.js
Depende de: 009, 010, 011 y 013 (integradas). Corre en paralelo con la 014: no comparten archivos.

Pruebas: `codex/tareas/012.pruebas.sh`

## Objetivo
Los motores de resalto (009), remanso (010) y aforos (011) y sus memorias ya están integrados y probados, pero la app
solo muestra el diseño del canal. Esta tarea agrega una barra de herramientas arriba y una pantalla por herramienta.
Cada pantalla tiene sus datos, los resultados, el esquema y la memoria, con vista previa y descarga en PDF, como en
HCanales (menús Tirante normal, Resalto hidráulico, Remanso y Caudales).

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `App.js`: `Pantalla`, `ejecutar`, `pedir` (vista previa libre; para descargar hay que registrarse), `Registro` y los estilos `s`;
- `src/ui/piezas.js` (`Campo`, `Opciones`, `Boton`, `Titulo`), `src/ui/tema.js` (`C`, `F`) y `src/ui/formulario.js`
  (`cambiarUnidadPendiente` y el patrón de normalizar textos a números);
- motores y memorias, solo para usarlos:
  - `src/calc/resalto.js`: `calcularResalto({seccion, dims:{b,z,D,p}, Q, y1 | y2})` → `{ok, errores, avisos, y1, y2, yc, Fr1, Fr2, dE, eficiencia, L, tipo, …}`;
  - `src/calc/remanso.js`: `metodoDirecto({seccion, dims, Q, n, S0, y1, y2, tramos})` y `metodoTramosFijos({…, y1, dx, tramos})`.
    **Lanzan `RangeError`** con un mensaje en español cuando los datos no sirven; no devuelven `ok`;
  - `src/calc/aforos.js`: `calcularAforo({tipo, …})`, `resolverCarga({tipo, Q, …})` y `resolverAbertura({Q, b, y1, Cc})`.
    Nombres de entrada: orificio `forma`, `diametro`, `ancho`, `alto`, `Cd`, `h`; compuerta `b`, `y1`, `a`, `Cc`;
    francis `L`, `N`, `h`; thomson `h`; parshall `W` (en m, una de las gargantas admitidas), `Ha`, `Hb`;
  - `src/draw/memoriaResalto.js` (`svgResalto`, `memoriaResaltoHtml`), `src/draw/perfilRemanso.js` (`svgPerfil`,
    `memoriaRemansoHtml`) y `src/draw/memoriaAforo.js` (`memoriaAforoHtml`).

**Regla de oro:** no copies geometría ni fórmulas en la UI. La UI solo convierte textos a números, llama al motor y
muestra el resultado.

## Qué implementar

### 1. `src/ui/herramientas.js` (CommonJS, funciones puras, sin React)
- `HERRAMIENTAS = [['canal','Canal'], ['resalto','Resalto'], ['remanso','Remanso'], ['caudales','Caudales']]`.
- `INICIAL_RESALTO`, `INICIAL_REMANSO` e `INICIAL_AFORO`: datos iniciales en texto, con un caso que dé `ok`:
  - resalto: rectangular, b=2, Q=5, y1=0.40;
  - remanso: trapezoidal, b=2, z=1.5, Q=5, n=0.015, S0=0.001, directo de y1=2.5 a y2=1.3 con 20 tramos;
  - aforo: Francis con L=1, N=0 y h=0.20.
- `entradaResalto(d)`, `entradaRemanso(d)` y `entradaAforo(d)`: pasan los textos (coma o punto decimal) a la
  entrada exacta del motor. Solo incluyen los `dims` que la sección usa.
  - Remanso: convierte S0 desde la unidad elegida (m/m, %, ‰). Reutiliza la conversión que ya existe en
    `formulario.js`; si no está exportada como función pura, anótalo en tu mensaje final y **no** la dupliques.
  - Aforo: convierte la garganta Parshall de su rótulo (`3"`, `1'`, …) a metros (1 pie = 0.3048 m).
- `calcularResaltoUI(d)`, `calcularRemansoUI(d)` y `calcularAforoUI(d)` → siempre `{ok, errores, …}`:
  - en remanso, atrapan el `RangeError` y lo devuelven como `{ok:false, errores:[mensaje]}`;
  - en aforo, eligen `calcularAforo`, `resolverCarga` o `resolverAbertura` según lo que el usuario pida (`Q` o
    `carga/abertura`).
- `camposResalto(d)`, `camposRemanso(d)` y `camposAforo(d)`: lista de campos visibles, como `camposVisibles`.

### 2. `src/ui/documento.js`
`async function abrirDocumento(html, { vistaPrevia, titulo, apaisado })`:
- con vista previa: `Print.printAsync`;
- si no: `Print.printToFileAsync` y luego `Sharing.shareAsync`.

`App.js` lo usa también para la memoria y el plano del canal. Así ninguna pantalla repite ese bloque. El DXF sigue
igual.

### 3. Pantallas (`src/ui/pantallas/*.js`)
Cada una recibe `{ acento, meta, pedirDescarga }`. `pedirDescarga(fn)` es la función de `App.js` que exige registro
antes de descargar.
- **Resalto:**
  - datos: sección (las 5, con `Opciones`); Q; los campos de la sección; tirante conocido (`y1 aguas arriba` o
    `y2 aguas abajo`) y su valor;
  - resultados en grilla: y1, y2, yc, Fr1, ΔE, eficiencia, L (`—` si es null) y tipo de resalto; los avisos en color `C.aviso`;
  - el esquema `svgResalto(r)` con `SvgXml`;
  - botones `Ver memoria` y `Descargar memoria (PDF)`.
- **Remanso:**
  - datos: sección (solo las que acepta `remanso.js`), Q, n, S0 con su unidad, campos de la sección, y1, método
    (`Directo: hasta y2` o `Tramos fijos: Δx`, con la nota `Δx negativo = hacia aguas arriba`) y número de tramos;
  - resultados: tipo de perfil (p. ej. `M1`), yn, yc, L, y una tabla corta con la primera fila, cada 5 tramos y la última;
  - el esquema `svgPerfil`;
  - memoria `memoriaRemansoHtml`, con ver y descargar.
- **Caudales:**
  - datos: estructura (orificio, compuerta, vertedero Francis, vertedero triangular Thomson y Parshall); qué
    calcular (`Caudal Q` o `Carga h`; en compuerta `Abertura a`); los campos de la estructura; en Parshall, la garganta
    con `Opciones`;
  - resultados: Q y la variable resuelta, los coeficientes con su `estado` (VERIFICADO o SELECCIONADO) y los avisos;
  - memoria `memoriaAforoHtml`, con ver y descargar.

### 4. `App.js`
- Debajo de la cabecera, la barra `Opciones` con `HERRAMIENTAS`. El estado `herramienta` arranca en `canal`, y en
  `canal` la pantalla queda igual que hoy.
- El registro y `registrar('descarga', …)` se aplican igual a las descargas de las nuevas memorias, con
  `accion: 'memoria-resalto' | 'memoria-remanso' | 'memoria-aforo'`.
- No cambies el diseño del canal, ni sus textos, ni su cálculo.

## Pruebas (`test/herramientas.test.js`)
- Los 3 `INICIAL_*` dan `ok: true`.
- `entradaResalto` en trapezoidal da `dims` `{b, z}`, y en circular `{D}`. Con `"0,40"` se lee 0.40.
- Remanso:
  - con S0 = `0.1` en `%`, el motor recibe 0.001;
  - con y2 del otro lado de yn, `calcularRemansoUI` da `ok:false` con el mensaje del motor y no lanza excepción.
- Aforo:
  - con la garganta `1'` se usa W = 0.3048;
  - en modo carga, Francis con Q=0.16457 da h≈0.20 (1e-3);
  - la compuerta en modo abertura llama a `resolverAbertura`.
- Los `campos*` muestran p solo en parabólica y D solo en circular.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `src/draw/` y `formulario.js`. Si hace falta exportar algo, anótalo en el mensaje final.
- Diseño de pozas disipadoras, curvas de remanso en parabólica si `remanso.js` no la acepta, y el ingreso de la parábola
  por espejo T (como en HCanales): son tareas futuras.
- No agregar dependencias. No usar librerías de navegación: la barra de herramientas es un `useState`.
