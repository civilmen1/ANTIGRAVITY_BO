# 078 · FRAVA Agua: captación de vertiente (ladera y fondo) y toma de río (NB 689 y Reglamento de obras de captación)
Agente: codex
Archivos: apps/frava-agua/src/calc/captacion.js (nuevo), apps/frava-agua/src/draw/memoriaCaptacion.js (nuevo), apps/frava-agua/src/draw/planosCaptacion.js (nuevo), apps/frava-agua/src/draw/vista3dCaptacion.js (nuevo), apps/frava-agua/src/ui/pantallas/Captacion.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/captacion.test.js (nuevo), apps/frava-agua/test/planosCaptacion.test.js (nuevo), apps/frava-agua/src/calc/pluvial.js, apps/frava-agua/src/draw/laminaColector.js, apps/frava-agua/src/draw/laminaCamara.js, apps/frava-agua/src/draw/esquemasPluvial.js, apps/frava-agua/src/ui/pantallas/Pluvial.js, apps/frava-agua/test/pluvial.test.js, apps/frava-agua/test/laminaCamara.test.js
Depende de: 077 (integrada).

Pruebas: `codex/tareas/078.pruebas.sh`

## 0. Correcciones de la 077 encontradas por Claude al revisar (hazlas primero)

Revisé las láminas renderizadas.
- Ya son correctas: el perfil del colector sanitario (guitarra alineada con las cámaras, líneas de referencia verticales, eje de cotas y grilla), la lámina CI-01 y los sumideros.
- Falta lo siguiente:

1. **Tirante del colector pluvial sin límite** (`calc/pluvial.js`, `dimensionarPluvial` y la elección de diámetro).
   - En `colector_pluvial_DP-01` los tramos B–C y C–D quedan con D = 200 mm, y/D = 0,781 y 0,938. Esto es la capacidad máxima de la sección: cualquier exceso la pone a presión.
   - Además, el motor aumenta la pendiente (33,36 ‰ contra 20 ‰ del terreno; la cámara D queda a 1,87 m) en vez de aumentar el diámetro.
   - La NB 688:2007, 4.5.7, solo exige que los conductos circulares funcionen como conductos libres; no fija un y/D.
   - Corrección:
     - Agrega el dato `yDmax`, por defecto 0,85 y editable entre 0,50 y 0,90.
     - Rotúlalo en la memoria y la trazabilidad como «criterio adoptado por la app; NB 688:2007, 4.5.7 exige flujo libre sin fijar y/D», con estado «SELECCIONADO».
     - La capacidad se evalúa en y = yDmax·D, no en el pico 0,938·D.
   - Elección de diámetro:
     - Para cada tramo, prueba los diámetros comerciales de menor a mayor con S = max(Smín, pendiente del terreno). Adopta el primero que cumpla capacidad con y/D ≤ yDmax, τ ≥ 1,5 Pa y v ≤ 5 m/s.
     - Solo si ningún diámetro de la lista cumple con la pendiente del terreno, usa el procedimiento actual de aumentar la pendiente, y avisa.
     - El diámetro no disminuye aguas abajo.
   - Prueba (`pluvial.test.js`), con el caso `colector_pluvial` de `tools/casos_agua.js`:
     - todos los tramos tienen y/D ≤ 0,85;
     - B–C y C–D quedan con D > 200 mm;
     - la profundidad de D baja respecto de 1,87 m;
     - ningún tramo con terreno suficiente tiene S mayor que la del terreno.
2. **Cajetín de la lámina pluvial**: dice «SISTEMA DE ALCANTARILLADO SANITARIO». `laminaColector.js` debe recibir el proyecto y el título según la obra.
   - Para pluvial: «Sistema de drenaje pluvial» y «PERFIL LONGITUDINAL DEL COLECTOR PLUVIAL».
   - Agrega `PROYECTO_PLUVIAL` en `documentoAgua.js` y úsalo también en la memoria pluvial y los sumideros.
3. **Cortes de la lámina CI-01** (`laminaCamara.js`):
   - Muros con espesor esquemático: 0,20 m, rellenos con el sombreado de las láminas de la CRP.
   - Losa de fondo, cono o losa reductora y tapa.
   - En el corte A-A, cotas de terreno, fondo, entrada y salida en m, con línea de cota.
   - Rótulos «Entrada Ø … mm» y «Salida Ø … mm» junto a cada tubo, no en la parte superior.
   - Escala 1:50 o la que llene el cuadrante sin salirse.
   - Prueba (`laminaCamara.test.js`): el SVG contiene las cuatro cotas del corte A-A con los valores de `calcularSanitario`.
