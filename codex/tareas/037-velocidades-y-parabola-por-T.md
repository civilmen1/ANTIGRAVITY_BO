# 037 · Velocidades permisibles con fuente (French / Fortier y Scobey) y canal parabólico por espejo T
Agente: codex
Archivos: apps/frava-canal/src/calc/revestimientos.js, apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/ui/formulario.js, apps/frava-canal/App.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/test/formulario.test.js
Depende de: 036 (integrada; también toca `App.js`).

Pruebas: `codex/tareas/037.pruebas.sh`

## Objetivo
El usuario subió a su Drive los libros de referencia. Claude extrajo de ellos estos valores, con página, y los marcó
como LEÍDOS. **Usa solo estos valores. No agregues otros.**

### Fuente A · French, *Hidráulica de canales abiertos* (McGraw-Hill, 1988, ed. en español), cap. 7
1. **Velocidad mínima** (págs. 279–280): «una velocidad de 2 a 3 ft/s (0.61 a 0.91 m/s) previene la sedimentación
   cuando la concentración de finos es pequeña. Una velocidad de 2.5 ft/s (0.76 m/s) es por lo general suficiente para
   prevenir el crecimiento de vegetación».
2. **Tabla 7.5, velocidades máximas permisibles** (Fortier y Scobey, 1926), pág. 295 del libro. La primera columna es
   para agua limpia; la segunda, para agua con limos coloidales (m/s):

   | Clave en `SUELOS` | Material en la tabla | Agua limpia | Con limos coloidales |
   |---|---|---|---|
   | `arena_fina` | Arena fina, no coloidal | 0.457 | 0.762 |
   | `franco_arenoso` | Franco arenoso, no coloidal | 0.533 | 0.762 |
   | `franco_limoso` | Franco limoso, no coloidal | 0.610 | 0.914 |
   | `franco_firme` | Tierra negra firme común | 0.762 | 1.07 |
   | `grava_fina` | Grava fina | 0.762 | 1.52 |
   | `arcilla_firme` | Arcilla dura, muy coloidal | 1.14 | 1.52 |
   | `grava_gruesa` | Grava gruesa, no coloidal | 1.22 | 1.83 |

3. **Ajustes de la tabla 7.5** (pág. 294):
   - en alineamientos sinuosos, reducir 25 %;
   - los valores son para tirantes menores de 0.91 m; con tirantes mayores, sumar 0.15 m/s;
   - con agua que lleva material abrasivo, restar 0.15 m/s.

### Fuente B · Geometría de la parábola (exacta; Chow, en Rocha, *Hidráulica de canales*, tabla 6.11)
- La sección de la app es `x² = 2·p·y`. Entonces `T = 2·√(2·p·y)`, y para un espejo `T` medido a la altura `H`,
  **`p = T² / (8·H)`**.
- `A = (2/3)·T·y` coincide con la de la tabla 6.11. Es solo un control: no cambies `secciones.js`.

## Qué implementar
### `src/calc/revestimientos.js`
- Corrige el nombre de `arena_fina` a `Arena fina no coloidal`, como en la tabla.
- Agrega a cada suelo `vMaxLimos` con la segunda columna.
- Cambia la fuente de `procedenciaSuelo` a `Fortier y Scobey (1926), en French (1988), tabla 7.5; también Chow (1959), tabla 7-3`.
  Mantén el estado `VERIFICADO`.
- `vMin` de los revestidos (concreto, mampostería, ladrillo y gaviones):
  - pasa de 0.6 a **0.61** m/s;
  - agrega `fuenteVMin: 'French (1988), cap. 7: 0.61–0.91 m/s previene la sedimentación con pocos finos'` y
    `estadoVMin: 'SELECCIONADO'`.
- Geomembrana (0.4) y tierra (0.4): no cambies el valor. Agrega
  `fuenteVMin: 'Sin fuente: valor previo del repositorio; verificar'` y `estadoVMin: 'SELECCIONADO'`.

### `src/calc/canal.js` (`calcularCanal`)
- Nuevas entradas opcionales, solo para canales de tierra:
  - `aguaConLimos` (booleano, por defecto `false`): usa `vMaxLimos` en lugar de `vMax`;
  - `sinuoso` (booleano, por defecto `false`): multiplica por 0.75;
  - `abrasivo` (booleano, por defecto `false`): resta 0.15 m/s.
- El ajuste por tirante (+0.15 m/s si `y > 0.91`) es automático, con el `y` calculado.
- Orden de los ajustes: valor de la tabla, luego +0.15 por tirante, luego −0.15 por abrasivo, luego ×0.75 por
  sinuoso. Escríbelo en un comentario y en el texto de la verificación.
- El texto de la verificación `vmax` nombra los ajustes aplicados, por ejemplo
  `Velocidad ≤ 0.57 m/s (franco arenoso · agua con limos · sinuoso)`. El texto de `vmin` cita la fuente.
- Aviso de vegetación: en canales de tierra sin revestir, si `V < 0.76`, agrega a `avisos` (no a las verificaciones)
  `V < 0.76 m/s: puede crecer vegetación (French, cap. 7)`.
- **Parábola por espejo:** en la sección parabólica con `modo: 'fijo'`, acepta también `T` y `H`. En ese caso `p` es
  `T²/(8·H)`. Si vienen `p` y `T` a la vez, gana `p`, con el aviso `Se usó p; T y H se ignoraron`. Valida que `T > 0` y
  `H > 0`. Devuelve `p`, y también `Tdiseno` y `Hdiseno` cuando el usuario los dio.
  - Si el tirante calculado más el bordo libre supera `H`, agrega la verificación
    `{ id: 'espejo', texto: 'Tirante + bordo libre ≤ H de la canaleta', ok: false }`.

### Formulario y pantalla (`src/ui/formulario.js`, `App.js`)
- En la sección parabólica, un selector `Definir por: p | espejo T y altura H`. Con `espejo`, los campos son `T` y `H`
  en lugar de `p`.
- En tierra: interruptores `Agua con limos coloidales`, `Alineamiento sinuoso` y `Agua con material abrasivo`.
- Usa los componentes existentes (`Opciones`, `Campo`).

## Pruebas
`test/canal.test.js`:
- `franco_arenoso` con agua limpia da vMax 0.533; con `aguaConLimos`, 0.762; con `aguaConLimos` y `sinuoso`,
  0.762·0.75 = 0.5715 (1e-9).
- Un caso con `y > 0.91` suma 0.15; con `abrasivo`, resta 0.15.
- Concreto: la verificación `vmin` usa 0.61.
- `V < 0.76` en tierra da el aviso de vegetación. En concreto no lo da.
- Parábola con `T = 1.2` y `H = 0.6` da `p = 0.3` (1e-12). El tirante normal es el mismo que con `p = 0.3` directo.
- `T` sin `H` da un error claro.

`test/formulario.test.js`: los campos visibles cambian con el selector de la parábola, y los interruptores solo
aparecen en tierra.

Las pruebas existentes pasan. Si alguna depende de `vMin = 0.6`, actualiza solo el número esperado y anótalo en el
mensaje final.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/draw/`: las memorias toman las verificaciones y los avisos tal como salen.
- Las dimensiones de la Parshall: la tabla del libro tiene fracciones de pulgada dudosas.
- El bordo libre de las pozas: falta la fuente USBR.
- No agregar dependencias.
