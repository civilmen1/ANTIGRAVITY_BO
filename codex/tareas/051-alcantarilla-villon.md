# 051 · Módulo nuevo «Alcantarilla» (cruce de camino) según Villón, cap. 9 (criterios USBR)
Agente: codex
Archivos: apps/frava-canal/src/calc/alcantarilla.js (nuevo), apps/frava-canal/test/alcantarilla.test.js (nuevo), apps/frava-canal/src/draw/memoriaAlcantarilla.js (nuevo), apps/frava-canal/src/ui/pantallas/Alcantarilla.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/src/draw/planos.js, apps/frava-canal/src/draw/vista3d.js, apps/frava-canal/test/menu.test.js, apps/frava-canal/test/planos.test.js, apps/frava-canal/tools/validar_dxf.py
Depende de: 050 (integrada).

Pruebas: `codex/tareas/051.pruebas.sh`

## Objetivo
Quinta obra de Villón, en «Obras de arte»: **alcantarilla de tubo circular bajo un camino**, con el procedimiento
simplificado de las pp. 162–166 y los criterios USBR de las pp. 158–161.

Fuente: `codex/fuentes/villon-cap08-09-sifon-alcantarilla.md`. Lee la parte «CAPÍTULO 9» completa y las erratas de la
§9.9.

## Decisiones sobre la fuente
- **Tabla 9.1:** hay un hueco entre 0.112 y 0.123 m³/s en la columna de tierra (§9.9-2). Se trata como contiguo:
  0.113 pertenece a 18". Avisa.
- **v máxima con transición de concreto:** 1.52 m/s (tabla 9.1, paso 2).
- **Ec. 9.2:** usa la constante **0.0828 tal como está impresa** (§9.9-4). En la memoria, anota que 8/(π²g) da 0.0826.
- **Símbolos Z:** hay tres significados distintos (§9.9-6). Usa nombres distintos: `zCanal`, `zCamino` y
  `taludTransicion`.
- **Longitud de tubos del mercado:** dato `longitudTubo`, por defecto 1.0 m, SELECCIONADO («el libro no da valor»).
  L se redondea hacia arriba a un múltiplo de ese valor.
- **Si Cota F < Cota E** (§9.9-8): error, «el camino queda bajo la corona del canal; revisar cobertura».

## Cálculo (`src/calc/alcantarilla.js`), pasos 1 a 19 del libro
**Entradas:**
- Canal: Q, b, zCanal, n, S.
- H: profundidad del canal con bordo libre. Si no se da, H = y + BL con el criterio de canal existente.
- Cota A.
- Tipo de transición: `'tierra'` (v máx 1.06) o `'concreto'` (v máx 1.52).
- n del tubo: por defecto 0.014.
- So: por defecto 0.005. Si es menor, error.
- Ke de la tabla de la p. 161: por defecto 0.50, arista rectangular.
- Ancho del camino.
- zCamino: por defecto 1.5.
- Cobertura: por defecto 0.60 m, camino parcelario. 0.90 m para carretera principal o ferrocarril.
- `longitudTubo`.

**Pasos:**
1. **Canal:** y, v, T con `tiranteNormal`, reutilizado.
2. **Diámetro D:** se elige en la tabla 9.1 según Q y el tipo de transición.
   - Si Q supera la tabla, error.
   - Se usa A = πD²/4, no el área redondeada de la tabla.
3. **Hidráulica del tubo:** v = Q/A, hv = v²/2g.
4. **Cotas:**
   - NAEA = Cota A + y.
   - Cota B = NAEA − 1.5·hv − D.
   - Cota F = B + D + cobertura.
   - Cota E = A + H.
5. **Longitud:** L = 2·zCamino·(F − E) + ancho del camino, redondeada a un múltiplo de `longitudTubo`.
   - ΔZ = L·So.
   - Cota C = B − ΔZ.
6. **Pérdidas supuestas:**
   - SE = (v·n/(D/4)^(2/3))².
   - hfE = L·SE.
   - hT1 = 1.5·hv + hfE.
   - NASA = NAEA − hT1.
   - Cota D = NASA − y.
7. **Transiciones:**
   - L1 = max(3D, 1.524). L2 = max(4D, 1.524).
   - Muestra también la longitud de Hinds, (T − D)/(2·tg 22.5°). Reutiliza `transiciones.js`.
   - Talud de la transición: taludTransicion = L1/(A − B). Si es menor que 4, aviso (pendiente máxima 4:1).
   - Igual a la salida, con L2/(D − C).
