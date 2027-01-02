# 053 · Módulo nuevo «Pérdidas por infiltración» según Villón, cap. 2
Agente: codex
Archivos: apps/frava-canal/src/calc/infiltracion.js (nuevo), apps/frava-canal/test/infiltracion.test.js (nuevo), apps/frava-canal/src/draw/memoriaInfiltracion.js (nuevo), apps/frava-canal/src/ui/pantallas/Infiltracion.js (nuevo), apps/frava-canal/src/ui/menu.js, apps/frava-canal/src/ui/iconos.js, apps/frava-canal/App.js, apps/frava-canal/test/menu.test.js
Depende de: 052 (integrada).

Pruebas: `codex/tareas/053.pruebas.sh`

## Objetivo
Agregar al grupo «Conducción» un módulo que estime las pérdidas por infiltración de un canal trapezoidal y calcule:
- el caudal al final del tramo;
- si conviene revestir el canal;
- las pérdidas una vez revestido.

Es un módulo de **cálculo y memoria**, sin lámina. En `menu.js` sus entregables son `['Memoria']`.

**Fuente:** `codex/fuentes/villon-cap01-02-transiciones-infiltracion.md`. Lee completo el «CAPÍTULO 2», incluida la
§2.7 de problemas detectados.

**Reutiliza:**
- `tiranteNormal` de `canal.js` para el tirante.
- El patrón de `alcantarilla.js` / `memoriaAlcantarilla.js` / `Alcantarilla.js` para el módulo, la memoria y la
  pantalla.

## Decisiones sobre la fuente
- **Unidades de K.** Las tablas dan K en cm/s y las fórmulas lo usan en m/s (O-b).
  - La entrada se pide en **cm/s**, como en la tabla.
  - Se convierte internamente: K(m/s) = K(cm/s)/100.
  - La memoria muestra los dos valores.
- **Davis-Wilson (2.4).** Se aplica tal como está impresa, con Cd adimensional de la tabla 2-C. Agrega el aviso:
  «Unidades de Cd dudosas en la fuente (Villón p. 35); usar como comparación».
- **Uginchus (2.10).** Se transcribe con (b + y·√(1+Z²)), una sola pared inclinada, como está impresa (O-b).
  Agrega el aviso: «La fórmula impresa usa una sola pared inclinada; posible errata, no verificada».
- **Hinds.** El libro dice 1.41 × 10⁻⁷ cm/s, pero el valor correcto es **0.0122 m/día**, es decir
  1.41 × 10⁻⁷ m/s (O-a). Usa 0.0122 m/día.
- **Kostiakov r = a/Q^n (2.8).** No se implementa: el libro no da valores de `a`. En su lugar, r se obtiene de la
  fórmula elegida: r = P/Q en km⁻¹.
- **r variable (2.9).** Dato `criterioR`, con estas opciones:
  - `'constante'`: r = r0.
  - `'promedio'`: (r0 + rf)/2. Es el valor por defecto, SELECCIONADO, citando p. 38.
  - `'final'`: rf, como margen de seguridad.
  - rf depende de Qf; con `'promedio'` y `'final'`, itera hasta que |ΔQf| < 1e-9 (máx. 100 iteraciones).
  - En cada iteración, rf = P(Qf)/Qf con el tirante normal de Qf en la misma sección.
- **Sección de mínima infiltración.** Fuera de alcance: no está definida en el capítulo.
- **Rangos de tabla.** Cada coeficiente se elige por clase de suelo.
  - Por defecto se usa el **valor inferior** del rango y se marca SELECCIONADO.
  - Excepción: la tabla 2-B. Para K por defecto usa el **extremo más permeable** (por seguridad) y márcalo
    SELECCIONADO.
  - El usuario puede escribir otro valor; ese valor se marca como dato del usuario.

## Cálculo (`src/calc/infiltracion.js`)
Exporta:
- `calcularInfiltracion(entrada)`.
- `METODOS_INFILTRACION`.
- Las tablas `TABLA_CE`, `TABLA_K`, `TABLA_CD`, `TABLA_CP` y `TABLA_CM`, con clase, rango y página.
- `DECISIONES_INFILTRACION`.

**Entradas:**
- Q0 (m³/s), b (m), Z, n, S, L (km).
- Método: `'ingham' | 'etcheverry' | 'pavlovski' | 'davisWilson' | 'punjab' | 'kostiakov' | 'moritz'`.
- Coeficiente del método: Ce, K en cm/s, Cd, Cp o Cm, según el método.
- `criterioR`.
- Revestimiento opcional:
  - `espesor` e (m);
  - `kRevestimiento` (cm/s, rango del libro 10⁻⁵ a 10⁻⁷);
  - `factorUginchus`, por defecto 0.13 para 7.5 cm de hormigón, p. 39.

