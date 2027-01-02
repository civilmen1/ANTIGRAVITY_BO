const { verificaciones } = require('./desarrolloRed');
const { desarrolloColector } = require('./desarrolloColector');
const { ROTULO } = require('../calc/sanitario');
const { formatoBO: fmt } = require('./perfilAduccion');
const { documentoAgua, nombreDato, control, codigoDocumento, tablaTrazabilidad, observaciones, CSS_CUADRO_1, tabla, seccionEntrada, PROYECTO_SANITARIO } =
  require('./documentoAgua');

const TITULO = 'Memoria · Alcantarillado sanitario';

function memoriaSanitarioHtml(r, meta = {}, entrada) {
  const c = r.caudales ?? {};
  const codigo = codigoDocumento('AS', r.tramos);
  const caudales = tabla(['Magnitud', 'Fórmula', 'Resultado (l/s)'], [
    ['QMD', 'C·P·Dot / 86 400', fmt(c.QMD, 4)], ['QMH', 'M·QMD', fmt(c.QMH, 4)],
    ['Qinf', 'qinf·L', fmt(c.Qinf, 4)], ['QCE', 'CE·QMH', fmt(c.QCE, 4)],
    ['ΣQDC', 'Suma de descargas concentradas', fmt(c.QDC, 4)],
    ['QDT', 'QMH + Qinf + QCE + ΣQDC', fmt(c.QDT, 4)],
  ]);
  const porArea = r.modo === 'area';
  const unidad = porArea ? 'L/s·ha' : 'L/s·m';
  const decimalesQu = porArea ? 4 : 6;
  const tramos = tabla(['De', 'A', 'Tramo', 'A propia (ha)', 'A acum. (ha)', `qu (${unidad})`,
    'Q dom. propio (L/s)', 'Q dom. acum. (L/s)', 'Q CE propio (L/s)', 'Q CE acum. (L/s)',
    'Q inf. propio (L/s)', 'Q inf. acum. (L/s)', 'Qmáx (L/s)', 'Terreno inicial (m)', 'Terreno final (m)',
    'Solera inicial (m)', 'Solera final (m)', 'L (m)', 'S (‰)', 'D (mm)', 'Qll (L/s)', 'Vll (m/s)',
    'Qp/Qll', 'Vp (m/s)', 'h/D', 'τ (Pa)'], r.tramos.map((t) =>
    [t.a, t.b, t.id, fmt(t.Apropia, 3), fmt(t.Aacum, 3), fmt(t.qu, decimalesQu),
      ...[t.Qdom, t.QdomAcum, t.QCE, t.QCEAcum, t.Qinf, t.QinfAcum, t.Qmax,
        t.terrenoA, t.terrenoB, t.fondoA, t.fondoB].map((v) => fmt(v, 3)),
      fmt(t.L, 2), fmt(t.S * 1000, 3), fmt(t.D * 1000, 0), fmt(t.Qll, 3), fmt(t.Vll, 2),
      fmt(t.QpQll, 3), fmt(t.v, 2), fmt(t.yD, 3), fmt(t.tau, 3)]));
  const camaras = tabla(['Cámara', 'Terreno (m)', 'Fondo (m)', 'Prof. (m)', 'Caídas por tramo (m)'],
    r.camaras.map((n) => [n.id, fmt(n.terreno), fmt(n.fondo, 3), fmt(n.profundidad, 3),
      n.caidas.filter((c) => c.caida).map((c) => `${c.tramo} · ${fmt(c.caida, 3)} · ${c.tipoCaida}`).join(', ') || '—']));
  const traza = [
    ['Población', fmt(c.P, 0), 'hab', r.citas.caudales],
    ['Dotación futura', fmt(c.Dot, 3), 'l/hab·d', r.citas.caudales],
    ['Retorno C', fmt(c.C * 100), '%', r.citas.caudales],
    ['Factor de punta M', fmt(c.M, 4), '', `${nombreDato(c.metodo) ?? ''} · ${r.citas.caudales}`],
    ['Longitud de la red', fmt(c.L), 'm', r.citas.caudales],
    ['Infiltración unitaria', fmt(c.qinf, 5), 'l/(s·m)', r.citas.caudales],
    ['Conexiones erradas', fmt(c.CE * 100), '%', r.citas.caudales],
    ['Modo de reparto', nombreDato(r.modo) ?? '—', '', r.citas.reparto],
    ['Caudal unitario doméstico', fmt(c.qu, decimalesQu), unidad, r.citas.reparto],
    ['Colectores', 'Manning n = 0,013', '', r.citas.hidraulica],
    ['Recubrimientos', '0,75 / 1,00', 'm', r.citas.cotas],
    ['Caídas', '0,40 / 0,75', 'm', r.citas.caidas],
    ['Separación de cámaras', '70 / 150', 'm', r.citas.distancia],
  ].map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente }));
  const { controles, incumplen } = verificaciones(r.tramos, t => [
    control(t.id + ' · Velocidad · ' + r.citas.hidraulica, t.v, 5, 'm/s', t.v <= 5),
    control(t.id + ' · Llenado · ' + r.citas.hidraulica, t.yD, t.v > t.Vc ? 0.50 : 0.75, '', t.yD <= (t.v > t.Vc ? 0.50 : 0.75))]);
  return documentoAgua({ diseno: ['sanitario', r], titulo: TITULO, subtitulo: ROTULO, codigo, meta, proyecto: PROYECTO_SANITARIO,
    avisos: [...r.errores, ...r.avisos],
    css: CSS_CUADRO_1, resumen: [['Longitud', fmt(c.L), 'm'], ['QDT', fmt(c.QDT, 4), 'L/s']],
    controles,
    secciones: `${seccionEntrada(entrada)}
    <h2>Método y ecuaciones</h2><h3>Caudales</h3>${caudales}
    ${desarrolloColector(r, null, incumplen)}
    <h2>Resultados · Cuadro 1 · Cálculo hidráulico</h2><div class="cuadro-1">${tramos}</div>
    <p>Qmáx incluye las descargas concentradas acumuladas.</p>
    <h2>Cámaras</h2>${camaras}`,
    detalle: `<p>y/D ≤ 0,75 y ≤ 0,50 cuando v &gt; Vc. Velocidad máxima de 5 m/s.
    Tensión tractiva de 1 Pa y de 0,60 Pa en tramos iniciales, con pendiente de tabla para Qp/Qll &lt; 0,10.</p>
    <p>${r.ok ? 'Diseño calculado. Ver observaciones.' : 'El cálculo tiene errores.'}</p>`, adicionales: tablaTrazabilidad(traza),
  });
}

module.exports = { TITULO, memoriaSanitarioHtml };
