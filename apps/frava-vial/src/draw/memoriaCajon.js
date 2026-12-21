const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { calcularCajonHidraulica, ENTRADAS_CAJON } = require('../calc/cajonHidraulica');
const { tablaVial, documentoVial } = require('./documentoVial');

const TITULO_CAJON = 'Memoria · Alcantarilla cajón';
const control = r => r.control === 'entrada' ? 'Entrada' : 'Salida';

function filasCajon(d, r) {
  const filas = [
    ['Caudal de diseño Qd', num(r.Qd), 'm³/s'],
    ['Caudal por celda', num(r.qCelda), 'm³/s'],
    ['Carga de control de entrada HWi', num(r.HWi), 'm'],
    ['Carga de control de salida HWo', num(r.HWo), 'm'],
    ['Control', control(r)], ['Carga de diseño HW', num(r.HW), 'm'],
    ['Cota del agua a la entrada', num(r.cotaHW), 'm'],
    ['Tirante de salida', num(r.ySalida), 'm'],
    ['Velocidad de salida', num(r.vSalida, 2), 'm/s'],
    ['Froude de salida', num(r.FrSalida, 2)],
  ];
  if (d.cotaCorona != null) filas.push(['Caudal por el cajón', num(r.sobrevertido.Qcajon), 'm³/s'],
    ['Caudal por la corona', num(r.sobrevertido.Qcorona), 'm³/s'], ['Carga sobre la corona', num(r.sobrevertido.HWr), 'm']);
  return filas;
}

function desempeno(d) {
  const columnas = ['Q (m³/s)', 'HW (m)', 'Control'];
  if (d.cotaCorona != null) columnas.push('Q corona (m³/s)');
  const filas = [0.5, 0.75, 1, 1.25, 1.5].map(f => {
    const { resultado: r } = calcularCajonHidraulica({ ...d, Q: d.Q * f });
    if (!r) return [num(d.Q * f * (d.fClima ?? 1)), '—', 'Sin solución'];
    return [num(r.Qd), num(r.HW), control(r), num(r.sobrevertido.Qcorona)];
  });
  return '<p>HDS-5 §3.2 · Caudal total y carga a la entrada.</p>' + tablaVial(filas, columnas, 'desempeno');
}

function memoriaCajonHtml(d, r, meta) {
  const { K, M, c, Y, ke, forma } = ENTRADAS_CAJON[d.entrada];
  const metodo = `<p>HDS-5, 3.ª ed., FHWA-HIF-12-026 (2012). Qd = Q · fClima.
    Por celda, x = 1.811 q/(BD√D). Tabla A.1, forma ${forma}, K = ${K}, M = ${M}, c = ${c}, Y = ${Y}. Tabla C.2, ke = ${ke}.</p>
    <p>Ec. A.1 y A.2, entrada libre, HWi/D = Hc/D + Kxᴹ − S/2 (forma 1) o Kxᴹ (forma 2).
    Ec. A.3, sumergida, HWi/D = cx² + Y − S/2. Interpolación entre x = 3.5 y 4.</p>
    <p>Ec. 3.5 y 3.6b, H = (1 + ke + 19.63 n²L/R^1.33)V²/(2g).
    HWo = H + máx(TW, (dc + D)/2) − LS. Bajo 0.75D se calcula el remanso por paso estándar.
    HW = máx(HWi, HWo). Si el flujo es supercrítico, solo controla la entrada. §3.1.6, Vsalida = q/(B · ySalida).</p>
    ${d.cotaCorona == null ? '' : '<p>Ec. 3.9, Qcorona = 0.552 kt Cr Lr HWr^1.5. Cr es el coeficiente de descarga de la corona según la Fig. 3.11. Qcajón = Qd − Qcorona.</p>'}`;
  const motivo = d.HWadm == null ? 'Cálculo hidráulico válido. No se indicó una carga máxima admisible.'
    : `HW ${r.cumple ? '≤' : '>'} HWadm de ${d.HWadm} m.`;
  return documentoVial({ titulo: TITULO_CAJON, tipo: 'CAJ', entrada: d, resultado: r,
    metodo, filas: filasCajon(d, r), curva: desempeno(d), motivo }, meta);
}

module.exports = { TITULO_CAJON, filasCajon, memoriaCajonHtml };
