const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num, enCm } = require('../../../frava-canal/src/draw/numero');
const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { zonas } = require('../calc/sinVigas');
const { armadoSinVigas } = require('../draw/planoSinVigas');
const { errorPlano, armadoLosa, errorTramo, armadoTramo, trazosLongitudinales } = require('../draw/acerosLosa');
const { calcular } = require('./datos');
const config = require('./configCostos');

const kgPorMm2Metro = 7850 / 1e6;
const nombres = { panel: 'Panel sobre vigas', unaDireccion: 'Maciza en una dirección',
  nervada: 'Nervada', vigueta: 'Vigueta pretensada', sinVigas: 'Losa sin vigas' };

function aceroSinVigas({ r, barras, diametro, refuerzo = [] }) {
  // El primer eje puede ser exterior. El segundo siempre se comparte.
  const limites = r.direcciones.map(({ extremo, c, l }) => ({ inicio: extremo ? -c / 2000 : 0, fin: l, extremo }));
  let metros = 0;
  for (const { i, piezas, gancho } of barras) {
    const { inicio, fin } = limites[i], transversal = limites[1 - i];
    for (const { puntos: [a, b] } of piezas) {
      const u = a[1 - i];
      if (u < transversal.inicio - 1e-9 || u > transversal.fin + 1e-9) continue;
      const compartida = Math.abs(u - transversal.fin) < 1e-9 ||
        (!transversal.extremo && Math.abs(u - transversal.inicio) < 1e-9);
      const recta = Math.max(0, Math.min(fin, Math.max(a[i], b[i])) - Math.max(inicio, Math.min(a[i], b[i])));
      metros += (recta + (gancho?.longitud ?? 0) / 1000) * (compartida ? 0.5 : 1);
    }
  }
  const area = limites.reduce((s, e) => s * (e.fin - e.inicio), 1);
  const adicional = refuerzo.reduce((s, f) => s + f.parte * f.cantidad * f.longitud * areaBarra(f.diametro), 0);
  return (metros * areaBarra(diametro) + adicional) * kgPorMm2Metro / area;
}

function aceroLosa(tipo, caso, ancho, extension, modelo) {
  const { entrada: d, resultado: r } = caso;
  if (tipo === 'sinVigas') {
    if (r.direcciones.some(e => Object.values(e.franjas).some(f => Object.keys(zonas).some(z => f[z] && !f[z].s))) ||
        r.columnas.some(c => c.transferencias.some(t => t.barrasExtra == null))) return null;
    return aceroSinVigas(modelo || armadoSinVigas(caso));
  }
  const panel = tipo === 'panel';
  if (panel ? errorPlano(caso, extension) : errorTramo(caso, ancho, extension)) return null;
  if (tipo === 'vigueta') return r.loseta.As * kgPorMm2Metro;
  if (tipo === 'nervada') {
    let volumen = 0;
    trazosLongitudinales(d, extension, r.nervio, (_, f, longitud, trazos, superior) => {
      const area = superior ? f.As : f.AsProvisto;
      volumen += (area ?? NaN) * longitud * trazos.length;
    });
    if (!Number.isFinite(volumen)) return null;
    return (volumen / (d.s / 1000 * d.ln) + r.loseta.As) * kgPorMm2Metro;
  }
  const { barras, diametro, refuerzo = [] } = modelo || (panel ? armadoLosa(caso, extension) : armadoTramo(caso, ancho, extension));
  const metros = [...barras, ...refuerzo].reduce((s, b) => s + b.cantidad * b.longitud, 0);
  return metros * areaBarra(diametro) * kgPorMm2Metro / (panel ? d.la * d.lb : ancho * d.ln);
}

