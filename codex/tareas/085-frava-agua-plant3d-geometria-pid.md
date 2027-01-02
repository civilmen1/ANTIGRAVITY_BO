# 085 · FRAVA Agua: Plant 3D — accesorios PCF con geometría real y P&ID sin superposiciones
Agente: codex
Archivos: apps/frava-agua/src/draw/plant3d.js, apps/frava-agua/tools/exportaciones_agua.js, apps/frava-agua/test/plant3d.test.js
Depende de: 084 (integrada).

Pruebas: `codex/tareas/085.pruebas.sh`

## Por qué

La 084 pasó su validador, pero la revisión manual de Claude encontró defectos que lo hacen inutilizable en Plant 3D. El validador ya está ampliado para detectarlos:

```
FALLA sistema-pid.dxf: código de lámina «FA-PID-65B825» no cabe en el cajetín (máx. 8)
FALLA sistema-pid.dxf: líneas de proceso que atraviesan símbolos (16 muestras)
FALLA sistema-pid.dxf: 20 rótulos de menos de 2,5 mm en la lámina (p. ej. «CAP-01»)
FALLA aduccion.pcf: ELBOW con un puerto en su CENTRE-POINT (longitud cero) en (1600250.0, 560.0, 249400.0)
FALLA aduccion.pcf: PIPE que termina en el centro de un accesorio
FALLA red.pcf: TEE con un puerto en su CENTRE-POINT (longitud cero) en (1000250.0, 560.0, 79000.0)
FALLA red.pcf: PIPE que termina en el centro de un accesorio
```

**PCF.** En `aduccion.pcf` y `red.pcf` los `ELBOW` y las `TEE` tienen todos sus puertos en el mismo punto que el `CENTRE-POINT`, y la `FLANGE` de ventosas y purgas mide cero. Una pieza así no tiene dirección ni longitud, y `PLANTPCFTOPIPE` no puede colocarla. Los tubos además llegan al vértice en vez de llegar al puerto del accesorio.

**P&ID** (`sistema-pid.dxf`, render revisado):

- recuadros encima de la línea de proceso (VA-03, VP-01, VP-03) y la línea de retorno entre filas cruza símbolos;
- todos los símbolos son rectángulos, también las válvulas;
- TK-01 y DS-01 quedan sueltos, sin línea que los conecte;
- el esquema ocupa el tercio superior de la hoja y el «CUADRO DE DATOS HIDRÁULICOS» sale vacío;
- el código de lámina `FA-PID-65B825` se monta sobre «REV.0» del cajetín;
- los rótulos miden 2,2 mm.

## 1. PCF: accesorios con geometría

Las medidas de esta sección son **esquemáticas**: dan dirección y longitud a cada pieza para que Plant 3D pueda colocarla. Plant 3D sustituye cada pieza por la de su spec al mapearla. Dilo en el comentario de cabecera del PCF.

- **Codo** en un quiebre de ángulo θ, siendo θ el ángulo entre direcciones, mayor a 5° como en la 084:
  - radio R = 1,5·DN, el codo de radio largo de ASME B16.9;
  - distancia centro–extremo c = R·tan(θ/2);
  - `CENTRE-POINT` = el vértice del eje, que es el punto de la tabla;
  - cada `END-POINT` = vértice + c en la dirección de cada tramo;
  - límite: c ≤ 0,4·L de cada tramo vecino. Si un tramo es más corto, reduce c a ese valor;
  - agrega `ANGLE` con θ en grados con 2 decimales, si tu lector de prueba lo acepta. Si no, omítelo y dilo en el PR.
- **Tee** en un nudo de 3 tramos:
  - `CENTRE-POINT` en el nudo;
  - cada puerto, los dos `END-POINT` del paso y el `BRANCH1-POINT`, a c = 1,0·DN del centro en la dirección de su tramo, con el mismo límite de 0,4·L;
  - el paso es el par de tramos más alineado, como en la 084.
- **Válvula de aire o de purga** en un vértice:
  - una `TEE` como la de arriba, con el ramal vertical: +Z para aire y −Z para purga;
  - `BRANCH1-POINT` = centro ± 1,0·DN;
  - la `VALVE` va del `BRANCH1-POINT` a 1,0·DN más allá, con su `TAG`;
  - se elimina la `FLANGE` de longitud cero y la salida de la válvula queda como extremo libre;
  - si el vértice además es un quiebre mayor a 5°, la tee va sobre el eje y el quiebre lo absorbe un codo en el tramo siguiente. Separa codo y tee por lo menos 1,0·DN. Si no cabe, usa solo la tee y dilo en el PR.
