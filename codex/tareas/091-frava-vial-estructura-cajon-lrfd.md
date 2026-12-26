# 091 · FRAVA Vial: estructura de la alcantarilla cajón (AASHTO LRFD), pantalla y memoria
Agente: codex
Archivos: apps/frava-vial/src/calc/cajonEstructura.js (nuevo), apps/frava-vial/src/draw/memoriaEstructura.js (nuevo), apps/frava-vial/src/ui/pantallas/Estructura.js (nuevo), apps/frava-vial/src/ui/datos.js, apps/frava-vial/src/ui/menu.js, apps/frava-vial/App.js, apps/frava-vial/tools/casos_vial.js, apps/frava-vial/tools/memorias_vial.js, apps/frava-vial/test/cajonEstructura.test.js (nuevo), apps/frava-vial/test/memorias.test.js
Depende de: 090 (integrada).
Pruebas: `codex/tareas/091.pruebas.sh`

## Pedido del usuario

> «Vamos con la APP 8 del ranking.» «Luego sin parar hasta terminar todas las app.»

La app 8 es la alcantarilla cajón y la cuneta. La 089 y la 090 dejaron la hidráulica. Esta tarea agrega el **diseño
estructural del cajón de hormigón armado**: cargas, marco, envolvente de combinaciones, armadura, cortante, fisuración
y presión sobre el suelo. Las láminas van en la 092.

Lee antes de escribir código:
- `codex/ESTANDAR-ENTREGABLES.md`: memoria, citas y «sin preliminar».
- `apps/frava-vial/tools/validar_estructura.py`. Lo escribió Claude y **no lo modifiques**. Es la referencia
  independiente: define el contrato de salida, los nombres de campos y cada comprobación.
- `src/calc/cajonHidraulica.js`, `src/draw/memoriaCajon.js`, `src/draw/documentoVial.js`, `src/ui/datos.js` y
  `src/ui/pantallas/Cajon.js`: reutiliza sus patrones (`documentoVial`, `tablaVial`, `CalculoVial`, `DatosNumericos`).

## Base normativa

La ABC remite el diseño estructural de puentes y obras afines a AASHTO LRFD. Esta tarea usa **AASHTO LRFD 7.ª ed.
(2014)**, a través de las fuentes de la tabla. La memoria lo declara y agrega esta nota: «Las ediciones posteriores
renumeran los artículos (p. ej. 5.7.3.4 → 5.6.7); verificar contra la edición exigida por el contrato».

| Fuente | Qué se toma |
|---|---|
| **R1** · Rodríguez Serquén, A. *Puentes con AASHTO-LRFD 2014 (7th Ed.)*, Perú, 2016 | camión y tándem (p. 14); m = 1.20 (p. 15); IM enterrado Ec. 3.6.2.2-1 (p. 15); φ (pp. 91-92); Mn (p. 75); acero mínimo 1.33Mu o Mcr = 1.1 fr Sc, fr = 2.01√f'c kg/cm² (p. 90); Vc = 0.53√f'c bv dv kg/cm² y dv ≥ 0.72h (p. 98); fisuración Ec. 5.7.3.4-1 (p. 89) con fss ≤ 0.6fy (p. 116); temperatura Ec. 5.10.8.2-1 con 2.33–12.70 cm²/m (p. 88); separación ≤ 1.5h y ≤ 45 cm (Art. 5.10.3.2); Ec = 15 300√f'c kg/cm², Es = 2.04·10⁶ kg/cm² (p. 79) |
| **R2** · Iowa DOT, *CulvertCalc User Manual* (ROSAP dot/66059, LRFD 5.ª ed.), Apéndice A | γ de Resistencia I y η: DC 1.25/0.90, EV 1.30/0.90 con η = 1.05, EH 1.35/1.00 con η = 1.05, LL+IM 1.75, LS 1.75; Fe ≤ 1.15 con relleno compactado junto a los muros y ≤ 1.40 sin compactar; llanta de 10 in paralela a la luz y 20 in perpendicular; altura equivalente de LS por defecto 2 ft; materiales por defecto (γsuelo 1920 kg/m³, φ' 30°, f'c 28 MPa); recubrimientos (50 mm losa y muros, 60 mm cara superior e interior de la losa inferior, 90 mm cara inferior) |
| **R3** · LTRC (Louisiana), informe 2024 (ROSAP dot/73769), Ec. [1] y [2], y Missouri DOT (ROSAP dot/27024), Ec. 1 | distribución de la rueda en el relleno (Art. 3.6.1.2.6 y 4.6.2.10): con relleno ≤ 0.60 m, E = 96 + 1.44S (in, S en ft) → **E = 2.438 + 0.12S (m)**; LLDF = 1.15 con relleno granular seleccionado y 1.0 en los demás casos |
| **R4** · Estudio TESA Guayaramerín–Puente Mamoré, «MCAL EST ALCANTARILLAS» (2011), en el Drive del usuario | precedente boliviano: Fe = 1 + 0.20·H/Bc (Marston-Spangler) con los mismos topes; empuje lateral con ka de Rankine (φ 29° → ka = 0.347). Usaba AASHTO Standard con HS20-44+25 %: **no se mezclan** sus factores con LRFD |

