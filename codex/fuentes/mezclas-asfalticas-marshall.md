# Ficha de fuentes: diseño de mezclas asfálticas en caliente, método Marshall

| Abrev. | Documento | Uso |
|---|---|---|
| **UN-06** | L. R. Vásquez Varela, «Perfil y propiedades. Método Marshall para el diseño de mezclas asfálticas en caliente», Universidad Nacional de Colombia, sede Manizales (PDF «05-03-06», 35 diapositivas, en el Drive del usuario) | Procedimiento, criterios, ejemplo resuelto y ventana de diseño |
| **UN-05** | Mismo autor, «Diseño de mezclas asfálticas en caliente», parte 02 (PDF «05-03-05», 34 diapositivas) | Relaciones volumétricas |

Las dos citan **Asphalt Institute, MS-2, 6.ª edición**, e **INVÍAS 2022, artículo 450**. El texto de MS-2 no se tuvo a la vista: se cita «MS-2, 6.ª ed., según UN-06, diap. n».
**No se encontró** la especificación boliviana (ABC) para carpeta asfáltica. No se inventa: los límites son editables y la memoria dice «verificar con el pliego del proyecto».

## 1. Contenido inicial de asfalto (UN-06, diap. 5 y 6)

P = 0.035·a + 0.045·b + K·c + F, en % del peso de la mezcla.
a: % retenido en 2.36 mm. b: % que pasa 2.36 mm y se retiene en 0.075 mm. c: % que pasa 0.075 mm.
K = 0.15 si c está entre 11 y 15 %; 0.18 entre 6 y 10 %; 0.20 si es menor o igual que 5 %. F de 0 a 2 % según la absorción; 0.7 % sin datos.
Entre 5 y 6 %, y entre 10 y 11 %, la fuente no da K: se interpola y se avisa. Sobre 15 % queda fuera de la fórmula.
Ejemplo: a = 59, b = 35, c = 6, K = 0.18, F = 0.7 → P = 5.42 %.
Se ensayan al menos dos contenidos por debajo y dos por encima, cada 0.5 %, con tres briquetas por contenido.

## 2. Volumetría (UN-05, diap. 24 a 33)

- Gsb = ΣPi / Σ(Pi/Gi), para la mezcla de áridos.
- Gse = (100 − Pb) / (100/Gmm − Pb/Gb), con el Gmm medido (Rice). Debe cumplirse Gsb < Gse < Gsa.
- Gmm(Pb) = 100 / [(100 − Pb)/Gse + Pb/Gb].
- Pba = 100·(Gse − Gsb)/(Gsb·Gse)·Gb, en % del peso del árido.
- Pbe = Pb − Pba·(100 − Pb)/100.
- Gmb = A/(S − W): peso en el aire, saturado superficialmente seco y sumergido.
- VMA = 100 − Gmb·(100 − Pb)/Gsb. Va = 100·(Gmm − Gmb)/Gmm. VFA = 100·(VMA − Va)/VMA. Vbe = VMA − Va.

Ejemplo UN-05: G1 = 2.716 y G2 = 2.689 al 50 % → Gsb = 2.703 (2.7024). Pb = 5.3, Gmm = 2.535, Gb = 1.030 → Gse = 2.761. Gmm(4.0) = 2.587. Pba = 0.80. Pbe = 4.5. Gmb = 2.442 → VMA = 14.4, Va = 3.7.

## 3. Estabilidad corregida por volumen (UN-06, diap. 16)

Briqueta patrón: 101.6 mm de diámetro, 63.5 mm de altura. Volumen en cm³ → factor:
406–420 1.47 · 421–431 1.39 · 432–443 1.32 · 444–456 1.25 · 457–470 1.19 · 471–482 1.14 · 483–495 1.09 · 496–508 1.04 · 509–522 1.00 · 523–535 0.96 · 536–546 0.93 · 547–559 0.89 · 560–573 0.86 · 574–585 0.83 · 586–598 0.81 · 599–610 0.78 · 611–625 0.76.
Volúmenes menores (200 a 405 cm³) existen en la fuente, pero no corresponden a briquetas de 63.5 mm: fuera de 406–625 se rechaza la briqueta.

## 4. Criterios (UN-06, diap. 19 y 20; MS-2, 6.ª ed.)

| Tránsito | ESAL | Golpes por cara | Estabilidad mín. | Flujo (0.01 pulg) | Va | VFA |
|---|---|---|---|---|---|---|
| Liviano | < 10⁴ | 35 | 3336 N | 8–18 | 3–5 % | 70–80 % |
| Medio | 10⁴ a 10⁶ | 50 | 5338 N | 8–16 | 3–5 % | 65–78 % |
| Pesado | > 10⁶ | 75 | 8006 N | 8–14 | 3–5 % | 65–75 % |

Flujo en mm: 0.01 pulg = 0.254 mm (2.03–4.57, 2.03–4.06, 2.03–3.56).

