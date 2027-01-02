const { exigir, resolverCaso } = require('../../../frava-muro/src/calc/empujes');
const { limiteServicioPilote } = require('./cabezal');
const { coeficientes } = require('./tablasPilote');
const { esfuerzoEfectivo, esfuerzoMedio } = require('./esfuerzos');

const EPS = 1e-9;
const defecto = { material: 'hormigon', seccion: 'circular', cabeza: 0, fsGlobal: 2.5, fc: 21, limitarPunta: true };

function rango(obj, campo, min, max, opcional = false) {
  const v = obj[campo];
  if (opcional && v == null) return;
  exigir(Number.isFinite(v) && v >= min && v <= max, campo + ' debe estar entre ' + min + ' y ' + max + '.');
}

function leerPerfil(datos) {
  const c = { ...defecto, ...datos };
  exigir(['excavado', 'hincado'].includes(c.instalacion), 'Elija la instalación.');
  exigir(['hormigon', 'acero', 'madera'].includes(c.material) &&
    (c.instalacion === 'hincado' || c.material === 'hormigon'), 'Los excavados requieren hormigón.');
  exigir(['circular', 'cuadrada'].includes(c.seccion), 'Elija la sección.');
  exigir(typeof c.limitarPunta === 'boolean', 'Indique si se limita la punta.');
  rango(c, 'd', .15, 2.5);
  rango(c, 'L', 1, 60);
  rango(c, 'cabeza', 0, 10);
  rango(c, 'nf', 0, 100, true);
  rango(c, 'N', 0, 200000);
  exigir(c.N > 0, 'La carga debe ser positiva.');
  rango(c, 'fsGlobal', 2, 4);
  rango(c, 'fc', 15, 60);
  rango(c, 'kdc', 1, 40, true);
  exigir(c.L / c.d >= 4, 'La longitud debe alcanzar cuatro diámetros.');
  exigir(Array.isArray(c.estratos) && c.estratos.length >= 1 && c.estratos.length <= 12, 'Ingrese de 1 a 12 estratos.');
  let z = 0, admiteNegativa = true;
  c.estratos = c.estratos.map((fila, i) => {
    const e = { nombre: null, negativa: false, gammaSat: fila?.gamma, ...fila, z1: z };
    exigir(['cohesivo', 'granular'].includes(e.tipo), 'Indique el tipo del estrato ' + (i + 1) + '.');
    rango(e, 'espesor', .1, 100);
    rango(e, 'gamma', 10, 25);
    rango(e, 'gammaSat', e.gamma, 26);
    exigir(typeof e.negativa === 'boolean' && (!e.negativa || (admiteNegativa && e.tipo === 'cohesivo')),
      'La fricción negativa solo se admite en arcillas consecutivas desde la superficie.');
    admiteNegativa = e.negativa;
    if (e.tipo === 'cohesivo') {
      rango(e, 'cu', 5, 1000);
      rango(e, 'alfa', .05, 1, true);
      if (e.cuResidual !== undefined) rango(e, 'cuResidual', 0, e.cu);
    } else {
      rango(e, 'phi', 20, 45);
      rango(e, 'K', .2, 3, true);
      rango(e, 'delta', 5, 45, true);
      rango(e, 'Nq', 3, 200, true);
    }
    z += e.espesor;
    return { ...e, z2: z, coef: coeficientes(c, e) };
  });
  exigir(c.cabeza + c.L < z - EPS, 'La exploración debe pasar de la punta.');
  c.total = z;
  if (c.grupo != null) {
    const { nx, ny, s } = c.grupo;
    exigir([nx, ny].every(v => Number.isInteger(v) && v >= 1 && v <= 20) && nx * ny >= 2,
      'Se requieren al menos dos pilotes y de 1 a 20 por lado.');
    rango(c.grupo, 's', c.d, 20);
    exigir(s > c.d, 'La separación debe superar el diámetro.');
  }
  return c;
}

