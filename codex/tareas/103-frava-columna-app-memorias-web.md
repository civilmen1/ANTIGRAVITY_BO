# 103 · FRAVA Columna: app Expo con el diagrama de interacción dibujado, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-columna/package.json, apps/frava-columna/package-lock.json (nuevo), apps/frava-columna/app.json (nuevo), apps/frava-columna/App.js (nuevo), apps/frava-columna/index.js (nuevo), apps/frava-columna/metro.config.js (nuevo), apps/frava-columna/assets/ (nuevo), apps/frava-columna/src/config.js (nuevo), apps/frava-columna/src/ui/ (nuevo), apps/frava-columna/src/draw/ (nuevo), apps/frava-columna/src/calc/ (solo para exponer avisos y notas), apps/frava-columna/tools/memorias_columna.js (nuevo), apps/frava-columna/test/ (nuevos y existentes), web/inicio/
Depende de: 102 y 097 (integradas).
Pruebas: `codex/tareas/103.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 102 dejó el motor en `apps/frava-columna`. Esta tarea lo convierte en una app como FRAVA Muro:
- pantallas, con el diagrama de interacción dibujado;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/columna/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/097-frava-muro-app-memorias-web.md` y su resultado en `apps/frava-muro/`. Haz lo
  mismo, cambiando Muro por Columna.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/columna.md`, para las citas. La §10 lista las decisiones que la memoria debe mostrar.
- **Validadores de Claude:** `apps/frava-columna/tools/validar_columna.py` y `validar_memorias_columna.py`. Léelos y no
  los modifiques. El de memorias define el contrato de `tools/memorias_columna.js`, las etiquetas exactas de las filas,
  las citas y las palabras prohibidas.
- **Dibujo:** las memorias de `apps/frava-canal/src/draw/` ya insertan SVG en el HTML; sigue ese modo.

## 1. App Expo `apps/frava-columna`

**Dependencias.** Las mismas de `apps/frava-muro/package.json` y en las mismas versiones. Genera un `package-lock.json`
coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Columna"`, `slug: "frava-columna"`.
- `android.package: "com.civilmens.fravacolumna"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Muro (`shortName: "Columna"`) y `experiments.baseUrl: "/columna"`.
- Los mismos permisos que Muro.

**Íconos.** Copia en `assets/` los de Muro y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-columna'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Muro.

**`App.js`.**
- Marca `FRAVA · 03/10`.
- Portada: «Columnas de hormigón armado con su diagrama de interacción, en el celular.».

**`src/ui/menu.js`.** Grupo «Columnas», con tres obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `diagrama` | Diagrama de interacción | Curva φPn–φMn de una columna rectangular y sus puntos notables | `['Memoria']` |
| `verificar` | Verificar una columna | Carga axial con flexión en una o dos direcciones (Bresler) | `['Memoria']` |
| `esbeltez` | Esbeltez | Amplificación de momentos en pórticos sin desplazamiento lateral | `['Memoria']` |

### Dibujo del diagrama (`src/draw/diagramaSvg.js`)

Una función pura que recibe el resultado del diagrama y, si lo hay, el punto `(Mu, Pu)`, y devuelve el SVG como texto:
- curva nominal `Pn–Mn` en línea fina y curva de diseño `φPn–φMn` en línea gruesa, con el tramo horizontal de
  `φPn,máx`;
- ejes con graduación y títulos: «φMn (kN·m)» y «φPn (kN)»;
- puntos notables rotulados: balanceado, tracción controlada y tracción pura;
- el punto `(Mu, Pu)` marcado, con su rótulo.

La misma función sirve a la pantalla (con `SvgXml` de `react-native-svg`) y a la memoria.

### Pantallas

Una por obra, con los campos del motor de la 102 y sus valores por defecto.

**Comunes a `Diagrama.js` y `Verificar.js`:**
- Sección `b × h`, materiales, tipo de refuerzo transversal y armado (`barrasX`, `barrasY`, diámetro, recubrimiento y
  estribo).
- `factorPnMax` y `cuantiaMax`, con el rótulo «parámetro de norma, editable».
- Bajo el título, la línea «ACI 318-08, según el texto de NSR-10 Título C».
- El diagrama dibujado.

**`Diagrama.js`:** cuantía, `Po`, `φPn,máx` y la tabla de puntos notables. Ejemplo inicial: `columna-diagrama`.

**`Verificar.js`:** además `Pu`, `Mux` y `Muy`. Muestra `φPn`, `φMn` (o `φPnx` y `φPny` en dos direcciones), la relación
`Pu/φPn` y «Cumple» o «No cumple». Ejemplo inicial: `columna-uniaxial`.

**`Esbeltez.js`:** los datos de la ficha §10.7. Muestra esbeltez, límite, `M2,mín` y, si es esbelta, `Cm`, `EI`, `Pc`, `δ`
y `Mc`. Ejemplo inicial: `columna-esbelta`.

Las tres pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Avisos y notas del motor

Agrégalos sin cambiar ningún número. El aviso de Bresler ya existe.
- **Notas** (siempre):
  - «Norma: ACI 318-08, según el texto de NSR-10 Título C.»
  - diagrama y verificar: «factorPnMax y cuantiaMax son parámetros de norma editables; la memoria imprime el valor
    usado.»
  - diagrama y verificar: «No se descuenta el hormigón desplazado por las barras comprimidas.»
  - esbeltez: «Solo pórticos sin desplazamiento lateral (C.10.10.6).»
- **Avisos** (cuando ocurre): cuantía fuera de límites; `Pu` mayor que `φPn`; `δ` mayor que 1,4.

## 3. Memorias (`src/draw/documentoColumna.js` y una `memoriaX.js` por obra)

**Base común.** Como `documentoMuro.js`:
- cabecera con «FRAVA Columna v…»;
- código `FC-…`;
- cuadro de firmas «Cálculo: FRAVA Columna v…»;
- secciones numeradas.

**Orden de las secciones (`<h2>`):**
1. Datos de entrada
2. Método y ecuaciones
3. Resultados
4. Verificaciones
5. Observaciones

**Datos de entrada:** tabla Dato | Valor | Unidad | Origen. Origen dice «Usuario» o la fuente del valor por defecto.
Los valores se muestran redondeados, sin colas de decimales.

**Método y ecuaciones:**
- cita las secciones de la ficha con su número y muestra las ecuaciones usadas en notación lineal;
- citas obligatorias: «ACI 318-08» y «NSR-10» en todas; «C.10.2» y «C.10.3.6» en el diagrama; «C.10.3.6» al verificar,
  y «Bresler» si hay flexión en dos direcciones; «C.10.10» en esbeltez;
- no debe aparecer «NB 1225001» ni «318-19».

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador (unidad y decimales entre paréntesis):

- Diagrama y verificar:
  - «Cuantía de acero» (%, 2)
  - «Carga axial nominal Po» (kN, 0)
  - «Carga axial de diseño máxima φPn,máx» (kN, 0)
- Diagrama, además:
  - «Área de acero Ast» (mm², 0)
  - «Punto balanceado: φPn» (kN, 0) y «Punto balanceado: φMn» (kN·m, 1)
  - «Tracción controlada: φPn» (kN, 0) y «Tracción controlada: φMn» (kN·m, 1)
  - «Tracción pura: φPn» (kN, 0), negativo
  - el diagrama dibujado (`<svg>`)
  - una tabla aparte con la curva: 26 filas cuya primera celda es «Punto 1» a «Punto 26», con `c`, `Pn`, `Mn`, `φ`,
    `φPn` y `φMn`
- Verificar en una dirección, además:
  - «Resistencia axial de diseño φPn» (kN, 0)
  - «Momento resistente de diseño φMn» (kN·m, 1)
  - «Relación Pu/φPn» (3)
  - el diagrama dibujado con el punto `(Mu, Pu)`
- Verificar en dos direcciones, además:
  - «Resistencia axial φPnx» y «Resistencia axial φPny» (kN, 0)
  - «Resistencia axial de diseño φPn» (kN, 0)
  - «Relación Pu/φPn» (3)
- Esbeltez:
  - «Esbeltez k·lu/r» y «Límite de esbeltez» (1)
  - «Momento mínimo M2,mín» (kN·m, 2)
  - «Factor de amplificación δ» (3)
  - «Momento amplificado Mc» (kN·m, 1)
  - si es esbelta: «Factor Cm» (3), «Rigidez EI» (kN·m², 0) y «Carga crítica Pc» (kN, 0)

**Verificaciones.** Una fila por comprobación, con «Cumple» o «No cumple» y el límite aplicado, y el veredicto global.
En el diagrama la única comprobación es la cuantía. Si todo cumple, la sección no contiene «No cumple».

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_columna.js`

Escribe en `tools/salida/memorias_columna/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`.

| Id | Tipo | Caso de `validar_columna.py` |
|---|---|---|
| `columna-diagrama` | diagrama | `dia-control` |
| `columna-uniaxial` | verificar | `ver-uniaxial`; cumple |
| `columna-biaxial` | verificar | `ver-biaxial` |
| `columna-esbelta` | esbeltez | `esb-esbelta`; `δ > 1,4`, no cumple |

## 5. Versión web

- `web/construir.sh` ya exporta `columna` en cuanto existe su `app.json`: no lo modifiques.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Columna»: «Columnas con diagrama de interacción», con el enlace
  `columna/` y el ícono `columna.png`.
- `web/validar_web.js` es de Claude y exige `/columna/` en cuanto existe `apps/frava-columna/app.json`.

## Pruebas de aceptación

`bash codex/tareas/103.pruebas.sh`. Deben pasar todas, también las de las otras apps y la web.

## Fuera de alcance

- Láminas y exportaciones: tarea 104.
- Los números del motor de la 102: no los cambies.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
