const { cuentaGrupo, desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { G, REVESTIMIENTOS } = require('../../../frava-canal/src/calc/canal');
const { ENTRADAS_CAJON } = require('../calc/cajonHidraulica');
const { estructura } = require('./desarrolloEstructura');

function cuneta(pasos, d, r) {
  const n = d.n ?? REVESTIMIENTOS[d.revestimiento].n;
  const v = { fClima: 1, ...d, n, g: G };
  const p = cuentaGrupo(pasos, 'Escorrentía y sección triangular', v, 'HEC-22 · Ec. 5.2');
  p(
    'Caudal de diseño',
    d.Q == null ? 'Qd = C·i·anchoTributario·longitud·fClima/3600000' : 'Qd = Q·fClima',
    r.Qd,
    'm³/s',
    d.Q == null ? 'Método racional' : 'Caudal directo'
  );
  p('Pendiente equivalente', 'Sx = 1/(z1 + z2)', r.Sx, '', 'HEC-22 · Ec. 5.9');
  p('Coeficiente de Izzard', 'F = 0.376·Sx^(5/3)·√SL/n', (0.376 * r.Sx ** (5 / 3) * Math.sqrt(d.SL)) / n, 'm⅓/s');
  p('Ancho inundado', 'T = (Qd/F)^(3/8)', r.T, 'm');
  p('Tirante', 'y = T·Sx', r.y, 'm');
  p('Área mojada', 'A = T·y/2', r.A, 'm²');
  p('Velocidad', 'V = Qd/A', r.V, 'm/s');
  p('Ancho a sección llena', 'Tmax = h·(z1 + z2)', r.Tmax, 'm');
  p('Capacidad', 'Qmax = F·Tmax^(8/3)', r.Qmax, 'm³/s');
  if (r.Lmax != null) p('Longitud tributaria límite', 'Lmax = longitud·Qmax/Qd', r.Lmax, 'm');
  p('Froude', 'Fr = V/√(g·y/2)', r.Fr);
}

function cajon(pasos, d, r) {
  const { hay, Qcajon, Qcorona, HWr } = r.sobrevertido;
  const v = { fClima: 1, nCeldas: 1, n: 0.012, Cr: 3, kt: 1, ...d, ...ENTRADAS_CAJON[d.entrada], g: G, Qcajon, yn: r.yn };
  const { B, D, S, K, M, forma, c, Y } = v;
  const p = cuentaGrupo(pasos, 'Control de entrada · ' + d.entrada, v, 'HDS-5 · Ap. A');
  p('Caudal de diseño', 'Qd = Q·fClima', r.Qd, 'm³/s');
  p(hay ? 'Por celda · reparto por bisección' : 'Por celda', hay ? 'q = Qcajon/nCeldas' : 'q = Qd/nCeldas', r.qCelda, 'm³/s');
  p('Área llena', 'A = B·D', B * D, 'm²');
  p('Parámetro de entrada', 'x = 1.811·q/(A·√D)', r.x);
  p('Tirante crítico libre', 'yc = ((q/B)²/g)^(1/3)', Math.cbrt((r.qCelda / B) ** 2 / G), 'm');
  p('Crítico limitado al techo', 'dc = mín(yc; D)', r.dc, 'm');
  p('Energía crítica', 'Hc = 1.5·yc', r.Hc, 'm');
  if (r.regimen === 'transicion') {
    let inicio = K * 3.5 ** M;
    if (forma === 1) {
      p('Caudal en x = 3.5', 'qa = 3.5·A·√D/1.811', (3.5 * v.A * Math.sqrt(D)) / 1.811, 'm³/s');
      p('Energía en x = 3.5', 'Ha = 1.5·((qa/B)²/g)^(1/3)', 1.5 * Math.cbrt((v.qa / B) ** 2 / G), 'm');
      inicio += v.Ha / D - S / 2;
    }
    p('Extremo libre', forma === 1 ? 'ia = K·3.5^M + Ha/D − S/2' : 'ia = K·3.5^M', inicio);
    p('Extremo sumergido', 'ib = c·4² + Y − S/2', c * 16 + Y - S / 2);
    p('Interpolación lineal', 'HWi = D·(ia + (ib − ia)·(x − 3.5)/0.5)', r.HWi, 'm');
  } else
    p(
      'Entrada · ' + r.regimen,
      r.regimen === 'sumergido' ? 'HWi = D·(c·x² + Y − S/2)' : forma === 1 ? 'HWi = D·(K·x^M + Hc/D − S/2)' : 'HWi = D·K·x^M',
      r.HWi,
      'm'
    );

  const s = cuentaGrupo(pasos, 'Salida y nivel de diseño', v, 'HDS-5 · 3.5 y 3.6b');
  s('Radio a sección llena', 'R = A/(2·(B + D))', v.A / (2 * (B + D)), 'm');
  s('Pérdidas', 'H = (1 + ke + 19.63·n²·L/R^1.33)·(q/A)²/(2·g)', r.H, 'm');
  s('Altura de referencia', 'ho = máx(TW; (dc + D)/2)', r.ho, 'm');
  const aprox = r.metodoSalida === 'aproximado';
  s(
    aprox ? 'Carga de salida' : 'Aproximación inferior a 0.75D',
    (aprox ? 'HWo' : 'Haprox') + ' = H + ho − L·S',
    aprox ? r.HWo : r.H + r.ho - d.L * S,
    'm'
  );
  if (!aprox) {
    s('Longitud del paso estándar', 'dx = L/200', d.L / 200, 'm', 'HDS-5 §3.3.4');
    s('Tirante inicial del perfil', 'yo = mín(D; máx(TW; yc))', Math.min(D, Math.max(d.TW, v.yc)), 'm');
  }
  if (r.HWo == null) {
    const entrada = pasos.find(f => f.formula.startsWith('HWi ='));
    entrada.concepto += ' · flujo supercrítico, HW = HWi';
    v.HW = r.HW;
  } else {
    v.HWo = r.HWo;
    s(aprox ? 'Carga que gobierna' : 'HWo por remanso en 200 pasos, en m', 'HW = máx(HWi; HWo)', r.HW, 'm');
  }
  s('Nivel aguas arriba', 'Z = cotaEntrada + HW', r.cotaHW, 'm');
  if (hay) {
    s('Desnivel de corona', 'desnivel = cotaCorona − cotaEntrada', d.cotaCorona - d.cotaEntrada, 'm');
    s('Carga sobre la corona', 'HWr = HW − desnivel', HWr, 'm', 'HDS-5 · Ec. 3.9');
    s('Vertido', 'Qr = 0.552·kt·Cr·longitudCorona·HWr^1.5', Qcorona, 'm³/s', 'HDS-5 · Ec. 3.9');
    s('Comprobación del reparto', 'Qt = Qcajon + Qr', r.Qd, 'm³/s');
  }
  if (S > 0) s('Comprobación del tirante normal por bisección', 'Qn = B·yn·(B·yn/(B + 2·yn))^(2/3)·√S/n', r.qCelda, 'm³/s', 'Manning');
  s('Tirante de salida', r.control === 'entrada' ? 'ys = mín(D; yn)' : 'ys = mín(D; máx(TW; dc))', r.ySalida, 'm', 'HDS-5 §3.1.6');
  s('Velocidad', 'Vs = q/(B·ys)', r.vSalida, 'm/s');
  s('Froude', 'Fr = Vs/√(g·ys)', r.FrSalida);
}

function desarrolloVial(tipo, d, r) {
  const pasos = [];
  ({ CUN: cuneta, CAJ: cajon, EST: estructura })[tipo](pasos, d, r);
  return desarrolloHtml(pasos, d);
}

module.exports = { desarrolloVial };
