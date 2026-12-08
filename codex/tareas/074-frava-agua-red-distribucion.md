# 074 · FRAVA Agua: red de distribución abierta y cerrada con exportación a EPANET (NB 689 y Reglamento, 2004)
Agente: codex
Archivos: apps/frava-agua/src/calc/red.js (nuevo), apps/frava-agua/src/draw/epanet.js (nuevo), apps/frava-agua/src/draw/memoriaRed.js (nuevo), apps/frava-agua/src/draw/plantaRed.js (nuevo), apps/frava-agua/src/ui/pantallas/Red.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/tools/casos_agua.js, apps/frava-agua/test/red.test.js (nuevo), apps/frava-agua/test/epanet.test.js (nuevo), apps/frava-agua/src/calc/rompePresion.js, apps/frava-agua/src/calc/tanque.js, apps/frava-agua/test/rompePresion.test.js, apps/frava-agua/test/tanque.test.js
Depende de: 073 (integrada).

Pruebas: `codex/tareas/074.pruebas.sh`

## Fuente

`codex/fuentes/saneamiento-agua-alcantarillado.md`, §2.8 (NB 689, cap. 9, y Reglamento 2.9 a 2.13).

- **Presión estática:** la fuente trae 70 m.c.a. (Norma 9.5.5 y Reglamento 2.9(5)) y 50 m.c.a. en tuberías de
  distribución (Reglamento 2.9(6)), con tolerancias.
  - La app verifica las dos.
  - Superar 50 es un aviso que cita la tolerancia del Reglamento: hasta 10 % del área ≤ 60 y hasta 5 % ≤ 70.
  - Superar 70 es un error.
- **Mougnie:** no se implementa. La fuente marca una errata en el exponente.

## 1. Entrada de datos (celular)

Dos cuadros multilínea con lector probado, que acepta coma decimal, tabulación o punto y coma:

- **Nudos:** `id x y cota [demanda_l/s]`.
  - x e y en metros, en coordenadas locales o UTM.
  - El primer nudo con la marca `R` en la columna de demanda es el **tanque o reservorio**; su cota es el nivel de
    agua mínimo.
- **Tramos:** `id nudoA nudoB [longitud]`.
  - Si la longitud falta, se toma la distancia en planta.
  - Material y C son comunes a todos los tramos, con una columna opcional para cambiarlos por tramo.

**Reparto de la demanda:** si los nudos no traen demanda, se reparte Qdis por **longitud unitaria**, uno de los
métodos de la NB 689, 9.5.1. Cada nudo recibe la mitad de la longitud de sus tramos.

- Qdis = el mayor entre Qmáx.h y Qmáx.d + Qi (NB 689, 9.5.1, p. 72). Se precarga desde Población.
- **Red abierta con menos de 30 conexiones:** la NB 689, 9.5.1, pide simultaneidad. La app avisa que el reparto
  por longitud no aplica y pide demandas por nudo.
- **Caudal mínimo por nudo de consumo:** ≥ 0,10 l/s (NB 689, 9.5.8).

## 2. Motor `calc/red.js`

- **Topología:**
  - se valida la conectividad desde el reservorio;
  - se detectan las mallas, con número ciclomático = tramos − nudos + 1;
  - con 0 mallas, la red es **abierta**: caudales por acumulación desde los extremos y cotas piezométricas desde el
    reservorio;
  - con mallas, es **cerrada**: **Hardy Cross** con la corrección del Reglamento 2.12,
    q = −Σh / (1,85·Σ(h/Q)), y Hazen-Williams de `tuberias.js` (constante 0,2785, como en la 071).
- **Convergencia:** |q| ≤ 0,10 l/s por malla y Σh ≤ 0,10 m por malla (NB 689, 9.5.8). Máximo 200 iteraciones; si
  no converge, es un error.
- **Diámetros:**
  - el diseño automático parte del diámetro mínimo de la NB 689, 9.5.7, según la población (Pf de Población, o
    dato) y el tipo de red;
  - sube el diámetro de los tramos que incumplen velocidad > 2,00 m/s o presión dinámica mínima, empezando por el
    de mayor pérdida unitaria, hasta cumplir o agotar el catálogo.
- **Verificaciones por nudo y por tramo** (con cita):
  - presión dinámica mínima de 5, 10 o 13 m.c.a. según la población;
  - estática máxima según el inicio de esta tarea;
  - velocidad de 0,30 a 2,00 m/s (si v < 0,30 es un aviso, típico en extremos);
  - diámetro mínimo;
  - longitud de secundarias ≤ 300 m alimentadas por un extremo (aviso);
  - pérdidas del orden de 10 m/km (informativo).
- **Salida:**
  `{ ok, errores, avisos, tipo:'abierta'|'cerrada', iteraciones, nudos:[{id,x,y,cota,demanda,piezo,presion,estatica}], tramos:[{id,a,b,L,D,C,Q,v,hf,J}], citas }`.

## 3. Exportar a EPANET (`draw/epanet.js`)

`redEpanetInp(r, meta)` devuelve el texto `.inp` para EPANET 2.2, que abre también la línea OWA 2.3.

**Secciones:**