- **Tubos.** Cada `PIPE` va del puerto del accesorio de un extremo al del otro, o al punto de la tabla si en ese extremo no hay accesorio. Nunca termina en un `CENTRE-POINT`. Longitud mínima: 1 mm.
- **Válvula de compuerta en línea.** Se queda como está en la 084: longitud D, partida en el tramo.
- **Extremos libres en `resumen.json`:**
  - `aduccion_extremos_libres` = 2 + válvulas de aire + purgas de la aducción;
  - `red_extremos_libres` = nudos con un solo tramo + válvulas de aire y de purga de la red;
  - los dos se calculan del resultado de la app, no de los archivos.
- **Sin cambios:** la recuperación UTM (< 1 mm), con los puntos de la tabla en un `END-POINT` o en un `CENTRE-POINT`; el origen local; las unidades; la cabecera.

## 2. P&ID esquemático

- **Símbolos de válvula.** Dibújalas con símbolo, no con rectángulo:
  - compuerta: dos triángulos opuestos por el vértice, el «moño», en ISO 10628-2 o ISA 5.1;
  - aire: el moño de la ventosa o el símbolo de válvula de aire de ISO 10628-2;
  - purga: el moño en el ramal hacia abajo.

  Cita en el PR la figura o tabla de la norma que uses. Si no tienes la norma, usa el moño genérico para las tres, distinguidas por su rótulo, y dilo. No inventes símbolos.
- **Equipos** (captación, cámara rompe presión, tanque, descarga): rectángulos rotulados, como en la 084. El tanque puede ser un rectángulo con base y techo.
- **Sin superposiciones.** Esto es lo que revisa el validador:
  - ningún símbolo se cruza con otro;
  - ninguna línea `PID-LINEA` atraviesa el interior de un símbolo: llega a su borde y sigue desde el borde opuesto;
  - ningún rótulo de `PID-TEXTO` se monta sobre otro.

  La línea de retorno entre filas pasa por fuera de los símbolos. Las válvulas en ramal se dibujan encima (aire) o debajo (purga) de la línea, unidas por un tramo corto.
- **Conexión.** El flujo es continuo: captación → aducción → (TK-01 si existe) → red. TK-01 va en el flujo, no aparte. El colector sanitario termina en DS-01 con una flecha. Los tags de línea van sobre su línea, no en una lista.
- **Ocupación de la hoja.**
  - El esquema se amplía para usar la zona de dibujo; quita el tope `escala ≤ 1` si hace falta.
  - Rótulos de 2,5 mm o más en la lámina (mínimo 2,5 mm en A3). Es un criterio de presentación de la serie ISO 3098: contrástalo con el pliego, no lo cites como norma boliviana.
  - Títulos de sección de 3,5 mm.
- **Cuadro de datos hidráulicos.** Llénalo con una fila por línea: Tag, DN (mm), L (m), Q (L/s), v (m/s), con 2 decimales. Si una pantalla no está calculada, sus filas no aparecen. Si no hay ninguna, no pongas el título.
- **Código de lámina:** 8 caracteres o menos, por ejemplo `PID-01`, para que no tape «REV.0».
- **Sin cambios:** R2010, capas `PID-*`, A3 horizontal, cajetín de la app y la nota de símbolos esquemáticos.

## 3. Pruebas en `test/plant3d.test.js`

Agrega:

1. ningún `ELBOW` ni `TEE` tiene un puerto a menos de 1 mm de su `CENTRE-POINT`;
2. en un quiebre de 90° con DN 110, c = 165 mm (± 0,5);
3. ningún `PIPE` termina en un `CENTRE-POINT` y ninguna pieza mide 0;
4. la suma de longitudes de los `PIPE` más los puertos de los accesorios es igual a la longitud 3D de los tramos de la app (± 1 mm por pieza);
5. en el P&ID, los símbolos y las líneas no se cruzan (mismo criterio que el validador).

Las pruebas de la 084 se quedan.

## Validador

`apps/frava-agua/tools/validar_plant3d.py` es de Claude y ya está ampliado. Léelo y no lo modifiques. Tiene que terminar con `0 fallas`.

## Fuera de alcance

- `src/draw/` compartido con FRAVA Canal (`dxfLaminaComun`, cajetín), `exportaciones.js`, `xlsx.js`, la interfaz y las pantallas, motores y criterios.
- Complemento .NET o AutoLISP, y archivos `.dwg`.
- Si el reemplazo de nombres de capa por texto que hace `dxfPid` (`replaceAll` de `C-CANL-*`) te parece frágil, anótalo en el PR. No cambies `dxfLaminaComun`.
