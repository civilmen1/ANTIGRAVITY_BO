const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { cuantiasCara } = require('./cuantiasCajon');
const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const { detalleEnvolvente, defecto, nombres, recubrimientos } = require('../calc/cajonEstructura');

function estructura(pasos, datos, r) {
  const d = { ...defecto, ...datos };
  const traza = detalleEnvolvente(d);
  const v = {
    ...d,
    ...r.cargas,
    ts: d.espesorLosaSuperior,
    ti: d.espesorLosaInferior,
    tm: d.espesorMuro,
    gs: d.gammaSuelo,
    gc: d.gammaConcreto,
    Hf: d.relleno,
    N: d.celdas,
  };
  const p = cuentaGrupo(pasos, 'Geometría y cargas permanentes', v, 'R4 · TESA');
  p('Luz entre ejes', 'Lc = luz + tm', v.Lc, 'm');
  p('Altura entre ejes', 'Hc = altura + (ts + ti)/2', v.Hc, 'm');
  p('Longitud del marco', 'Ltot = N·Lc', v.Ltot, 'm');
  p('Ancho exterior', 'Bc = Ltot + tm', v.Bc, 'm');
  p('Interacción', 'Fe = mín(1 + 0.2·Hf/Bc; ' + (d.compactado ? '1.15' : '1.40') + ')', v.Fe, '', 'R2 · Ap. A');
  if (d.k == null) p('Empuje activo', 'k = tan((45 − phiSuelo/2)·π/180)²', v.k, '', 'Rankine');
  p('Relleno', 'EV = Fe·gs·Hf', v.EV, 'kPa');
  p('Peso de cubierta', 'DCsup = ts·gc', v.DCsup, 'kPa');
  p('Peso por muro', 'Pm = tm·altura·gc', v.tm * d.altura * v.gc, 'kN/m');
  p('Empuje en cabeza', 'pEHsup = k·gs·(Hf + ts/2)', v.pEHsup, 'kPa');
  p('Empuje al pie', 'pEHinf = pEHsup + k·gs·Hc', v.pEHinf, 'kPa');
  p('Sobrecarga', 'pLS = k·gs·heq', v.pLS, 'kPa');
  const q = cuentaGrupo(pasos, 'Carga móvil', v, 'R3 · Ec. 1–2');
  q('Impacto', 'IM = máx(0; 0.33·(1 − 0.41·Hf))', v.IM, '', 'R1 · Ec. 3.6.2.2-1');
  q('Longitud de huella', 'Es = 0.254 + LLDF·Hf', v.Es, 'm');
  const solape = v.Hf > 0.6 && 0.508 + v.LLDF * v.Hf >= 1.8;
  if (solape) q('Ancho por rueda', 'wp = 0.508 + LLDF·Hf', 0.508 + v.LLDF * v.Hf, 'm');
  q(
    'Ancho de reparto',
    v.Hf <= 0.6 ? 'Eperp = 2.438 + 0.12·luz' : solape ? 'Eperp = wp + 1.8' : 'Eperp = 0.508 + LLDF·Hf',
    v.Eperp,
    'm'
  );
  q(
    solape ? 'Presión de dos ruedas' : 'Presión de rueda',
    'qLL = 14.52·9.80665' + (solape ? '' : '/2') + '·(1 + IM)·1.2/(Es·Eperp)',
    v.qLLmax,
    'kPa'
  );
  const cub = { ...recubrimientos, ...d.recubrimientos };
  for (const [id, g] of Object.entries(r.elementos)) {
    const nombre = nombres[id];
    const h = g.h * 1000;
    const valores = { ...v, h };
    const m = cuentaGrupo(pasos, nombre + ' · envolvente', valores, 'R2 · Ap. A');
    for (const clave of ['MuPos', 'MuNeg', 'MsPos', 'MsNeg', 'Vu']) {
      const t = traza.elementos[id][clave];
      const suma = Object.entries(t.casos).map(([k, caso]) => {
        // Residuos de equilibrio de la factorización del marco, en kN o kN·m por metro.
        valores[k] = Math.abs(caso.esfuerzo) < 1e-10 ? 0 : caso.esfuerzo;
        return caso.factor + '·' + k;
      });
      m(
        (id.startsWith('muro') ? 'Muro ' : 'Vano ') + (t.columna + 1) + ' · x = ' + numeroVisible(t.x) + ' m',
        clave + ' = ' + (t.suma < 0 ? 'máx(0; ' + suma.join(' + ') + ')' : suma.join(' + ')),
        g[clave],
        clave === 'Vu' ? 'kN/m' : 'kN·m/m'
      );
    }
    m('Resistencia al corte', 'φVc = 0.9·0.166·√fc·0.72·h', g.phiVc, 'kN/m', 'R1 p. 98');
    m('Acero de temperatura por cara', 'At = mín(1270; máx(233; 750·h/(2·fy)))', g.AsTemp, 'mm²/m', 'R1 · 5.10.8.2-1');
    for (const [cara, a] of Object.entries(g.caras)) {
      if (!a.cumple) continue;
      const interior = cara === 'interior';
      const rec =
        id === 'losaSuperior'
          ? cub.losaSuperior
          : id === 'losaInferior'
            ? interior
              ? cub.losaInferiorInterior
              : cub.losaInferiorExterior
            : cub.muros;
      armado(pasos, nombre + ' · ' + cara, a, { ...valores, rec, Mu: interior ? g.MuPos : g.MuNeg, Ms: interior ? g.MsPos : g.MsNeg });
    }
  }
  Object.assign(v, traza.presionSuelo);
  const suelo = cuentaGrupo(pasos, 'Presión del suelo', v, 'Servicio I');
  suelo('Peso permanente', 'W = (N + 1)·Pm + Ltot·(DCsup + EV) + gc·ti·Bc', r.presionSuelo.W, 'kN/m');
  suelo('Máximo · V y Mc del caso móvil que rige', 'qmax = (W + V)/Bc + 6·|Mc|/Bc²', r.presionSuelo.qmax, 'kPa');
}

