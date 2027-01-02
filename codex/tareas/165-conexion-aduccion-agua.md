# 165 · Agua: la aducción pasa sus datos al tanque y a la cámara rompe presión
Agente: codex
Archivos: apps/frava-agua/App.js, apps/frava-agua/src/ui/, apps/frava-agua/src/draw/, apps/frava-agua/test/
Depende de: 164 (integrada).
Pruebas: `codex/tareas/165.pruebas.sh`

## Objetivo

`Tanque.js` y `RompePresion.js` ya leen `props.aduccion`, pero `App.js` nunca lo envía: solo pasa `poblacion`. El proyectista vuelve a escribir caudal, diámetros, desnivel y cotas. Al terminar, la aducción calculada llega sola a las dos pantallas y la memoria dice de dónde salió cada dato.

## Lee antes

`App.js`, `src/ui/useEjemplo.js`, `src/ui/ejemplos.js`, `src/ui/Exportaciones.js`, `src/ui/pantallas/{Poblacion,Aduccion,Tanque,RompePresion}.js`, `src/calc/{aduccion,tanque,rompePresion}.js`, `src/draw/{memoriaTanque,memoriaRompePresion,desarrolloObras,plant3d,exportaciones}.js`, `test/ejemplos.test.js`.

## Qué hacer

1. **Publicar.** `App.js` guarda `aduccion` y pasa `aduccion` y `publicarAduccion`. La pantalla Aducción publica su resultado como lo hace Población. Generaliza `publicable` con el tipo, sin duplicarla: el ejemplo intacto, un formulario vacío o un resultado con `ok: false` publican `null`.
2. **Lógica pura.** Reúne las reglas en `src/ui/conexionAduccion.js`, probable con `node:test` y sin React. La pantalla solo la llama. Lo que escribe el usuario manda siempre sobre lo publicado.
3. **Tanque**, solo si la aducción publicada tiene `destino: 'tanque'`:
   - `Dentrada`: diámetro del último tramo.
   - `Qmaxd`: Población; si no está publicada, `aduccion.entrada.Qmaxd`.
   - `cotaFondo`: cota de llegada − H. El nivel máximo de agua coincide con la cota de llegada, que es la que usó el cálculo de la aducción. Se recalcula al cambiar H, también al optimizar.
   - Aviso si `cotaFondo + H` supera la cota de llegada en más de 0,01 m: la aducción se calculó para un nivel menor. Cita `CITAS.piezo` de aducción.
   - Aviso si el Q de la aducción es menor que el Qmáx.d del tanque (tolerancia relativa 0,5 %). Cita `CITAS.caudal`.
   - Con `destino: 'red'` no se toma ningún dato.
4. **Cámara rompe presión:**
   - Q, diámetros y desnivel salen de la aducción, como ya prevé `calcularRompePresion`.
   - Si la cámara elegida deja de existir al recalcular la aducción, se usa la primera; no debe quedar un índice sin cámara.
   - Si la aducción publicada no tiene cámaras, la pantalla lo dice: «La aducción calculada no requiere cámaras rompe presión».
5. **Campos vacíos.** Cada dato recibido se ve como sugerencia en su campo, con la ayuda «Campo vacío: … de Aducción». `useEjemplo` trata la aducción publicada igual que Población en estas dos pantallas: el ejemplo intacto se retira para no mezclarlo con el proyecto. Un formulario modificado no se toca. La propia Aducción no se vacía por su publicación.
6. **Memorias de Tanque y Cámara.** En «Datos de entrada», cada dato tomado de la aducción lleva en «Fuente» «Aducción calculada» junto a la cita que ya tenía. Si `cotaFondo` se dedujo, el desarrollo numérico incluye el paso «Cota del fondo», `Zf = Zllegada − H`, con sus números. Los avisos nuevos salen en la memoria.
7. **P&ID de Plant 3D.** `prepararPlant3d` ya admite `casos.tanque`. Extiende el registro por sesión de `Exportaciones.js` para que la exportación de Aducción incluya el tanque calculado cuando no es el ejemplo intacto.

Sin aducción publicada, las pantallas, las memorias y las exportaciones quedan idénticas a las de hoy.

## Pruebas nuevas

- Publicación: ejemplo intacto, vacío y con error dan `null`; el ejemplo con otro Q se publica.
- Tanque con aducción a tanque: los tres datos, la prioridad del dato escrito, los dos avisos en los dos sentidos y ningún dato con destino red. Un caso con H cambiada comprueba `cotaFondo + H = llegada`.
- Cámara: una aducción con dos cámaras; diámetros y desnivel de cada una contra `aduccion.puntos`; índice fuera de rango; aducción sin cámaras.
- Memorias: fuentes y paso «Cota del fondo» presentes con aducción y ausentes sin ella.
- P&ID: con tanque, `TK-01` lleva su cota y su volumen.

## Fuera de alcance

`src/calc/`, las demás apps, dependencias y `web/`. No cambies criterios de cálculo.

## Pruebas de aceptación

`npm test` termina con 0 fallas en las diez apps y `bash codex/tareas/165.pruebas.sh` termina con código 0. Pega su salida.
