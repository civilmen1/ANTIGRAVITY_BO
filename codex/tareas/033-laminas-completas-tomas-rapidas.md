# 033 · Láminas completas (3D, planta, cortes y altura de muro): tomas y rápidas
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js
Depende de: 032 (integrada). Usa sus funciones comunes: `vistaIsometrica`, `lineaCorte`, `cotaMuro`, `filasMuros` y
`notaMuros`. No las reescribas.

Pruebas: `codex/tareas/033.pruebas.sh`

## Objetivo
Aplicar a las láminas `TO-01` y `RA-01` la lámina tipo de la 032. El pedido del usuario es el mismo:
- 3D, planta, corte longitudinal y los transversales necesarios;
- la altura de los muros clara en los planos.

## Contexto (leer antes de escribir código)
- `codex/tareas/032-…md`, la lámina tipo y las funciones comunes de `planos.js`;
- las láminas actuales de tomas y rápidas en `planos.js` (027);
- `r.muros` de `tomas.js` y `rapidas.js` (031);
- `codex/revisiones/027.md` y `032.md`: no repitas sus defectos.

## Vistas por tipo
Las vistas que existen se conservan y se reubican.

| Tipo | Planta | Longitudinal A–A | Transversales |
|---|---|---|---|
| Toma lateral | río, azud, ventana con barrotes, canal de toma con α y transición. Que se lea: hoy es una franja delgada | corte del azud (d1, resalto, d2, colchón Y y longitud), con la corona del muro del colchón | B–B por la ventana (umbral, dintel, niveles, H, Z); C–C canal de toma con su muro; D–D colchón con su muro |
| Tirolesa | rejilla con barrotes y galería al costado | corte por la galería con el fondo según `galeria[]` y la corona del muro | B–B por la rejilla y el azud; C–C galería a la salida con su muro |
| Galería filtrante | dren y área de captación | perfil del dren | B–B corte del acuífero con la curva de Dupuit. El cuadro dice `Altura de muro: no aplica` con el aviso del motor |
| Rápida lisa | canal, poza con bloques y umbral, y las líneas de corte | el perfil actual, con la corona del muro (`perfil[].muro`) y la de la poza | B–B al inicio; C–C al pie; D–D en la poza; cada uno con `H muro` |
| Escalonada | escalones vistos desde arriba, con el ancho b | el perfil de escalones (todos, o el tramo con línea de corte si son muchos; hoy se ve uno solo) | B–B sección típica con `y90` y `H muro` |
| Caída vertical | canal de llegada, muro de caída y poza | el perfil actual | B–B canal de llegada; C–C poza; cada uno con `H muro` |

## Pendiente de la 032 (corregir aquí)
- **Creager (`AF-01`):** la vista isométrica agrandada invade el corte A–A, porque la cota `H muro` y la `Corona de muro`
  la tocan. La isométrica tiene que quedar dentro de su zona, sin tocar ninguna otra vista. Comprueba lo mismo en todos los
  aforos y en las 6 láminas nuevas.
- **Canal, corte B–B:** el rótulo `y = 0.19 m` se monta con la línea del agua. Sepáralo.
- Agrega una prueba que falle si la caja de la isométrica se cruza con la caja de otra vista.

## `tools/validar_dxf.py`
- Los 6 casos de tomas y rápidas pasan `audit` sin errores, con la capa `C-ANNO-ISOM`.
- Deja los PNG.
- **Mira cada PNG antes de entregar.**

## Pruebas (`test/planos.test.js`)
Para los 6 tipos, las mismas comprobaciones que la 032 (zonas, `ALTURA DE MURO` con cada altura de `r.muros`, capa y
HATCH de la isométrica, cortes, sin `undefined`, `NaN` ni `null`).

Las pruebas existentes pasan; las de disposición pueden adaptarse solo en lo que cambió de lugar. Dilo en el mensaje final.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `vista3d.js`, `src/ui/` y las memorias.
- No agregar dependencias.
