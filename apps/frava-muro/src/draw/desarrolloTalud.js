const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { detalleDovelas } = require('../calc/talud');
const { RAD } = require('../calc/empujes');
const { desarrollo, grupoPasos } = require('./desarrolloArmado');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');

function desarrolloTalud(d, r) {
  const t = detalleDovelas(d, r);
  const f = t.dovelas.reduce((a, b) => a.W > b.W ? a : b);
  const filas = [];
  const paso = grupoPasos(filas, 'Dovela de mayor peso · ' + f.numero, {
    ru: 0, ...d, ...r, ...f, α: f.alfa * RAD, φ: d.phi * RAD, FS: t.FSprevio,
  });
  const cita = 'GEO5-Y p. 42';
  paso('Peso', 'Por metro', 'W = gamma·b·h', f.W, 'kN/m');
  paso('Presión de poros', cita, 'u = ru·gamma·h', f.u, 'kPa');
  paso('Factor de Bishop', cita, 'ma = cos(α) + sin(α)·tan(φ)/FS', f.ma);
  paso('Término motor', d.kh ? 'COR-024 p. 11' : cita,
    'D = W·sin(α)' + (d.kh ? ' + kh·W·(yc − yg)/R' : ''), f.motor, 'kN/m');
  paso('Término resistente', cita, 'S = (c·b + (W − u·b)·tan(φ))/ma', f.resistente, 'kN/m');
  const total = grupoPasos(filas, 'Equilibrio del círculo crítico', { ΣS: t.resistente, ΣD: t.motor, ΣF: t.resistenteFellenius });
  total('Bishop · última iteración', cita, 'FS = ΣS/ΣD', r.FS);
  if (r.FSfellenius != null) total('Fellenius', 'GEO5-Y p. 41', 'FS = ΣF/ΣD', r.FSfellenius);
  const n = (v, dec = 2) => numeroVisible(v, dec).replace('-', '−');
  // N/m conserva la precisión al sumar hasta 200 dovelas con dos decimales.
  const fuerza = valor => n(valor * 1000);
  const tabla = t.dovelas.map(a => [a.numero, n(a.x, 3), n(a.b, 3), n(a.h, 3), fuerza(a.W), n(a.alfa),
    n(a.u), n(a.ma, 3), fuerza(a.motor), fuerza(a.resistente)]);
  tabla.push(['Σ', '', '', '', '', '', '', '', fuerza(t.motor), fuerza(t.resistente)]);
  return desarrollo(filas, d) + `<h3>Dovelas del círculo crítico</h3><p>Centro (${n(r.xc, 3)}, ${n(r.yc, 3)}) m, radio ${n(r.R, 3)} m.
    Longitudes en m, W, D y S en N/m y u en kPa. Para Bishop, ΣD = ${n(t.motor)} kN/m (motor)
    y ΣS = ${n(t.resistente)} kN/m (resistente). La conversión de N/m a kN/m divide por 1000.
    ${r.FSfellenius == null ? '' : 'La suma resistente de Fellenius es ' + n(t.resistenteFellenius) + ' kN/m.'}</p>` +
    tablaVial(tabla, ['Nº', 'x', 'b', 'h', 'W', 'α (°)', 'u', 'mα', 'D', 'S'], 'dovelas');
}

module.exports = { desarrolloTalud };
