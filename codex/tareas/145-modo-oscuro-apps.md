# 145 · Modo oscuro en las diez apps
Agente: codex
Archivos: apps/frava-canal/src/ui/, apps/*/App.js, apps/*/src/ui/, apps/*/app.json (solo `userInterfaceStyle`), apps/*/test/
Depende de: 144 (integrada).
Pruebas: `codex/tareas/145.pruebas.sh`

## Problema

La portada ya tiene modo claro y oscuro; las apps solo claro. Quien elige oscuro en `apps.frava.tech` y abre una app vuelve a una pantalla blanca.
Los colores `C` de `tema.js` son constantes que se leen al crear cada `StyleSheet`, así que hoy no pueden cambiar mientras la app está abierta.

## Contrato

- `web/validar_apps.js` y `web/referencia_apps.json`, de Claude, **no se modifican**. Con `--oscuro` recorre las 63 herramientas en los dos temas.
- **Ningún número cambia**, y `src/calc/`, `src/draw/` y `src/data/` quedan idénticos (`145.pruebas.sh` compara su huella).
- **Las memorias, láminas, DXF y exportaciones no dependen del tema:** siempre salen sobre blanco.
- La clave web es la de la portada: `localStorage['frava-tema']`, con el texto `dark` o `light`, sin JSON ni prefijo (ver `web/inicio/app.js`).

## Colores del modo oscuro

Los de `web/inicio/estilo.css`: fondo `#1B1D20`, superficie `#23262A`, superficie activa `#2A2E33`, texto `#F2F0E8`, texto secundario `#B9B7AE`,
acento `#6FB7EB`, líneas en equivalente opaco de `rgba(242,240,232,.10)` y `.26`. Para cumple, no cumple y aviso elige tonos claros con contraste AA.
El texto sobre un relleno de acento también debe cumplir AA en los dos temas.

## Qué hacer

1. **Tema en un solo lugar.** Dos paletas con las mismas claves en `tema.js`, un contexto con el tema activo y un ayudante para los estilos
   (por ejemplo `crearEstilos((C) => ({…}))`, que guarda una hoja por tema). Convierte todas las pantallas que hoy usan `C` fijo. Que no quede
   ningún color fijo escrito en una pantalla.
2. **Elección.** Sin elección guardada, sigue al sistema (`useColorScheme`) y cambia con él. En el menú de cada app, junto al departamento, un botón con
   `accessibilityLabel` «Cambiar a modo oscuro» o «Cambiar a modo claro». La elección se guarda: en la web con la clave de la portada, en el teléfono con
   `almacen.js`, en `tema.json`. Pon la parte de web en un archivo `.web.js` dentro de `src/ui/`, como ya se hace con `almacen.web.js`.
3. **Cambiar el tema no reinicia nada:** lo escrito en las herramientas abiertas se conserva. No desmontes la app para cambiarlo.
4. **Sin destello:** en la web la primera pantalla sale ya con el tema correcto. El fondo de la página, fuera del contenido, usa el mismo color que el contenido
   (hoy en pantallas anchas se ve una franja de otro tono a los lados). La barra de estado del teléfono cambia con el tema.
5. **Dibujos.** El dibujo conserva sus colores y va sobre un papel claro con esquinas de 8 px dentro del panel oscuro. No recolorees el SVG.
6. `userInterfaceStyle: "automatic"` en los diez `app.json`.
7. **Palabras partidas.** «subcrítico» en el resultado del canal y «Punzonamiento» en el piso industrial se parten en dos renglones. La columna de unidad y las
   cabeceras de tabla deben admitir la palabra completa.

## Fuera de alcance

Cálculos, memorias, planos, `web/`, `.github/`, íconos y dependencias nuevas. Si una dependencia te parece imprescindible, dilo en el mensaje final y no la agregues.

## Pruebas de aceptación

`bash codex/tareas/145.pruebas.sh` debe terminar con código 0. Abre las capturas `web/capturas/app-*-dark-*.png` y corrige lo que se vea mal aunque la prueba pase.
