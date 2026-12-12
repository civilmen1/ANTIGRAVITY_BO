# 071 · FRAVA Agua: obra «Aducción por gravedad» (NB 689 y su Reglamento, 2004)
Agente: codex
Archivos: apps/frava-agua/src/calc/aduccion.js (nuevo), apps/frava-agua/src/calc/tuberias.js (nuevo), apps/frava-agua/src/draw/memoriaAduccion.js (nuevo), apps/frava-agua/src/draw/perfilAduccion.js (nuevo), apps/frava-agua/src/ui/pantallas/Aduccion.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/test/aduccion.test.js (nuevo), apps/frava-agua/test/tuberias.test.js (nuevo), apps/frava-agua/src/draw/graficosPoblacion.js, apps/frava-agua/src/draw/memoriaPoblacion.js, apps/frava-agua/test/poblacion.test.js
Depende de: 070 (integrada).

Pruebas: `codex/tareas/071.pruebas.sh`

## Contexto

- **Fuente única de criterios:** `codex/fuentes/saneamiento-agua-alcantarillado.md` §2.6, verificada en el texto
  oficial de la NB 689 y su Reglamento, diciembre 2004.
- Cada criterio mostrado lleva su cita: documento, numeral y página.
- Reutiliza lo que hizo la 070: la estructura, `useHerramienta`, `PanelDiseno`, `BotonOptimizar` y los helpers de la
  memoria. Lee también `apps/frava-canal/src/draw/perfilRemanso.js`, que es el patrón para dibujar un perfil.

## 1. `src/calc/tuberias.js`: hidráulica de tuberías a presión (CommonJS puro)

**Tablas** del Reglamento de la NB 689, transcritas tal cual de la fuente:

- `MATERIALES`: `{ pvc, pead, aceroGalv, aceroRev, asbesto, hfNuevo, hfDuctil }`, cada uno con:
  - `C`: Hazen-Williams, Tabla 13, p. 149;
  - `k_mm`: rugosidad, Tabla 9, p. 146;
  - `vMax`: velocidad máxima, Tabla 6.2 de la NB 689, p. 47;
  - `E`: módulo de elasticidad, Anexo E, p. 200, si existe para ese material.
  - Materiales sin dato en una tabla: `null`. No los inventes.
  - El PEAD no tiene E en el Anexo E. Para golpe de ariete, pídeselo al usuario como dato del fabricante.
- `VISCOSIDAD`: Tabla 12 (0, 10, 15 y 20 °C), con interpolación lineal.

**Pérdida de carga:**

- `perdidaHW({ Q, D, C, L })`. Despeja J de `Q = 0,2785·C·D^2,63·J^0,54` (SI: Q en m³/s, D en m).
  - El Reglamento imprime 0,28. Usa 0,2785, que es la constante exacta en SI, y anota en la memoria «0,28 en el
    Reglamento, p. 148; 0,2785 constante SI».
- `perdidaDW({ Q, D, k, L, nu })`:
  - f laminar = 64/Re si Re < 2 000;
  - si no, Swamee-Jain como semilla y 3 iteraciones de Colebrook.
  - Devuelve `{ hf, f, Re, v }`.
- **No implementes Flamant:** la fuente marca erratas en su fórmula impresa.

**Golpe de ariete** (Reglamento 3.6 y Anexos D y E):

- `celeridad({ D, e, E, K = 2.10e8 kgf/m², rho })` sigue el Anexo E. Cuida las unidades (kgf/m² → Pa) y prueba con un
  valor calculado a mano.
- `tiempoCritico = 2L/a`.
- No implementes una fórmula de sobrepresión que no esté en la fuente.
- Avisos de «estudio detallado de golpe de ariete» cuando se cumpla alguna de las condiciones del Reglamento 3.6:
  - L < 20 × carga;
  - v > 1,00 m/s;
  - presión > 2/3 de la admisible.

**Catálogo de diámetros:**

- `DIAMETROS_PVC`: diámetros nominales 1/2", 3/4", 1", 1 1/4", 1 1/2", 2", 2 1/2", 3", 4", 6", 8" y 10", con su
  equivalente en mm.
- **Diámetro interior:** por defecto es el nominal, con el aviso fijo «diámetro interior = nominal; reemplazar por
  el interior del catálogo del fabricante».
