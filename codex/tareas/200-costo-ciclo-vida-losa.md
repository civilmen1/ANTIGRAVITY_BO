# 200 · Losa: comparación económica por costo de ciclo de vida
Agente: codex
Archivos: apps/frava-losa/, apps/frava-canal/src/costos/ (menos `tools/validar_*.py`)
Pruebas: `codex/tareas/200.pruebas.sh`

Lee antes: `codex/tareas/199-*.md` y `codex/revisiones/{197,198,199}.md`, el módulo `apps/frava-canal/src/costos/`, cómo lo usan `apps/frava-viga/` y `apps/frava-columna/`, `codex/ESTANDAR-ENTREGABLES.md` (§2 punto 12 y §7) y en Losa `App.js`, `metro.config.js`, `src/ui/{menu,datos,PanelLosa}.js`, `src/ui/pantallas/{CalculoLosa,UnaDireccion,Plano}.js`, `src/draw/{acerosLosa,planoSinVigas,planoVigueta,planosLosa}.js`, `src/calc/{nervada,vigueta,sinVigas}.js`, `tools/{casos,memorias}_losa.js`, `tools/validar_costos_losa.py`. No modifiques los validadores.

## 1. Objetivo

Que el proyectista compare los sistemas de losa que resuelven el mismo vano y las mismas cargas, y elija el de menor costo total en valor presente. Usa `configurarPorCantidad` y `conTransferencia`; no copies código. Lo nuevo que necesite el módulo va como opción, sin cambiar las otras apps.

## 2. Obra nueva `costos`, «Comparación económica»

Grupo «Losas», al final del menú, con su trazo. Se comporta como en Viga: abre sin precios, tasa ni período, tiene el ejemplo de la FHWA, partidas por cantidad y precio 0 permitido. Las dos alternativas vacías se llaman «Alternativa 1» y «Alternativa 2». `fflate` se resuelve en `metro.config.js` como en Columna.

### Transferencia

Botón «Llevar a la comparación económica» junto a la planilla en estas cinco obras. «Panel sobre vigas o muros» y «Losa sin vigas» por el método directo no llevan botón. El origen es el tipo y sus medidas, como en Viga: la misma losa se actualiza conservando sus precios y otra se agrega.

| Obra | Origen | Nombre |
|---|---|---|
| `plano` | `panel-…` (h, f′c) | `Panel sobre vigas · h 150` |
| `unaDireccion` | `unaDireccion-…` (h, f′c) | `Maciza en una dirección · h 180` |
| `nervada` | `nervada-…` (h, bw, s, aligeramiento, f′c) | `Nervada · h 250 · s 600` |
| `vigueta` | `vigueta-…` (paso, h, f′c) | `Vigueta pretensada · h 200 · paso 500` |
| `sinVigas` | `sinVigas-…` (h, f′c) | `Losa sin vigas · h 220` |

Si dos alternativas distintas tienen el mismo nombre, el módulo ya agrega el número.

Todas las cantidades son **por m² de losa**. Longitudes en m y secciones en mm:

- **Hormigón f′c (m³/m²):** macizas y sin vigas, h/1000. Nervada, [hf + bw·(h − hf)/s]/1000. Vigueta, `cantidades.hormigon` más el macizado, 2·macizado·(altoComplemento/1000)·(anchoComplemento/paso)/ln.
- **Acero de refuerzo fy (kg/m²)**, 7850 kg/m³:
  - `panel`: total de la planilla entre la·lb. `unaDireccion`: total de la planilla entre ancho·ln.
  - `nervada`: barras inferiores, barras·área·ln; superiores, As·longitud de los trazos de `trazosLongitudinales` (en voladizo, ln más la extensión); ambas entre s·ln. Más el As de la loseta por metro. Es acero teórico: la app no elige barras para el superior ni la loseta.
  - `vigueta`: el As de la loseta por metro, con fy = 420 MPa.
  - `sinVigas`: solo la parte de cada barra que está dentro del panel, dividida entre el área del panel. El panel va de eje a eje y, en un lado extremo, hasta el borde de la losa (c/2 más allá del eje). De cada barra se cuenta la fracción de su longitud recta dentro de esos límites, más el gancho completo si lo tiene. Una barra colocada sobre un eje interior cuenta la mitad. Así no se paga dos veces el acero compartido con el panel vecino. La planilla y la lámina no cambian.
- **Encofrado (m²/m²):** 1 en macizas, nervada y sin vigas. La vigueta no lleva.
- **Aligeramiento (solo nervada):** «Aligeramiento permanente», (1 − bw/s)·(h − hf)/1000 m³/m², o «Casetón removible», 1 − bw/s m²/m².
- **Solo vigueta:** «Vigueta pretensada VTxx», `cantidades.viguetas`·largoVigueta/ln m/m², y «Complementos», `cantidades.complementos` ud/m².

Orden: hormigón, acero, encofrado, aligeramiento; en vigueta: vigueta, complementos, hormigón, acero. Si el acero no se puede calcular (`errorPlano`, `errorTramo` o una franja sin armado), queda vacío. Las unidades se escriben m³, kg, m², m y ud.

- `cumple`: el veredicto global de la pantalla.
- `condiciones`: `luz` (la en `panel`, ln en una dirección, nervada y vigueta, la menor luz libre en `sinVigas`), `cargaMuerta` y `cargaViva`. Nombres: «Luz libre», «Carga muerta adicional», «Carga viva». Recomendación: «Compara losas del mismo vano, con la misma continuidad y las mismas cargas.»

### Avisos con partidas transferidas

- Siempre: «Las cantidades son por m² de losa y no incluyen empalmes, ganchos del refuerzo recto ni apuntalamiento. Agrégalos como partidas si cambian entre alternativas.»
- Con `panel`, `unaDireccion`, `nervada` o `vigueta`: «Estas losas necesitan vigas o muros de apoyo, que no están incluidos. Agrégalos antes de compararlas con la losa sin vigas.»
- Con `nervada` o `vigueta`: «El acero de la loseta y el superior de los nervios es el área teórica. No incluye riostras.»
- Con `sinVigas`: «La losa sin vigas se verifica solo para cargas de gravedad.»

### Memoria, CSV y Excel

Como en Viga, con el código y el pie de Losa, y «por m² de losa» en los datos. Sin referencias a otras apps, salvo el título de la publicación de la FHWA. La recomendación final habla de recubrimiento y curado, impermeabilización donde haya humedad, control de fisuras y flechas en servicio, y retiro de puntales, sin cifras.

## 3. Herramientas y pruebas

- `tools/casos_losa.js`: tipos `costos` y `costos-diseno`. Este último recibe `{ tipo, datos, ancho, extension }`, con `tipo` uno de `panel`, `unaDireccion`, `nervada`, `vigueta`, `sinVigas`, y devuelve en `resultado` la alternativa (`nombre`, `origen`, `cumple`, `condiciones`, `partidas`).
- `tools/memorias_losa.js`: `costos-fhwa` y `costos-disenos` (los cinco sistemas, con «Precios ficticios para probar el cálculo» como fuente).
- Pruebas propias en `apps/frava-losa/test/`: los cinco sistemas, la parte de las barras dentro del panel sin vigas en vano interior y extremo, tramo en voladizo, repetir una sin perder precios, acero vacío, condiciones distintas y apertura sin resultado.
- Todo resultado escrito lleva dos decimales como máximo (§2, punto 12).

## Fuera de alcance

Precios, tasas, vidas útiles o períodos por omisión; cambiar los motores, láminas o planillas de Losa; las demás apps; `web/`; `.github/`.
