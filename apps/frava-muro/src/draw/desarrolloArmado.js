const { desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');

function desarrollo(filas, entrada) {
  const pasos = filas.map(([grupo, concepto, cita, formula, sustitucion, valor, unidad, entero]) => {
    if (unidad === 'mm→cm') {
      const [simbolo, expresion] = formula.split(' = ');
      return { grupo, concepto, cita, formula: simbolo + 'Cm = (' + expresion + ')/10',
        sustitucion: '(' + sustitucion + ')/10', valor: valor / 10, unidad: 'cm', entero: entero && (red => entero(red) / 10) };
    }
    return { grupo, concepto, cita, formula, sustitucion, valor, unidad, entero };
  });
  return desarrolloHtml(pasos, entrada);
}

function pasosCorte(filas, grupo, corte, ancho, di, fc, { aumento = 1, limite = false, unidad = 'kN' } = {}) {
  const raiz = limite ? `mín(√${fc}; 8.3)` : `√${fc}`;
  filas.push([grupo, 'Resistencia', 'C.11-3',
    `φVc = 0.75·${aumento === 1 ? '' : '1.10·'}0.17·${limite ? 'mín(√f′c; 8.3)' : '√f′c'}·b·d/1000`,
    `0.75·${aumento === 1 ? '' : '1.10·'}0.17·${raiz}·${ancho * 1000}·${di}/1000`, corte.phiVc, unidad]);
}

// Una sola expresión para la fórmula y la cuenta. Los símbolos se sustituyen por palabras completas.
function grupoPasos(filas, grupo, datos) {
  return (concepto, cita, formula, valor, unidad = '', entero) => {
    const cuenta = formula.split(' = ')[1].replace(/[a-zA-Záíα-ωΑ-Ω]+[0-9]*/g, simbolo => {
      if (!Object.hasOwn(datos, simbolo)) return simbolo;
      const n = datos[simbolo];
      return n < 0 ? `(${n})` : String(n);
    });
    filas.push([grupo, concepto, cita, formula, cuenta, valor, unidad, entero]);
    return valor;
  };
}

function pasoMinimo(filas, grupo, h, fy, As) {
  const rho = fy < 420 ? '0.002' : `máx(0.0014; 0.0018·420/${fy})`;
  filas.push([grupo, 'Acero mínimo', 'C.7.12.2.1', 'As,mín = ρ·1000·h', `${rho}·1000·${h}`, As, 'mm²/m']);
}

function pasosReparto(filas, grupo, { As, s, AsProvisto, db, h, k, sFisuracion, libre = false }) {
  if (s == null) return;
  const paso = grupoPasos(filas, grupo, { As, s, db, h, sFisuracion });
  const area = As ? '1000·π·db²/(4·As); ' : '';
  paso('Separación entre ejes', k === 5 ? 'C.7.12' : 'Detalle',
    `s = 10·⌊mín(${area}${k}·h; 450${sFisuracion ? '; sFisuracion' : ''})/10⌋`, s, 'mm→cm',
    red => 10 * Math.floor(Math.min(As ? 1000 * Math.PI * red(db) ** 2 / (4 * red(As)) : Infinity, k * red(h), 450, sFisuracion ? red(sFisuracion) : Infinity) / 10));
  if (s > 0) paso('Acero provisto', 'Por metro y capa', 'Ap = 1000·π·db²/(4·s)',
    AsProvisto ?? 1000 * Math.PI * db ** 2 / (4 * s), 'mm²/m');
  if (libre) paso('Separación libre', 'C.7.6.1', 'sl = s − db', s - db, 'mm→cm');
}

module.exports = { desarrollo, grupoPasos, pasosCorte, pasoMinimo, pasosReparto };
