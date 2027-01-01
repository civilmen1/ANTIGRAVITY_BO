# 206 · Muro: armado con agua, acero del dentellón y fisuración de la zapata
Agente: codex
Archivos: apps/frava-muro/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/206.pruebas.sh`

Lee antes: `codex/tareas/205-*.md`, `codex/revisiones/205.md`, `codex/fuentes/muro-agua-dentellon.md`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12) y en Muro `src/calc/{voladizo,armado}.js`, `src/ui/{datos,datosCostos,configCostos}.js`, `src/ui/pantallas/Armado.js`, `src/draw/{acerosMuro,memoriaArmado,desarrolloArmadoMuro,desarrolloArmado,croquisArmado,seccionArmada,planoArmado,graficasMuro,mapasMuro}.js`, `tools/{memorias,planos}_muro.js`, `tools/validar_muro_v2.py`; en Zapata `src/calc/{armado,union}.js`. No modifiques los validadores ni Zapata.

## 1. Objetivo

Que **Armado del muro en voladizo** use los datos de agua y dentellón de la 205, arme el dentellón y permita controlar la fisuración de la zapata. **Sin esos datos nada cambia**: ni resultados, ni documentos, ni kilos, salvo la nota «Quedan fuera…», que desaparece o dice lo que siga fuera.

## 2. Cálculo (`calcularArmado`)

Entradas: las de la 205, más `diametroDentellon` (mm, 12) y `fisuracionZapata` (`false`).

**Combinaciones.** Las de hoy quedan iguales, con relleno drenado. Con agua se agregan, al final y en este orden, `1.2D + 1.6(H + L) · con agua`, `1.2D + 1.6(H + L), q en el talón · con agua` (si q > 0 y hay talón) y `0.9D + 1.6(H + L) · con agua`. Son estáticas. H incluye el agua en el suelo (C.9.2.1): llevan 1.6 el empuje efectivo, el del agua y la subpresión.

- Pantalla, a una altura y sobre la zapata: el agua llega a `máx(0, hw − espesorZapata − y)`. Mismas capas que en la 205, sobre la altura de pantalla restante.
- Zapata: `N` descuenta `1.6U`; el momento de `1.6U` va con los que vuelcan; el agua sobre el talón va con D. `Nu`, `eu`, `quPuntera` y `quTalon` son del contacto efectivo. Para la puntera y el talón, la reacción es el contacto **más** `1.6·γw·hw·x/B`. Si `N ≤ 0` o la resultante sale de la base, error con el nombre de la combinación.

**Dentellón** (`dentellon`, solo si existe). Voladizo de longitud D bajo la zapata, por metro, con estados drenados:

- `Mu = 1.6·máx( Kp·γf·(hc·D²/2 + D³/3) ; Ka,f·(σ'v·D²/2 + γf·D³/3) )` y `Vu = 1.6·máx( Kp·γf·(hc·D + D²/2) ; Ka,f·(σ'v·D + γf·D²/2) )`, con `σ'v = q + γ·Hv`. El pasivo va **sin** la fracción de proyecto: la fracción reduce la resistencia al deslizamiento, no la carga que puede recibir el dentellón.
- Altura útil `w − recubrimientoZapata − db/2`. Flexión, mínimo, separación y cortante como la zapata, con espesor `w`. Mismo acero en las dos caras.
- Barras en U que entran en la zapata. `anclaje`: `disponibleArriba = espesorZapata − rz − db zapata − db temperatura`, `disponibleAbajo = D − rz` (mm), `ld` recta ≥ 300 (sin factor de barra superior), `ldh` con el k de la zapata; `arriba` es `recta`, `gancho` o `null`; cumple si `arriba` existe, `disponibleAbajo ≥ ldh` y la U cabe: `w − 2rz ≥ 2·exterior` del doblez.
- `longitud = 2·(disponibleAbajo + disponibleArriba) + w − 2rz`, más `24·db` si arriba lleva ganchos.
- `longitudinal`: `As` = cuantía mínima por `w·D`; `barras`, con `diametroTemperatura`: el mayor de 4, `As/área` redondeado al par superior, y dos caras a no más de 450 mm.
- Entra en `cumple`, con sus avisos y qué cambiar.

**Fisuración.** Con `fisuracionZapata`, la separación de puntera, talón y dentellón no supera C.10.6.4 con fs = 2/3·fy y cc = `recubrimientoZapata`; se devuelve en `sFisuracionZapata`. Menos de 10 mm es error. C.10.6 se refiere a vigas y losas en una dirección, no a zapatas: la app dice que es un control voluntario, recomendable con agua.

## 3. Pantalla, costos y documentos

- Armado pide los datos de agua y dentellón con los mismos textos y reglas que Voladizo. Saca lo común a un componente; no lo copies. Una opción «Controlar la fisuración de la zapata».
- Botón en Voladizo para abrir Armado con los mismos datos **si ya existe un patrón así en la app**; si no, no lo agregues. Quita «Armado todavía no los incluye.»
- **Costos:** el volumen suma `w·D`; el acero, el de la planilla; `cumple` usa la estabilidad completa (con agua, drenado y sismo). `condiciones` agrega `nivelAgua` solo si hay agua («Nivel de agua», m). El dentellón se vacía contra el suelo: no suma encofrado, y se dice.
- **Memoria:** cargas, combinaciones, diseño del dentellón y fisuración paso a paso; gráficas de la pantalla con las combinaciones con agua.
- **Plano, DXF, vistas y planilla:** las U del dentellón (posición «Dentellón») y sus longitudinales («Longitudinal del dentellón») en sección, 3D y planilla, con llamada y detalle de la U acotado; el hormigón del dentellón en el contorno. Los kilos de la planilla son los del costo. El longitudinal es por metro de muro. Nada se monta sobre otra cosa y las barras quedan dentro del hormigón.
- Todo resultado escrito lleva dos decimales como máximo.

## 4. Herramientas y pruebas

- `tools/memorias_muro.js` y `tools/planos_muro.js`: `armado-agua` (con sismo) y `armado-dentellon` (con cobertura y fisuración).
- Pruebas propias en `test/`: equilibrio de la zapata con agua, dentellón a mano, peso del dentellón en la planilla y en el costo, y resultado idéntico sin los datos nuevos.

## Fuera de alcance

Gravedad, gaviones, taludes, relleno sumergido con sismo, agua delante del muro, dentellón sin armar. Dependencias nuevas.