VMA mínimo (%) según tamaño máximo nominal, para Va = 3 / 4 / 5 % (interpolar entre ellos):
1.18 mm 21.5/22.5/23.5 · 2.36 19/20/21 · 4.75 16/17/18 · 9.5 14/15/16 · 12.5 13/14/15 · 19 12/13/14 · 25 11/12/13 · 37.5 10/11/12 · 50 9.5/10.5/11.5 · 63 9/10/11.

El tamaño máximo nominal es el tamiz inmediatamente superior al primero que retiene más del 10 %.
Relación llenante/ligante: 0.6 a 1.2 (diap. 5). La fuente no precisa si usa ligante total o efectivo; se calcula con Pbe y se informa como criterio.

INVÍAS 2022, tabla 450-10 (alternativa seleccionable). Categorías < 0.5, 0.5 a 5 y > 5 millones de ejes: golpes 50/75/75; estabilidad 5000/7500/9000 N; flujo 2–4, 2–4 y 2–3.5 mm; estabilidad/flujo 2–4, 3–5 y 3–6 kN/mm; Va en rodadura 3–5, 3–5 y 4–6 %; VFA 65–80, 65–78 y 65–75 %; VMA mínimo por tamaño máximo 38 mm 13, 25 mm 14, 19 mm 15, 10 mm 16 %; llenante/ligante efectivo 0.8–1.2.

## 5. Contenido de diseño (UN-06, diap. 21 y 22)

Contenido con Va = 4 %. Con ese valor se comprueban las demás propiedades. Si alguna falla, se busca otro contenido que las cumpla todas; si no existe, se rediseña la mezcla.

## 6. Temperaturas (UN-06, diap. 7 a 9)

Mezclado: viscosidad de 150 a 190 cS. Compactación: 250 a 310 cS. (La diap. 7 dice «25 a 31 cS»; el gráfico de la diap. 9 y los 0.25 a 0.31 Pa·s confirman 250 a 310.)

## 7. Ventana de diseño (UN-06, diap. 30 a 34)

Abscisa Vbe, ordenada Va. Fronteras: Va mínimo y máximo; Va = VMAmín − Vbe, y el máximo de VMA, 1.5 a 2.0 % sobre el mínimo; Va = Vbe·(100/VFA − 1) para los dos límites de VFA; Vbe mínimo = VMAmín(4 %) − 4. Se dibujan las rectas de Pb constante.

## 8. Ejemplo completo (UN-06, diap. 17 y 22)

TMN 19 mm, tránsito pesado, 75 golpes, Gb = 1.03, Gsb = 2.674, Gse = 2.717. Pesos A / W / S en g; estabilidad en lbf; flujo en 0.01 pulg.

| Pb | Briqueta A | Briqueta B | Briqueta C |
|---|---|---|---|
| 3.5 | 1240.6/726.4/1246.3 · 2440 · 8 | 1238.7/723.3/1242.6 · 2420 · 7 | 1240.1/724.1/1245.9 · 2510 · 7 |
| 4.0 | 1244.3/727.2/1246.6 · 2180 · 9 | 1244.6/727.0/1247.6 · 2260 · 9 | 1242.6/727.9/1244.0 · 2310 · 8 |
| 4.5 | 1249.3/735.8/1250.2 · 2420 · 9 | 1250.8/728.1/1251.6 · 2410 · 9 | 1251.6/735.3/1253.1 · 2340 · 9 |
| 5.0 | 1256.7/739.8/1257.6 · 2290 · 9 | 1258.7/742.7/1259.3 · 2190 · 8 | 1258.4/737.5/1259.1 · 2240 · 9 |
| 5.5 | 1263.8/742.6/1264.3 · 2210 · 9 | 1258.8/741.4/1259.4 · 2300 · 10 | 1259.0/742.5/1259.5 · 2210 · 9 |

Verificación propia (Python, Gse fijo):

| Pb | Gmb | Gmm | Va | VMA | VFA |
|---|---|---|---|---|---|
| 3.5 | 2.383 | 2.570 | 7.28 | 14.01 | 48.07 |
| 4.0 | 2.398 | 2.550 | 5.96 | 13.91 | 57.16 |
| 4.5 | 2.412 | 2.530 | 4.69 | 13.87 | 66.15 |
| 5.0 | 2.425 | 2.511 | 3.42 | 13.83 | 75.25 |
| 5.5 | 2.429 | 2.492 | 2.54 | 14.15 | 82.08 |

La fuente lee en su curva a mano 4.7 % para Va = 4 %. Con interpolación lineal entre 4.5 y 5.0 sale 4.77 %, y con parábola por mínimos cuadrados 4.78 %. A Pb = 4.77 %: VMA 13.85 %, VFA 71.1 %, estabilidad 10.27 kN, flujo 2.24 mm (lineal). Todo cumple tránsito pesado.
En la columna de estabilidad ajustada, la fuente usa factor 1.00 en todas las briquetas; la 4.5-B tiene 523.5 cm³, que según la tabla de la diap. 16 lleva 0.96.