Las conversiones de R1 a SI son exactas, con 1 MPa = 10.19716 kg/cm². Dan fr = 0.63√f'c (MPa), Vc = 0.166√f'c·b·dv
(MPa, mm) y la constante de fisuración 1 250 000/10.19716 = 122 583 (mm·MPa). Ec y Es se convierten igual.

## 1. Motor `src/calc/cajonEstructura.js`

`calcularCajonEstructura(datos) → { ok, errores, resultado }`, como `calcularCajonHidraulica`.

### Entrada (m, kN/m³, MPa, grados, kPa, mm)

| Campo | Obligatorio | Por defecto | Validación |
|---|---|---|---|
| `luz` (claro libre S por celda), `altura` (alto libre H) | sí | — | > 0 |
| `espesorLosaSuperior`, `espesorLosaInferior`, `espesorMuro` (todos los muros iguales) | sí | — | 0.10 a 1.00 m |
| `relleno` (Hf, desde la rasante hasta la cara superior de la losa, con el pavimento incluido) | sí | — | ≥ 0 |
| `celdas` | no | 1 | entero de 1 a 6 |
| `gammaConcreto`, `gammaSuelo` | no | 24.0 (R4) y 18.83 (R2: 1920 kg/m³) | > 0 |
| `phiSuelo` | no | 30 (R2) | de 0 a 50 |
| `k` | no | null: ka de Rankine = tan²(45° − φ/2) (R4) | si se da, 0 < k < 1 |
| `fc`, `fy` | no | 28 (R2) y 420 (R4) | fc de 17 a 52; fy de 280 a 520 |
| `compactado` (relleno compactado junto a los muros) | no | true | booleano |
| `rellenoGranular` (relleno granular seleccionado) | no | true | booleano |
| `heq` (altura equivalente de LS) | no | 0.61 (R2: 2 ft) | ≥ 0 |
| `gammaE` (exposición) | no | 1.00 (clase 1; 0.75 = clase 2) | 0.75 o 1.00 |
| `qadm` (presión admisible del suelo) | no | null | > 0 |
| `recubrimientos` `{losaSuperior, muros, losaInferiorInterior, losaInferiorExterior}` | no | 50, 50, 60 y 90 mm (R2) | de 25 a 150 |

Si un dato obligatorio falta o es inválido, devuelve `ok: false` y un error en español por cada campo.

### Cargas (por metro de alcantarilla) → `resultado.cargas`

- Geometría de ejes:
  - `Lc` = S + tw;
  - `Hc` = H + (ts + tb)/2;
  - `Ltot` = celdas·Lc;
  - `Bc` (ancho exterior) = Ltot + tw.
- `Fe` = mín(1 + 0.20·Hf/Bc, 1.15 si `compactado`, si no 1.40) (R2, R4).
- `EV` = Fe·γs·Hf y `DCsup` = γc·ts (kPa), ambos sobre la losa superior.
- `k` = el dato o ka de Rankine.
- `pEHsup` = k·γs·(Hf + ts/2) y `pEHinf` = k·γs·(Hf + ts/2 + Hc): empuje en los nudos de los muros exteriores, lineal entre
  ellos y hacia adentro en ambos lados.
