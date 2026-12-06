# Espesores mínimos de revestimiento de canales: fuentes encontradas (Claude, 2026-12-06)

Estado de cada dato:
- **VERIFICADO-S:** cifra leída en el texto de búsqueda de la fuente primaria. El PDF no se pudo abrir porque la
  red de la sesión bloquea nrcs.usda.gov.
- **SECUNDARIO:** reproducción de terceros.
- **PENDIENTE:** sin fuente.

| Revestimiento | Espesor mínimo | Condición | Fuente | Estado |
|---|---|---|---|---|
| Concreto simple, sección rectangular | 3½ in = 8.9 cm | — | NRCS CPS 428 Irrigation Ditch Lining (2011/2020) | VERIFICADO-S |
| Concreto simple, sección trapezoidal o parabólica | 1.5 in = 3.8 cm (clima cálido), 2.0 in = 5.1 cm (clima frío) | v < 9 ft/s (2.7 m/s) | NRCS CPS 428 | VERIFICADO-S |
| Concreto simple, sección trapezoidal o parabólica | 2.5 in = 6.4 cm | 9–12 ft/s (2.7–3.7 m/s) | NRCS CPS 428 | VERIFICADO-S |
| Concreto simple (USBR) | 2.0 in = 5 cm (0–200 cfs) … 4.0 in = 10 cm (> 3500 cfs) | según Q | USBR, reproducido en las clases de G. Merkley (USU) | SECUNDARIO |
| Concreto armado (USBR) | 3.5 in = 8.9 cm (0–500 cfs); 4.0 in = 10 cm (500–2000 cfs) | según Q | idem | SECUNDARIO |
| Geomembrana HDPE | 30 mil = 0.76 mm | canal de riego | NRCS CPS 428, tabla «Minimum Required Thickness for Various Lining Materials» | VERIFICADO-S |
| Geomembrana HDPE (estanques) | 30 mil = 0.76 mm (agua limpia), 60 mil = 1.5 mm (aguas residuales) | — | NRCS CPS 521 | VERIFICADO-S |
| Cobertura de suelo sobre membrana | ≥ 6 in = 15 cm; 9 in = 23 cm con tránsito de ganado; partículas ≤ 3/8 in; sube ≥ 6 in sobre el borde de la lámina | — | NRCS CPS 428 | VERIFICADO-S |
| Cobertura sobre PVC y GCL (estanques) | ≥ 12 in = 30 cm | — | NRCS CPS 521 | VERIFICADO-S |
| Tierra compactada, delgada / gruesa | 6–12 in (15–30 cm) / 12–36 in (30–90 cm) | — | Clases de canales (Scribd), basadas en USBR «Lining of Irrigation Canals» | SECUNDARIO |
| Hormigón ciclópeo | — | — | No encontrado. Revisar: Guía MMAyA/VRHR 2018 de EDTP de riego y el pliego del proyecto | PENDIENTE |
| Muros de hormigón armado en contacto con líquido | 12 in = 30 cm si la altura es ≥ 10 ft (3 m) | — | Atribuido a ACI 350-06 en un foro; no confirmado. Rige ACI 350-20 | PENDIENTE |
| Colchón Reno / gaviones | según pendiente y velocidad (tabla Suárez 2001, Maccaferri) | — | Tabla no recuperada | PENDIENTE |

Valores actuales de la app (`revestimientos.js`), comparados con lo anterior:
- concreto 0.075 m: cumple NRCS trapezoidal y USBR para Q ≤ 200 cfs, pero no NRCS rectangular (0.089 m);
- HDPE 1.5 mm: cumple con holgura;
- mampostería 0.25 m: sin fuente de mínimo;
- gaviones 0.30 m: sin fuente de mínimo.

Fuentes:
- https://www.nrcs.usda.gov/sites/default/files/2022-09/Irrigation_Ditch_Lining_428_NHCP_CPS_2020.pdf
- https://www.nrcs.usda.gov/sites/default/files/2023-08/521_NHCP_CPS_Pond_Sealing_or_Lining_Geomembrane_or_Geosynthetic_Clay_Liner_2022.pdf
- https://www.scribd.com/document/371841962/Canal-Linings
- https://webarchive.library.unt.edu/web/20210113035109/https:/www.usbr.gov/tsc/techreferences/mands/mands-pdfs/LngIrCnl.pdf
- https://assets.helvetas.ch/Publications-PDFs/Latin-America/Bolivia/Reduccion Riesgos de Desastres/11. Guias para elaboracion de EDTP_Riego.pdf
- https://www.concrete.org/Portals/0/Files/PDF/Previews/350-20_preview.pdf
