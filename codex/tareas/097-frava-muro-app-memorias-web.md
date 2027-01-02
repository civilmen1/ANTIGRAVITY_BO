# 097 · FRAVA Muro: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-muro/package.json, apps/frava-muro/package-lock.json (nuevo), apps/frava-muro/app.json (nuevo), apps/frava-muro/App.js (nuevo), apps/frava-muro/index.js (nuevo), apps/frava-muro/metro.config.js (nuevo), apps/frava-muro/assets/ (nuevo), apps/frava-muro/src/config.js (nuevo), apps/frava-muro/src/ui/ (nuevo), apps/frava-muro/src/draw/ (nuevo), apps/frava-muro/src/calc/ (solo para exponer avisos y notas), apps/frava-muro/tools/memorias_muro.js (nuevo), apps/frava-muro/test/ (nuevos y existentes), web/construir.sh, web/inicio/
Depende de: 096 (integrada).
Pruebas: `codex/tareas/097.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 096 dejó el motor en `apps/frava-muro`. Esta tarea lo convierte en una app como FRAVA Pavimento:
- pantallas;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/muro/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/094-frava-pavimento-app-memorias-web.md` y su resultado en `apps/frava-pavimento/`.
  Haz lo mismo, cambiando Pavimento por Muro.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/muros-taludes.md`, para las citas. La §8 lista las decisiones que la memoria debe mostrar.
- **Validadores de Claude:** `apps/frava-muro/tools/validar_muro.py` y `validar_memorias_muro.py`. Léelos y no los
  modifiques. El de memorias define el contrato de `tools/memorias_muro.js`, las etiquetas exactas de las filas, las
  citas y las frases obligatorias.

## 1. App Expo `apps/frava-muro`

**Dependencias.** Las mismas de `apps/frava-pavimento/package.json` y en las mismas versiones. Genera un
`package-lock.json` coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Muro"`, `slug: "frava-muro"`.
- `android.package: "com.civilmens.fravamuro"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Pavimento (`shortName: "Muro"`) y `experiments.baseUrl: "/muro"`.
- Los mismos permisos que Pavimento.

**Íconos.** Copia en `assets/` los de Pavimento y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-muro'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Pavimento.
El servidor de registros ya acepta `frava-muro`.

**`App.js`.**
- Marca `FRAVA · 06/10`.
- Portada: «Muros de contención, gaviones y taludes, calculados en el celular.».

**`src/ui/menu.js`.** Grupo «Contención y taludes», con cuatro obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `voladizo` | Muro en voladizo | Estabilidad de un muro de hormigón armado, estática y con sismo | `['Memoria']` |
| `gravedad` | Muro de gravedad | Estabilidad de un muro de hormigón ciclópeo o mampostería | `['Memoria']` |
| `gavion` | Muro de gaviones | Estabilidad exterior y de cada junta entre hiladas | `['Memoria']` |
| `talud` | Estabilidad de taludes | Círculo crítico por Bishop simplificado, estático y con sismo | `['Memoria']` |

### Pantallas

Una por obra, con los campos del motor de la 096 y sus valores por defecto.

**Comunes a los tres muros:**
- Suelo, sobrecarga, `mu`, `qadm` y `qadmSismo`, con el rótulo «del estudio geotécnico».
- Sismo: `kh`, `kv` y `puntoSismo`. Con `kh = 0` no se muestra el bloque sísmico.
- Factores de seguridad mínimos editables, con el rótulo «criterio de proyecto».
- Resultado en vivo: Ka, empuje, y por cada caso (estático y sismo) los factores de seguridad, la excentricidad y las
  presiones, cada uno con su «Cumple» o «No cumple».

**`Voladizo.js`:** geometría de la pantalla y la zapata. Ejemplo inicial: `voladizo-sismo` del cuadro de memorias.

**`Gravedad.js`:** sección trapecial y δ. Ejemplo inicial: `gravedad-ciclopeo`.

**`Gavion.js`:**
- Tabla editable de hiladas (ancho, alto, desfase), con botones para agregar y quitar.
- Peso unitario del gavión, o piedra y porosidad.
- Tabla de juntas en el resultado.
- Ejemplo inicial: `gavion-man4`.

**`Talud.js`:**
- Geometría, suelo, `ru`, `kh`, `profundidadMax` y `fsMinimo`.
- El círculo crítico se busca al tocar «Calcular», no en cada tecla.
- Resultado: FS de Bishop, FS de Fellenius si no hay sismo, centro y radio.
- Ejemplo inicial: `talud-estatico`.

Las cuatro pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Avisos y notas del motor

Si las funciones de la 096 no devuelven `avisos` y `notas`, agrégalos sin cambiar ningún número:
- **Notas** (siempre, según el tipo):
  - muros: «qadm es dato del estudio geotécnico; la app no calcula la capacidad portante.»
  - muros: «No se cuenta el empuje pasivo ni el suelo sobre la puntera.»
  - muros y taludes: «Los factores de seguridad mínimos son criterio de proyecto, no de norma.»
  - taludes: «Talud homogéneo y superficie circular; no hay ejemplo publicado para contrastar.»
- **Avisos** (cuando ocurre): un factor de seguridad o una presión que no cumple; resultante fuera del tercio central;
  `c = 0` en un talud.

## 3. Memorias (`src/draw/documentoMuro.js` y una `memoriaX.js` por obra)

**Base común.** Como `documentoPavimento.js`:
- cabecera con «FRAVA Muro v…»;
- código `FM-…`;
- cuadro de firmas «Cálculo: FRAVA Muro v…»;
- secciones numeradas.

**Orden de las secciones (`<h2>`):**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Verificaciones
5. Observaciones

**Datos de entrada:** tabla Dato | Valor | Unidad | Origen. Origen dice «Usuario», «Estudio geotécnico» o la fuente
del valor por defecto.

**Método y ecuaciones:**
- cita las fuentes de la ficha con abreviatura y página;
- muestra las ecuaciones usadas en notación lineal;
- citas obligatorias:
  - voladizo: `MI-DER` y `COR-024`;
  - gravedad y gavión: `MAN-4`;
  - talud: `GEO5-Y` y «Bishop», y `COR-024` si hay sismo;
- frases obligatorias:
  - muros: «estudio geotécnico», «empuje pasivo» y «criterio de proyecto»;
  - talud: «criterio de proyecto» y «talud homogéneo».

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador (decimales entre paréntesis):

- Los tres muros:
  - «Coeficiente de empuje activo Ka» (3)
  - «Empuje activo Ea» (kN/m, 2)
  - «Factor de seguridad al vuelco» (2)
  - «Factor de seguridad al deslizamiento» (2)
  - «Excentricidad e» (m, 3)
  - «Presión máxima en la base» (kPa, 1)
  - «Presión mínima en la base» (kPa, 1)
- Con sismo, además:
  - «Coeficiente de empuje sísmico KAE» (3)
  - «Incremento sísmico del empuje» (kN/m, 2)
  - «Factor de seguridad al vuelco con sismo» (2)
  - «Factor de seguridad al deslizamiento con sismo» (2)
  - «Excentricidad con sismo» (m, 3)
  - «Presión máxima en la base con sismo» (kPa, 1)
- Gavión, además:
  - «Peso unitario del gavión» (kN/m³, 2)
  - por cada junta: «Junta bajo la hilada {n}: esfuerzo normal máximo» y «Junta bajo la hilada {n}: esfuerzo
    cortante máximo» (kPa, 1), con sus admisibles en filas aparte
- Talud:
  - «Factor de seguridad (Bishop simplificado)» (3)
  - «Factor de seguridad (Fellenius)» (3), solo sin sismo
  - «Factor de seguridad mínimo» (2)
  - «Centro del círculo xc», «Centro del círculo yc» y «Radio del círculo R» (m, 2)

**Verificaciones.** Una fila por comprobación, con «Cumple» o «No cumple» y el mínimo aplicado, y el veredicto global.
En el talud, si cumple, la sección no contiene «No cumple».

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_muro.js`

