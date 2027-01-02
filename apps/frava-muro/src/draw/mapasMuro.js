const { calcularVoladizo } = require('../calc/voladizo');
const { calcularGravedad } = require('../calc/gravedad');
const { calcularGavion } = require('../calc/gavion');
const { calcularArmado } = require('../calc/armado');
const { calcularCirculo } = require('../calc/talud');
const { inicial, completar } = require('../ui/datos');
const { perfilTalud } = require('./planoTalud');

const motores = { voladizo: calcularVoladizo, gravedad: calcularGravedad, gavion: calcularGavion,
  armado: calcularArmado, talud: calcularCirculo, circulo: calcularCirculo };
const eje = (nombre, unidad = 'm', decimales = 2) => ({ nombre, unidad, decimales });
const ejes = { nivelAgua: eje('Nivel de agua'), B: eje('Base B'), H: eje('Altura H'), phi: eje('Fricción φ', '°'), mu: eje('Fricción μ', '–'),
  alfa: eje('Inclinación α', '°'), q: eje('Sobrecarga q', 'kPa', 1), c: eje('Cohesión c', 'kPa', 1),
  espesorBase: eje('Espesor al pie'), espesorZapata: eje('Espesor de zapata') };

function idsMapas(tipo, r) {
  if (tipo === 'voladizo' && r?.agua) return ['uso', 'deslizamiento', 'agua'];
  if (tipo === 'armado') return ['acero', 'cortante'];
  if (tipo === 'talud') return ['centros', 'resistencia'];
  if (tipo === 'circulo') return ['resistencia'];
  return motores[tipo] ? ['uso', 'deslizamiento'] : [];
}

// Cada mitad termina exactamente en un nodo, incluso si el dato está en un extremo.
function intervalo(a, dato, b, n = 6) {
  const tramo = (x, y) => Array.from({ length: n }, (_, i) => x + (y - x) * i / n);
  if (a === dato || b === dato) dato = (a + b) / 2;
  return [...tramo(a, dato), ...tramo(dato, b), b];
}

function rango(k, d) {
  const x = d[k];
  if (k === 'nivelAgua') return intervalo(0, x, d.H);
  if (k === 'alfa') return intervalo(0, x, 10);
  if (k === 'phi') {
    // Con δ fija, Coulomb no admite φ < δ. No excluir el diseño próximo a 50°.
    const inferior = Math.max(.65 * x, d.delta ?? 0);
    const superior = Math.min(50, Math.max(1.35 * x, 10));
    return intervalo(inferior, x, superior);
  }
  if (k === 'B' && d.corona) return intervalo(Math.max(.7 * x, d.corona + (d.frente ?? 0)), x, 1.4 * x);
  if (k === 'espesorZapata') return intervalo(.35 * x, x, 1.3 * x);
  if (k === 'mu' || k === 'q') return intervalo(.4 * x, x, x ? 1.6 * x : 30);
  return intervalo(.7 * x, x, x ? 1.3 * x : 10);
}

function uso(r, d) {
  const B = d.B ?? d.hiladas[0].ancho;
  const control = (e, s) => Math.max(d['fsVuelco' + s] / e.FSv, d['fsDeslizamiento' + s] / e.FSd,
    Math.abs(e.e) / B / d['excentricidad' + s], e.sigmaMax / d['qadm' + s]);
  return Math.max(control(r.estatico, ''), r.drenado ? control(r.drenado, '') : 0, r.sismo ? control(r.sismo, 'Sismo') : 0);
}

