# 044 · Galería filtrante: casos de acuífero y diseño de componentes según CEPIS/OPS 2002
Agente: codex
Archivos: apps/frava-canal/src/calc/tomas.js, apps/frava-canal/test/tomas.test.js, apps/frava-canal/src/draw/memoriaToma.js, apps/frava-canal/src/ui/herramientas.js
Depende de: 042 (integrada). Los planos y el 3D van en la tarea 045; aquí no se tocan.

Pruebas: `codex/tareas/044.pruebas.sh`

## Objetivo
El usuario pide «mejora y amplía el diseño de la galería».

Hoy `galeria()` en `tomas.js` solo calcula Dupuit de dos caras: `q = K·(H² − h²)/R`, `Q = q·L`.

Amplíala con los casos de acuífero y el diseño de componentes de:
- **M1**: OPS/CEPIS/02.61 – UNATSABAR, *Manual de diseño de galerías filtrantes*, Lima 2002.
- **M2**: OPS/CEPIS/03.78, *Guía de diseño para galerías filtrantes para pequeñas localidades*, 2003.

Fuente transcrita y verificada (léela entera antes de empezar): `codex/fuentes/galerias-filtrantes-cepis-2002.md`.
Cita las páginas de M1 y M2 en cada coeficiente. Fuera de lo que esta tarea indica explícitamente, no inventes
criterios: si algo no está en la fuente, devuelve un aviso.

## Qué implementar (`tomas.js`)

### 1. Caudal unitario según el caso (campo `caso`; por defecto `'dosCaras'`, para que no cambie nada de lo que ya existe)
Variables:
- kf = `K` (m/s); H; Hd = `h`, el nivel dinámico sobre el impermeable.
- s = abatimiento; r = radio del dren (D/2).
- i = gradiente; R = radio de influencia.
- D = distancia a la fuente de recarga; z = profundidad del dren bajo el lecho; a = tirante del cuerpo de agua.
- b = espesor bajo el dren; Dd = separación entre drenes.

| caso | Fórmula | Fuente |
|---|---|---|
| `dosCaras` | q = (H² − Hd²)·kf/R | M1 p. 22; M2 p. 6 (A1-2c) |
| `unaCara` | q = (H² − Hd²)·kf/(2R) | M1 p. 22; M2 p. 5 |
| `maximo` | q = H·kf·i | M1 p. 22 |
| `ribera` | q = (H² − Hd²)·kf/(2D) | M1 p. 24; M2 p. 6 |
| `superior` | q = π·kf·s / Ln{ [q·s/(π·kf)]^0.5 / (r·i) }, implícita, por punto fijo (tolerancia 1e-10, máx. 200 iteraciones; si no converge, error). Devuelve también R = [q·s/(π·kf)]^0.5 / i | M1 pp. 25–26, 65 |
| `superiorRibera` | q = π·kf·s / Ln(D/r) | M1 p. 27; M2 p. 8 |
| `hooghoudt` | Ver abajo; devuelve q' (m³/s por m²) y Q = q'·Dd·L | M1 p. 26; M2 p. 8 |
| `lecho` | b/z ≥ 10 (o b sin dato): gran espesor. Práctica q = 2π·kf·(z+a)/[4·Ln(1.1·z/r)] (**es la de diseño**). Teórica q = 2π·kf·(z+a)/Ln(2z/r), solo como dato | M1 p. 28; M2 p. 9 |
| `lecho` con b/z < 10 | Práctica q = 2π·kf·(z+a)/[4·Ln(1.1·z·(z+b)/(r·b))]; teórica con 2·z·(z+b)/(r·b) | M1 p. 28; M2 p. 10 |
| `moodyRibbens` | Forma simplificada: q = 2·kf·pd / { √A·e^(−B) − (2/π)·ln[e^C − e^(−C)] }, con A = 4·kf·t/(π·H·S), B = r²·S/(4·T·t), C = π·r/(2H), T = kf·H. t por defecto 1 s, pd por defecto z + a | M1 pp. 29–30, 67–68 |

