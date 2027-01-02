# 018 · Pantallas: vista 3D en la previsualización y planos (PDF y DXF) en todos los módulos
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/documento.js, apps/frava-canal/src/ui/pantallas/Resalto.js, apps/frava-canal/src/ui/pantallas/Remanso.js, apps/frava-canal/src/ui/pantallas/Caudales.js, apps/frava-canal/test/herramientas.test.js
Depende de: 016, 017 y 020 (integradas). Corre en paralelo con la 021, que solo cambia el **dibujo interno** de
`planos.js`; las funciones exportadas no cambian.

Pruebas: `codex/tareas/018.pruebas.sh`

## Objetivo
El usuario pidió **imágenes 3D en la previsualización** y **planos en todos los módulos**. Los motores de dibujo ya están
integrados. Esta tarea los conecta a las pantallas:
- `src/draw/vista3d.js`: `vista3dCanal(r)`, `vista3dResalto(r)`, `vista3dRemanso(r)` y `vista3dAforo(r)` → SVG;
- `src/draw/planos.js`: `laminaResaltoHtml`, `laminaRemansoHtml`, `laminaAforoHtml` → `{ html, escala }` y
  `dxfResalto`, `dxfRemanso`, `dxfAforo` → texto DXF;
- canal: `laminaHtml` y `dxfSeccion`, ya en uso en `App.js`.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `App.js`: `pedir`, `pedirDocumento`, `ejecutar`, la figura de la sección en "03 Resultado" y la descarga DXF con
  `escribirTexto` y `Sharing`;
- `src/ui/documento.js`: `abrirDocumento` y `BotonesMemoria`;
- `src/ui/pantallas/Resalto.js`: `Esquema`, `Resultados` y `useHerramienta`; también `Remanso.js` y `Caudales.js`.

## Qué implementar
1. **Selector de vista** en cada pantalla, incluido el canal: `Opciones` con `[['seccion', 'Sección' | 'Perfil' |
   'Esquema'], ['3d', '3D']]`.
   - Empieza en `3d`. Al cambiar, el marco muestra el SVG 2D de hoy o la vista 3D (`SvgXml`).
   - El estado de la vista es local de cada pantalla.
   - Debajo de la vista 3D va el texto chico `Vista isométrica esquemática`.
2. **`src/ui/documento.js`:**
   - agrega `compartirDxf(nombreArchivo, textoDxf)`. Usa `escribirTexto` de `src/data/almacen` y
     `Sharing.shareAsync` con `application/dxf`. `App.js` lo usa también para el canal y borra su copia de ese bloque;
   - agrega `BotonesPlano({ acento, meta, ocupado, deshabilitado, verMemoria, pedirDescarga, accion, titulo, generarHtml, generarDxf, nombreDxf })`,
     con 3 botones: `Ver plano` (vista previa A3 apaisada, libre), `Descargar plano (PDF A3)` y `Descargar DXF`.
     Las dos descargas exigen registro con `pedirDescarga`, igual que la memoria;
   - registra las acciones como `plano-resalto`, `plano-remanso`, `plano-aforo`, `dxf-resalto`, `dxf-remanso` y `dxf-aforo`.
3. **Pantallas Resalto, Remanso y Caudales:**
   - debajo de "Memoria de cálculo", la sección `Plano` con `BotonesPlano` y las funciones de `planos.js`;
   - nombres de DXF: `resalto_RH-01_<fecha>.dxf`, `remanso_RM-01_…` y `aforo_AF-01_…`;
   - si el resultado no es `ok`, los botones quedan deshabilitados.
4. **Canal (`App.js`):** usa el mismo selector de vista. Los botones de plano y DXF que existen no cambian de lugar ni
   de texto; solo pasan a usar `compartirDxf`.

## Pruebas (`test/herramientas.test.js`; no se renderiza React)
Pon en `documento.js` la función pura `nombreDxf(prefijo, lamina, fecha)` y pruébala:
- `nombreDxf('resalto', 'RH-01', new Date(2026, 11, 4))` da `resalto_RH-01_2026-12-04.dxf`.

Además, con los casos `INICIAL_*`:
- las 3 láminas (`laminaXxxHtml(...).html`) y los 3 DXF se generan sin lanzar error, sin `undefined` ni `NaN`, y el DXF
  empieza con `AC1024`;
- las 4 vistas 3D se generan sin error.

`documento.js` importa expo; si eso impide importarlo desde Node, separa `nombreDxf` en un archivo puro
`src/ui/nombres.js`, agrégalo y anótalo en tu mensaje final. Es el único archivo extra permitido.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `src/draw/` (incluidos `planos.js` y `vista3d.js`) y `src/ui/herramientas.js`.
- No agregar dependencias. Sin librerías 3D.
