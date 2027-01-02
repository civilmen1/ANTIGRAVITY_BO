# 135 · FRAVA Zapata: capacidad geotécnica del pilote y del grupo
Agente: codex
Archivos: apps/frava-zapata/ (salvo los tools/validar_*.py)
Depende de: las tareas del cabezal de pilotes (integradas).
Pruebas: `codex/tareas/135.pruebas.sh`

## Pedido del usuario

> «Todas las tipologías, con y sin pilotes.» «Un motor completo como GEO5.» «Amplía todo con estas referencias.»

El cabezal ya se calcula, pero la capacidad del pilote era un dato. Ahora se calcula desde los estratos y pasa al cabezal.

## Antes de escribir código

- **Fuente:** `codex/fuentes/pilotes-capacidad.md`.
- **Contrato:** `apps/frava-zapata/tools/validar_pilote.py`, de Claude, **no se modifica**. `leer`, `capacidad` y `pilote` definen datos, límites,
  valores por omisión y nombres de resultados; `MEMORIAS` y `documentos`, las memorias. Ante una diferencia, manda el validador.
- Sigue los patrones de `apps/frava-zapata/src` (`calc/cabezal.js`, `ui`, `draw/documentoZapata.js`, `draw/memoriaCabezal.js`).

## 1. Motor

- `src/calc/tablasPilote.js`: Nq y α de la ficha. `src/calc/esfuerzos.js`: esfuerzo efectivo por estratos. `src/calc/pilote.js`: fuste, punta, fricción negativa,
  grupo, admisible y curva. `tools/casos_zapata.js` acepta el tipo `pilote`.
- El límite 0,25·f’c·Ag ya está en `cabezal.js`: compártelo, sin repetirlo ni cambiar sus resultados.
- **Avisos:** la punta queda a menos de 4 diámetros del cambio de estrato (criterio de aviso; no cambia el veredicto); excavados a menos de 3 diámetros;
  φ mayor que 40 (se usó 40); hay fricción negativa; rige el límite del hormigón; el estrato bajo la punta es más débil.
- **Notas** siempre: lo que dice la ficha en «No incluye», las fuentes y que NAVFAC se cita según la ayuda de GEO5, que el peso propio no se descuenta y que
  la capacidad se confirma con un ensayo de carga.

## 2. App

- Obra nueva en el menú, grupo «Pilotes» (el cabezal pasa a ese grupo):
  `pilote` · «Capacidad del pilote» · «Fuste, punta, grupo y fricción negativa desde los estratos del suelo» · entregable `['Memoria', 'CSV']`.
- **Estratos** en una lista editable: agregar, quitar, subir y bajar; tipo arcilla o arena; solo los campos de su tipo. Los coeficientes opcionales (α, K, δ, Nq,
  cu residual) van plegados y muestran el valor que se usaría. **Importar y pegar desde Excel** una plantilla de estratos y exportarla, reutilizando lo
  que ya existe en `apps/frava-canal` para planillas (`require` relativo).
- Dibujo del perfil a escala: estratos, nivel freático, pilote, profundidad crítica y esfuerzo efectivo.
- Resultados: tabla por estrato (α o K y δ, fricción, aporte), Qs, Qb, los dos criterios de admisible y cuál rige, grupo, y la curva «Qadm según la longitud».
- Botón **«Usar en el cabezal»**: abre el cabezal con el diámetro, la retícula, la separación y Radm = `QadmPorPilote` ya puestos.
- Ejemplo inicial: `BASE`. Si cambia un dato, el resultado anterior desaparece. Sin desbordes a 360 px.

## 3. Memorias

`tools/memorias_zapata.js` agrega los seis casos de `MEMORIAS`, con el perfil y la curva en SVG, y un `-estratos.csv` por caso (la planilla que se puede volver a
importar). Mismas secciones y firmas que el cabezal. Los dos criterios de seguridad se muestran con sus ecuaciones y sus números.

## Fuera de alcance

- Asentamiento, carga lateral, tracción, roca, CPT, SPT. Láminas y DXF del pilote.
- `.github/`, `web/`, los validadores de Claude y las demás apps.

## Pruebas de aceptación

`bash codex/tareas/135.pruebas.sh` debe terminar con código 0.
