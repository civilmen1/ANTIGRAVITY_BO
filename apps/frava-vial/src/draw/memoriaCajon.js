const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { calcularCajonHidraulica, ENTRADAS_CAJON } = require('../calc/cajonHidraulica');
const { documentoVial } = require('./memoriaVial');
const { tablaVial } = require('./documentoVial');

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

function memoriaCajonHtml(d, r, meta, otro) {
  const { K, M, c, Y, ke, forma } = ENTRADAS_CAJON[d.entrada];
  const metodo = `<p>HDS-5, 3.ª ed., FHWA-HIF-12-026 (2012). Entrada ${d.entrada}, tabla A.1, forma ${forma}, K = ${K}, M = ${M}, c = ${c}, Y = ${Y}. Tabla C.2, ke = ${ke}.</p>
    <p>Ec. A.1–A.3. La entrada es libre hasta x = 3.5 y sumergida desde x = 4. Entre esos valores se interpola linealmente.</p>
    <p>Ec. 3.5 y 3.6b. Si la carga aproximada es inferior a 0.75D, se intenta resolver el perfil
    desde la salida por paso estándar (HDS-5 §3.3.4). ${r.metodoSalida === 'remanso'
      ? 'HWo procede del tirante al final de los 200 pasos y de la carga cinética con pérdida de entrada. El motor solo entrega la carga final.'
      : r.metodoSalida === 'supercritico' ? 'No existe perfil subcrítico continuo. Solo controla la entrada.' : ''}
    §3.1.6. ${d.S ? 'El tirante normal se obtiene por Manning.' : 'Con pendiente nula se adopta yn = D.'}</p>
    ${d.cotaCorona == null ? '' : '<p>Ec. 3.9, Qcorona = 0.552 kt Cr Lr HWr^1.5. Cr es el coeficiente de descarga de la corona según la Fig. 3.11. Qcajón = Qd − Qcorona.</p>'}`;
  const motivo = d.HWadm == null ? 'Cálculo hidráulico válido. No se indicó una carga máxima admisible.'
    : `HW ${r.cumple ? '≤' : '>'} HWadm de ${d.HWadm} m.`;
  return documentoVial({ otro, titulo: TITULO_CAJON, tipo: 'CAJ', entrada: d, resultado: r,
    metodo, filas: filasCajon(d, r), curva: desempeno(d), motivo }, meta);
}

module.exports = { TITULO_CAJON, filasCajon, memoriaCajonHtml };
