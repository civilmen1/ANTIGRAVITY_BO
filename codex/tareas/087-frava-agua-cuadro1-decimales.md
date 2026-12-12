# 087 · FRAVA Agua: decimales del Cuadro 1 sanitario
Agente: codex
Archivos: apps/frava-agua/src/draw/memoriaSanitario.js, apps/frava-agua/test/memorias.test.js
Depende de: 086 (integrada).

Pruebas: `codex/tareas/087.pruebas.sh`

## Pedido del usuario

> «Redondear Cuadro 1.»

## Problema

La memoria sanitaria se imprime en A4 horizontal. Ahí las celdas de área y de qu del Cuadro 1 se parten en dos renglones, porque salen con demasiados decimales: `0,050000` y `19,40749012`.

## Cambio

En `memoriaSanitarioHtml`, solo en la presentación y sin tocar los valores calculados:

| Columna | Decimales |
|---|---|
| `A propia (ha)` y `A acum. (ha)` | 3 |
| `qu (L/s·ha)`, modo área | 4 |
| `qu (L/s·m)`, modo longitud | 6 |

- La fila «Caudal unitario doméstico» de la trazabilidad usa los mismos decimales que qu según el modo.
- Las demás columnas no cambian.

## Pruebas

- En `test/memorias.test.js`, comprueba que en los dos modos ninguna celda de esas columnas pasa del número de decimales indicado.
- `tools/validar_memorias.py` (de Claude, no lo modifiques) ya revisa estos decimales y tiene que terminar con `0 fallas`.

## Fuera de alcance

Motor de cálculo, otras memorias y exportaciones.