function centros(d, r) {
  const { H, profundidadMax } = d;
  const { terreno } = perfilTalud('talud', d, r);
  const L = terreno[2][0];
  const xs = intervalo(Math.min(-1.5 * H, r.xc), r.xc, Math.max(L + H, r.xc));
  const ys = intervalo(0, r.yc, Math.max(5 * H, r.yc));
  const profundidades = profundidadMax ? [0, profundidadMax] : [0];
  function minimo(xc, yc) {
    if (yc <= H) return null;
    // Conservar el radio refinado del motor además de los 24 radios por profundidad.
    let fs = xc === r.xc && yc === r.yc ? r.FS : Infinity;
    for (const D of profundidades) for (let k = 1; k <= 24; k++) {
      const R = (yc + D) * (.30 + .70 * k / 24);
      const s = calcularCirculo({ ...d, xc, yc, R });
      if (s.ok) fs = Math.min(fs, s.resultado.FS);
    }
    return Number.isFinite(fs) ? fs : null;
  }
  // Concentrar las bandas cerca del mínimo aunque haya centros con FS muy alto.
  const niveles = [1.03, 1.08, 1.15, 1.25, 1.5, 2, 3, 5, 10].map(f => r.FS * f);
  return { id: 'centros', niveles, titulo: 'Centros de falla · Bishop', ejeX: eje('Centro xc'), ejeY: eje('Centro yc'),
    xs, ys, valores: ys.map(y => xs.map(x => minimo(x, y))), igual: true, contorno: [[[xs[0], 0], [0, 0], [L, H], [xs.at(-1), H]]],
    magnitud: 'FS', unidad: '–', decimales: 3, punto: { x: r.xc, y: r.yc, texto: 'Crítico' },
    limite: { valor: d.fsMinimo, texto: 'FS mínimo' },
    nota: 'Talud, suelo y cargas fijos. Cada centro muestra el menor FS entre los radios ensayados. Por debajo del límite no se cumple el mínimo de Bishop.' };
}

function mapasMuro(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado || !motores[tipo]) return [];
  const r = caso.resultado;
  const d = completar(tipo === 'circulo' ? 'talud' : tipo, { q: 0, ...caso.entrada });
  if (tipo === 'gavion') d.alfa ??= inicial.gavion.alfa;
  for (const k of Object.keys(inicial[tipo] ?? {})) {
    if (/^(fs|excentricidad)/.test(k)) d[k] ??= inicial[tipo][k];
  }
  if (tipo === 'talud') Object.assign(d, { xc: r.xc, yc: r.yc, R: r.R });
  const especificaciones = {
    uso: [tipo === 'gavion' ? ['alfa', 'q'] : ['B', 'H'], 'Estabilidad exterior', 'Uso', uso, 1,
      (tipo === 'gavion' ? 'Hiladas y suelo fijos.' : 'Suelo y cargas fijos.') + ' Sobre 1.00 falla al menos un control exterior.'],
    agua: [['B', 'nivelAgua'], 'Deslizamiento con agua', 'FS', s => s.estatico.FSd, d.fsDeslizamiento,
      'Altura y suelo fijos. El FS debe alcanzar el mínimo. Se omiten los puntos sin equilibrio válido.'],
    deslizamiento: [['phi', 'mu'], 'Deslizamiento estático', 'FS', s => s.estatico.FSd, d.fsDeslizamiento,
      'Geometría, cargas y pesos fijos. El FS debe alcanzar la línea del mínimo.'],
    acero: [['espesorBase', 'H'], 'Acero vertical de pantalla', 'As', s => s.pantalla.As, null,
      'Cargas, materiales y recubrimientos fijos. Las bandas indican el área adoptada por metro.'],
    cortante: [['espesorZapata', 'H'], 'Cortante en la zapata', 'Uso', s => Math.max(
      s.puntera.Vu / s.puntera.phiVc, s.talonZapata.Vu / s.talonZapata.phiVc), 1,
      'Materiales y planta fijos. Sobre 1.00 la puntera o el talón superan la resistencia.'],
    resistencia: [['c', 'phi'], 'Resistencia del suelo · Bishop', 'FS', s => s.FS, d.fsMinimo,
      'Círculo, cargas y presión de poros fijos. El FS debe alcanzar el mínimo señalado.'],
  };
  return idsMapas(tipo, r).filter(k => !id || id === k).map(k => {
    if (k === 'centros') return centros(d, r);
    const [[x, y], titulo, magnitud, medir, limite, nota] = especificaciones[k];
    const xs = rango(x, d), ys = rango(y, d);
    const valores = ys.map(b => xs.map(a => {
      const datos = { ...d, [x]: a, [y]: b };
      const s = motores[tipo](datos);
      const v = s.ok ? medir(s.resultado, datos) : null;
      return Number.isFinite(v) ? v : null;
    }));
    return { id: k, titulo, magnitud, unidad: k === 'acero' ? 'mm²/m' : '–', decimales: k === 'resistencia' ? 3 : 2,
      xs, ys, valores, ejeX: ejes[x], ejeY: ejes[y], punto: { x: d[x], y: d[y], texto: 'Diseño' },
      limite: limite == null ? undefined : { valor: limite, texto: 'Límite' }, nota };
  });
}

module.exports = { mapasMuro, idsMapas };
