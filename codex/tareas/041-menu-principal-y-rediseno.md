# 041 · Menú principal: elegir qué diseñar, y una interfaz al nivel de un «HCanales 2030»
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/menu.js (nuevo), apps/frava-canal/src/ui/Inicio.js (nuevo), apps/frava-canal/src/ui/iconos.js (nuevo), apps/frava-canal/src/ui/tema.js, apps/frava-canal/src/ui/piezas.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/menu.test.js (nuevo), apps/frava-canal/test/tema.test.js, apps/frava-canal/test/herramientas.test.js
Depende de: 040 (integrada).

Pruebas: `codex/tareas/041.pruebas.sh`

## Objetivo
El usuario pide: «Todo en una sola APK, con un menú principal donde vemos qué vamos a diseñar; mejorar como si fuera
un HCanales 2030».

Hoy la app ya es una sola APK. Al abrirla cae directo en la herramienta «Canal», y las demás herramientas son una fila
de chips (`HERRAMIENTAS` en `herramientas.js`). Esta tarea agrega una **pantalla de inicio** con el menú de obras y
moderniza la interfaz. **No** cambia ningún cálculo ni ninguna lámina; la única excepción es el punto 6.

## Qué implementar
### 1. Catálogo del menú (`src/ui/menu.js`, lógica pura, sin React)
Un único arreglo `OBRAS`. **Es la única fuente**: `HERRAMIENTAS` de `herramientas.js` pasa a derivarse de `OBRAS`, no se
duplica.

Cada entrada tiene:
- `id`: la misma clave de hoy (`canal`, `resalto`, `remanso`, `caudales`, `tomas`, `rapidas`);
- `titulo`;
- `descripcion`: una línea de lo que se diseña;
- `grupo`;
- `entregables`: por ejemplo `['Memoria', 'Plano A3', 'DXF', '3D']`, solo los que esa herramienta genera hoy; revisa
  el código de cada pantalla.

Grupos y orden:

| Grupo | Obras |
|---|---|
| Conducción | Canal (sección, bordo libre y muros) · Remanso (perfil de flujo gradualmente variado) |
| Captación | Tomas (lateral, tirolesa, galería) |
| Caídas y disipación | Rápidas y pozas (lisa, escalonada, caída; pozas SAF y USBR II, III y IV) · Resalto hidráulico |
| Medición | Aforadores (vertederos, compuertas, orificios, Parshall y diseño de Parshall en canal) |

Las descripciones deben ser fieles a lo que la herramienta hace hoy: revisa cada pantalla y no prometas funciones que
no existen.

Navegación, también en funciones puras:
- `estadoInicial()` arranca en `'inicio'`;
- `abrir(estado, id)`;
- `volver(estado)`: desde una obra vuelve a `'inicio'`; desde `'inicio'` devuelve `null`, que significa salir de la
  app.

Exporta también `recientes(lista, id)`: lleva `id` al frente, sin repetidos, con un máximo de 3.

### 2. Pantalla de inicio (`src/ui/Inicio.js`)
- **Cabecera:** marca FRAVA Canal, la versión de la app, el proyecto activo y el departamento. Reutiliza lo que hoy
  está en la cabecera de `App.js`.
- **«Continuar»:** las últimas obras abiertas (`recientes`). Se guardan en `menu.json` con el mismo mecanismo de
  archivo que ya usa `revision.json`.
- **Cuadrícula de módulos con iconos medianos** (pedido del usuario: «menú principal con iconos medianos de los
  módulos»):
  - cada módulo es una baldosa con su icono de **48 dp** arriba y el título debajo, en dos líneas como máximo;
  - **3 columnas** en un teléfono vertical. El ancho de cada baldosa se calcula con `useWindowDimensions` y pasa a
    4 columnas si el ancho es de 600 dp o más;
  - las baldosas se agrupan bajo el título de cada grupo;
  - en la baldosa no van ni la descripción ni los entregables;
  - al **mantener presionada** una baldosa se ve la descripción y los entregables, en un aviso o en una línea debajo
    del grupo. El toque normal abre el módulo;
  - toda la baldosa es tocable (mínimo 96 × 96 dp), con `accessibilityRole="button"` y `accessibilityLabel` con el
    título y la descripción.
- **Pie:** «Unidades SI · Fuentes citadas en cada memoria».

### 3. Iconos (`src/ui/iconos.js`)
Un icono de línea por obra, en `react-native-svg` (que ya está instalado), con el estilo de los trazos de `FORMAS` en
`App.js`:
- canal: sección trapecial;
- remanso: curva de superficie libre sobre fondo inclinado;
- tomas: barraje con reja;
- rápidas: rápida con poza;
- resalto: salto;
- aforadores: planta de Parshall.

Trazo de 2 px y viewBox de 24 × 24.

### 4. Dentro de cada obra (`App.js`)
- Barra superior con «← Inicio» y el título de la obra. Reemplaza la fila de chips de herramientas.
- El botón «atrás» de Android (`BackHandler`) usa `volver`: desde una obra vuelve al inicio; desde el inicio, el
  comportamiento normal.
- Al cambiar de obra se conserva el estado de cada una, igual que hoy.
- `Revision` y «Proyecto ·» siguen visibles dentro de la obra.

### 5. Tema «2030» (`tema.js` y `piezas.js`)
Sin dependencias nuevas.
- Agrega a `tema.js` los tokens `R` (radios: 8, 12, 16), `E` (espaciado: 4, 8, 12, 16, 24) y `sombra`
  (`elevation: 2` en Android y su equivalente en iOS).
- Baldosas con fondo `C.blanco`, borde `C.linea`, radio 16 y sombra suave. El icono va en el color de acento de la región, sobre un círculo `C.papel2`.
- Contraste de texto AA (4.5:1) sobre los fondos. `tema.test.js` ya verifica contrastes: agrega los pares nuevos.
- `Opciones` y `Campo` usan los tokens nuevos. Los colores y las fuentes que ya existen no cambian.

### 6. Pendiente cosmético de la 040
En la planta Parshall, los rótulos «T = …» y «G = …» quedan muy juntos. Sepáralos para que no se toquen. La revisión
de la 040 lo anotó.

## Pruebas
`test/menu.test.js`:
- `OBRAS` tiene las 6 claves de hoy, sin repetidos, y cada una tiene `titulo`, `descripcion`, `grupo` y `entregables`
  no vacíos;
- `HERRAMIENTAS` se deriva de `OBRAS`, en el mismo orden y con los mismos ids;
- `estadoInicial()` es `'inicio'`; `abrir` y `volver` se comportan como se describe arriba, y `volver('inicio')` es
  `null`;
- `recientes` pone al frente, quita repetidos y deja como máximo 3.

`tema.test.js`: los contrastes nuevos son ≥ 4.5. El resto de las pruebas sigue igual.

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
- Cambiar cálculos o criterios de ingeniería.
- Agregar dependencias (navegación, iconos o animación).
- Modo oscuro.
- Cambiar el contenido de las láminas, salvo el punto 6.