**Pasos:**
1. **Hidráulica del canal:** y = `tiranteNormal`. A = (b + Zy)·y. p = b + 2y·√(1+Z²). v = Q/A. T = b + 2Zy.
2. **Pérdida por km, P (m³/s-km):** con la fórmula del método, ecuaciones 2.1 a 2.7. Escribe cada una con el número
   de ecuación y la página en un comentario.
3. **Caudal final (ec. 2.9):** r0 = P0/Q0. Qf = Q0·(1 − r·L) con el `criterioR`. Pérdida total = Q0 − Qf.
   Eficiencia de conducción = Qf/Q0.
   - Si r·L ≥ 1, error: «el tramo pierde todo el caudal».
4. **Tasa de infiltración:** m/día = P/(p·1000)·86400.
   - **Criterio de Davis (p. 39):** `revestir = tasa > 0.46`.
5. **Pérdidas revestido (opcionales), las tres en m³/s-km y m/día:**
   - Uginchus, ec. 2.10: P = 1000·K(m/s)·(y/e)·(b + y·√(1+Z²)).
   - Factor de Uginchus: factor × P sin revestir.
   - Hinds: 0.0122 m/día × p·1000/86400.
   - Con P revestido (Uginchus, ec. 2.10), recalcula Qf y la eficiencia.
6. **`comparar(entrada)`:** corre los 7 métodos con sus coeficientes por defecto o los dados, y devuelve una tabla
   ordenada de mayor a menor P. La pantalla muestra esa tabla.

## Valores de referencia (referencia derivada, no del libro)
El ejemplo de la p. 40 (proyecto Bagatzi) **no trae solución impresa y le faltan n y b**. Para las pruebas usa estos
datos:
- Q0 = 2, Z = 1.5, S = 0.0008, L = 9 km, franco arcilloso.
- **b = 1.0 m y n = 0.025, supuestos por Claude.**

Canal: y = 1.02867, A = 2.61592, p = 4.70892, v = 0.764551.

| Método | Coeficiente | P (m³/s-km) | Qf constante | Qf promedio | m/día |
|---|---|---|---|---|---|
| Ingham | — | 0.0103604 | 1.90676 | 1.90581 | 0.1901 |
| Etcheverry | Ce = 0.50 | 0.0112505 | 1.89875 | 1.89757 | 0.2064 |
| Pavlovski | K = 1e-5 cm/s | 0.000614335 | 1.99447 | 1.99447 | 0.01127 |
| Davis-Wilson | Cd = 15 | 0.00804044 | 1.92764 | 1.92699 | 0.1475 |
| Punjab | Cp = 0.02 | 0.0295468 | 1.73408 | 1.72521 | 0.5421 → revestir |
| Kostiakov | K = 1e-5 cm/s | 0.000545071 | 1.99509 | 1.99509 | 0.01000 |
| Moritz | Cm = 0.15 | 0.00909776 | 1.91812 | 1.91702 | 0.1669 |

Revestido con e = 0.10 m y K = 2 × 10⁻⁶ cm/s:
- Uginchus, ec. 2.10: 0.000587260.
- Hinds: 0.000664918.
- 0.13 × Ingham: 0.00134686.

Tolerancia en pruebas: 1e-4 relativa.

## Pantalla y memoria
**Pantalla `Infiltracion.js`:**
- Formulario con selector de método y selector de clase de suelo, que llena el coeficiente por defecto.
- Resultados: P, Qf, eficiencia, tasa en m/día y la recomendación de Davis.
- Tabla comparativa de los 7 métodos.
- Bloque de revestimiento.

**Memoria `memoriaInfiltracion.js`:** datos, ecuaciones con página, coeficientes con su estado
(VERIFICADO / SELECCIONADO / DERIVADO), resultados, comparación y avisos.

**Menú:**
- id `infiltracion`, título «Pérdidas por infiltración», grupo «Conducción».
- Icono nuevo en `iconos.js`, en el mismo estilo que los otros.

## Pruebas (`infiltracion.test.js`)
- Los valores de la tabla de referencia.
- Conversión de K de cm/s a m/s.
- El error cuando r·L ≥ 1.
- El criterio de Davis (Punjab recomienda revestir; Ingham no).
- Los avisos de Davis-Wilson y Uginchus.
- `comparar` ordenado de mayor a menor.
- El menú tiene la entrada nueva con entregables `['Memoria']`.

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
- Lámina, DXF y 3D.
- La sección de mínima infiltración.
- Kostiakov con `a`.
- No cambiar `canal.js`.
- No agregar dependencias.
