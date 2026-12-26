# 153 · Cada texto en su cota (láminas de Canal)
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/
Depende de: 152 (sin integrar).
Pruebas: `codex/tareas/153.pruebas.sh`

## Problema

La 152 está casi lista, pero al mover rótulos algunos quedaron en la cota de otra medida. Lee `codex/revisiones/152.md`. Es una vuelta corta: no recompongas las láminas.

Parte de tu trabajo anterior, sin tocar los validadores:

`git fetch origin codex/152-laminas-canal-segunda-vuelta && git checkout FETCH_HEAD -- apps/frava-canal/src apps/frava-canal/test apps/frava-agua/src apps/frava-agua/test apps/frava-vial/src apps/frava-vial/test`

## Contrato

- El de la 152: ningún valor desaparece, PDF y DXF iguales, cálculo y validadores sin cambios.
- No cambian las escalas ni el reparto de vistas, salvo que una cota no quepa.

## Qué hacer

1. **Rápida, corte A–A**: «LIII = 4.063 m» en la cota de la poza; «L = 15.761 m» sola en la suya; «h3 = 0.339 m» en la cota vertical de los dados; «h4», en la del umbral; «0.8·y₂», en la horizontal que mide; «Muro claro = 0.997 m», en la cota vertical del pie. Si dos no caben, usa niveles distintos de línea o una directriz.
2. El valor de «b» va en su línea de cota, debajo de la sección, nunca dentro del agua con la línea vacía: toma lateral C–C, tirolesa C–C, caída B–B y C–C. Si falta altura, baja la escala un paso.
3. Desarenador, detalle de compuerta: nivel de agua azul a todo el ancho del detalle, con «N.A.», separado de la línea auxiliar de la cota.
4. Toma lateral A–A: «d₂ = 4.270 m» sin cruzar el muro.
5. Orificio: «Flujo» junto a su flecha, sin directriz.
6. Creager C–C: separa «h = 1.000 m» de su cota. Cresta ancha: «yc» fuera del agua, y directriz de «Radio de nariz» hasta la nariz sin pasar por el texto.
7. Vertedero lateral: «Q₁» y «Q₂» junto a sus flechas y una sola cota del ancho.
8. **Prueba** en `test/laminasA3.test.js`, para las 24 láminas: cada cota guarda qué texto le corresponde, y ese texto queda más cerca de su línea que de cualquier otra cota paralela. Comprueba además que la longitud dibujada de la cota, por su escala, sea el valor escrito, salvo en vistas abreviadas, exageradas o sin escala.

## Fuera de alcance

Memorias, cálculos, pantallas, otras apps, `web/`, `.github/`, `tools/validar_*.py` y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/153.pruebas.sh` debe terminar con código 0; pega su salida. Después abre los 12 PDF y los PNG de `apps/frava-canal/tools/salida/` y lee cada cota contra el cuadro de datos.
