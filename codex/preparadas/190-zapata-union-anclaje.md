# 190 · Zapata: aplastamiento, pasadores y anclaje de las barras
Agente: codex
Archivos: apps/frava-zapata/App.js, apps/frava-zapata/metro.config.js, apps/frava-zapata/src/, apps/frava-zapata/test/, apps/frava-zapata/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/190.pruebas.sh`

Lee antes: `apps/frava-zapata/src/` completo, `apps/frava-viga/src/calc/detalle.js`, `codex/ESTANDAR-ENTREGABLES.md`, `apps/frava-zapata/tools/validar_zapata.py` y `validar_zapata_v2.py`, que fijan nombres, unidades y resultados.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 1. Qué falla hoy

- La zapata combinada y el cabezal no revisan el aplastamiento bajo la columna (C.15.8.1.1, p. 303). Con columnas pequeñas dan «Cumple» aunque el hormigón se aplaste.
- La zapata aislada dice «Cumple» y solo avisa que hace falta gancho, sin comprobar que el gancho quepa. La combinada y el cabezal no revisan el anclaje.
- El área mínima de pasadores se da en mm², sin barras ni comprobación de que se desarrollen en la altura de la zapata.
- `√f'c` no tiene el límite de 8.3 MPa en cortante, punzonamiento ni desarrollo (C.11.1.2, p. 177; C.12.1.2, p. 229).

## 2. Cálculo

Escribe estas funciones una vez, en `src/calc/union.js`, y úsalas en las tres obras. No copies fórmulas.

- `aplastamiento`: φ = 0.65, `0.85·f'c·A1`, y en la zapata por √(A2/A1) (C.10.14.1, p. 174). A2 es la base del tronco de pendiente 1 vertical por 2 horizontal que cabe en el apoyo (p. 26): la razón es `mín(2; 1 + 4h/cx; 1 + 4h/cy; límites de planta)` y no menos de 1. Límites de planta: `B/cx` y `L/cy`; en la combinada, `2·mín(x; L − x)/cx` y `B/cy`, así que una columna al ras del borde no recibe aumento.
- `pasadores`: dato nuevo `diametroPasador` (10 a 32 mm, inicial 16).
  - Barras: `máx(4; ⌈0.005·A1/Ab⌉)` (C.15.8.2.1, p. 304).
  - `ldc = máx(200; 0.24·fy/√f'c·db; 0.043·fy·db)` con el f'c de la zapata (C.12.3, p. 233), sin reducir.
  - `disponible`: altura sobre el recubrimiento, menos dos barras de la parrilla, menos el doblez del pasador (4db; 5db con más de 25 mm). El doblez no cuenta a compresión (C.12.1.1, p. 229). En el cabezal descuenta también el empotramiento del pilote.
  - `traslapo` con la barra de la columna: `0.071·fy·db`, o `(0.13·fy − 24)·db` si fy > 420; un tercio más si el f'c de la columna es menor de 21; mínimo 300 mm (C.12.16.1, p. 255).
- `anclaje`, a cada lado de la sección crítica (C.15.6.2 y C.15.6.3, p. 302):
  - `'recta'` si lo disponible llega a `ld` completa (C.12.2.2, p. 230). Barras superiores con más de 300 mm de hormigón debajo: ψt = 1.3 (C.12.2.4, p. 232).
  - Si no, `'gancho'` de 90° con `ldh = máx(8db; 150; 0.24·fy/√f'c·db·k·AsReq/AsColocado)` (C.12.5, pp. 234–235). `k = 0.7` con recubrimiento de 65 mm o más; si no, 1. El doblez tiene que caber: 16db (17db con más de 25 mm) ≤ h − recubrimiento − 50 mm.
  - Si tampoco, `tipo = null` y no cumple.
  - En la combinada se revisan las dos franjas transversales, las barras inferiores en las caras exteriores y las superiores en las interiores, con la envolvente del momento en cada cara. Si ese momento no pasa de `0.60·0.42·√f'c·B·h²/6` (C.22.5.1, p. 424; C.9.3.5, p. 139), el hormigón solo lo resiste: `'sin acero'`. En el cabezal ese tipo solo vale cuando el momento es cero (C.22.7.3, p. 427).
- `traccionUnion` en la aislada y el cabezal: verdadero si en alguna combinación mayorada `Mx/(P·cx) + My/(P·cy) > 1/6`. No cambia `cumple`; da un aviso: los pasadores deben ser los de la columna, desarrollados y empalmados a tracción (C.15.8.1.3, p. 304), y la app no los calcula.
- `fcColumna` pasa a ser dato también en la combinada y el cabezal; si falta, vale `fc`.
- `cumple` incluye aplastamiento, pasadores y anclaje. Cada incumplimiento da un aviso con su cita que dice qué cambiar: más altura, barra más delgada, columna mayor.
- `dimensionar` sube `h` hasta que quepan los pasadores. El aplastamiento y el anclaje siguen fuera del tanteo.
- `desarrollo` no cambia de forma; quita el aviso «Hace falta gancho», que ahora lo da el anclaje.

`pilote.js` no cambia. Muro usa `armado.js`: el límite de √f'c vale también para él, y por debajo de 68.9 MPa sus resultados son los mismos.

## 3. Entregables

- Las pantallas de Verificar, Dimensionar, Combinada y Cabezal piden el diámetro del pasador y f'c de la columna si no lo pedían. Muestran barras de pasador, su longitud y el tipo de anclaje. Quita el texto que dice que la planilla considera barras rectas.
- Memorias: desarrollo numérico y un control por cada verificación nueva, con su cita y página. El control de desarrollo recto deja de decir «Aviso».
- Láminas, DXF y vista 3D: los pasadores apoyados en la parrilla con su pata y su traslapo acotado sobre la zapata, y los ganchos de 90° dibujados donde `tipo` es `'gancho'`, hacia adentro del hormigón, con extensión de 12db (C.7.1.2, p. 103) y diámetro de doblado de la tabla C.7.2 (p. 104). La pata del pasador también mide 12db.
- Nota bajo la planilla: donde haya ganchos, di que esas longitudes «incluyen su gancho», como hace `personalizar` en `apps/frava-losa/src/draw/planosLosa.js`. La web exige «sin ganchos» o «incluyen su gancho».
- Planilla y CSV: la longitud de cada barra incluye sus ganchos y los pasadores van en su propia fila. Lo contado es lo dibujado, en planta, corte y 3D.
- Mapas de isovalores: si usan alguna de las verificaciones que cambian, se actualizan solos; no se quita ninguno.
- Nada se solapa ni se quita. Sigue `codex/ESTANDAR-ENTREGABLES.md`.
- Actualiza las pruebas que fijan resultados que esta tarea cambia. Deja `npm test` en 0 fallas.

`web/` no se toca; Claude actualiza sus referencias.

## Fuera de alcance

Pasadores que carguen el exceso de aplastamiento, cortante por fricción en la junta, tracción en la unión, sismo, viga de enlace, zapata medianera, zapata corrida y losa de cimentación.
