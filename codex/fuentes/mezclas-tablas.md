# Diseño de mezclas: tablas del ACI 211.1 y resistencia media según ACI, APNB 1225001 y CBH-87

Completa a `mezclas-aci211.md`, que no tenía las tablas. Los valores están en `mezclas-tablas.json`; el código y el
validador se comparan contra ese archivo.

## Documentos leídos

| Abrev. | Documento | Uso |
|---|---|---|
| **PUC** | C. Videla, «Dosificación de hormigones», Pontificia Universidad Católica de Chile, cap. 7, págs. 48–64 (sitio de V. Yepes, UPV) | ACI 211.1-81 rev. 1985: tablas 25, 27 a 32 y 35 |
| **UFPS** | Libro de la Universidad Francisco de Paula Santander, cap. 2, págs. 23–31 | Las mismas tablas, convertidas de unidades inglesas |
| **UNAM** | «Diseño de mezclas», Facultad de Ingeniería, dos ejemplos completos | Casos de prueba |
| **UPV** | V. Yepes, «Dosificación de hormigones», condiciones de ejecución | fcm = α·fck + β |
| **APNB** | APNB 1225001-2 (2016), comentarios R5.3.2 y R5.4.1, págs. 34–35 (CADECOCRUZ) | Resistencia media en Bolivia |
| **Compendio** | Archivo del usuario «ACI211-CBH87-NB1225001» | Agua sin aire, edición 1991 métrica |
| **CHARCAS**, **NSR** | Ver `mezclas-aci211.md` | Caso de prueba; f'cr y durabilidad |

## Decisiones

1. **Agua sin aire incorporado:** edición 1991 métrica (compendio). UFPS da lo mismo dentro de 3 kg y el ejemplo 1 de la
   UNAM usa 205 l para 19 mm y 10 cm. **Con aire incorporado:** edición 1985 (PUC, tabla 30); el ejemplo 2 de la UNAM usa
   160 kg y 5 % para 25 mm y 3 a 5 cm. La memoria declara las dos ediciones.
2. **a/c:** PUC, tabla 25, con interpolación lineal. Son cilindros a 28 días, cemento tipo I y árido de 20 a 25 mm. Por
   debajo de 14 MPa se usa el valor de 14 MPa. Por encima de la tabla (45 MPa sin aire, 35 con aire) no se dosifica: hacen
   falta mezclas de prueba. No se usa la fila «350 → 0,47/0,39» del compendio porque PUC y UFPS dan 0,48/0,40.
3. **Volumen de grava, 19 mm y MF 3,0:** 0,60 (PUC). El 0,59 de UFPS rompe la serie de 0,02 y se toma como errata.
4. **Durabilidad:** NSR-10 tabla C.4.3.1. No se consiguió la tabla de CBH-87 ni la de la APNB, y se dice en la memoria.
5. **Áridos rodados:** el agua baja 18 kg/m³ sin aire o 15 kg/m³ con aire (PUC, nota de la tabla 31).

## Resistencia media requerida, tres reglas

| Regla | Sin registro de ensayos | Con desviación estándar `ss` |
|---|---|---|
| `aci` · ACI 318-08 (NSR-10 C.5.3) | f'c < 21: +7,0 · 21 a 35: +8,3 · más de 35: 1,10·f'c + 5,0 | Mayor de C.5-1 y C.5-2 (o C.5-3), con el factor por número de ensayos |
| `apnb` · APNB 1225001 | f'c + 8,5 MPa y solo hasta 35 MPa (R5.4.1) | Las mismas ecuaciones 5-1 a 5-3 (R5.3.2) |
| `cbh` · terminología CBH-87 | medias 1,50·fck + 2,0 · buenas 1,35·fck + 1,5 · muy buenas 1,20·fck + 1,0 (MPa) | No la usa |

- De la **APNB** se leyeron los comentarios (parte 2), no el articulado. Es un anteproyecto.
- De **CBH-87** no se tiene el texto. La planilla boliviana CHARCAS declara «Terminología según CBH-87» y usa
  `fcm = 1,35·fck + 15 kg/cm²` para condiciones buenas, igual a la fila «buenas» de la UPV. Las otras dos filas vienen de la
  UPV. La memoria lo dice con esas palabras.
- f'c (cilindro, ACI) y fck (CBH-87) se comparan con el mismo número. Es una simplificación y se declara.

## Casos de prueba

- **UNAM 1:** 25 MPa ≈ 250 kg/cm²; 205 l; a/c 0,617; cemento 332,25; grava 0,64·1580 = 1011,2; por peso, arena 796,55 kg.
- **UNAM 2:** con aire; 160 kg; a/c 0,50 por exposición; cemento 320; grava 0,67·1520 = 1018; arena por volumen 0,309 m³;
  por peso 792; humedad 3 y 4 %, absorción 0,5 y 0,7 % → agua por añadir 108 kg, grava 1048, arena 824.
- **CHARCAS:** ver `mezclas-aci211.md` §1.1.
