# 029 · Pantallas de obras de toma y de rápidas
Agente: codex
Archivos: apps/frava-canal/App.js, apps/frava-canal/src/ui/herramientas.js, apps/frava-canal/src/ui/pantallas/Tomas.js, apps/frava-canal/src/ui/pantallas/Rapidas.js, apps/frava-canal/test/herramientas.test.js
Depende de: 025, 026, 027 y 028 (integradas). Es la última tarea del pedido «obras de toma y rápidas».

Pruebas: `codex/tareas/029.pruebas.sh`

## Objetivo
Los motores (`tomas.js`, `rapidas.js`), las memorias, los planos (`laminaTomaHtml`/`dxfToma`, `laminaRapidaHtml`/`dxfRapida`)
y las vistas 3D (`vista3dToma`, `vista3dRapida`) ya existen. Esta tarea los pone en la app: dos herramientas nuevas,
**Tomas** y **Rápidas**, hechas igual que `Caudales`. No se calcula nada en la UI: solo se convierten textos a números y se
llama al motor.

## Contexto (leer antes de escribir código)
Rutas relativas a `apps/frava-canal/`. Lee enteros:
- `src/ui/herramientas.js`: `HERRAMIENTAS`, `INICIAL_AFORO`, `INICIAL_POR_TIPO`, `num`, `numeros`, `OPCIONALES_AFORO`,
  `entradaAforo` y `calcularAforoUI` (el patrón a seguir);
- `src/ui/pantallas/Caudales.js` y `Resalto.js`: `useHerramienta`, `DatosNumericos`, `Resultados`, `Mensajes`, `Esquema`,
  `formato`; `../documento`: `BotonesMemoria`, `BotonesPlano`, `nombreDxf`;
- `App.js`: el mapa `PANTALLAS` y cómo se pasan `acento`, `meta`, `ocupado`, `pedirDescarga` y `verMemoria`;
- `src/calc/tomas.js` y `src/calc/rapidas.js`: entradas y resultados;
- `test/tomas.test.js` y `test/rapidas.test.js`: los casos de referencia (se usan como valores iniciales).

**Reutiliza** los componentes de `Resalto.js`, `piezas` y `documento`. No copies código: si necesitas una pieza que está
privada en otro archivo de `src/ui/`, anótalo en tu mensaje final en lugar de duplicarla.

## Qué implementar
### `src/ui/herramientas.js`
- `HERRAMIENTAS` agrega `['tomas', 'Tomas']` y `['rapidas', 'Rápidas']` al final.
- Tipos: `TIPOS_TOMA = [['lateral', 'Lateral con azud'], ['tirolesa', 'Tirolesa'], ['galeria', 'Galería filtrante']]` y
  `TIPOS_RAPIDA = [['rapida', 'Rápida lisa'], ['escalonada', 'Escalonada'], ['caida', 'Caída vertical']]`.
- Valores iniciales por tipo (`INICIAL_TOMA_POR_TIPO`, `INICIAL_RAPIDA_POR_TIPO`), como textos, iguales a los casos de
  las pruebas:
  - lateral: `Q 2.8, H 1, Z 0.10, M 2.037, K 0.85, Vr 0.218, Vc 1, anchoCanal 1.3` y azud `L 40, P 3, Qcrecida 400,
    dn 2.5` (el azud es opcional: si `L` del azud está vacío, no se manda `azud`);
  - tirolesa: `a 0.02, t 0.0254, alfa 20, mu 0.62, b 5, L 0.30, Qmax 0.15, Brio 5, Qdis 0.20`;
  - galería: `K 0.001, H 4, h 1, R 50, Lgaleria 20`;
  - rápida: Carabuco `Q 4.46, b 2.5, n 0.015, S0 0.27, y0 0.69, dx 0.7164, longitud 15.7608`; `tipoPoza` y `dn`
    opcionales;
  - escalonada: Anexo 3 `Q 0.20583255, b 0.6, h 0.5, l 0.6667`, `alturaTotal` opcional;
  - caída: `Q 1, b 1, dz 2`.
