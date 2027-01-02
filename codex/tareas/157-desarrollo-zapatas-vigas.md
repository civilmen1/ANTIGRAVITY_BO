# 157 · Desarrollo numérico: cifras y el resto de zapatas y vigas
Agente: codex
Archivos: apps/frava-canal/src/draw/controlDocumento.js, apps/frava-canal/test/, apps/frava-zapata/src/draw/, apps/frava-zapata/test/, apps/frava-viga/src/draw/, apps/frava-viga/test/
Depende de: 156 (rama `codex/156-desarrollo-numerico`, revisada y todavía no integrada).
Pruebas: `codex/tareas/157.pruebas.sh`

Empieza con:

```bash
git fetch origin codex/156-desarrollo-numerico && git checkout FETCH_HEAD -- apps/frava-canal apps/frava-zapata apps/frava-viga
```

Lee `codex/tareas/156-desarrollo-numerico.md` (el contrato sigue igual), `codex/revisiones/156.md` y `web/desarrollo.js`.

## Qué hacer

### A. Corregir lo entregado en la 156

1. Cifras. `web/desarrollo.js` ahora lo exige:
   - Resultado: 5 cifras significativas como máximo. Desde 1000, un decimal o ninguno. Un cero se escribe con 3 decimales o menos.
   - Valores sustituidos: 6 cifras significativas como máximo. Dentro de `⌈ ⌉` o `⌊ ⌋` se admiten hasta 9, solo cuando con 6 la cuenta saltaría a otro entero.
   - Resuélvelo en un solo lugar (`desarrolloHtml` o una función que use), con el valor sin redondear como entrada. No repitas `num(x, k)` con un `k` distinto en cada fila. Los datos del usuario se escriben como los ingresó.
2. Con MxD, MxL, MyD y MyL nulos, no pongas los pasos de momentos de las combinaciones. Excentricidades, contacto y presiones sí quedan.
3. En zapatas, As requerido va con la forma racionalizada de la viga: D = Mu·10^6/(0.90·fy), Δ = di² − 4·fy·D/(1.7·f′c·b), As = 2·D/(di + √Δ). Es la misma raíz que usa `calc/armado.js`. El paso «Coeficiente del bloque» desaparece.
4. Escribe `dx = h·1000 − rec − db/2` y `d = h·1000 − rec − db`, sin «0.5·db» ni «1·db».

### B. El resto de las herramientas de las dos apps

Mismo formato en:

- **Viga T, flexión**: ancho efectivo del ala (cada límite y el que rige), d por capas, bloque dentro del ala o en el alma, aceros requerido, mínimo y provisto, εt, φ, φMn, separación y barras por capa.
- **Flecha y flecha de viga T**: Ec, n, fr, Ig, Mcr, eje neutro e Icr, momentos de servicio, Ie por etapa, flechas inmediatas, λΔ, flecha diferida, total y los dos límites. Con sección T, los pasos del ala.
- **Zapata combinada**: cargas y resultante, dimensiones, presiones, cortantes y momentos críticos, punzonamiento de cada columna, armado longitudinal inferior y superior, franjas transversales, altura.
- **Pilote**: resistencia por fuste (por estrato, si hay varios), por punta, factores de seguridad y capacidad del hormigón.
- **Cabezal**: cargas, reacción del pilote más y menos cargado, cortantes, punzonamientos, flexiones, pilote en servicio y mayorado, altura.

Reglas:

- El desarrollo sigue la rama que usó el cálculo. Un valor que sale de una búsqueda o de una integración numérica no se inventa como fórmula: muestra la comprobación con el valor final (por ejemplo, la ecuación de equilibrio en la abscisa encontrada) y dilo en el concepto.
- Reutiliza lo que ya existe: cortante, punzonamiento y flexión de la zapata aislada, la combinada y el cabezal comparten los mismos pasos; flexión y flecha rectangulares y T también. Sácalos a una función común de `src/draw/` de cada app en lugar de copiarlos.
- Todo valor de la columna «Calculado» sale como resultado de un paso. Si «Calculado» es un cero real (cortante nulo del cabezal), el paso muestra por qué: qué pilotes quedan fuera de la sección crítica.
- `Alternativas de diseño` compara muchas vigas y no lleva desarrollo.
- Pruebas: `desarrollo.test.js` de cada app cubre todos los casos de `tools/` de estas herramientas, y el caso de momentos nulos y no nulos de la aislada.

## Fuera de alcance

`src/calc/`, pantallas, láminas, exportaciones, dependencias, `web/` y las otras apps. Si al desarrollar una cuenta ves que la fórmula escrita no es la que usa el cálculo, escribe la que usa y anótalo en el resumen final.

## Pruebas de aceptación

`bash codex/tareas/157.pruebas.sh` termina con código 0; pega su salida. Después lee completos los PDF de las diez memorias en `web/capturas/documentos/`.
