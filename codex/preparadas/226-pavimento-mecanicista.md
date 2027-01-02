# 226 · Pavimento flexible: verificación mecanicista (fatiga y ahuellamiento)
Agente: codex
Archivos: apps/frava-pavimento/App.js, apps/frava-pavimento/src/, apps/frava-pavimento/test/, apps/frava-pavimento/tools/ (menos `validar_*.py`)
Pruebas: `codex/tareas/226.pruebas.sh`

Lee antes: `codex/ESTANDAR-ENTREGABLES.md`, `codex/fuentes/pavimento-mecanicista.md`, `tools/validar_mecanicista.js`, y de Pavimento `src/calc/` (aashto93, flexible), `src/draw/` (documentoPavimento, memoriaPca, memoriaFlexible, planosPavimento, graficasPavimento, seriesPavimento, mapasPavimento, vistasPavimento) y `src/ui/` (datos, menu, pantallas/Flexible, Pca y CalculoPavimento).

Las reglas, tablas y páginas están en `codex/fuentes/pavimento-mecanicista.md`. No agregues otras ni cambies valores.

## 1. Entrada

Obra nueva `mecanicista`, «Flexible mecanicista», en Pavimentos, después de `flexible`. Los demás cálculos no cambian: en `src/calc` solo agregas `multicapa.js` y `mecanicista.js`.

`calcularMecanicista(d)`:

- Tránsito: `W18`, `R` (50 a 99.999 %), `So` y `Sw` (≥ 0).
- `C`, factor de la mezcla, positivo.
- `carpeta`, `base`, `subbase` (o `null`) y `subrasante`: `{ h, E, nu }`, con `h` en cm (sin `h` en la subrasante), `E` en MPa y `nu` de 0 a 0.5. La base lleva `tratamiento`: `'granular'` o `'cemento'`.
- `carga`: `{ a, D, q }`, en cm, cm y kPa, con `D ≥ 2a`.

Valida todo con mensajes claros. Sin datos también responde con errores.

Ejemplo inicial, el ejemplo 1 de DAP-06 p. 46: está en `casos[0].d` de `tools/validar_mecanicista.json`. La pantalla ofrece los cuatro modelos de carga de la ficha y «Otra carga». Al elegir cemento se vacían E y ν de la base.

Un botón «Usar Pavimento flexible» copia W18, R, So, los espesores adoptados y los módulos que esa pantalla ya tenga. Si la carpeta solo tiene `a`, el módulo no se toca y se avisa.

## 2. Cálculo

`respuestasMulticapa(capas, { q, a }, puntos)` en `multicapa.js`: una rueda. `capas` es `[{ E en kPa, nu, h en m }, …]` y la última no lleva `h`; `puntos` es `[{ r, z, capa }]` en m, con el índice de la capa. Devuelve por punto `{ sz, sr, st, tau, uz, ez, er, et }` en kPa, m y unidades, compresión positiva y `uz` positivo hacia abajo. Vale para dos a cinco capas, en `r = 0` y en la superficie. Las matrices se resuelven con pivoteo y los términos exponenciales no desbordan.

`calcularMecanicista` devuelve `{ ok, errores, avisos, notas, resultado }` como los demás. `resultado`:

- `FS`, `N`.
- `carpeta` y `base` (esta solo con cemento; si no, `null`): `{ epsilon, punto, direccion, Nadm, dano }`, con la tracción horizontal en με. Si no hay tracción, `Nadm` infinito y daño 0.
- `subrasante`: `{ epsilon, punto, sz, Nadm, dano }`, con la mayor `εz` y la mayor `σz` en kPa.
- `deflexion`: `{ centro, maxima, Nadm }`, en mm. `centro` es el punto C; `maxima`, la mayor entre B y C.
- `interfaces`: una fila por cara de cada capa, con `{ z en m, capa, sz, et, ez, punto }` y los mayores valores.
- `granulares`: `Nadm` y daño informativos de base y subbase granulares.
- `cumple`: los daños de carpeta, base tratada y subrasante no pasan de 1.

`carpetaMinima(d)`: daño con la carpeta de 5 a 40 cm, cada 1 cm. Devuelve `{ h, serie: [{ h, carpeta, base, subrasante }] }`; `h` es el menor espesor desde el que cumplen todos los mayores de la serie, o `null`.

Cada criterio que falla lleva un aviso con su cita y qué cambiar. Aviso si el eje de la carga (4πa²q) se aparta más de 5 % de 80 kN: el tránsito debe contarse en ejes de ese peso, con el valor en kN.

Notas: interfaces adheridas; el módulo del asfalto corresponde a la temperatura y velocidad del sitio; la verificación no reemplaza la calibración local; el daño en granulares y la deflexión son informativos; AASHTO 93 diseña por serviciabilidad y este método por fisuración y huella, así que no tienen por qué coincidir (DAP-06 p. 52).

La pantalla no se traba al escribir: la curva de espesores y los mapas se calculan después del resultado o al abrir su pestaña.

## 3. Entregables

- Pantalla agrupada, con resultados, veredicto y espesor mínimo de carpeta.
- `src/draw/memoriaMecanicista.js`, `memoriaMecanicistaHtml(entrada, r, meta)`, con la firma de `memoriaFlexibleHtml`: modelo, carga, tabla de capas, tabla de interfaces, desarrollo numérico de F.S., de cada ley y de cada daño con su cita, carpeta mínima y veredicto.
- Gráficas: daño contra espesor de carpeta con el límite 1 y el espesor de diseño; `εz` y `σz` con la profundidad bajo el punto crítico.
- Mapas: mayor daño con espesor de carpeta y módulo de la subrasante; bulbo de `σz` en kPa en el corte por las dos ruedas, con sus capas.
- Lámina A3 y DXF con `planosPavimento`: sección con espesores y módulos, rueda doble acotada (a, D, q), puntos A, B y C, puntos de control de `εt` y `εz`, cuadro de resultados. Con 3D, planta y perfil como los demás pavimentos.
- Ejemplos en `tools/` para el ejemplo 1, una base de cemento y un caso sin subbase que cumpla. Si una prueba existente lista las obras, agrega `mecanicista`; no cambies lo demás.

Máximo dos decimales. `web/` no se toca; si su referencia queda atrás, dilo.

## Fuera de alcance

Interfaces deslizantes, ejes tándem, módulo por temperatura, daño por mes, base estabilizada con cal o asfalto, retrocálculo.

## Pruebas de aceptación

`bash codex/tareas/226.pruebas.sh`
