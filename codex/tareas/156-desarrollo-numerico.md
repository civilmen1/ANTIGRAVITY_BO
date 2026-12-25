# 156 · Memorias con desarrollo numérico (zapata aislada, flexión y cortante de viga)
Agente: codex
Archivos: apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/, apps/frava-zapata/src/draw/, apps/frava-zapata/test/, apps/frava-viga/src/draw/, apps/frava-viga/test/
Depende de: 155.
Pruebas: `codex/tareas/156.pruebas.sh`

## Problema

Las memorias dan las fórmulas con letras y, más abajo, los resultados. Quien revisa tiene que rehacer cada cuenta para ver de dónde sale un número. Falta la línea del medio, la fórmula con los valores del proyecto:

> Vu = qu·L·(vx − dx) = 216.2·1.85·(0.725 − 0.267) = 183.2 kN

Empieza con cuatro herramientas: Zapata «Verificar» y «Dimensionar», Viga «Flexión» y «Cortante». Las demás seguirán el mismo formato en otras tareas.

## Contrato

- No cambia `src/calc/`, ni los validadores, ni `web/`. Ningún número que hoy sale en la memoria desaparece.
- Los valores salen del resultado `r` y de los datos `d`. No se recalcula en `src/draw/`; solo se permiten conversiones de unidades y productos parciales que se muestran como un paso.
- Una sola función nueva, `desarrolloHtml(pasos)`, en `controlDocumento.js`. Las dos apps la usan.

Cada paso es `{ grupo, concepto, cita, formula, sustitucion, valor, unidad }` y sale así:

```html
<h2>Desarrollo numérico</h2>
<table class="desarrollo"><tbody>
<tr class="grupo"><th colspan="4">Cortante en X</th></tr>
<tr data-paso>
  <td><span class="concepto">Cortante de diseño</span> <small class="cita">NSR-10 C.15.5</small></td>
  <td><span class="formula">Vu = qu·L·(vx − dx)</span><br>= <span class="sustitucion">216.2·1.85·(0.725 − 0.267)</span></td>
  <td class="valor">183.2</td><td class="unidad">kN</td>
</tr>
```

`web/desarrollo.js` (de Claude) lee esas clases y **vuelve a calcular cada sustitución tal como se lee**. Falla si difiere del valor impreso más de 0.5 % o de media unidad de su último decimal. Por eso:

- La sustitución solo lleva números, `+ − · /`, paréntesis o corchetes, `√`, `²`, `³`, `^`, `π`, `|x|`, `⌈x⌉`, `⌊x⌋`, `mín(a; b)` y `máx(a; b)` con punto y coma. Sin unidades ni letras.
- Las conversiones se ven: `/1000`, `·1000`, `/10^6`.
- Muestra los decimales que hagan falta para que la cuenta dé. No subas la tolerancia ni ajustes un valor para que coincida.
- Al menos un operador: un dato copiado no es un paso.

## Qué hacer

1. La sección va después de «Método y ecuaciones» y antes de «Resultados». Letra de 8 pt o más. Un grupo no queda separado de su primer paso al cambiar de página y una fila no se parte.
2. **Zapata aislada**, por grupos: carga total de servicio (peso propio, suelo y total) y presiones; excentricidades y contacto; combinaciones 1.4D y 1.2D + 1.6L, Pu y qu; cantos dx, dy y d; cortante en X y en Y (vuelo, Vu, φVc); punzonamiento (bo, Vu, cada una de las tres expresiones que limitan φVc, y φVc); flexión en X y en Y (Mu, As requerido, As mínimo, barras, As provisto); aplastamiento (columna, zapata, pasadores); longitud de desarrollo y disponible en cada eje.
   - Con despegue usa la expresión triangular que corresponda. El desarrollo sigue siempre la rama que usó el cálculo.
3. **Viga, flexión**: d, As por análisis, As mínimo, As adoptado, número de barras si lo calculó la app, As provisto, a, c, εt, φ, φMn, separación, separación máxima por fisuración y ℓd.
4. **Viga, cortante**: d, Vc, φVc, límite 0.5·φVc, Av, Vs, las separaciones por mínimo, por máximo y por cálculo, la adoptada, φVn y Vs máximo. Sin estribos, solo los pasos que aplican.
5. As por análisis: muestra la raíz que usa el cálculo, con el discriminante como paso previo. Si no hay solución, no se escribe el paso; las observaciones ya lo explican.
6. Todo valor de la columna «Calculado» de «Verificaciones» tiene que salir como resultado de un paso.
7. «Método y ecuaciones» conserva alcance, hipótesis y citas. Si un párrafo solo repite una fórmula que ahora está en el desarrollo, quítalo; ninguna cita normativa puede perderse.
8. Pruebas en `apps/frava-zapata/test/desarrollo.test.js` y `apps/frava-viga/test/desarrollo.test.js`: usa `revisarDesarrollo` de `web/desarrollo.js` en **todos los casos** de `tools/casos_zapata.js` y `tools/casos_viga.js` que correspondan a estas herramientas, además de: despegue en X, despegue en Y, planta rectangular, viga sin estribos, con mínimos, con estribos calculados, Vs > 0.33·R·b·d, φ de transición y f′c > 28 MPa. Si un caso no existe en `tools/`, escríbelo en la prueba.

## Fuera de alcance

Zapata combinada, pilotes, cabezal, vigas T, flechas y las otras apps. Pantallas, láminas, exportaciones y dependencias.

Si al desarrollar una cuenta ves que la fórmula escrita no es la que usa el cálculo, no cambies el cálculo: escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/156.pruebas.sh` debe terminar con código 0; pega su salida. Después abre en `web/capturas/documentos/` los PDF de `zapata-verificar-0`, `zapata-dimensionar-0`, `viga-flexion-0` y `viga-cortante-0` y lee las cuentas completas.
