# 205 · Muro: empuje de agua y dentellón en el muro en voladizo
Agente: codex
Archivos: apps/frava-muro/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/205.pruebas.sh`

Lee antes: `codex/fuentes/muro-agua-dentellon.md` (manda en las fórmulas), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12) y en Muro `src/calc/{empujes,voladizo,armado}.js`, `src/ui/{datos,datosCostos}.js`, `src/ui/pantallas/{CalculoMuro,Voladizo}.js`, `src/draw/{documentoMuro,memoriaVoladizo,desarrolloMuro,graficasMuro,mapasMuro,planosMuro}.js`, `tools/{casos,memorias,planos}_muro.js`, `tools/validar_agua_muro.py`. No modifiques los validadores.

## 1. Objetivo

Que la obra **Muro en voladizo** calcule la estabilidad con agua en el relleno y con un dentellón bajo la zapata. El armado con agua y dentellón es la tarea 206. Gravedad y gaviones no cambian.

**Sin agua ni dentellón, todo resultado, documento y plano queda como hoy.** Solo cambia la frase «No se modela empuje hidrostático», que pasa a «Relleno drenado, sin empuje de agua» en voladizo drenado, gravedad y gaviones, y la nota del pasivo cuando hay dentellón.

## 2. Cálculo (`calcularVoladizo`)

Entradas nuevas, todas opcionales:

| Dato | Unidad | Si falta | Condición |
|---|---|---|---|
| `nivelAgua` (hw, sobre el fondo de la zapata, detrás del muro) | m | 0 | 0 ≤ hw ≤ H |
| `gammaSat` (relleno saturado) | kN/m³ | `gamma` | con hw > 0: ≥ `gamma` y > 9.81 |
| `dentellonProfundidad` (D), `dentellonAncho` (w) | m | 0 | ≥ 0; los dos positivos o los dos cero |
| `dentellonX` (cara delantera, desde la puntera) | m | `puntera` | x ≥ 0 y x + w ≤ B |
| `coberturaFrente` (hc, suelo permanente sobre el fondo de la zapata, delante) | m | 0 | ≥ 0 |
| `phiFundacion`, `gammaFundacion` | °, kN/m³ | `phi`, `gamma` | 0 < φ < 50; γ > 0, y > 9.81 con agua |
| `fraccionPasivo`, `fraccionPasivoSismo` | – | 1, 0.67 | entre 0 y 1 |
| `activoDentellon` | booleano | `true` | |

γw = 9.81 kN/m³. Cada condición incumplida es un error con mensaje claro.

**Con agua**, el bloque `estatico` usa, con `a = Hv − hw`:

- Empuje efectivo del suelo, con la inclinación de Rankine: `Ka·γ·a²/2` a `hw + a/3`; `Ka·γ·a·hw` a `hw/2`; `Ka·(γsat − γw)·hw²/2` a `hw/3`; `Ka·q·Hv` a `Hv/2`. `Ea` es la suma.
- Agua: `Ew = γw·hw²/2` horizontal a `hw/3`. Subpresión: `U = γw·hw·B/2` hacia arriba, a `2B/3` de la puntera.
- El relleno sobre el talón suma `(γsat − γ)·talón·máx(0, hw − espesorZapata)`, con centro en el del talón. `Wrelleno` lo incluye.
- `N` descuenta `U`. El momento de `U` se suma a `Mv`, no se resta de `Mr`. Si `N ≤ 0`, error.

**Estado drenado.** Con agua, `drenado` es el bloque estático sin ella y debe cumplir los mismos mínimos. `cumple` exige `estatico`, `drenado` y `sismo`.

**Sismo.** Se calcula siempre con el relleno drenado. Con agua y kh > 0, aviso: «El sismo se verifica con el relleno drenado. Las fuentes consultadas no dan el incremento sísmico de un relleno sumergido. Si el nivel de agua es permanente, hace falta otro análisis.»

**Dentellón**, en cada bloque, con `γf' = γf − γw` solo en el bloque con agua:

- `Kp = tan²(45 + φf/2)`, `Pp = fracción·Kp·γf'·(hc·D + D²/2)`. En `sismo` se usa `fraccionPasivoSismo`.
- `Ka,f = tan²(45 − φf/2)`, `Pad = Ka,f·(σ'v·D + γf'·D²/2)`, con `σ'v = q + γ·Hv` sin agua y `q + γ·a + (γsat − γw)·hw` con ella.
- `Hh` incluye `Pad` si `activoDentellon`. `FSd = (μ·N + Pp)/Hh`. `Pp` y `Pad` no entran en los momentos ni en la excentricidad.
- Aviso si `activoDentellon` y `Pp ≤ Pad` en el estático: «El dentellón no mejora el deslizamiento: el empuje activo que recibe supera al pasivo. Aumenta su profundidad o cuenta con suelo permanente delante.»
- Aviso si no: «No se suma el empuje activo tras el dentellón (… kN/m). FHWA NHI-11-032 p. 11-29 lo incluye.»
- Nota: el pasivo exige un desplazamiento mucho mayor que el activo (NHI-06-089 p. 10-10) y el suelo de delante no debe retirarse nunca.