function capacidad(c, L) {
  const { d, cabeza, estratos } = c;
  const perimetro = (c.seccion === 'circular' ? Math.PI : 4) * d;
  const areaPunta = perimetro * d / 4;
  const z = cabeza + L;
  const capas = [];
  let Qs = 0, friccionNegativa = 0;
  for (const e of estratos) {
    const desde = Math.max(cabeza, e.z1), hasta = Math.min(z, e.z2);
    const h = hasta - desde;
    if (h <= EPS) continue;
    const { nombre, tipo, negativa, coef } = e;
    const capa = { nombre, tipo, desde, hasta, negativa };
    if (negativa) {
      const f = .45 * h * (e.cu + coef.cuResidual) * perimetro;
      friccionNegativa += f;
      capas.push({ ...capa, alfa: 1, friccion: null, aporte: -f });
      continue;
    }
    if (tipo === 'cohesivo') {
      exigir(coef.alfa != null, 'Ingrese α para la arcilla con cu superior a 192 kPa.');
      capa.alfa = coef.alfa;
      capa.cu = e.cu;
      capa.friccion = Math.min(coef.alfa * e.cu, c.instalacion === 'excavado' ? 100 : Infinity);
    } else {
      const { K, delta, zCritica } = coef;
      exigir(K != null, 'Ingrese K del estudio para arena en excavados de d ≥ 0,70 m.');
      Object.assign(capa, { K, delta, zCritica });
      capa.friccion = K * Math.tan(delta * Math.PI / 180) * esfuerzoMedio(c, desde, hasta, zCritica);
    }
    capa.aporte = capa.friccion * h * perimetro;
    Qs += capa.aporte;
    capas.push(capa);
  }
  // En una interfaz la punta pertenece al estrato inferior.
  const pt = estratos.find(e => e.z2 > z + EPS);
  exigir(!pt.negativa, 'La punta queda en un estrato con fricción negativa.');
  const arcilla = pt.tipo === 'cohesivo';
  const factor = arcilla ? 9 : pt.coef.Nq;
  exigir(factor != null, 'Ingrese Nq para la punta con φ menor que 26°.');
  const esfuerzo = arcilla ? pt.cu : esfuerzoEfectivo(c, c.limitarPunta ? Math.min(z, pt.coef.zCritica) : z);
  const Qb = factor * esfuerzo * areaPunta, Qu = Qs + Qb;
  const QadmGlobal = Qu / c.fsGlobal, QadmParcial = Qs / 1.5 + Qb / 3;
  return { perimetro, areaPunta, capas, Qs, Qb, Qu, friccionNegativa,
    punta: { tipo: pt.tipo, nombre: pt.nombre, factor, esfuerzo }, QadmGlobal, QadmParcial,
    Qadm: Math.min(QadmGlobal, QadmParcial) };
}

function capacidadGrupo(c, r) {
  const { nx, ny, s } = c.grupo, { d, L } = c;
  const n = nx * ny;
  const g = { pilotes: n, separacionRelativa: s / d, cumpleSeparacion: c.instalacion === 'hincado' || s >= 3 * d - EPS,
    eficiencia: null, bloque: null };
  if (r.punta.tipo === 'granular' || r.capas.some(e => e.tipo === 'granular')) {
    const psi = Math.atan(d / s) * 180 / Math.PI;
    g.metodo = 'eficiencia';
    g.eficiencia = 1 - psi * ((nx - 1) * ny + (ny - 1) * nx) / (90 * n);
    g.Qadm = g.eficiencia * n * r.Qadm;
  } else {
    g.metodo = 'bloque';
    const [bx, by] = [nx, ny].map(m => (m - 1) * s + d).sort((a, b) => a - b);
    let lu = 0, suma = 0;
    for (const e of r.capas) {
      if (e.negativa) continue;
      lu += e.hasta - e.desde;
      suma += e.cu * (e.hasta - e.desde);
    }
    const cuFuste = lu ? suma / lu : 0, cuPunta = r.punta.esfuerzo;
    const Ncg = (1 + .2 * bx / by) * (L / bx <= 2.5 ? 5 * (1 + .2 * L / bx) : 7.5);
    const Rg = 2 * lu * (bx + by) * cuFuste + Ncg * cuPunta * bx * by;
    g.bloque = { bx, by, cuFuste, cuPunta, Ncg, Rg };
    g.Qadm = Math.min(n * r.Qadm, Rg / c.fsGlobal);
  }
  return g;
}

