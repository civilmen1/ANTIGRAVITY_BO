# 159 · Desarrollo numérico en columnas y láminas de acero y madera
Agente: codex
Archivos: apps/frava-columna/src/draw/, apps/frava-columna/src/ui/datosAxiales.js, apps/frava-columna/test/, apps/frava-columna/tools/, apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/, apps/frava-zapata/src/draw/, apps/frava-viga/src/draw/, apps/frava-viga/test/, apps/frava-losa/src/draw/, apps/frava-losa/test/, apps/frava-muro/src/draw/, apps/frava-muro/test/
Depende de: 158.
Pruebas: `codex/tareas/159.pruebas.sh`

Lee `codex/tareas/156-desarrollo-numerico.md` (contrato), `codex/tareas/157-desarrollo-zapatas-vigas.md` (cifras y reglas), `codex/revisiones/158.md`, `web/desarrollo.js` y `codex/ESTANDAR-ENTREGABLES.md`.

## A. Remates de la 158

1. Quita los pasos circulares de Losa y Viga. `web/desarrollo.js` ya acepta sin paso un valor que está en «Datos de entrada» y rechaza dos pasos que se calculan uno con otro. En las vigas con dos capas, muestra la regla real que reparte las barras. Si el reparto sale de una búsqueda, dilo en el texto y desarrolla solo lo que se deduce de él.
2. Tabla de dovelas: longitudes y mα con 3 decimales, α con 2, fuerzas con 2. Las sumas también. «u» alineada a la derecha como las demás.
3. Gavión: en cada junta, los pasos de N, T y e (peso acumulado, empuje sobre esa altura y momentos).

## B. Columna de hormigón

**Diagrama** y **Verificar**: Ag, Ast, ρ, β1, Po y φPn,máx. Después, un punto desarrollado por completo: c, a, Cc y brazo, y para cada capa di, fsi, fuerza y momento; luego Pn, Mn, εt, φ, φPn y φMn. En Diagrama, el punto balanceado. En Verificar, el punto hallado con la excentricidad de diseño, y Pu/φPn. La c de Verificar sale de una bisección: dilo, muestra la c y comprueba con un paso que Mn/Pn da e. Con flexión en dos direcciones, un grupo por eje y la ecuación de Bresler. Si gobierna φPn,máx o la carga es centrada, sigue esa rama. En la sección circular, el ángulo del bloque, su área y su brazo; las capas, en una tabla si son más de cuatro.

**Esbeltez**: r, k·lu/r, límite, M2,mín, Cm, Ec, Ig, EI, Pc, δ y Mc, con las unidades convertidas a la vista. Si la columna no es esbelta, el desarrollo termina en el límite y lo dice. La columna «Uso» muestra «1» cuando δ/1.4 es 1.09: corrígela.

**Refuerzo transversal**: separación máxima, y con espiral núcleo, cuantía mínima, cuantía, paso máximo y paso libre.

## C. Columna de acero y de madera

Estas dos herramientas no pasaban la revisión web hasta ahora. La memoria y la lámina quedan al nivel de las demás.

1. **Acero, desarrollo**: propiedades del perfil o de la plancha (área, centroide, I, ri), inercias de la sección armada con el teorema de ejes paralelos, rx y ry, relaciones ancho/espesor con su límite, esbelteces, paso y esbeltez modificada, Fe (y torsional en la I soldada), Fcr con la rama usada, φPn, Pu/φPn, y por cara: longitud de barra, esbeltez, fuerza y resistencia de la celosía. Inercias en 10⁶ mm⁴.
2. **Madera, desarrollo**: área, radios, esbelteces, λc, esfuerzo admisible con la rama usada (corta, intermedia o larga), Nadm, N/Nadm, apoyo y peso si existen.
3. Código del documento con la forma `FC-ACERO-93B4E4`: el tipo va sin guion. Números con punto decimal en los textos y en la pantalla.
4. En «Resultados», quita las filas con «—» y las que repiten las verificaciones por cara. «soldada», «simple», «rectangular» y «larga» empiezan con mayúscula en la tabla.
5. **Láminas**: hoy dejan vacía casi media hoja y la vista isométrica es un palillo. Isométrica de un tramo representativo con línea de corte, a la derecha bajo el cuadro de datos, grande y con el perfil, la celosía y las placas reconocibles (la madera, con su testa y veta). Elevación con línea de rotura si hace falta para que la celosía se lea. Detalle de extremo con la placa de asiento y las primeras diagonales. En madera, agrega el detalle del apoyo.
6. La lámina de acero ajusta el paso para que entre un número entero de tramos (282.1 mm y 60.6°) y la memoria usa el paso teórico (288.7 mm y 60°). Los dos se quedan; la lámina y la memoria explican en una nota de dónde sale cada uno.
7. Planilla de materiales con pieza, cantidad, longitud unitaria, longitud total y peso, desde `materialesAxial.js`. No inventes pesos que el cálculo no da.

## Reglas

- El desarrollo sigue la rama que usó el cálculo. Reutiliza `desarrolloHtml`, `grupoPasos` y las funciones de Zapata, Viga y Losa; no las copies.
- Todo valor de «Calculado» sale de un paso o es un dato de entrada.
- `desarrollo.test.js` en Columna con todos los casos de `tools/`, incluidos circular, biaxial, espiral, las cuatro formas de acero, celosía doble y pernos con apriete normal, y la madera corta, intermedia y larga.
- Un valor que hoy sale en una memoria o en una lámina sigue saliendo, salvo lo que pide C.4.

## Fuera de alcance

`src/calc/`, las otras pantallas, exportaciones que no sean de estas dos herramientas, dependencias y `web/`. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/159.pruebas.sh` termina con código 0; pega su salida. Después lee los PDF de Columna en `web/capturas/documentos/` y mira las láminas.
