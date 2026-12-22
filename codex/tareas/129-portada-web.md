# 129 · Portada de apps.frava.com.bo: apps por especialidad e ícono propio para cada una
Agente: antigravity
Archivos: web/inicio/ (index.html, estilo.css, 404.html, íconos)
Depende de: ninguna
Pruebas: `web/validar_portada.js` y `web/validar_web.js` (de Claude, **no se modifican**)

## Problema

La portada tiene nueve tarjetas iguales y **los nueve íconos son el mismo archivo** (el canal de FRAVA Canal). Un
ingeniero que busca «zapata» debe leer todas las tarjetas. Además, el foco del teclado casi no se ve.

## Antes de empezar

- Lee `AGENTS.md`, `codex/ROLES.md` y `web/validar_portada.js`.
- Mira la portada actual en el navegador, en escritorio y en ancho de teléfono.

## Qué debe quedar

1. **Cuatro grupos**, cada uno en su `<section>` con un `<h2>` de texto exacto. Los nombres de las apps pasan a `<h3>`:

   | `<h2>` | Apps |
   |---|---|
   | Agua y saneamiento | FRAVA Agua, FRAVA Canal |
   | Vías | FRAVA Vial, FRAVA Pavimento |
   | Suelos y cimentaciones | FRAVA Muro, FRAVA Zapata |
   | Estructuras de hormigón | FRAVA Columna, FRAVA Viga, FRAVA Losa |

2. **Un ícono distinto por app**, de la misma familia gráfica (fondo oscuro, la marca y sus colores), que dibuje la
   obra: tubería o gota, canal trapezoidal, alcantarilla cajón, capas de pavimento, muro en L, zapata con columna,
   sección de columna con barras, viga con estribos, losa nervada. SVG o PNG, legibles a 56 px. Los dibujas tú; no
   copies íconos de terceros.
3. **Tarjetas** con altura pareja en cada fila, el enlace en toda la tarjeta y rutas relativas (`agua/`, `canal/`…).
4. **Teléfono:** una columna a 360 px, sin desborde horizontal.
5. **Accesibilidad:** foco del teclado visible, contraste de texto AA, `alt` en cada imagen (vacío si es decorativa).
6. Misma identidad: los colores de `estilo.css` y el tono sobrio. El 404 sigue el mismo estilo.

## Textos

- Conserva las descripciones actuales; puedes acortarlas, pero **no agregues normas, funciones ni cifras** que no
  estén en ellas. Se conservan el aviso de que los datos se quedan en el equipo y el enlace a www.frava.com.bo.
- Nada de «próximamente», testimonios, número de usuarios ni precios.

## Restricciones

- Sitio estático: sin frameworks, sin dependencias nuevas, sin recursos externos (fuentes, CDN, analítica).
- La portada pesa como máximo 1 MB en total.
- No tocar `apps/`, `.github/`, `web/construir.sh` ni los validadores. Si ves un error dentro de una app, anótalo en
  la entrega (app, pantalla, captura): lo corrige Codex.

## Pruebas de aceptación

```bash
cd web && npm ci && npx playwright install chromium && node validar_portada.js
```

Debe terminar con `0 fallas`. `validar_web.js` necesita exportar las nueve apps; lo corre Claude al revisar.

## Entrega

- Rama `antigravity/129-portada-web`, creada desde `cl_lfg/exciting-allen-0yl9w5`, con push. No integres tú.
- Pull request en borrador hacia `cl_lfg/exciting-allen-0yl9w5` con la salida del validador y las tres capturas que
  deja en `web/capturas/` (`portada-360.png`, `portada-768.png`, `portada-1366.png`).