4. **Sumidero** (`esquemasPluvial.js`):
   - Planta a una escala que ocupe al menos el 50 % del cuadrante.
   - En el corte A-A, la reja o la ventana dibujada.
   - En el corte B-B, la cota de la conexión.

## Contexto y fuentes

- Esta obra completa el sistema por gravedad: captación → aducción → tanque → red. Va primera en el grupo «Agua potable» del menú.
- Fuente: `codex/fuentes/saneamiento-agua-alcantarillado.md`.
  - §2.5: NB 689, 5.4.4.
  - §2.5.1: Reglamento técnico de diseño de obras de captación, vol. 1, verificado en el texto oficial.
- **Rótulo** en pantalla, memoria y lámina: «NB 689:2004 y Reglamento de obras de captación (2004)».
- El reglamento no da fórmulas para la cámara de vertiente. Los criterios de Agüero Pittman (1997) son una referencia regional, no norma boliviana:
  - en la memoria cada uno lleva la cita «Agüero Pittman, 1997, cap. 4 · referencia, no norma boliviana»;
  - en la trazabilidad su estado es «REFERENCIA».
- **Reutiliza; no copies:**
  - de canal: `frava-canal/src/calc/tomas.js` (`calcularToma`, tipos `lateral` y `tirolesa`), `src/draw/planos.js` (`svgPlantaToma`, `laminaTomaHtml`, `dxfToma`) y `src/draw/vista3d.js` (`vista3dToma`);
  - de agua: `src/calc/colector.js` (`manning`), `src/draw/planosAgua.js` (formato de la lámina CRP), `src/draw/documentoAgua.js` y `src/ui/variablesDiseno.js`.
- El caudal de diseño se precarga desde Población:
  - Qmáx.d si hay tanque o planta;
  - Qmáx.h si no los hay (Reg. 3.4 y 2.4.1). Es un interruptor «Hay tanque o planta», activado por defecto.

## 1. Vertiente (`calcularVertiente` en `calc/captacion.js`, puro)

**Entradas** (unidades SI en la interfaz):

| Entrada | Valor / por defecto |
|---|---|
| `tipo` | 'ladera' o 'fondo' |
| `Qdis` | L/s |
| `QminFuente` | aforo de estiaje, L/s |
| `QmaxFuente` | L/s |
| `Dc` | diámetro de salida, mm; lista comercial 38,1 · 50,8 · 63,5 · 76,2 · 101,6 · 152,4 |
| `dCriba` | orificio de la criba, mm; 5 |
| `E` | borde libre, m; 0,30 |
| `Srebose` | pendiente del rebose, %; 2 |
| `nRebose` | Manning; 0,010 |
| `dPantalla` | orificio de la pantalla, solo ladera, mm; 50,8 |
| `cSol` | opcional, kg/m³ |
| `tSol` | opcional, días ≤ 30 |
| `rhoSol` | opcional, kg/m³; 2 000 |

**Errores:**

- datos no positivos;
- `Qdis > QminFuente` («la vertiente no cubre el caudal de diseño en estiaje»);
- `QmaxFuente < QminFuente`;
- `dCriba` fuera de 2–5 mm (Reg. 3.5.2 5b);
- `tSol > 30`.

**Cálculos:**

1. **Salida:**
   - Ac = π·Dc²/4 y v = Qdis/Ac.
   - Aviso si v > 0,60 m/s (Agüero): sugiere el Dc siguiente.
2. **Altura de agua sobre la salida:** H = max(0,30; 1,56·v²/(2g)) (Agüero).
3. **Altura total:**
   - Ht = A + B + H + D + E, con A = 0,10 (sedimentos y salida ≥ 0,10 m sobre el fondo, Reg. 3.5.2 5b), B = Dc, D = 0,03 (Agüero).
   - Se adopta redondeada hacia arriba a 0,05 m.
4. **Criba (canastilla):**
   - Dcan = 2·Dc, al comercial igual o mayor.
   - Lcan entre 3·Dc y 6·Dc; se adopta 6·Dc redondeado a 0,05 m.
   - Área total de orificios ≥ 2·Ac. La NB no da el múltiplo para vertientes; se toma por analogía con la tubería-filtro del Reg. 2.5.2 (2) y se cita así.
   - N.º de orificios = ceil(2·Ac / (π·dCriba²/4)).
   - Verifica que el área de orificios ≤ 50 % de π·Dcan·Lcan; si no, aviso.
5. **Pantalla, solo ladera** (Agüero):
   - A = QmaxFuente/(Cd·v2), con Cd = 0,8 y v2 = 0,60.
   - n = ceil(A/a) + 1, con a = π·dPantalla²/4.
   - Ancho b = dPantalla·(12 + n + 3·(n − 1)).
