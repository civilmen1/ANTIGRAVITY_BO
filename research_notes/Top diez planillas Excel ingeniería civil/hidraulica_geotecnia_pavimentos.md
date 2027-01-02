# Planillas Excel de hidráulica, hidrología, saneamiento, geotecnia y pavimentos: métodos vigentes y qué debe incluir una actualización a nivel 2026

Research date: 2026-12-04. Note on method: www.fhwa.dot.gov could not be fetched directly from this session (DNS blocked by the sandbox network policy), so FHWA facts come from search-result snippets of FHWA, ROSA P (rosap.ntl.bts.gov) and TRID pages. Items marked "[background, unverified]" come from the researcher's prior knowledge, not from a source fetched in this session. The report writer should treat them as hypotheses.

## Scour (socavación en ríos y puentes): HEC-18, HEC-20, HEC-23, Lischtvan-Lebediev

### Takeaway
No sixth edition of HEC-18 was found as of December 2026. The fifth edition (FHWA-HIF-12-003, April 2012) is still the current FHWA scour manual, so the "HEC-18 6th ed. (2023?)" premise looks wrong. Lischtvan-Lebediev is still the usual method for general scour in Latin American practice and appears in academic sources. A 2026 spreadsheet should pair it with HEC-18 (5th ed.) contraction and pier scour (CSU/HEC-18 equation, including the coarse-bed pier method) and abutment scour (NCHRP 24-20).

