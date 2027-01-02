const { desarrolloMuro } = require('./desarrolloMuro');
const { desarrolloTalud } = require('./desarrolloTalud');
const { num, control, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');
const { campos, inicial, completar, criterios } = require('../ui/datosBase');
const { OBRAS } = require('../ui/menu');

const estado = cumple => cumple ? 'Cumple' : 'No cumple';

function datosEntrada(tipo, entrada) {
  const ejemplo = completar(tipo, { ...inicial[tipo], kh: entrada.kh });
  ejemplo.kh = inicial[tipo].kh;
  const filas = [];
  function agregar(k, v, original, prefijo = '') {
    const [nombre, unidad] = campos[k];
    let origen = 'Usuario';
    if (v !== original) {
      if (['gamma', 'mu', 'phi', 'c', 'qadm', 'qadmSismo'].includes(k)) origen = 'Estudio geotécnico';
    } else {
      if (k in criterios || k === 'fsMinimo') origen = tipo === 'gavion' ? 'MAN-4 p. 5–6 / A13-7 p. 18' : 'COR-024 p. 10–11';
      else if (k === 'puntoSismo') origen = 'COR-024 p. 8';
      else if (tipo === 'gavion' && (prefijo || ['alfa', 'gammaPiedra', 'porosidad', 'Pu', 'delta'].includes(k)))
        origen = 'MAN-4 p. 3–11, 16–18';
      else if (tipo === 'gavion' && ['q', 'gamma', 'phi', 'mu', 'qadm'].includes(k)) origen = 'MAN-4 p. 16–18';
      else if (tipo === 'voladizo' && ['kh', 'q', 'mu', 'qadm', 'qadmSismo'].includes(k)) origen = 'COR-024 p. 8–10';
      else origen = 'FRAVA Muro · ejemplo';
    }
    filas.push([prefijo + nombre, typeof v === 'boolean' ? (v ? 'Sí' : 'No') : v === original ? Number(num(v)) : num(v, 'dato'), unidad, origen]);
  }
  for (const [k, v] of Object.entries(entrada)) {
    if (k === 'hiladas') v.forEach((h, i) => {
      for (const clave of Object.keys(h)) agregar(clave, h[clave], ejemplo.hiladas[i]?.[clave], 'Hilada ' + (i + 1) + ' · ');
    });
    else agregar(k, v, ejemplo[k]);
  }
  return '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function filasMuro(r) {
  const filas = [['Coeficiente de empuje activo Ka', num(r.Ka)], ['Empuje activo Ea', num(r.Ea, 2), 'kN/m']];
  if (r.gammaGavion != null) filas.push(['Peso unitario del gavión', num(r.gammaGavion, 2), 'kN/m³']);
  if (r.agua) filas.push(['Empuje del agua', num(r.agua.Ew), 'kN/m'], ['Subpresión', num(r.agua.U), 'kN/m']);
  if (r.dentellon) filas.push(['Coeficiente de empuje pasivo Kp', num(r.dentellon.Kp)]);
  for (const caso of [r.estatico, r.drenado, r.sismo]) {
    if (!caso) continue;
    const sufijo = caso === r.sismo ? ' con sismo' : caso === r.drenado ? ' con relleno drenado' : '';
    if (r.dentellon) filas.push(['Empuje pasivo en el dentellón' + sufijo, num(caso.Pp), 'kN/m'],
      ['Empuje activo tras el dentellón' + sufijo, num(caso.Pad), 'kN/m']);
    if (caso === r.sismo) filas.push(['Coeficiente de empuje sísmico KAE', num(r.KAE)], ['Incremento sísmico del empuje', num(r.dEae, 2), 'kN/m']);
    filas.push(['Factor de seguridad al vuelco' + sufijo, num(caso.FSv, 2)],
      ['Factor de seguridad al deslizamiento' + sufijo, num(caso.FSd, 2)],
      ['Excentricidad' + (sufijo || ' e'), num(caso.e), 'm'],
      ['Presión máxima en la base' + sufijo, num(caso.sigmaMax, 1), 'kPa'],
      ['Presión mínima en la base' + sufijo, num(caso.sigmaMin, 1), 'kPa']);
  }
  return filas;
}

function verificaciones(d, r) {
  if (!r.estatico) return [control('Bishop · proyecto', r.FS, d.fsMinimo, '', r.cumple, true)];
  const filas = [];
  const B = d.B ?? d.hiladas[0].ancho;
  for (const [caso, sufijo] of [[r.estatico, ''], [r.drenado, ''], [r.sismo, 'Sismo']]) {
    if (!caso) continue;
    const nombre = caso === r.drenado ? 'Drenado · ' : sufijo ? 'Sismo · ' : 'Estático · ';
    filas.push(control(nombre + 'Vuelco', caso.FSv, d['fsVuelco' + sufijo], '', caso.cumpleVuelco, true, 2, '≥ ' + d['fsVuelco' + sufijo]),
      control(nombre + 'Deslizamiento', caso.FSd, d['fsDeslizamiento' + sufijo], '', caso.cumpleDeslizamiento, true, 2, '≥ ' + d['fsDeslizamiento' + sufijo]),
      control(nombre + '|e|/B', Math.abs(caso.e) / B, d['excentricidad' + sufijo], '', caso.cumpleExcentricidad, false, 5),
      control(nombre + 'Presión máxima', caso.sigmaMax, d['qadm' + sufijo], 'kPa', caso.cumplePresion, false, 1, '≤ ' + d['qadm' + sufijo] + ' kPa'));
  }
  for (const j of r.juntas || []) {
    const junta = 'Junta bajo la hilada ' + j.hilada;
    filas.push(control(junta + ' · Normal', j.sigmaMax, j.sigmaAdm, 'kPa', j.sigmaMax <= j.sigmaAdm, false, 1),
      control(junta + ' · Cortante', j.tauMax, j.tauAdm, 'kPa', j.tauMax <= j.tauAdm, false, 1));
  }
  return filas;
}

function documentoMuro(tipo, d, r, datos, metodo, filas = filasMuro(r), controles = verificaciones(d, r), figura = '', resumen, cuentas) {
  const meta = { ...datos, proyecto: datos?.proyecto || 'Contención y taludes', version: expo.version };
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const ecuaciones = [...metodo];
  if (r.estatico) ecuaciones.push(
    'Por metro de muro. ' + (r.agua ? 'Se incluye el empuje hidrostático.' : 'Relleno drenado, sin empuje de agua.') + ' Las sustituciones trigonométricas usan radianes. Se verifica la estabilidad exterior, sin diseño de armadura. El estudio geotécnico aporta qadm. ' +
      (r.dentellon ? 'Se omite el peso del suelo sobre la puntera.' : 'Se omiten el empuje pasivo y el peso del suelo sobre la puntera.'),
    'MAN-4 p. 6–7 y MI-CIC p. 3. FSv = Mr/Mv, e = B/2 − (Mr − Mv)/N. Si |e| ≤ B/6, σmax,min = (N/B)(1 ± 6|e|/B). Fuera del tercio central, σmax = 2N/[3(B/2 − |e|)] y σmin = 0.',
    r.sismo && 'Mononobe-Okabe (MI-DER p. 7–8). θ = atan(kh/(1−kv)), b = 90°−β, D = cos(δ+b+θ), Ψ = [1+√(sen(φ+δ) sen(φ−θ−i)/(D cos(i−b)))]². KAE = cos²(φ−θ−b)/(Ψ cos θ cos²b D).',
    r.sismo && 'COR-024 p. 8 y EST-017 p. 13. ΔE = max(0, γH²[(1−kv)KAE−Ka]/2) + max(0, (KAE−Ka)qH). Actúa a puntoSismo·H sobre el talón, con la inclinación estática. Se suma kh·W en el centro de gravedad. kv solo interviene en Mononobe-Okabe.');
  ecuaciones.push('Los límites de seguridad son criterio de proyecto. Referencia para los valores iniciales de FS y excentricidad cuando corresponda · ' +
    (tipo === 'gavion' ? 'MAN-4 p. 5–6 y A13-7 p. 18.' : 'COR-024 p. 10–11.'));
  return documentoHtml({ app: 'Muro', prefijo: 'FM', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles, css: '.dovelas{font-size:8.25pt}table.dovelas tr>:is(td,th){padding:2px 1px;text-align:right;white-space:nowrap}', resumen: resumen ?? (tipo === 'talud' ? [filas[0], filas.at(-1)] : [
      ['FS al vuelco', num(r.estatico.FSv, 2)], ['FS al deslizamiento', num(r.estatico.FSd, 2)],
      ['Presión máxima', num(r.estatico.sigmaMax, 1), 'kPa'],
    ]),
    avisos: r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2>${datosEntrada(tipo, d)}
    <h2>Método y ecuaciones</h2>${metodoHtml(ecuaciones)}
    ${cuentas ?? (tipo === 'talud' ? desarrolloTalud(d, r) : desarrolloMuro(d, r))}
    <h2>Resultados</h2>${figura}${tablaVial(filas)}` });
}

module.exports = { documentoMuro, filasMuro, verificaciones, estado };
