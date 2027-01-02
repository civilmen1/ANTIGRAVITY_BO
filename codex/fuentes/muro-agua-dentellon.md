# Muro en voladizo: agua en el relleno y dentellón

Fuentes públicas, leídas completas en los pasajes citados (consulta: 2027-01-01).

- **NHI-06** = FHWA NHI-06-089, *Soils and Foundations Reference Manual*, Vol. II, dic. 2006. https://rosap.ntl.bts.gov/view/dot/53656
- **NHI-11** = FHWA-NHI-11-032, *LRFD Seismic Analysis and Design of Transportation Geotechnical Features (GEC 3)*, ago. 2011. https://rosap.ntl.bts.gov/view/dot/40372

## Lo que dicen

| Tema | Fuente | Contenido |
|---|---|---|
| Empuje efectivo bajo el agua | NHI-06 p. 10-14, ec. 10-6 y 10-7 | `p'a = Ka(γz − u)`, `p'p = Kp(γz − u)` con suelo sin cohesión. |
| Kp de Rankine | NHI-06 p. 10-12, ec. 10-5 | `Kp = tan²(45 + φ'/2)` con muro vertical, terreno horizontal y sin fricción de pared. |
| Cuándo contar el agua | NHI-06 p. 10-41 | Con drenaje adecuado no hace falta. Sí bajo el nivel de los lloraderos, salvo un dren más profundo. Presión completa si se mantiene el nivel detrás del muro. El empuje del agua se suma al del suelo (p. 10-40). |
| Pasivo delante de la puntera | NHI-06 p. 10-40 y 10-43 | No se usa salvo que el muro se entierre muy por debajo de heladas, socavación o excavaciones. |
| Dentellón | NHI-06 p. 10-43 y fig. 10-20 | En roca, suelo granular o arcilla firme. Suelo granular: `F = (W + Pv)·tan δb + Pp`, `FS = F/Ph ≥ 1.5`. `Pp` actúa en el plano vertical de la puntera, entre el fondo de la zapata y el del dentellón; en la figura es un trapecio. |
| Excentricidad | NHI-06 p. 10-39, fig. 10-17 | Momentos respecto de la puntera con `Pp = 0`. |
| Movimiento para movilizar el pasivo | NHI-06 p. 10-10 | Unas diez veces el que moviliza el activo. |
| Dentellón con sismo | NHI-11 p. 11-29 | Un dentellón agrega a la ecuación del deslizamiento términos de empuje activo **y** de pasivo. |
| Pasivo de diseño con sismo | NHI-11 p. 11-37 | En muros en voladizo sin peso propio recomienda `PPE/1.5` por la deformación necesaria. |

## Lo que no dicen y se adopta como hipótesis

1. **Subpresión.** Triangular: `γw·hw` en el talón y cero en la puntera, sin agua delante. Es la pérdida lineal de carga bajo la base. NHI-06 no la escribe. Las memorias de muros de la biblioteca del proyectista la calculan así, con el momento de la subpresión entre los que vuelcan.
2. **Peso saturado.** Bajo el nivel, el relleno sobre el talón pesa `γsat` y el empuje usa `γsat − γw`. Nivel horizontal.
3. **Estado drenado.** El nivel de agua sube y baja. Un muro con agua debe cumplir también sin ella: la presión en la puntera puede ser mayor.
4. **Sismo con agua: no se calcula.** Ninguna de las dos fuentes da el incremento de Mononobe-Okabe para relleno sumergido ni la presión dinámica del agua. El sismo se verifica con el relleno drenado y la app lo avisa. Si el nivel es permanente hace falta otro análisis.
5. **Activo tras el dentellón.** La fig. 10-20 no lo cuenta y NHI-11 sí. La app lo calcula y lo muestra siempre; el proyectista decide si se suma. Por defecto se suma (NHI-11, más reciente y conservador). Actúa en la altura del dentellón con `σ'v` del relleno en el plano del talón y `Ka = tan²(45 − φ/2)` de la fundación, sin incremento sísmico. Un dentellón corto y sin cobertura delante puede restar en vez de sumar.
6. **Pasivo con sismo.** Se usa el pasivo estático por una fracción, con valor inicial 0.67 (1/1.5). No es el coeficiente sísmico de la fig. 11-16 de NHI-11.
7. No se cuentan el peso del dentellón, la fricción en sus caras ni el cambio de filtración que produce.
