# 134 · FRAVA Columna: columnas de acero armadas y columnas de madera (motor, pantallas y memorias)
Agente: codex
Archivos: apps/frava-columna/ (salvo los tools/validar_*.py)
Depende de: 129 y anteriores de Columna (integradas).
Pruebas: `codex/tareas/134.pruebas.sh`

## Pedido del usuario

> «Columnas, tipos de secciones madera y acero, solo con perfiles armados, con material disponible en Bolivia.»

Las láminas y el DXF van en la tarea siguiente.

## Antes de escribir código

- **Fuente y alcance:** `codex/fuentes/columnas-acero-madera.md`.
- **Contrato:** `apps/frava-columna/tools/validar_columna_armada.py`, de Claude, **no se modifica**. Las funciones `acero` y `madera`
  definen datos, límites, valores por omisión y nombres de resultados; `MEMORIAS`, `CITAS` y `documentos`, las memorias. Si esta
  tarea y el validador no coinciden, manda el validador.
- Sigue los patrones de `apps/frava-columna/src` (`calc`, `ui/datos.js`, `ui/menu.js`, `ui/pantallas`, `draw/documentoColumna.js`).

## 1. Motor

- `src/calc/seccionArmada.js`: propiedades de las cuatro formas (el ángulo, por geometría exacta).
- `src/calc/compresionAcero.js`: E.3, E4-4, E.6 y la celosía. `src/calc/madera.js`: la columna de madera.
- `tools/casos_columna.js` acepta los tipos `acero-armada` y `madera`.
- **Avisos** de acero: pared esbelta (qué pared y su límite); ángulo de celosía menor que el recomendado (60° simple, 45° doble);
  más de 400 mm entre líneas con celosía simple; componente demasiado esbelto entre nudos (acercar nudos); Fy mayor que 250:
  pedir certificado de calidad. **De madera:** esbeltez mayor que el límite, apoyo que no alcanza, columna larga.
- **Notas** siempre: lo que dice la ficha en «No incluye», el carácter de anteproyecto de la APNB, la frase del espesor de las placas de
  asiento, el criterio de aplicar E.6 por cara y, en madera, que las cargas son de servicio y que el grupo lo asigna un ensayo o el manual.

## 2. App

- Nuevos grupos en el menú: «Hormigón» (los cuatro actuales), **«Acero»** y **«Madera»**.

| Id | Título | Descripción | Entregables |
|---|---|---|---|
| `acero-armada` | Columna de acero armada | Cuatro angulares, dos canales, cajón de planchas o I soldada, con su celosía | `['Memoria']` |
| `madera` | Columna de madera | Rectangular o circular, grupos A, B y C, con esfuerzos admisibles | `['Memoria']` |

- **Acero:** selector de forma con dibujo de la sección a escala. Al cambiar de forma solo se ven sus campos. Atajos de ángulo
  L100×100 en 6, 8, 10 y 12 mm (los del catálogo regional) y medida libre. En los canales, un texto claro: «Copie el área, las inercias y el
  centroide del catálogo de su proveedor». Calidad: A36 (250) y otra.
- **Madera:** apoyos por nombre con su K recomendado (tabla de la ficha) y K libre; grupo con sus esfuerzos a la vista.
- Si cambia un dato, el resultado anterior desaparece. Sin desbordes a 360 px. El ejemplo inicial de cada una es `ANG` y `MAD` del validador.
- Resultados: φPn o Nadm y relación, eje o modo que controla, cada verificación con «Cumple» o «No cumple», peso por metro y total.

## 3. Memorias

`tools/memorias_columna.js` agrega los nueve casos de `MEMORIAS` con los datos exactos. Secciones y cuadro de firmas de las demás memorias de Columna, con el
dibujo SVG de la sección acotada y, en las de celosía, la elevación de un tramo con paso, ángulo y barras. «No cumple» aparece solo si la columna no cumple.
La memoria nunca afirma que se cumple una norma boliviana.

## Fuera de alcance

- Flexión, soldaduras, pernos, placa base, elementos esbeltos y columnas de presillas. Los módulos de hormigón.
- `.github/`, `web/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/134.pruebas.sh` debe terminar con código 0.
