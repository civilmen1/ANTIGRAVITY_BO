# 142 · Rediseño de la portada: buscador, filtros y modo claro y oscuro
Agente: antigravity
Archivos: web/inicio/
Depende de: 140 (integrada).
Pruebas: `web/validar_portada.js`, `web/validar_rediseno.js` y `web/validar_web.js` (de Claude, **no se modifican**)

## Pedido del usuario

> «Sí, que el rediseño reemplace la portada actual.»

El rediseño es el borrador de Antigravity en `antigravity/modernizar-portada-web`: imagen isométrica propia, buscador, filtros, modo claro y oscuro y grilla plana. Es anterior a la
tarea 140, así que **hay que unirlo con ella sin perder nada**.

## Qué debe quedar

1. **Todo lo de la 140:** diez apps, `mezclas.png`, grupo «Estructuras y materiales», descripciones exactas y meta description. Los íconos no cambian.
2. **Buscador:** un solo `<input type="search">` con etiqueta. Busca en el nombre y la descripción, sin distinguir mayúsculas ni tildes («dosificacion» encuentra Mezclas).
   Los grupos sin apps se ocultan. Sin resultados, un aviso visible con `role="status"` («Ninguna app coincide…»).
3. **Filtros:** botones con `aria-pressed` y texto «Todas» y el nombre de cada grupo. Alto mínimo de 40 px.
4. **Tema:** `<html data-theme="light|dark">`. Al abrir sigue al sistema; `<button id="tema">` lo cambia y la elección se conserva. Contraste AA en los dos temas, también en los
   textos sobre la imagen. Si el navegador bloquea `localStorage`, la página sigue funcionando.
5. **Sin JavaScript** se ven las diez apps con sus enlaces.
6. `404.html` sigue el mismo estilo.

## Restricciones

- Las de la 129: sin frameworks, sin recursos externos, sin analítica, máximo 1 MB, foco visible, una columna a 360 px y sin desborde.
- Movimiento sobrio y desactivado con `prefers-reduced-motion`.
- La imagen principal es propia. Si muestra obras, que sean coherentes con las apps, sin textos ni cifras inventadas.
- No agregues normas, funciones ni cifras. Nada de «próximamente», testimonios, usuarios ni precios.
- No tocar `apps/`, `.github/`, `web/construir.sh` ni los validadores.

## Pruebas de aceptación

```bash
cd web && npm ci && npx playwright install chromium && node validar_portada.js && node validar_rediseno.js
```

Los dos deben terminar con `0 fallas`. `validar_web.js` lo corre Claude al revisar.

## Entrega

- Rama `antigravity/142-rediseno-portada`, con push. No integres tú.
- Pull request en borrador hacia `cl_lfg/exciting-allen-0yl9w5` con la salida de los dos validadores y las capturas `rediseno-*.png` de `web/capturas/`.
