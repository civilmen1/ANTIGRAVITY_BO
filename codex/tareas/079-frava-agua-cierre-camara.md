# 079 · FRAVA Agua: cierre — tubería de salida en el corte A-A de la cámara de inspección
Agente: codex
Archivos: apps/frava-agua/src/draw/laminaCamara.js, apps/frava-agua/test/laminaCamara.test.js
Depende de: 078 (integrada).

Pruebas: `codex/tareas/079.pruebas.sh`

## Corrección de la 078 encontrada por Claude al revisar

En `tools/salida/camara_con_caida_CI-01.png` y `camara_sin_caida_CI-01.png`, el corte A-A tiene el muro derecho
cortado a unos 2/3 de la altura y sin cerrar hasta la losa de fondo. Además, la tubería de salida no está dibujada: solo aparece el rótulo «Salida Ø 300 mm».

1. **Muro derecho completo.** Desde la losa de fondo hasta el cono, con el mismo espesor y sombreado que el izquierdo.
   - Solo se interrumpe en el hueco de la tubería de salida.
   - El hueco va a la cota de fondo de la salida (`salida.fondoA` del tramo que sale) y mide el diámetro exterior esquemático (D + 2·0,02 m).
2. **Tubería de salida.**
   - Dibújala como en la entrada: dos líneas paralelas (clave y fondo) desde el interior de la cámara hasta 0,8 m fuera del muro.
   - El rótulo «Salida Ø … mm» va junto a ella.
3. **Canaleta de fondo.**
   - En el corte A-A, una media caña desde la entrada (o el pie de la caída) hasta la salida, a la cota de fondo.
   - En el corte B-B, el semicírculo de la canaleta (NB 688:2007, 2.5.8).
4. **Pruebas** (`test/laminaCamara.test.js`):
   - el muro derecho del corte A-A cubre la altura total menos el hueco de la salida;
   - existe la polilínea de la tubería de salida a la cota del fondo de salida, con tolerancia de 1 mm en papel;
   - en los dos casos, con y sin caída, ningún rótulo se superpone con otro (caja estimada de la 074).

No cambies cálculos ni otras láminas.

## Fuera de alcance

Todo lo demás. Agregar dependencias.
