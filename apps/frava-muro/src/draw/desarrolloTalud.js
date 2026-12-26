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
  const formato = new Intl.NumberFormat('en-US', { useGrouping: false, maximumFractionDigits: 6 });
  const n = v => formato.format(v).replace('-', '−');
  const tabla = t.dovelas.map(a => [a.numero, ...[a.x, a.b, a.h, a.W, a.alfa, a.u, a.ma, a.motor, a.resistente].map(n)]);
  tabla.push(['Σ', '', '', '', '', '', '', '', n(t.motor), n(t.resistente)]);
  return desarrollo(filas) + `<h3>Dovelas del círculo crítico</h3><p>Centro (${n(r.xc)}, ${n(r.yc)}) m, radio ${n(r.R)} m.
    Longitudes en m, fuerzas en kN/m y u en kPa. D y S son los términos motor y resistente de Bishop.
    ${r.FSfellenius == null ? '' : 'La suma resistente de Fellenius es ' + n(t.resistenteFellenius) + ' kN/m.'}</p>` +
    tablaVial(tabla, ['Nº', 'x', 'b', 'h', 'W', 'α (°)', 'u', 'mα', 'D', 'S'], 'dovelas');
}

module.exports = { desarrolloTalud };
