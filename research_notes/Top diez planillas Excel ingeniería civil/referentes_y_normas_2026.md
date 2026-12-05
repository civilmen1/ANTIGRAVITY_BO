# International spreadsheet benchmarks and design-code updates for modernizing civil engineering spreadsheets (status as of December 2026)

> Research date: 2026-12-04. Method: web searches (search-engine snippets) plus attempted full-page fetches. Several primary hosts could NOT be fetched from this session (DNS blocked): elperuano.pe, structurepoint.org, informedinfrastructure.com, istructe.org. Findings about those pages rely on search snippets only and should be re-verified against the full text. Items marked "UNVERIFIED (background knowledge)" come from the researcher's prior knowledge and were not confirmed by a source in this session.

## 1. Best international spreadsheet and calculation-tool sources, and what makes them high quality

### Takeaway
Benchmark-quality calculation tools share a small set of traits. They are tied to a named code edition and version, they keep inputs, calculations and outputs separate, they cite clauses, they publish hand-calculation verification examples, and they print a checkable calculation report. The Concrete Centre RC Spreadsheets (versioned V4D7) and ENERCALC's published verification documents are the clearest documented examples. Calcpad (free, MIT-licensed, HTML reports) and Blockpad are the modern "calc-note" alternatives to raw Excel. Public evidence on CivilWeb, ExcelCalcs and ASDIP verification was thin in this session.