function avisosPilote(c, r) {
  const avisos = [], z = c.cabeza + c.L;
  const i = c.estratos.findIndex(e => e.z2 > z + EPS);
  const pt = c.estratos[i], inferior = c.estratos[i + 1];
  if (c.estratos.slice(1).some(e => Math.abs(e.z1 - z) < 4 * c.d))
    avisos.push('La punta está a menos de cuatro diámetros de un cambio de estrato.');
  if (inferior) {
    // Comparación a igual profundidad, sin modificar la resistencia calculada.
    const resistencia = e => e.tipo === 'cohesivo' ? 9 * e.cu : e.coef.Nq == null ? null :
      e.coef.Nq * esfuerzoEfectivo(c, c.limitarPunta ? Math.min(z, e.coef.zCritica) : z);
    const qInferior = resistencia(inferior);
    if (qInferior == null) avisos.push('Falta Nq para comparar el estrato bajo la punta.');
    else if (qInferior < resistencia(pt)) avisos.push('El estrato bajo la punta es más débil. Revise el apoyo.');
  }
  if (r.grupo && !r.grupo.cumpleSeparacion) avisos.push('Excavados a menos de tres diámetros entre ejes.');
  if (c.estratos.some(e => e.tipo === 'granular' && e.phi > 40 && e.Nq == null))
    avisos.push('φ supera 40°. Se usó 40° para interpolar Nq.');
  if (r.friccionNegativa) avisos.push('Hay fricción negativa. Se suma a la carga y se excluye del fuste resistente.');
  if (r.limiteEstructural != null && r.limiteEstructural <= r.QadmPorPilote) avisos.push('Rige el límite del hormigón.');
  return avisos;
}

function verificarPilote(datos) {
  const c = leerPerfil(datos), r = capacidad(c, c.L);
  r.pesoPilote = r.areaPunta * c.L * ({ hormigon: 24, acero: 77, madera: 9 })[c.material];
  r.limiteEstructural = c.material === 'hormigon' ? limiteServicioPilote(c.fc, r.areaPunta * 1e6) : null;
  r.grupo = c.grupo ? capacidadGrupo(c, r) : null;
  const n = r.grupo?.pilotes ?? 1;
  r.QadmPorPilote = r.grupo ? r.grupo.Qadm / n : r.Qadm;
  r.cargaPorPilote = c.N / n + r.friccionNegativa;
  r.relacion = r.cargaPorPilote / r.QadmPorPilote;
  r.cumpleGeotecnia = r.cargaPorPilote <= r.QadmPorPilote;
  r.cumpleEstructura = r.limiteEstructural == null || r.cargaPorPilote <= r.limiteEstructural;
  r.cumple = r.cumpleGeotecnia && r.cumpleEstructura && (r.grupo?.cumpleSeparacion ?? true);
  r.avisos = avisosPilote(c, r);
  r.curva = [];
  for (let L = Math.ceil(Math.max(1, 4 * c.d) - EPS); L <= 60 && c.cabeza + L < c.total - EPS; L++) {
    try {
      const { Qs, Qb, Qadm } = capacidad(c, L);
      r.curva.push({ L, Qs, Qb, Qadm });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      r.curva.push({ L, Qs: null, Qb: null, Qadm: null });
    }
  }
  return r;
}

function calcularPilote(datos) {
  const salida = resolverCaso(datos, verificarPilote);
  salida.notas.push(
    'J. Alva Hurtado, Cimentaciones Profundas (UNI, Lima). NAVFAC DM 7.2 (1984) según la ayuda de GEO5, Fine. Contrastes con los manuales GEO5 13 y 17. Hormigón según NSR-10 C.15.11.3.',
    'No incluye asentamiento, carga lateral, tracción, roca, fórmulas de hinca, CPT/SPT, licuación ni el efecto de capas blandas bajo la punta.',
    'El peso propio del pilote se informa y no se descuenta. Confirme la capacidad con un ensayo de carga. En suelo granular es el único método confiable para evaluar el asentamiento.');
  if (salida.ok) {
    salida.avisos = salida.resultado.avisos;
    salida.resultado.notas = salida.notas;
  }
  return salida;
}

module.exports = { calcularPilote, leerPerfil, defecto };
