# 050 · Módulo nuevo «Sifón invertido» según Villón, cap. 8
Agente: codex
Archivos: apps/frava-canal/src/calc/sifon.js (nuevo), apps/frava-canal/test/sifon.test.js (nuevo), apps/frava-canal/src/draw/memoriaSifon.js (nuevo), apps/frava-canal/src/ui/pantallas/Sifon.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 049 (integrada).

Pruebas: `codex/tareas/050.pruebas.sh`

## Objetivo
Cuarta obra de Villón, en «Obras de arte»: el **sifón invertido** con barril circular.

Fuente: `codex/fuentes/villon-cap08-09-sifon-alcantarilla.md`. Lee la parte «CAPÍTULO 8» completa y, sobre todo,
las erratas de la §8.8. El capítulo tiene contradicciones; **las decisiones de abajo son obligatorias**. Documéntalas
en avisos y en la memoria.

## Decisiones sobre las erratas del libro
1. **Numeración:** se usa la de la fig. 8.2 y del procedimiento.
   - 1 = canal aguas abajo, con y1 = yn.
   - 2 = salida del muro.
   - 3 y 4 = extremos del barril.
   - 5 = entrada del muro.
   - 6 = canal aguas arriba.
   - El cálculo va de 1 hacia 6.
2. **Coeficientes de transición:**
   - Entrada: K_te = 0.10.
   - Salida: K_ts = 0.20 (p. 139).
   - La «Ke» de la p. 151 es una errata (§8.8-3).
3. **Pérdida en la salida del barril (hs):** Archer con exponente **1.919**, `hs = 0.0508·|v_barril − v2|^1.919`
   (p. 143).
   - El exponente 2 de la p. 149 se toma como errata (§8.8-4).
   - Se suma junto con hts, como en el procedimiento.
   - Aviso: «posible doble conteo (§8.8-5), conservador».
4. **Codos:** una pérdida por cada quiebre del barril.
   - `hcodos = 0.25·√(Δ/90°)·v²/2g` en cada uno.
   - Por defecto hay 2 quiebres.
   - Δ = atan(1/talud) con talud 2:1 (horizontal:vertical), Δ = 26.565°. Aviso: «el libro no precisa si se suma por
     quiebre ni el sentido de 2:1».
5. **Secciones 2 y 5:** rectangulares, de ancho t = D (p. 145, t = D).
   - Altura vertical de la abertura: d = D/cos Δ.
   - Ahogamiento = (y − d)/d·100.
   - Si da menos de 10 %, error. Por encima de 50 %, solo aviso (§8.8-7).
6. **Válvulas de limpieza:** h = 0 (p. 142).
7. **Rejilla:** opcional. h = K·vn²/2g, con K = 1.45 − 0.45·(An/Ag) − (An/Ag)² (p. 140).

## Cálculo (`src/calc/sifon.js`)
**Entradas:**
- Canal trapezoidal: Q, b, Z, n, S.
- Cotas de fondo: Z6 (aguas arriba), Z5 (entrada), Z2 (salida), Z1 (aguas abajo).
- Longitud del barril L.
- Talud del tramo inclinado.
- Número de quiebres.
- Velocidad supuesta: por defecto 2 m/s (p. 144).
- Ke de la tabla de la p. 140: por defecto 0.5, arista en ángulo recto.
- n del barril: por defecto 0.014, SELECCIONADO, «el libro no da valor».
- D, opcional.

**Pasos:**
1. **Canal:** yn, v, T con `tiranteNormal`. No reescribas Manning.
2. **Diámetro D:**
   - Teórico: √(4Q/(π·v)).
   - Se elige el **más cercano** (p. 145) de la lista comercial en pulgadas
     `[12, 14, 16, 18, 20, 24, 27, 30, 32, 36, 42, 48, 54, 60]` × 0.0254 m.
   - Con ese D se recalculan A y v.
   - Aviso si v queda fuera de 1.6–3 m/s (p. 136).
3. **Transiciones:**
   - Exterior: Le = (T − D)/(2·tg 22.5°). Reutiliza la función de `transiciones.js`.
   - Interior: Li = 1.5·D.
4. **Chequeo previo:**
   - ΔZ = Z6 − Z1.
   - hf = (v·n/(0.3969·D^(2/3)))²·L.
   - Si 1.25·hf ≥ ΔZ, aviso de que probablemente no alcanza (p. 146).
