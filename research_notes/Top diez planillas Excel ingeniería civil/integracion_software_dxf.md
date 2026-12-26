# Integrating civil-engineering Excel spreadsheets with software and automatic drawing/report generation (state as of Dec 2026)

Research notes, 2026-12-04. Method note: several primary doc hosts (support.microsoft.com, xlwings.org, ezdxf.readthedocs.io) could not be fetched from this session's network sandbox, so some findings rest on search-result snippets of those pages, PyPI or Debian mirrors. Items marked **[unverified, prior knowledge]** come from the researcher's background knowledge (cutoff mid-2026). No source in this session confirmed them, so the report writer should treat them as hedged.

## 1. Excel automation options in 2026 (Python in Excel, xlwings, openpyxl, Office Scripts, VBA, LAMBDA, Copilot/Agent Mode)

### Takeaway
Two layers now coexist. Microsoft's cloud-side options (Python in Excel, Copilot/Agent Mode, Office Scripts) are sandboxed and tied to M365 licences. They cannot touch local files or local CAD/analysis software, so they cannot drive ETABS, AutoCAD or HEC-RAS. Local options (xlwings classic, openpyxl, VBA/COM) remain the bridge between Excel and desktop engineering software. xlwings Lite (browser/Pyodide, free) sits in between.