Escribe en `tools/salida/memorias_muro/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`.

| Id | Tipo | Caso |
|---|---|---|
| `voladizo-sismo` | voladizo | `vol-base` de `validar_muro.py` (H 5.0 m, B 3.8 m, q 10 kPa, kh 0.10); cumple |
| `gravedad-ciclopeo` | gravedad | `gra-vertical` de `validar_muro.py`, sin sismo |
| `gavion-man4` | gavión | `gav-man4` de `validar_muro.py` (ejemplo de MAN-4 en kN, 4 hiladas, α 6°); cumple |
| `gavion-sismo` | gavión | `gav-sismo` de `validar_muro.py` |
| `talud-estatico` | talud | `tal-base` de `validar_muro.py` |
| `talud-sismo` | talud | `tal-base` con `kh: 0.10` y `ru: 0.2` |

## 5. Versión web

- `web/construir.sh` exporta también `muro`.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Muro»: «Muros de contención, gaviones y taludes», con el enlace
  `muro/` y el ícono `muro.png`.
- `web/validar_web.js` es de Claude y exige `/muro/` en cuanto existe `apps/frava-muro/app.json`.

## Pruebas de aceptación

`bash codex/tareas/097.pruebas.sh`. Deben pasar todas, también las de las otras apps y la web.

## Fuera de alcance

- Láminas y exportaciones: tarea 098.
- Los números del motor de la 096: no los cambies.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
