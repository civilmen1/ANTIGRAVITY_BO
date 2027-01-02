# 088 · FRAVA web: FRAVA Agua y FRAVA Canal como servicio web en apps.frava.com.bo
Agente: codex
Archivos: apps/frava-agua/package.json, apps/frava-agua/package-lock.json, apps/frava-agua/app.json, apps/frava-agua/src/data/archivos.web.js (nuevo), apps/frava-agua/src/ui/TablaPuntos.js, apps/frava-agua/src/ui/Exportaciones.js, apps/frava-canal/package.json, apps/frava-canal/package-lock.json, apps/frava-canal/app.json, apps/frava-canal/src/data/almacen.web.js (nuevo), apps/frava-canal/src/data/compartir.js (nuevo), apps/frava-canal/src/data/compartir.web.js (nuevo), apps/frava-canal/src/ui/documento.js, apps/frava-canal/src/ui/imprimir.js (nuevo), apps/frava-canal/src/ui/imprimir.web.js (nuevo), web/inicio/ (nuevo), web/construir.sh (nuevo), apps/frava-canal/test/web.test.js (nuevo), apps/frava-agua/test/web.test.js (nuevo), apps/frava-agua/App.js, apps/frava-canal/App.js, apps/frava-agua/src/ui/*.js y apps/frava-canal/src/ui/*.js solo para el contenedor adaptable de la sección 4
Depende de: 087 (integrada).

Pruebas: `codex/tareas/088.pruebas.sh`

## Pedido del usuario

> «Ahora convierte las apps en un servicio web de frava.com.bo.»

El usuario eligió **GitHub Pages** para el hosting. Ya tiene `www.frava.com.bo` en línea con otro sitio, así que las apps se publican en el subdominio **`apps.frava.com.bo`**, sin tocar el sitio actual:

- `apps.frava.com.bo/` es una portada con enlaces a las dos apps;
- `apps.frava.com.bo/agua/` es FRAVA Agua;
- `apps.frava.com.bo/canal/` es FRAVA Canal.

Claude se encarga del flujo de publicación (`.github/`) y del DNS. Esta tarea entrega el sitio estático listo para publicar.

Antes de escribir código lee la documentación de Expo SDK 57 sobre web: https://docs.expo.dev/versions/v57.0.0/. En particular, `expo export --platform web`, el campo `web.output` de `app.json` y `experiments.baseUrl` para publicar en subcarpeta. Si la documentación contradice algo de esta tarea, sigue la documentación y dilo en el PR.

## 1. Dependencias (autorizadas)

En las dos apps, con `npx expo install`, para que tomen las versiones de SDK 57:

- `react-dom`
- `react-native-web`
- `@expo/metro-runtime`, si la documentación de SDK 57 lo pide para web

No agregues otras dependencias. Las dos `package-lock.json` deben quedar coherentes, porque el ciclo usa `npm ci`.

## 2. `app.json` de cada app

- `web.output: "single"`, salvo que la documentación indique otra salida para apps sin expo-router.
- `web.bundler: "metro"`.
- `web.name` y `web.shortName`.
- `web.favicon`: usa el ícono existente.
- `experiments.baseUrl`: `"/agua"` en FRAVA Agua y `"/canal"` en FRAVA Canal.
- El idioma de la página es español: `lang="es"` o el equivalente que admita Expo.

La configuración de Android y Expo Go no cambia: la APK y la actualización de Expo Go tienen que seguir generándose igual.

## 3. Archivos, descargas e impresión en la web

En el navegador no existen `expo-file-system` ni `printToFileAsync`, y `shareAsync` no descarga archivos en el escritorio. Resuélvelo con **archivos por plataforma** (`*.web.js`), que Metro elige solo. El código nativo no cambia de comportamiento.

- **Almacenamiento**, `frava-canal/src/data/almacen.web.js`, con la misma interfaz que `almacen.js`:
  - `leer` y `guardar` usan `localStorage` con el prefijo `frava:`, y no lanzan errores;
  - `escribirTexto(nombre, contenido)` acepta un texto o un `Uint8Array` y devuelve una URL `blob:`. Guarda el nombre para la descarga.

  FRAVA Agua ya reutiliza `escribirTexto` desde Canal: no lo dupliques.
- **Compartir y descargar**: `frava-canal/src/data/compartir.js` y `compartir.web.js`, con `compartir(uri, { mimeType, nombre, titulo })`.
  - Nativo: llama a `Sharing.shareAsync`, como hoy.
  - Web: descarga el archivo con un `<a download>`, con su nombre y extensión. Después libera la URL.
  - Reemplaza las llamadas directas a `Sharing.shareAsync` de `documento.js`, `TablaPuntos.js` y `Exportaciones.js` por `compartir`.
  - Antes, busca con `grep` si quedan otras llamadas en las dos apps. Si están en archivos fuera de la lista, dilo en el PR y no los toques.
- **PDF**: `frava-canal/src/ui/imprimir.js` y `imprimir.web.js`. Saca a ese módulo la parte de `abrirDocumento` que usa `expo-print`.
  - Nativo: sin cambios.
  - Web: abre el HTML de la memoria o la lámina en una ventana nueva y llama a `print()` cuando termina de cargar. El usuario elige «Guardar como PDF».
    - Respeta el formato apaisado de las láminas A3 con `@page`.
    - Si el navegador bloquea la ventana emergente, muestra el aviso «Permite ventanas emergentes para imprimir o guardar el PDF».
  - Vista previa y descarga hacen lo mismo en la web.
- **Lectura de archivos importados**, `frava-agua/src/data/archivos.web.js`: `leerBytes(uri)` obtiene un `Uint8Array` desde la `uri` de DocumentPicker en la web, con `fetch(uri)` y `arrayBuffer()`, o desde el `File` si lo recibe. Mantén la firma asíncrona que usan los llamadores.
- **Portapapeles**: `expo-clipboard` ya funciona en la web. Verifica copiar y pegar en `TablaPuntos`.

## 4. Diseño adaptable

- Las pantallas se ven bien en un móvil (390 px) y en un escritorio (1366 px), sin desborde horizontal de la página.
- En escritorio, el contenido va centrado con un ancho máximo razonable, por ejemplo 960 px.
- Las tablas anchas, como la de puntos y los resultados, se desplazan **dentro** de su contenedor.
- No cambies la estética: colores, fuentes y piezas de `piezas.js`.

## 5. Portada y construcción del sitio

- **`web/inicio/`**: la portada estática (`index.html`, su CSS y los íconos de las apps), en español, con la estética de las apps.
  - Debe tener el título «FRAVA · Apps de ingeniería»;
  - una tarjeta por app con nombre, una línea de qué calcula y el enlace relativo (`agua/` y `canal/`);
  - un pie con enlace a `https://www.frava.com.bo`.
  - Agrega también un `404.html` que enlace a la portada.
- **`web/construir.sh`**, desde la raíz del repositorio:
  1. exporta las dos apps para la web en `web/sitio/agua` y `web/sitio/canal`;
  2. copia `web/inicio/*` a `web/sitio/`;
  3. escribe `web/sitio/CNAME` con `apps.frava.com.bo` y un `web/sitio/.nojekyll` vacío.

  Termina con un código distinto de 0 si algún paso falla. `web/sitio/` está en `.gitignore`.

## 6. Pruebas

- **`test/web.test.js` en cada app** (`node --test`, sin dependencias nuevas):
  - prueba los módulos web con `localStorage`, `document`, `URL.createObjectURL` y `fetch` simulados;
  - casos: `leer`/`guardar` de ida y vuelta, `escribirTexto` con texto y con bytes, que `compartir` cree el `<a download>` con su nombre, y `leerBytes`.

  Si esos módulos usan `import`, que `node --test` no carga, escríbelos de modo que se puedan probar. Las pruebas existentes de las apps ya muestran cómo.
- **`web/validar_web.js`** es de Claude: léelo y no lo modifiques. Sirve `web/sitio` como lo haría GitHub Pages y abre `/`, `/agua/` y `/canal/` en Chromium, en escritorio y en móvil. Falla si:
  - hay errores de JavaScript o recursos con 404;
  - faltan los textos o los enlaces;
  - hay desborde horizontal;
  - el CNAME no es `apps.frava.com.bo`.

  Tiene que terminar con `0 fallas`. Deja las capturas en `web/capturas/`, sin subirlas a git.
- Siguen pasando las pruebas de las dos apps, sus validadores y las exportaciones Android de las dos.

## Fuera de alcance

- `.github/`, el DNS y el despliegue (lo hace Claude).
- Cuentas de usuario, servidor o API: todo el cálculo sigue en el navegador.
- Cambios en motores, criterios, memorias o láminas.
- `www.frava.com.bo`: no se toca.
