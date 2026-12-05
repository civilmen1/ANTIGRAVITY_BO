# 057 · Vertedero lateral según Villón (cap. 5): canal trapezoidal, control aguas abajo, m del libro y factor k
Agente: codex
Archivos: apps/frava-canal/src/calc/aforos.js, apps/frava-canal/test/aforos.test.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/test/herramientas.test.js, apps/frava-canal/src/draw/memoriaAforo.js
Depende de: 056 (integrada).

Pruebas: `codex/tareas/057.pruebas.sh`

## Objetivo
La revisión contra Villón (`codex/fuentes/villon-revision-modulos-existentes.md` §3, léela completa) encontró tres
diferencias entre el vertedero lateral de la app y el del libro:
1. La app solo admite canal **rectangular**, con datos **aguas arriba**. El ejemplo del libro es trapezoidal y el
   control subcrítico está **aguas abajo**.
2. El Cm por defecto, de Subramanya y Awasthy, da un Qv **un 40 % menor** que el m del libro.
3. Falta el factor k por inclinación de la cresta (tabla 5.1).

**Decisión:**
- No cambies el tipo `lateral` actual, ni su Cm por defecto ni sus valores de prueba: es otro criterio, con su
  fuente.
- Agrega un tipo nuevo, **`lateralVillon`**, y un aviso en `lateral`.

## Tipo nuevo `lateralVillon` (en `aforos.js`, con `calcularAforo` y `resolverLongitud`)
**Entradas:**
- Canal: `b`, `z` (0 = rectangular), `n`, `S`.
- `a`: altura de la cresta. Por defecto yn del canal (criterio de la p. 79), SELECCIONADO.
- `L`: longitud del vertedero, o `Qv` para el modo resolver longitud.
- `y1`: tirante **aguas abajo** del vertedero. Si falta, se usa el yn del canal.
- `Q1`: caudal aguas abajo. Por defecto, Manning con y1 en la misma sección, SELECCIONADO.
- `coeficienteM`:
  - `'teorica'` (por defecto): m = 0.434 + 0.21·h²/(h+a)², p. 78.
  - `'bazin'`: m = (0.405 + 0.003/h)·(1 + 0.55·h²/(h+a)²), p. 78.
  - Número: valor del usuario.
  - **No implementes Rehbock:** su exponente es ilegible (§3.5).
- `taludCresta`: Z de la cresta inclinada hacia aguas abajo. Da el **factor k** de la tabla 5.1, interpolando
  linealmente entre (0, 1), (1/3, 1.05), (2/3, 1.09), (1, 1.12), (2, 1.14) y (4, 1.16).
  - Por defecto Z = 0 y k = 1.
  - Si Z > 4, error.
- `dL`: paso de integración. Por defecto 0.01 m, SELECCIONADO.
  - El libro usa 0.5 m en la tabla 5.2.
  - La memoria muestra también el resultado con dL = 0.5 como comparación.

**Cálculo: Procedimiento II del libro, pp. 87–92, ecuaciones 5.8 y 5.9.**
- Explícito, desde el extremo aguas abajo hacia aguas arriba.
- Se empieza con y = y1 y Q = Q1.
- En cada uno de los N = round(L/dL) pasos:
  1. h = y − a. Si h ≤ 0, el vertedero deja de verter: avisa y corta.
  2. ΔQ = k·m(h)·h·√(2g·h)·dL.
  3. Δy = Q·ΔQ/(Q²·T/A − g·A²), con A y T de la sección en y.
  4. y += Δy; Q += ΔQ.
- Resultados:
  - Q0, y0 (aguas arriba), Qv = Q0 − Q1;
  - el perfil (x, y, Q) cada 0.5 m para la memoria;
  - m promedio y k.
- Si el número de Froude ≥ 1 en algún punto, error: «Régimen supercrítico: no cubierto por esta versión».

**Modo resolver longitud:** dado Qv, busca L por bisección hasta |ΔQv| < 1e-6.

**Avisos de criterio del libro:**
- Si a difiere de yn en más de 5 %: «La cresta se recomienda a la altura del tirante normal (p. 79)».
- Siempre: «El libro recomienda Qpasa = 1.2–1.3·Qd (p. 75); verificar el caudal de diseño».

## Aviso en el tipo `lateral` existente
Cuando el usuario no da Cm, agrega este aviso:

> «Cm por defecto según Subramanya y Awasthy; con el m teórico de Villón (p. 78) el caudal vertido resulta mayor.
> Para canal trapezoidal o control aguas abajo use "Vertedero lateral (Villón)". Equivalencia: m = (2/3)·Cm.»

## Valores de referencia (ejemplo de la p. 95, cálculo de Claude; referencia derivada, no del libro)
**Datos:** b = 2, z = 1, n = 0.015, S = 0.001, a = 0.85, L = 6, y1 = 1.05. El libro no imprime la solución.

Q1 por Manning = 5.03688. Tolerancia 1e-4 relativa.

| coeficienteM | k | dL | Q0 | y0 | Qv |
|---|---|---|---|---|---|
| teórica | 1 | 0.01 | 5.79228 | 0.970167 | 0.755400 |
| teórica | 1 | 0.5 | 5.81531 | 0.969782 | 0.778428 |
| teórica | 1.12 (Z = 1) | 0.01 | 5.84708 | 0.960777 | 0.810197 |
| Bazin | 1 | 0.01 | 5.78177 | 0.971859 | 0.744892 |
| Bazin | 1.12 | 0.01 | 5.83742 | 0.962509 | 0.800533 |

**Caso rectangular**, b = 2 y z = 0, teórica, k = 1, dL = 0.01:
- Q1 = 2.83412, Q0 = 3.57847, y0 = 0.969139, Qv = 0.744346.
- Compruébalo contra el `lateral` actual con Q1 = 3.57847, y1 = 0.969139, P = 0.85, L = 6 y Cm = 1.5·m(h = 0.15):
  debe dar Qv ≈ 0.7426, con una diferencia menor a 0.5 %.

## UI y memoria
- **`herramientas.js`:** agrega «Vertedero lateral (Villón)» a la lista de aforos, con sus campos y el selector de
  coeficiente.
  - Respeta el filtro de opcionales existente.
  - No cambies los campos del `lateral` actual.
- **`memoriaAforo.js`:** sección con:
  - ecuaciones 5.8 y 5.9 con su página;
  - m elegido y factor k con la tabla 5.1;
  - perfil cada 0.5 m;
  - la comparación con dL = 0.5;
  - los avisos;
  - las anomalías de la §3.5: la inconsistencia Bazin/teórica entre pp. 86 y 90, y el Rehbock no implementado.
- La lámina reutiliza la del `lateral` actual, si ya acepta el resultado. Si no, queda **fuera de alcance**: anótalo
  en el mensaje final.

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
- Régimen supercrítico.
- Rehbock.
- No cambiar el Cm por defecto ni las pruebas del `lateral` actual.
- No agregar dependencias.