function armado(pasos, grupo, a, v) {
  const { fc, fy, h, Mu, rec } = v;
  const { diam, sep } = a.barra;
  const p = cuentaGrupo(pasos, grupo + ' · Ø' + diam + ' mm', v, 'R1 pp. 75, 79 y 88–92');
  v.db = diam;
  p('Eje del acero', 'dc = rec + db/2', rec + diam / 2, 'mm');
  p('Canto útil', 'd = h − dc', a.d, 'mm');
  p('Fisuración', 'Mcr = 1.1·0.63·√fc·h²/6000', (1.1 * 0.63 * Math.sqrt(fc) * h * h) / 6000, 'kN·m/m');
  p('Momento para el mínimo', 'Mmin = mín(1.33·Mu; Mcr)', Math.min(1.33 * Mu, v.Mcr), 'kN·m/m');
  for (const [M, nombre, area] of [
    ['Mu', 'requerido', a.AsReq],
    ['Mmin', 'mínimo', a.AsMin],
  ]) {
    // Raíz racionalizada para evitar cancelación con momentos pequeños.
    p('Demanda · ' + nombre, 'D = ' + M + '·10^6/(0.9·fy)', (v[M] * 1e6) / (0.9 * fy), 'mm³');
    p('Radicando', 'Δ = d² − 4·fy·D/(1700·fc)', a.d ** 2 - (4 * fy * v.D) / (1700 * fc), 'mm²');
    p('Acero ' + nombre, (M === 'Mu' ? 'AsReq' : 'AsMin') + ' = 2·D/(d + √Δ)', area, 'mm²/m');
  }
  p('Área de barra', 'Ab = π·db²/4', (Math.PI * diam ** 2) / 4, 'mm²');
  const limite = Math.min(1.5 * h, 450, (v.Ab * 1000) / Math.max(a.AsReq, a.AsMin, a.AsTemp));
  p('Límite por armado', 'slim = mín(1.5·h; 450; 1000·Ab/máx(AsReq; AsMin; At))/10', limite / 10, 'cm');
  v.pasos = Math.floor(limite / 25) - sep / 25;
  p(
    'Separación por búsqueda · ' + v.pasos + ' reducciones',
    's = 2.5·(⌊slim/2.5⌋ − pasos)',
    sep / 10,
    'cm',
    'R1 · 5.10.3.2',
    red => 2.5 * (Math.floor(red(v.slim) / 2.5) - v.pasos)
  );
  p('Acero provisto', 'As = 100·Ab/s', a.As, 'mm²/m');
  const q = cuantiasCara(v, a);
  v.beta = q.beta;
  p('Cuantía de flexión', 'ρ = 100·As/(1000·d)', q.flexion, '%');
  if (q.minima != null) p('Cuantía mínima de flexión', 'ρmin = 100·AsMin/(1000·d)', q.minima, '%', 'R1 · 5.7.3.3.2');
  p('Cuantía de temperatura', 'ρt = 100·As/(1000·h)', q.temperatura, '%');
  p('Cuantía mínima de temperatura', 'ρtm = 100·At/(1000·h)', q.termica, '%', 'R1 · 5.10.8');
  p('Cuantía máxima (φ = 0.90)', 'ρmax = 100·0.85·fc·beta·0.375/fy', q.maxima, '%', 'R1 · 5.5.4.2.1-2');
  p('Relación modular', 'n = 2040000/(15300·√(fc·10.19716))', 2040000 / (15300 * Math.sqrt(fc * 10.19716)));
  p('Cuantía transformada', 'rn = As·n/(1000·d)', (a.As * v.n) / (1000 * a.d));
  p('Brazo relativo', 'j = 1 − (√(2·rn + rn²) − rn)/3', 1 - (Math.sqrt(2 * v.rn + v.rn ** 2) - v.rn) / 3);
  p('Esfuerzo de servicio', 'fss = Ms·10^6/(As·j·d)', a.fss, 'MPa');
  p('Factor de fisuración', 'βs = 1 + dc/(0.7·d)', 1 + v.dc / (0.7 * a.d));
  if (a.sFisura != null)
    p('Separación máxima por fisuración', 'smax = (1250000·gammaE/(10.19716·βs·fss) − 2·dc)/10', a.sFisura / 10, 'cm', 'R1 · 5.7.3.4-1');
}

module.exports = { estructura };