- `camposToma(d)`, `camposRapida(d)`: las claves visibles por tipo.
- `entradaToma(d)`, `entradaRapida(d)`: textos → números con `num`; los opcionales vacíos **no** se mandan (el motor usa
  sus valores por defecto y su estado de coeficiente). La coma decimal se acepta.
- `calcularTomaUI(d)` → `calcularToma(entradaToma(d))`; `calcularRapidaUI(d)` → según `d.tipo`, `calcularRapida`,
  `calcularEscalonada` o `calcularCaidaVertical`, y el resultado lleva `tipo` (si el motor no lo pone, no lo agregues: anótalo).
- `tipoPoza`: selector con `Automática` (no se manda) y las aplicables del motor (`SAF`, `USBR II`, `USBR IV`).

### `src/ui/pantallas/Tomas.js` y `Rapidas.js`
Igual que `Caudales.js`:
1. **01 Datos:** selector de tipo (al cambiar de tipo se cargan sus valores iniciales) y los campos con etiqueta y unidad SI.
2. **02 Resultados:**
   - toma lateral: b, B, n de barrotes, s, α, L de transición y, si hay azud, H0, d1, d2, Y y longitud del colchón;
   - tirolesa: c, k, h, Lnec, Ldiseño, Qcap y L de contraste;
   - galería: q y Q;
   - rápida: yc, y1, V1, F1, y2, poza recomendada, longitud de poza, tirante requerido, muro final y `deltaZ` si existe;
   - escalonada: yc, régimen, LI, do, y90 y muro;
   - caída: y1, y2, Ld, Lj y escalón final.
   - Debajo: los coeficientes con su estado (`nombre = valor · estado`) y los avisos con `Mensajes`.
3. `Esquema` con la vista 3D (`vista3dToma` / `vista3dRapida`) y, en la pestaña de sección, el esquema SVG de la memoria
   (como hace `Caudales`).
4. `BotonesMemoria` (`memoriaTomaHtml` / `memoriaRapidaHtml`) y `BotonesPlano` (`laminaTomaHtml(r, meta).html` +
   `dxfToma`, `laminaRapidaHtml(r, meta).html` + `dxfRapida`), con `nombreDxf('toma', 'TO-01', …)` y
   `nombreDxf('rapida', 'RA-01', …)`. Botones deshabilitados si `!r.ok`.

Sin el parche `dibujoPendiente` de `Caudales`: aquí todos los tipos tienen dibujo.

### `App.js`
Solo agrega las dos pantallas al mapa `PANTALLAS` y sus imports. Nada más.

## Pruebas (`test/herramientas.test.js`)
- `HERRAMIENTAS` contiene `tomas` y `rapidas`.
- Los 6 valores iniciales dan `ok` y reproducen los valores de referencia de 025 y 026 (b = 2.8124 de Krochin, Qcap =
  0.12782 de Cargachi, Q = 0.006 de la galería, y final 0.210 de Carabuco, y90 = 0.22268, y1 de la caída = 0.1691), con las
  tolerancias de esas pruebas.
- `entradaToma` no manda los opcionales vacíos y acepta coma decimal; sin `L` de azud no manda `azud`.
- Para los 6 tipos, `laminaTomaHtml`/`laminaRapidaHtml`, `dxfToma`/`dxfRapida`, `vista3dToma`/`vista3dRapida` y las memorias
  generan sin `undefined`, `NaN` ni `null` a partir de `calcular…UI(inicial)`.

Las pruebas existentes pasan.

## Pruebas de aceptación (correr desde `apps/frava-canal/`)
```bash
npm test
```
```bash
npx expo export --platform android --output-dir /tmp/exp-check
```

## Fuera de alcance
- `src/calc/`, `src/draw/` y las demás pantallas.
- No agregar dependencias.
