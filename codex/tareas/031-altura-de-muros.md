# 031 · Altura de muros en todos los motores
Agente: codex
Archivos: apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/calc/resalto.js, apps/frava-canal/src/calc/remanso.js, apps/frava-canal/src/calc/aforos.js, apps/frava-canal/src/calc/tomas.js, apps/frava-canal/src/calc/rapidas.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/test/resalto.test.js, apps/frava-canal/test/remanso.test.js, apps/frava-canal/test/aforos.test.js, apps/frava-canal/test/tomas.test.js, apps/frava-canal/test/rapidas.test.js
Depende de: 025 y 026 (integradas). Corre en paralelo con la 030: no comparten archivos. Las láminas (032 y 033) la usan
después.

Pruebas: `codex/tareas/031.pruebas.sh`

## Objetivo
El usuario lo dijo así: «la idea de hacer hidráulica es calcular la altura de los muros». Cada motor debe devolver la altura
de muro de su obra, para que el plano la muestre sin recalcular nada.

Hoy solo la calculan:
- el canal (`H = y + BL` redondeado);
- la rápida lisa (`muro`, `muroAire`);
- la escalonada (`muro = 1.2·y90`).

## Criterio (no inventes otro)
1. **Si la fuente del motor ya da la altura de muro o el bordo libre, se usa esa:**
   - rápida lisa: planilla Carabuco;
   - escalonada: Chanson;
   - poza SAF: bordo `y2/3` (French), con muro = tirante requerido aguas abajo + `y2/3`.
2. **En los demás casos, se aplica el criterio del canal**, que ya está en la app: bordo libre USBR, *Linings for
   Irrigation Canals* (`bordoLibreUSBR(Q, y)`), y `altura = redondearArriba(y + BL, 0.05)`.
   - Estado `SELECCIONADO`.
   - Fuente: `USBR, Linings for Irrigation Canals (bordo libre), aplicado a la altura de muro`.
   - Para las pozas USBR II, USBR IV, la caída y el resalto agrega el aviso:
     `Bordo libre de poza según criterio de canal; verificar con USBR EM-25`.

Para no duplicar código, crea **una sola** función en `canal.js`:
```js
alturaMuro(Q, y) → { altura, tirante: y, BL, C, criterio: 'USBR bordo libre' }
```
- El canal la usa en lugar de su cálculo actual. El resultado del canal no cambia: las pruebas existentes de `canal.test.js`
  deben pasar sin tocarlas.
- Los demás motores la importan.

## Qué devuelve cada motor
Agrega un campo `muros: [{ nombre, altura, tirante, BL, fuente, estado }]`, ordenado de aguas arriba hacia aguas abajo. Cada
`nombre` dice dónde está el muro. No cambies ningún otro campo.

| Motor | Muros |
|---|---|
| `calcularResalto` | `Muro aguas arriba (y1)` y `Muro de la poza (y2)`, con Q del resalto. |
| `metodoDirecto` / `metodoTramosFijos` | en cada fila `muro` con `alturaMuro(Q, y)`; en `muros`, el máximo del tramo (`Muro máximo del tramo`, con la x donde ocurre). |
| `calcularAforo` | vertederos (francis, thomson, creager, crestaAncha) con `P` dado: `Muro aguas arriba` con `y = P + h` (o `P + He` en Creager). Compuerta: `y = y1`. Lateral: `y = y1`. Sin `P`, el aviso `Sin P no se calcula el muro aguas arriba` y `muros` vacío. Orificio y Parshall: `muros` vacío (Parshall tiene muros normalizados). |
| `calcularToma` lateral | `Muro del canal de toma` con Q de la toma y el tirante aguas adentro (`H − Z` sobre el umbral). Si hay azud: `Muro del colchón` con `Qcrecida` y `d2`, y `Muro de encauzamiento aguas arriba` con `Qcrecida` y `P + H0`. |
| `calcularToma` tirolesa | `Muro de la galería` con `Qcap` y el tirante máximo de `galeria[]`. |
| `calcularToma` galería | `muros` vacío, con el aviso `La galería filtrante no tiene muros: no aplica`. |
| `calcularRapida` | `Muro de la rápida (inicio)` y `Muro de la rápida (pie)` con los `muro` de la primera y la última fila. Además, `Muro de la poza`: SAF según el criterio 1, USBR II y USBR IV según el criterio 2 con el tirante requerido. |
| `calcularEscalonada` | `Muro de la rápida escalonada` = `muro` actual. |
| `calcularCaidaVertical` | `Muro del canal de llegada` con `yc`, y `Muro de la poza` con `y2`. |

## Pruebas
En cada `test/*.test.js` de los motores:
- `alturaMuro(5, 1.2)` da el mismo `H` que `calcularCanal` con ese Q y tirante (compara con un caso existente de
  `canal.test.js`).
- Carabuco: `Muro de la rápida (pie)` ≈ 0.997 (0.01).
- SAF: `Muro de la poza` = tirante requerido + y2/3.
- La caída: `Muro de la poza` = `redondearArriba(y2 + BL, 0.05)` calculado en la prueba.
- Galería: `muros` vacío con el aviso.
- Aforo sin `P`: `muros` vacío con el aviso.
- Para cada motor, todas las alturas son finitas, mayores que su tirante y múltiplos de 0.05 cuando usan el criterio 2.

Las pruebas existentes pasan **sin modificarlas**.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/draw/` (las láminas son la 032 y la 033), `src/ui/` y las memorias.
- No cambiar ningún otro cálculo ni criterio.
- No agregar dependencias.