### Cited Findings
- **Concrete Centre RC Spreadsheets (UK, Eurocode 2):** The current version is V4D7. The version table lists earlier V4D releases from 2020 and 2021 ([Concrete Centre RC Spreadsheets](https://www.concretecentre.com/rcdesign); [alt URL](https://www.concretecentre.com/Publications-Software/RC-Spreadsheets-v4D.aspx)).
- Version 4 was issued after the December 2009 amendment to the UK National Annex to EC2. Version 4C "provides for rapid production of design calculations to Eurocode 2 and the UK NA" ([Concrete Centre](https://www.concretecentre.com/rcdesign)).
- The older RCC series targets the now-withdrawn BS 8110 (up to Amendment 4) ([Concrete Centre](https://www.concretecentre.com/Publications-Software/RC-Spreadsheets-v4D.aspx)).
- No source confirmed that the RC Spreadsheets have been updated to second-generation EN 1992-1-1:2023 ([Concrete Centre](https://www.concretecentre.com/rcdesign)). Many copies circulating on Scribd are unofficial copies of old versions ([Scribd example](https://www.scribd.com/document/561177230/Readme-v4)).
- **ENERCALC (US):** Publishes "a growing set of hand-calculation verification documents" for its modules. Each includes calculation details, references to design provisions and step-by-step results for checking, and new examples are added regularly ([ENERCALC verifications](https://enercalc.com/verifications/); [verification calculations](https://enercalc.com/verification-calculations)). This is the benchmark practice for "verification examples".
- **Calcpad:** Free, MIT-licensed software for mathematical and engineering calculations. It has an HTML report generator, and its stated aim is "clear and traceable calculation notes" ([AlternativeTo – Calcpad](https://alternativeto.net/software/calcpad/about/); [GitHub mirror, project site calcpad.eu](https://github.com/mh0717/calcpad)).
- **Blockpad:** Commercial "spreadsheet software re-imagined for engineering calculations". It integrates with Excel and Word, and one user described it as "sort of like Mathcad+Excel, inside of Word" ([AlternativeTo – Blockpad](https://alternativeto.net/software/blockpad/about); [Capterra](https://www.capterra.com/p/208788/Blockpad/)).
- **Tekla Tedds:** Anecdotal only. One engineer uses Excel plus Tedds; another called writing custom calcs in Tedds "a complete disaster" and uses Python instead ([r/StructuralEngineering thread](https://pol1.lr.ggtyler.dev/r/StructuralEngineering/comments/1guxrbn/software_for_hand_calculations)). Low-quality source.
- **StructurePoint:** Published a document titled "ACI 318-25 Code Revisions Impact on StructurePoint Software", which shows a vendor mapping code changes to its tools ([StructurePoint PDF](https://www.structurepoint.org/pdfs/ACI-318-25-Code-Revisions-Impact-on-StructurePoint-Software.pdf); full text not fetchable in this session).
- **Maple Flow white paper (via ASCE):** "Top 6 tips for faster, smarter civil engineering calculation sheets". This is vendor content on readable, unit-aware calc sheets ([ASCE Source](https://asce.org/publications-and-news/civil-engineering-source/article/2022/10/17/top-6-tips-for-faster-smarter-civil-engineering-calculation-sheets); [Maplesoft](https://www.maplesoft.com/products/MapleFlow/whitepapers/faster-smarter-civil-engineering-calculations/)).
- **Public-agency spreadsheets as benchmarks:** State DOTs publish official design spreadsheets, e.g. the Iowa DOT design manual sections ([Iowa DOT 20J-61](https://ia.iowadot.gov/design/dmanual/20j-61.pdf)) and the Oklahoma DOT asphalt spreadsheets ([ODOT](https://www.oklahoma.gov/odot/business-center/materials/comm-asphss.html)).

### Inferences
- A benchmark rubric for comparing Spanish-language blog planillas could score the following:
  - (a) named code edition and spreadsheet version/date (Concrete Centre style);
  - (b) separation of inputs, calculations and outputs, with clause citations (IStructE; see section 3);
  - (c) published hand-check verification examples (ENERCALC style);
  - (d) unit handling (Calcpad and Blockpad are unit-aware; raw Excel is not);
  - (e) a printable calc report;
  - (f) protection and change control.
- Even top UK tools (Concrete Centre) appear to still be on first-generation EC2. Most benchmark spreadsheets are therefore "current-code-lagging" too, and a modernized planilla that states its code edition explicitly would be ahead of many references.
- UNVERIFIED (background knowledge): StructurePoint offers free design-example PDFs comparing hand calcs with spColumn and spSlab output; CRSI publishes design guides and handbook tables; SkyCiv offers free web calculators; ClearCalcs is a cloud calc platform with US, AU and EU codes; ASDIP sells focused modules (footings, retaining walls, base plates) with printable reports. None of these were confirmed by a source in this session.

### Gaps
- No source in this session documented CivilWeb Spreadsheets, ExcelCalcs (Mathcad-like XLC), ASDIP, CRSI, SkyCiv or ClearCalcs verification or reporting features. A targeted fetch of each vendor site is needed.
- No head-to-head comparison of Calcpad, Blockpad, ClearCalcs, Tedds and Excel on accuracy or QA was found.

## 2. Current code editions (as of December 2026) and key changes a spreadsheet must incorporate

### Takeaway
The current editions are ACI CODE-318-25 (released July 2025), ACI PRC-211.1-22, ACI 350-20, ASCE/SEI 7-22 (7-28 still in committee), AASHTO LRFD BDS 10th edition (end of 2024), and EN 1992-1-1:2023 (national implementation by 30 Sep 2027; first-generation Eurocodes withdrawn 30 Mar 2028). For the Latin American codes: Bolivia uses NBDS-2023 for seismic design and NB 1225001 for concrete. Peru began updating E.030 in 2026 (RM 183-2026 and RM 217-2026-VIVIENDA), while E.060 remains essentially the 2009/2020 text. Colombia's NSR-10 is still in force with 2023 decree amendments, and a post-earthquake (10 Aug 2026) reform push is under way. Mexico City's NTC were updated in Nov 2023, and a 2024–2029 revision has started.

### Cited Findings

**ACI 318-25 (Building Code Requirements for Structural Concrete)**
- Released in print on July 9, 2025. A continuously updated digital version, "ACI 318-25 PLUS", also exists. The edition is mainly a clarification of 318-19 ([ENR](https://www.enr.com/articles/61066-aci-318-25-structural-concrete-code-update-adds-sustainability-guide-performance-based-wind-design)).
- It adds a new sustainability appendix and a new performance-based wind design appendix ([ICC](https://www.iccsafe.org/?p=593256); [ENR](https://www.enr.com/articles/61066-aci-318-25-structural-concrete-code-update-adds-sustainability-guide-performance-based-wind-design)). Jurisdictions may choose how much of these to enforce ([CivilEngineeringWeb](https://www.civilengineeringweb.com/?p=9826)).
- Changes reported in secondary sources (snippets; full text not fetched):
  - Required concrete strength at initial prestress transfer changed.
  - The approximate shear method was removed (prestressed).
  - One-way shear was refined.
  - Seismic changes are mostly clarifications ([Informed Infrastructure](https://informedinfrastructure.com/post/code-update-aci-code-318-25-updates-you-need-to-know)).
- Anchorage (Ch. 17) and reinforcement (Ch. 25):
  - Strength reduction factors were updated.
  - Shear friction may no longer replace concrete breakout checks.
  - Post-installed reinforcing bar requirements were revised ([STRUCTURE magazine](https://www.structuremag.org/article/aci-318-25-changes-to-anchorage-and-reinforcing-bar-provisions/); [ICC](https://www.iccsafe.org/?p=593256)).
- Mechanical splice classes were revised, and hooked and headed bar development length provisions were updated ([ICC Part 3](https://shop.iccsafe.org/part-3-an-overview-of-significant-changes-in-aci-318-25.html)).
- Deep foundation requirements were improved across seismic design categories, and cantilever and basement wall shear guidance was clarified ([ICC Part 2](https://www.iccsafe.org/news-and-events-calendar/part-2-an-overview-of-significant-changes-in-aci-318-25-2/)).
- One ICC summary says the 318-19 shear wall requirements were "significantly eased" ([ICC Part 1](https://www.iccsafe.org/news-and-events-calendar/part-1-an-overview-of-significant-changes-in-aci-318-25/)).
- The 2027 IBC is expected to adopt ACI 318-25 ([ICC](https://www.iccsafe.org/?p=595823)).
- ACI code portal and seminar slides: [ACI 318 portal](https://www.concrete.org/aci318); [ACI seminar PDF](https://www.concrete.org/Portals/0/Files/PDF/Seminar_318-25_ConcreteDesignStandard.pdf).

**ACI PRC-211.1-22 (Selecting Proportions for Normal-Density and High-Density Concrete)**
- Supersedes ACI 211.1-91(09) and was published July 2022 ([ACI news](https://concrete.org/news/newsdetail.aspx?f=51737178); [ACI preview](https://www.concrete.org/Portals/0/Files/PDF/Previews/211.1-22_preview.pdf)).
- Described as a "significant and timely major revision". It covers SCMs, chemical admixtures and particle packing, and its examples use new parameters such as the paste-to-void volume factor and cement efficiency factors. High-density concrete moved to an appendix. The method is still absolute-volume based and gives a first approximation to be confirmed by trial batches ([Informed Infrastructure](https://informedinfrastructure.com/post/american-concrete-institute-publishes-updated-guide-to-selecting-proportions-for-normal-density-and-high-density-concrete); [WC Online](https://wconline.com/articles/94448-american-concrete-institute-publishes-updated-guide-to-selecting-proportions-for-normal-density-and-high-density-concrete)).
- ACI University offers a course titled "Highlights of Guide Changes from ACI 211.1-91 to ACI 211.1-22" ([ACI University](https://aciuniversity.concrete.org/Listing/Highlights-of-Guide-Changes-from-ACI-211-1-91-to-ACI-211-1-22-Selecting-Proportions-for-Concrete-1840)).

**ACI 350 (Environmental Engineering Concrete Structures: tanks, water and wastewater plants)**
- ACI CODE-350-20 with Commentary 350R-20 is the latest edition found (publication date listed 2021-01-10). No newer edition was found ([ACI preview](https://www.concrete.org/Portals/0/Files/PDF/Previews/350-20_preview.pdf); [standards.ie](https://shop.standards.ie/en-ie/standards/aci-code-350-2020-2435_saig_aci_aci_3073218/); [ACI Committee 350](https://www.concrete.org/getinvolved/committees/directoryofcommittees/acommitteehome/committee_code/c0035000.aspx)).

**ASCE/SEI 7**
- ASCE 7-22 is still the current edition offered by ASCE ([ASCE 7](https://asce.org/asce-7); [ICC BSJ on 7-22 changes](https://www.iccsafe.org/building-safety-journal/bsj-technical/release-of-asce-sei-7-22-brings-important-changes-to-structural-loading-standard/)).
- ASCE 7-28 is in committee development, with main committee meetings listed into early 2027 ([ASCE 7-28 committee page](https://www.asce.org/communities/institutes-and-technical-groups/structural-engineering-institute/committees/sei-board-of-governors/sei-technical-community-executive-committee/asce-7-28-minimum-design-loads-and-associated-criteria-for-b); [ASCE standards](https://asce.org/standards)). A new chapter on hazard loads accounting for future conditions is being drafted ([NCSEA](https://www.ncsea.com/news-post/do-the-asce-7-wind-speed-maps-include-the-effects-of-climate-change/)). NOT PUBLISHED as of Dec 2026.

**AASHTO LRFD Bridge Design Specifications, 10th Edition**
- Released at the end of 2024 ([AASHTO Journal](https://aashtojournal.transportation.org/?p=35206)). FHWA has incorporated it by reference (23 CFR 625.4(d)) ([FHWA](https://www.fhwa.dot.gov/bridge/structures/policy.cfm)). State DOTs are updating their manuals, e.g. Wisconsin ([WisDOT](https://www.wisconsindot.gov/dtsdManuals/strct/manuals/bridge/ulet1-26.pdf)).
- Steel: new minimum stability bracing requirements for cross-frames and diaphragms in I-girders, and accounting for cross-frame end eccentricity (0.65 factor) ([FDOT symposium 2025](https://fdotwww.blob.core.windows.net/sitefinity/docs/default-source/design/training/transportationsymposium/2025-october/28-08-alsalih-steel-bridge-design.pdf); [TxDOT NSBA updates](https://www.txdot.gov/content/dam/docs/bridge/tsqc/nsba-updates-2024.pdf)).
- Concrete: changes for decks with partial-depth precast panels and for post-tensioned bridges, including the duct modification factor λduct (Art. A5.7.3.3) ([ASPIRE Summer 2024](https://aspirebridge.com/magazine/2024Summer/AASHTOLRFD-ApprovedChangesToTheNinthEditionAASHTOLRFDBridgeDesignSpecificationsAndNewConcreteBridgeResources.pdf); [Autodesk 2027 design-code updates](https://help.autodesk.com/cloudhelp/ENU/ASBD-WhatsNew/files/new_features/2027.0_design.html)).
- Later ballot items (2025) on flexural reinforcement are pending for a future edition or interim ([ASPIRE Fall 2025](https://aspirebridge.com/magazine/2025Fall/AASHTO-LRFD-UpcomingChangesToTheAASHTOLRFDBridgeDesignSpecifications.pdf)). Hot-dip galvanizing (HDG) changes in the 10th edition are covered at [AGA](https://galvanizeit.org/knowledgebase/article/revisions-affecting-hdg-in-the-aashto-lrfd-bridge-design-specifications-10th-edition). North Dakota DOT has a summary deck ([NDDOT](https://www.dot.nd.gov/sites/www/files/documents/Bridge/AASHTO-10th-Edition-Updates-Olds.pdf)).

**Pavements: AASHTO 93 vs MEPDG/Pavement ME**
- Pavement ME adoption is gradual, and "many agencies still rely on the … 1993 AASHTO Guide" ([NCAT/Auburn 2025](https://eng.auburn.edu/research/centers/ncat/newsroom/2025-fall/pavement-me-aldot)).
- Local calibration is required, and AASHTO 93 gives thicker sections at high traffic than PMED (Kansas) ([ROSA P KDOT](https://rosap.ntl.bts.gov/view/dot/91244/dot_91244_DS1.pdf)).
- PMED v3.0 adds the MERRA-2 climate database and recalibrated models ([ROSA P / JTRP](https://rosap.ntl.bts.gov/view/dot/93203)). FDOT was still evaluating the move as of 2024 ([ROSA P](https://rosap.ntl.bts.gov/view/dot/91243/dot_91243_DS1.pdf)). A national practice synthesis was published April 2025 ([Pooled Fund](https://pooledfund.org/Document/Download?id=17416)).

**Eurocodes, second generation (EN 1992-1-1:2023)**
- EN 1992-1-1:2023 was published by CEN on 2023-11-22 ([LNEC table](https://www.lnec.pt/uploads/f542501d-29c1-4592-8a62-9414a5de3f20.pdf)). BSI published it on 30 Nov 2023 ([Concrete Centre](https://www.concretecentre.com/rcdesign)).
- The national Date of Publication (DoP) is 30 Sep 2027. All first-generation parts must be withdrawn by the Date of Withdrawal (DoW), 30 Mar 2028 ([JRC Eurocodes](https://eurocodes.jrc.ec.europa.eu/second-generation-eurocodes)).
- The UK NA to BS EN 1992-1-1:2023 came into effect 31 Mar 2026. Until 30 Mar 2028 the first-generation documents remain the applicable standards in the UK unless a project specifies otherwise ([BSI background paper](https://knowledge.bsigroup.com/products/background-paper-to-the-na-to-bs-en-1992-1-1-2023-na-to-bs-en-1992-1-2-2023-and-na-to-bs-en-1992-4-2018)).

**Peru (RNE: E.030, E.060)**
- The E.030 (Diseño Sismorresistente) update process was handled through Resolución Ministerial N° 183-2026-VIVIENDA, on a proposal from a temporary multisectoral working group. RM N° 217-2026-VIVIENDA later modified its "Única Disposición Complementaria Transitoria" ([El Peruano – snippet](https://www.elperuano.pe/noticia/294903-seguridad-de-edificaciones-aumentara-frente-a-sismos); [El Peruano NL](https://busquedas.elperuano.pe/dispositivo/NL/2567673-1)). Full text NOT fetched: whether RM 183-2026 approves a new E.030 text or only sets up the process, and the exact transition dates, must be verified.
- RM N° 278-2026-VIVIENDA (25 Jul 2026) modifies the RNE, but the scope was not confirmed ([LP Derecho PDF](https://img.lpderecho.pe/wp-content/uploads/2026/07/Resolucion-Ministerial-278-2026-VIVIENDA-LPDerecho.pdf)).
- E.060 Concreto Armado: an RNE listing shows it "updated 2020". A 2019 proposal (PROPUESTA DE NORMA E.060) was published by SENCICO/CIP and is used in theses, but no new official E.060 was found for 2025–2026 ([CIP proposal PDF](https://www.cip.org.pe/publicaciones/2021/enero/portal/e.060-concreto-armado-sencico.pdf); [RNE compilation](https://waltervillavicencio.com/reglamento-nacional-de-edificaciones-rne-actualizado-con-texto-copiable/)).

**Bolivia**
- NBDS-2023 (Norma Boliviana de Diseño Sísmico) is the current seismic design code. It was approved by Ministerial Resolution 271 on 27 Nov 2023, and no updates have been reported since. It is free and in Spanish ([GEM Seismic Regulations – Bolivia](https://www.globalquakemodel.org/seismic-regulations/bolivia); [CTBTO paper](https://conferences.ctbto.org/event/30/contributions/6135/attachments/2833/5495/P5.1-284_Fernandez-1.pdf); [CYPE NBDS 2023](https://info.cype.com/en/codes/nbds-2023/)).
- NB 1225001 is the concrete code (ACI 318-based), not the seismic code. CYPE implements NB 1225001-1:2017 and NB 1225001:2020 ([CYPE 2017](https://info.cype.com/en/codes/nb-1225001-12017); [CYPE 2020](https://info.cype.com/en/codes/nb-1225001-2020/)). UMSA theses compare it with the old CBH-87 ([UMSA](https://repositorio.umsa.bo/handle/123456789/30844)).

**Colombia (NSR-10)**
- NSR-10 remains in force with amendments, including Decreto 1401 de 2023 and Decreto 1580 de 2023 ([Procuraduría Directiva 015-2026](https://cancilleria.gov.co/normograma/compilacion/docs/directiva_procuraduria_0015_2026.htm); [MinVivienda article 2026](https://conocimiento.minvivienda.gov.co/sites/default/files/2026-07/Art%C3%ADculo%20NSR.%20Actualizaci%C3%B3n%2C%20Retos%2C%20Alcances%20y%20Transformaciones%20para%20el%20Territorio%20Colombiano.pdf)).
- After the earthquake of 10 Aug 2026, a bill to reform Ley 400 de 1997 with binding deadlines for modernizing the regulation is advancing in Congress (Senado, 25 Aug 2026) ([Senado](https://www.senado.gov.co/index.php/el-senado/noticias/7535-tras-terremoto-del-10-de-agosto-propuesta-para-actualizar-normas-antisismicas-se-abre-paso-en-el-congreso); [Portafolio](https://www.portafolio.co/negocios/empresas/con-52-de-edificios-construidos-antes-de-la-norma-de-sismorresistencia-colombia-revisa-lecciones-del-terremoto-500754)). No "NSR-25" was found to be issued.

**Mexico City (NTC)**
- An agreement updating several NTC was published in the Gaceta Oficial CDMX on 6 Nov 2023, effective 7 Nov 2023 (e.g. the NTC for evaluation and rehabilitation of existing buildings, and the NTC for criteria and design actions) ([CDMX regulaciones](https://regulaciones.cdmx.gob.mx/mejora/public/regulacionPdf/605)).
- An NTC-Sismo document dated Sept 2023 exists ([IISEE](https://iisee.kenken.go.jp/worldlist/34_Mexico/Mexico%202023-09-16%20NTC-SISMO%20-%20Para%20Entrega.pdf)).
- CDMX began revising its Reglamento and NTC for 2024–2029 ([Gaceta CDMX](https://data.consejeria.cdmx.gob.mx/portal_old/uploads/gacetas/80c4745e5459497c76244f206ad7ebde.pdf)). Which NTC-Concreto edition is current (2017 vs 2023) was not confirmed.

### Inferences
- **Spreadsheet impacts of ACI 318-25 that the cited sources support:**
  - revise hooked/headed bar development length formulas and splice classes;
  - anchorage φ factors and breakout checks (Ch. 17);
  - prestressed transfer strength;
  - removal of the approximate prestressed shear method;
  - basement/cantilever wall shear;
  - deep foundations.
- UNVERIFIED (background knowledge) for ACI 318: the shear size-effect factor λs, the ρw-dependent Vc table, Grade 80/100 bar allowances and the revised two-way shear came in ACI 318-19, not 318-25. A planilla still on ACI 318-14 or older (common for blogs) will lack these. Bolivian NB 1225001 is ACI 318-based (2014-era), so λs may not apply under the Bolivian code unless adopted.
- UNVERIFIED (background knowledge) for older editions:
  - The previous Peruvian E.030 was 2018 (DS 003-2016 / RM 355-2018) and E.060 was 2009.
  - Mexico's NTC-Concreto was 2017, with a 2023 revision possibly published.
  - ACI 336.2R (combined footings/mats) and ACI 336.3 are older documents. No 2025–2026 edition was checked.
- Planillas based on ACI 211.1-91 tables (water/air and w/c tables, coarse aggregate volume) are still broadly usable as a first approximation. A modern version should reference PRC-211.1-22 and add SCM handling.
- Pavement planillas: AASHTO 93 remains the de facto method in Latin America and in many US DOTs. A modern spreadsheet should label it as an empirical method and recommend ME checks where calibration data exist.
- Eurocode-based planillas should declare whether they are first or second generation. EN 1992-1-1:2023 restructures many clauses (renumbering), so clause citations will break.

### Gaps
- None of the ACI 318-25 full-text change lists (StructurePoint PDF, Informed Infrastructure) could be fetched. The exact new equations are not confirmed.
- No sources were searched for the ACI 336 footing guide status.
- The full text of Peru RM 183-2026-VIVIENDA was not accessible: it is unknown whether a new E.030 text is in force, and what its spectra/Z-factor changes are.
- Whether Bolivia has issued a newer NB 1225001 edition after 2020, and IBNORCA's current catalog, were not verified.
- The current Mexico CDMX NTC-Concreto edition was not verified.
- The ASCE 7-28 publication date is unknown (not expected before 2028 per the committee timeline; unconfirmed).

## 3. Guidance on spreadsheet QA/verification for engineering calcs

### Takeaway
IStructE issued new guidance (The Structural Engineer, July 2026) on QA of software-based "calculation models". It has companion pages for spreadsheets, scripting and AI/LLMs, plus a design-and-check certificate template. EuSpRIG/Panko research shows that spreadsheet errors are pervasive: 1–5% cell error rates, and most large spreadsheets contain errors. Independent verification is therefore mandatory, not optional.

### Cited Findings
- IStructE's 2026 guidance "Calculation models – new guidance for the use of software for engineering calculations" (The Structural Engineer, vol. 104, 2026, issue 7) provides a QA and control framework for the development, use and verification of software-based calculation models, covering hand, FEA and automated design ([IStructE journal](https://www.istructe.org/journal/volumes/volume-104-(2026)/issue-7/calculation-models-new-guidance/); [IStructE guidance hub](https://istructe.org/resources/guidance/calculation-models/)).
- The IStructE spreadsheet companion page (snippet only):
  - warns that changes may be made over time without proper verification or validation;
  - recommends citing clause numbers and sources so reviewers can follow the reasoning;
  - advises keeping inputs, calculations and outputs separate ([IStructE – spreadsheets](https://www.istructe.org/resources/technology-digital/calculation-models-spreadsheets/)).
- Companion pages exist for scripting and for AI/LLMs ([IStructE – scripting](https://www.istructe.org/resources/technology-digital/calculation-models-scripting/); [IStructE – AI/LLM](https://www.istructe.org/resources/technology-digital/calculation-models-artificial-intelligence-large-l/)).
- IStructE "Calculation model design and check certificate" template ([PDF](https://www.istructe.org/IStructE/media/Public/Resources/Calculation_model_design_and_check_certificate.pdf); [computer model certificate](https://www.istructe.org/resources/guidance/calculation-models/computer-model-design-check-certificate/)).
- Earlier IStructE papers:
  - verification, validation and QA of computer-aided calculation (2016) ([IStructE 2016](https://www.istructe.org/journal/volumes/volume-94-(2016)/issue-3/verification-validation-qa-computer-aided-design/));
  - integration of hand calcs with computational output (2016) ([IStructE](https://www.istructe.org/journal/volumes/volume-94-(2016)/issue-3/integration-of-hand-calculations/));
  - submission of structural calculations to Building Control (2015) ([IStructE](https://www.istructe.org/journal/volumes/volume-93-(2015)/issue-2/guidance-on-submission-of-structural-calculations/)).
- NPL Best Practice Guide No. 7, "Testing spreadsheet applications" (2006) ([NIST/NPL](https://www.nist.gov/document/npl-best-practice-guide-no-7-testing-spreadsheet-applications-dec2006pdf)).
- ICAEW's "How to review a spreadsheet" separates the structural review (layout, built-in checks) from the data review ([ICAEW](https://icaew.com/-/media/corporate/files/technical/technology/excel/how-to-review-a-spreadsheet-report.ashx?la=en)).
- EuSpRIG/Panko findings:
  - Expected cell error rates are 1–5% ([arXiv 0802.3457](https://arxiv.org/pdf/0802.3457.pdf)).
  - 14 lab studies with 967 participants found an average cell error rate of 3.9% ([arXiv 1602.02601](https://arxiv.org/pdf/1602.02601)).
  - Field audits found errors in 24% of 367 spreadsheets in one dataset, while a 2008 SOA summary reports 94% in another. These are different audit sets and the figures conflict ([arXiv 0802.3457](https://arxiv.org/pdf/0802.3457.pdf); [SOA CompAct 2008](https://www.soa.org/globalassets/assets/library/newsletters/compact/2008/october/com-2008-iss29-campbell-err.pdf)).
  - Individual inspectors find only 40–60% of seeded errors ([arXiv 1009.2785](https://arxiv.org/pdf/1009.2785)).
  - Recommended spreadsheet testing practices ([arXiv 0712.0109](https://arxiv.org/pdf/0712.0109)).

### Inferences
- A modernized planilla should include:
  - a cover sheet with code edition, version, author, checker and date;
  - an input/calc/output separation with clause references;
  - locked formula cells;
  - a "verification" sheet reproducing a published worked example (e.g. an ACI/PCA/StructurePoint example) with % difference;
  - built-in PASS/FAIL checks;
  - a change log.
- The IStructE design-and-check certificate can be adapted as a Spanish "Certificado de verificación de planilla".
- Since single-reviewer inspection catches only about half of the errors, blog planillas that have never been independently checked should be presumed to contain errors until verified.

### Gaps
- The full IStructE 2026 guidance text was not accessible (host blocked). Specific clauses (e.g. version-control requirements) are not confirmed.
- No ICE-specific spreadsheet guidance was found in this session.
