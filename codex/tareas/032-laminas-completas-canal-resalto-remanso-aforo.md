# 032 · Láminas completas (3D, planta, cortes y altura de muro): canal, resalto, remanso y aforos
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/seccion.js, apps/frava-canal/src/draw/laminaA3.js, apps/frava-canal/src/draw/dxfLamina.js, apps/frava-canal/tools/validar_dxf.py, apps/frava-canal/test/planos.test.js, apps/frava-canal/test/dxf.test.js
Depende de: 030 (vista 3D como datos) y 031 (muros en los motores), integradas. La 033 (tomas y rápidas) va después:
comparten `planos.js`.

Pruebas: `codex/tareas/032.pruebas.sh`

## Objetivo
El usuario lo pidió así:
- «Todos los planos deben tener un 3D, un plano planta y mínimo dos cortes, longitudinal y las transversales necesarias».
- «La idea de hacer hidráulica es calcular la altura de los muros: eso debe estar claro en los planos».

Esta tarea define la **lámina tipo** y la aplica al canal, al resalto, al remanso y a los aforos. La 033 la aplica a las
tomas y las rápidas con las mismas funciones, así que todo lo común se escribe una vez y se exporta.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/draw/planos.js`: `vista`, `componer`, `datosLamina`, `cotaVertical`, `flecha` y las láminas actuales;
- `src/draw/seccion.js`: la lámina del canal, `laminaHtml` y `dxfSeccion`;
- `src/draw/laminaA3.js` y `dxfLamina.js`: la plantilla A3, la zona de dibujo, el cuadro y las notas;
- `src/draw/vista3d.js`: `escenaDatos` y la opción `datos: true` (tarea 030);
- `src/calc/*.js`: el campo `muros` (tarea 031) y, en el remanso, `filas[].muro`;
- `codex/revisiones/021.md`, `023.md` y `027.md`: los defectos de dibujo ya corregidos. **No** los repitas:
  - cotas flotantes;
  - rótulos montados;
  - agua que no llega a la pared;
  - espacio sin usar;
  - vistas diminutas.

## La lámina tipo (A3, una hoja)
Cada lámina tiene **cuatro zonas de dibujo** más el cuadro y las notas.

1. **VISTA ISOMÉTRICA (sin escala).**
   - Polígonos de `vista3d…(r, { datos: true })`, convertidos a `trazos` (relleno y contorno) y `rotulos`. Sin recalcular
     ni volver a proyectar.
   - En el DXF van en una capa nueva, `C-ANNO-ISOM`: los rellenos como HATCH sólido con su color y los contornos como
     polilíneas.
   - Rótulo `Sin escala`.
2. **PLANTA**, a escala:
   - ejes;
   - ancho de solera y ancho de coronamiento entre muros;
   - muros con su espesor (el del revestimiento del canal o 0.20 m esquemático, con nota);
   - flecha de flujo;
   - progresivas;
   - las **líneas de corte** con su letra y flechas de vista (`A–A` longitudinal, `B–B`, `C–C`… transversales), en la
     posición real de cada corte.
3. **CORTE LONGITUDINAL A–A**, a escala (exageración vertical rotulada si hace falta):
   - solera;
   - superficie del agua;
   - **línea de coronamiento de muro** (gruesa, rotulada `Corona de muro`);
   - cotas de los tirantes característicos;
   - progresivas.
4. **CORTES TRANSVERSALES B–B, C–C…**, a escala, en los lugares que indica la tabla de abajo. Cada uno lleva:
   - sección con muros y solera;
   - nivel del agua con el símbolo ▽;
   - tirante `y`;
   - bordo libre `BL`;
   - **cota de altura de muro `H muro = x.xx m`** desde la solera hasta la corona, con línea más gruesa o en negrita.

## La altura de muro, clara
- **Cuadro:** las primeras filas, separadas y en negrita, son `ALTURA DE MURO`. Hay una fila por cada elemento de
  `r.muros`, con nombre, altura y estado del criterio. Después vienen los demás datos.
- **Notas:** la primera nota dice el criterio y la fuente de cada muro, tomados de `r.muros[].fuente`, y los avisos del
  criterio.
- **Dibujo:** la altura de muro se cota en cada corte transversal y se marca en el longitudinal.
- **Cajetín:** sin cambios.

## Qué cortes transversales lleva cada lámina
| Lámina | Longitudinal A–A | Transversales |
|---|---|---|
| Canal (`laminaHtml`, `dxfSeccion`) | tramo de `longitud` con pendiente S (si es muy largo, abreviado con línea de corte) | B–B sección típica |
| Resalto (`RE-01`) | canal de llegada, resalto y poza | B–B en y1; C–C en y2 |
| Remanso (`RM-01`) | el perfil actual, con la corona del muro siguiendo `filas[].muro` | B–B al inicio; C–C donde el muro es máximo; D–D al final |
| Aforos (`AF-01`) | la vista longitudinal actual de cada estructura | B–B aguas arriba (canal de aproximación, muro); C–C en la estructura (cresta, compuerta, garganta u orificio) |

Las vistas que hoy tiene cada lámina se **conservan**: se reubican en esta estructura sin perder contenido. Si una vista
actual ya es la planta o un corte, se reutiliza.

Si `r.muros` viene vacío (orificio, Parshall o aforo sin P), el cuadro dice `Altura de muro: no aplica` con el motivo del
aviso del motor.

## Funciones comunes (exportarlas para la 033)
- `vistaIsometrica(datos3d)`: convierte la salida de `escenaDatos` en una vista de `componer`.
- `lineaCorte(v, p1, p2, letra)`: dibuja la línea de corte en planta.
- `cotaMuro(v, x, base, altura)`: la cota `H muro`, usando `cotaVertical`.
- `filasMuros(r)`: las filas del cuadro.
- `notaMuros(r)`: la primera nota.

No dupliques `cotaVertical`, `flecha` ni `vista`.

## `tools/validar_dxf.py`
- Los casos existentes del canal, el resalto, el remanso y los aforos deben pasar `audit` sin errores, con la capa
  `C-ANNO-ISOM` y los HATCH de la isométrica.
- Deja los PNG.
- **Mira cada PNG antes de entregar** y verifica que estén las cuatro zonas sin superposición y que la altura de muro se lea.

## Pruebas (`test/planos.test.js`, `test/dxf.test.js`)
Para el canal, el resalto, el remanso y cada tipo de aforo:
- el HTML contiene:
  - `VISTA ISOMÉTRICA`;
  - `PLANTA`;
  - `CORTE A–A`;
  - al menos un `CORTE B–B`;
  - `ALTURA DE MURO`;
  - el valor de cada `r.muros[].altura` con 2 decimales;
- el DXF contiene:
  - la capa `C-ANNO-ISOM`;
  - al menos un HATCH en esa capa;
  - los textos `A–A` y `B–B`;
- ningún `undefined`, `NaN` ni `null`.

Las pruebas existentes pasan; las que comprueban la disposición anterior pueden adaptarse solo en lo que cambió de lugar.
Dilo en el mensaje final.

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
- Las láminas de tomas y rápidas (033).
- `src/calc/`, `vista3d.js`, `src/ui/` y las memorias.
- Planos estructurales (armaduras).
- No agregar dependencias.

## Correcciones tras ver las láminas (Claude, revisión manual)
Claude miró los PNG de canal, resalto, remanso, Creager, compuerta y Parshall. La estructura está bien, pero hay que
corregir esto:

1. **La corona de muro en el corte A–A de los aforos está suelta.** En Creager y compuerta, `Corona de muro` es una raya
   corta flotando sobre el título, sin relación con el dibujo. Hay que dibujarla así:
   - a la cota `solera + H muro` (`r.muros[0].altura`), a lo largo del tramo de aproximación aguas arriba de la
     estructura, como en el resalto y el canal;
   - con la cota vertical `H muro = x.xx m` anclada desde la solera hasta la corona;
   - en todos los aforos con `r.muros` no vacío (francis, thomson, creager, cresta ancha, lateral, compuerta).
2. **La vista isométrica es diminuta en todas las láminas.** Ocupa un 30 % de su cuadrante; en el resalto, menos todavía.
   - Escálala para que llene su zona (ancho y alto disponibles menos el rótulo). No cambies `vista3d.js`: escala al
     convertir los datos.
   - La flecha `Flujo` de la isométrica queda fuera del dibujo, abajo a la izquierda. Debe quedar dentro, sobre el agua,
     como en la app.
3. **Compuerta, corte C–C.** No muestra los muros ni la cota de la abertura legible: `a = 0.200 m` se monta con la línea
   del agua. Dibuja:
   - los muros laterales a la altura del muro aguas arriba;
   - la placa de la compuerta con la abertura `a` cotada a un costado, sin pisar el agua.
4. **Creager, corte C–C.** `L′ = 9.798 m` se monta con el símbolo `N.A.` Sepáralos.
5. **Canal, planta.** El rótulo vertical `b = 0.20 m` cruza las líneas del canal. Sácalo fuera, con su cota.
6. **Remanso, corte C–C.** Cuando el muro máximo cae en la misma sección que B–B (inicio), no repitas el corte: pon C–C
   donde la diferencia `muro − y` sea mínima, o elimínalo y rotula B–B como `INICIO · MURO MÁXIMO`.
7. **Pruebas.**
   - En `test/planos.test.js`, para cada aforo con muros, comprueba que el corte A–A tiene un trazo horizontal de la
     corona a `solera + H muro` (en coordenadas del modelo) y no solo el texto.
   - Comprueba que la isométrica ocupa al menos el 60 % del ancho o del alto de su zona.

Después de corregir, mira otra vez todos los PNG de `tools/salida/` (canal A–I, resalto, remanso y los 9 aforos) antes de
entregar.
