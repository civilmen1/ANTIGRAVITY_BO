# 194 · Pavimento: comparación económica de alternativas por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-pavimento/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/194.pruebas.sh`

Lee antes: `codex/fuentes/costo-ciclo-vida.md`, `codex/ESTANDAR-ENTREGABLES.md` (en especial la sección 7), `apps/frava-pavimento/App.js`, `src/ui/{menu,datos,PanelPavimento}.js`, `src/ui/pantallas/{CalculoPavimento,Flexible,Rigido,Pca,Planilla}.js`, `src/draw/{documentoPavimento,memoriaPca,graficasPavimento,seriesPavimento,desarrolloPca,ejesPca}.js`, `tools/{casos,memorias}_pavimento.js`, `web/desarrollo.js` y `tools/validar_costos.py`, que fija nombres, unidades, textos y resultados. No modifiques el validador. Si crees que tiene un error, dilo con el número que lo demuestra.

## 1. Qué falta hoy

La app dimensiona un pavimento flexible y uno rígido, pero no dice cuál conviene. El usuario fijó el criterio para todo diseño: para un mismo período de análisis, elegir la alternativa que cumpla el nivel de servicio exigido al menor costo total en valor presente.

## 2. Cálculo: `src/calc/costos.js`, `calcularCostos(datos)`

Entrada:

- `periodo`: años enteros, de 1 a 100. `tasa`: tasa real anual en %, de 0 a 30. `tasaMin` y `tasaMax`: intervalo de sensibilidad; si faltan, tasa ± 3 sin bajar de 0. El intervalo contiene la tasa y no es nulo.
- `fuenteTasa` y `precios: { moneda, fecha, fuente }`: textos obligatorios.
- `area`: m², opcional. Solo hace falta si alguna partida se mide por espesor.
- `alternativas`: de 2 a 6, con nombres distintos. Cada una lleva `nombre`, `cumple` (booleano obligatorio) y:
  - `inversion`, o `partidas` con `{ concepto, espesor (cm), precio (por m³) }` o `{ concepto, cantidad, unidad, precio }`;
  - `mantenimiento`: costo anual, del año 1 al último; 0 por omisión;
  - `usuarioInicial`: costo del usuario durante la construcción; 0 por omisión;
  - `intervenciones`: `{ concepto, anio, costo, usuario, vida }`. El año es entero, desde 1 y menor que el período. `usuario` y `vida` son opcionales. Pueden venir desordenadas.

Resultado, con la misma forma `{ ok, errores, avisos, notas, resultado }` de los demás motores:

- `alternativas[]`: `nombre`, `cumple`, `inversion`, `residual`, `VP`, `CAUE`, `VPusuario`, `VPtotal` y `flujo[]`.
  - `VP` es solo de la entidad: inversión, mantenimiento e intervenciones, menos el residual al final. `VPtotal` suma los costos del usuario.
  - Residual (p. 13): costo de la última intervención que tiene `vida`, por la vida que le queda al final del período y dividido entre su vida. Nunca negativo. Sin ninguna con `vida`, vale 0.
  - Con tasa 0, `CAUE = VP/n`.
- `orden`: índices de las que cumplen, de menor a mayor `VP`. `elegida`: el primero, o `null`. `elegidaTotal`: lo mismo con `VPtotal`.
- `sensibilidad`: 5 tasas iguales entre `tasaMin` y `tasaMax`, cada una con `tasa`, `VP[]`, `VPtotal[]` y `elegida`.
- `cambios` y `cambiosTotal`: `{ tasa, de, a }` por cada tasa del intervalo donde cambia la elegida, con precisión de 0.005 %. Pueden ser varias.

Una alternativa que no cumple se calcula y se muestra, pero nunca se elige.

Errores: cuando falta un precio, un costo, la tasa, la fecha o una fuente, el mensaje empieza con «Comparación económica no realizada» y nombra el dato y la alternativa.

Avisos:

- período menor de 35 años (FHWA p. 9) o alternativa sin ninguna rehabilitación;
- la vida de la última intervención termina antes del período: esa alternativa deja de dar el mismo servicio;
- una sola cumple, o ninguna;
- la elegida cambia dentro del intervalo, con su tasa;
- con los costos del usuario se elegiría otra;
- dos alternativas quedan con el mismo costo.

Notas: precios constantes con tasa real, sin mezclarlos con precios corrientes (p. 5); los costos ya gastados no entran (p. 13); los precios y la tasa son datos del proyectista.

**No pongas ningún precio, costo ni tasa por omisión, ni en el código ni en textos de ayuda.** Los 3 a 5 % de la fuente son de Estados Unidos: no los sugieras para Bolivia.

## 3. Pantalla «Comparación económica»

