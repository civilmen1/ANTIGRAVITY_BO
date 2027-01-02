# 100 · FRAVA Zapata: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-zapata/package.json, apps/frava-zapata/package-lock.json (nuevo), apps/frava-zapata/app.json (nuevo), apps/frava-zapata/App.js (nuevo), apps/frava-zapata/index.js (nuevo), apps/frava-zapata/metro.config.js (nuevo), apps/frava-zapata/assets/ (nuevo), apps/frava-zapata/src/config.js (nuevo), apps/frava-zapata/src/ui/ (nuevo), apps/frava-zapata/src/draw/ (nuevo), apps/frava-zapata/src/calc/ (solo para exponer avisos y notas), apps/frava-zapata/tools/memorias_zapata.js (nuevo), apps/frava-zapata/test/ (nuevos y existentes), web/inicio/
Depende de: 099 y 097 (integradas).
Pruebas: `codex/tareas/100.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 099 dejó el motor en `apps/frava-zapata`. Esta tarea lo convierte en una app como FRAVA Muro:
- pantallas;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/zapata/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/097-frava-muro-app-memorias-web.md` y su resultado en `apps/frava-muro/`. Haz lo
  mismo, cambiando Muro por Zapata.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/zapata.md`, para las citas. La §11 lista las decisiones que la memoria debe mostrar.
- **Validadores de Claude:** `apps/frava-zapata/tools/validar_zapata.py` y `validar_memorias_zapata.py`. Léelos y no
  los modifiques. El de memorias define el contrato de `tools/memorias_zapata.js`, las etiquetas exactas de las filas,
  las citas, las frases obligatorias y las palabras prohibidas.

## 1. App Expo `apps/frava-zapata`

**Dependencias.** Las mismas de `apps/frava-muro/package.json` y en las mismas versiones. Genera un `package-lock.json`
coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Zapata"`, `slug: "frava-zapata"`.
- `android.package: "com.civilmens.fravazapata"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Muro (`shortName: "Zapata"`) y `experiments.baseUrl: "/zapata"`.
- Los mismos permisos que Muro.

**Íconos.** Copia en `assets/` los de Muro y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-zapata'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Muro.

**`App.js`.**
- Marca `FRAVA · 01/10`.
- Portada: «Zapatas aisladas de hormigón armado, calculadas en el celular.».

**`src/ui/menu.js`.** Grupo «Cimentaciones», con dos obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `verificar` | Verificar una zapata | Presiones, cortante, punzonamiento, flexión y aplastamiento de una zapata dada | `['Memoria']` |
| `dimensionar` | Dimensionar una zapata | La menor zapata que cumple, por tanteo de 5 en 5 cm | `['Memoria']` |

### Pantallas

Una por obra, con los campos del motor de la 099 y sus valores por defecto.

**Comunes:**
- Columna (`cx`, `cy`), cargas (`PD`, `PL` y los cuatro momentos), materiales, recubrimiento y diámetro de barra.
- `qadm`, `Df` y `gammaSuelo`, con el rótulo «del estudio geotécnico».
- Bajo el título, la línea «ACI 318-08, según el texto de NSR-10 Título C».
- Resultado en vivo, cada comprobación con su «Cumple» o «No cumple»:
  - presión máxima y mínima, y si hay contacto total (rótulo «criterio de proyecto»);
  - cortante en X y en Y, y punzonamiento, con `Vu` y `φVc`;
  - armado en X y en Y: acero, número de barras y separación;
  - aplastamiento y pasadores;
  - longitud de desarrollo, con el aviso de gancho si no alcanza.

**`Verificar.js`:** además `B`, `L` y `h`. Ejemplo inicial: `zapata-centrada`.

**`Dimensionar.js`:** además `relacion` y `hMin`; muestra `B`, `L` y `h` hallados. Calcula al tocar «Calcular», no en
cada tecla. Ejemplo inicial: `zapata-dimensionada`.

Las dos pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Avisos y notas del motor

Agrégalos sin cambiar ningún número. El aviso de gancho ya existe.
- **Notas** (siempre):
  - «Norma: ACI 318-08, según el texto de NSR-10 Título C.»
  - «qadm es dato del estudio geotécnico; la app no calcula la capacidad portante.»
  - «El contacto total en servicio es criterio de proyecto, no de norma.»
  - «La presión de diseño máxima se aplica uniforme en toda la zapata; queda del lado seguro.»
- **Avisos** (cuando ocurre): un aviso por cada comprobación que no cumple (presión, contacto total, cortante en X o
  en Y, punzonamiento, flexión, aplastamiento, altura mínima).

## 3. Memorias (`src/draw/documentoZapata.js`, `memoriaZapata.js`)

**Base común.** Como `documentoMuro.js`:
- cabecera con «FRAVA Zapata v…»;
- código `FZ-…`;
- cuadro de firmas «Cálculo: FRAVA Zapata v…»;
- secciones numeradas.

**Orden de las secciones (`<h2>`):**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Verificaciones
5. Observaciones

**Datos de entrada:** tabla Dato | Valor | Unidad | Origen. Origen dice «Usuario», «Estudio geotécnico» o la fuente del
valor por defecto. Los valores se muestran redondeados, sin colas de decimales.

**Método y ecuaciones:**
- cita las secciones de la ficha con su número, por ejemplo «NSR-10 C.11.11.2.1 (C.11-31 a C.11-33)»;
- muestra las ecuaciones usadas en notación lineal;
- citas obligatorias: «ACI 318-08», «NSR-10», alguna sección «C.11» y alguna «C.15»;
- frases obligatorias: «estudio geotécnico» y «criterio de proyecto»;
- no debe aparecer «NB 1225001» ni «318-19».

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador (unidad y decimales entre paréntesis):

- «Carga total de servicio» (kN, 1)
- «Presión máxima de servicio» y «Presión mínima de servicio» (kPa, 1)
- «Presión de diseño qu» (kPa, 1)
- «Cortante en X: Vu», «Cortante en X: φVc», «Cortante en Y: Vu» y «Cortante en Y: φVc» (kN, 1)
- «Punzonamiento: Vu» y «Punzonamiento: φVc» (kN, 1)
- «Momento de diseño en X» y «Momento de diseño en Y» (kN·m, 1)
- «Acero en X» y «Acero en Y» (mm², 0)
- «Barras en X» y «Barras en Y» (0)
- «Separación en X» y «Separación en Y» (mm, 0)
- «Aplastamiento: φPnb» (kN, 0): el menor entre columna y zapata
- «Longitud de desarrollo» (mm, 0)
- Solo al dimensionar: «Ancho B», «Largo L» y «Altura h» (m, 2)

Si la sección no alcanza a flexión, el acero, las barras y la separación de esa dirección van con «—».

**Verificaciones.** Una fila por comprobación, con «Cumple» o «No cumple» y el límite aplicado, y el veredicto global.
Si la zapata cumple, la sección no contiene «No cumple»: la longitud de desarrollo insuficiente se informa como aviso
de gancho, con la palabra «gancho», no como «No cumple».

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_zapata.js`

Escribe en `tools/salida/memorias_zapata/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`.

| Id | Tipo | Caso de `validar_zapata.py` |
|---|---|---|
| `zapata-centrada` | zapata | `zap-base`; cumple |
| `zapata-momento` | zapata | `zap-momento`; contacto total |
| `zapata-despegue` | zapata | `zap-triangular`; presión triangular, no cumple |
| `zapata-dimensionada` | dimensionar | `dim-base`; cumple |

## 5. Versión web

- `web/construir.sh` ya exporta `zapata` en cuanto existe su `app.json`: no lo modifiques.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Zapata»: «Zapatas aisladas de hormigón armado», con el enlace
  `zapata/` y el ícono `zapata.png`.
- `web/validar_web.js` es de Claude y exige `/zapata/` en cuanto existe `apps/frava-zapata/app.json`.

## Pruebas de aceptación

`bash codex/tareas/100.pruebas.sh`. Deben pasar todas, también las de las otras apps y la web.

## Fuera de alcance

- Láminas y exportaciones: tarea 101.
- Los números del motor de la 099: no los cambies.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
