# 215 · Blood: el cálculo del panel de Losa en WebAssembly (piloto)
Agente: codex
Lenguaje: blood
Archivos: blood/losa/ (nuevo)
Pruebas: `codex/tareas/215.pruebas.sh`

Lee antes: `codex/fuentes/blood.md`, `tools/validar_blood_losa.js`, `apps/frava-losa/src/calc/{panel,coeficientes,tablasMetodo3,tramo}.js` y lo que importan (`seccion.js` y `flexion.js` de Viga). Blood ya está instalado. Su guía: `~/.blood/toolchains/v0.0.30/share/skill/SKILL.md`.

## 1. Objetivo

Escribir `verificarPanel` en Blood, compilarlo a WebAssembly y demostrar que da lo mismo que el JavaScript. Las apps no cambian.

## 2. Entrega

- `blood/losa/`: paquete con el cálculo, las tablas del método 3 y pruebas `test` propias. Refuerzo de esquina incluido.
- `blood/losa/construir.sh`: corre `blood check`, `blood lint`, `blood test` y deja `blood/losa/salida/panel.wasm` (carpeta ignorada por git).
- `blood/losa/panel.js`: `cargarPanel(bytes)` devuelve una promesa de la función `(entrada) => resultado`. La entrada es la de `verificarPanel`, ya validada y con los mismos valores por defecto. El resultado tiene las mismas claves y valores que `calcularPanel(entrada).resultado`, con los mismos `null`. Sin módulos de Node, para que sirva en el navegador.
- `blood/losa/LEEME.md`: una página. Cómo se construye, tamaño del `.wasm`, tiempo por cálculo frente al JavaScript, y qué faltó o falló en Blood.

## 3. Reglas

- Mismo orden de operaciones que el JavaScript. Diferencia relativa máxima admitida: 1e-12. Los valores enteros, lógicos y `null`, iguales.
- Las tablas se escriben una vez en Blood y una prueba las compara con `tablasMetodo3.js`.
- La validación de datos y los textos de avisos y notas quedan en JavaScript.
- El cálculo no importa funciones de JavaScript. La memoria se libera en cada llamada: 100 000 cálculos no la hacen crecer.
- Sin paquetes externos de Blood.

## Fuera de alcance

`apps/`, `web/`, Android, otras tipologías. Si algo no se puede hacer en Blood, dilo en `LEEME.md` en lugar de resolverlo en JavaScript.
