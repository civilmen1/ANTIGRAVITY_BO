# 208 · Zapata: corrida bajo muro
Agente: codex
Archivos: apps/frava-zapata/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/208.pruebas.sh`

Lee antes: `codex/fuentes/zapata-corrida.md` (completa), `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7), `apps/frava-zapata/tools/validar_zapata_corrida.py`; en Zapata `src/calc/{armado,union,zapata,medianera}.js`, `src/ui/`, `src/draw/`, `tools/`, `App.js`; en Viga `src/calc/detalle.js`. No modifiques los validadores, los cálculos que ya existen ni otras apps.

## 1. Objetivo

Obra nueva `corrida`, «Zapata corrida bajo muro», después de la medianera en el menú. Muro de hormigón o de albañilería; zapata armada o de hormigón simple. Cálculo, 3D, planta, perfil, mapas, memoria, lámina, DXF, planilla y paso a la comparación económica. Lo demás no cambia.

## 2. Cálculo (`src/calc/corrida.js`, `calcularCorrida`)

Entradas: `B, h, t` (espesor del muro), `L` (largo del tramo), `muro` `'hormigon' | 'albanileria'` (hormigon), `tipo` `'armada' | 'simple'` (armada), `PD, PL` en kN/m, `MD, ML` en kN·m/m (0), `qadm`, `Df` (h), `gammaSuelo` 18, `gammaHormigon` 24, `fc` 21, `fy` 420, `fcColumna` (fc; es la del muro), `recubrimiento` 75, `diametro` 16, `diametroPasador` 16, `largoBarra` 12 m.

Errores con mensaje que diga qué cambiar: datos no positivos (`PL` admite 0), `Df < h`, `t ≥ B`, `L < B` («use la zapata aislada»), vuelco, opciones desconocidas, materiales fuera de rango, barra comercial más corta que el empalme.

Salida, con estos nombres (el validador es la referencia exacta). Presiones, cortante, momento y aplastamiento van por metro de muro; el acero, para el tramo `L`:

- `W, Ptotal, e, qmax, qmin, contactoTotal, cumplePresion, qu, Pu, vuelo, brazo, momento, d`.
- Armada: `cortante {Vu, phiVc, cumple}`, `flexion` (`flexion()` con `Mu = momento·L` y ancho `L`), `secundario` (mínimo, ancho `B`), `anclaje`, `empalme {longitud, cantidad, largo}`, `cumpleAltura`. `largo` es el de cada línea longitudinal con sus empalmes, en m.
- Simple: `cortante`, `flexion {Mu, phiMn, cumple}` por metro, `cumpleAltura`. No lleva `secundario`, `anclaje` ni `empalme`.
- `aplastamiento` (sin aumento por área; φ = 0.60 en la zapata simple; `phiPnbColumna` nulo en albañilería).
- `pasadores`: nulo en albañilería; en hormigón, lo de `union.js` más `AsMin`, `capas` y `separacion`.
- `traccionUnion`: aviso, como en la aislada; no cambia `cumple`.
- `cumple`, `avisos` y `notas`. Notas: criterios de la ficha §3 y, si es simple, C.22.10.1.

Reutiliza `armado.js`, `union.js`, la presión de la zapata aislada y `detalle.js` de Viga. No copies fórmulas. Si una función no está exportada, puedes exportarla sin cambiar su comportamiento.

## 3. Pantalla

Datos iniciales: `BASE` del validador. Grupos: Muro (material, t, L), Zapata (tipo, B, h), Cargas por metro, Suelo («del estudio geotécnico» bajo `qadm`), Materiales. Con `simple` no se piden datos de las barras de la zapata; con `albanileria` no se piden pasadores ni resistencia del muro. Las etiquetas dicen «muro», no «columna». Cada «No cumple» dice qué dato cambiar.

Mapas con sus decimales: presión máxima contra `B` y `h`, y uso de la sección (el mayor de flexión y cortante) contra `B` y `h`; cada uno con la línea del límite y el punto de diseño.

## 4. Documentos

- **Memoria** con el formato de las demás. Citas: C.9.2.1, C.15.2.2, C.15.4.2, y C.15.5.2, C.7.12.2, C.12.15.1 (armada) o C.22.7.4, C.22-2, C.22-9, C.22.10 (simple); C.15.8.2.2 y C.14.3.2 con pasadores. Desarrollo numérico paso a paso, por metro y para el tramo.
- **Lámina y DXF:** PLANTA del tramo con el muro y la parrilla (si es largo, con línea de corte y la cota real de `L`); CORTE A-A transversal con terreno, niveles, muro, zapata, barras y pasadores, rotulados con diámetro y separación; VISTA ISOMÉTRICA de una parte representativa del tramo; planilla. Cotas de `B`, `h`, `t` y `L` con dos decimales. La zapata simple se rotula «Hormigón simple» y también tiene plano aunque no lleve acero. El muro de albañilería se rotula y se dibuja con otro rayado. Las longitudinales van sobre las transversales. Nada se monta y las barras quedan dentro del hormigón.
- **Planilla** (mismo CSV): `Transversal`, `Longitudinal` (largo con empalmes) y `Pasadores`; solo las que existan. Sin barras, no se ofrece la planilla.
- **Costos:** origen `corrida`; condiciones por metro (`PD`, `PL`, `M`) y largo del tramo. Hormigón `B·L·h`, encofrado `2(B + L)·h`, excavación `B·L·Df`. El acero es el total de la planilla; en zapata simple sobre albañilería es 0, no «sin resolver».
- Todo resultado escrito lleva dos decimales como máximo.

## 5. Herramientas y pruebas

- `tools/casos_zapata.js` y `tools/planos_zapata.js`: tipo `corrida`. `tools/memorias_zapata.js`: `corrida-base`, `corrida-albanileria`, `corrida-simple` y `corrida-no-cumple`.
- `test/`: equilibrio de la presión, albañilería contra hormigón, empalmes al pasar de 12 m, kilos de planilla iguales a los del costo, simple con plano y sin acero, y ruta completa de la pantalla con las cuatro combinaciones.

## Fuera de alcance

Muro excéntrico o en el lindero, hormigón ciclópeo, sobrecimiento, vigas de cimentación, resistencia del muro, acero por tracción en la unión y losa de cimentación. Dependencias nuevas.