- `pLS` = k·γs·heq, uniforme en los muros exteriores.
- `IM` = máx(0, 0.33·(1 − 0.41·Hf)) (R1, Ec. 3.6.2.2-1, DE = Hf en m). Se guarda como fracción.
- Carga viva:
  - **Vehículos (R1):**
    - camión de 3 ejes, de 3.63 T, 14.52 T y 14.52 T (× 9.80665 kN), con separaciones de 4.27 m y 4.27 m;
    - tándem de 2 ejes de 11.34 T, separados 1.20 m.
  - **Tránsito:** paralelo a la luz. Hay un solo carril cargado, con m = 1.20.
  - `Es` = 0.254 + LLDF·Hf: largo de la huella paralelo a la luz (R2, R3).
  - **Ancho perpendicular `Eperp` y carga por metro de un eje de peso P:**
    - si Hf ≤ 0.60 m: Eperp = 2.438 + 0.12·S y la intensidad es (P/2)/Eperp (R3, Ec. [1]);
    - si Hf > 0.60 m: wp = 0.508 + LLDF·Hf.
      - Si wp < 1.80 m, las ruedas no se superponen: Eperp = wp y la intensidad es (P/2)/wp.
      - Si no, Eperp = 1.80 + wp y la intensidad es P/(1.80 + wp). El valor 1.80 m es la separación de ruedas (R1, p. 14).
  - **Presión de un eje:** q = intensidad/Es·(1 + IM)·m. `qLLmax` es la del eje de 14.52 T.
  - **Huellas:** cada huella es un rectángulo de largo Es, centrado en el eje y **recortado** a [0, Ltot]. Las de ejes
    distintos se suman donde se superponen.
  - **Posiciones:** el primer eje se ubica en x0 = −(largo del vehículo) + i·Lc/20, i = 0, 1, …, mientras x0 ≤ Ltot.
    Se usa cada posición que deja alguna huella sobre la losa. Son exactamente las del validador.
- **Omisiones**, que van a «Observaciones»:
  - la carga de carril;
  - el segundo carril;
  - el agua dentro del cajón.

### Marco

- Marco plano por metro, con nudos rígidos en los ejes:
  - nudos inferiores en (i·Lc, 0) y superiores en (i·Lc, Hc), con i = 0…celdas;
  - elementos de losa inferior, losa superior y muros;
  - EA y EI con A = t e I = t³/12 por metro;
  - E = Ec de R1. Con un solo material, su valor no cambia los esfuerzos.
- El peso de los muros va como carga vertical en cada nudo inferior. El peso de la losa inferior no produce flexión:
  queda fuera del marco y entra solo en la presión sobre el suelo.
- **Reacción del suelo:** es lineal sobre la losa inferior, en [0, Ltot], y equilibra la resultante vertical V y el
  momento Mc de las cargas del caso respecto del centro:
  q(x) = V/Ltot + 12·Mc·(x − Ltot/2)/Ltot³.
  Así cada caso queda autoequilibrado. Los apoyos ficticios solo impiden el movimiento de cuerpo rígido.
- **Casos unitarios:** DC, EV, EH, LS y uno por posición de LL. Se combinan por superposición.

### Envolvente → `resultado.elementos`

- **Grupos:** `losaSuperior`, `losaInferior`, `muroExterior` y `muroInterior` (este último solo con 2 o más celdas). Un
  grupo reúne todos sus elementos.
- **Secciones de flexión:** entre las caras de los apoyos, a tw/2 del nudo en las losas y a tb/2 y ts/2 en los muros.
  Se toman 201 puntos uniformes, incluidas ambas caras.
- **Secciones de cortante:** a dv = 0.72·h de cada cara.
- **Signo:**
  - `MuPos` y `MsPos` son la tracción en la cara **interior** de la celda;
  - `MuNeg` y `MsNeg` son la tracción en la cara **exterior**;
  - en el muro interior, «interior» es la cara derecha;
  - todos se dan como magnitudes ≥ 0.
- **Resistencia I**, para cada sección y cada sentido:
  - por cada carga, se toma la mayor contribución entre γmín·efecto y γmáx·efecto, con γmáx ya multiplicado por η
    (DC 0.90/1.25; EV 0.90/1.365; EH 1.00/1.4175; LS 0/1.75);
  - más 1.75·máx(0, la peor posición de LL).