function alternativaLosa(tipo, caso, ancho, extension, modelo) {
  const { entrada: d, resultado: r } = caso;
  const { h, hf, bw, s, paso, aligeramiento, fc, fy = 420, cargaMuerta, cargaViva } = d;
  const nervada = tipo === 'nervada', vigueta = tipo === 'vigueta';
  const medidas = nervada ? [h, bw, s, aligeramiento] : vigueta ? [paso, h] : [h];
  if (r.abaco) medidas.push('abaco', d.hAbaco, d.lAbaco1, d.lAbaco2);
  const reforzada = r.columnas?.some(c => c.estribos);
  if (reforzada) medidas.push('estribos', d.diametroEstribo, d.fyEstribo, d.ramasEstribo, d.separacionRamas, d.sEstribo);
  const origen = [tipo, ...medidas, fc].join('-');
  const nombre = nombres[tipo] + (r.abaco ? ' con ábaco' : reforzada ? ' con estribos' : '') + ' · h ' + Number(num(h)) +
    (nervada ? ' · s ' + Number(num(s)) : vigueta ? ' · paso ' + Number(num(paso)) : '');
  const luz = tipo === 'sinVigas' ? Math.min(...r.direcciones.map(e => e.ln)) : tipo === 'panel' ? d.la : d.ln;
  const partidas = [];
  const agregar = (clave, concepto, cantidad, unidad) => partidas.push({ clave, concepto, cantidad, unidad });
  let volumen = h / 1000, encofrado = 1;
  if (r.abaco) {
    const [x, y] = r.direcciones.map(e => e.extremo ? e.c / 2000 : 0);
    const a = d.lAbaco1 + x, b = d.lAbaco2 + y;
    const alturaPorArea = d.hAbaco / 1000 / ((d.l1 + x) * (d.l2 + y));
    volumen += alturaPorArea * a * b;
    encofrado += 2 * alturaPorArea * (a + b);
  }
  if (vigueta) {
    const { cantidades, largoVigueta, macizado, altoComplemento, anchoComplemento } = r;
    agregar('vigueta', 'Vigueta pretensada ' + (r.serie ?? 'sin serie'), cantidades.viguetas * largoVigueta / d.ln, 'm');
    agregar('complementos', 'Complementos', cantidades.complementos, 'ud');
    volumen = cantidades.hormigon + 2 * macizado * altoComplemento / 1000 * anchoComplemento / paso / d.ln;
  } else if (nervada) volumen = (hf + bw * (h - hf) / s) / 1000;
  agregar('hormigon', 'Hormigón f′c = ' + num(fc, 'dato') + ' MPa', volumen, 'm³');
  agregar('refuerzo', 'Acero de refuerzo fy = ' + num(vigueta ? 420 : fy, 'dato') + ' MPa',
    aceroLosa(tipo, caso, ancho, extension, modelo), 'kg');
  if (reforzada) partidas.at(-1).nota = 'Estribos · filas c/' + enCm(d.sEstribo) + ' cm · ramas c/' + enCm(d.separacionRamas) + ' cm';
  if (!vigueta) agregar('encofrado', 'Encofrado', encofrado, 'm²');
  if (nervada) {
    const hueco = 1 - bw / s;
    if (aligeramiento === 'permanente') agregar('aligeramiento', 'Aligeramiento permanente', hueco * (h - hf) / 1000, 'm³');
    else agregar('aligeramiento', 'Casetón removible', hueco, 'm²');
  }
  return { origen, nombre, cumple: r.cumple, condiciones: { luz, cargaMuerta, cargaViva }, partidas };
}

function disenoLosa({ tipo, datos, ancho, extension }) {
  if (!Object.hasOwn(nombres, tipo)) return { ok: false, errores: ['Tipo de losa desconocido.'], resultado: null };
  const caso = calcular(tipo, datos);
  if (!caso.ok) return caso;
  return { ok: true, errores: [], resultado: alternativaLosa(tipo, caso, numero(ancho), numero(extension)) };
}

module.exports = { ...conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero), alternativaLosa, disenoLosa, aceroSinVigas };
