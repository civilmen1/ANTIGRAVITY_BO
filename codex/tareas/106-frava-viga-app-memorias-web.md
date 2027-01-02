# 106 · FRAVA Viga: app Expo con pantallas, memorias de cálculo y versión web
Agente: codex
Archivos: apps/frava-viga/package.json, apps/frava-viga/package-lock.json (nuevo), apps/frava-viga/app.json (nuevo), apps/frava-viga/App.js (nuevo), apps/frava-viga/index.js (nuevo), apps/frava-viga/metro.config.js (nuevo), apps/frava-viga/assets/ (nuevo), apps/frava-viga/src/config.js (nuevo), apps/frava-viga/src/ui/ (nuevo), apps/frava-viga/src/draw/ (nuevo), apps/frava-viga/src/calc/ (solo para exponer avisos y notas), apps/frava-viga/tools/memorias_viga.js (nuevo), apps/frava-viga/test/ (nuevos y existentes), web/inicio/
Depende de: 105 y 097 (integradas).
Pruebas: `codex/tareas/106.pruebas.sh`

## Pedido del usuario

> «Todas las app APK y las versiones web.» «Recuerda la forma de presentar.»

La 105 dejó el motor en `apps/frava-viga`. Esta tarea lo convierte en una app como FRAVA Muro:
- pantallas;
- registro antes de descargar;
- memorias en PDF;
- versión web en `apps.frava.com.bo/viga/`.

Claude agrega los flujos del APK y de Expo Go (`.github/`) y el projectId.

## Antes de escribir código

Léelo todo antes de empezar y reutiliza; no copies funciones que ya existen:
- **Modelo a imitar:** `codex/tareas/097-frava-muro-app-memorias-web.md` y su resultado en `apps/frava-muro/`. Haz lo
  mismo, cambiando Muro por Viga.
- **Presentación:** `codex/ESTANDAR-ENTREGABLES.md`, sección «Memorias».
- **Fuentes:** `codex/fuentes/viga.md`, para las citas. La §10 lista las decisiones que la memoria debe mostrar.
- **Validadores de Claude:** `apps/frava-viga/tools/validar_viga.py` y `validar_memorias_viga.py`. Léelos y no los
  modifiques. El de memorias define el contrato de `tools/memorias_viga.js`, las etiquetas exactas de las filas, las
  citas y las palabras prohibidas.

## 1. App Expo `apps/frava-viga`

**Dependencias.** Las mismas de `apps/frava-muro/package.json` y en las mismas versiones. Genera un `package-lock.json`
coherente, porque el ciclo usa `npm ci`. Conserva el script `test`.

**`app.json`.**
- `name: "FRAVA Viga"`, `slug: "frava-viga"`.
- `android.package: "com.civilmens.fravaviga"`, `versionCode: 1`.
- `owner: "civilmen"`, sin `extra.eas`.
- El bloque `web` como en Muro (`shortName: "Viga"`) y `experiments.baseUrl: "/viga"`.
- Los mismos permisos que Muro.

**Íconos.** Copia en `assets/` los de Muro y avisa en el PR que hay que reemplazarlos.

**`src/config.js`.** `APP_ID = 'frava-viga'`, `APP_VERSION = '1.0.0'` y las reexportaciones de canal, como Muro.

**`App.js`.**
- Marca `FRAVA · 04/10`.
- Portada: «Vigas de hormigón armado: flexión, cortante y flecha, en el celular.».

**`src/ui/menu.js`.** Grupo «Vigas», con tres obras:

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `flexion` | Flexión | Acero de tracción de una viga rectangular, ductilidad y fisuración | `['Memoria']` |
| `cortante` | Cortante | Estribos y su separación | `['Memoria']` |
| `flecha` | Flecha | Flecha inmediata y diferida de una viga simplemente apoyada | `['Memoria']` |

### Pantallas

Una por obra, con los campos del motor de la 105 y sus valores por defecto.

**Comunes:**
- Sección `b × h`, materiales, recubrimiento, estribo y diámetro de barra.
- Bajo el título, la línea «ACI 318-08, según el texto de NSR-10 Título C».
- Resultado en vivo, cada comprobación con su «Cumple» o «No cumple».

**`Flexion.js`:** `Mu` y, opcional, el número de barras a revisar. Muestra acero mínimo, requerido y provisto, barras,
`εt`, `φ`, `φMn`, separación y longitud de desarrollo. Si la sección no alcanza, lo dice y pide más sección.
Ejemplo inicial: `viga-flexion`.

**`Cortante.js`:** `Vu`, `fyt` y ramas. Muestra `φVc`, el tipo de estribos (ninguno, mínimos o calculados), `Vs`, la
separación y `φVn`. Ejemplo inicial: `viga-cortante`.

**`Flecha.js`:** `L`, `wD`, `wL`, barras, fracción sostenida de la carga viva, `ξ`, acero de compresión y los dos
límites, con el rótulo «tabla C.9.5(b), editable». Muestra `Mcr`, las inercias, las flechas y los límites.
Ejemplo inicial: `viga-flecha`.

