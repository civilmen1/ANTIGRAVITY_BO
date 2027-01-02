# 158 · Desarrollo numérico en muros y losas
Agente: codex
Archivos: apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/, apps/frava-muro/src/draw/, apps/frava-muro/src/calc/talud.js (solo lo que dice C.1), apps/frava-muro/test/, apps/frava-losa/src/draw/, apps/frava-losa/test/, apps/frava-viga/src/draw/, apps/frava-viga/test/, apps/frava-zapata/src/draw/, apps/frava-zapata/test/
Depende de: 157.
Pruebas: `codex/tareas/158.pruebas.sh`

Lee `codex/tareas/156-desarrollo-numerico.md` (contrato), `codex/tareas/157-desarrollo-zapatas-vigas.md` (cifras y reglas), `codex/revisiones/157.md` y `web/desarrollo.js`.

## A. Remates de `desarrolloHtml`

1. Quita los casos especiales de negativos y de fuerzas pequeñas. `web/desarrollo.js` ya no cuenta el signo como cifra. Todo resultado lleva hasta 5 cifras significativas, sin más reglas.
2. El signo menos se escribe «−» en sustituciones y resultados.
3. Vigas: Ig, Icr e Ie en 10⁶ mm⁴, como en la tabla de resultados. La sustitución muestra la conversión.

## B. Herramientas

**Muro de gravedad, gavión y voladizo**: coeficientes de empuje (Rankine, Coulomb o Mononobe-Okabe, el que use el caso), empujes de tierra, sobrecarga y agua con su brazo, peso de cada bloque con su brazo, sumas de fuerzas verticales, momentos estabilizantes y de vuelco, factores de vuelco y deslizamiento, excentricidad y presiones en la base. Un grupo por estado: estático y sismo. En gaviones, además, las juntas entre hiladas.

**Muro armado**: cargas mayoradas, Nu, eu y presiones, Vu y Mu de pantalla, puntera y talón, φVc, aceros requerido, mínimo y adoptado, separación, acero provisto y separación libre. La memoria informa hoy el φMn del acero **requerido**, que por definición es Mu. El desarrollo y la verificación deben dar φMn y εt del acero **provisto**, con el límite φMn ≥ Mu. Conserva en la tabla los números que ya salen.

**Losa en una dirección, nervada y panel**: carga mayorada, momentos y cortante (con el coeficiente de la tabla y su origen), canto útil, acero requerido, mínimo y provisto, a, c, εt, φ, φMn, φVc, espesor mínimo, repartición. En la nervada, límites de C.8.13 y ancho del ala. En el panel, reparto de carga entre las dos luces.

**Losa, método directo**: relación de luces, Mo, repartos y franjas.

**Vigueta SOBOPRET**: peso propio desde la ficha, carga y momento mayorados, momento de la ficha convertido a kN·m, cortante por nervio, φVc, largo de macizado y largo total.

## C. Talud (Bishop)

1. El factor sale de una búsqueda de círculos con dovelas. En `apps/frava-muro/src/calc/talud.js` puedes **agregar** una función exportada que, para un círculo ya hallado, devuelva las dovelas (número, x, ancho, altura, W, α, u, mα, término motor y término resistente) y las sumas. No cambies nada de lo que ya calcula: los resultados de hoy quedan idénticos y `evaluarCirculo` comparte el código de las dovelas, sin duplicarlo.
2. La memoria muestra el círculo crítico (centro y radio), la tabla completa de dovelas en una tabla normal y estos pasos: una dovela desarrollada (la de mayor peso), FS = Σresistente/Σmotor con el FS final, y Fellenius si el cálculo lo da. Di que FS está en los dos lados de la ecuación de Bishop y que se muestra la última iteración.
3. La tabla de dovelas cabe a lo ancho de la hoja, con letra de 8 pt o más y encabezado repetido en cada página.

## Reglas

- Reutiliza `desarrolloArmado.js` de Zapata y `desarrolloViga.js` para flexión, cortante y armado. Si hace falta generalizarlos, hazlo ahí mismo; no copies sus pasos.
- El desarrollo sigue la rama que usó el cálculo. Un coeficiente de tabla se muestra con su tabla y sus argumentos, no como si fuera una fórmula.
- Todo valor de «Calculado» sale como resultado de un paso.
- Números con coma decimal en los textos de método: pásalos a punto.
- `desarrollo.test.js` en Muro y Losa con todos los casos de `tools/`, usando `apps/frava-canal/test/desarrollo.js`. Prueba aparte: la suma de la tabla de dovelas da el mismo FS que el cálculo, con y sin sismo y con `ru`.

## Fuera de alcance

El resto de `src/calc/`, pantallas, láminas, exportaciones, dependencias, `web/` y las otras apps. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/158.pruebas.sh` termina con código 0; pega su salida. Después lee completos los PDF de las diez memorias en `web/capturas/documentos/`.