6. **Planta interior:**
   - Lado = max(0,60; b en ladera), a 0,05 m. 0,60 es la tapa sanitaria del Reg. 3.5.2 5g.
   - Tapa 0,60 × 0,60.
7. **Rebose:**
   - El menor diámetro comercial que con `manning` de `colector.js` (n = nRebose, S = Srebose) lleva QmaxFuente con y/D ≤ 0,75 (Reg. 3.5.2 5c: evacuar el caudal máximo de la vertiente).
   - Error si ninguno alcanza.
8. **Limpieza:**
   - max(diámetro comercial siguiente a Dc; rebose) (Reg. 3.5.2 5e).
   - Piso al 1,50 %.
9. **Sedimentos (opcional):** si hay `cSol` y `tSol`, Vs = cSol·tSol·86 400·Qdis/1 000/rhoSol, en m³ (Reg. 2.5.5). Si Vs supera el volumen de la franja A = 0,10 m, aviso.
10. **Notas fijas:**
    - lista de dispositivos del Reg. 3.5.2 (4): cámara hermética, criba, rebose, válvula, limpieza, ventilación con malla, zanja de coronamiento y cerco;
    - revestimiento impermeabilizante ≥ 2 cm (3.5.2 10);
    - «Diseño estructural no incluido».

**Caso de prueba A, ladera** (calculado a mano; tolerancia 0,5 %):

- Datos: Qdis = 1,5; QminFuente = 2,0; QmaxFuente = 3,0; Dc = 50,8; dCriba = 5; E = 0,30.
- Salida y alturas: v = 0,7401 m/s, con aviso v > 0,60; H = 0,30; Ht = 0,7808; Ht adoptada 0,80.
- Criba: Dcan = 101,6; Lcan = 0,30; orificios 207.
- Pantalla: A = 0,00625 m²; n = 5; b = 1,4732; lado interior 1,50.
- Rebose 76,2 mm. Con D = 63,5, la capacidad a y/D = 0,75 es 2,58 L/s < 3.
- Limpieza 76,2 mm.

**Caso B, fondo:** mismos datos y `tipo` 'fondo'. No hay pantalla y el lado interior es 0,60.

**Caso C:** Qdis = 2,5 con QminFuente = 2,0 da error.

## 2. Toma de río (`calcularTomaRio` en `calc/captacion.js`)

Envuelve `calcularToma` de canal con `tipo` 'lateral' o 'tirolesa'. Pasa los datos tal cual y agrega las verificaciones del Reglamento.

**Entradas propias:**

| Entrada | Valor / por defecto |
|---|---|
| `QminRio` | caudal mínimo diario del río para Tr ≥ 5 años, L/s; **obligatorio** |
| `TrCrecida` | años; 20 |
| `c` | 2,0; rango 1,5–2,0 |
| `forma` | 'rectangular' 0,82 · 'circular' 0,90 · 'parabolica' 0,98 |
| `va` | 0,80; rango 0,60–1,00 |
| `sGruesa` | espaciamiento de la reja gruesa, m; 0,020; rango 0,020–0,025 |
| `tBarra` | m; 0,0127 |
| `lBarra` | m; 0,40 |

**Verificaciones:**

1. Qcaptado ≥ Qmáx.d con tanque o Qmáx.h sin él (2.4.1 1). Si no, error.
2. **Límite ambiental:**
   - Si el promedio diario captado (Qmáx.d) es > 20 % de QminRio, aviso destacado: «supera el 20 % del caudal mínimo del río (Reg. 2.4.1 2; RMCH Ley 1333, art. 48): requiere justificación o convenio ante la Autoridad Competente».
   - No es error, porque el reglamento permite justificarlo.
3. **Reja según 2.5.1:**
   - Af = c·Q/(k·va).
   - Espacios m = ceil(Af/(sGruesa·lBarra)); barras n = m − 1; ancho W = m·sGruesa + n·tBarra.
   - As = n·tBarra·lBarra y At = W·lBarra.
   - **Rotula la ecuación como «reconstruida a partir de las variables del Reg. 2.5.1 (4); el PDF oficial no muestra la ecuación».**
   - Notas: segunda reja de 3–5 mm (sección efectiva del fabricante), separación ≥ 0,80 m con canal de limpieza, barras paralelas al flujo y reja vertical o a 45°–60° (2.5.1 5–8).
4. **Crecida:**
   - Aviso si `TrCrecida` < 20 para el vertedero (2.6.1 4).
   - Aviso si es < 10 para el diseño general (2.6.1 2).
