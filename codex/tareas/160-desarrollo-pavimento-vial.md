# 160 · Desarrollo numérico en pavimentos y obras viales
Agente: codex
Archivos: apps/frava-pavimento/src/draw/, apps/frava-pavimento/test/, apps/frava-vial/src/draw/, apps/frava-vial/src/calc/cajonEstructura.js (solo lo que dice C.1), apps/frava-vial/test/, apps/frava-columna/src/draw/, apps/frava-columna/test/, apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/
Depende de: 159.
Pruebas: `codex/tareas/160.pruebas.sh`

Lee `codex/tareas/156-desarrollo-numerico.md` (contrato), `codex/tareas/157-desarrollo-zapatas-vigas.md` (cifras y reglas), `codex/revisiones/159.md` y `web/desarrollo.js` (ya acepta `log`, `log₁₀` y `ln`).

## A. Remates de Columna

Los cinco de `codex/revisiones/159.md`.

## B. Pavimento

En todas: los datos de entrada se imprimen redondeados («128.525 MPa», no «128.52517072872132 MPa»), con 4 a 6 cifras significativas. El cálculo sigue usando el valor completo. Si la ecuación trabaja en psi, pulgadas o pci, el primer grupo convierte las unidades.

- **Tránsito**: G de crecimiento; un vehículo desarrollado por eje (Lx, L2, β, β18, Gt, LEF), que es el de mayor aporte a W18, y su factor camión; W18. Los demás vehículos, en la tabla que ya existe.
- **Flexible**: Zr, conversiones, módulos por CBR si se usan, SN1, SN2 y SN3, espesor de cada capa, redondeo, aportes y SN total. SN sale de una bisección: dilo y comprueba con un paso que log W18 de la ecuación da log W18 del tránsito.
- **Rígido**: Zr, conversiones, k∞, krf, pérdida de soporte y k, término de serviciabilidad, término de resistencia, comprobación de D igual que en flexible, y D adoptado.
- **Amarre, juntas, pasadores**: todas las ecuaciones del método. En pasadores, ΣF y la carga del pasador crítico, con la tabla de reparto.
- **Losa (Westergaard)**: radio de rigidez y, por posición (esquina, interior, borde), esfuerzo y deflexión con sus términos.
- **PCA**: k combinado con la subbase, camiones de diseño, la interpolación de σeq y del factor de erosión para el eje que rige (los cuatro valores de tabla y sus pesos), y n, R, SR, Nf, x, Ne y daños de ese eje; el daño total es la suma de la tabla. Este grupo reemplaza la lista «Eje resuelto».
- **Piso industrial**: Ecm, l, λ, fctm, fctd,fl, Mn, Mp, y la carga que rige con su flexión y su punzonamiento; capacidad del pasador. Reemplaza la lista «Carga que rige».

## C. Vial

1. **Estructura del cajón**. Los momentos y cortantes salen de un marco con 201 secciones y cargas móviles. En `cajonEstructura.js` puedes **agregar** una función exportada que, para cada elemento y cada máximo (MuPos, MuNeg, Vu, MsPos, MsNeg), devuelva la sección que rige (posición), el esfuerzo de cada caso sin mayorar (DC, EV, EH, LS y móvil) y el factor aplicado; y para la presión del suelo, W, V y Mc del caso que rige. No cambies nada de lo que ya calcula: los resultados de hoy quedan idénticos, y la función comparte el código de la envolvente, sin duplicarlo.
   Desarrollo: geometría del marco, Fe, k, EV, DC, EH superior e inferior, LS, IM, huella y presión de rueda; por elemento, la combinación que da Mu y Vu, φVc, y por cara d, As requerido, mínimo y de temperatura, As provisto, separación, fss, βs y separación máxima por fisuración; presión del suelo. Explica en el texto que los esfuerzos por caso salen del marco.
2. **Cajón hidráulico**: caudal de diseño y por celda, x, Hc o la forma usada, HWi, tirante crítico, H, HWo, HW, tirante y velocidad de salida, Froude. Si hay remanso por paso estándar o interpolación, muestra lo que se deduce y dilo.
3. **Cuneta**: Qd, Sx, T, y, V, Qmax y Froude.

## Reglas

- El desarrollo sigue la rama que usó el cálculo. Reutiliza `desarrolloHtml`, `grupoPasos` y los pasos de armado que ya existen; no los copies.
- Todo valor de «Calculado» sale de un paso o es un dato de entrada.
- Un valor de tabla se muestra con su tabla y sus argumentos, no como una fórmula.
- `desarrollo.test.js` en Pavimento y Vial con todos los casos de `tools/`. Prueba aparte: en el cajón, la suma de los casos por sus factores da los mismos Mu y Vu del resultado, con una, dos y tres celdas.
- Un valor que hoy sale en una memoria sigue saliendo, salvo los datos que se redondean.

## Fuera de alcance

El resto de `src/calc/`, pantallas, láminas de Pavimento y Vial, exportaciones, dependencias, `web/` y las otras apps. Si la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/160.pruebas.sh` termina con código 0; pega su salida. Después lee completos los PDF de Pavimento y Vial en `web/capturas/documentos/`.
