# 052 · Pulido de láminas: galería, transiciones, desarenador, puente canal y sifón
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 051 (integrada).

Pruebas: `codex/tareas/052.pruebas.sh`

## Objetivo
Claude revisó los PNG de `tools/validar_dxf.py` de las tareas 045 a 050 y encontró defectos de presentación. Esta
tarea los corrige.

**No cambies cálculos.** Corrige cada defecto en la función común que lo produce; no agregues parches por obra.

## Defectos
1. **Corte trapezoidal del canal con un rectángulo de más bajo el fondo.**
   - Se ve en el corte B-B del puente canal (`PuenteCanalVillon`) y en el corte B-B del sifón (`SifonVillon`).
   - Aparece un rectángulo pequeño bajo la solera, como un dentellón sin rótulo.
   - Busca la función de corte trapezoidal compartida y quítalo.
   - Si es un elemento intencional, rotúlalo con su nombre y sus medidas.
2. **Perfil del puente canal: la «corona de muro» tiene rótulo pero no se ve la línea.**
   - Dibuja la corona de muro con trazo continuo de 0.35 mm a lo largo de transiciones y conducto.
3. **Transiciones (`TransicionVillon`):**
   - El cajetín dice «1:75» y las vistas tienen escalas distintas: debe decir «Indicadas».
   - Los cortes B-B, C-C y D-D están a 1:250 y quedan diminutos. Usa la mayor escala de `ESCALAS` que entre en su
     ventana, como mínimo 1:50 para secciones de menos de 10 m de ancho.
   - El perfil A-A no tiene rótulos de «Fondo» ni de «Lámina de agua»: agrégalos.
   - Las plantas no tienen líneas de corte: agrégalas.
4. **Galería (`TomaGaleriaCepis`):**
   - La planta ya no dibuja las cámaras de inspección ni el pozo colector en sus progresivas, ni el rótulo
     «Distancia ≥ 15 m a fuentes de contaminación». Restitúyelos con la escala horizontal de la planta.
   - Los cortes B-B, de cámara y de pozo quedan pequeños: usa la mayor escala que entre en su ventana.
5. **Sifón (`SifonVillon`):**
   - En el corte B-B «Canal» se acota BL = 1.31 m sobre y = 0.93 m. Esa altura es la del muro de transición, que
     contiene y2 = 1.41.
   - Rotula el corte como «Corte B-B · Transición de salida» y acota y2.
   - Otra opción: dibuja el canal con su propio BL según el criterio de canal y la transición aparte.
   - Elige una de las dos, sin mezclar.
6. **Desarenador (`DesarenadorVillon`):** sin cambios de dibujo. Verifica solo que no haya textos encimados.

## Pruebas (`planos.test.js`)
- Ningún corte trapezoidal tiene entidades bajo la cota de la solera, salvo las rotuladas.
- La lámina TR-01 tiene escala «Indicadas», líneas de corte en planta y rótulos «Fondo» y «Lámina de agua».
- La lámina de la galería tiene en planta un texto por cada cámara, el del pozo y el de «≥ 15 m».
- El perfil del puente canal tiene una polilínea de corona de muro.

## Revisión visual
Corre `python3 tools/validar_dxf.py` y **mira** los PNG de `TransicionVillon`, `TomaGaleriaCepis`,
`PuenteCanalVillon`, `SifonVillon`, `DesarenadorVillon` y `AlcantarillaVillon`.

En el mensaje final, describe qué viste en cada uno.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
python3 tools/validar_dxf.py
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- Cálculos.
- La vista 3D.
- No agregar dependencias.
