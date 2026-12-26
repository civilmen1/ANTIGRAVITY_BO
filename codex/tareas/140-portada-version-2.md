# 140 · Portada: FRAVA Mezclas y las funciones de la versión 2
Agente: antigravity
Archivos: web/inicio/ (index.html, estilo.css, mezclas.png)
Depende de: 131 a 138 (integradas).
Pruebas: `web/validar_portada.js` y `web/validar_web.js` (de Claude, **no se modifican**)

## Problema

La app FRAVA Mezclas ya está en línea y la portada no la muestra. Además, las tarjetas no cuentan lo que las apps hacen ahora.

## Antes de empezar

- Lee `AGENTS.md`, `codex/ROLES.md`, `web/validar_portada.js` y la tarea 129 (tus reglas de diseño siguen vigentes).
- Mira la portada actual en escritorio y en ancho de teléfono.

## Qué debe quedar

1. **Tarjeta de FRAVA Mezclas** con enlace `mezclas/` e ícono propio `web/inicio/mezclas.png`, de 512 × 512, de la misma familia que los otros nueve (por ejemplo, un
   cilindro de ensayo con áridos). Lo dibujas tú. Codex usará ese archivo como ícono de la app.
2. **El cuarto grupo pasa a llamarse «Estructuras y materiales»**, con cuatro apps: Columna, Viga, Losa y Mezclas. Columna ya no es solo hormigón. Dos por fila en escritorio,
   como los demás grupos, y el contador dice «4 apps».
3. **Descripciones nuevas**, con este texto:

   | App | Texto |
   |---|---|
   | FRAVA Pavimento | Pavimentos AASHTO 93 y rígido por PCA 1984, juntas, pasadores y pisos industriales con macrofibra |
   | FRAVA Zapata | Zapata aislada y combinada, capacidad de pilotes según los estratos y cabezal de pilotes |
   | FRAVA Columna | Columnas de hormigón, de acero armadas con perfiles y de madera |
   | FRAVA Losa | Losas en una y dos direcciones, en voladizo, nervadas y con vigueta pretensada |
   | FRAVA Mezclas | Dosificación de hormigones H-10 a H-35: ACI 211.1 comparado con la norma boliviana |

   Las otras cinco no cambian.
4. **Descripción de la página** (`<meta name="description">`): nombra también vías, cimentaciones, estructuras y mezclas. Hoy solo habla de agua y canales.

## Restricciones

- Las de la 129: sin frameworks, sin recursos externos, máximo 1 MB, foco visible, una columna a 360 px y sin desborde.
- No agregues normas, funciones ni cifras que no estén arriba. Nada de «próximamente», testimonios, usuarios ni precios.
- No tocar `apps/`, `.github/`, `web/construir.sh` ni los validadores. Si ves un error dentro de una app, anótalo en la entrega.

## Pruebas de aceptación

```bash
cd web && npm ci && npx playwright install chromium && node validar_portada.js
```

Debe terminar con `0 fallas`. `validar_web.js` lo corre Claude al revisar.

## Entrega

- Rama `antigravity/140-portada-version-2`, creada desde `cl_lfg/exciting-allen-0yl9w5`, con push. No integres tú.
- Pull request en borrador hacia `cl_lfg/exciting-allen-0yl9w5` con la salida del validador y las tres capturas de `web/capturas/`.
