# Planillas 2026 — planilla integrada de ingeniería civil

Implementación de referencia del flujo **datos → cálculo con cláusulas → memoria Excel → lámina DXF → PDF/DWG**.

## `zapata_aislada.py`
Zapata aislada céntrica, ACI 318-19 (SI): dimensionamiento en planta por presión admisible,
punzonamiento con factor de tamaño λs, corte en una dirección (22.5.5.1c), flexión en cara de
columna, As mínima y separación máxima. Si no cumple corte, aumenta `h` de 50 en 50 mm.

```bash
pip install ezdxf openpyxl matplotlib
python zapata_aislada.py --salida salida            # datos por defecto
python zapata_aislada.py --xlsx salida/zapata_Z-1.xlsx --salida salida   # relee la hoja DATOS
```

Salidas en `salida/`: `zapata_Z-1.xlsx` (DATOS + RESULTADOS), `zapata_Z-1.dxf`
(R2010, layout A3 `EST-01`, viewport a 1:25 bloqueado, capas NCS, cajetín como bloque con
atributos, cotas con estilo `COTA_1_25`), `zapata_Z-1.png` (control visual) y `.dwg` solo si
está instalado ODA File Converter.

**Prototipo demostrativo:** revisar por ingeniero responsable. El formato de lámina/cajetín
no está validado contra exigencias de contratantes bolivianos.
