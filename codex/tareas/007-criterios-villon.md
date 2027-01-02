# 007 · Criterios de diseño de Villón: taludes con fuente, ancho de solera sugerido y n de mampostería a elegir
Agente: codex
Archivos: apps/frava-canal/src/calc/revestimientos.js, apps/frava-canal/src/calc/criterios.js, apps/frava-canal/src/calc/canal.js, apps/frava-canal/src/ui/formulario.js, apps/frava-canal/App.js, apps/frava-canal/test/canal.test.js, apps/frava-canal/test/criterios.test.js, apps/frava-canal/test/formulario.test.js
Depende de: 003, 005 y 006 (integradas)

Pruebas: `codex/tareas/007.pruebas.sh`

## Objetivo
Se revisó la ayuda de HCanales V3.0, de Máximo Villón Béjar (capítulo "Consideraciones prácticas"). Varios valores
que en FRAVA Canal figuran como `SELECCIONADO` (sin fuente) tienen una fuente publicada ahí. Esta tarea los pasa a
esa fuente, agrega el ancho de solera sugerido por caudal y deja elegir el n de la mampostería.

Fuente de todo lo que sigue: **Villón Béjar, M., *Hidráulica de canales* y ayuda del programa HCanales V3.0,
"Consideraciones prácticas"**. En el código, escríbela como `Villón (HCanales 3.0), Consideraciones prácticas`.
No se copia código ni texto del programa, solo valores tabulados, que son datos técnicos.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`: `src/calc/revestimientos.js`, `src/calc/canal.js`,
`src/ui/formulario.js`, `App.js`, `src/draw/memoria.js` (solo para ver qué lee: `suelo.fuenteTalud`,
`suelo.estadoTalud`, `r.revestimiento.fuente`; **no lo modifiques**) y las pruebas existentes.

## Qué implementar

### 1. Taludes recomendados (`SUELOS` en `revestimientos.js`)
Tabla de Villón (talud Z, horizontal por 1 vertical):

| Material (Villón) | Z |
|---|---|
| roca en buenas condiciones | 0 |
| arcillas compactas o conglomerados | 0.75 |
| arcilla con grava, suelo franco | 1 |
| suelo franco con grava | 1.5 |
| arena y grava, arena bien granulada | 2 |
| arena fina y limo (no plástico) | 3 |

Asigna a cada suelo de `SUELOS` su material de Villón y su `zMin`. Esta correspondencia la hizo Claude: márcala
`DERIVADO`, no `VERIFICADO`.

| suelo | material de Villón | zMin (antes → ahora) |
|---|---|---|
| arena_fina | arena fina y limo (no plástico) | 3.0 → 3 |
| franco_arenoso | arena y grava, arena bien granulada | 2.0 → 2 |
| franco_limoso | arena fina y limo (no plástico) | 1.5 → 3 |
| franco_firme | arcilla con grava, suelo franco | 1.5 → 1 |
| grava_fina | arena y grava, arena bien granulada | 1.5 → 2 |
| arcilla_firme | arcillas compactas o conglomerados | 1.0 → 0.75 |
| grava_gruesa | arena y grava, arena bien granulada | 1.5 → 2 |

- Agrega a cada suelo `materialTalud` con el texto de Villón.
- `fuenteTalud` pasa a ser la fuente de Villón y `estadoTalud` pasa a `'DERIVADO'`.
- La memoria ya muestra `fuenteTalud` y `estadoTalud`; no hace falta tocarla.
- La verificación `talud` sigue siendo una **advertencia**. Su texto incluye el material, p. ej.
  `Talud z ≥ 3 para franco limoso (Villón: arena fina y limo)`.

### 2. Velocidades máximas y n de los revestidos (`REVESTIMIENTOS`)
Tabla de velocidades máximas de Villón: concreto 3.0–6.0, ladrillo con concreto 2.5–3.5 y mampostería de piedra y
concreto 2.0 m/s.

- **No cambies los valores**: 3.0, 2.5 y 2.0 ya coinciden con el límite inferior, que es el lado seguro. Lo que
  cambia es `fuente` y `estado`:
  - `concreto`: n 0.014, de la tabla de Horton en Villón ("canales revestidos con concreto 0.014"), y vMax 3.0,
    del límite inferior de Villón. `estado: 'VERIFICADO'`.
  - `ladrillo`: vMax 2.5 de Villón (n de Chow, como hoy). `estado: 'VERIFICADO'`.
  - `mamposteria`: vMax 2.0 de Villón. El n va en el punto 3.
- Agrega `vMaxRango: [min, max]` donde Villón da un rango, para que la memoria (otra tarea) pueda mostrarlo.
- Geomembrana, gaviones y tierra no cambian.

### 3. n de la mampostería a elegir
Las fuentes no coinciden: Chow (1959), tabla 5-6 ("cemented rubble", normal) da **0.025**, y Horton, en Villón
("superficie de mampostería con cemento"), da **0.020**. En `REVESTIMIENTOS.mamposteria`:
```js
variantesN: {
  chow:   { n: 0.025, fuente: 'Chow (1959), tabla 5-6, mampostería de piedra con mortero (normal)' },
  horton: { n: 0.020, fuente: 'Horton, en Villón (HCanales 3.0): superficie de mampostería con cemento' },
},
varianteN: 'chow',   // por defecto: el valor más conservador (da mayor tirante)
```
- `calcularCanal` acepta `entrada.varianteN`. Con mampostería, `r.revestimiento.n` y `r.revestimiento.fuente` son los
  de la variante elegida, y `r.entrada.n` también. Si llega un `entrada.n > 0`, manda ese, como hoy.
- Los casos de regresión existentes no tienen que cambiar: el valor por defecto sigue siendo 0.025.

### 4. Ancho de solera sugerido (`src/calc/criterios.js`, nuevo, CommonJS)
`anchoSoleraSugerido(Q)` → `{ b, fuente }`, según la tabla práctica de Villón:

| Q (m³/s) | b (m) |
|---|---|
| Q < 0.1 | 0.30 |
| 0.1 ≤ Q < 0.2 | 0.50 |
| 0.2 ≤ Q ≤ 0.4 | 0.75 |
| Q > 0.4 | 1.00 |

Si Q no es un número mayor que 0, devuelve `null`. Exporta también `VILLON` (el texto de la fuente), para no
repetirlo.

### 5. Pantalla (`formulario.js` y `App.js`)
- En modo `Lo pongo yo` (fijo), con trapezoidal o rectangular, va debajo del campo b la ayuda
  `Sugerido por caudal (Villón): 0.75 m`, con un toque `Usar` que copia el valor al campo.
  La lógica va en `formulario.js` (`sugerenciaB(datos)` → `{ b, texto }` o `null`).
- Con mampostería, un `Opciones` chico `n = 0.025 (Chow) | n = 0.020 (Horton/Villón)`. Va a `entradaMotor` como `varianteN`.
- Con tierra, la opción del suelo muestra también `z ≥ X`.

### 6. Pruebas
- `test/criterios.test.js`:
  - los bordes de la tabla: 0.05 → 0.30, 0.1 → 0.50, 0.2 → 0.75, 0.4 → 0.75 y 0.41 → 1.00;
  - `null` con 0 y con texto no numérico.
- `test/canal.test.js`:
  - mampostería con `varianteN: 'horton'` da n = 0.020 y un tirante menor que con `chow`;
  - la fuente del resultado cambia con la variante;
  - franco limoso con z = 1.5 da la advertencia `talud`;
  - franco firme con z = 1 no la da;
  - los casos de regresión A–C siguen dando exactamente lo mismo.
- `test/formulario.test.js`:
  - `sugerenciaB` existe solo en modo fijo con trapezoidal o rectangular;
  - `entradaMotor` manda `varianteN` solo con mampostería.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- No cambiar vMin (0.6 revestido, 0.4 tierra). Villón da 0.30 m/s; el usuario decide aparte.
- No tocar `src/draw/`, `src/calc/secciones.js`, `src/ui/tema.js`, `piezas.js` ni `backend-hf/`.
- No agregar dependencias.
