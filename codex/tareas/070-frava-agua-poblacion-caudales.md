# 070 · FRAVA Agua: estructura de la app y obra «Población y caudales de diseño» (NB 689)
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/** (nuevos), apps/frava-agua/test/** (nuevos), apps/frava-canal/src/ui/Inicio.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/data/leads.js, apps/frava-canal/test/menu.test.js
Depende de: esqueleto de FRAVA Agua (commit 71aa212, integrado).

Pruebas: `codex/tareas/070.pruebas.sh`

## Contexto

- **FRAVA Agua** es la app 9 de 10: agua potable por gravedad y alcantarillado sanitario y pluvial. Esta tarea
  arma su estructura y la primera obra, que da la población futura y los caudales que usarán todas las demás.
- Lee antes de escribir código:
  - `codex/ROLES.md`, en especial cómo FRAVA Agua reutiliza FRAVA Canal sin copiar;
  - `apps/frava-agua/metro.config.js`;
  - `apps/frava-canal/App.js`;
  - `apps/frava-canal/src/ui/{Inicio,menu,iconos,piezas,panelEsquema,optimizar,documento}.js`;
  - `apps/frava-canal/src/ui/pantallas/{Resalto,Infiltracion}.js`;
  - `apps/frava-canal/src/draw/{controlDocumento,memoriaInfiltracion}.js`;
  - `apps/frava-canal/src/calc/optimizar.js`.
- **Fuente única de criterios:** `codex/fuentes/saneamiento-agua-alcantarillado.md`, §2.1 a §2.4. Son valores
  verificados en el texto oficial de la **NB 689, 2.ª revisión, diciembre 2004**. No uses otro valor. Cada número
  que aparezca en la app o en la memoria lleva su cita: «NB 689, numeral X, Tabla Y, p. Z».

## 1. Estructura de FRAVA Agua (sin copiar código de FRAVA Canal)

Todo lo reutilizable se importa por ruta relativa desde `../../frava-canal/src/...` (o `../frava-canal/src/...`
desde `App.js`). Prohibido copiar funciones.

Para reutilizarlas hay que generalizar estas piezas compartidas **sin cambiar el comportamiento de FRAVA Canal**.
Las pruebas de las dos apps deben pasar.

- **`frava-canal/src/ui/menu.js`**
  - Agrega `crearMenu(obras)`, que devuelve `{ estadoInicial, abrir, volver, recientes }` para esa lista.
  - Las exportaciones actuales quedan iguales, como `crearMenu(OBRAS)` de canal.
  - Agrega en `test/menu.test.js` un caso con una lista ajena.
- **`frava-canal/src/ui/Inicio.js`**
  - Acepta las props opcionales `obras` (por defecto, las de canal) y `marca` (por defecto, 'FRAVA Canal').
  - Acepta `trazos`, un mapa id → trazo SVG que se pasa a `IconoObra`.
- **`frava-canal/src/ui/iconos.js`**
  - `IconoObra({ id, color, trazos })` usa `trazos?.[id] ?? TRAZOS[id]`.
- **`frava-canal/src/data/leads.js`**
  - Agrega `configurarLeads({ app, version })`.
  - Por defecto sigue usando `APP_ID` y `APP_VERSION` de canal.
  - FRAVA Agua lo llama al iniciar con `app: 'frava-agua'`.

Crea en FRAVA Agua:

- **`src/config.js`**
  - `APP_ID = 'frava-agua'` y `APP_VERSION = '1.0.0'`.
  - Reexporta `LEADS_URL`, `PRIVACIDAD_URL` y `ENLACE_DESCARGA` desde el config de canal.
- **`src/ui/menu.js`**
  - Contiene `OBRAS`.
  - Por ahora tiene una sola obra: `{ id: 'poblacion', titulo: 'Población y caudales', descripcion: 'Proyecta la población y calcula los caudales de diseño (NB 689).', grupo: 'Agua potable', entregables: ['Memoria'] }`.
  - Exporta `crearMenu(OBRAS)`.
- **`src/ui/iconos.js`**
  - Contiene `TRAZOS_AGUA` con un trazo para `poblacion`: unas personas y una gota, con el estilo de los íconos de canal (viewBox 24, trazo de 2).
- **`App.js`**
  - Sigue el patrón de `frava-canal/App.js` reutilizando sus piezas: fuentes, elección de departamento, `Inicio`,
    `Registro`, `Revision`, `revisiones`, `almacen`, `leads` y `documento`.
  - En la portada: «FRAVA · 09/10» y «Agua potable y alcantarillado, calculados en el celular.».
  - En la marca del Inicio: «FRAVA Agua».
  - El texto del pie de `Inicio` queda igual.
  - Las memorias usan `meta.proyecto` por defecto «Sistema de agua potable».
  - Lo que en canal vive dentro de `App.js` y FRAVA Agua necesita igual (`meta`, `ejecutar`, `pedirDocumento`, la
    pantalla de departamento) puede reescribirse en FRAVA Agua solo si no existe exportado. Si hace falta más de
    unas 80 líneas parecidas, extrae la pieza a un módulo nuevo de canal y anótalo en el PR.

## 2. Motor `apps/frava-agua/src/calc/poblacion.js` (CommonJS puro, sin React)

**Tablas exportadas** (transcribe exacto de las fuentes, §2.1 a §2.4):

- `PERIODOS_DISENO`: Tabla 2.4, componente × (< 20 000 o > 20 000 hab), en años.
- `METODOS`: Tabla 2.1 de la NB 689, p. 19.
  - Para cada rango de población (hasta 5 000; 5 001 a 20 000; 20 001 a 100 000; > 100 000), el estado de cada
    método: `'permitido' | 'justificar' | 'recomendable' | 'no'`.
  - Usa la tabla de la NB 689, no la de la NB 688.
- `DOTACION`: Tabla 2.2, `{ altiplano, valles, llanos }` × 6 rangos, cada uno `[min, max]` en l/hab·d.
  - Incluye las notas (1) y (2).
- `K1 = [1.20, 1.50]`.
- `K2`: Tabla 2.3, `[{ hasta: 2000, rango: [2.20, 2.00] }, …, { hasta: Infinity, rango: [1.50, 1.50] }]`.
- `INCENDIO`: Qi de 10, 16 o 32 l/s según la densidad (< 100, 100–300 y > 300 hab/ha), de la NB 689, 8.5.2.
- `ZONA_POR_REGION = { occidente: 'altiplano', centro: 'valles', oriente: 'llanos' }`.
  - Es solo un valor por defecto de la app: la nota en la UI dice que el usuario debe confirmar la zona.

**Funciones:**

- `proyectar({ metodo, Po, i, t, censos })`, según NB 689, 2.3.1. Las fórmulas exactas están en la fuente:
  - aritmético: `Po·(1 + i·t/100)`;
  - geométrico: `Po·(1 + i/100)^t`;
  - exponencial: `Po·e^(i·t/100)`;
  - logística: necesita `censos = { P1, P2, t1 }`, censos equidistantes con t2 = 2·t1. Usa L, m y a de la fuente.
    Devuelve un error que explique que los censos no muestran saturación si L no es finito, si L ≤ P2 o si el
    argumento del logaritmo de a es ≤ 0. Ojo: el denominador `Po·P2 − P1²` puede ser negativo en un caso válido
    (en el caso 2 de pruebas vale −250 000 y L = 3 000).
- `indiceDesdeCensos({ P1, P2, n, metodo })` devuelve el índice i en %:
  - geométrico: `((P2/P1)^(1/n) − 1)·100`;
  - aritmético: `(P2/P1 − 1)·100/n`;
  - exponencial: `ln(P2/P1)·100/n`.
- `calcularPoblacion(d)` recibe números o `undefined`:
  `{ Po, anioBase, t, i, metodo, censos?, zona, Do, d, k1, k2?, densidad?, incendio: 'auto'|'si'|'no', duracionIncendio? }`.

**Lo que devuelve `calcularPoblacion`:**

- `{ ok, errores, avisos, entrada, Pf, Df, Qmd, Qmaxd, Qmaxh, Qi, rangoDotacion, rangoK2, k2, metodosPermitidos, curva, componentes, citas }`.
- `Df = Do·(1 + d/100)^t`.
- `Qmd = Pf·Df/86400` (l/s); `Qmaxd = k1·Qmd`; `Qmaxh = k2·Qmaxd`.
  - **Ojo:** k2 multiplica a Qmáx.d, no a Qmd (NB 689, 2.3.3.3, p. 23).
- **k2 por defecto** (si viene vacío): interpolación lineal dentro del rango de la Tabla 2.3 según Pf.
  - Ejemplo: Pf = 1 000 da 2,10; en el rango de 0 a 2 000 va de 2,20 a 2,00.
  - Rotúlalo «interpolado por la app dentro del rango de la Tabla 2.3».
- **Rangos:** `rangoDotacion` y `rangoK2` se toman con Pf, la población de diseño.
- **Incendio:**
  - Modo `'auto'`: no se considera si Pf < 10 000. Entre 10 000 y 100 000 se considera, con un aviso de que el
    proyectista puede justificar no hacerlo. Sobre 100 000 es obligatorio.
  - Qi sale de la densidad (si falta y se considera, es un error pedirla).
  - `Vi = 3,6·Qi·t` en m³, con t entre 2 y 4 h (por defecto 2 h). Fuera de ese rango es un error.
- **`componentes`:** tabla de qué caudal usa cada obra, sin inventar criterios.
  - Aducción y captación: Qmáx.d.
  - Red de distribución: Qmáx.h. Si hay incendio, se muestra además Qmáx.h + Qi como verificación.
  - Cita cada línea de la NB 689, 2.3.4 o del numeral que la fuente indique. Si la fuente no da el criterio de un
    componente, no lo pongas.
- **`curva`:** Pf año por año, de 0 a t, para cada método permitido, para la vista gráfica.

**Errores** (bloquean):

- Po, t o Do faltan o son ≤ 0;
- t > 50;
- método desconocido;
- logística sin censos o con censos inválidos;
- k1 o d fuera de su rango normativo (k1 de 1,20 a 1,50; d de 0,50 a 2 %);
- densidad faltante con incendio.

**Avisos** (no bloquean; la app los muestra y la memoria sale con observaciones):

- **Método no previsto por la Tabla 2.1 para ese rango de población:** di cuál sí, por ejemplo «aritmético no
  previsto para > 20 000 hab».
- **Método «sujeto a justificación»:** pide la justificación.
- **i < 1 %:** la NB 689, 2.3.1 a), pide adoptar como mínimo 1 %. El aviso es claro y no cambia el valor.
- **Do fuera del rango de la Tabla 2.2** para la zona y Pf.
- **Do < 30 l/hab·d:** solo piletas públicas, sin conexiones domiciliarias (p. 22).
- **k2 fuera del rango de la Tabla 2.3.**
- **t distinto del período de la Tabla 2.4 para redes y aducción:** aviso informativo que lista los períodos de cada
  componente para ese tamaño de población.
- **Notas (1) y (2) de la Tabla 2.2**, cuando aplican: estudio social o socioeconómico.

**Cambio climático:**

- No hay factor normativo boliviano para la demanda (fuente §4.9 y §5).
- No inventes uno: agrega solo un aviso informativo fijo en la memoria que diga que la NB 689:2004 no fija un
  ajuste por cambio climático. La oferta de la fuente se verifica en la obra de captación.

## 3. Pantalla `apps/frava-agua/src/ui/pantallas/Poblacion.js`

**Estructura:**

- Patrón de `Infiltracion.js`: `useHerramienta`, `DatosNumericos`, `Mensajes` y `Resultados` importados de canal;
  `PanelDiseno` fijo arriba.
- Vistas del panel:
  - «Proyección»: SVG de líneas con Pf contra el año para cada método permitido. El elegido va resaltado con el
    color de acento, con ejes, rótulos y valores finales.
  - «Caudales»: barras Qmd, Qmáx.d, Qmáx.h y Qi en l/s.
  - Las dos van en `src/draw/graficosPoblacion.js`, puro y probado.

**Secciones del formulario:**

1. Población actual: Po, año base y censos opcionales (P1, P2, t1). Botón «Calcular i desde censos», que llena i.
2. Proyección: método (`Opciones`, marcando los no previstos), i (%) y t (años). Muestra la Tabla 2.4 resumida.
3. Dotación:
   - zona (por defecto según el departamento, con nota de que se debe confirmar);
   - Do, por defecto el punto medio del rango de la Tabla 2.2 para la Po actual;
   - d (%), por defecto 1,0.
   - Muestra el rango normativo junto al campo.
4. Coeficientes: k1 (por defecto 1,20) y k2 (vacío = interpolado).
5. Incendio: modo, densidad (hab/ha) y duración (h).
6. Resultados con unidades y la tabla de componentes.

**Optimizar:**

- `BotonOptimizar` con variables de diseño: Do dentro del rango de la tabla, d en [0,5; 2], k1 en [1,20; 1,50] y k2
  en el rango de la tabla.
- **Nunca** mueve Po, i, t, la zona, los censos ni el método: son datos del sitio.
- Las variables se declaran en `src/ui/variablesDiseno.js` de FRAVA Agua, con la misma forma que en canal.

**Memoria:**

- `src/draw/memoriaPoblacion.js`, con el patrón de `memoriaInfiltracion.js` y los helpers de `controlDocumento`.
- Contenido:
  - datos;
  - fórmula del método con valores sustituidos;
  - Tabla 2.1 con el método elegido marcado;
  - dotación con su rango de la Tabla 2.2;
  - Df, Qmd, Qmáx.d y Qmáx.h;
  - incendio con su volumen;
  - tabla de componentes;
  - avisos como «Observaciones»;
  - tabla de trazabilidad de fuentes con las citas de NB 689 (edición, numeral y página);
  - cuadro de firmas.
- No lleva la palabra «preliminar».

## 4. Casos de prueba (`apps/frava-agua/test/poblacion.test.js`)

Usa tolerancia de 1e-6 relativa.

1. Po = 5 000, i = 2,5, t = 20:
   - aritmético da 7 500;
   - geométrico, 8 193,0822;
   - exponencial, 8 243,6064.
2. Logística con Po = 1 000, P1 = 1 500, P2 = 2 000, t1 = 10:
   - L = 3 000, m = 2, a = ln(0,5)/10;
   - Pf(t = 20) = 2 000 y Pf(t = 10) = 1 500;
   - con Po = 1 000, P1 = 1 500 y P2 = 2 250 (crecimiento geométrico puro: denominador 0, L no finito) da error de saturación.
3. `indiceDesdeCensos({ P1: 5000, P2: 6500, n: 10, metodo: 'geometrico' })` da 2,658363.
4. Caso completo, geométrico (Po = 5 000, i = 2,5, t = 20), Do = 100, d = 1, k1 = 1,20, k2 = 1,80:
   - Df = 122,0190;
   - Qmd = 11,57074 l/s;
   - Qmáx.d = 13,88489;
   - Qmáx.h = 24,99279 l/s.
5. k2 vacío con Pf = 1 000 da 2,10 (interpolado); con Pf = 150 000 da 1,50.
6. **Avisos y errores:**
   - aritmético con Pf > 20 000 da aviso;
   - Do = 25 da aviso de piletas;
   - k1 = 1,6 da error;
   - Pf = 50 000 en modo auto con densidad 200 da Qi = 16 l/s y Vi = 115,2 m³ (2 h).
7. **Tablas:** comprueba 3 celdas de cada una contra la fuente: Altiplano 5 001 a 20 000 da [80, 100]; Llanos
   > 100 000, [250, 350]; Valles hasta 500, [50, 70].
8. `graficosPoblacion` devuelve un SVG válido con un `<path>` por método permitido.
9. La memoria contiene «NB 689» y «p. 23», y no contiene «preliminar».
10. El optimizador, con Do = 300 en Altiplano y Pf ≈ 8 000, lleva Do al borde del rango (100) y no toca Po ni i.

## 5. Pruebas de aceptación
`codex/tareas/070.pruebas.sh` corre:

- `npm test` en las dos apps;
- `validar_dxf.py` de canal;
- `expo export android` de las dos apps.

Pega la salida en el PR.

## Fuera de alcance

- Las otras obras: aducción, tanque, red y alcantarillado.
- Publicar en Expo Go.
- Cambiar criterios de canal.
- Agregar dependencias npm.
