# Viguetas pretensadas SOBOPRET (SOBOCE)

Consultado el 22-12-2026 en los PDF del fabricante:

- Marzo 2025: https://soboce.com/wp-content/uploads/2025/03/sobopret-ficha-tecnica-viguetas-y-complementos.pdf (p. 2 y 4)
- Diciembre 2025: https://soboce.com/wp-content/uploads/2025/12/ficha-tecnica-sobopret_2025_12.pdf (p. 2, 4, 21 y 23)

Las 24 filas son iguales en las dos fichas. La tabla completa está en `viguetas-sobopret.csv`, extraída del texto del
PDF (momentos en kg·m por metro de ancho de losa; el punto del original es separador de miles).

## Datos del fabricante

- Vigueta: base 110 mm, alma 54 mm, altura 114 mm; 17 kg/m; largo máximo 8,50 m; tolerancia ±5 mm en la sección y
  +30/−20 mm en el largo.
- Hormigón de más de 35 MPa a 28 días; alambre grafilado de más de 18 000 kg/cm² de rotura.
- Series VT10 a VT60: misma sección, distinto número y posición de alambres.
- Carpeta de compresión: 50 mm. Complemento de poliestireno de 330, 430 o 530 mm de ancho nominal.
- Pasos de 400, 500 y 600 mm (vigueta simple) y 510, 610 y 710 mm (vigueta doble).

## Lo que la ficha NO dice

1. **Cortante** por serie: no está tabulado.
2. Si el «momento de diseño» es resistente (con φ) o admisible en servicio. Criterio de la app: compararlo con el
   momento **mayorado** Mu. Si la tabla fuera de resistencia, es la comprobación correcta; si fuera admisible, queda
   del lado seguro.
3. Contraflecha, flecha, momento negativo, apuntalamiento, largo de apoyo y norma de cálculo de la tabla.
4. La resistencia del hormigón de la carpeta que se usó en la tabla.

## Errores de la ficha

- Instrucción de uso: «Asegúrate de que el momento elegido sea menor que el momento calculado para tu estructura».
  Está invertida. Lo correcto es M de tabla ≥ M de cálculo.
- Paso 710, H 170, VT50 = 2 206,60, menor que VT40 (2 802,80) de la misma fila. Igual en las dos fichas. La app **no usa**
  esa celda.

## Sobre el archivo `viguetas_pretensadas_bolivia.md` del usuario

En las 12 filas de complemento simple tiene columnas corridas: 27 celdas (VT40, VT50 y VT60) son mayores que las del
PDF, entre 5 % y 52 %. VT60 lleva los valores de la vigueta doble. **No se usa ese archivo como fuente de los momentos.**
Sus datos de Concretec y Preforte no traen momentos, por lo que no permiten dimensionar.

## Cortante: estimación propia

Como no hay dato del fabricante, se calcula el nervio como hormigón **sin pretensar** (cota inferior), con NSR-10
C.11.2.1.1, `Vc = 0,17·√f'c·bw·d`, f'c de la carpeta, `bw = paso − ancho del complemento` (70 mm en simple, 180 mm en
doble) y `d = 0,80·H` (C.11.3.1, no hay necesidad de tomarlo menor en elementos preesforzados). Donde no alcanza, se
pide macizar: quitar complementos junto al apoyo, con lo que el ancho resistente pasa a ser el paso completo.
