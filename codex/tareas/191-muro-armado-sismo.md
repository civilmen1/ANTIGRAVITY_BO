# 191 · Muro: combinaciones con sismo, gancho de la pantalla y planilla
Agente: codex
Archivos: apps/frava-muro/ (menos `tools/validar_*.py`), apps/frava-zapata/src/, apps/frava-zapata/test/
Pruebas: `codex/tareas/191.pruebas.sh`

Lee antes: `apps/frava-muro/src/` completo, `apps/frava-zapata/src/calc/{union,combinada,armado}.js`, `apps/frava-zapata/src/draw/{acerosZapata,memoriaUnion}.js`, `apps/frava-viga/src/calc/detalle.js`, `codex/ESTANDAR-ENTREGABLES.md` y los validadores `apps/frava-muro/tools/validar_{muro,memorias_muro,planos_muro}_v2.py`, que fijan nombres, unidades y resultados. No los modifiques. Si crees que uno tiene un error, dilo con el número que lo demuestra.

Fuente: NSR-10 Título C, leída por Claude. Páginas del PDF.

## 1. Qué falla hoy

Claude barrió muros que hoy dan «Cumple» en estabilidad y en armado. De 6618:

- 1981 quedan cortos de acero en la pantalla con sismo y 3790 en el talón. El armado no evalúa el sismo aunque la estabilidad sí lo hace.
- 1036 quedan cortos en el talón sin sismo, porque falta la combinación con 0.9D.
- 2186 separan las barras de la pantalla más de lo que admite el control de fisuración.
- 66 no tienen altura de zapata para el gancho de la pantalla. La app no lo revisa.

Además, en la lámina las barras de la puntera y del talón terminan en la cara de la pantalla, justo donde el momento es máximo, y las barras que se cruzan se dibujan en el mismo sitio.

## 2. Cálculo

Todo va en `src/calc/armado.js` o en un archivo nuevo junto a él. Reutiliza `incrementoSismico` y `prepararVoladizo` de Muro, `anclaje`, `doblez` y `raizFc` de Zapata y `desarrolloBase` de Viga. No copies fórmulas.

- **Combinaciones** (C.9.2.1, p. 134), en la lista `combinaciones`, con estos nombres y este orden:
  1. `1.2D + 1.6(H + L)`
  2. `1.2D + 1.6(H + L), q en el talón`: suma 1.6q sobre el talón. Solo si hay q y talón.
  3. `0.9D + 1.6(H + L)`
  4. Con `kh > 0`: `1.2D + 1.6H + 1.0L + 1.0E`
  5. Con `kh > 0`, q y talón: `1.2D + 1.6H + 1.0L + 1.0E, q en el talón`, con 1.0q.
  6. Con `kh > 0`: `0.9D + 1.6H + 1.0L + 1.0E`

  H es el empuje del suelo y L el de la sobrecarga. E es el incremento de Mononobe-Okabe más la inercia de los pesos, igual que en la estabilidad. En la pantalla, E es el incremento sobre su altura, aplicado a `puntoSismo·h`, más la inercia de la propia pantalla.
  Cada elemento toma el máximo de todas y dice cuál gobierna en `combinacionM` y `combinacionV`. Si la resultante sale de la base en alguna, el caso se rechaza y el mensaje la nombra.
- **Pantalla.**
  - Separación limitada también por `sFisuracion = mín(380·280/fs − 2.5·cc; 300·280/fs)`, con `fs = 2/3·fy` (C.10.6.4, p. 157). Si da menos de 10 mm, el caso se rechaza.
  - `AsJunta`: mínimo vertical en la junta (C.15.8.2.2, p. 304; C.14.3.2, p. 292), que se reparte en dos capas si el espesor pasa de 250 mm (C.14.3.4).
  - `frente`: la otra mitad, en la cara frontal, con el diámetro del refuerzo horizontal. `null` con una capa. Sirve para sostener las barras horizontales de esa cara.
  - `anclaje`: gancho de 90° en la zapata (C.12.5, pp. 234–235), apoyado sobre las dos parrillas de abajo. La pata va hacia la puntera; si no cabe, hacia el talón; si tampoco, no cumple. Da también el traslapo clase B (C.12.15, pp. 252–253).
- **Junta pantalla–zapata** (`junta`): cortante por fricción con μ = 0.6 (C.11.6, pp. 205–207; C.15.8.1.4, p. 304).
- **Zapata.** Las barras de la puntera y del talón corren de lado a lado de la base. Se revisa el anclaje a los dos lados de su sección crítica (C.15.6, p. 302). `'sin acero'` cuando el momento no pasa de `momentoSimple` (C.22.5.1, p. 424).
- **Temperatura:** se reparte en dos capas cuando el talón se arma arriba.
- `cumple` incluye todo lo anterior. Cada incumplimiento da un aviso con su cita que dice qué cambiar: más espesor de zapata, barra más delgada o puntera más larga.
- Quita las notas y avisos que dicen que no se evalúan el sismo, el anclaje ni los empalmes. Siguen fuera el dentellón, el empuje de agua y la fisuración de la zapata, y la nota lo dice.

**Corrección en Zapata.** `momentoSimple` debe usar `h − 0.05` m, porque la zapata se vacía contra el suelo (C.22.4.7, p. 423). Fue una omisión de la tarea 190, no tuya. Haz una sola función para Zapata y Muro, en `union.js`, y corrige la expresión y la cita en `memoriaUnion.js`.

## 3. Entregables

- **Pantalla de la app.** Pide `kh`, `kv`, `puntoSismo` e inercia del relleno como lo hace la de estabilidad, con los mismos valores iniciales. Con `kh = 0` los demás no aparecen. Muestra la combinación que gobierna, el anclaje, la cara frontal y la junta.
- **Memoria.** Tabla con todas las combinaciones y sus esfuerzos, desarrollo numérico de las que gobiernan y un control por cada verificación nueva, con cita y página. No escribas códigos de documentos de proyecto que no estén ya en las memorias.
- **Láminas, DXF y vista 3D.**
  - Barras de lado a lado, con sus ganchos; pata de la pantalla; cara frontal con pata hacia el talón.
  - Las barras en corte van por dentro de las que cruzan. El validador de láminas fija las posiciones.
  - Rótulos de las armaduras como hasta ahora, más «Cara frontal».
  - Texto con el traslapo «clase B» y su longitud.
  - Curvas con `perfilGancho` de `acerosZapata.js`.
- **Planilla por metro de muro**, en la lámina y como CSV, con botón de descarga como en Zapata. `tools/planos_muro.js` escribe `<id>-armado.csv` cuando todo el acero cabe. Las longitudes incluyen los ganchos y la nota dice que «incluyen su gancho» y que los traslapos no están contados.
- **Mapas de isovalores:** los que usan el armado se actualizan solos. No quites ninguno.
- Nada se solapa ni se quita. Sigue `codex/ESTANDAR-ENTREGABLES.md`.
- `metro.config.js`: comprueba que cubre todo lo que Muro importa.
- Agrega a `tools/memorias_muro.js` los casos que pide el validador. Actualiza las pruebas que fijan resultados que esta tarea cambia y deja `npm test` en 0 fallas en Muro y Zapata.

`web/` no se toca; Claude actualiza sus referencias.

## Fuera de alcance

Dentellón, empuje de agua, capacidad portante, contrafuertes, muros de sótano, gravedad, gaviones y taludes.