### Cited Findings
- **Python in Excel platforms:** Microsoft's availability page lists Excel for Microsoft 365 (Windows) and Excel for Microsoft 365 for Mac. Per the Japanese version of the page, it is not available on iPad or iPhone. — [Microsoft Support: Python in Excel availability](https://support.microsoft.com/en-us/office/python-in-excel-availability-781383e6-86b9-4156-84fb-93e786f7cab0); [ja-jp version](https://support.microsoft.com/ja-jp/excel/python/python-in-excel-availability)
- **Python in Excel licences:** Free consumer licences, perpetual (non-subscription) licences, device-based licences and shared-computer-activation licences do not support Python in Excel. — [Microsoft Support (search snippet)](https://support.microsoft.com/en-us/office/python-in-excel-availability-781383e6-86b9-4156-84fb-93e786f7cab0)
- **Python in Excel compute tiers:** Standard compute is included in the M365 subscription. Faster "premium compute" needs a paid Python in Excel add-on, with a monthly usage cap that resets each month. — [Microsoft Support (search snippet)](https://support.microsoft.com/en-us/office/python-in-excel-availability-781383e6-86b9-4156-84fb-93e786f7cab0)
- **Python in Excel preview status:** Some subscription types (for example Education) are still described as preview. The ja-jp page says the preview ended for Enterprise/Business, which does not fully match the English page. — [Microsoft Support](https://support.microsoft.com/en-us/office/python-in-excel-availability-781383e6-86b9-4156-84fb-93e786f7cab0); [ja-jp](https://support.microsoft.com/ja-jp/excel/python/python-in-excel-availability)
- **Python in Excel sandbox:** Code runs in the Microsoft cloud, so an internet connection is required ([WPS third-party summary](https://www.wps.com/office-quick-solution/others/when-will-python-in-excel-be-available-for-business-users/)). It cannot access local files ([DataCamp tutorial](https://datacamp.com/tutorial/python-in-excel)). You cannot install packages beyond Microsoft's curated set ([Microsoft Q&A answer](https://learn.microsoft.com/answers/a/12190090)).
- **Python in Excel reliability:** Users report intermittent availability and blocking issues even on business licences. — [Tech Community thread](https://techcommunity.microsoft.com/discussions/excelgeneral/python-in-excel/4491055); [Microsoft Q&A](https://learn.microsoft.com/answers/a/12176000)
- **xlwings classic vs Python in Excel:** xlwings is a free open-source package that connects Excel to a *local* Python install. It can use any locally installed package and does not need M365. — [Microsoft Q&A answer](https://learn.microsoft.com/answers/a/12190090); [xlwings GitHub (BSD-licensed)](https://fr.github.com/xlwings/xlwings)
- **xlwings PRO licensing:** PRO is source-available and dual-licensed: PolyForm Noncommercial 1.0.0 (free for non-commercial use) or the xlwings PRO License (paid plan for commercial use). Deploy keys are bound to a specific xlwings version. — [xlwings docs: license](https://docs.xlwings.org/en/latest/license.html); [License key docs](https://docs.xlwings.org/en/stable/pro/license_key.html)
- **xlwings Lite:** Office add-in that runs Python through Pyodide inside the add-in browser runtime, with no local Python needed. It is free for personal and commercial use with no registration, has no execution quotas, and can be self-hosted. — [lite.xlwings.org](https://lite.xlwings.org/); [Microsoft Marketplace listing WA200008175](https://appsource.microsoft.com/en-us/product/office/WA200008175)
- **xlwings Lite limitation:** No access to the local file system. — [xlwings-utils PyPI page (third party)](https://pypi.org/project/xlwings-utils/26.1.0/)
- **LET/LAMBDA:** Ship to M365 subscribers as part of the premium Excel feature set. — [Microsoft Q&A](https://learn.microsoft.com/answers/a/12595302)
- **Copilot Agent Mode timeline:**
  - Agent Mode reached GA on Excel for the web (roadmap item published 17 Dec 2025). — [Excel blog: GA on web](https://techcommunity.microsoft.com/blog/excelblog/agent-mode-in-excel-is-now-generally-available-on-excel-for-web/4476092)
  - On 27 Jan 2026 it went GA across web, Windows and Mac for commercial M365 Copilot licences and for M365 Personal/Family/Premium (AI-credit model). EU/UK were initially excluded. — [Excel blog: GA on desktop](https://techcommunity.microsoft.com/blog/excelblog/agent-mode-in-excel-is-now-generally-available-on-desktop/4457408)
  - EU availability was added around Feb 2026. — [What's new in Excel Feb 2026](https://techcommunity.microsoft.com/blog/excelblog/whats-new-in-excel-february-2026/4496014)
  - Renamed "Copilot in Excel (formerly Agent Mode)" from 9 Mar 2026. — [Tech Community forum](https://techcommunity.microsoft.com/discussions/microsoft365copilot/agent-mode-in-copilot-for-excel/4500152/replies/4500636)
  - Microsoft announced on 22 Apr 2026 that Copilot's agentic capabilities in Word/Excel/PowerPoint are GA. — [Microsoft 365 blog](https://microsoft.com/en-us/microsoft-365/blog/2026/04/22/copilots-agentic-capabilities-in-word-excel-and-powerpoint-are-generally-available/)
  - The GCC (US government) version was still "in development" as of a 17 Jul 2026 roadmap update. — [M365 roadmap mirror RM542181](https://mc.merill.net/message/RM542181/v/2026-07-17T22-12-56-0000000Z)

### Inferences
- Practical architecture for an engineering firm in 2026:
  - Excel stays the input/UI layer (named ranges, data-validated input tables).
  - A local Python process does the heavy work. It reads the workbook via openpyxl or pandas (file-based, no Excel needed, works on Linux/CI), or via xlwings (live COM link, Windows/macOS). It then calls CAD and analysis APIs and writes DXF and reports.
  - Python in Excel and xlwings Lite suit in-sheet calcs and plots only. They cannot reach COM, local executables (ODA File Converter, HEC-RAS, SWMM engines on disk) or local files.
- Copilot/Agent Mode can build and explain formulas and sheets. Nothing found shows it driving external engineering software, so it is a productivity aid, not an integration path.
- **[unverified, prior knowledge]** Several other points were not checked this session:
  - openpyxl: version 3.1.x, MIT licence. It reads and writes .xlsx but does not evaluate formulas, so it reads cached values only. Use `data_only=True`, and the workbook must have been saved by Excel; otherwise use formulas/pycel or LibreOffice headless recalculation.
  - Office Scripts are TypeScript, run in Excel web/desktop, and integrate with Power Automate. They cannot call local programs.
  - VBA is still supported in desktop Excel. Microsoft retired VBScript (Windows feature-on-demand deprecation), which affects VBA projects that call VBScript.RegExp; newer Excel builds added native REGEX functions.
  - Excel Labs is a Microsoft Garage add-in with an Advanced Formula Environment for authoring and sharing LAMBDA modules.

### Gaps
- Could not fetch support.microsoft.com or xlwings.org directly (sandbox DNS). The exact December 2026 GA status of Python in Excel per SKU, and current xlwings PRO pricing, are not verified.
- No current version number confirmed for xlwings classic (CalVer since 2025? unverified), openpyxl, or Excel Labs.
- No authoritative 2026 statement on VBA's deprecation roadmap was found.

## 2. Drawing generation: ezdxf, DWG via ODA, AutoLISP/.scr, AutoCAD APIs, Civil 3D, BricsCAD, LibreCAD/QCAD, DXF→PDF

### Takeaway
ezdxf (MIT, latest 1.4.x, 1.4.5 seen on PyPI) is the de facto open-source engine for generating DXF plan sheets from Python. It covers entities, layouts/paperspace, viewports, dimensions and hatches. It cannot write DWG itself: DWG requires the free (proprietary) ODA File Converter via the `odafc` add-on. PDF/PNG/SVG come from ezdxf's drawing add-on.

### Cited Findings
- **ezdxf version and licence:** Latest version on PyPI is 1.4.5, MIT-licensed. Python requirement metadata says `>=3.10`, while the description text says Python 3.11+ (inconsistent). — [PyPI JSON for ezdxf](https://pypi.org/pypi/ezdxf/json)
- **ezdxf release timing:** Debian testing received ezdxf 1.4.3 on 2026-01-24, which places 1.4.3 at or before Jan 2026. 1.4.5 is therefore a 2026 release (exact date not confirmed). — [Debian tracker](https://tracker.debian.org/pkg/ezdxf/news/)
- **ezdxf release notes** are kept in the project's Logseq knowledge graph (notes/pages/Release Notes v1.x.md). — [Debian source: Release Notes v1.3.x](https://sources.debian.org/src/ezdxf/1.4.1-1/notes/pages/Release%20Notes%20v1.3.x.md)
- **odafc add-on, reading:** Uses an installed ODA File Converter to convert DWG/DXB/DXF into a temporary DXF and load it with ezdxf. — [ezdxf docs: ODA File Converter Support](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html)
- **odafc add-on, writing:** Exports a DXF document as DWG through the same converter. ezdxf cannot convert DXF to DWG by itself. — [ezdxf docs: odafc](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html); [example odafc_write_dwg.py](https://sources.debian.org/data/main/e/ezdxf/1.4.1-1/examples/addons/odafc_write_dwg.py)
- **odafc add-on, platforms:** ODA File Converter must be installed separately and exists for Windows, macOS and Linux. On Linux an AppImage path can be configured (`unix_exec_path`), and `xvfb` may be needed to suppress the GUI. A `convert()` function was added in the 1.0 line. — [ezdxf docs: odafc](https://ezdxf.readthedocs.io/en/stable/addons/odafc.html); [odafc-addon notes](https://sources.debian.org/src/ezdxf/1.4.1-1/notes/pages/odafc-addon.md)
- **ezdxf CLI:** Can export modelspace to PNG/SVG/PDF. — [Debian manpage ezdxf(1)](https://manpages.debian.org/bookworm/python3-ezdxf/ezdxf.1)
- **CAD-side companion reader:** A separate `ezdwg` package exists on PyPI (RSS feed found). Its maturity and licence were not checked. — [PyPI RSS ezdwg](https://pypi.org/rss/project/ezdwg/releases.xml)

### Inferences
- **[unverified, prior knowledge] ezdxf capabilities:**
  - Writes DXF R12 and R2000–R2018 (AC1009, AC1015–AC1032). Layouts and paperspace with VIEWPORT entities and scale control need R2000+.
  - Dimension support covers linear/aligned/rotated, angular, radial/diameter and ordinate, rendered via `render()`. Also supports HATCH (pattern and solid), MTEXT, blocks with ATTRIB/ATTDEF (title blocks), tables (via add-on) and the `MTextExplode` add-on.
  - The drawing add-on (`ezdxf.addons.drawing`) has frontends/backends for matplotlib, PyQt, SVG, PyMuPDF (PDF/PNG) and HPGL/2, and supports paperspace layouts at a fixed page size and scale.
  - This matches the local skill "mejora-planos-dxf", which says its recipes were verified against ezdxf 1.4.4.
- **[unverified, prior knowledge] DXF→PDF routes:**
  - ezdxf drawing add-on with the PyMuPDF backend (vector PDF, lineweights) or the matplotlib backend.
  - ODA File Converter does not produce PDF.
  - AutoCAD/BricsCAD/Civil 3D plotting with .scr/LISP batch (`-PLOT`, PUBLISH) or Autodesk Platform Services (APS) Design Automation for AutoCAD (cloud, paid per use).
  - LibreCAD 2.2.x and QCAD (CE is GPL; QCAD Pro is commercial and adds DWG plus its `dwg2pdf` command-line tool) can open DXF. QCAD Pro's command-line tools are a cheap batch DXF/DWG→PDF route.
- **[unverified, prior knowledge] Excel→AutoLISP/.scr pattern:**
  - Excel formulas (or VBA) concatenate command strings such as `_.PLINE x,y ...` and `_.-INSERT block ...` into a .scr file, which AutoCAD runs with SCRIPT or `accoreconsole.exe /s`.
  - This is the lowest-tech approach and still common in Latin American practice.
  - Weak points: it depends on locale (decimal comma vs point), object snaps (use `_non` or OSMODE 0) and command-line versions of commands.
- **[unverified, prior knowledge] AutoCAD/BricsCAD/Civil 3D APIs:**
  - AutoCAD ActiveX/COM can be driven from Python (pyautocad, win32com), but is slow and fragile for large drawings.
  - .NET (C#) is the full API. AutoCAD 2025+ moved to .NET 8, which broke older plug-ins.
  - AutoCAD LT has no LISP before LT 2024 and no .NET/COM.
  - Civil 3D plan production (Create View Frames → Create Sheets for plan/profile) is the standard way to produce longitudinal sewer/road profile sheets. It can be driven by the Civil 3D .NET API or Dynamo for Civil 3D.
  - BricsCAD supports LISP, .NET, BRX and COM at a lower licence cost.
  - PyRx (CEXT) is a newer Python-in-AutoCAD/BricsCAD wrapper of ObjectARX. The local skill also mentions it.
- For deterministic, server-side, licence-free output, the recommended chain is: Excel (openpyxl) → Python geometry → ezdxf (R2013/R2018) with paperspace layouts and an attribute-based title block → `odafc.export_dwg()` for DWG deliverables → ezdxf drawing add-on (PyMuPDF backend) for PDF.

### Gaps
- Could not open ezdxf.readthedocs.io (sandbox). Feature list, supported DXF versions, the release date of 1.4.5 and PyMuPDF backend details are from prior knowledge, not verified this session.
- No current info verified on AutoCAD 2026/2027 API changes, Civil 3D 2026/2027 plan production, BricsCAD V26, LibreCAD 2.2.x, or QCAD version numbers and licensing.
- APS Design Automation pricing in 2026 not checked.

## 3. Analysis software APIs (CSI OAPI, Robot, OpenSeesPy, EPANET/WNTR, SWMM/pyswmm, HEC-RAS, HEC-HMS, OpenFlows, Revit/Dynamo, IfcOpenShell)

### Takeaway
Almost every major civil analysis package is now scriptable from Python:
- Commercial structural tools (ETABS/SAP2000/SAFE, Robot) through COM.
- Open hydraulic engines (EPANET, SWMM) through mature PyPI packages.
- HEC-RAS mostly through community libraries (ras-commander, rashdf) rather than an official USACE API.
- HEC-HMS through its Jython API.
- Bentley OpenFlows through its .NET API (Python wrappers are third-party).

### Cited Findings
- **CSI OAPI documentation and Python example:** Docs ship as CHM files in the install folder (CSI_OAPI_Documentation.chm for SAP2000; "CSI API ETABS v1.chm" for ETABS). The SAP2000 CHM includes a Python COM example ("Example 7"). — [VIKTOR blog: Python to automate SAP2000 (Nov 2024)](https://www.viktor.ai/blog/174/python-to-automate-sap2000); [VIKTOR SDK ETABS](https://docs.viktor.ai/sdk/api/external/etabs/)
- **CSI OAPI connection from Python:** Typical calls are `comtypes.client.CreateObject('ETABSv1.Helper')` to launch ETABS, or `GetActiveObject("CSI.ETABS.API.ETABSObject")` to attach to a running instance. — [neutralaxis ETABS API guide](https://neutralaxis.github.io/ETABS/ETABS%20API/Getting_Started); [Etabs-API-Python wiki](https://github.com/danielogg92/Etabs-API-Python/wiki/01.-Getting-Started)
- **CSI OAPI troubleshooting:** Attach failures are common and are usually solved by checking that ETABS is open and checking the comtypes version. — [Eng-Tips thread](https://www.eng-tips.com/viewthread.cfm?qid=477710)
- **CSI OAPI wrapper:** Sap2000py is a PyPI wrapper over the SAP2000 API (depends on comtypes). — [PyPI Sap2000py](https://pypi.org/project/Sap2000py)
- **Bentley STAAD.Pro:** Has an OpenSTAAD Python path. — [Bentley docs: OpenSTAAD in Python](https://docs.bentley.com/LiveContent/web/STAAD.Pro%20Help-v21/en/GUID-73F491D8-3F8F-4F0D-AF2A-E49D6C33FFB9.html)
- **OpenSeesPy version:** The main package's latest confirmed version is 3.7.1.2 (2025-02-21 on piwheels). An `openseespy-mac-arm` build 3.7.1.4 appeared 2026-01-01. Sources conflict on the latest version. — [piwheels openseespy](https://www.piwheels.org/project/openseespy); [PyPI RSS openseespy-mac-arm](https://pypi.org/rss/project/openseespy-mac-arm/releases.xml); [Cloudsmith](https://cloudsmith.com/navigator/pypi/openseespy)
- **OpenSeesPy alternative:** An independent `opensees` package reproduces the OpenSeesPy functions. — [PyPI opensees](https://pypi.org/project/opensees)
- **WNTR (USEPA):** Release files for 1.5.0 are on PyPI (date not confirmed). — [PyPI wntr](https://pypi.org/pypi/wntr); [GitHub USEPA/WNTR](https://github.com/USEPA/WNTR)
- **Other EPANET packages:**
  - epyt latest is 2.3.5.2 (4 Jun 2026). — [pepy epyt](https://pepy.tech/project/epyt)
  - epanet-plus (MIT) has conflicting versions: 0.2.3 (May 2026) per the PyPI RSS feed vs 0.3.3 (27 Nov 2026) per pepy. — [PyPI RSS epanet-plus](https://pypi.org/rss/project/epanet-plus/releases.xml); [pepy epanet-plus](https://pepy.tech/project/epanet-plus)
- **pyswmm engine support:** pyswmm 1.2–1.5 use swmm-toolkit 0.9.1–0.15.0, covering SWMM engine 5.1.14–5.2.4 on Python 3.7–3.12. Since 1.3.1 the engine can be pinned with pip extras such as `pyswmm[swmm5.2.4]`. — [GitHub pyswmm](https://github.com/pyswmm/pyswmm); [PyPI pyswmm 1.5.1](https://pypi.org/project/pyswmm/1.5.1)
- **swmmio:** Works mainly on .inp/.rpt files and needs a separately installed SWMM5 engine to run models. — [swmmio docs v0.5.2](https://swmmio.readthedocs.io/en/v0.5.2/); [swmmio CHANGELOG](https://github.com/pyswmm/swmmio/blob/master/CHANGELOG.md)
- **New SWMM package:** A new `openswmm` package exists on PyPI (not evaluated). — [PyPI openswmm](https://pypi.org/project/openswmm)
- **ras-commander overview:** MIT-licensed Python library (CLB Engineering / community) that automates HEC-RAS: project files, plan execution, HDF results. It has a RasHdf class for 2D mesh results and a legacy RasControl for HECRASController COM (RAS 3.x–4.x). — [PyPI ras-commander](https://pypi.org/project/ras-commander/)
- **ras-commander versions:** 0.92.0 is listed on PyPI. Release notes say the default HEC-RAS version was bumped from 6.6 to 7.0. — [PyPI ras-commander 0.92.0](https://pypi.org/project/ras-commander/0.92.0/); [ras-commander release notes](https://ras-commander.readthedocs.io/en/latest/development/release-notes/)
- **rashdf (FEMA FFRD):** h5py-based reader for HEC-RAS geometry and plan HDF5 files. RasGeomHdf and RasPlanHdf export GeoDataFrames, a CLI exports to GIS formats, and S3 access works via fsspec. Newest version seen is 0.6.0. — [GitHub fema-ffrd/rashdf](https://github.com/fema-ffrd/rashdf); [rashdf docs](https://rashdf.readthedocs.io/en/latest/)
- **HEC-RAS future line (USACE):** USACE describes "RAS 2025" as the new software replacing HEC-RAS, with HEC-RAS 6.6 as the final maintained 6.x version. A later story says both 6.6 and RAS 2025 are supported. — [DVIDS: New Software Signals Shift…](https://www.dvidshub.net/news/555375/new-software-signals-shift-future-hydraulic-modeling)
- **HEC-RAS 6.7 / 7.0 (conflicting, third party):** A third-party mirror lists HEC-RAS 6.7 (13 Jan 2025) through 6.7.0.5 (16 Apr 2026) and a "7.0" (18 Apr 2026). This conflicts with the USACE "6.6 final" statement and is unverified. — [Turbo.net HEC-RAS releases](https://hub.turbo.net/run/usace/hec-ras/releases); [Substack: HEC-RAS 6.7 Beta 4](https://antoniocotroneo.substack.com/p/hec-ras-67-beta-4)
- **HEC-HMS Jython API:** HEC-HMS is scripted through its Jython API. USACE CERL documented batch-running gridded HMS models from Python. — [DTIC report AD1186446](https://apps.dtic.mil/sti/html/trecms/AD1186446/index.html)
- **hms-commander:** Generates Jython scripts and runs them with `hec-hms.cmd -s script.py`. It supports HMS 3.x (Python 2 scripts) and 4.x. — [hms-commander docs](https://hms-commander.readthedocs.io/en/latest/user_guide/execution/)
- **HEC-Commander setup notes:** Call for JDK 20.0.1 for HMS 4.9 and Jython 2.7.3. — [HEC-Commander](https://gpt-cmdr.github.io/HEC-Commander)
- **Bentley OpenFlows (WaterGEMS/WaterCAD):** Exposes .NET APIs (OpenFlows Water API plus WaterObjects.NET). Python access goes through the third-party `pyofw` wrapper (pythonnet), which needs a python.exe.config file and an installed OpenFlows product. — [GitHub worthapenny/pyofw](https://github.com/worthapenny/pyofw); [OpenFlows-Water ModelMerger](https://github.com/worthapenny/OpenFlows-Water--ModelMerger)
- **Bentley SewerGEMS:** Runs standalone or inside OpenRoads, MicroStation, AutoCAD and ArcGIS Pro. — [SewerGEMS datasheet](https://bentley.com/pds-openflows-sewergems-ltr-en-lr)
- **IfcOpenShell / Bonsai:** Bonsai v0.8.0 (formerly BlenderBIM, Sept 2024) upgraded to IfcOpenShell 0.8.0 and added IFC4X3 support including infrastructure and linear (alignment) geometry. — [BlenderNation](https://www.blendernation.com/2024/09/01/bonsai-previously-blenderbim-add-on-v0-8-0-adds-blender-4-2-and-much-more/)
- **IFC 4.3 IfcAlignment:** Substantially updated for infrastructure (horizontal, vertical, cant). — [AEC Magazine: IFC for infrastructure](https://aecmag.com/collaboration/ifc-for-infrastructure/)

### Inferences
- The integration pattern is the same everywhere: Excel input table → Python builds the model file or calls the API → run → read results (COM tables, HDF5, .rpt/.out) → write back to Excel (openpyxl/xlwings) and to DXF/report.
  - For sewer and stormwater, swmmio/pyswmm let a spreadsheet of manholes and pipes become a SWMM .inp, be simulated, and feed HGL/EGL back to a profile drawing.
  - For water distribution, WNTR builds and runs EPANET networks.
- COM-based tools (CSI, Robot, HECRASController, AutoCAD ActiveX) tie the workflow to Windows desktops with licensed software, so it cannot run in CI or Linux servers. File-based tools (SWMM .inp, EPANET .inp, HEC-RAS HDF via rashdf, IFC) can.
- **[unverified, prior knowledge]**
  - Autodesk Robot Structural Analysis exposes a COM API (RobotOM) usable from Python via pythonnet/comtypes. Autodesk has signalled Robot's maintenance-only status.
  - Revit is automated through Dynamo (Python nodes, CPython 3) and pyRevit (IronPython/CPython). Revit 2025+ moved to .NET 8.
  - IfcOpenShell 0.8.x is LGPL-3.0, with `ifcopenshell.api` for authoring IFC4.3 alignments (`ifcopenshell.api.alignment`).
  - SAFE also exposes the CSI OAPI.
  - CSI ETABS v22 / SAP2000 v26 are the 2025–2026 versions; the OAPI also supports .NET.

### Gaps
- docs.csiamerica.com was not reached. The current ETABS/SAP2000/SAFE versions and OAPI changes in 2026 are not verified.
- No verified 2026 info for Robot API status, pyRevit or Dynamo versions, IfcOpenShell 0.8.x latest patch, or official Bentley OpenFlows Python support. Bentley may have released official Python bindings; not confirmed.
- No verified release dates for WNTR 1.5.0, pyswmm latest (1.5.x?), or the HEC-RAS 6.7/7.0/RAS 2025 status. The USACE and third-party sources conflict.
- HEC-RAS official automation for RAS 2025 (any API) was not found.

## 4. Calc report generation (handcalcs, forallpeople/pint, Jupyter/Quarto, python-docx, efficalc, CalcPad)

### Takeaway
Python offers a mature "calc-sheet as code" stack:
- handcalcs renders Python as LaTeX hand-calc style: symbolic formula, then substitution, then result.
- forallpeople and pint provide units.
- efficalc (MIT) builds printable engineering calc reports.
- Jupyter/Quarto or python-docx/docxtpl turn results into PDF/DOCX.

This is the auditable alternative to opaque Excel formulas.

### Cited Findings
- **efficalc:** MIT-licensed library for engineering calculations with automatic report building. Calcs are written as a function, and `ReportBuilder` saves the report to file or opens it in a browser. Latest version seen is 1.2.7. — [PyPI efficalc](https://pypi.org/project/efficalc/); [efficalc docs](https://youandvern.github.io/efficalc); [efficalc integration docs](https://youandvern.github.io/efficalc/integration.html)
- **handcalcs:** Renders Python calculation cells as LaTeX (symbolic formula then numeric substitution), mainly in Jupyter. Version 1.9.x seen. forallpeople was designed to be compatible with handcalcs. — [handcalcs (ecosyste.ms)](https://awesome.ecosyste.ms/projects/github.com%2Fconnorferster%2Fhandcalcs)
- **Jupyter vs Excel:** Practitioners have debated Jupyter notebooks versus Excel for engineering calculations. — [Eng-Tips thread](https://eng-tips.com/threads/using-jupyter-notebooks-vs-excel-for-engineering-calculations.473306)

### Inferences
- **[unverified, prior knowledge] Tool details:**
  - pint (BSD) is the general units library.
  - python-docx (MIT) and docxtpl (Jinja2 in Word templates) generate DOCX memorias de cálculo from firm templates.
  - Quarto renders Jupyter/.qmd to PDF via LaTeX/Typst and to DOCX.
  - CalcPad (free, open-source since v6/7, MIT; Windows, with CalcPad.Core cross-platform) is a text-based calc-sheet language producing HTML/DOCX/PDF with units, an alternative to Mathcad/SMath.
  - Mathcad Prime and SMath Studio remain commercial/free GUI options.
- A recommended chain:
  1. Read inputs from Excel (openpyxl/pandas).
  2. Run the calcs in Python functions (efficalc or handcalcs with forallpeople).
  3. Render one report (Quarto PDF or docxtpl DOCX) with embedded figures (matplotlib).
  4. Embed PNG/PDF previews of the DXF sheets produced by the ezdxf drawing add-on.
  5. Keep a single source of truth with the same Python objects feeding both report and drawing.

### Gaps
- No verified 2026 versions or dates for handcalcs, forallpeople, pint, python-docx, Quarto, or CalcPad.
- Could not confirm efficalc 1.2.7's release date or whether it remains maintained in 2026.

## 5. Real examples/repos linking Excel calcs to DXF drawings (rebar detailing, canal sections, sewer profiles)

### Takeaway
No single open-source repo found does Excel input → design → DXF detailing end to end for footings, canals or sewer profiles. Building blocks exist for rebar/beam detailing (etacad, pyconcrete, dxfstructure, FreeCAD-Reinforcement), and the Excel and profile parts are typically custom glue code. Commercial and closed toolkits fill the gap.

### Cited Findings
- **etacad:** Python package using ezdxf to draw Bar, Stirrup, Beam and Column details to DXF. Slab and isolated-footing classes are on the roadmap (not done). No Excel integration. — [PyPI etacad](https://pypi.org/project/etacad); [etacad docs: usage](https://etacad.readthedocs.io/en/stable/usage.html)
- **pyconcrete:** Draws concrete plan details: beam shapes, size text, dimension lines, axes and rebar helpers. — [GitHub ebrahimraeyat/pyconcrete](https://www.github.com/ebrahimraeyat/pyconcrete)
- **dxfstructure:** "Structural engineering dxf drawing system" for steel and RC detailing drawings. — [PyPI dxfstructure](https://pypi.python.org/pypi/dxfstructure)
- **FreeCAD-Reinforcement:** FreeCAD workbench for rebar detailing (can export drawings). — [GitHub amrit3701/FreeCAD-Reinforcement](https://www.github.com/amrit3701/FreeCAD-Reinforcement)
- **Commercial toolkits:** Commercial and closed "PyStructural DXF"-type toolkits (beams, columns, rebar detailing) are marketed via LinkedIn/Hotmart. — [LinkedIn post](https://ec.linkedin.com/in/jos%C3%A9-freire-b6b370279)
- **VIKTOR:** Low-code Python app platform with documented ETABS/SAP2000 integrations, which can serve as the web front end replacing Excel. — [VIKTOR docs: integrate ETABS/SAP2000](https://docs.viktor.ai/docs/tutorials/integrate-etabs-sap2000/)

### Inferences
- **Sewer profile:** For longitudinal sewer profiles (perfil longitudinal de alcantarillado), the practical open path is:
  - Excel table of manholes (station, ground level, invert levels, diameter, slope)
  - → pandas
  - → ezdxf polylines for ground and pipe crown/invert
  - → manhole blocks, plus a "guitarra" data band built from text/lines in paperspace
  - → odafc DWG, plus PDF via the drawing add-on.

  swmmio/pyswmm can supply the hydraulic grade line. Civil 3D plan production is the commercial alternative.
- **Canal cross-sections:** Parametric trapezoidal/rectangular sections computed in Excel (Manning normal depth) map directly to ezdxf closed polylines, HATCH for concrete lining, and DIMENSION entities. One Python function per section type can produce a block reused at each station.
- **Footings/beams:** Etacad's Bar/Stirrup classes or a custom ezdxf block library can draw rebar from quantities computed in Excel. The rebar schedule (planilla de fierros) is generated as an ezdxf table or as an Excel/DOCX table from the same data.
- The local skill "anthropic-skills:mejora-planos-dxf" in this environment already contains audited ezdxf 1.4.4 recipes for title blocks, viewports and scale, layers, profiles, sections and rebar. It is a practical internal resource to cite or use.

### Gaps
- No open repository found that implements Excel → longitudinal sewer profile DXF or Excel → canal cross-section DXF end to end. This statement relies on limited searching (one query), so more may exist on GitHub under Spanish/Portuguese names (e.g. "perfil longitudinal ezdxf", "planilla de fierros python").
- Could not verify etacad's 2026 maintenance status or latest version (0.0.13 seen).