- `[TITLE]` con el proyecto y «FRAVA Agua»;
- `[JUNCTIONS]` (id, elevación, demanda);
- `[RESERVOIRS]` (id, carga = nivel);
- `[PIPES]` (id, nudo 1, nudo 2, longitud, diámetro en **mm**, rugosidad C, pérdida menor 0, estado Open);
- `[OPTIONS]`:
  - `Units LPS`;
  - `Headloss H-W`;
  - `Trials 200`;
  - `Accuracy 0.001`;
  - `Demand Model DDA`;
- `[COORDINATES]`;
- `[END]`.

Los ids deben tener ≤ 31 caracteres y no llevar espacios ni `;`: sanéalos y anótalo.

**Prueba:**

- re-leer el `.inp` con un analizador mínimo en la prueba: secciones presentes, conteos iguales y unidades LPS;
- comparar con los resultados de la app en el caso de prueba 2. Si `pip install wntr` está disponible en el
  entorno, el script de pruebas puede comparar las presiones con EPANET real (tolerancia de 0,05 m); si no, lo
  omite con un aviso. No agregues dependencias npm.

## 4. Pantalla, planta y memoria

- **Menú:** `red`, «Red de distribución», «Redes abiertas y cerradas (Hardy Cross), presiones, velocidades y
  archivo EPANET (NB 689)». Entregables `['Memoria', 'Planta', 'EPANET', 'DXF']`, con su ícono.
- **`PanelDiseno`:**
  - vista «Planta» (`plantaRed.js`): nudos con su presión y un color según si cumple; tramos con su diámetro; flecha
    de sentido del caudal; norte y escala gráfica;
  - vista «Presiones».
- **Lámina:**
  - lámina A3 de planta con cuadro de nudos y tramos, más DXF, con `laminaA3Html` y `dxfLaminaComun` de canal y la
    escala elegida de `ESCALAS`;
  - si la red no entra en una hoja a 1:2000, se elige la escala necesaria y se rotula.
- **Botón «Archivo EPANET (.inp)»:** se comparte con `compartirDxf` de canal, que sirve para texto, o con una
  función hermana genérica si hace falta; en ese caso anótalo.
- **`BotonOptimizar`:** solo mueve los diámetros, en pasos del catálogo. Nunca mueve la topología, las cotas ni las
  demandas.
- **Memoria:**
  - método;
  - iteraciones y cierre;
  - tablas de nudos y tramos;
  - verificaciones;
  - observaciones;
  - trazabilidad legible: nombres, valores y unidades, no claves internas;
  - firmas.
  - Formato es-BO con decimales razonables, sin «preliminar».

## 5. Casos de prueba

1. **Red abierta:** reservorio a 100 m, línea de 3 tramos de 100 m cada uno, nudos de cota 80 con 1 l/s cada uno.
   - Los caudales son 3, 2 y 1 l/s.
   - Las piezométricas, por Hazen-Williams calculadas a mano en un comentario.
2. **Red cerrada de una malla cuadrada** (4 nudos y el reservorio con su línea):
   - converge, con Σh por malla ≤ 0,10 m;
   - la suma de caudales en cada nudo es 0 (±1e-6);
   - el resultado no depende del sentido inicial supuesto.
3. **Dos mallas:** converge en ≤ 50 iteraciones.
4. **Reparto por longitud:** la suma de las demandas es igual a Qdis.
5. **Errores y avisos:**
   - red desconectada da error;
   - una estática de 65 m da aviso con la tolerancia;
   - una de 75 m da error;
   - v > 2 m/s después del automático da error con el tramo indicado.
6. **EPANET:** secciones, conteos, diámetros en mm, `Units LPS` y `Headloss H-W`.
7. **Lámina y memoria:** pasan `validar_dxf_agua.py` y no llevan «preliminar».

## 6. Correcciones de la 073 encontradas por Claude al revisar

Revisé las láminas `crp_automatica_CRP-01` y `tanque_circular_TA-01`.

1. **Cámara rompe-presión demasiado angosta.**
   - El caso da B = 0,58 m, con L₂ de 0,58 m y L total de 1,73 m. La tapa de inspección es de 0,60 × 0,60 m (la
     misma lámina lo cita), así que no entra en la cámara y no se puede limpiar.
   - Impón una dimensión interior mínima: B ≥ 0,60 m y cada cámara ≥ 0,60 m de largo, para que entre la tapa
     de 0,60 × 0,60 (NB 689, 5.4.4, por analogía).
   - Si el volumen de retención da menos, se agranda la cámara y se informa: «dimensión mínima por inspección;
     el volumen resulta mayor que el de retención».
   - Agrega una prueba con el caso Q = 2 l/s y 5 min.
2. **Limpieza de Ø 12,70 mm (½").**
   - La fórmula del orificio da un tubo impracticable en volúmenes chicos.
   - Usa el mayor entre el diámetro de la fórmula y «un diámetro comercial mayor que la tubería de salida», con la
     regla de la NB 689, 5.4.4, para la limpieza de captaciones, citada por analogía. Aplícalo también al tanque.
   - Agrega una prueba.
3. **Tanque:** «Cota de salida sobre fondo 0,10–0,10 m» es un rango degenerado. Si los dos extremos son iguales,
   muestra un solo valor.

## Fuera de alcance

- Bombeo, válvulas reductoras y simulación en período extendido.
- Agregar dependencias npm.