5. **Marcha de 1 a 6,** con bisección y raíz subcrítica en cada ecuación:
   - y2 por la ec. 8.1, con hts = 0.2·(v2² − v1²)/2g.
   - Ahogamiento a la salida.
   - Energía en 3: H3 = H2 + hs.
   - H4 = H3 + hf + hcodos.
   - H5 = H4 + he, con he = Ke·v²/2g.
   - y5 de Z5 + y5 + v5²/2g = H5.
   - Ahogamiento a la entrada.
   - y6 de Z6 + y6 + v6²/2g = H5 + 0.1·(v5² − v6²)/2g, con la sección trapezoidal.
   - Si hts o hte salen negativas, error (notas de las pp. 147 y 151).
6. **Resultado:**
   - hT = hte + he + hf + hcodos + hs + hts (+ rejilla).
   - Si hT > ΔZ, aviso: «aumentar D o el desnivel» (p. 152).
   - Remanso = y6 − yn.
7. **Recubrimiento sobre la clave del barril:** ≥ 1.0 m en laderas y ≥ 1.5 m bajo el cauce (p. 136).
   - Entradas: cota del terreno y del cauce.
   - Calcula la cota mínima del fondo del barril. Si el perfil dado no la cumple, aviso.
8. **Muros:**
   - Muros de cabeza y de transiciones: y + BL. Usa `bordoLibreUSBR` y el criterio del canal.
   - Devuelve `muros`.
   - El espesor del tubo y de los muros es estructural y queda fuera.

## Pantalla, menú y memoria
- **Menú:** en «Obras de arte», «Sifón invertido»: «Diseña sifones invertidos con barril circular».
- **Icono** de 48 dp y conexión en `App.js`.
- **Pantalla:** datos, resultados (D, v, Le, Li, y1 a y6, cada pérdida, hT frente a ΔZ, ahogamientos y muros) y
  botones.
- **Memoria:** `memoriaSifon.js`, con la estructura habitual y las decisiones sobre erratas en una sección propia.

## Lámina `SI-01`
- **Planta:** canal, transición de entrada (T → D), muro de entrada con compuerta y rejilla, barril, muro de salida,
  transición de salida, canal.
- **Perfil longitudinal** (fig. 8.2 y 8.3):
  - fondo con las cotas Z6, Z5, Z2 y Z1;
  - barril con tramos inclinados al talud dado y tramo horizontal;
  - registro y válvula de purga en el punto más bajo;
  - recubrimiento acotado;
  - línea de energía y superficie de agua;
  - cotas Σpérd. y ΔZ;
  - secciones 1 a 6 rotuladas.
- **Cortes:**
  - corte del canal (trapezoidal);
  - corte del barril, circular D, con el recubrimiento;
  - corte del muro de cabeza con la abertura d y el ahogamiento, con la **altura de muro acotada**.
- **Vista 3D** con la escena común y el giro de la tarea 042.
- **Presentación:**
  - grosores según ISO 128;
  - escalas H/V en el perfil;
  - el cajetín dice «Indicadas».

## Pruebas (`test/sifon.test.js`)
Usa el ejemplo de la p. 153, que no trae solución impresa. Los valores son referencia derivada de Claude, no del
libro.

Datos:
- Q = 1, b = 1, Z = 1, n = 0.025, S = 0.0005.
- Z6 = 81.30, Z5 = 80.80, Z2 = 80.10, Z1 = 80.60.
- L = 80, talud 2:1, 2 quiebres.
- Ke = 0.5, n_barril = 0.014, v supuesta = 2.

Valores esperados, con tolerancia de 2e-3 (relativa de 1 % en pérdidas):

| Magnitud | Valor |
|---|---|
| yn | 0.9282 |
| v1 | 0.5587 |
| T | 2.8565 |
| D | 0.8128 (32") |
| v | 1.9273 |
| Le | 2.4669 |
| Li | 1.2192 |
| hf | 0.48741 |
| y2 | 1.4099 |
| hts | 0.00458 |
| d | 0.90874 |
| ahogamiento a la salida | 55.15 % |
| hs | 0.05626 |
| hcodos (total) | 0.05143 |
| he | 0.09466 |
| y5 | 1.3991 |
| ahogamiento a la entrada | 53.96 % |
| y6 | 0.9247 |
| hte | 0.00233 |
| hT | 0.69667 |
| ΔZ | 0.70 |

Con estos valores, hT ≤ ΔZ y el sifón funciona.

Además:
- Con L = 200 m, hT > ΔZ y aparece el aviso.
- Con Z5 tal que el ahogamiento quede por debajo de 10 %, error.
- El menú incluye `sifon`.
- La lámina tiene planta, perfil, tres cortes, 3D y la cota de altura de muro.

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

Agrega a `validar_dxf.py` el caso `SifonVillon` y **mira el PNG**.

## Fuera de alcance
- Desarenador y vertedero de excedencias del sifón: solo se rotulan en planta como «opcional».
- Barril rectangular o cuadrado.
- Diseño estructural.
- No agregar dependencias.