- **Servicio I:** γ = 1, LS solo si desfavorece y la peor LL.
- `Vu` es la mayor magnitud de cortante de Resistencia I en las secciones de cortante.
- `phiVc` = 0.90·0.166·√f'c·1000·0.72h/1000 (kN/m), sin estribos. `cumpleCorte` = Vu ≤ φVc.

### Armadura por cara → `elementos.<grupo>.caras.{interior, exterior}`

- **Recubrimiento:**
  - losa superior: `losaSuperior` en ambas caras;
  - muros: `muros`;
  - losa inferior: la cara interior es la superior (`losaInferiorInterior`) y la exterior es la inferior
    (`losaInferiorExterior`).
- Se prueban barras de Ø 10, 12, 16, 20 y 25 mm, en ese orden. Con cada una:
  - d = h − rec − db/2 y dc = rec + db/2;
  - `AsReq` es el área para φMn = Mu, con φ = 0.90 y bloque rectangular 0.85f'c:
    As = 0.85f'c·b·d/fy·(1 − √(1 − 2Mu/(φ·0.85f'c·b·d²))), con b = 1000 mm;
  - `AsMin` es el área para φMn = mín(1.33Mu, Mcr), con Mcr = 1.1·0.63√f'c·b·h²/6. Si Mu = 0, vale 0;
  - `AsTemp` = mín(máx(1000·0.75·h/(2fy), 233), 1270) mm²/m, porque b ≫ h en una losa de alcantarilla;
  - As de diseño = máx(AsReq, AsMin, AsTemp);
  - s = mín(⌊Ab·1000/As_dis/25⌋·25, ⌊mín(1.5h, 450)/25⌋·25) mm;
  - fisuración:
    - n = Es/Ec;
    - sección fisurada con ρ = As/(b·d), k = √(2ρn + (ρn)²) − ρn y j = 1 − k/3;
    - fss = Ms/(As·j·d);
    - βs = 1 + dc/(0.7(h − dc));
    - `sFisura` = 122 583·γe/(βs·fss) − 2dc;
  - mientras s ≥ 100 mm, se acepta s si s ≤ sFisura y fss ≤ 0.6fy. Si no, s baja de a 25 mm. Si se llega a s < 100,
    se pasa a la barra siguiente.
- La primera barra que cumple se reporta: `{d, AsReq, AsMin, AsTemp, barra: {diam, sep}, As, fss, sFisura,
  cumple: true}`. Si ninguna cumple: `{cumple: false}` y un aviso que pide más espesor.

### Presión sobre el suelo → `resultado.presionSuelo`

- **Carga fija:** W = (DCsup + EV)·Ltot + (celdas + 1)·γc·tw·H + γc·tb·Bc.
- **qmax:** es W/Bc o, si da más, el máximo sobre las posiciones de LL de (W + V_LL)/Bc + 6·|Mc_LL|/Bc², donde V_LL y
  Mc_LL son la resultante y el momento de la LL respecto del centro (Servicio I).
- `cumple` = qmax ≤ qadm, o null sin qadm.

### Resultado global

- `cumple` = todas las caras cumplen y todo `cumpleCorte` es verdadero y (sin qadm o la presión cumple).
- `avisos` explica cada incumplimiento, por ejemplo: «Losa superior: Vu = 166.1 kN/m > φVc = 123.2 kN/m. Aumentar el
  espesor».
- `notas` lleva las omisiones y simplificaciones de arriba, y además:
  - «El cortante usa Vc general sin estribos (R1, p. 98). Es conservador frente a la expresión propia de losas de cajón
    (Art. 5.14.5.3), que no se aplica por no estar verificada en las fuentes disponibles.»;
  - «Diseño a flexión sin el aporte de la fuerza axial.»

## 2. `tools/casos_vial.js`

Agrega `tipo: 'estructura'` → `calcularCajonEstructura`. No cambies los otros tipos.

## 3. Memoria `src/draw/memoriaEstructura.js`

`memoriaEstructuraHtml(d, r, meta)` con `documentoVial`, código `FV-EST…` y título «Memoria · Estructura de alcantarilla
cajón». Secciones en este orden:

1. **Datos de entrada** (`filasEntrada`, con los recubrimientos).
2. **Método y ecuaciones**: base normativa (AASHTO LRFD 7.ª ed. y la nota de edición) y las fuentes R1 a R4 por nombre.
   Deben aparecer los textos «AASHTO LRFD», «Rodríguez» y «CulvertCalc».
3. **Cargas**: Fe (3 decimales), EV, DCsup, k, pEHsup, pEHinf, pLS, IM (%), Es, Eperp y qLLmax, con sus unidades.
4. **Solicitaciones**: tabla por grupo con MuPos, MuNeg, Vu, φVc, MsPos y MsNeg.
5. **Armadura**: tabla por grupo y cara con d, AsReq, AsMin, AsTemp, As, la barra como `Ø{diam} c/{sep en cm}` y fss
   y sFisura.
   - Separación en cm sin decimales si es entera, si no con 1 decimal: `Ø12 c/15`, `Ø10 c/12.5`.
   - Agrega la armadura longitudinal (de distribución) como AsTemp por cara.
6. **Verificaciones**: corte por grupo, fisuración y presión sobre el suelo.
   - Dice «Cumple» o «No cumple». Si falla por cortante, la palabra «cortante» aparece en esa sección.
7. **Observaciones**: avisos y notas.

Sin «preliminar». Firma `FRAVA Vial v…`.

## 4. Pantalla `src/ui/pantallas/Estructura.js` y menú

- **Pantalla:**
  - obra nueva «Estructura del cajón» en el grupo «Drenaje vial» del menú (`src/ui/menu.js`, `App.js`), con el mismo
    patrón de `Cajon.js` (`useHerramienta`, `CalculoVial`, `DatosNumericos`);
  - los campos y los textos de ayuda van en `datos.js`, como los demás, con `inicialEstructura` y
    `formularioEstructura`;
  - **ejemplo inicial:** el caso `tesa-1x1.5` del validador (S = H = 1.50 m, espesores de 0.25 m, Hf = 2.50 m,
    γs = 21.6, φ = 29°, f'c = 21, fy = 420);
  - opciones booleanas (`compactado`, `rellenoGranular`) y `gammaE` con `Opciones` (Clase 1 / Clase 2).
- **Resultados en pantalla:**
  - cargas principales;
  - por grupo: MuPos, MuNeg, Vu/φVc y la barra de cada cara;
  - presión sobre el suelo y el veredicto.
- Botones «Ver memoria» y «Descargar memoria (PDF)», como en la pantalla del cajón.

## 5. `tools/memorias_vial.js`

Además de las 5 memorias actuales, genera:
- `estructura-tesa`, con la entrada del caso `tesa-3x3x1.5` del validador;
- `estructura-relleno-bajo`, con la entrada del caso `relleno-bajo`.

Cada una lleva su `.html` y su `.json` `{tipo: 'estructura', entrada, resultado}`.

## 6. Pruebas `test/cajonEstructura.test.js`

- **Caja de una celda con carga uniforme arriba y reacción uniforme abajo:** el momento en la esquina es
  wL²/12/(1 + Hc·Is/(Lc·Iw)), con un error menor a 1 % (despreciando la deformación axial).
- `Fe`: tope 1.15/1.40.
- `IM`: 0 para Hf ≥ 2.44 m.
- `Eperp`: cambia de fórmula en Hf = 0.60 m.
- La reacción del suelo equilibra cada caso: ΣFy y ΣM ≈ 0.
- Elección de barra: con Mu grande pasa de Ø10 a una barra mayor; con un espesor insuficiente da `cumple: false` con
  aviso.
- Entradas inválidas → errores.
- La memoria (`test/memorias.test.js`): secciones en orden, citas y «No cumple … cortante» en `estructura-tesa`.

## Pruebas de aceptación

`bash codex/tareas/091.pruebas.sh`. Tienen que pasar todas, también las de Canal y Agua y la exportación Android.

## Fuera de alcance

- Láminas DXF y la exportación a Civil 3D: tarea 092.
- Aleros y cabezales.
- Sismo.
- Agua interior.
- Carga de carril.
- El Art. 5.14.5.3.
- No modifiques `tools/validar_*.py`, `.github/`, `AGENTS.md` ni `codex/revisiones/`.
- No cambies la hidráulica (089/090).
- Si crees que una fórmula de esta especificación está mal, dilo en el PR con la fuente; no la cambies.
