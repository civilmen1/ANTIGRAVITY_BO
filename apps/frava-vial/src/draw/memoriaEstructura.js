const { revisarCuantias } = require('./cuantiasCajon');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { nombres, defecto, recubrimientos } = require('../calc/cajonEstructura');
const { filasEntrada } = require('../ui/datos');
const { documentoVial } = require('./memoriaVial');
const { tablaVial } = require('./documentoVial');

const TITULO_ESTRUCTURA = 'Memoria · Estructura de alcantarilla cajón';
const barra = c => c.cumple ? `Ø${c.barra.diam} c/${enCm(c.barra.sep)} cm` : 'Sin solución';
const veredicto = ok => ok == null ? 'Sin verificar' : ok ? 'Cumple' : 'No cumple';

function filasCargas(c) {
  return [
    ['Luz entre ejes Lc', num(c.Lc), 'm'], ['Altura entre ejes Hc', num(c.Hc), 'm'],
    ['Longitud entre ejes extremos Ltot', num(c.Ltot), 'm'], ['Ancho exterior Bc', num(c.Bc), 'm'],
    ['Interacción Fe', num(c.Fe)], ['Relleno EV', num(c.EV, 2), 'kPa'],
    ['Peso propio DCsup', num(c.DCsup, 2), 'kPa'], ['Empuje k', num(c.k)],
    ['Empuje superior pEHsup', num(c.pEHsup, 2), 'kPa'], ['Empuje inferior pEHinf', num(c.pEHinf, 2), 'kPa'],
    ['Sobrecarga pLS', num(c.pLS, 2), 'kPa'], ['Impacto IM', num(100 * c.IM, 2), '%'],
    ['Longitud de huella Es', num(c.Es), 'm'], ['Ancho Eperp', num(c.Eperp), 'm'],
    ['Presión por eje qLLmax', num(c.qLLmax, 2), 'kPa'],
  ];
}

function filasEstructura(r) {
  const filas = filasCargas(r.cargas);
  for (const [grupo, e] of Object.entries(r.elementos)) {
    const nombre = nombres[grupo];
    filas.push([nombre + ' · MuPos', num(e.MuPos, 2), 'kN·m/m'], [nombre + ' · MuNeg', num(e.MuNeg, 2), 'kN·m/m'],
      [nombre + ' · Vu / φVc', num(e.Vu, 1) + ' / ' + num(e.phiVc, 1), 'kN/m'],
      [nombre + ' · interior', barra(e.caras.interior)], [nombre + ' · exterior', barra(e.caras.exterior)]);
  }
  filas.push(['Presión máxima', num(r.presionSuelo.qmax, 2), 'kPa'], ['Suelo', veredicto(r.presionSuelo.cumple)]);
  return filas;
}

const metodo = `<p>Los esfuerzos de cada caso provienen del marco y se orientan hacia el máximo buscado. La posición se mide desde el eje izquierdo o inferior. LL incluye el impacto. La separación se busca por diámetros crecientes y pasos descendentes de 2.5 cm hasta cumplir servicio.</p><p>La ABC remite el diseño a AASHTO LRFD, aquí en su 7.ª ed. (2014).
  Las ediciones posteriores renumeran los artículos (p. ej. 5.7.3.4 → 5.6.7); verificar contra la edición exigida por el contrato.</p>
  <p>R1 · Rodríguez Serquén, A. Puentes con AASHTO-LRFD 2014 (7th Ed.), Perú, 2016, pp. 14–15.
  Camión de 3.63, 14.52 y 14.52 t cada 4.27 m y tándem de dos ejes de 11.34 t cada 1.20 m.
  Presencia m = 1.20. Ec. 3.6.2.2-1, IM = máx(0, 0.33(1 − 0.41 Hf)).</p>
  <p>R2 · Iowa DOT, CulvertCalc User Manual, ROSAP dot/66059, LRFD 5.ª ed., Apéndice A.
  Resistencia I por sentido, DC 0.90–1.25, EV 0.90–1.365 y EH 1.00–1.4175 con η en el máximo,
  LS y LL con impacto 0–1.75. Servicio I usa factores unitarios y solo LS y LL desfavorables.</p>
  <p>R3 · LTRC, Louisiana (2024), ROSAP dot/73769, Ec. [1] y [2], y Missouri DOT, dot/27024, Ec. 1.
  Es = 0.254 + LLDF Hf. Para Hf ≤ 0.60 m, Eperp = 2.438 + 0.12 S.
  Con más relleno, wp = 0.508 + LLDF Hf. Se toma media carga de eje sobre wp hasta el solape,
  y el eje completo sobre wp + 1.80 m desde wp ≥ 1.80 m. LLDF vale 1.15 en granular seleccionado y 1 en los demás casos.</p>
  <p>R4 · Estudio TESA Guayaramerín–Puente Mamoré, MCAL EST ALCANTARILLAS (2011).
  Fe = 1 + 0.20 Hf/Bc, limitado a 1.15 con compactación y 1.40 sin ella (R2).
  EV = Fe γs Hf. Empuje EH = k γs z, LS = k γs heq. Sin k ingresado, Rankine da k = tan²(45° − φ/2).</p>
  <p>Marco plano de nudos rígidos con A = t e I = t³/12 por metro. Reacción q(x) = V/Ltot + 12 Mc (x − Ltot/2)/Ltot³.
  Huellas recortadas a la losa, avance Lc/20 y envolvente en 201 secciones entre caras.</p>
  <p>R1, pp. 75, 79 y 88–92. φMn = 0.90 As fy (d − As fy/(1.70 f’c b)), b = 1000 mm.
  AsMin corresponde al menor de 1.33 Mu y 1.1 fr b h²/6, con fr = 0.63√f’c.
  Ec. 5.10.8.2-1, AsTemp = 750 h/(2 fy) entre 233 y 1270 mm²/m. Art. 5.10.3.2, s ≤ mín(1.5 h, 45 cm) con h en cm.</p>
  <p>Se compara As/(b·d) en flexión y As/(b·h) por temperatura. R1, III-19 no fija una cuantía máxima.
  Para usar φ = 0.90 se exige 0.65 + 0.15·(dt/c − 1) ≥ 0.90, es decir, c/dt ≤ 0.375 con dt = d.</p>`;

