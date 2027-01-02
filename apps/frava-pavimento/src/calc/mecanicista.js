const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');
const { calcularZr } = require('./aashto93');
const { respuestasMulticapa } = require('./multicapa');

const nombres = ['carpeta', 'base', 'subbase', 'subrasante'];
const citas = { carpeta: 'Asphalt Institute 1982 · DAP-06 p. 29',
  base: 'Arellano y Thompson 1998 · DAP-06 p. 33',
  subrasante: 'Asphalt Institute 1982 · DAP-06 pp. 34–35' };

function modelo(d) {
  const capas = [], caras = [];
  let z = 0;
  for (const nombre of nombres) {
    if (!d[nombre]) continue;
    const { E, nu, h } = d[nombre], capa = capas.length;
    capas.push({ E: E * 1000, nu, ...(h != null && { h: h / 100 }) });
    caras.push({ nombre, capa, z, cara: 'superior' });
    if (h != null) {
      z += h / 100;
      caras.push({ nombre, capa, z, cara: 'inferior' });
    }
  }
  return { capas, caras, a: d.carga.a / 100, D: d.carga.D / 100, q: d.carga.q };
}

// A, B y C están en el eje de las ruedas. Los ejes principales coinciden.
function respuestasABC(m, caras) {
  const s = respuestasMulticapa(m.capas, m, caras.flatMap(p => [0, m.D, m.D / 2].map(r => ({ ...p, r }))));
  return caras.map((cara, i) => {
    const [a, b, c] = s.slice(3 * i, 3 * i + 3);
    const sumar = (punto, u, v) => ({ punto, sz: u.sz + v.sz, uz: 1000 * (u.uz + v.uz),
      ez: 1e6 * (u.ez + v.ez), radial: -1e6 * (u.er + v.er), tangencial: -1e6 * (u.et + v.et) });
    const puntos = [sumar('A', a, { sz: 0, uz: 0, ez: 0, er: 0, et: 0 }), sumar('B', a, b), sumar('C', c, c)];
    const mayor = k => puntos.reduce((x, y) => y[k] > x[k] ? y : x);
    const vertical = mayor('ez'), radial = mayor('radial'), tangencial = mayor('tangencial');
    const direccion = radial.radial >= tangencial.tangencial ? 'radial' : 'tangencial';
    const horizontal = mayor(direccion);
    return { ...cara, puntos, sz: mayor('sz').sz, puntoSz: mayor('sz').punto, ez: vertical.ez, punto: vertical.punto,
      et: horizontal[direccion], puntoEt: horizontal.punto, direccion };
  });
}

