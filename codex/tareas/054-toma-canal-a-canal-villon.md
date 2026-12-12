# 054 · Módulo nuevo «Toma de canal a canal» (Villón, cap. 10, criterios USBR)
Agente: codex
Archivos: apps/frava-canal/src/calc/tomaCanal.js (nuevo), apps/frava-canal/test/tomaCanal.test.js (nuevo), apps/frava-canal/src/draw/memoriaTomaCanal.js (nuevo), apps/frava-canal/src/ui/pantallas/TomaCanal.js (nuevo), apps/frava-canal/src/calc/sifon.js (solo exportar DIAMETROS), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 053 (integrada).

Pruebas: `codex/tareas/054.pruebas.sh`

## Objetivo
Sexta obra de Villón en «Obras de arte»: la **toma lateral de canal a canal** (regulador de cabecera). Un canal
principal alimenta un canal lateral a través de:
- una caja de entrada;
- una compuerta;
- una tubería que atraviesa el bordo;
- una transición de salida.

Lleva cálculo, memoria, pantalla, lámina **TC-01**, DXF y vista 3D.

**Fuente:** `codex/fuentes/villon-revision-modulos-existentes.md` §4 (capítulo 10, pp. 169–182). Lee la §4 completa,
incluidas las anomalías de la §4.5.

**No toques** la toma lateral de río de Krochin (`tomas.js`). Es otra estructura y conserva su nombre.

**Reutiliza:**
- `tiranteNormal` de `canal.js` para los dos canales.
- `DIAMETROS` de `sifon.js`: expórtalo y no copies la lista.
- `bordoLibreUSBR` para la altura de muro.
- Las funciones de corte de canal y de transición de `planos.js`.
- `escenaDatos` y el giro de 100° de `vista3d.js`.
- `ESCALAS` y `laminaEscalasIndicadas` de la lámina.
- Para el módulo, la memoria y la pantalla, el patrón de `alcantarilla.js` / `memoriaAlcantarilla.js` / `Alcantarilla.js`.

## Decisiones sobre la fuente
- **Pérdida total (ec. 10.5):** Δh = (1 + Ke + 124.579·n²·L/D^1.333)·hv.
  - Usa la forma general, con Ke y n como datos.
  - Ke por defecto 0.50, arista en ángulo recto (tabla 10.1), SELECCIONADO.
  - n por defecto 0.015, SELECCIONADO (p. 176).
  - La memoria muestra también la forma 10.6, solo cuando n = 0.015 y Ke = 0.5.
- **Velocidad máxima en el conducto:** 1.07 m/s (USBR, p. 177), VERIFICADO.
- **Diámetro:** D = √(4A/π) con A = Q/vmáx. Se toma el menor de `DIAMETROS` que dé v ≤ vmáx, y se recalculan A, v y hv.
- **Sumergencia a la entrada:** dato `criterioSme`.
  - `'ec10_10'`: Sme = 1.78·hv + 0.0762. Es el valor por defecto, SELECCIONADO, porque es la ecuación que el libro
    aplica en el ejemplo (p. 179).
  - `'ec10_9'`: Sme = D.
  - La memoria muestra los dos valores y anota que el libro no dice cuál prefiere (§4.5).
- **Sumergencia a la salida:** Sms = 0.0762 m (3″), VERIFICADO.
- **Caja de entrada:** B = D + 0.305 m (ec. 10.11).
- **Carga sobre la caja:** h = (Q/(1.84·B))^(2/3) (ec. 10.12). La forma correcta es 1.84·B, según la imagen (§4.5).
- **Cotas (p. 180):**
  - SLAC = fondo del canal principal + y₁.
  - A = SLAC − h.
  - B = SLAC − Sme − D.
  - B′ = B + D.
  - C = B − 0.1016.
  - SLAL = SLAC − Δh.
  - D = SLAL − Sms − D.
  - E = SLAL − y₂.
  - **Nombres en el código:** `cotaA`, `cotaB`, `cotaB2`, `cotaC`, `cotaD`, `cotaE`. Así no chocan con el diámetro D
    ni con el ancho B.
- **Longitud de la salida:**
  - Hinds: L = (T₂ − D)/(2·tg 22.5°), con T₂ = espejo del canal lateral.
  - Mínimo 1.525 m (5′).
  - L = máx(Hinds, 1.525).