function memoriaEstructuraHtml(d, r, meta, otro) {
  r = revisarCuantias(d, r);
  const grupos = Object.entries(r.elementos);
  const generales = { ...defecto, ...d, recubrimientos: { ...recubrimientos, ...d.recubrimientos } };
  const ingresados = { ...d, ...d.recubrimientos };
  const origen = { gammaConcreto: 'R4', fy: 'R4', gammaE: 'R1, p. 89', rellenoGranular: 'R3', celdas: 'modelo de una celda' };
  const datos = filasEntrada(generales, k => ingresados[k] != null
    ? 'Ingresado' : 'Por defecto · ' + (origen[k] ?? 'R2, Ap. A'));
  const solicitaciones = tablaVial(grupos.map(([k, e]) => [nombres[k],
    ...[e.MuPos, e.MuNeg, e.Vu, e.phiVc, e.MsPos, e.MsNeg].map(v => num(v, 2))]),
  ['Grupo', 'MuPos', 'MuNeg', 'Vu', 'φVc', 'MsPos', 'MsNeg']);
  const acero = [], verificaciones = [];
  for (const [k, e] of grupos) {
    verificaciones.push(control(nombres[k] + ' · Cortante · R1 p. 98', e.Vu, e.phiVc, 'kN/m', e.cumpleCorte));
    for (const [cara, c] of Object.entries(e.caras)) {
      const etiqueta = nombres[k] + ' · ' + cara;
      acero.push([etiqueta, num(c.d, 1), num(c.AsReq, 1), num(c.AsMin, 1), num(e.AsTemp, 1), num(c.As, 1),
        barra(c), num(c.fss, 1), c.fss === 0 ? 'Sin límite' : enCm(c.sFisura)]);
      verificaciones.push([etiqueta + ' · Flexión y fisuración · R1, Ec. 5.7.3.4-1', c.cumple
        ? `s = ${enCm(c.barra.sep)} cm, fss = ${num(c.fss, 1)} MPa` : 'Sin barra admisible',
        (c.sFisura > 0 && c.fss ? 's ≤ ' + enCm(c.sFisura) + ' cm, ' : '') + 'fss ≤ ' + num(0.6 * generales.fy, 1) + ' MPa', veredicto(c.cumple)]);
    }
  }
  verificaciones.push(...r.cuantias);
  verificaciones.push(control('Suelo · Presión de servicio', r.presionSuelo.qmax, d.qadm, 'kPa', r.presionSuelo.cumple,
    false, 2, d.qadm == null ? 'Sin qadm' : '≤ ' + num(d.qadm, 2) + ' kPa'));
  const detalle = `<h2>4. Solicitaciones</h2><p>Momentos en kN·m/m y cortantes en kN/m. Pos indica tracción interior
    y Neg exterior. En el muro interior, la cara derecha se considera interior.</p>${solicitaciones}
    <h2>5. Armadura</h2><p>Áreas en mm²/m, d en mm y sFisura en cm, fss en MPa. Ø en mm y separación en cm.
    La armadura longitudinal de distribución por cara corresponde a AsTemp.</p>
    ${tablaVial(acero, ['Grupo y cara', 'd', 'AsReq', 'AsMin', 'AsTemp', 'As', 'Barra', 'fss', 'sFisura'], 'armadura')}`;
  const controles = `<p>R1, p. 98. Cortante a dv = 0.72h desde la cara, Vu ≤ φVc = 0.90 · 0.166√f’c b dv (N).
    R1, pp. 89 y 116, Ec. 5.7.3.4-1. Con sección fisurada, s (cm) ≤ ((1250000/10.19716) γe/(βs fss) − 2dc)/10 y fss ≤ 0.6fy = ${num(0.6 * generales.fy, 1)} MPa.
    Suelo en Servicio I, qmax = máx((W + VLL)/Bc + 6|McLL|/Bc²) ≤ qadm del proyecto.</p>
    `;
  return documentoVial({ otro, titulo: TITULO_ESTRUCTURA, tipo: 'EST', entrada: d, resultado: r,
    generales: '<h3>Datos generales</h3>' + tablaVial(datos, ['Dato', 'Valor', 'Unidad', 'Origen']),
    detalle, controles: verificaciones, criterios: controles,
    metodo, filas: filasCargas(r.cargas), motivo: grupos.some(([, e]) => !e.cumpleCorte)
      ? 'Falla por cortante.' : 'Ver detalle de las comprobaciones.' }, meta);
}

module.exports = { TITULO_ESTRUCTURA, filasEstructura, memoriaEstructuraHtml };