5. **Nota de estabilidad:** «Verificar FS al vuelco ≥ 2,00 y al deslizamiento ≥ 1,50 (Reg. 2.6.1 7); diseño estructural no incluido».
6. Conserva las salidas, avisos y coeficientes de canal, incluido el aviso de cambio climático de canal. No agregues ningún factor climático nuevo.

**Caso D, reja** (tolerancia 0,5 %):

- Datos: Q = 20 L/s; c = 2,0; rectangular, k = 0,82; va = 0,80; s = 0,020; t = 0,0127; l = 0,40.
- Resultado: Af = 0,060976 m²; m = 8; n = 7; W = 0,2489 m; As = 0,03556 m²; At = 0,09956 m².

**Caso E:** Qmáx.d = 30 L/s con QminRio = 100 L/s da el aviso del 20 % y no da error.

## 3. Lámina, 3D y DXF

**Vertiente: lámina CV-01** (`planosCaptacion.js`, mismo formato que la CRP de `planosAgua.js`; reutiliza sus funciones).

- Vistas:
  - PLANTA: cámara, tapa 0,60 × 0,60 y, en ladera, la pantalla con sus n orificios y el afloramiento;
  - CORTE A-A longitudinal: afloramiento, pantalla, cámara, canastilla, salida a 0,10 m del fondo, rebose, limpieza al piso con pendiente 1,50 %, ventilación y niveles A, B, H, D, E acotados;
  - CORTE B-B transversal;
  - 3D (`vista3dCaptacion.js`, primitivas de `frava-canal/src/draw/vista3d.js`, con `opciones` de giro, elevación y zoom).
- Altura de muros rotulada en los cortes.
- Cuadro de datos: Qdis, Qmín y Qmáx de la fuente, Dc, criba, rebose, limpieza, Ht y lado.
- Notas con citas y el rótulo. Grosores ISO 128.
- DXF con las capas de las láminas de agua; `tools/casos_agua.js` agrega `vertiente_ladera_CV-01` y `vertiente_fondo_CV-01` para que `validar_dxf_agua.py` los audite.
- La lámina del caso A no puede tener textos superpuestos. Prueba en `planosCaptacion.test.js`, con la misma caja estimada que la 074 para rótulos:
  - contiene «PLANTA», «CORTE A-A», «CORTE B-B» y «3D»;
  - las cotas de Ht y del lado coinciden con el cálculo.

**Toma de río:**

- Usa `laminaTomaHtml`, `dxfToma`, `svgPlantaToma` y `vista3dToma` de canal con el resultado de `calcularToma`.
- En el texto que devuelven, reemplaza «FRAVA Canal» por «FRAVA Agua» y pon el proyecto por defecto «Sistema de agua potable», igual que `documentoAgua.js`.
- Añade a la memoria la tabla de la reja y las verificaciones del §2.

## 4. Memoria, pantalla y menú

- **Memoria** `memoriaCaptacion.js`, con `documentoAgua.js`: datos, fórmulas, resultados, verificaciones, observaciones, trazabilidad y firmas, con numeración 1, 2, 3… y sin «preliminar».
- **Pantalla `Captacion.js`:**
  - selector «Vertiente de ladera / Vertiente de fondo / Toma lateral / Toma tirolesa»;
  - datos precargados de Población;
  - `PanelDiseno` con 3D primero, después Planta y Corte;
  - botones de memoria y plano y DXF;
  - Optimizar con `optimizarDiseno` de canal. Solo mueve Dc, dPantalla y el diámetro de rebose dentro de la lista comercial; no toca los caudales de la fuente ni Qdis.
- **Menú:** obra `captacion`, «Captación», descripción «Vertientes de ladera y fondo, tomas lateral y tirolesa (NB 689 y Reglamento de captación)», grupo «Agua potable», **primera de la lista**, entregables `['Memoria', 'Plano A3', 'DXF', '3D']`. Ícono propio en `iconos.js`.

## 5. Pruebas

`captacion.test.js`:

- casos A a E;
- errores: `dCriba` = 6, `tSol` = 31 y QminRio ausente en la toma de río;
- la memoria contiene el rótulo y «REFERENCIA» en las filas de Agüero, y no contiene «preliminar» ni «FRAVA Canal».

`planosCaptacion.test.js` como en el §3. Todas las pruebas anteriores siguen pasando.

## Fuera de alcance

- Galería filtrante y bofedal.
- Presas de embalse.
- Estaciones de bombeo.
- Diseño estructural.
- Cambios en los motores de canal.
- Agregar dependencias.