function calcularMecanicista(datos) {
  const d = datos ?? {}, { W18, R, So, Sw, C, carga } = d;
  const errores = [], avisos = [], notas = [];
  const fallo = { ok: false, errores, avisos, notas, resultado: null };
  if (!positivo(W18)) errores.push('W18 debe ser positivo.');
  if (!enRango(R, 50, 99.999)) errores.push('R debe estar entre 50 y 99.999 %.');
  if (![So, Sw].every(x => Number.isFinite(x) && x >= 0)) errores.push('So y Sw deben ser no negativos.');
  if (!positivo(C)) errores.push('El factor de mezcla C debe ser positivo.');
  for (const k of nombres) {
    if (k === 'subbase' && d[k] === null) continue;
    const { h, E, nu } = d[k] ?? {};
    if (k === 'subrasante' ? h != null : !positivo(h))
      errores.push(k === 'subrasante' ? 'La subrasante no lleva espesor.' : 'Ingrese espesor positivo de '+k + ' en cm.');
    if (!positivo(E)) errores.push('Ingrese E positivo de '+k + ' en MPa.');
    if (!enRango(nu, 0, .5)) errores.push('ν de '+k + ' debe estar entre 0 y 0.5.');
  }
  if (!['granular', 'cemento'].includes(d.base?.tratamiento)) errores.push('Elija base granular o tratada con cemento.');
  if (!positivo(carga?.a) || !positivo(carga?.D) || carga.D < 2 * carga.a) errores.push('Ingrese a positivo y D ≥ 2a en cm.');
  if (!positivo(carga?.q)) errores.push('Ingrese la presión q positiva en kPa.');
  if (errores.length) return fallo;
  const Zr = calcularZr(R), FS = 10 ** (-Zr * Math.hypot(So, Sw)), N = W18 * FS;
  const m = modelo(d), eje = 4 * Math.PI * m.a ** 2 * m.q;
  let interfaces;
  try { interfaces = respuestasABC(m, m.caras); }
  catch (e) {
    if (!(e instanceof RangeError)) throw e;
    errores.push(e.message);
    return fallo;
  }
  if (![N, eje].every(positivo) || interfaces.some(f => ![f.sz, f.et, f.ez, ...f.puntos.map(p => p.uz)].every(Number.isFinite))) {
    errores.push('El tránsito o la respuesta elástica excede el rango numérico.');
    return fallo;
  }
  const vida = Nadm => ({ Nadm, dano: N / Nadm });
  function fatiga({ et: epsilon, puntoEt: punto, direccion }, ley) {
    return { epsilon, punto, direccion, ...vida(epsilon > 0 ? ley(epsilon) : Infinity) };
  }
  const carpeta = fatiga(interfaces[1], e => C * .414 * (1e6 / e) ** 3.291 * (1000 * d.carpeta.E) ** -.854);
  const E = d.base.E;
  const base = d.base.tratamiento === 'granular' ? null : fatiga(interfaces[3], e =>
    E <= 10000 ? 10 ** (67.07 - 6.96 * Math.log10(E) - 18 * Math.log10(e)) : (150 / e) ** 18);
  const huella = ({ ez: epsilon, punto, sz }) => ({ epsilon, punto, sz, ...vida(epsilon > 0 ? 1.365e-9 * (1e6 / epsilon) ** 4.477 : Infinity) });
  const subrasante = huella(interfaces.at(-1));
  const granulares = {};
  if (!base) granulares.base = huella(interfaces[2]);
  if (d.subbase) granulares.subbase = huella(interfaces[4]);
  const [, b, c] = interfaces[0].puntos, maxima = Math.max(b.uz, c.uz);
  const deflexion = { centro: c.uz, maxima, Nadm: (25.64 / maxima) ** 4.196 };
  const controles = { carpeta, base, subrasante };
  for (const [k, v] of Object.entries(controles)) {
    if (v?.dano > 1) avisos.push('Daño en '+k + ' mayor que 1 ('+citas[k] + '). '+
      (k === 'base' ? 'Revise el espesor de la base tratada.' : 'Aumente el espesor de carpeta y vuelva a verificar.'));
  }
  const cumple = !avisos.length;
  if (Math.abs(eje / 80 - 1) > .05) avisos.push('Cuente el tránsito en ejes de '+eje.toFixed(2) + ' kN (DAP-06 pp. 48–49).');
  notas.push('Interfaces adheridas. Use el módulo del asfalto a la temperatura y velocidad del sitio.',
    'La verificación no reemplaza la calibración local. El daño en granulares y la deflexión son informativos.',
    'AASHTO 93 diseña por serviciabilidad y este método por fisuración y huella. Pueden diferir (DAP-06 p. 52).');
  return { ok: true, errores, avisos, notas, resultado: { Zr, FS, N, eje, ...controles, deflexion, interfaces, granulares, cumple } };
}

function carpetaMinima(d) {
  const serie = [];
  let h = null;
  for (let i = 40; i >= 5; i--) {
    const r = calcularMecanicista({ ...d, carpeta: { ...d.carpeta, h: i } }).resultado;
    if (!r) return { h: null, serie: [] };
    serie.unshift({ h: i, carpeta: r.carpeta.dano, base: r.base?.dano ?? null, subrasante: r.subrasante.dano });
    if (r.cumple && (i === 40 || h === i + 1)) h = i;
  }
  return { h, serie };
}
module.exports = { calcularMecanicista, carpetaMinima, modelo, respuestasABC, nombres, citas };
