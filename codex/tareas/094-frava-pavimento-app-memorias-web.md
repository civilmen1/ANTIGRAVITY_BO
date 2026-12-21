# 094 · FRAVA Pavimento: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-pavimento/package.json, apps/frava-pavimento/package-lock.json (nuevo), apps/frava-pavimento/app.json (nuevo), apps/frava-pavimento/App.js (nuevo), apps/frava-pavimento/index.js (nuevo), apps/frava-pavimento/metro.config.js (nuevo), apps/frava-pavimento/assets/ (nuevo), apps/frava-pavimento/src/config.js (nuevo), apps/frava-pavimento/src/ui/ (nuevo), apps/frava-pavimento/src/draw/ (nuevo), apps/frava-pavimento/tools/memorias_pavimento.js (nuevo), apps/frava-pavimento/test/ (nuevos y existentes), web/construir.sh, web/inicio/
Depende de: 093 (integrada).
Pruebas: `codex/tareas/094.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 093 dejó el motor AASHTO 93 en `apps/frava-pavimento`. Esta tarea lo convierte en una app como FRAVA Vial:
- pantallas;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/pavimento/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/090-frava-vial-app-memorias-web.md` y su resultado en `apps/frava-vial/`.
  - Haz lo mismo, cambiando Vial por Pavimento: `App.js`, `index.js`, `app.json`, `metro.config.js`, `src/config.js`,
    `src/ui/menu.js`, `src/ui/datos.js`, `src/ui/pantallas/CalculoVial.js`, `src/draw/documentoVial.js` y
    `tools/memorias_vial.js`.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/pavimentos-aashto93.md`, para las citas.
- **Validadores de Claude:** `apps/frava-pavimento/tools/validar_pavimento.py` y `validar_memorias_pavimento.py`.
  Léelos y no los modifiques. El de memorias define el contrato de `tools/memorias_pavimento.js` y las etiquetas
  exactas de las filas.

## 1. App Expo `apps/frava-pavimento`

**Dependencias.** Las mismas de `apps/frava-vial/package.json` y en las mismas versiones. Genera un
`package-lock.json` coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Pavimento"`, `slug: "frava-pavimento"`.
- `android.package: "com.civilmens.fravapavimento"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Vial (`shortName: "Pavimento"`) y `experiments.baseUrl: "/pavimento"`.
- Los mismos permisos que Vial.

**Íconos.** Copia en `assets/` los de Vial y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-pavimento'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Vial.
El servidor de registros (`apps/frava-canal/backend-hf/app.py`) ya acepta `frava-pavimento`.

**`App.js`.**
- Marca `FRAVA · 07/10`.
- Portada: «Pavimentos flexibles y rígidos AASHTO 93, calculados en el celular.».

**`src/ui/menu.js`.** Grupo «Pavimentos», con tres obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `transito` | Tránsito de diseño | Ejes equivalentes W18 desde el aforo por tipo de vehículo (AASHTO 93) | `['Memoria']` |
| `flexible` | Pavimento flexible | Número estructural y espesores por capas (AASHTO 93) | `['Memoria']` |
| `rigido` | Pavimento rígido | Espesor de losa con k compuesto y pérdida de soporte (AASHTO 93) | `['Memoria']` |

### Pantallas

**`Transito.js`:**
- Tabla editable de vehículos: nombre, TMDA y ejes con tipo y carga en t.
- Flota inicial con los vehículos 6 a 9 y el articulado del Cuadro 9.2 del TESA, cargados (ficha §4).
- Rótulo: «supuestos del proyecto, verifique los límites legales».
- Años, crecimiento, DS y DL.
- Elección de pavimento y de SN o D supuestos para los LEF.
- Botón «Usar W18 en el diseño», que lleva el valor a las pantallas de diseño.

**`Flexible.js`:**
- Campos de la 093.
- Selector de R con las confiabilidades recomendadas (DAP-03 p. 53).
- Mr o CBR de la subrasante.
- Por capa, E o CBR, `a` opcional y m.
- Guía de m con la tabla de drenaje de DAP-03 p. 70.
- Resultado en vivo: tabla de capas con a, m, D requerido y adoptado en cm, y SN* de cada capa.
- Ejemplo inicial: B1 del validador (Guayaramerín, tramo 1).

**`Rigido.js`:**
- Campos de la 093.
- Guía de J y Cd con las tablas de DAP-04 p. 37 y p. 34, y guía de LS con la tabla de p. 29.
- Resultado en vivo: k∞, krf, k de diseño y D requerido y adoptado.
- Ejemplo inicial: B5 del validador (DAP-04 Ej. 1, en SI).

Las tres pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Memorias (`src/draw/documentoPavimento.js`, `memoriaTransito.js`, `memoriaFlexible.js`, `memoriaRigido.js`)

**Base común.** Como `documentoVial.js`:
- cabecera con «FRAVA Pavimento v…»;
- código `FP-…`;
- cuadro de firmas «Cálculo: FRAVA Pavimento v…»;
- secciones numeradas.

**Orden de las secciones (`<h2>`):**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Verificaciones
5. Observaciones

**Datos de entrada:** tabla Dato | Valor | Unidad | Origen. Origen dice «Usuario» o la fuente del valor por defecto.

**Método y ecuaciones:**
- cita «AASHTO 1993» (Guía de diseño de estructuras de pavimento) y las fuentes de la ficha con abreviatura y página
  (`DAP-03 p. 42`, `DAP-04 p. 11`…);
- muestra las ecuaciones usadas en notación lineal;
- incluye la nota «AASHTO 93 es un método empírico» (flexible y rígido).

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador:

- Flexible:
  - «Desviación normal Zr» (4)
  - «Número estructural sobre la base SN1» (3)
  - «Número estructural sobre la subbase SN2» (3)
  - «Número estructural requerido SN3» (3)
  - «Coeficiente de capa a1», «a2», «a3» (3)
  - «Espesor de carpeta D1», «Espesor de base D2», «Espesor de subbase D3» (cm, 1)
  - «Número estructural adoptado» (3)
- Rígido:
  - «Desviación normal Zr» (4)
  - «Módulo elástico del concreto Ec» (MPa, 0)
  - «Módulo de reacción de diseño k» (MPa/m, 1)
  - «Espesor requerido de losa» (cm, 1)
  - «Espesor adoptado de losa» (cm, 1)
  - k∞ y krf, si existen
- Tránsito:
  - «Factor de crecimiento G» (3)
  - «Ejes equivalentes W18» (0)
  - una fila «Factor camión: {nombre}» (3) por vehículo

**Verificaciones.** Flexible y rígido: «Cumple» o «No cumple» con el motivo. En el flexible es SNtotal ≥ SN3; en el
rígido, D dentro de 5–14 in.

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 3. `tools/memorias_pavimento.js`

Escribe en `tools/salida/memorias_pavimento/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`, y en el rígido `cumple`.

| Id | Tipo | Caso |
|---|---|---|
| `flexible-guayara` | flexible | B1 con Mr en MPa; cumple |
| `flexible-cbr` | flexible | subrasante con CBR < 10 y sin Mr; capas con CBR |
| `rigido-dap04` | rígido | B5 en SI (subbase, roca a 1.50 m, LS = 1) |
| `transito-flota` | tránsito | la flota inicial de la pantalla, crecimiento > 0 |

## 4. Versión web

- `web/construir.sh` exporta también `pavimento`.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Pavimento»: «Pavimentos flexibles y rígidos AASHTO 93», con el
  enlace `pavimento/` y el ícono `pavimento.png`.
- `web/validar_web.js` es de Claude y exige `/pavimento/` en cuanto existe `apps/frava-pavimento/app.json`.

## Pruebas de aceptación

`bash codex/tareas/094.pruebas.sh`. Deben pasar todas, también las de Vial, Canal y Agua, y la web.

## Fuera de alcance

- Láminas y Civil 3D: tarea 095.
- El motor de la 093: no lo cambies, salvo para exponer avisos y notas.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