8. **Pérdidas reales:** hT2 = Q²·[0.0828·(1 + Ke)/D⁴ + 10.2907·n²·L/D^(16/3)].
   - Si hT2 > hT1, aviso «aumentar D o revisar», sin error.
9. **Avisos USBR** (p. 160): transición de concreto obligatoria si:
   - el cruce es un ferrocarril o una carretera principal;
   - D > 36";
   - v > 1.06 m/s.
10. **Muros de cabeza:**
    - Altura = (Cota F − Cota B) en la entrada; equivalente a la salida.
    - Espesor de 0.30 m en la corona (fig. 9.2). Dentellón de 0.60 × 0.40 m.
    - Estos datos geométricos vienen de la figura: marca SELECCIONADO y «fig. 9.2, sin cálculo estructural».
    - Devuelve `muros`.
11. Cada coeficiente lleva su fuente (Villón, cap. 9, página, USBR citado) y su estado.

## Pantalla, menú y memoria
- **Menú:** en «Obras de arte», agrega «Alcantarilla»: «Diseña alcantarillas de tubo bajo caminos (criterios USBR)».
- **Icono:** de 48 dp.
- **Navegación:** conexión en `App.js`.
- **Pantalla:** datos, resultados (D, v, hv, cotas A a F, L, hT1, hT2, L1, L2, taludes y muros) y botones.
- **Memoria:** `memoriaAlcantarilla.js`, con la estructura habitual y las decisiones sobre la fuente.

## Lámina `AL-01` (fig. 9.2 a 9.4)
- **Planta:**
  - canal;
  - transición de entrada L1 con aleros;
  - muro de cabeza de 0.30 m;
  - tubo en trazo discontinuo bajo el camino de ancho dado;
  - muro de salida, transición L2 y canal;
  - enrocado en los extremos, rotulado;
  - cortes A-A y B-B.
- **Corte A-A longitudinal** (fig. 9.3):
  - cotas A, B, C, D, E y F;
  - tubo D con pendiente So;
  - terraplén del camino con talud zCamino;
  - cobertura acotada;
  - NAEA y NASA;
  - hT1 acotado;
  - muros de cabeza con dentellón;
  - **altura de muro acotada**.
- **Corte B-B** de la transición, con el talud y el tubo.
- **Sección del canal** con y, BL y H.
- **Vista 3D** con la escena común y el giro de la tarea 042: camino, tubo y transiciones.
- **Presentación:**
  - grosores ISO 128;
  - escalas de `ESCALAS`;
  - cajetín «Indicadas».

## Pruebas (`test/alcantarilla.test.js`)
Ejemplo de la p. 167. El libro no trae solución ni H. Es referencia derivada de Claude, no del libro.

**Datos:**
- Q = 0.50, b = 0.80, zCanal = 1, n = 0.025, S = 0.0005.
- Cota A = 105.50, **H = 1.00 (supuesto)**.
- Transición de tierra, n_tubo = 0.014, So = 0.005, Ke = 0.50.
- Ancho del camino 6.00, zCamino = 1.5, cobertura 0.60, longitudTubo = 1.0.

**Valores esperados** (tolerancia 1e-3 en cotas; 0.5 % en lo demás):

| Magnitud | Valor |
|---|---|
| y | 0.70668 |
| T | 2.21336 |
| D | 0.8382 (33") |
| v | 0.90612 |
| hv | 0.041848 |
| NAEA | 106.2067 |
| Cota B | 105.3057 |
| Cota F | 106.7439 |
| Cota E | 106.50 |
| L sin redondear | 6.7317 |
| L | 7 |
| ΔZ | 0.035 |
| Cota C | 105.2707 |
| hfE | 0.0090505 |
| hT1 | 0.071822 |
| NASA | 106.1349 |
| Cota D | 105.4282 |
| L1 | 2.5146 |
| L2 | 3.3528 |
| talud de entrada | 12.94 |
| hT2 | 0.071951 |

- **En este caso hT2 > hT1 por 0.00013 m:** debe aparecer el aviso.
- **Con transición de concreto:** D = 27".
- **Q fuera de la tabla:** error.
- **So = 0.003:** error.
- **Menú:** incluye `alcantarilla`.
- **Lámina:** tiene planta, corte A-A, corte B-B, sección, 3D y la cota de altura de muro.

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

Agrega a `validar_dxf.py` el caso `AlcantarillaVillon` y **mira el PNG**.

## Fuera de alcance
- Alcantarillas de cajón o múltiples.
- Collares.
- Diseño estructural.
- No agregar dependencias.