Las tres pantallas:
- muestran avisos y notas;
- usan `BotonesMemoria`;
- si el motor da `ok: false`, muestran los errores y desactivan la memoria.

## 2. Avisos y notas del motor

Agrégalos sin cambiar ningún número, como hizo la 097 con `resolverCaso`.
- **Notas** (siempre):
  - «Norma: ACI 318-08, según el texto de NSR-10 Título C.»
  - flexión: «Viga rectangular con acero de tracción en una capa; no se cuenta acero de compresión.»
  - flexión: «La longitud de desarrollo es la del caso simplificado para barras inferiores, con estribos al menos
    mínimos.»
  - cortante: «Estribos perpendiculares al eje; el cortante se toma en la sección que indique el calculista.»
  - flecha: «Viga simplemente apoyada con carga uniforme; inercia efectiva de Branson (C.9-8).»
- **Avisos** (cuando ocurre): un aviso por cada comprobación que no cumple; la sección no alcanza a flexión; se usó la
  dispensa de 4/3 del acero requerido (C.10.5.3); `h` menor que la altura mínima de la tabla C.9.5(a).

## 3. Memorias (`src/draw/documentoViga.js` y una `memoriaX.js` por obra)

**Base común.** Como `documentoMuro.js`:
- cabecera con «FRAVA Viga v…»;
- código `FV-…`;
- cuadro de firmas «Cálculo: FRAVA Viga v…»;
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
- citas obligatorias: «ACI 318-08» y «NSR-10» en todas; «C.10.2», «C.10.5» y «C.10.6» en flexión; «C.11» en cortante;
  «C.9.5» y «Branson» en flecha;
- no debe aparecer «NB 1225001» ni «318-19».

**Resultados.** Filas `<tr><td>etiqueta</td><td>valor</td><td>unidad</td></tr>`, con punto decimal, sin separador de
miles y las etiquetas exactas del validador (unidad y decimales entre paréntesis):

- Flexión:
  - «Canto útil d» (mm, 1)
  - «Acero mínimo As,mín», «Acero requerido As» y «Acero provisto» (mm², 0)
  - «Número de barras» (0)
  - «Profundidad del bloque a» (mm, 1)
  - «Deformación del acero εt» (4)
  - «Factor de reducción φ» (3)
  - «Momento resistente de diseño φMn» (kN·m, 1)
  - «Separación entre barras» y «Separación máxima por fisuración» (mm, 0)
  - «Longitud de desarrollo» (mm, 0)
- Cortante:
  - «Canto útil d» (mm, 1)
  - «Resistencia del hormigón φVc» (kN, 1)
  - «Cortante que toman los estribos Vs» (kN, 1)
  - «Separación de estribos» (mm, 0)
  - «Resistencia de diseño φVn» (kN, 1)
- Flecha:
  - «Módulo de elasticidad Ec» (MPa, 0)
  - «Momento de fisuración Mcr» (kN·m, 2)
  - «Inercia bruta Ig», «Inercia agrietada Icr» e «Inercia efectiva con D + L» (10⁶ mm⁴, 1)
  - «Flecha inmediata por carga viva» (mm, 2)
  - «Factor de flecha diferida λΔ» (3)
  - «Flecha diferida» y «Flecha diferida más la de carga viva» (mm, 2)
  - «Límite para la flecha por carga viva» y «Límite para la flecha total» (mm, 2)
  - «Altura mínima sin calcular flechas» (mm, 0)

**Verificaciones.** Una fila por comprobación, con «Cumple» o «No cumple» y el límite aplicado, y el veredicto global.
Si todo cumple, la sección no contiene «No cumple».

**Observaciones.** Cada aviso y cada nota del motor, tal cual.

**Prohibido.** La palabra «preliminar».

## 4. `tools/memorias_viga.js`

Escribe en `tools/salida/memorias_viga/` un `<id>.html` y un `<id>.json` por caso:
- el JSON es `{tipo, entrada, resultado}`;
- `entrada` es lo que recibe el motor;
- `resultado` lleva además `avisos` y `notas`.

| Id | Tipo | Caso de `validar_viga.py` |
|---|---|---|
| `viga-flexion` | flexion | `fle-base`; cumple |
| `viga-cortante` | cortante | `cor-calculo`; estribos calculados |
| `viga-flecha` | flecha | `fla-base`; cumple |
| `viga-flecha-diferida` | flecha | `fla-sostenida`; no cumple |

## 5. Versión web

- `web/construir.sh` ya exporta `viga` en cuanto existe su `app.json`: no lo modifiques.
- `web/inicio/index.html` agrega la tarjeta «FRAVA Viga»: «Vigas: flexión, cortante y flecha», con el enlace `viga/` y
  el ícono `viga.png`.
- `web/validar_web.js` es de Claude y exige `/viga/` en cuanto existe `apps/frava-viga/app.json`.

## Pruebas de aceptación

`bash codex/tareas/106.pruebas.sh`. Deben pasar todas, también las de las otras apps y la web.

## Fuera de alcance

- Láminas y exportaciones: tarea 107.
- Los números del motor de la 105: no los cambies.
- `.github/` y los validadores de Claude.
- Los íconos definitivos.
