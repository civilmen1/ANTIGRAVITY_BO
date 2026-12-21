const { esc, num, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { expo } = require('../../app.json');
const { campos, inicial, completar, criterios } = require('../ui/datos');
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
    filas.push([prefijo + nombre, typeof v === 'boolean' ? (v ? 'Sí' : 'No') : Number(num(v, 4)), unidad, origen]);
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
  for (const caso of [r.estatico, r.sismo]) {
    if (!caso) continue;
    const sufijo = caso === r.sismo ? ' con sismo' : '';
    if (sufijo) filas.push(['Coeficiente de empuje sísmico KAE', num(r.KAE)], ['Incremento sísmico del empuje', num(r.dEae, 2), 'kN/m']);
    filas.push(['Factor de seguridad al vuelco' + sufijo, num(caso.FSv, 2)],
      ['Factor de seguridad al deslizamiento' + sufijo, num(caso.FSd, 2)],
      ['Excentricidad' + (sufijo || ' e'), num(caso.e), 'm'],
      ['Presión máxima en la base' + sufijo, num(caso.sigmaMax, 1), 'kPa'],
      ['Presión mínima en la base' + sufijo, num(caso.sigmaMin, 1), 'kPa']);
  }
  return filas;
}

function verificaciones(d, r) {
  if (!r.estatico) return [['Bishop', '≥ ' + num(d.fsMinimo, 2), estado(r.cumple)]];
  const filas = [];
  for (const [caso, sufijo] of [[r.estatico, ''], [r.sismo, 'Sismo']]) {
    if (!caso) continue;
    const nombre = sufijo ? 'Sismo · ' : 'Estático · ';
    filas.push([nombre + 'Vuelco', '≥ ' + d['fsVuelco' + sufijo], estado(caso.cumpleVuelco)],
      [nombre + 'Deslizamiento', '≥ ' + d['fsDeslizamiento' + sufijo], estado(caso.cumpleDeslizamiento)],
      [nombre + '|e|/B', '≤ ' + num(d['excentricidad' + sufijo], 5), estado(caso.cumpleExcentricidad)],
      [nombre + 'Presión máxima', '≤ ' + d['qadm' + sufijo] + ' kPa', estado(caso.cumplePresion)]);
  }
  for (const j of r.juntas || []) {
    const junta = 'Junta bajo la hilada ' + j.hilada;
    filas.push([junta + ' · Normal', '≤ ' + num(j.sigmaAdm, 1) + ' kPa', estado(j.sigmaMax <= j.sigmaAdm)],
      [junta + ' · Cortante', '≤ ' + num(j.tauAdm, 1) + ' kPa', estado(j.tauMax <= j.tauAdm)]);
  }
  return filas;
}

function documentoMuro(tipo, d, r, datos, metodo, filas = filasMuro(r)) {
  const meta = { ...datos, proyecto: datos?.proyecto || 'Contención y taludes', version: expo.version };
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const codigo = codigoDocumento(tipo, d).replace(/^FC-/, 'FM-');
  const encabezado = cabecera({ titulo, subtitulo: grupo, codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Muro v');
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Muro v').replace('<h2>8.', '<h2>6.');
  const ecuaciones = [...metodo];
  if (r.estatico) ecuaciones.push(
    'Por metro de muro. Se verifica la estabilidad exterior, sin diseño de armadura. El estudio geotécnico aporta qadm. Se omiten el empuje pasivo y el peso del suelo sobre la puntera.',
    'MAN-4 p. 6–7 y MI-CIC p. 3. FSv = Mr/Mv, e = B/2 − (Mr − Mv)/N. Si |e| ≤ B/6, σmax,min = (N/B)(1 ± 6|e|/B). Fuera del tercio central, σmax = 2N/[3(B/2 − |e|)] y σmin = 0.',
    r.sismo && 'Mononobe-Okabe (MI-DER p. 7–8). θ = atan(kh/(1−kv)), b = 90°−β, D = cos(δ+b+θ), Ψ = [1+√(sen(φ+δ) sen(φ−θ−i)/(D cos(i−b)))]². KAE = cos²(φ−θ−b)/(Ψ cos θ cos²b D).',
    r.sismo && 'COR-024 p. 8 y EST-017 p. 13. ΔE = max(0, γH²[(1−kv)KAE−Ka]/2) + max(0, (KAE−Ka)qH). Actúa a puntoSismo·H sobre el talón, con la inclinación estática. Se suma kh·W en el centro de gravedad. kv solo interviene en Mononobe-Okabe.');
  ecuaciones.push('Los límites de seguridad son criterio de proyecto. Referencia para los valores iniciales de FS y excentricidad cuando corresponda · ' +
    (tipo === 'gavion' ? 'MAN-4 p. 5–6 y A13-7 p. 18.' : 'COR-024 p. 10–11.'));
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid}</style></head><body>${encabezado}
    <h2>1. Datos de entrada</h2>${datosEntrada(tipo, d)}
    <h2>2. Método y ecuaciones</h2>${ecuaciones.filter(Boolean).map(t => '<p class="eq">' + esc(t) + '</p>').join('')}
    <h2>3. Resultados</h2>${tablaVial(filas)}
    <h2>4. Verificaciones</h2>${tablaVial(verificaciones(d, r), ['Comprobación', 'Límite', 'Estado'])}
    <p class="${r.cumple ? 'ok' : 'no'}">Veredicto global · ${estado(r.cumple)}</p>
    <h2>5. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Muro v' + expo.version + '</footer>')}</body></html>`;
}

module.exports = { documentoMuro, filasMuro, verificaciones, estado };
