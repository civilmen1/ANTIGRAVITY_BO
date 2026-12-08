# 075 · FRAVA Agua: alcantarillado sanitario, caudales y red de colectores (NB 688, reglamentos 2007)
Agente: codex
Archivos: apps/frava-agua/src/calc/sanitario.js (nuevo), apps/frava-agua/src/calc/colector.js (nuevo), apps/frava-agua/src/draw/memoriaSanitario.js (nuevo), apps/frava-agua/src/draw/esquemasSanitario.js (nuevo), apps/frava-agua/src/ui/pantallas/Sanitario.js (nuevo), apps/frava-agua/src/ui/menu.js, apps/frava-agua/src/ui/iconos.js, apps/frava-agua/src/ui/variablesDiseno.js, apps/frava-agua/App.js, apps/frava-agua/test/sanitario.test.js (nuevo), apps/frava-agua/test/colector.test.js (nuevo), apps/frava-agua/src/draw/plantaRed.js, apps/frava-agua/test/plantaRed.test.js
Depende de: 074 (integrada).

Pruebas: `codex/tareas/075.pruebas.sh`

## Fuente y rótulo obligatorio

- La fuente es `codex/fuentes/saneamiento-agua-alcantarillado.md` §3: la NB 688 de 2007 y sus reglamentos,
  verificados en el texto oficial.
- **Esa edición fue reemplazada por la NB 688:2023**, cuyo texto no tenemos. Toda pantalla, memoria y lámina de
  alcantarillado lleva el rótulo visible «NB 688 reglamento 2007; verificar contra NB 688:2023».
- **No inventes un caudal mínimo por tramo (1,5 o 2,0 L/s): no está en la NB 688:2007.** El criterio es la
  tensión tractiva.

## 1. Hidráulica de colector circular a sección parcial (`calc/colector.js`, puro)

- `seccionParcial(D, y)` devuelve `{ theta, A, P, RH, T }`, con θ en radianes.
- `manning({ D, S, n = 0.013, Q })` resuelve y por bisección.
  - Si Q es mayor que el Q máximo de la sección (en y/D ≈ 0,938), da error.
  - Devuelve `{ y, yD, v, RH, tau, Qll, Vll }`.
  - Sección llena: V = 0,397/n·D^(2/3)·S^(1/2) y Q = 0,312/n·D^(8/3)·S^(1/2) (NB 688, 2.4.1).
- `tension = ρ·g·RH·S`, con ρ = 1 000 y g = 9,81 (NB 688, 2.4.4).
- `pendienteMinima(D, { tau = 1.0, relacion = 0.15 })` aplica la Tabla 2.11 de la NB 688:
  - Smín(‰) = 0,6684·D⁻¹ para 0,15;
  - Smín(‰) = 0,7976·D⁻¹ para 0,10.
  - Debe reproducir las Tablas 2.9 y 2.10 con ±0,01 ‰.
  - Si tau = 0,6 (tramo inicial), escala con τ: Smín ∝ τ. Anótalo como «proporcional a τ según
    Smín = τ/(ρ·g·RH)», NB 688, 2.4.5.
- `velocidadCritica = 6·√(g·RH)` (NB 688, 2.4.8).
- **Colebrook-White** (NB 688, 2.4.1) es opcional, como método alternativo con la K de la Tabla 2.8. Si lo haces,
  pruébalo.

## 2. Caudales (`calc/sanitario.js`)

**`caudalesSanitarios(d)`:**

- **Entradas:**
  - P (de Población o dato);
  - Dot (l/hab·d, la dotación futura Df de Población);
  - coeficiente de retorno C de 60 a 80 %, por defecto 80;
  - método de M: Harmon (por defecto), Babbit, Flores, Pöpel (Tabla 2.6) o k1·k2;
  - longitud total de la red (m);
  - nivel freático, bajo o alto;
  - material y unión (Tabla 2.5);
  - conexiones erradas de 5 a 10 %, por defecto 10;
  - descargas concentradas ΣQDC (l/s), opcional.
- **Cálculo** (NB 688, 2.3):
  - QMD = C·P·Dot/86 400;
  - QMH = M·QMD;
  - Q_inf = q_inf·L;
  - Q_CE = %·QMH;
  - QDT = QMH + Q_inf + Q_CE + ΣQDC.
- **Coeficiente M:**
  - Harmon se limita a 2 ≤ M ≤ 3,8, con aviso si se recorta.
  - Harmon y Babbit: aviso si P está fuera de 1 000 a 1 000 000 hab.
  - Pöpel: fuera de 5 000 a 250 000 hab.