**Hooghoudt:**
- Hd = H − s.
- Si Dd/Hd < 3.18, se usa Hd = Dd/3.18 (M1 p. 26).
- Fh = (Dd − Hd·√2)²/(8·Hd·Dd); Fr = Ln[Hd/(√2·r)]/π; d = Dd/[8·(Fh + Fr)].
- q' = (8·kf·d·s + 4·kf·s²)/Dd².

**Radio de influencia de Weber (opcional):**
- Si en `dosCaras` o `unaCara` no se da R y sí se dan `tEquilibrio` (s), `s` y `S`, entonces R = 3·√(kf·t·s/S)
  (M1 p. 24).
- Aviso: «Weber solo es válido si se conoce el tiempo de equilibrio».

**Comprobaciones de aplicabilidad** (avisos, no errores):
- `superior`: H/s ≤ 10. Aviso: «M1 p. 25 pide relación > 10; el propio Ej. 3 no la cumple».
- `lecho`: devuelve b/z.
- Siempre: «el caudal extraído por metro debe ser menor que el que suministra el acuífero» (M1 p. 22).

### 2. Longitud y caudal
- Con `Qdis`: `Lnecesaria = Qdis/q`. En `hooghoudt` es `Qdis/(q'·Dd)`.
- Con `Lgaleria`: `Q = q·L`.
- El largo de diseño `Ldis` es `Lgaleria` si se da; si no, `Lnecesaria`.
- `Qu = Q/Ldis` es el caudal por metro que entra al dren.

### 3. Conducto colector (`r.conducto`)
- Q del tramo final = Q total.
- Pendiente `S` (por defecto 0.002). Fuera de 0.001–0.005, aviso (M1 p. 43).
- n de Manning (por defecto 0.010, PVC; M2 §5.3c, p. 13).
- Elige el menor diámetro comercial de `[0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.60, 0.70, 0.80]` m que cumpla:
  - D ≥ `Dmin`. Por defecto 0.20 (M1 p. 41). El usuario puede elegir 0.15 (M2 p. 12); en ese caso, aviso de la
    discrepancia.
  - y/D ≤ 0.50, con el tirante normal circular. **Reutiliza `tiranteNormal({ seccion: 'circular', diametro, ... })`
    de `canal.js`; no reescribas la geometría circular.**
  - Si ninguno cumple, error.
- Devuelve D, y, y/D, V.
- Avisos de velocidad:
  - V < 0.60 m/s (M1 p. 43; M2 p. 12).
  - V > 0.90 m/s (M1) o V > 3.0 m/s (M2): avisa ambos criterios, citando cada fuente.

### 4. Orificios (`r.orificios`)
- A = Qu/(Ve·Cc), en m² por metro de dren.
  - Ve por defecto 0.03 m/s (M1 p. 43, recomendado). Rango M1: 2.5–10 cm/s; rango M2: 2.5–5 cm/s. Fuera de rango,
    aviso con las dos fuentes.
  - Cc = 0.55 (M1; M2).
- Porcentaje de área abierta = A/(π·D·1 m). Si pasa de 3 %, aviso: «M1 p. 44: normalmente basta ≈ 3 %; verificar la
  resistencia del tubo (−20 % con 3.2 % abierto)».
- Agujeros circulares de Ø 10 mm (modelo 4 de la fig. 9.2, M1 p. 45): `nPorMetro = ceil(A/(π·0.010²/4))`.
- Alternativa: ranuras de 5 mm de ancho y 40 mm de largo (modelo 5): `nRanurasPorMetro`.
- `D85gravaMin = 2·abertura`; con agujeros de Ø 10 mm, 20 mm (USBR, citado en M1 p. 44).

### 5. Forro filtrante (`r.forro`)
- Las tres capas del cuadro 9.1 (M1 p. 46; M2 §5.4a), de exterior a interior:
  - Exterior: 0.5–2.0 / 1.5–4.0 mm, espesor mínimo 0.05 m.
  - Media: 2.0–2.5 / 4.0–15.0 mm, espesor mínimo 0.05 m.
  - Interior: 5.0–20.0 / 10.0–40.0 mm, espesor mínimo 0.10 m.
  - Espesor total mínimo: 0.20 m.