- **Talud de la salida:** pendiente = (cotaD − cotaE)/L, en valor absoluto. Si es más empinada que 4:1, error.
- **Longitud de la tubería:** dato L, por defecto 5 m (p. 171), SELECCIONADO.
- **Avisos:**
  - Si v supera vmáx con el mayor diámetro disponible, error.
  - Si cotaE < cotaD, avisa: «el fondo del lateral queda bajo la salida del tubo; revisar».
- **Altura de muro:**
  - Caja de entrada: H = SLAC − cotaC + BL. Usa el BL del canal principal con `bordoLibreUSBR`.
  - Transición de salida: y₂ + BL del lateral.
  - Las dos van en el cuadro de datos como «ALTURA DE MURO · DERIVADO».

## Valores de referencia (ejemplo de la p. 181, cálculo de Claude; referencia derivada, no del libro)
**Datos del ejemplo:**
- Principal: Q = 1, b = 0.80, S = 0.001, Z = 1, n = 0.025, fondo = 100.00.
- Lateral: Q = 0.200, b = 0.30, S = 0.001, Z = 1, n = 0.025.
- Tubería: L = 5 m, n = 0.015, Ke = 0.5.

**Valores esperados** (tolerancia 1e-3 absoluta en cotas, 1e-3 relativa en el resto):

| Magnitud | Valor |
|---|---|
| y₁ | 0.8406 |
| y₂ | 0.5098 |
| A requerida, D calculado | 0.1869, 0.4878 |
| 18″ | rechazado (v = 1.218 > 1.07) |
| D elegido | 20″ = 0.508 |
| v | 0.9868 |
| hv | 0.0496 |
| Δh | 0.0916 |
| Sme | 0.1645 |
| Sme por ec. 10.9 | 0.508 |
| Sms | 0.0762 |
| B | 0.813 |
| h | 0.2615 |
| SLAC | 100.8406 |
| cotaA | 100.5791 |
| cotaB | 100.1681 |
| cotaB2 | 100.6761 |
| cotaC | 100.0665 |
| SLAL | 100.749 |
| cotaD | 100.1648 |
| cotaE | 100.2392 |
| T₂ | 1.3196 |
| L salida | 1.525 (Hinds da 0.95) |

En este ejemplo cotaE > cotaD, así que no hay aviso.

## Lámina TC-01 (escalas «Indicadas»)
1. **Vista isométrica** con el giro de 100°: canal principal, caja, compuerta, tubo cruzando el bordo, transición
   y lateral.
2. **Planta:** los dos canales, la caja, la compuerta, el tubo, la transición de salida (22.5°) y las líneas de corte.
3. **Corte A-A, perfil por el eje del tubo:**
   - SLAC, SLAL, cotas A a E, Sme, Sms, h, Δh y la longitud L.
   - La altura de muro de la caja acotada.
4. **Corte B-B, caja de entrada:** ancho B, compuerta D×D y altura de muro.
5. **Corte C-C, canal lateral:** b, y₂, BL y altura de muro.
6. **Cuadro de datos hidráulicos.**

Grosores ISO 128, sin la palabra «preliminar». Agrega el caso `TomaCanalVillon` a `validar_dxf.py`.

## Menú
- id `tomaCanal`, título «Toma de canal a canal», grupo «Obras de arte».
- Entregables: Memoria, Plano A3, DXF y 3D.
- Icono nuevo.

## Pruebas
- `tomaCanal.test.js`:
  - Toda la tabla de referencia.
  - El rechazo de 18″.
  - El error por talud > 4:1.
  - El aviso de cotaE < cotaD.
  - Los dos criterios de Sme.
  - La forma 10.6 con n = 0.015 y Ke = 0.5.
- `planos.test.js`:
  - TC-01 tiene escala «Indicadas».
  - Están los cortes A-A, B-B y C-C.
  - Aparecen los textos de las cotas A a E y de la altura de muro.
- `menu.test.js`: la entrada nueva.

## Revisión visual
Corre `python3 tools/validar_dxf.py`, mira `caso_TomaCanalVillon.png` y describe lo que ves en el mensaje final.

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
- `tomas.js` (Krochin).
- La doble compuerta de medición.
- Cálculo estructural.
- No agregar dependencias.
