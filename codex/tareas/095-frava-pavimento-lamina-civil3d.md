# 095 · FRAVA Pavimento: lámina de sección típica y parámetros para el corredor de Civil 3D
Agente: codex
Archivos: apps/frava-pavimento/src/draw/planosPavimento.js (nuevo), apps/frava-pavimento/src/draw/civil3dPavimento.js (nuevo), apps/frava-pavimento/tools/planos_pavimento.js (nuevo), apps/frava-pavimento/src/ui/pantallas/Flexible.js, apps/frava-pavimento/src/ui/pantallas/Rigido.js, apps/frava-pavimento/src/ui/menu.js, apps/frava-pavimento/test/planosPavimento.test.js (nuevo), apps/frava-canal/tools/plantilla_dxf.py, apps/frava-canal/src/draw/plantillaLamina.js
Depende de: 092 y 094 (integradas).
Pruebas: `codex/tareas/095.pruebas.sh`

## Pedido del usuario

> «Recuerda el formato de 3D, la forma de presentar y la conexión con otros paquetes.»

La 093 y la 094 dejaron el cálculo y las memorias de FRAVA Pavimento. Falta la lámina de la sección típica y la
conexión con Civil 3D.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`, secciones «Láminas» y «Conexiones».
- `apps/frava-pavimento/tools/validar_planos_pavimento.py`. Es de Claude y no se modifica. Define el contrato, las
  capas, los rótulos y los casos. Reutiliza las reglas comunes de `apps/frava-vial/tools/validar_planos_vial.py`.
- `apps/frava-vial/src/draw/planosVial.js` (tarea 092): la misma mecánica de láminas con `dxfLaminaComun`. Reutilízala.

## Contrato `node tools/planos_pavimento.js entrada.json carpeta`

La entrada es una lista de `{id, tipo: 'flexible'|'rigido', proyecto, via: {carriles, anchoCarril, bombeo, berma}, datos}`:
- `datos` es la entrada del motor de la 093;
- `bombeo` va en %;
- `anchoCarril` y `berma` van en m.

Por cada caso escribe `<id>-seccion.dxf` y `<id>-civil3d.csv`. Si el motor da `ok: false`, termina con código ≠ 0 y un
mensaje en español.

## 1. Lámina A3 `<id>-seccion.dxf` (`src/draw/planosPavimento.js`)

**Reglas comunes de la 092:**
- R2010, modelo en metros;
- cajetín `CAJETIN_FRAVA` con `VERSION` = `FRAVA Pavimento v…`;
- código de lámina de 8 caracteres como máximo;
- nota de grosores ISO 128;
- texto ≥ 2.0 mm en papel, sin solapes;
- nunca «preliminar».

**Escalas.** La lámina tiene dos, así que el cajetín dice `ESCALA` = `Indicadas`. Cada ventana lleva dentro un rótulo
`Escala 1:N` con su escala normalizada.

**Capas nuevas** (agrégalas a la plantilla como en la 092):

| Capa | Color ACI | Grosor (mm) | Uso |
|---|---|---|---|
| `C-ROAD-PAVE` | 7 | 0.70 | carpeta o losa |
| `C-ROAD-BASE` | 7 | 0.35 | base |
| `C-ROAD-SUBB` | 7 | 0.35 | subbase |

**Vista 1, «SECCIÓN TÍPICA», escala sugerida 1:50** (`elegirEscala` si no entra):
- media sección a cada lado del eje, con el bombeo hacia afuera;
- una polilínea en `C-ROAD-PAVE` cuya extensión horizontal sea el ancho de la calzada, carriles × anchoCarril;
- bermas, y las capas paralelas a la rasante, cada una en su capa;
- rótulo del bombeo como `2.0 %`;
- cota del ancho de la calzada con dos decimales.

**Vista 2, «DETALLE DE CAPAS», escala 1:10:**
- un rectángulo cerrado por capa, en su capa DXF:
  - con el espesor adoptado como alto;
  - con un ancho mayor que el doble del espesor;
- hatch por material;
- junto a cada capa, su nombre, su material y `e = {espesor en cm, 1 decimal} cm`.

  | Pavimento | Capas |
  |---|---|
  | Flexible | carpeta, base y subbase |
  | Rígido | losa en `C-ROAD-PAVE` y subbase en `C-ROAD-SUBB`, si existe |

**Rótulo de resultado:**
- flexible: `SN = {SNtotal, 2 decimales}`;
- rígido: `k = {k, 1 decimal} MPa/m`.

**Cuadro de datos (filas del cajetín):** W18, R, So, ΔPSI, Mr o k y los coeficientes de capa.

## 2. Civil 3D `<id>-civil3d.csv` (`src/draw/civil3dPavimento.js`)

Civil 3D no importa espesores de pavimento desde un archivo. Se ingresan como parámetros del subensamblaje del
corredor. La app entrega la tabla lista para copiar, con los nombres exactos de `LaneSuperelevationAOR` (ayuda de
Civil 3D 2027, «LaneSuperelevationAOR»).

CSV en UTF-8, con la primera fila `Parametro,Valor,Unidad`:

| Parametro | Valor | Unidad |
|---|---|---|
| `Subassembly` | `LaneSuperelevationAOR` | |
| `Width` | anchoCarril | m |
| `Default Slope` | −bombeo | % |
| `Pave1 Depth` | carpeta o losa | m |
| `Pave2 Depth` | 0 | m |
| `Base Depth` | base (0 en el rígido) | m |
| `Subbase Depth` | subbase | m |

Los espesores van con 3 decimales.

## 3. Pantallas

**`Flexible.js` y `Rigido.js`:**
- datos de la vía, con estos valores por defecto: 2 carriles, 3.50 m, bombeo de 2 % y berma de 1.00 m;
- sección «Plano» con `BotonesPlano` (Ver plano, PDF A3 y DXF);
- botón «Parámetros para Civil 3D (CSV)»;
- nota: «En Civil 3D: propiedades del subensamblaje LaneSuperelevationAOR del ensamblaje del corredor».

**`menu.js`:** los entregables de esas dos obras pasan a `['Memoria', 'Plano', 'DXF', 'Civil 3D']`.

## Pruebas de aceptación

`bash codex/tareas/095.pruebas.sh`. Deben pasar todas, también los validadores DXF de Vial, Canal y Agua.

## Fuera de alcance

- Planta, perfil y corredor.
- IFC.
- Juntas y pasadores del rígido.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md` ni `codex/revisiones/`, ni los cálculos de la 093.
