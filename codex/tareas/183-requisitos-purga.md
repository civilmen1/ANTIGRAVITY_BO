# 183 · Agua: cuatro requisitos de la NB 689 en purgas y ventosas
Agente: codex
Archivos: apps/frava-agua/src/, apps/frava-agua/test/
Pruebas: `codex/tareas/183.pruebas.sh`

Lee antes: `codex/lecturas/181-camaras-purga.md` (la fuente de cada punto), `apps/frava-agua/src/calc/camarasPurga.js`, `aduccion.js`, sus memorias (`src/draw/purga.js`, la de aducción) y `tools/validar_requisitos_purga.js`.

## 1. Desagüe con D = 100 mm

La aducción da 100 mm y la cámara 76.2 mm para la misma tubería. La norma no define el caso exacto. Usa en los dos el mismo criterio, D ≤ 100 mm conserva D, desde una sola función compartida, y dilo en la memoria como criterio del proyectista.

## 2. Recubrimiento en la cámara suelta

Avisa si es menor de 0.60 m, con la cita de NB 689, 6.5.1, p. 49. Es aviso, no error: la norma admite valores menores justificados y con protección.

## 3. Válvulas de corte

Cuando la cámara propone `distanciasCorte`:

- `empujeCorte` (kN), uno por válvula: `9.81 · (presionEstatica − desnivel del corte sobre el punto bajo) · π·D²/4`.
- Si alguno supera 20 kN, avisa que una válvula de compuerta necesita paso lateral con su propia válvula de cierre. Cita: Reglamento, 5.2.2 (14) b), p. 168.
- Indica que se prefieren los tramos ascendentes (5.2.2 (12), p. 168) y que en un tramo descendente se revise también el paso lateral (5.2.2 (14) a), p. 168).
- El empuje va en la memoria con su fórmula, su sustitución y su resultado.

## 4. Cambios de pendiente

El Reglamento de válvulas, 2.4.5.3 (1), p. 329, pide ventosas también en cambios de pendiente importantes, sin dar un valor. La app no decide por el proyectista: le muestra dónde mirar.

- `quiebres` en el resultado de la aducción: `{ x, cota, antes, despues }`, pendientes en % (positivas al subir), de los vértices interiores donde la tubería pasa a bajar más o a subir menos y que no son punto alto ni bajo ni extremo de una meseta con ventosa. Como máximo tres, de mayor a menor cambio. Vacío si no hay.
- Un solo aviso con las progresivas y la cita. Ninguna ventosa se agrega por esto.
- Los quiebres salen en la memoria de la aducción, en una tabla corta.

## Reglas

- Los resultados que ya existen no cambian, salvo el desagüe con D = 100 mm.
- Agrega pruebas de cada punto, con un caso que avisa y otro que no.

## Fuera de alcance

Las láminas y los DXF, las demás apps y `tools/`. No agregues dependencias.