Obra `costos`, grupo Pavimentos, después de Rígido PCA; entregables Memoria y CSV. Agrega su trazo.

- Abre con período 35, dos alternativas vacías («Flexible» y «Rígido») y sin precios, tasa ni resultado. Muestra «Comparación económica no realizada» y una lista corta de lo que falta, no un muro de errores.
- Botón **«Cargar ejemplo»** (ese texto exacto): el ejemplo de la FHWA de la ficha, con moneda «miles de USD», su fecha y su fuente. Una línea visible dice que es un ejemplo publicado en 1998 y no precios de Bolivia. Después el botón pasa a «Vaciar datos». Pide confirmación si hay datos propios.
- Cada alternativa: nombre, «Cumple / No cumple», inversión directa o por partidas, mantenimiento e intervenciones que se agregan y se quitan. Plegable: con seis alternativas la pantalla tiene que seguir siendo manejable en un teléfono de 360 px.
- En Flexible, Rígido y Rígido PCA, con resultado, un botón «Llevar a la comparación económica». Lleva las capas con su espesor adoptado y si cumple, sin precios. Si la alternativa ya vino de esa pantalla, actualiza espesores y `cumple` y conserva los precios, el mantenimiento y las intervenciones. La pantalla dice de dónde vino cada una.
- Planilla Excel con el componente que ya existe: hoja `COSTOS`, columnas Alternativa, Año, Concepto, Costo, Usuario y Vida_años. Año 0 es la inversión y «anual» el mantenimiento. Plantilla, importar, pegar y exportar, con los errores por fila. Extiende `Planilla.js` si hace falta; no lo copies.
- Resultado: la decisión en una frase, la tabla de alternativas y los avisos.
- Panel de dibujo: diagrama de flujo de costos (barras por año, hacia abajo el residual), costo por componente en valor presente (inversión, mantenimiento, intervenciones, residual) y valor presente según la tasa, con la tasa adoptada y la de cambio marcadas. Sin planta ni 3D.

Las pantallas existentes no cambian sus datos iniciales ni sus resultados.

## 4. Memoria y CSV

Usa `documentoPavimento` y el estándar. Orden: Datos de entrada, Método y ecuaciones, Desarrollo numérico, **Comparación económica** (en lugar de «Resultados»), Verificaciones, Observaciones.

- Datos de entrada: período, tasa con su fuente, moneda, fecha y fuente de los precios, y cada alternativa con sus partidas e intervenciones.
- Las tres tablas llevan exactamente los encabezados del validador: alternativas; flujo por alternativa, con fila «1 a n» para el mantenimiento y «Total» al final; y sensibilidad con «Elegida».
- El criterio del usuario se cita completo. La decisión empieza con «Se elige «…»» y da el valor presente y la diferencia con la siguiente. Si la elección cambia con la tasa o con los costos del usuario, lo dice ahí mismo.
- Si ninguna cumple, la memoria lo dice y no elige.
- Desarrollo numérico: factores de cada año, inversión por partidas, residual, valor presente, costo anual y tasa de cambio, para todas las alternativas. Cada cuenta se puede repetir con los números impresos (`web/desarrollo.js` las vuelve a calcular).
- Las gráficas del panel van en la memoria, con dos decimales y su unidad monetaria.
- Verificaciones: el nivel de servicio de cada alternativa. En el resumen, la elegida, su valor presente, su costo anual y la diferencia.
- Moneda con dos decimales, punto decimal y sin separador de miles. Años y cantidades enteras sin decimales.
- Todo texto del usuario se escapa en el HTML y en las gráficas. En el CSV, una celda que empiece con `=`, `+`, `-` o `@` no puede abrirse como fórmula.
- CSV con la tabla de alternativas, los flujos y la sensibilidad.

En las memorias de Flexible, Rígido y Rígido PCA no cambia nada.

## 5. Herramientas y pruebas

- `tools/casos_pavimento.js`: tipo `costos`.
- `tools/memorias_pavimento.js`: `costos-fhwa` (el ejemplo de la ficha, a 4 %), `costos-partidas` (tres alternativas, una que no cumple, partidas por espesor y mantenimiento) y `costos-cambio` (la elegida cambia dentro del intervalo). Los dos últimos usan números redondos con moneda «unidades» y fuente «Caso de prueba».
- Pruebas propias: los diez valores publicados y la tasa de 5.29 %, el residual, tasa 0, un caso con dos cambios de elegida, importar y exportar la planilla, llevar un diseño dos veces sin perder precios, y texto malicioso en nombre, concepto y fuente.

## Fuera de alcance

Precios unitarios, base de datos de costos, análisis probabilístico, cálculo de demoras de los usuarios, precios corrientes con tasa nominal, las demás apps y `web/`.
