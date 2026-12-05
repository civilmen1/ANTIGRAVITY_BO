# 046 · Lámina de la galería filtrante a escala (escalas H/V en el perfil)
Agente: codex
Archivos: apps/frava-canal/src/draw/planos.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 045 (integrada).

Pruebas: `codex/tareas/046.pruebas.sh`

## Objetivo
La lámina de la galería salió de la tarea 045 marcada «S/E» (sin escala). Antes de esa tarea salía a «H 1:125 · V 1:50».

Una lámina de obra necesita escala verificable. Además, en el corte A-A del caso `TomaGaleriaCepis` las líneas de
clave del dren, fondo del dren y fondo de la zanja quedan encimadas, porque se dibujan 100 m de largo por unos 3 m de
profundidad con la misma escala.

## Qué implementar
1. **Corte A-A con escalas distintas.** Usa la escala horizontal y la vertical que ya existen en `ESCALAS`
   (`laminaA3.js`); no inventes escalas.
   - Elige la menor escala horizontal que haga entrar Ldis en su ventana.
   - Elige la escala vertical que haga entrar la profundidad del pozo más el fuste.
   - Rotula el corte como «Esc. H 1:x · V 1:y».
   - Separación mínima entre la clave del dren, su fondo y el fondo de la zanja: 1.5 mm en papel. Si a la escala
     elegida quedan más juntas, no separes las líneas: rotula cada una con su cota.
2. **Planta:** escala horizontal igual a la del corte A-A, con el ancho de la zanja exagerado.
   - Rotula «ancho exagerado».
3. **Corte B-B y detalles de cámara y pozo:** cada uno a su escala real (por ejemplo, 1:25 o 1:50 de `ESCALAS`).
   - Rotula la escala debajo del título.
   - El detalle del dren queda «sin escala» y se rotula así.
4. **Vista isométrica:** queda «sin escala», como en las demás obras.
5. **Cajetín:** escala «Indicadas».
6. No cambies cálculos.

## Pruebas
- `planos.test.js`:
  - Las vistas A-A, B-B, cámara y pozo de la galería llevan escala numérica.
  - El cajetín dice «Indicadas».
  - La planta dice «ancho exagerado».
- `validar_dxf.py`:
  - Los dos casos de galería pasan la auditoría y todas las vistas quedan dentro de sus ventanas.
  - Mira el PNG de `TomaGaleriaCepis`: las líneas del perfil deben distinguirse y ningún texto debe quedar encimado.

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
- Cálculos y la vista 3D.
- No agregar dependencias.
