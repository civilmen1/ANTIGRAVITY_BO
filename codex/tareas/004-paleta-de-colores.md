# 004 · Paleta de colores de la app
Agente: codex
Archivos: apps/frava-canal/src/ui/tema.js, apps/frava-canal/src/ui/piezas.js, apps/frava-canal/src/ui/Registro.js, apps/frava-canal/test/tema.test.js
Depende de: ninguna (corre en paralelo con la 003: no comparten archivos)

Pruebas: `codex/tareas/004.pruebas.sh`

## Objetivo
El usuario pidió **mejorar la paleta de colores**. La de hoy (`src/ui/tema.js`) es crema y negro, sin un color
técnico que identifique la app. La nueva tiene que leerse bien al sol en el campo, verse técnica (agua y
obra) y mantener los colores regionales de `src/data/region.js`, que no se tocan.

## Paleta nueva (copiar exacta en `src/ui/tema.js`)
Mismas claves de hoy, para que `App.js` siga funcionando sin cambios, más las claves nuevas:

```js
export const C = {
  papel: '#F6F8F7',    // fondo general (antes crema)
  papel2: '#E7EEEC',   // fondos secundarios, celdas alternas
  tinta: '#0E1B26',    // texto principal y bordes (azul noche, no negro puro)
  gris: '#4F5D68',     // texto secundario (contraste ≥ 4.5:1 sobre papel)
  linea: '#C5D1CF',    // divisores
  ok: '#14773F',
  mal: '#B42318',
  agua: '#0B6AA8',     // color de marca: agua
  // nuevas
  aguaClara: '#D8EAF6',  // fondo de tarjetas de resultado
  obra: '#A8571B',       // acento obra/tierra (botón DXF, avisos de talud)
  aviso: '#9A6700',      // advertencias que no son error
  blanco: '#FFFFFF',
};
```
`F` (fuentes) no cambia.

## Qué implementar
1. `src/ui/tema.js`: la paleta de arriba.
2. `src/ui/piezas.js` y `src/ui/Registro.js`: reemplaza todo color escrito a mano (`'#fff'`, `'#000'`, rgba,
   etc.) por claves de `C`. Usa `C.agua` como color por defecto donde hoy se usa `acento`, solo si llega sin
   valor. `Boton` secundario: borde `C.tinta`, texto `C.tinta` y fondo `C.blanco`. No cambies la API de los
   componentes (props y nombres). Si hace falta una variante, agrégala con un prop nuevo **opcional**.
3. `test/tema.test.js` (`node:test`). Como `tema.js` es ESM, la prueba **lee el archivo como texto** y saca
   los hex con una expresión regular; no lo importa. Verifica:
   - el contraste WCAG 2.x (luminancia relativa) es **≥ 4.5** en cada uno de estos pares:
     - `tinta` sobre `papel`, `papel2`, `aguaClara` y `blanco`;
     - `gris` sobre `papel` y `blanco`;
     - `blanco` sobre `agua`, `ok`, `mal` y `obra`;
   - y **≥ 3** para `aviso` sobre `papel`.
   Si un par de la paleta de arriba **no** pasa, **no** ajustes la prueba: corrige el color mínimo necesario y
   explícalo en tu mensaje final.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `App.js` y sus estilos: los reordena la tarea 006. No lo toques aunque tenga colores escritos a mano.
- `src/draw/` (colores de los planos): los toca la tarea 005.
- `src/data/region.js` (colores y lemas regionales).
- No agregar dependencias.