- **Repartos para la red:**
  - **Caudal unitario por metro de colector:** QDT/L, en l/s·m. Así se reparte en los tramos (contribución por
    longitud). Es criterio de la app salvo que la fuente diga otro método: búscalo en §3 y cítalo.
  - **Para la verificación de autolimpieza en tramos iniciales**, se usa el caudal del tramo. Si es menor que el que
    da Qp/Qll = 0,10, la app aplica la pendiente mínima de la Tabla 2.11 con τ = 0,6 Pa, que es el criterio de
    tramos iniciales.

## 3. Red de colectores (en `sanitario.js`)

**Entrada** con un cuadro multilínea (mismo lector que la 074):

- **Cámaras:** `id x y cotaTerreno [descargaConcentrada_l/s]`.
- **Tramos:** `id camaraAguasArriba camaraAguasAbajo [longitud] [tipoVia: P|V]`. La red es un árbol hacia una
  descarga única (cámara sin tramo aguas abajo).

**Diseño tramo a tramo**, de aguas arriba hacia aguas abajo, en orden topológico:

1. **Caudal del tramo:** contribución propia (q·L), más las descargas concentradas, más la suma de los tramos
   afluentes.
2. **Diámetro:** el menor de la lista comercial de 100, 150, 200, 250, 300, 350, 400, 450, 500 y 600 mm.
   - Mínimo de 100 mm (NB 688, 2.4.3), editable. El usuario puede imponer 150 mm como política local; si lo hace,
     es una decisión suya y no un dato normativo.
   - No puede ser menor que el de ningún tramo aguas arriba.
3. **Pendiente** = máx(Smín de la Tabla 2.11 por τ, pendiente del terreno).
   - La clave cumple el recubrimiento mínimo de la Tabla 2.12 según el tipo de vía: 0,75 m peatonal o 1,00 m
     vehicular.
   - Si la pendiente del terreno es mayor que la máxima (v = 5,0 m/s con el caudal final, NB 688, 2.4.6), se usa
     la máxima y se generan **caídas** en la cámara de aguas abajo.
4. **Tirante:** y/D ≤ 0,75 (NB 688, 2.4.7). Si v > Vc, y/D ≤ 0,50 (2.4.8). Si no cumple, sube el diámetro.
5. **Cotas:**
   - cotas de fondo en las cámaras;
   - empalme por clave cuando cambia el diámetro, como criterio de la app citado como práctica;
   - profundidad de cada cámara.
   - Profundidad > 5 m: aviso (NB 688, 2.5.2).
6. **Caídas** (NB 688, 2.5.10 y Reglamento de inspección):
   - desnivel ≤ 0,40 m: canaleta rápida;
   - hasta 0,75 m: caída libre interior;
   - > 0,75 m: tubería de caída con codo de 90°.
   - Rotula el tipo en la cámara.
7. **Distancia entre cámaras** (fuente §3.7): aviso si L > 70 m en 100–400 mm con limpieza manual, o > 150 m con
   limpieza mecánica.
   - El tipo de limpieza es un selector: manual o mecánica.
   - Cita las dos líneas del Reglamento y de la NB 688, 2.5.5.

**Salida:**

```
{ ok, errores, avisos, caudales, camaras:[{id,x,y,terreno,fondo,profundidad,caida,tipoCaida}],
  tramos:[{id,a,b,L,Q,D,S,y,yD,v,tau,Vc,Qll,cumple}], citas }
```

## 4. Pantalla y salidas

- **Menú:** `sanitario`, «Alcantarillado sanitario», «Caudales, colectores a sección parcial, tensión tractiva y
  cámaras (NB 688 2007)», en el grupo «Alcantarillado sanitario». Entregables `['Memoria', 'Planta', 'Perfil']` e
  ícono.
- **`PanelDiseno`:**
  - «Planta» (`esquemasSanitario.js`): cámaras numeradas, tramos con D-S-L y flecha de sentido;
  - «Perfil» del colector principal, el camino más largo hasta la descarga: terreno, clave y fondo, cámaras y
    caídas;
  - «Sección»: círculo con el tirante del tramo elegido, y/D y τ.
- **`BotonOptimizar`:** mueve solo C (60–80), el % de conexiones erradas (5–10) y los diámetros impuestos.
  - Nunca mueve cotas, topología ni población.
- **Memoria:**
  - rótulo «NB 688 reglamento 2007; verificar contra NB 688:2023» en la cabecera;
  - caudales con fórmulas;
  - tabla de tramos y tabla de cámaras;
  - verificaciones;
  - observaciones;
  - trazabilidad legible;
  - firmas.
  - Formato es-BO, sin «preliminar».