Resultado: además de lo de hoy, `agua: { Ew, U }` y `drenado` con agua; `dentellon: { Kp, Ka }` y, en cada bloque, `Pp` y `Pad` con dentellón. Ninguna de esas claves existe sin ellos. Reutiliza el equilibrio existente; no dupliques los casos drenado, con agua y sísmico. `armado.js` y `gravedad.js` no cambian de resultado.

## 3. Pantalla

En Voladizo, después del suelo: «Agua en el relleno» (`nivelAgua`, con «Deja 0 si el relleno está drenado») y `gammaSat` solo con agua; «Dentellón» (`dentellonProfundidad`, `dentellonAncho`, con «Deja 0 si no lleva») y el resto solo con dentellón. `fraccionPasivoSismo` solo con sismo. «Empuje activo tras el dentellón»: Sumar / No sumar. Los dependientes siguen a su dato de referencia hasta que se editan, como los sísmicos. Sin agua o sin dentellón sus campos no llegan al cálculo ni a la memoria, pero un campo borrado o a medias da error, no un cero silencioso.

Resultados y verificaciones muestran las filas con agua (hoy «Estático»), las de «Drenado · …» y las del sismo. Nombres de las filas nuevas, también en la memoria:

- «Empuje del agua», «Subpresión» (kN/m);
- «Factor de seguridad al vuelco con relleno drenado», «Factor de seguridad al deslizamiento con relleno drenado», «Excentricidad con relleno drenado», «Presión máxima en la base con relleno drenado», «Presión mínima en la base con relleno drenado»;
- «Coeficiente de empuje pasivo Kp», «Empuje pasivo en el dentellón», «Empuje activo tras el dentellón», y las dos últimas con « con relleno drenado» y « con sismo».

El texto que lleva a comparar costos desde Armado añade, si hay agua o dentellón: «Armado todavía no los incluye.»

## 4. Memoria y plano

- **Desarrollo paso a paso:** cada término de §2 con su fórmula, sustitución y resultado, para el caso con agua y el drenado. Fuentes `NHI-06-089 p. 10-14`, `10-12`, `10-39`, `10-43` y `NHI-11-032 p. 11-29`. Lo que la ficha marca como hipótesis se escribe «Hipótesis de cálculo», sin citar manuales.
- **Método:** los supuestos 1 a 7 de la ficha que apliquen, en una frase cada uno. Sin textos que contradigan el cálculo.
- **Gráficas:** el empuje acumulado añade la serie «Agua» y el suelo efectivo. Presión de contacto también en estado drenado. Seguridad exterior con las barras del estado drenado.
- **Mapa nuevo `agua`**, solo con agua: FS al deslizamiento con ejes base `B` y nivel de agua (de 0 a H), con el límite y el punto de diseño. Por encima del límite del dato no se dibuja nada. Los mapas actuales usan el cálculo completo; «Uso» incluye el estado drenado.
- **Plano, vistas de la app y DXF:** el dentellón es parte del contorno de hormigón, con sus cotas (profundidad, ancho y posición), en sección, planta (línea oculta) e isométrica. El nivel de agua se dibuja con su línea y símbolo y su cota. Los diagramas de presión muestran el agua y la subpresión. La flecha de `Ea` queda a la altura del empuje del suelo, no de `Mv/Eh`. Cuadro de estabilidad con la columna «Drenado» cuando hay agua. Nada se monta sobre otra cosa.
- Todo resultado escrito lleva dos decimales como máximo.

## 5. Herramientas y pruebas

- `tools/memorias_muro.js`: casos `voladizo-agua` (agua y sismo, sin dentellón), `voladizo-dentellon` (dentellón y sismo, sin agua) y `voladizo-agua-dentellon` (los dos, kh = 0, con cobertura). `tools/planos_muro.js`: los mismos tres.
- Pruebas propias en `test/`: resultado idéntico sin agua ni dentellón; los tres casos a mano; el estado drenado que gobierna; errores; campos dependientes; mapa; y que el texto del plano y de la memoria no contradiga el cálculo.

## Fuera de alcance

Armado, costos, gravedad, gaviones y taludes. Relleno sumergido con sismo. Agua delante del muro. Dependencias nuevas.