- Si se da `D85acuifero` (mm), devuelve `D15exteriorMax = 5·D85acuifero`.
  - Criterio: D15 del filtro / D85 del suelo **≤ 5** (USBR, *Design of Small Dams*, criterio de Terzaghi; coincide
    con el texto de M1 p. 44).
  - Aviso: «la fórmula impresa en M1/M2/G3 dice ≥ 5; se adopta ≤ 5 según el texto y USBR».
- Aviso: «la fig. 9.3 dibuja 0.15 m por capa; los espesores del cuadro son mínimos».

### 6. Zanja, sello y niveles (`r.zanja`)
- Entrada `NEestiaje`: profundidad del nivel freático de estiaje bajo el terreno, en m.
  - Clave del dren en el inicio = NEestiaje + 0.30, porque la carga mínima sobre el dren es 0.30 m (M2 §5.3f;
    M1 §9.6).
  - Fondo del dren en el inicio = clave + D.
  - Fondo de la zanja en el inicio = fondo del dren + espesor del forro bajo el tubo (0.20 m).
  - Fondo de la zanja en el final = fondo en el inicio + S·Ldis.
- Si la profundidad de la zanja supera 6 m, aviso (M1 §6.3.1b).
- Ancho mínimo de la zanja según M2 §5.2a: 150→0.50, 200→0.50, 300→0.60, 400→0.80, 500→0.90, 700→1.30, 800→1.40 m.
  - Para diámetros intermedios usa el de la fila superior.
  - Para 600 mm la fuente imprime «120 mm» (errata). **No lo inventes:** exige `anchoZanja` del usuario y da error
    si falta.
  - El usuario puede dar un `anchoZanja` mayor que el mínimo; si da uno menor, error.
- Relleno hasta 0.30 m bajo el terreno.
- Sello de arcilla de 0.30 m.
- Geomembrana de ancho ≥ 2·anchoZanja, camellón ≥ 0.10 m (M1 §9.3; M2 §5.5).
- Avisos de ubicación:
  - Distancia mínima de 15 m a la fuente de contaminación (M1 p. 39; M2 §5.1c).
  - Orientación perpendicular al flujo subterráneo (M1 p. 40).

### 7. Cámaras y pozo colector (`r.camaras`, `r.pozo`)
- Separación (M1 p. 51): 50 m para D ≤ 0.20; 100 m para D > 0.20.
  - Aviso con el criterio de M2: máximo 100 m para 200 mm y 150 m hasta 600 mm.
  - Progresivas: 0 (inicial), luego cada separación, menor que Ldis.
  - Si Qdis < 0.003 m³/s, se permite un tapón al inicio en lugar de cámara (M2 §5.6). Devuelve `tapónInicial: true`.
- Cámara de inspección: 1.20 m (lado o diámetro), abertura de 0.60 m, fondo 0.60 m bajo el dren, fuste ≥ 0.50 m
  sobre el terreno (M2 §5.6).
  - Escalines de fierro galvanizado de Ø 15 mm y 0.25 m de ancho si la profundidad pasa de 1.50 m.
  - Profundidad de cada cámara = fondo de la zanja en su progresiva + 0.60 − forro.
  - Devuelve la profundidad de cada cámara.
- Pozo colector al final:
  - Fondo 0.60 m bajo la salida del dren (M1 §9.4).
  - Dimensión interior por defecto 1.20 m. Aviso: «M1 no da dimensiones del pozo: verificar con el equipo de
    bombeo».
  - Válvula para mantener ≥ 0.30 m de columna sobre el dren (M1 §9.6).
- **Muros:** se elimina el aviso «la galería filtrante no tiene muros». Se devuelve `muros` con la altura de pared
  de la cámara y la del pozo (profundidad + fuste 0.50 m). Estado SELECCIONADO; fuente M2 §5.6.

### 8. Conductividad hidráulica (función exportada `conductividadGaleria(e)`, opcional para el usuario)
Métodos:

| método | Fórmula | Fuente |
|---|---|---|
| `thiem` | kf = Q·ln(R/r)/[π·(H_lejano² − H_cercano²)] | M1 p. 33; usa la forma del ejemplo, ver errata 6 |
| `imagenes` | kf = Q·Ln(r'/r)/(2π·H·(H − Ha)) | M1 pp. 34–35 |
| `tuboAbierto` | kf = r·Ln[(ho + r/2)/(h1 + r/2)]/(2Δt) | M1 p. 36 |
| `kirkham` | kf = π·r²·Ln(h1/h2)/[A·(t2 − t1)]; A = −(0.0005r + 0.003)H² + (0.15r + 1.6)H + 6.5r + 5.4 (r y H en cm, en rango); fuera de rango, aproximación 1 | M1 p. 38 |
| `piloto` | kf = 2·Q·X/[L·(ha² − hd²)] | M1 p. 78 |

- Devuelve kf en m/s y en m/d.
- Cuadro 7.1 (M1 p. 31): devuelve la calificación del acuífero según kf en m/d.

## UI (`herramientas.js`)
- En la galería:
  - Selector «Tipo de captación» con los casos de §1. Muestra solo los campos del caso elegido.
  - Campos opcionales: S, n, Dmin (0.15 / 0.20), Ve, NEestiaje, anchoZanja, D85acuifero.
- Mantén los valores de ejemplo actuales para `dosCaras`.

## Memoria (`memoriaToma.js`, entrada `galeria`)
- Datos, método y resultados del caso elegido, con fórmulas y fuentes.
- Tabla de conducto, orificios, forro (3 capas), zanja, cámaras (progresiva y profundidad) y pozo.
- La sección «Fuentes» cita M1 y M2 con sus códigos.

## Pruebas (`test/tomas.test.js`): ejemplos resueltos de M1, anexo II, ya verificados
Usa tolerancia relativa de 0.5 % salvo que se indique otra.
- **Ej. 1** (L = 100, H = 8, kf = 0.0005, i = 0.106, Hd = 6, s = 2, S = 0.3, t = 86400 s):
  - `maximo`: q = 0.000424, Q = 0.0424.
  - R de Weber = 50.91.
  - `dosCaras`: Q = 0.02750.
  - `unaCara`: Q = 0.01375.
- **Ej. 2:** `ribera` con D = 25: Q = 0.0280.
- **Ej. 3:**
  - `superior` (H = 15, s = 2, r = 0.10, i = 0.112): q = 0.0007076, Q = 0.07076, R = 8.475.
  - `hooghoudt` (Dd = 10, s = 2, H = 15, r = 0.1, L = 50): Hd usado = 3.1447, d = 1.1263, q' = 0.00017010,
    Q = 0.08505.
- **Ej. 4:** `superiorRibera` con D = 20: q = 0.0005929.
- **Ej. 5** (z = 2, a = 0.2, r = 0.1, H = 25):
  - `lecho` práctica: q = 0.0005590.
  - teórica: 0.0018736.
  - `moodyRibbens` (S = 0.3, t = 1): q = 0.0007871.
- El Ej. 6 y el «racional 85,0 l/s» de la comparación **no** se usan: la fuente es inconsistente (§11).
- **Conductividad, anexo III:**
  - Ej. 1 `thiem`: 3.14e-5 m/s (2.71 m/d).
  - Ej. 2 `imagenes`: 2.92e-5 m/s.
  - Ej. 3 `tuboAbierto`: 7.54e-5 m/s.
  - Ej. 4 `kirkham` con A = 35.7 dado: 3.83e-5 m/s.
- **Compatibilidad:** el caso de prueba actual de la galería da los mismos q y Q que antes.
- **Componentes,** con Q = 0.02 m³/s, L = 100, S = 0.002, n = 0.010:
  - El diámetro elegido cumple y/D ≤ 0.5.
  - A = Qu/(0.03·0.55).
  - nPorMetro coincide con la fórmula.
  - Ancho de zanja de 0.50 m para Ø 200.
  - Cámaras en las progresivas 0 y 50 m.
  - Con Ø 600 y sin anchoZanja, error.
- Que la memoria cite «OPS/CEPIS/02.61» y «Cc = 0,55».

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
- Planos, perfil, cortes y 3D de la galería: tarea 045.
- No toques `planos.js` ni `vista3d.js`. Si el plano actual de la galería se rompe con los campos nuevos, solo
  asegura que siga dibujándose igual que antes.
- Ensayos con ábaco (fig. Anexo IV) y extrapolación gráfica 1/t.
- No agregar dependencias.