- **Clases de presión** (dato del fabricante): `[['6', 60], ['9', 90], ['10', 100], ['15', 150]]` en m.c.a. de
  presión de trabajo. El usuario puede escribir otra.

## 2. `src/calc/aduccion.js`: `calcularAduccion(d)`

**Entradas:**

- **Perfil:** lista de puntos `[progresiva m, cota terreno m]`, de 2 a 200, con progresiva estrictamente creciente.
- **Extremos:**
  - nivel de agua en la captación (cota inicial), que por defecto es la cota del primer punto;
  - cota de llegada al tanque, por defecto la del último punto.
- **Caudal:** Q en l/s, que por defecto viene de la obra Población: Qmáx.d.
  - El campo explica que la aducción por gravedad a tanque usa Qmáx.d (NB 689, 6.4.1, p. 45).
  - Si llega directo a la red, usa Qmáx.h.
- **Tubería:**
  - material;
  - método, HW (por defecto) o DW;
  - temperatura, por defecto 15 °C;
  - clase o presión de trabajo;
  - diámetro: «automático», o uno o dos diámetros impuestos con la longitud del primero;
  - espesor e, solo para la celeridad;
  - recubrimiento, 0,60 o 1,00 m (NB 689, 6.5.1).

**Cálculo:**

1. **Diseño automático:** busca el menor diámetro comercial que cumpla con la carga disponible, con la presión
   mínima y con la velocidad entre 0,30 m/s y `vMax`.
   - La carga disponible es la cota inicial menos la de llegada, menos la presión residual de llegada (0 si llega a
     un tanque a presión atmosférica).
   - Ofrece también la **combinación de dos diámetros consecutivos** que agota exactamente la carga disponible:
     L1 + L2 = L y hf1 + hf2 = H. Es el método clásico de combinación de diámetros; cita «práctica de diseño,
     criterio de la app».
2. **Línea piezométrica y presiones en cada punto del perfil:**
   - presión dinámica = cota piezométrica − (terreno − recubrimiento − D);
   - presión estática = cota estática − cota de la tubería.
3. **Cámaras rompe-presión:**
   - Recorre el perfil. Cuando la estática alcanza el 80 % de la presión de trabajo (NB 689, 6.4.8), ubica una
     cámara en la progresiva interpolada donde la estática vale exactamente ese límite.
   - La estática vuelve a 0 en esa cota (nivel libre de la cámara) y sigue el recorrido.
   - Cada cámara reinicia también la línea piezométrica dinámica.
   - El Reglamento no fija un desnivel; ubícalas solo por presión, como dice la fuente.
4. **Válvulas:**
   - de aire en los máximos locales de la tubería y de purga en los mínimos locales (NB 689, 6.5.2);
   - omite la de aire donde la fuente lo permite (tanque más bajo y bolsón ≥ 10 m bajo el nivel dinámico);
   - tamaños: ventosa de D/4 a D/6, con mínimo 50 o 75 mm; purga de D/4 a D/3, con mínimo 75 mm si D > 100 mm.
5. **Verificaciones**, cada una con su cita:
   - presión dinámica ≥ 2 m.c.a., salvo los extremos ligados a tanque o cámara;
   - piezométrica ≥ 2,00 m sobre la clave y ≥ 1,00 m sobre el terreno (Reglamento 3.5.11);
   - velocidad de 0,30 m/s a `vMax`, y aviso si > 1,50 m/s por golpe de ariete;
   - estática ≤ 0,8 × presión de trabajo después de las cámaras;
   - pendiente mínima de 0,04 % (Reglamento 3.5.7), como aviso;
   - **cambio climático:** aviso fijo de que el caudal de la fuente en estiaje debe ser ≥ Qmáx.d. Si el usuario da
     el caudal de estiaje, compáralo (sin factor inventado).

**Salida:**

```
{ ok, errores, avisos, entrada, D, tramos:[{desde,hasta,D,material,hf,v,J}], puntos:[{x, terreno, tubo, piezo, estatica, pDin, pEst}],
  camaras:[{x, cota}], valvulasAire:[{x,cota,D}], purgas:[{x,cota,D}], celeridad, tiempoCritico, citas }
```

**Errores:**

- perfil con menos de 2 puntos o progresivas no crecientes;
- Q ≤ 0;
- carga disponible ≤ 0;
- ningún diámetro del catálogo cumple; di cuál fue el más cercano y por qué falló.

