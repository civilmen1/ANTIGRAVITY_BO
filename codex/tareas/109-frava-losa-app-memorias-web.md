# 109 · FRAVA Losa: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-losa/package.json, apps/frava-losa/package-lock.json (nuevo), apps/frava-losa/app.json (nuevo), apps/frava-losa/App.js (nuevo), apps/frava-losa/index.js (nuevo), apps/frava-losa/metro.config.js (nuevo), apps/frava-losa/assets/ (nuevo), apps/frava-losa/src/config.js (nuevo), apps/frava-losa/src/ui/ (nuevo), apps/frava-losa/src/draw/ (nuevo), apps/frava-losa/src/calc/ (solo para exponer avisos y notas), apps/frava-losa/tools/memorias_losa.js (nuevo), apps/frava-losa/test/ (nuevos y existentes), web/inicio/
Depende de: 108 y 097 (integradas).
Pruebas: `codex/tareas/109.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 108 dejó el motor en `apps/frava-losa`. Esta tarea lo convierte en una app como FRAVA Muro:
- pantallas;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/losa/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/097-frava-muro-app-memorias-web.md` y su resultado en `apps/frava-muro/`. Haz lo
  mismo, cambiando Muro por Losa.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/losa.md`, para las citas. La §8 lista las decisiones que la memoria debe mostrar.
- **Validadores de Claude:** `apps/frava-losa/tools/validar_losa.py` y `validar_memorias_losa.py`. Léelos y no los
  modifiques. El de memorias define el contrato de `tools/memorias_losa.js`, las etiquetas exactas de las filas, las
  citas y las palabras prohibidas.

## 1. App Expo `apps/frava-losa`

**Dependencias.** Las mismas de `apps/frava-muro/package.json` y en las mismas versiones. Genera un `package-lock.json`
coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Losa"`, `slug: "frava-losa"`.
- `android.package: "com.civilmens.fravalosa"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Muro (`shortName: "Losa"`) y `experiments.baseUrl: "/losa"`.
- Los mismos permisos que Muro.

**Íconos.** Copia en `assets/` los de Muro y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-losa'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Muro.

**`App.js`.**
- Marca `FRAVA · 05/10`.
- Portada: «Losas en dos direcciones: momentos, armado y cortante, en el celular.».

**`src/ui/menu.js`.** Grupo «Losas», con dos obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `panel` | Panel sobre vigas o muros | Momentos por coeficientes (Método 3), armado, cortante y cargas a las vigas | `['Memoria']` |
| `directo` | Losa sin vigas | Momento estático y su reparto por el método directo | `['Memoria']` |

### Pantallas

Una por obra, con los campos del motor de la 108 y sus valores por defecto. Bajo el título, la línea «ACI 318-08,
según el texto de NSR-10 Título C».

**`Panel.js`:**
- luces libres `la` (corta) y `lb` (larga), espesor, materiales, recubrimiento, diámetro, cargas y factores;
- el caso de bordes se elige entre nueve botones, cada uno con un esquema del panel: borde continuo con trazo grueso y
  borde discontinuo con trazo fino (ficha §2.2);
- `pesoHormigon`, con el rótulo «dato editable»;
- resultado en vivo: `m`, cargas, los momentos, y por cada franja el acero y la separación como `Ø10 c/200 mm`;
  cortante, cargas sobre las vigas y espesor mínimo, cada comprobación con su «Cumple» o «No cumple».
- Ejemplo inicial: `losa-interior`.

**`Directo.js`:** `qu`, `l1`, `l2`, `ln`, tipo de vano, borde exterior y `βt`. Muestra `Mo`, el reparto longitudinal y
el de franjas. Ejemplo inicial: `losa-directo`.

Las dos pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Avisos y notas del motor

Agrégalos sin cambiar ningún número, como hizo la 097 con `resolverCaso`.
- **Notas** (siempre):
  - «Norma: ACI 318-08, según el texto de NSR-10 Título C.»
  - panel: «Método de coeficientes de NSR-10 C.13.9: panel apoyado en sus cuatro bordes sobre muros o vigas rígidas.»
  - panel: «Coeficientes con interpolación lineal en m; la norma no escribe la regla.»
  - panel: «Momentos de la franja central, por metro de ancho.»
  - directo: «Método directo para losa sin vigas interiores; no se arma ni se revisa el punzonamiento.»
- **Avisos** (cuando ocurre): un aviso por cada comprobación que no cumple (espesor, cortante, cada franja); la luz
  libre es menor que `0,65·l1` y se usó ese mínimo.

## 3. Memorias (`src/draw/documentoLosa.js` y una `memoriaX.js` por obra)

**Base común.** Como `documentoMuro.js`:
- cabecera con «FRAVA Losa v…»;
- código `FL-…`;
- cuadro de firmas «Cálculo: FRAVA Losa v…»;
- secciones numeradas.

**Orden de las secciones (`<h2>`):**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Verificaciones
5. Observaciones

**Datos de entrada:** tabla Dato | Valor | Unidad | Origen. Origen dice «Usuario» o la fuente del valor por defecto.
Los valores se muestran redondeados, sin colas de decimales. El panel lleva el esquema de sus bordes.

**Método y ecuaciones:**
- cita las secciones de la ficha con su número y muestra las ecuaciones usadas en notación lineal;
- el panel muestra los ocho coeficientes usados, con su tabla de origen;
- citas obligatorias: «ACI 318-08» y «NSR-10» en todas; en el panel «C.13.9», «C.9.5.3», «C.7.12» y la frase
  «interpolación lineal»; en el método directo «C.13.6»;
- no debe aparecer «NB 1225001» ni «318-19».

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador (unidad y decimales entre paréntesis). Un valor que no corresponde (`null`
en el motor) se imprime «—».

- Panel:
  - «Relación de luces m» (3)
  - «Peso propio», «Carga muerta mayorada qDu», «Carga viva mayorada qLu» y «Carga total mayorada qu» (kN/m², 2)
  - por cada una de las seis franjas, tres filas: «Momento {franja}» (kN·m/m, 2), «Acero {franja}» (mm²/m, 0) y
    «Separación {franja}» (mm, 0). Las franjas se llaman:
    - «negativo en la luz corta», «positivo en la luz corta» y «negativo de borde discontinuo en la luz corta»;
    - «negativo en la luz larga», «positivo en la luz larga» y «negativo de borde discontinuo en la luz larga».
  - «Acero mínimo» (mm²/m, 0)
  - «Cortante en la luz corta Vu» y «Resistencia a cortante en la luz corta φVc» (kN/m, 1); igual para «la luz larga»
  - «Carga sobre cada viga larga» y «Carga sobre cada viga corta» (kN/m, 2)
  - «Espesor mínimo» (mm, 0)
- Método directo:
  - «Luz libre efectiva» (m, 2)
  - «Momento estático total Mo» (kN·m, 1)
  - «Ancho de la franja de columna» (m, 2)
  - nueve filas (kN·m, 1): «Momento total: …», «Franja de columna: …» y «Franja central: …», cada una con
    «negativo interior», «positivo» y «negativo exterior».

**Verificaciones.** Una fila por comprobación, con «Cumple» o «No cumple» y el límite aplicado, y el veredicto global.
En el método directo las comprobaciones son las condiciones de uso: relación de luces entre 0,5 y 2 y luz libre no
menor que `0,65·l1`. Si todo cumple, la sección no contiene «No cumple».

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_losa.js`

Escribe en `tools/salida/memorias_losa/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`.

| Id | Tipo | Caso de `validar_losa.py` |
|---|---|---|
| `losa-interior` | panel | `pan-base`; caso 2, cumple |
| `losa-esquina` | panel | `pan-limite`; caso 4, con bordes discontinuos |
| `losa-delgada` | panel | `pan-delgada`; no cumple el espesor |
| `losa-directo` | directo | `dir-extremo` |

## 5. Versión web

- `web/construir.sh` ya exporta `losa` en cuanto existe su `app.json`: no lo modifiques.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Losa»: «Losas en dos direcciones», con el enlace `losa/` y el ícono
  `losa.png`.
- `web/validar_web.js` es de Claude y exige `/losa/` en cuanto existe `apps/frava-losa/app.json`.

## Pruebas de aceptación

`bash codex/tareas/109.pruebas.sh`. Deben pasar todas, también las de las otras apps y la web.

## Fuera de alcance

- Láminas y exportaciones: tarea 110.
- Los números del motor de la 108: no los cambies.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
