# 090 · FRAVA Vial: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-vial/package.json, apps/frava-vial/package-lock.json (nuevo), apps/frava-vial/app.json (nuevo), apps/frava-vial/App.js (nuevo), apps/frava-vial/index.js (nuevo), apps/frava-vial/metro.config.js (nuevo), apps/frava-vial/assets/ (nuevo), apps/frava-vial/src/config.js (nuevo), apps/frava-vial/src/ui/ (nuevo), apps/frava-vial/src/draw/ (nuevo), apps/frava-vial/src/calc/cajonHidraulica.js, apps/frava-vial/tools/memorias_vial.js (nuevo), apps/frava-vial/test/ (nuevos y existentes), web/construir.sh, web/inicio/
Depende de: 089 (integrada).

Pruebas: `codex/tareas/090.pruebas.sh`

## Pedido del usuario

> «Vamos con la APP 8 del ranking.» «Todas las app APK y las versiones web.»

La tarea 089 dejó el motor hidráulico de `apps/frava-vial`. Esta tarea lo convierte en una app como FRAVA Agua y FRAVA Canal:

- pantallas;
- registro antes de descargar;
- memoria en PDF;
- versión web en `apps.frava.com.bo/vial/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`).

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:

- **Estructura de la app a imitar:** `apps/frava-agua/` (`App.js`, `index.js`, `app.json`, `metro.config.js`, `package.json`, `src/config.js`, `src/ui/menu.js`, `src/ui/pantallas/Sumidero.js`, `src/draw/documentoAgua.js`, `src/draw/memoriaPluvial.js`, `tools/memorias_agua.js`). Vial importa de `../frava-canal/src/...` igual que Agua: inicio, registro, leads, almacén, piezas, tema, menú, revisiones, documento e imprimir.
- **Versión web:** la tarea 088, `codex/tareas/088-frava-web-apps-frava-com-bo.md`. Lo importante:
  - los archivos `*.web.js`;
  - `src/web/entorno` en `index.js`;
  - `web.output: single`;
  - `experiments.baseUrl`.
- **Revisión 089:** `codex/revisiones/089.md`, en particular la observación sobre el sobrevertido.
- **Validadores de Claude:** `apps/frava-vial/tools/validar_hidraulica.py` y `apps/frava-vial/tools/validar_memorias_vial.py`. Léelos y no los modifiques. El de memorias define el contrato de `tools/memorias_vial.js` y las etiquetas exactas de las filas.

## 1. Corrección del motor (observación de la revisión 089)

Con sobrevertido, todo el estado hidráulico se informa con el caudal que realmente pasa por el cajón (`Qcajon`), no con `Qd`. Esto vale para:

`qCelda, x, regimen, dc, Hc, HWi, H, ho, HWo, metodoSalida, control, HW, cotaHW, yn, ySalida, vSalida, FrSalida`

`Qd` sigue siendo el caudal total. `validar_hidraulica.py` ya espera este comportamiento. Agrega una prueba que lo cubra.

## 2. App Expo `apps/frava-vial`

**Dependencias.** Las mismas de `apps/frava-agua/package.json` y en las mismas versiones, sin `fflate` si no la usas. Genera un `package-lock.json` coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Vial"`, `slug: "frava-vial"`.
- `android.package: "com.civilmens.fravavial"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`: el projectId lo agrega Claude.
- El bloque `web` como en Agua (`name: "FRAVA Vial"`, `shortName: "Vial"`) y `experiments.baseUrl: "/vial"`.
- Los mismos permisos y permisos bloqueados que Agua.

**Íconos.** Copia en `assets/` los de Agua. En el PR, avisa que hay que cambiarlos por íconos propios.

**`src/config.js`.** `APP_ID = 'frava-vial'`, `APP_VERSION = '1.0.0'` y la reexportación de `LEADS_URL`, `PRIVACIDAD_URL` y `ENLACE_DESCARGA` de canal. El servidor de registros ya acepta `frava-vial`.

**`App.js`.**
- La misma estructura que Agua: elegir departamento, inicio con menú, registro, revisión del documento y pantallas.
- Marca `FRAVA · 08/10`.
- Portada: «Alcantarillas cajón y cunetas, calculadas en el celular.».

**`src/ui/menu.js`.** Dos obras en el grupo «Drenaje vial»:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `cajon` | Alcantarilla cajón | Control de entrada y salida, sobrevertido y velocidad de salida (HDS-5, FHWA 2012) | `['Memoria']` |
| `cuneta` | Cuneta de carretera | Ancho de inundación, capacidad y longitud máxima (HEC-22, 4.ª ed., FHWA 2024) | `['Memoria']` |

Los entregables de plano y DXF llegan en la tarea 092.