- **Lámina con guitarra, DXF, SWMM y 3D de cámara:** van en la tarea 076.

## 5. Casos de prueba

1. **`pendienteMinima`** reproduce las Tablas 2.9 y 2.10 de la fuente para D = 0,10, 0,20, 0,40 y 1,00, con
   ±0,01 ‰.
2. **`manning`:**
   - D = 0,20, S = 0,00334, Q = 0,15·Qll da y/D ≈ 0,2618 (±0,002), τ ≈ 1,0 Pa (±0,03) y RH/D ≈ 0,1525.
   - Es el caso de la fuente, Tabla 2.11.
3. **Harmon:**
   - P = 10 000 da M = 1 + 14/(4 + √10) = 2,9546;
   - P = 500 da M = 3,8 (recortado) y un aviso.
4. **Caudales:** P = 8 193, Dot = 122,019, C = 0,80, Harmon, L = 5 000 m, freático bajo, PVC con anillo de goma
   (0,00005 l/s·m), CE de 10 %:
   - QMD = 9,2565 l/s;
   - M de Harmon con P = 8,193 miles;
   - QMH, Q_inf = 0,25 l/s, Q_CE y QDT calculados a mano en un comentario.
5. **Red de 5 cámaras en línea** sobre terreno con pendiente del 0,2 %:
   - la pendiente adoptada es Smín > terreno;
   - la profundidad crece aguas abajo;
   - todas las claves cumplen el recubrimiento;
   - τ ≥ 1 Pa en los tramos que no son iniciales.
6. **Terreno al 15 %:** se limita por v ≤ 5 m/s y aparecen caídas con su tipo.
7. **Errores y avisos:**
   - red con ciclo da error;
   - más de una descarga da error;
   - profundidad > 5 m da aviso;
   - L = 90 m con limpieza manual da aviso.
8. **Memoria:** contiene «NB 688 reglamento 2007; verificar contra NB 688:2023» y no lleva «preliminar».

## 6. Correcciones de la 074 encontradas por Claude al revisar (`draw/plantaRed.js`)

Revisé la lámina RD-01 renderizada (`tools/salida/red_cerrada_RD-01.png`). La hidráulica está bien (las presiones coinciden con EPANET/WNTR). La presentación tiene tres defectos:

1. **Rótulo de diámetro encima del tramo vertical.** Hoy el texto se centra a 5 mm del eje (`text-anchor="middle"`). En los tramos casi verticales («Ø 38,10 mm» en D–A y C–B) el texto, de unos 15 mm de ancho, cruza la tubería.
   - Si |uy| > |ux| (tramo más vertical que horizontal), alinea el texto a la izquierda o a la derecha según el lado del desplazamiento, para que empiece a ≥ 2 mm del eje y nunca lo cruce.
   - En SVG eso es `text-anchor` start o end; en DXF, la `alineacion` equivalente. Agrega un campo `ancla` al rótulo; `render` y el DXF lo respetan.
   - Prueba: para cada tramo vertical, la caja estimada del texto (ancho ≈ 0,6·h·n.º de caracteres) no cruza el segmento.
2. **Barra de escala ilegible.** Hoy usa `10 ** floor(log10(factor·42))`. A 1:1250 eso da 10 m, que son 8 mm de papel, y «0» y «10,00 m» se pisan.
   - Elige la distancia en la serie 1-2-5 × 10ⁿ: la mayor que mida ≤ 60 mm de papel y, si existe, ≥ 25 mm.
   - Dibuja la barra en al menos 2 tramos alternados.
   - Rotula sin decimales cuando la distancia es entera: «50 m», no «50,00 m».
   - Prueba: a 1:1250, barra de 25 a 60 mm y texto «50 m».
3. **Rótulo de nudo encima de las tuberías.** «D · 12,9 m» y «C · 12,0 m» quedan sobre los tramos que llegan al nudo.
   - Coloca el rótulo en la bisectriz del mayor ángulo libre entre los tramos que inciden en el nudo, a 5 mm.
   - Prueba: con la malla cuadrada del caso de prueba, ningún rótulo de nudo cruza un tramo (misma caja estimada).

No cambies la hidráulica de `red.js` ni el `.inp`.

## Fuera de alcance

- Pluvial y combinado.
- Estaciones de bombeo.
- Planta de tratamiento.
- Lámina DXF y SWMM (tarea 076).
- Agregar dependencias.
