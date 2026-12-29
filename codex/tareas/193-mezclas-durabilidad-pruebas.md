# 193 · Mezclas: aire medido, cemento para sulfatos, cloruros y mezclas de prueba
Agente: codex
Archivos: apps/frava-mezclas/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/193.pruebas.sh`

Lee antes: `apps/frava-mezclas/src/calc/{mezcla,resistenciaMedia,tablas}.js`, `src/ui/{datos,Mezclas}.js`, `src/draw/{filas,documentoMezclas,desarrollo,graficasMezclas,mapasMezclas,vistasMezclas}.js`, `tools/{casos,memorias}_mezclas.js`, `codex/fuentes/mezclas-aci211.md` (secciones 2, 3, 3.1 y 3.2), `codex/ESTANDAR-ENTREGABLES.md` y `tools/validar_mezclas.py`, que fija nombres, unidades y resultados. No lo modifiques. Si crees que tiene un error, dilo con el número que lo demuestra.

Fuente: NSR-10 C.4 y C.5, leídas por Claude. Todo está en la ficha.

## 1. Qué falla hoy

- Con exposición F3 y un aire medido de 1 % la app dice «Cumple». La norma pide 6 ± 1.5 % para árido de 19 mm. Solo se mira el nivel elegido, nunca el ensayo.
- Con sulfatos S2 o S3 el resultado cumple con cualquier cemento, incluso con uno que la tabla C.4.3.1 no admite.
- Los límites de cementantes en F3 y los cloruros solo aparecen en una nota.
- Los resultados de laboratorio entran como una sola a/c. No hay curva propia, así que un hormigón cuya resistencia media sale de la tabla no se puede diseñar.

## 2. Cálculo (`mezcla`)

- **Aire.** `aireRequerido` y `aireLimites` según la clase F; `null` en F0. Con `fc` > 35 el límite inferior baja 1 %. `cumpleAire` exige el nivel y, si hay `ensayo.aire`, que caiga dentro.
- **`cementante`** (opcional): `tipo` (`I`, `II`, `III`, `V`, `IP`, `IP(MS)`, `IP(HS)`, `IS`, `IS(MS)`, `IS(HS)`, `GU`, `MS`, `HS`), `c3a` (%), `aguaMarina`, `cloruroCalcio`, `adicionEnObra`, `puzolana`, `escoria`, `humo` (% del total de cementantes, contando lo que trae el cemento) y `expansion6`, `expansion12`, `expansion18` (%).
  - `cumpleCementante` por la clase S. En S1 y S2, un pórtland sin C3A queda sin verificar. Una expansión que cumple C.4.5.1 acepta cualquier tipo. En agua marina la a/c que cuenta es la de la regla elegida.
  - `cumpleAdiciones` solo exige en F3.
- **`cloruros`** (opcional): `ensayo` (% del cemento), o los componentes `cemento`, `arena` y `grava` en %, `agua` en ppm y `aditivo` en kg de cloruro por m³. Las dos formas juntas se rechazan; faltando alguno de los cuatro primeros, también. El total usa las masas de la regla elegida: agua por añadir y áridos secos. Devuelve `cloruros: { limite, valor, origen }` y `cumpleCloruros`. Un total por componentes que excede el límite no reprueba: queda sin verificar y el aviso pide el ensayo.
- **`uso`** admite `'preesforzado'`.
- **`pruebas`** (opcional): lista de `{ ac, resistencia, asentamiento (mm), aire, probetas, diametro (100 o 150) }`. Reemplaza a la tabla de a/c con interpolación lineal, sin extrapolar. Si la resistencia media cae fuera de la curva, esa regla no se dosifica y `motivo` dice hacia dónde ensayar. Se rechaza lo que incumpla C.5.3.3.2, menos de dos mezclas, una curva que no baje al subir la a/c, o usarla junto con `ensayo.ac`. Cada mensaje dice qué fila y qué valor.
- **`origenAc`**: `'tabla'`, `'ensayo'` o `'pruebas'`.
- **Sin verificar no es reprobado.** Estos tres controles valen `true`, `false` o `null`. `cumple` cae solo con `false`. Con `null`, un aviso dice «no verificado» y qué dato falta, salvo cloruros en C0.
- Avisos nuevos: C.5.4.1 si la a/c sale de la tabla y f'c es menor que 21 (falta llegar a f'c + 8.3) o mayor que 35 (no se admite sin mezclas de prueba), salvo hormigón simple; CR5.3.3 si hay mezclas de prueba y f'c > 35.

Las tablas nuevas van en `tablas.js` con su página. Sin los datos nuevos, ninguna dosificación cambia.

## 3. Pantalla

- Grupo «Cemento y durabilidad», que muestra solo lo que pide la exposición elegida: tipo, C3A y expansión con S1 a S3; agua marina con S1; adición en obra con S3; porcentajes de adiciones con F3; cloruros siempre que haya refuerzo, con la elección «Ensayo» o «Por componentes». Un dato oculto no entra al cálculo.
- Junto al tipo, una frase: la marca comercial o la clase resistente (por ejemplo IP-40) no prueba resistencia a sulfatos; hace falta la designación MS o HS, o el ensayo de expansión.
- Tabla de mezclas de prueba con filas que se agregan, se quitan y se pegan desde Excel, como las tablas que ya tiene la app de asfalto. Reutiliza ese componente.
- El aire requerido y su intervalo se ven junto al campo de aire medido.
- Los valores iniciales no cambian.

## 4. Entregables

- **Memoria.** En Verificaciones, las filas «Aire incorporado · C.4.4.1», «Cemento y sulfatos · C.4.3.1», «Adiciones · C.4.4.2» y «Cloruros · C.4.3.1», con lo calculado, el límite y «Cumple», «No cumple» o «No verificado». Tabla «Mezclas de prueba» con C.5.3.3.2. Desarrollo numérico del intervalo de aire, de los cloruros por componentes y de la interpolación en la curva propia.
- **Gráfica a/c–resistencia.** Con mezclas de prueba dibuja la curva del laboratorio con sus puntos y deja la de tabla a trazos para comparar. La leyenda dice cuál rige.
- **Mapas.** Siguen saliendo con los datos nuevos; fuera de la curva propia, celda vacía y una nota.
- **CSV.** Los cuatro controles y el origen de la a/c.
- Quita de las notas lo que ahora se verifica («Revise aparte cementantes y cloruros»).
- En `tools/memorias_mezclas.js`, los casos `hielo`, `sulfatos` y `aire-bajo`, como los pide el validador.
- Pruebas de lo nuevo, y actualiza las que fijan resultados que esta tarea cambia.
- Sigue `codex/ESTANDAR-ENTREGABLES.md`. Nada se solapa ni se quita.

## Fuera de alcance

Mezclas asfálticas, dosificar por separado cemento y adiciones, y `web/`.