### Cited Findings
- HEC-18 5th edition = FHWA-HIF-12-003, April 2012. It supersedes the 4th edition (FHWA-NHI-01-001, 2001) — [FHWA HEC-18 5th ed. PDF](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/hif12003.pdf); [ROSA P record](https://rosap.ntl.bts.gov/view/dot/42053); [FHWA archived listing](https://www.fhwa.dot.gov/Engineering/hydraulics/library_listing.cfm?sort=NTIS_PubNo&archived=1)
- Changes in the 5th edition relative to the 4th: a new section on geotechnical considerations related to scour, a new approach for pier scour in coarse material, expanded risk-based evaluation and Plans of Action (POAs) for scour-critical bridges, removal of the "General Scour" term, and revised discussion of tidal bridges — [FHWA library archive entry](https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?pub_number=17&id=165); [ROSA P](https://rosap.ntl.bts.gov/view/dot/42053)
- A targeted search for "HEC-18 sixth edition / 6th edition" returned no FHWA page for a 6th edition. One low-authority glossary claims HEC-18 "is being updated to incorporate climate-adjusted hydrology", but it gives no edition number or date — [tarmacview glossary](https://www.tarmacview.com/glossary/scour/) (low reliability)
- HEC-RAS (USACE) still implements the HEC-18 bridge scour computations (contraction, pier, abutment) — [HEC-RAS 6.5 Technical Reference: Estimating Scour at Bridges](https://www.hec.usace.army.mil/confluence/rasdocs/ras1dtechref/6.5/estimating-scour-at-bridges)
- Lischtvan-Lebediev is described as one of the two classic criteria for general scour during a flood (with Straub), and the more elaborate of the two — [UNAM thesis](https://ru.dgb.unam.mx/bitstream/20.500.14330/TES01000186450/3/0186450.pdf). It computes general bed scour during floods whether or not a bridge is present — [UTP/Peru-related academic sources in search results](https://tesis.pucp.edu.pe/bitstreams/5df4572e-d13f-460e-8d28-df1bed3bbc3c/download)
- Web-based HEC-18 scour calculators for pier, contraction and total scour now exist as alternatives to Excel — [thebridgeeng.com scour calculator](https://thebridgeeng.com/scour)

### Inferences
- A 2026 scour spreadsheet should do the following:
  - cite HEC-18 5th ed. (2012), HEC-20 (stream stability) and HEC-23 (countermeasures);
  - use Lischtvan-Lebediev for general scour (cohesive and non-cohesive variants, with the β return-period coefficient);
  - use HEC-18 live-bed/clear-water contraction scour (Laursen), the HEC-18/CSU pier equation with K1–K4 factors and the coarse-bed (Froehlich/Sheppard-Melville options) alternatives, and NCHRP 24-20 abutment scour;
  - add a climate-adjusted design discharge input (see the climate section).
- [background, unverified] HEC-20 4th ed. is FHWA-HIF-12-004 (2012). HEC-23 3rd ed. is FHWA-NHI-09-111/112 (2009), in two volumes. Neither could be confirmed in this session.

### Gaps
- Whether FHWA has an HEC-18 6th edition in production or in draft, or whether a 2023–2026 FHWA memo changed scour procedures. FHWA site access was blocked, so the FHWA hydraulics library page must be checked directly.
- Current HEC-20 and HEC-23 editions could not be verified.
- I could not find or verify ingenipra.blogspot.com's scour spreadsheet (search returned nothing indexed).

## Culverts and roadside ditches (alcantarillas y cunetas): HDS-5, HY-8, HEC-22 4th ed.

### Takeaway
HY-8 moved to the 8.x line, a 64-bit Windows build. The latest release found is 8.0.1.2 (build date 5 March 2025). Its method is still HDS-5 (3rd ed., 2012). HEC-22 4th edition (FHWA-HIF-24-006, 2024) is the current urban drainage and gutter/inlet manual and replaces the 3rd edition (2009). Spreadsheets based on HEC-22 3rd-ed. curb-opening inlet formulas should be revised.

### Cited Findings
- HY-8 8.0.1.2, build date 5 March 2025. It fixes the headwater line length in high-headwater plots and an overtopping-calculation failure tied to the first roadway station. HY-8 8.0.0 build date 29 May 2024. The 7.x line ended around 7.80.2 (Nov 2022). HY-8 is 64-bit and Windows-only — [FHWA HY-8 page](https://www.fhwa.dot.gov/engineering/hydraulics/software/hy8) (via search snippet)
- HY-8 uses the methods of FHWA HDS-5 (Hydraulic Design of Highway Culverts, 3rd ed., last updated 2012) — [NRCS UG 210-22-3 on HY-8 7.70](https://directives.nrcs.usda.gov/sites/default/files2/1712941101/UG%20210-22-3%20ENG%20FHWA%20HY-8%2C%20Culvert%20Hydraulic%20Analysis%2C%20Version%207.70%2C%20Computer%20Program%20and%20User%20Documentation.pdf); [XMS wiki HY-8](https://www.xmswiki.com/wiki/HY-8)
- HEC-22 4th edition, Urban Drainage Design Manual, FHWA-HIF-24-006, 2024. FHWA says the update "aims to explain the rationale behind computations and streamline storm drainage design process". The 3rd ed. (FHWA-NHI-10-009, 2009) is archived — [HEC-22 4th ed. PDF](https://www.fhwa.dot.gov/engineering/hydraulics/pubs/hif24006.pdf); [ROSA P copy](https://rosap.ntl.bts.gov/view/dot/74311/dot_74311_DS1.pdf); [FHWA library entry](https://www.fhwa.dot.gov/engineering/hydraulics/library_arc.cfm?pub_number=22&id=189)
- A secondary source says the HEC-22 4th ed. includes updated stormwater-quality content and a new curb-opening inlet interception equation (Chapter 7), and advises against reusing 3rd-ed. curb-opening formulas — [drainagecalculators.com HEC-22 reference](https://drainagecalculators.com/reference/hec-22/) (secondary; verify against the FHWA PDF)
- HEC-16 2nd ed. (2023, FHWA-HIF-23-004), "Highways in the River Environment: Roads, Rivers, and Floodplains", is a separate, recent FHWA manual — [search summary referencing FHWA library](https://www.fhwa.dot.gov/Engineering/hydraulics/library_listing.cfm)

### Inferences
- A 2026 culvert spreadsheet should compute inlet control (HDS-5 unsubmerged/submerged forms, form 1 and form 2, with coefficients K, M, c, Y) and outlet control (energy losses Ke, friction, exit). It should check roadway overtopping (weir) and outlet velocity, with energy dissipator checks per HEC-14. It should state that it reproduces HY-8 results and cross-check against HY-8 8.0.1.2.
- A cuneta (gutter or ditch) sheet should use modified Manning for triangular gutters (Izzard) per HEC-22 4th ed., spread width and allowable spread, and ditch lining shear stress per HEC-15. [background, unverified] HEC-15 3rd ed. = FHWA-IP-05-114 (2005).
- For Bolivia, the ABC road manual (hydrology and drainage volume) governs cunetas and alcantarillas on national roads. Its current edition was not verified (see Pavements).

### Gaps
- No official release notes for HY-8 8.0 were found, so the changes from 7.80 to 8.0 beyond 64-bit cannot be described.
- No HDS-5 4th edition was found. Whether FHWA is revising HDS-5 is unknown.

## Water supply and sewers (agua potable por gravedad, alcantarillado sanitario y pluvial): NB 689, NB 688, OS.050/OS.070, RAS 0330, EPANET, SWMM

### Takeaway
- **Colombia**: RAS (Res. 0330/2017) has been substantially modified by Res. 0799/2021, with a transition article added by Res. 0548/2022.
- **Peru**: OS.050/OS.070 still appear as the base norms, with no confirmed 2023–2024 amendment, although other RNE norms (IS.010 in 2025, G.020 in 2026) were updated.
- **Bolivia**: NB 689 and NB 688 date from the 2004/2007 reglamento era. No 2024–2026 update was found.
- **Software**: EPANET 2.3 (OWA) is released with a 2.3.1 patch. SWMM is at 5.2.4 (2023), and a 5.3.0 GUI documentation exists.

### Cited Findings
- NB 689 "Instalaciones de agua – Diseño para sistemas de agua potable" is cataloged as a 2004 document, issued with the "Reglamento Nacional 689, Reglamentos técnicos de diseño para sistemas de agua potable" (2 volumes) — [search summary of catalogue entries; see FAOLEX Bolivia](https://faolex.fao.org/docs/pdf/bol201432.pdf)
- The MMAyA water-quality compendium (2018) covers NB 512, NB 495 and NB 496 and says the ministry approved an update of the national water-quality control regulation. This concerns water quality, not NB 689 design — [AAPS Compendio Normativo 2018](https://www.aaps.gob.bo/images/transparencia/comunicacion/Compendio%20Normativo%20calidad%20agua-2018.pdf)
- Colombia: Res. 0799 of 9 Dec 2021 modifies Res. 0330/2017 (RAS). It came into force on 21 Dec 2021 (Diario Oficial 51.895). Res. 0908/2021 corrected formal errors. Res. 0548/2022 added a transition article: projects with a finished detailed design or alternatives analysis may apply Res. 330 without the modifications — [MinVivienda Res. 0799/2021](https://minvivienda.gov.co/sites/default/files/normativa/0799_2021.pdf); [Res. 0548/2022](https://www.minvivienda.gov.co/sites/default/files/documentos/resolucion-0548_2022.pdf); [MinVivienda RAS page](https://www.minvivienda.gov.co/viceministerio-de-agua-y-saneamiento-basico/reglamento-tecnico-sector/reglamento-tecnico-del-sector-de-agua-potable-y-saneamiento-basico-ras); [ABECÉ compilatorio](https://www.minvivienda.gov.co/sites/default/files/documentos/abece-compilatorio-rev-sspd-1jalp-1.pdf)
- Peru OS.070 (Redes de aguas residuales): it covers free-surface wastewater networks. Sewage flow = 80% of potable consumption (coeficiente de retorno 0.8). Minimum design flow = 1.5 L/s — [OS.070 copy, Muni San Miguel](https://www.munisanmiguel.gob.pe/modernizacion/licencias-edificacion/legislacion/files/leyes/MODIFICATORIAS%20DE%20RNE-%20D.S.%20010-2009-VIVIENDA/OS.070%20Redes%20de%20Agua%20Residuales.pdf)
- Peru recent RNE changes: RM 0107-2025-VIVIENDA (11 Apr 2025) modified IS.010 (dotaciones). RM 278-2026-VIVIENDA (25 Jul 2026) relates to G.020. No OS.050/OS.070 amendment was confirmed — [RM 278-2026-VIVIENDA](https://img.lpderecho.pe/wp-content/uploads/2026/07/Resolucion-Ministerial-278-2026-VIVIENDA-LPDerecho.pdf); [El Peruano](https://busquedas.elperuano.pe/dispositivo/NL/2389962-1)
- EPANET: OWA-EPANET 2.3 was released on GitHub (17 July; year not shown in the snippet). It adds a Positional Control Valve (loss coefficient set by % open), among other features. The 2.3.1 patch restores the "fully open" initial valve status and fixes PCV setting changes via the API or controls. Release notes are in ReleaseNotes2_3.md — [OpenWaterAnalytics EPANET wiki/repo](https://github.com/openwateranalytics/epanet/wiki); [Recent releases (ecosyste.ms)](https://ost.ecosyste.ms/projects/977/releases). The EPA EPANET page still showed 2.2 as the EPA version at indexing time — [EPA EPANET](https://epa.gov/water-research/epanet); [USEPA/EPANET2.2](https://github.com/USEPA/EPANET2.2)
- SWMM 5.2.4: EPA maintenance release (download date 08/07/2023; the update file says build 07/15/2023) — [EPA SWMM page](https://www.epa.gov/water-research/storm-water-management-model-swmm); [epaswmm5 updates](https://www.epa.gov/system/files/other-files/2023-08/epaswmm5_updates.txt). An EPA SWMM GUI 5.3.0 user guide exists on usepa.github.io — [SWMM-GUI 5.3.0](https://usepa.github.io/SWMM-GUI/d4/d05/md_user-guide_2user-guide.html)
- Spreadsheet-vs-software practice: Latin American theses compare Excel sewer designs with SewerGEMS — [UTMachala thesis](https://repositorio.utmachala.edu.ec/bitstream/48000/19494/1/ECFIC-2022-IC-DE00058.pdf)

### Inferences
- A Bolivian gravity water-supply sheet should implement:
  - NB 689 population projection (arithmetic, geometric, exponential);
  - dotación by climatic zone, with k1/k2 peak factors;
  - Hazen-Williams or Darcy-Weisbach (Colebrook/Swamee-Jain) lines and pressure limits;
  - break-pressure tanks (cámaras rompe-presión);
  - storage volume.
- It should export to EPANET .inp so results can be verified with EPANET 2.3 (OWA) or 2.2 (EPA).
- A sewer sheet should implement:
  - Manning partial-flow, with minimum tractive force (tensión tractiva ≥ 1 Pa per NB 688, [background, unverified]);
  - a Harmon/Babbitt peak factor;
  - infiltration and illicit connections;
  - the rational method with IDF curves for storm sewers.
- It should export to SWMM 5.2 .inp.
- [background, unverified] NB 688 (2007, 2nd rev.) and the Reglamentos Técnicos de Diseño (MMAyA/VAPSB, ~2011 edition for NB 689 and NB 688 with "Reglamento Técnico de Diseño de Sistemas de Alcantarillado Pluvial/Sanitario") are believed to be the current Bolivian texts. MMAyA guides for small systems (e.g., "Guía técnica de diseño de proyectos de agua potable para poblaciones menores a 10.000 habitantes") also exist. Verify on MMAyA/IBNORCA.

### Gaps
- Exact current edition and year of NB 689, NB 688 and their Reglamentos Técnicos could not be verified (MMAyA and IBNORCA sites were not reached). The report writer should flag this.
- The year of the EPANET 2.3 release (2024 or 2025) is not confirmed by the snippet. Whether EPA has adopted 2.3 officially is unknown.
- Whether SWMM 5.3 has been formally released as an engine (vs. GUI docs only) is unconfirmed.
- No specific changes to design periods in Res. 0799/2021 were extracted.
- IDF curves with climate-change factors in Bolivia/Peru/Colombia regulations: no regulatory source found (see Climate section).

## Open channels and irrigation canals (canales): Manning, USBR, FAO, HCanales

### Takeaway
Manning-based canal design (normal and critical depth, best hydraulic section, freeboard, permissible velocities) is stable and unchanged. Tool availability is the main gap. HCanales (Máximo Villón, ITCR) could not be verified online. A "DHCanales" HP calculator program exists that does normal and critical depth (bisection/secant) and Manning-based maximum-efficiency sections.

### Cited Findings
- A DHCanales program computes normal depth and critical depth (bisection and secant), flow by Manning and maximum-efficiency sections. Authorship is not confirmed as Villón — [hpcalc.org DHCanales](https://hpcalc.org/details/9191)
- Máximo Villón Béjar is the author of *Hidráulica de Canales* (textbook) — [elsolucionario author page](https://elsolucionario.net/autor/maximo-villon-bejar/) (aggregator; copyright status questionable)

### Inferences
- [background, unverified] USBR references that canal spreadsheets typically implement:
  - "Linings for Irrigation Canals" (1963);
  - "Design of Small Canal Structures" (1978), for freeboard, side slopes and transitions;
  - Design Standards No. 3 (Canals and Related Structures).
- [background, unverified] FAO references: FAO Irrigation & Drainage Papers 24 and 56 (crop water requirements, ETo Penman-Monteith), which canal-sizing sheets use for demand.
- A 2026 canal sheet should add:
  - gradually varied flow profiles (standard step);
  - Froude and stability checks;
  - lining selection with permissible shear/velocity;
  - a sediment-transport check;
  - export to HEC-RAS 6.x.

### Gaps
- No primary USBR or FAO page was fetched in this session (budget). Current USBR canal design-standard editions are unverified.
- HCanales download/version status is not found. It may only circulate as a legacy Windows executable.

## Small dams and reservoirs for irrigation (presas pequeñas)

### Takeaway
No new primary sources were gathered in this session. The standard references remain USBR "Design of Small Dams" and ICOLD bulletins. A 2026 spreadsheet should cover:
- storage-yield (Rippl/sequent peak);
- spillway design flood routing (modified Puls);
- freeboard (wind setup and wave runup);
- embankment slope stability (see Geotech);
- seepage.

### Cited Findings
- None retrieved in this session. See the Gaps section.

### Inferences
- [background, unverified] USBR "Design of Small Dams" 3rd ed. (1987) is still the main reference. USBR Design Standards No. 13 (Embankment Dams) chapters have been revised through the 2010s–2020s.
- Spillway design floods should incorporate a climate-adjusted PMP/IDF (see the Climate section).

### Gaps
- Bolivian regulatory requirements for small irrigation dams (e.g., VRHR/MMAyA guides) were not researched within the tool budget.

## Slope stability, bearing capacity and retaining walls (geotecnia): Bishop/Spencer/Morgenstern-Price, Terzaghi/Meyerhof/Vesic, Eurocode 7 2nd generation

### Takeaway
The second-generation Eurocode 7 has been published: EN 1997-1:2024 (CEN 14 Nov 2024; BS adoption 30 Sep 2024), plus parts 2 and 3. A coexistence period runs with first-generation EN 1997 (in the UK until 30 March 2028). Commercial spreadsheet suites (CivilWeb) implement BS EN 1997 for retaining and sheet-pile walls. Free Excel/VBA slope tools exist (PNW-SLOPE, educational).

### Cited Findings
- EN 1997-1:2024 was published by CEN on 14 Nov 2024. The 2004 edition is shown as withdrawn in the life cycle. EN 1997-1:2024/prA1 is in development — [Genorma EN 1997-1:2024](https://genorma.com/en/standards/en-1997-1-2024)
- BS EN 1997-1:2024 is dated 30 Sep 2024. In the UK, first-generation Eurocodes remain the applicable standards until 30 March 2028 unless a project or authority specifies otherwise — [BSI Knowledge](https://knowledge.bsigroup.com/products/eurocode-7-geotechnical-design-general-rules-1/standard)
- The JRC is publishing a series of Technical Reports and training material on second-generation EC7. Topics include reliability-based verification of geotechnical limit states, representative and derived values, and design during execution and service life (first report Nov 2024) — [JRC EC7 training](https://eurocodes.jrc.ec.europa.eu/news/new-training-materials-available-second-generation-eurocode-7); [JRC reliability report](https://eurocodes.jrc.ec.europa.eu/news/jrc-technical-report-reliability-based-verification-limit-states-geotechnical-structures); [JRC representative values report](https://eurocodes.jrc.ec.europa.eu/news/jrc-technical-report-determination-representative-values-derived-values-verification-limit)
- CivilWeb sells a "Retaining Wall Design Calculations Excel Suite" (8 spreadsheets) and soldier-pile and sheet-pile spreadsheets (BS EN 1997/BS EN 1993). Its cantilever wall sheet checks three failure modes per BS EN 1997 and maximum base bearing pressure. A separate Soil Bearing Capacity Spreadsheet exists. Suite price was quoted at about £50 — [third-party copy of CivilWeb listing](https://groups.google.com/g/monuvenki/c/womg3oqqLYA) (unofficial; verify at civilweb.net)
- PNW-SLOPE is an Excel/VBA educational 2D slope-stability program — [ASEE paper](https://peer.asee.org/pnw-slope-a-new-educational-tool-for-geotechnical-engineers.pdf)
- PennDOT publishes a free MSE Wall Spreadsheet (external stability: sliding, bearing, overturning) — [PennDOT MSE Wall user manual](https://docs.penndot.pa.gov/Public/Bureaus/Bridge/EngineeringSpreadsheets/MSE-Wall/MSE-Wall-Spreadsheet_Users-Manual.pdf)

### Inferences
- A 2026 geotech sheet set should include the following:
  - **Bearing capacity**: general Terzaghi/Meyerhof/Hansen/Vesic factors with shape, depth, inclination, base and ground factors, plus EN 1997-3:2025 / Annex-based drained and undrained formulas. It should offer both LRFD (AASHTO) and EC7 2nd-gen (Geotechnical Category and Consequence Class, partial factors DC1–DC4) verification modes.
  - **Slope stability**: Bishop simplified and Janbu, plus Spencer/Morgenstern-Price as rigorous methods (iterative in Excel/VBA). It should cover pore pressure (ru or piezometric line), seismic pseudo-static coefficient, and FS targets per the applicable code.
  - **Retaining walls**: Rankine/Coulomb with Mononobe-Okabe seismic. Checks: sliding, overturning, bearing, global stability.
- [background, unverified] EN 1997-2:2024 (ground properties) and EN 1997-3:2025 (geotechnical structures) complete the second generation.

### Gaps
- No CEN-wide date of withdrawal (DoW) for first-generation EN 1997 was found.
- Bolivian geotechnical requirements (e.g., NB 1225001 / Bolivian building code geotech chapters) were not researched.
- No primary-source survey of Spanish-language free geotech spreadsheets (e.g., ingenipra) was achieved.

## Pavements: AASHTO 93, AASHTOWare Pavement ME, Bolivian ABC manual

### Takeaway
AASHTOWare Pavement ME Design 3.0 is out. It is web-based, uses the MERRA-2 climate database (FHWA climate data by lat/long), has revised rigid slab-base interaction models, updated calibration coefficients and MSCR binder grading, with reported Level 1 MSCR software errors (Indiana DOT/Purdue review, 2026). In Bolivia and much of Latin America, AASHTO 93 (flexible) and AASHTO 93/98 Supplement (rigid) remain the working methods. ABC manual-based theses still apply AASHTO-93.

### Cited Findings
- AASHTO issued AASHTOWare Pavement ME Design 3.0. It is web-based (licensed users log in) and taps FHWA's climate database using lat/long — [AASHTO Journal: AASHTOWare Unveils Pavement 3.0](https://aashtojournal.transportation.org/?p=25896)
- An Indiana DOT/Purdue JTRP review of version 3.0 lists MERRA-2 climate data, revised rigid pavement slab-base interaction models, updated calibration coefficients and MSCR-based binder grading. MSCR worked at Level 3 but produced software errors at Level 1. The report is dated 16 Jul 2026 — [Purdue JTRP](https://docs.lib.purdue.edu/jtrp/1938); [ROSA P dot/93203](https://rosap.ntl.bts.gov/view/dot/93203); [TRID SPR-4910](https://trid.trb.org/View/2772113)
- Iowa synthesis of changes to ME Design for concrete pavements — [Iowa DOT synthesis](https://publications.iowa.gov/39996/1/synthesis_of_changes_to_ME_Design_for_concrete_pavements_w_cvr.pdf)
- Bolivian UMSA theses follow the ABC road design manual and apply AASHTO-93 for pavement layers (e.g., the Tiwanaku–Catavi flexible pavement) — [UMSA repository 30653](https://repositorio.umsa.bo/handle/123456789/30653); [UMSA 34790](https://repositorio.umsa.bo/handle/123456789/34790)
- Bolivian axle-load limits are set by D.S. 25629 (Dec 1999), referenced by UMSA axle-load work — [UMSA ITVC document](https://www.umsa.bo/documents/1745551/1817265/AN%C3%81LISIS+Y+PROCEDIMIENTO+PARA+UN+-ITVC.pdf/4f230c56-a535-90e3-89d1-b635e52b386c)
- An academic Excel tool for AASHTO 93 flexible and AASHTO 98 Supplement rigid thickness exists (Universidad de El Salvador) — [UES tool thesis](https://oldri.ues.edu.sv/id/eprint/22285/1/Herramienta%20para%20el%20c%C3%A1lculo%20de%20espesores%20de%20pavimentos%20flexible%20seg%C3%BAn%20m%C3%A9todo%20AASHTO%2093%20y%20pavimento%20r%C3%ADgido%20seg%C3%BAn%20suplemento%20AASHTO%2098.pdf)

### Inferences
- A 2026 pavement spreadsheet should:
  - keep AASHTO 93 (SN equation solved iteratively; rigid D equation) because it is still contractually required in Bolivia;
  - add the AASHTO 98 rigid supplement;
  - compute ESALs from load spectra using LEF tables, with D.S. 25629 axle limits;
  - include a mechanistic check (multilayer elastic, Asphalt Institute/Shell fatigue and rutting transfer functions) as a bridge to MEPDG;
  - document that Pavement ME 3.0 is the US state-of-practice for mechanistic-empirical design.
- [background, unverified] The ABC "Manual de Diseño de Carreteras" (Bolivia, ~2007–2008 edition, with volumes on geometry, hydrology/drainage, and pavements) is still the reference. No newer ABC edition was confirmed.

### Gaps
- The current ABC manual edition and its pavement volume could not be verified (abc.gob.bo not reached).
- The exact Pavement ME 3.0 release date (2024 or 2025) is not confirmed.

## Climate change adaptation in hydraulic design (HEC-17 2nd ed., IDF uplift factors)

### Takeaway
- **FHWA framework**: HEC-17 2nd ed. (FHWA-HIF-16-018, June 2016) is still the FHWA framework for non-stationarity and climate change. It defines five analysis levels and uses downscaled projections (RCP 2.6–8.5).
- **US rainfall data**: NOAA Atlas 15 (non-stationary precipitation frequency, with a future-projections volume) is replacing Atlas 14. As of the sources found, the CONUS preliminary data were planned for peer review in early 2026, with full publication 2026–2027. Atlas 14 remains official until then.
- **Andean region**: no regulatory climate uplift factor was found for Bolivia, Peru or Colombia.

### Cited Findings
- HEC-17 2nd ed.: FHWA-HIF-16-018, June 2016, "Highways in the River Environment — Floodplains, Extreme Events, Risk, and Resilience". It supersedes the 1981 1st ed. and quantifies exposure to extreme floods considering climate change and non-stationarity (climate change and land use). It gives a five-level analysis framework — [ROSA P HEC-17 PDF](https://rosap.ntl.bts.gov/view/dot/41313/dot_41313_DS1.pdf); [TRID](https://trid.trb.org/View/1420799); [ASCE copy](https://www.asce.org/-/media/asce-images-and-files/communities/institutes-and-technical-groups/changing-climate/documents/hec-17-highways-in-the-river-environment-flood-plains-extreme-events-risk-and-resilience.pdf)
- NOAA Atlas 15: Vol. 1 covers historical observations and trends. Vol. 2 gives climate-model projections. The Montana pilot technical report is dated 26 Sep 2024. CONUS preliminary estimates were planned for peer review in early 2026. Durations run from 5 min to 60 days. Atlas 14 remains official until then — [NOAA water.noaa.gov Atlas 15](https://water.noaa.gov/about/atlas15); [NWS pilot technical report](https://www.weather.gov/media/owp/precip-frequency/noaa_atlas15_pilot_technical_report.pdf); [NWS flyer](https://www.weather.gov/media/owp/hdsc_documents/NOAA_Atlas_15_Flyer.pdf); [NCEI presentation 2025](https://data.wvgis.wvu.edu/pub/RA/HL/Outreach/WVFMA/2025/NOAA_Atlas15_WVFMA2025_NCEI_Bridget-Smith.pdf)
- The AASHTOWare Pavement ME 3.0 climate input now uses FHWA/MERRA-2 data. This is a climate-data modernization in the pavement domain — [Purdue JTRP](https://docs.lib.purdue.edu/jtrp/1938)

### Inferences
- A 2026 hydrology spreadsheet (IDF, rational method, SCS-CN, Clark/SCS unit hydrograph) should include:
  - a user-selectable climate-change multiplier on design rainfall, with references such as HEC-17 Level 3–5 approaches;
  - the option to ingest projected IDFs (Atlas 15 Vol. 2 in the US; CMIP6-downscaled data elsewhere);
  - an explicit freeboard or risk check.
- [background, unverified] Commonly used uplift factors elsewhere include Australian Rainfall & Runoff 2019 (v4.2, 2024) per-degree-of-warming scaling of about 8%/°C for short durations, UK EA allowances (+20 to +40% peak rainfall), and Ontario/Canada CSA PLUS 4013 guidance. None was verified in this session.

### Gaps
- No Bolivian (SENAMHI/MMAyA), Peruvian or Colombian regulatory climate-adjustment factors for IDF curves were found.
- The final status of NOAA Atlas 15 (whether it was published in late 2026) is unconfirmed.

## Best existing spreadsheets (survey)

### Takeaway
Verifiable, documented spreadsheets come mainly from agencies (PennDOT MSE wall, FHWA tools such as HY-8 and the HEC-22 companion calculators, and academic Excel tools) and commercial vendors (CivilWeb, BS EN-based). Spanish-language sources (ingenipra.blogspot.com, "Proyectos de Ingeniería Editables") could not be indexed or verified. The Spanish market is dominated by Hotmart "megapacks" of unverified quality.

### Cited Findings
- Hotmart sells "Mega Pack de plantillas de Excel para Ingeniería Civil" and ~800-sheet packs with macros covering structural, hydraulics, geotechnics and management. The quality and standard basis are not documented — [Hotmart megapack](https://hotmart.com/es/marketplace/productos/mega-pack-de-excel-para-ingenieria-civil/V105858691D); [Hotmart 4-megapacks](https://hotmart.com/es/marketplace/productos/4-megapacks-en-1-26-plantillas-de-diseno-estructural-800-plantillas-de-excel-con-macros-de-ing-civil-40-plantillas-mathcad-de-concreto-armado-300-planos-de-viviendas-autocad/S104799496E)
- A search for the exact phrase "Proyectos de Ingeniería Editables" returned no matching site — [search result set, Hotmart listings above]
- CivilWeb (UK, BS EN): retaining wall suite, sheet-pile, soldier-pile and bearing capacity spreadsheets — [third-party listing](https://groups.google.com/g/monuvenki/c/womg3oqqLYA)
- PennDOT free engineering spreadsheets (MSE wall) — [PennDOT](https://docs.penndot.pa.gov/Public/Bureaus/Bridge/EngineeringSpreadsheets/MSE-Wall/MSE-Wall-Spreadsheet_Users-Manual.pdf)
- ExcelCalcs repository (community calc sheets) — [excelcalcs.com](https://excelcalcs.com/calcs/repository/view-filelist/96)

### Inferences
- A 2026-level spreadsheet in any of these domains should have:
  - an explicit reference to the norm edition (e.g., "HEC-22 4th ed. 2024", "RAS Res. 0330/2017 mod. 0799/2021");
  - unit-consistent SI inputs;
  - iterative solvers without circular references (Goal Seek/LAMBDA functions);
  - verification cases against reference software (HY-8 8.x, EPANET 2.3, SWMM 5.2, HEC-RAS 6.x, Pavement ME 3.0);
  - a climate-adjustment input;
  - protected formulas with an audit trail;
  - export to the corresponding software input formats (.inp for EPANET/SWMM).

### Gaps
- I could not access ingenipra.blogspot.com content or list its spreadsheets.
- No independent quality review of Hotmart, CivilWeb or ingenipra sheets was found.
