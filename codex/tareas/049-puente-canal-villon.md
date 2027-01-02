# 049 · Módulo nuevo «Puente canal» (acueducto) según Villón, cap. 7
Agente: codex
Archivos: apps/frava-canal/src/calc/puenteCanal.js (nuevo), apps/frava-canal/test/puenteCanal.test.js (nuevo), apps/frava-canal/src/draw/memoriaPuenteCanal.js (nuevo), apps/frava-canal/src/ui/pantallas/PuenteCanal.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 048 (integrada).

Pruebas: `codex/tareas/049.pruebas.sh`

## Objetivo
Tercera obra de Villón, en «Obras de arte»: **puente canal**, con un conducto rectangular elevado y transiciones de
entrada y salida.

Fuente: `codex/fuentes/villon-cap06-07-desarenador-puente-canal.md`. Lee la parte «CAPÍTULO 7» completa, incluidas las
erratas F-7.1 a F-7.7.

## Cálculo (`src/calc/puenteCanal.js`)
Exporta `calcularPuenteCanal(e)`.

**Entradas:**
- Canal trapezoidal: Q, b_canal, Z, S, n.
- Conducto rectangular:
  - n_conducto, por defecto 0.014 (concreto), marcado SELECCIONADO y «el libro no da valor».
  - Longitud L_conducto.
  - Ancho b, opcional.
- Tipo de transición: tabla 7.1, por defecto «línea recta» (Ke = 0.30, Ks = 0.50).
- Bordo libre del conducto: opcional; si no se da, `bordoLibreUSBR`.

**Pasos** (régimen subcrítico; control en la sección 4, de aguas abajo hacia aguas arriba, p. 125):
1. **Condición aguas abajo:** y4 = yn del canal, con `tiranteNormal` de `canal.js` (no lo reescribas).
   - v4 = vn.
   - T1 = espejo de agua del canal.
   - E4 = yn + vn²/2g.
2. **Ancho del conducto:** b_crítico = √(27·Q²/(8·E4³·g)) (ec. 7.3).
   - Si no se da b, se adopta b = redondeo hacia arriba a 0.05 m de b_crítico, más 0.10 m. Esto es SELECCIONADO: el
     libro solo dice «un b mayor» (F-7.5). Avísalo.
   - Si se da b < b_crítico, error.
3. **Transiciones:** L_t = (T1 − b)/(2·tg 22.5°), entrada = salida (pp. 127–128). Reutiliza la función de transición
   recta de `transiciones.js`.
4. **Curva de remanso,** resolviendo cada ecuación por bisección y quedándote con la raíz subcrítica:
   - **y3, ec. 7.4:** S·L_t + y3 + v3²/2g = y4 + v4²/2g + Ks·(v3²/2g − v4²/2g), con A3 = b·y3.
   - **y2, ec. 7.5:** S·L_conducto + y2 + v2²/2g = y3 + v3²/2g + S_E·L_conducto.
     - S_E = (v̄·n_c/R̄^(2/3))², con v̄ y R̄ promedio de las secciones 2 y 3.
     - ΔZ(2-3) = S·L_conducto, interpretación F-7.4; avísala.
   - **y1, ec. 7.6:** S·L_t + y1 + v1²/2g = y2 + v2²/2g + Ke·(v2²/2g − v1²/2g), con la sección trapezoidal del canal.
   - **Remanso:** h_remanso = y1 − y4.
     - Si supera el 10 % del bordo libre del canal, aviso (p. 127). Usa el BL del canal según el criterio existente.
   - **Froude:** si el número de Froude en el conducto es ≥ 1, error, porque el libro solo trata el caso subcrítico.
5. **Muros:**
   - Pared del conducto = max(y2, y3) + BL.
   - Muros de las transiciones = y1 + BL.
   - Devuelve `muros`.
   - **Las pilas y la estructura del puente no se calculan.** Aviso: «diseño estructural fuera del alcance (Villón,
     cap. 7)».
6. **Cotas:** fondo en las secciones 1, 2, 3 y 4, con la pendiente S en todos los tramos y cota de fondo en la sección
   1 como dato (por defecto 100.00).
7. Cada coeficiente lleva su fuente (Villón, cap. 7, página) y su estado.
   - **Tabla 7.1 y fig. 7.4:** no coinciden (F-7.2). Ofrece la tabla 7.1 y avisa.

## Pantalla, menú y memoria
- **Menú:** en «Obras de arte», «Puente canal»: «Diseña acueductos de sección rectangular con transiciones».
- **Icono:** 48 dp.
- **Conexión:** en `App.js`.
- **Pantalla:** resultados yn, b_crítico, b, L_t, y1, y2, y3, y4, remanso y muros.
- **Memoria:** `memoriaPuenteCanal.js`, con la estructura habitual.

## Lámina `PC-01`
- **Planta:** canal, transición de entrada, conducto de ancho b y largo L_conducto, transición de salida y canal.
  Rotula las secciones 1 a 4.
- **Perfil longitudinal:**
  - fondo con pendiente S;
  - superficie de agua y1 → y4, con el remanso visible;
  - corona de los muros;
  - el obstáculo, río o depresión, esquemático bajo el conducto, rotulado «esquema»;
  - pilas esquemáticas, con la nota «diseño estructural aparte».
- **Cortes:**
  - corte transversal del canal, trapezoidal;
  - corte del conducto, rectangular, con y, BL y **altura de pared acotada**.
- **Vista 3D** con la escena común y el giro de la tarea 042.
- **Presentación:**
  - grosores según ISO 128;
  - escalas de `ESCALAS`, con escalas horizontal y vertical en el perfil si hace falta;
  - cajetín «Indicadas».

## Pruebas (`test/puenteCanal.test.js`)
El ejemplo del libro (p. 132) no tiene solución y le faltan datos (F-7.1). La referencia es derivada, calculada por
Claude con las ecuaciones del libro; no es del libro.

**Datos:**
- Del libro: Q = 0.8, Z = 1.5, S = 0.0005, L_conducto = 25.
- Supuestos: b_canal = 1.0, n = 0.025, n_c = 0.014, b = 0.85, Ke = 0.30, Ks = 0.50.

**Valores esperados**, con tolerancia 2e-3:

| Magnitud | Valor |
|---|---|
| yn | 0.7444 |
| vn | 0.5077 |
| T1 | 3.2332 |
| E4 | 0.7576 |
| b_crítico | 0.7117 |
| L_t | 2.8768 |
| y3 | 0.7040 |
| y2 | 0.7499 |
| y1 | 0.8411 |
| h_remanso | 0.0967 |
| Froude en 3 | 0.509 |

**Además:**
- Sin b, se adopta 0.75 + 0.10 = 0.85.
- b = 0.5 da error.
- El menú incluye `puenteCanal`.
- La lámina tiene planta, perfil, dos cortes, 3D y la cota de altura de pared.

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

Agrega a `validar_dxf.py` el caso `PuenteCanalVillon` y **mira el PNG**.

## Fuera de alcance
- Diseño estructural del conducto y de las pilas.
- Régimen supercrítico.
- Secciones no rectangulares.
- No agregar dependencias.
