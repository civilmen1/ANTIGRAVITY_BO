# 192 · Pavimento: bases tratadas, época húmeda y seca, y contraste del tránsito
Agente: codex
Archivos: apps/frava-pavimento/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/192.pruebas.sh`

Lee antes: `apps/frava-pavimento/src/calc/{aashto93,flexible,rigido,transito}.js`, `src/ui/datos.js`, `src/ui/pantallas/{CalculoPavimento,Flexible,Rigido,Transito,Pca}.js`, `App.js`, `src/draw/{desarrolloAashto,documentoPavimento,memoriaFlexible,memoriaRigido,planosPavimento,vistasPavimento,mapasPavimento,graficasPavimento}.js`, `codex/fuentes/pavimentos-aashto93.md`, `codex/ESTANDAR-ENTREGABLES.md` y los validadores `tools/validar_{pavimento,memorias_pavimento,planos_pavimento}.py`, que fijan nombres, unidades y resultados. No los modifiques. Si crees que uno tiene un error, dilo con el número que lo demuestra.

Fuente: DAP-03 y DAP-04, leídas por Claude. Todo está en la ficha.

## 1. Qué falla hoy

- Una base tratada con cemento de E = 4750 MPa sale con a₂ = 0.48, porque la app le aplica la ecuación de la base granular. La fuente da 0.18. El paquete queda muy corto y solo aparece un aviso.
- No hay módulo por estaciones. Con 4 meses a 3000 psi y 8 a 9000 psi, quien promedia obtiene SN 4.42. Con el módulo efectivo de la fuente hacen falta 5.13.
- `a₁` y los demás coeficientes se suben al mínimo de la fuente cuando el material no llega. Eso le da al material más aporte del que tiene.
- En el rígido, ESB/Mr > 4 solo avisa y el cálculo usa el valor completo.
- Nada comprueba que W18 se haya calculado con la estructura que se adopta.

## 2. Cálculo

**Flexible** (`calcularFlexible`)

- `base.tratamiento`: `'granular'` (por omisión), `'cemento'` o `'asfalto'`. Otro valor se rechaza.
- Módulo de la base tratada: `E`, o `Qc` en MPa a 7 días para cemento (DAP-03 p. 67), o `estabilidad` Marshall en kN para asfalto (p. 68). No admite CBR. La carpeta admite también `estabilidad` (p. 60). 1 lb = 0.0044482216 kN. Si el módulo sale del intervalo de validez de la fuente, aviso.
- Coeficientes de las pp. 60, 61, 64, 67 y 68. El máximo se recorta: 0.44 en carpeta, 0.20 en base y subbase granulares, 0.28 con cemento y 0.30 con asfalto. Por debajo del mínimo (0.20, 0.06, 0.06, 0.10 y 0.10) el caso se rechaza y el mensaje pide `a` de un ensayo o un material mejor. Un `a` escrito por el usuario se usa como está; si sale del intervalo, aviso.
- Una base granular o una subbase con E > 40 ksi se rechaza (pp. 72–73). El mensaje de la base pide elegir el tratamiento.
- Con base tratada, `SN1` es `null` y la carpeta va por espesor constructivo: el mayor entre el mínimo de tabla y `carpeta.espesor` (cm, opcional). `Dreq` y `D` valen eso, sin redondear. La base y la subbase siguen por capas con SN2 y SN3. Un aviso lo dice, con su página, y agrega que la fisuración refleja no está evaluada.
- El drenaje `m` solo corrige capas granulares (p. 70): con base tratada vale 1 y otro valor se rechaza.
- `estaciones`: lista de `{ meses, Mr }` que reemplaza a `Mr` y `CBR`; los dos a la vez se rechazan. Los meses son positivos, admiten medios y suman 12. Da `ufMedio` y `Mr` efectivo (p. 57). Sin estaciones, `ufMedio` es `null`.

**Rígido** (`calcularRigido`)

- `Sc`, o `MR` especificado con `CV` en % (entre 0 y 30, obligatorio) e `IQI` entre 1.10 y 1.24 (1.10 por omisión): S'c = (MR − 0.2)/(1 − IQI·CV) (DAP-04 pp. 31–32). El resultado siempre lleva `Sc`. Con `MR`, una nota dice que la obra debe alcanzar ese promedio.
- `subbase.tipo`: `'granular'` (por omisión) o `'tratada'`. En la granular se usa como mucho 4·Mr y un aviso lo dice (p. 22). En la tratada, el valor completo.
- `estaciones`: `{ meses, Mr, E }`, con `E` de la subbase opcional por estación. k de cada una con su corrección por roca, daño relativo `ur`, k efectivo (p. 27) y después la pérdida de soporte. El daño depende de la losa: recorre D de media en media pulgada desde 3 hasta 40 y adopta la primera cuyo k efectivo pide un espesor que no la supera. Devuelve `estaciones` con `{ kInf, kRf, ur }`, `urMedio`, `kEfectivo` y `k`; `kInf` y `kRf` globales quedan en `null`. Sin estaciones, `urMedio` y `kEfectivo` son `null`.

**Contraste del tránsito** (los dos)

- `transito`: los mismos datos que recibe `calcularTransito`. Se rechaza si es de otro pavimento o si su W18 difiere del ingresado en más de 1e-6.
- `contraste`: `{ supuesto, adoptado, W18supuesto, W18adoptado, diferencia, cumple }`. `W18adoptado` se calcula con el SN o la losa adoptados. `cumple` compara la estructura adoptada con un diseño nuevo para ese tránsito: en el flexible, los aportes acumulados contra SN1, SN2 y SN3; en el rígido, el espesor. Si no cumple, el pavimento tampoco, y el aviso dice qué SN o qué losa poner en Tránsito.
- Sin `transito`, `contraste` es `null`.
- Un aviso si `pt` es distinto en Tránsito y en el diseño.

**Drenaje** (`calcularDrenaje`, archivo nuevo): `{ porosidad, permeabilidad (m/día), bombeo (%), pendiente (%), ancho (m) }` → `{ iR, LR, T50 (días), calidad }` (DAP-03 pp. 70–71 y 75). Aviso si la porosidad pasa de 0.15. Agrégalo a `tools/casos_pavimento.js` como `drenaje`.

No dupliques fórmulas: una sola función para el daño del suelo, otra para el contraste y otra para los coeficientes.

## 3. Pantallas

- **Flexible.** Tipo de base; con cada tipo, solo sus datos. Opción «Un valor» o «Por estaciones» para la subrasante, con filas que se agregan y se quitan, y la suma de meses a la vista. Tabla corta de `pt` y PSI según la vía (DAP-03 p. 55).
- **Rígido.** S'c promedio o MR especificado; tipo de subbase; estaciones. Texto breve: si solo hay W18 de flexible, se divide entre 0.67 (DAP-04 p. 40).
- **Tránsito.** «Usar W18 en el diseño» pasa también los datos del tránsito. Si después se edita W18 a mano, el contraste desaparece. Cuando existe, el resultado muestra los dos W18, la diferencia y si la estructura alcanza, con un botón que lleva el SN o la losa adoptados a Tránsito.
- **Drenaje.** Calculadora plegable del tiempo de drenaje junto a las tablas de `m` y `Cd`. Informa la calidad; el coeficiente lo elige el usuario.
- **PCA.** Tablas de LSF según la vía (DAP-05 p. 39) y de k según el suelo (p. 58), en MN/m³, como guía junto a sus campos.

Los valores iniciales no cambian.

## 4. Entregables

- **Memorias.** Filas, citas y frases que pide el validador. Tabla de estaciones con meses, módulo y daño. Tabla del contraste. Desarrollo numérico de todo lo nuevo: el módulo desde Qc o Marshall, el coeficiente con su recorte, el daño y el módulo efectivo, S'c, el k por estación y el efectivo. Con base tratada el desarrollo de la carpeta explica el espesor constructivo en vez de SN1.
- **Láminas, DXF y vista 3D.** La capa se llama «Base tratada con cemento», «Base tratada con asfalto» o «Subbase tratada», con un color distinto del granular.
- **Mapas y gráficas.** Con estaciones, el mapa de `Mr` y las gráficas usan el módulo efectivo. Ninguno falla ni desaparece con los datos nuevos.
- Agrega a `tools/memorias_pavimento.js` los casos `flexible-cemento`, `flexible-asfalto`, `flexible-estaciones`, `flexible-contraste` y `rigido-estaciones`, como los pide el validador.
- Agrega pruebas de lo nuevo, con los ejemplos publicados de la ficha, y actualiza las que fijan resultados que esta tarea cambia.
- Sigue `codex/ESTANDAR-ENTREGABLES.md`. Nada se solapa ni se quita.

## Fuera de alcance

PCA simplificado, subbase de concreto pobre, método mecanicista, modelo k-θ, refuerzo de pavimentos existentes y `web/`.