## 3. Pantalla `Aduccion.js` y menú

- Agrega en `menu.js`:
  `{ id: 'aduccion', titulo: 'Aducción por gravedad', descripcion: 'Diámetro, línea piezométrica, presiones, cámaras rompe-presión y válvulas (NB 689).', grupo: 'Agua potable', entregables: ['Memoria', 'Perfil'] }`.
  Agrega también su ícono: una tubería que baja con una cámara.
- **Perfil en el celular:** `TextInput` multilínea donde cada línea es «progresiva cota», separada por espacio,
  tabulación o punto y coma. Así se puede pegar desde Excel. Debajo, «N puntos leídos».
  - La función de lectura está en `aduccion.js` (`leerPerfil(texto)`), probada, y acepta coma decimal.
- **`PanelDiseno`:**
  - vista «Perfil»: `src/draw/perfilAduccion.js`, un SVG con el terreno, la tubería, la piezométrica, la estática, las
    cámaras, las válvulas y la exageración vertical rotulada;
  - vista «Presiones»: barras de la presión dinámica por punto, con las líneas límite.
- **`BotonOptimizar`:** solo mueve la clase de tubería y el diámetro impuesto.
  - Nunca mueve el perfil, las cotas ni Q.
- **Memoria `memoriaAduccion.js`:**
  - datos y método con la fórmula;
  - tabla de tramos y tabla de puntos (si hay más de 40, resumida a los puntos notables);
  - cámaras y válvulas;
  - verificaciones con OK u observación;
  - celeridad y Tr;
  - observaciones y trazabilidad de fuentes;
  - firmas.

## 4. Casos de prueba

Tolerancia de 1e-4 relativa salvo que se indique otra.

1. **`perdidaHW`**, Q = 0,010 m³/s, D = 0,100 m, C = 140, L = 1 000 m:
   - J = (Q/(0,2785·C·D^2,63))^(1/0,54);
   - calcula y fija el valor en la prueba, mostrando el cálculo en un comentario.
2. **`perdidaDW`**, mismo caso con k = 0,01 mm y ν = 1,141e-6 m²/s:
   - Re = 4Q/(πDν);
   - Colebrook converge; comprueba que |f − f(Colebrook)| < 1e-6.
3. **Perfil recto descendente** de 0/3 000 a 2 000/2 700 con PVC clase 9:
   - estática total de 300 m y límite 0,8·90 = 72 m;
   - debe ubicar 4 cámaras, en las progresivas donde la estática llega a 72 m: 480, 960, 1 440 y 1 920 m;
   - antes de fijar los números, ajústalos considerando el recubrimiento y documenta el cálculo.
4. **Perfil con un alto intermedio:** debe dar una válvula de aire en el máximo y purgas en los mínimos.
5. **Errores:** sin carga disponible da error; con D impuesto demasiado chico, la presión resulta < 2 m y da aviso
   (o error si la piezométrica corta el terreno).
6. **`leerPerfil`:** lee «0;3000\n100,5 2990,2» como `[[0, 3000], [100.5, 2990.2]]`.
7. **Memoria:**
   - contiene «NB 689» y «Reglamento»;
   - con un caso que cumpla todo, no lleva la palabra «Observaciones»;
   - no lleva la palabra «preliminar».

## 5. Correcciones de la 070 encontradas por Claude al revisar
- `graficosPoblacion.svgProyeccion`: el año del eje sale «2.046»; los años van sin separador de miles. Los
  rótulos del eje Y y la leyenda muestran fracciones de habitante («8.243,606»): la población se muestra **entera**
  (redondeo hacia arriba, que es conservador) en gráficos y memoria. El motor conserva el valor real para los caudales.
- `memoriaPoblacionHtml`: la numeración de secciones es incoherente: «5. TRAZABILIDAD» y «8. CONTROL DEL
  DOCUMENTO» aparecen numeradas y las demás no. Numera todas en orden o ninguna; sigue la memoria de canal.
- La barra «Qi» con 0 l/s cuando no se considera incendio: omítela y escribe «Incendio no considerado» debajo.
- Agrega pruebas para estos tres puntos.

## Fuera de alcance

- La lámina A3/DXF del perfil con guitarra y el 3D: van en la tarea 072.
- Bombeo.
- Fórmulas de sobrepresión no citadas.
- Agregar dependencias.