**`src/ui/pantallas/Cajon.js` y `Cuneta.js`.**
- Siguen el patrón de `Sumidero.js`:
  - campos numéricos con unidades;
  - selector de tipo de entrada (`ENTRADAS_CAJON`) y de revestimiento (`REVESTIMIENTOS`);
  - resultados en vivo, con los avisos visibles;
  - `BotonesMemoria` de `frava-canal/src/ui/documento`.
- Los valores iniciales salen del caso DG 1.4 de HDS-5 en SI para el cajón, y del Ejemplo 5.3 de HEC-22 para la cuneta. Los dos dan resultado válido al abrir.
- El cajón muestra el sobrevertido solo si se ingresa la cota de corona.
- El multiplicador climático va con la nota «criterio del proyectista; no hay factor reglamentario».

## 3. Memorias (`src/draw/documentoVial.js`, `memoriaCajon.js`, `memoriaCuneta.js`)

**Base común.** Usa `frava-canal/src/draw/controlDocumento` como `documentoAgua.js`:
- cabecera con «FRAVA Vial v…»;
- código `FV-…`;
- cuadro de firmas «Cálculo: FRAVA Vial v…»;
- secciones numeradas.

**Orden de las secciones:**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Curva de desempeño (solo cajón)
5. Verificaciones
6. Observaciones (avisos y notas)

**Método y ecuaciones.**
- Cajón: cita HDS-5, 3.ª ed., FHWA-HIF-12-026 (2012), con las Ec. A.1, A.2, A.3, 3.5, 3.6b y 3.9, la Tabla A.1, la Tabla C.2 y §3.1.6.
- Cuneta: cita HEC-22, 4.ª ed., FHWA-HIF-24-006 (2024), con las Ec. 5.2 y 5.9.

**Resultados.** Una tabla `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal y las etiquetas exactas que lee el validador:
- Cajón:
  - «Caudal de diseño Qd» (3 decimales)
  - «Carga de control de entrada HWi» (3)
  - «Carga de control de salida HWo» (3, o «—» si es supercrítico)
  - «Control» («Entrada» o «Salida»)
  - «Carga de diseño HW» (3)
  - «Cota del agua a la entrada» (3)
  - «Velocidad de salida» (2)
  - con sobrevertido, también «Caudal por la corona» (3) y la explicación de Cr con la Fig. 3.11.
- Cuneta:
  - «Caudal de diseño Qd» (3)
  - «Ancho de inundación T» (3)
  - «Tirante y» (3)
  - «Velocidad V» (2)
  - «Capacidad llena Qmax» (3)
  - con método racional, también «Longitud máxima Lmax» (1).

**Curva de desempeño (HDS-5 §3.2).** Una `<table class="desempeno">` con Q = 0.5, 0.75, 1, 1.25 y 1.5 de Qd. Las columnas son Q y HW, y luego control y caudal por la corona si hay. Cada fila se calcula con el motor.

**Verificaciones.** «Cumple» o «No cumple» según `cumple`, con el motivo.

**Observaciones.** Cada aviso y cada nota del motor, tal cual. Si `fClima ≠ 1`, la memoria declara el «Multiplicador climático».

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_vial.js`

Escribe en `tools/salida/memorias_vial/` un `<id>.html` y un `<id>.json` (`{ tipo: 'cajon' | 'cuneta', entrada, resultado }`) por cada caso. El `entrada` del JSON es el que recibe el motor.

| Id | Caso | Debe dar |
|---|---|---|
| `cajon-dg14` | DG 1.4 en SI, cajón 5×5 pies (1.524 × 1.524 m) | Control de entrada, sin sobrevertido |
| `cajon-sobrevertido` | B = D = 2 m, Q = 12, fClima = 1.15, L = 15, S = 0.01, entrada `8-2`, TW = 0.8, cota de entrada 3800, cota de corona 3803, corona de 80 m, HWadm = 2.6, vAdm = 4.5 | Sobrevertido, no cumple |
| `cajon-salida` | Un caso con control de salida | Lo eliges tú |
| `cuneta-racional` | Método racional | Cumple |
| `cuneta-desborda` | Una cuneta que desborda | No cumple |

## 5. Versión web

- `web/construir.sh` exporta también `vial`.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Vial»: «Alcantarillas cajón y cunetas», con el enlace `vial/` y el ícono `vial.png`, copiado del ícono de la app.
- `web/validar_web.js` es de Claude y ya exige `/vial/`.

## Pruebas de aceptación

`codex/tareas/090.pruebas.sh` corre, en este orden:

1. `npm test` en `apps/frava-vial`.
2. `validar_hidraulica.py` y `validar_memorias_vial.py`, los dos con `0 fallas`.
3. `npx expo export --platform android` de Vial.
4. Las pruebas de Agua y Canal, que deben seguir pasando.
5. `bash web/construir.sh` y `node web/validar_web.js`, con `0 fallas`.

## Fuera de alcance

- La estructura (091), las láminas, el DXF y Civil 3D (092).
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
