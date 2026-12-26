# 154 · Todas las herramientas abren con un ejemplo resuelto
Agente: codex
Archivos: apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/App.js, apps/frava-agua/test/, apps/frava-muro/src/ui/pantallas/CalculoMuro.js, apps/frava-muro/src/draw/planosMuro.js, apps/frava-muro/test/, apps/frava-zapata/src/ui/pantallas/CalculoZapata.js, apps/frava-zapata/test/, apps/frava-losa/src/ui/, apps/frava-losa/test/
Depende de: 153.
Pruebas: `codex/tareas/154.pruebas.sh`

## Problema

En Agua, ocho de nueve herramientas abren vacías: no se ve qué datos van en cada campo ni qué se obtiene. Muro (talud), Zapata (dimensionar) y Losa (plano) ya traen datos, pero no muestran resultados al abrir. Por eso 21 documentos no se revisaron nunca en la web.

## Contrato

- No cambia `src/calc/` de ninguna app, ni los validadores, ni `web/`.
- Los valores que el usuario escribe nunca se reemplazan sin que él lo pida.
- **Los datos del ejemplo no pasan de una herramienta a otra.** Hoy Población entrega sus caudales a las demás; con el ejemplo cargado, Red recibiría 24.99 l/s que nadie pidió.
- PDF y DXF llevan los mismos textos y valores.

## Qué hacer

### A. Agua: abrir con ejemplo

1. Un solo archivo con los ejemplos, `apps/frava-agua/src/ui/ejemplos.js`. Reutiliza `EJEMPLOS` de `src/calc/plantillas.js` para las tablas. Los campos que no se listan conservan su valor actual:

| Herramienta | Datos del ejemplo |
|---|---|
| Captación | Qdis 1.5, QminFuente 2, QmaxFuente 3, Dc 63.5 |
| Población | zona altiplano, Po 5000, año 2026, t 20, i 2.5, Do 100, k2 1.8 |
| Aducción | tabla `aduccion`, Q 5 |
| Tanque | Qmaxd 13.885, Dentrada 0.1524, Dsalida 0.1524 |
| Cámara rompe-presión | Q 2, Dentrada 0.0508, Dsalida 0.0508, desnivel 72 |
| Red | tabla `red`, Pf 2500 |
| Sanitario | tabla `sanitario`, P 1200, Dot 122.019, limpieza mecánica |
| Pluvial | tabla `pluvial` |

   El sumidero ya abre con datos: solo agrégale el texto y los botones del punto 2.
2. Debajo de «Datos», el texto «Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.» y el botón secundario «Vaciar datos», que deja el formulario como abre hoy. Con el formulario vacío, el botón es «Cargar ejemplo». Si el usuario cambió algo, ambos piden confirmación con `Alert`, como `TablaPuntos`. El texto desaparece cuando ya no quedan datos del ejemplo.
3. Población solo publica sus caudales cuando el usuario cambió algún dato del ejemplo. Al volver al ejemplo o vaciar, publica `null`.
4. Si hay caudales publicados por el usuario, las demás herramientas abren vacías y muestran esos caudales como sugerencia, igual que hoy. Si no los hay, abren con su ejemplo.
5. Si un ejemplo no cumple o da avisos que se resuelven con otro dato, dilo en el resumen final. No cambies el cálculo.

### B. Muro, Zapata y Losa

6. Talud y Dimensionar calculan el ejemplo al abrir. Después siguen igual: al cambiar un dato se borra el resultado hasta tocar «Calcular».
7. Losa, plano: la extensión superior abre en 1 m, como parte del ejemplo; el texto de ayuda no cambia.

### C. Memorias de Agua

8. Nombres para el lector en vez de códigos: «PVC», «Hazen–Williams», «Harmon», «Ladera», «Automático», «Unión de plástico o goma», «La Paz», y los demás que aparezcan (tanque, manual, bajo, residencial, longitud, gravedad). Usa los nombres que ya muestra la pantalla.
9. Cantidades enteras sin decimales (207 orificios, no 207.00000). Los demás valores, con los decimales que corresponden a su unidad. Nada como 13.884885137064801.
10. Tanque y cámara rompe-presión: la trazabilidad repite toda la tabla de resultados. Deja en «Datos de entrada» todos los datos que usa el cálculo, con su fuente, y en «Trazabilidad» solo los criterios. Cada valor sale una vez y ninguno desaparece.
11. Aducción: la carga disponible no se compara con «≥ 0.00 m». Muestra la carga consumida contra la disponible.
12. Pluvial: punto decimal en «0,85». En el resumen, el caudal máximo de diseño en vez de contar tramos y cámaras.
13. Cuadro 1 de sanitario y pluvial: los encabezados no se parten a media palabra («Terren-o») ni los valores («100.00-0»).

### D. Láminas

14. Red de distribución: agrega `VISTA ISOMÉTRICA` (nudos a su cota, tuberías y altura piezométrica) y `PRESIONES`, a partir de `vistaPresionesRed`. Las tres vistas con `data-vista`, sin huecos grandes.
15. Captación, tanque, cámara rompe-presión y cámara de inspección: flechas de sentido en las marcas de corte, como en Canal, y la escala debajo de cada vista («Esc. 1:25»). En los cuadros, «Entrada», «Salida», «Rebose» y «Limpieza» sin mayúsculas. El subtítulo de la cámara de inspección es «Cámara 3», no «3».
16. Aducción: las progresivas superiores no tocan la línea del título.
17. Muro, talud: «R = 15.90 m» junto al radio y «H = 8.00 m» en su cota. El veredicto ya está en el cuadro: quítalo de debajo de la sección.

### E. Pruebas

18. En `apps/frava-agua/test/ejemplos.test.js`: cada ejemplo da `ok`; vaciar devuelve el estado de hoy; el ejemplo de Población no se publica y un dato cambiado sí; con caudales publicados las demás abren vacías.
19. En Muro, Zapata y Losa, que el ejemplo inicial produzca resultado.

## Fuera de alcance

Cálculos, otras apps, `web/`, `.github/`, `tools/validar_*.py`, plantillas de Excel, exportaciones y dependencias nuevas. Conectar Aducción con Tanque y Cámara rompe-presión también: hoy `App.js` no pasa ese dato y va en otra tarea.

## Pruebas de aceptación

`bash codex/tareas/154.pruebas.sh` debe terminar con código 0; pega su salida. `validar_documentos` abre ahora los 21 documentos nuevos y falla si alguno no se puede abrir. Después mira en `web/capturas/documentos/` las 11 láminas y las 10 memorias nuevas.
