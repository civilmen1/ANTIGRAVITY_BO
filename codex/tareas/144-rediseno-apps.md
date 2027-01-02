# 144 · Rediseño de las diez apps con el estilo de la portada
Agente: codex
Archivos: apps/frava-canal/src/ui/, apps/*/App.js, apps/*/src/ui/, apps/*/app.json (solo colores), apps/*/test/, package.json y package-lock.json si dejas de usar una fuente
Depende de: 143 (integrada).
Pruebas: `codex/tareas/144.pruebas.sh`

## Problema

La portada `apps.frava.tech` ya tiene un estilo sereno, y las apps conservan el anterior: letra muy gruesa, bordes de 2 px, sombras duras, etiquetas en mayúsculas y
rojo del departamento en todos los botones, que parece un error. Además hay fallas de uso:

- En el teléfono, el menú corta las herramientas a partir de la cuarta de cada grupo: la fila no pasa a la línea siguiente. En FRAVA Agua no se ve Red ni Tanque.
- Textos de ayuda encimados sobre la etiqueta del campo siguiente.
- El panel de dibujo queda en blanco y ocupa media pantalla cuando aún faltan datos.
- La portada de cada app dice «09/10» y «en el celular», aunque también se usa en la computadora.

## Contrato

- `web/validar_apps.js` y `web/referencia_apps.json`, de Claude, **no se modifican**. Recorre las 63 herramientas en 360 y 1366 px. Lee su encabezado y sus reglas.
- **Ningún número cambia.** Los datos iniciales y los resultados de cada pantalla son los de `referencia_apps.json`.
- **`src/calc/`, `src/draw/` y `src/data/` no cambian**: memorias, planos, DXF y exportaciones quedan idénticos. `144.pruebas.sh` compara su huella.
- Las claves guardadas (`vial-depto.json`, `agua-perfil.json`…) se conservan: quien ya usa la app no pierde nada.

## Referencia visual

Lee `web/inicio/estilo.css` y copia su lenguaje, no su código:

| Elemento | Valor |
|---|---|
| Fondo, superficie | `#EEF1F0`, `#FFFFFF` |
| Texto, texto secundario | `#0E1B26`, `#465460` |
| Línea, línea fuerte | 1 px, equivalentes opacos de `rgba(14,27,38,.12)` y `.28` |
| Acento único | `#0B6AA8`, para acción principal, enlace, opción elegida y foco |
| Radios | 8 en controles, 12 en tarjetas, 16 en paneles |
| Espaciado | múltiplos de 4 |
| Letra | Archivo 400 y 700, y JetBrains Mono solo en valores. Sin Archivo Black |
| Marca | «FRAVA» con la barra naranja `#FF5A1F` pequeña. El naranja no se usa en nada más |

Una sola acción principal con relleno por pantalla; las demás, con contorno o como texto. Sin sombras duras ni degradados.

## Qué hacer

1. **Piezas comunes en `apps/frava-canal/src/ui/`** (`tema.js`, `piezas.js`, `Inicio.js`, `Registro.js`, `Revision.js`, `panelEsquema.js`, resultados y mensajes de
   `Resalto.js`). Rediseña ahí para que las diez apps cambien juntas. Las pantallas no definen colores, letras ni bordes propios si ya hay una pieza.
2. **Un solo armazón.** Los `App.js` de Vial, Pavimento, Muro, Zapata, Columna, Viga y Losa son casi el mismo archivo. Pasa lo común a un componente en
   `apps/frava-canal/src/ui/` que reciba nombre, prefijo de guardado, herramientas, trazos y textos. Usa las partes que correspondan en Canal, Agua y Mezclas sin
   cambiar lo que hacen.
3. **Elegir departamento.** Marca, nombre de la app, una frase breve de lo que calcula, «¿En qué departamento está tu proyecto?» y la lista de nueve. Quita «NN/10» y
   «en el celular». El color de región puede quedar como muestra pequeña en esta lista; en el resto de la app el acento es el azul.
4. **Menú.** Tarjetas que pasan a la línea siguiente, con todas las herramientas a la vista. En el teléfono, dos columnas; desde 900 px, tres o cuatro, con ancho de
   contenido limitado y centrado. Conserva grupos, «Continuar», ícono, título y la `accessibilityLabel` actual. En pantallas anchas muestra también la descripción.
5. **Pantalla de cálculo.** Barra superior de 56 px con volver («Inicio») y el título. Etiquetas en minúscula normal, unidad a la derecha, ayuda debajo sin encimarse.
   Desde 900 px, datos a la izquierda y dibujo y resultados a la derecha donde el orden del contenido lo permita; en el teléfono, una columna.
   Los resultados se leen como tabla: etiqueta, valor alineado y unidad. Cumple y no cumple se distinguen por texto, no solo por color.
6. **Panel de dibujo sin datos.** En lugar del hueco, un aviso breve de lo que falta. Cuando hay un cálculo correcto anterior, conserva el dibujo y su aviso.
7. **Toque y lectura.** Todo lo que se pulsa mide 44 px o más. Texto de 12 px o más, contraste AA. Una tabla más ancha que la pantalla se desplaza dentro de su zona.
8. Los textos que añadas van en español claro, tratando de «tú».

## Fuera de alcance

- Modo oscuro: es la tarea 145. Deja los colores solo en `tema.js` para que sea fácil añadirlo.
- `web/`, `.github/`, íconos, `splash.png`, cualquier cálculo, memoria o plano, y dependencias nuevas.

## Pruebas de aceptación

`bash codex/tareas/144.pruebas.sh` debe terminar con código 0. Abre también las capturas `web/capturas/app-*.png` y corrige lo que se vea mal aunque la prueba pase.
