const { esc, num, CSS_BASE, cabecera, cuadroFirmas, codigoDocumento, pie } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, completar } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

function documentoZapata(d, r, datos, metodo, resultados, verificaciones,
  tipo = r.B == null ? 'verificar' : 'dimensionar', croquis = '', datosEntrada = null) {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const codigo = codigoDocumento(tipo, d).replace(/^FC-/, 'FZ-');
  const encabezado = cabecera({ titulo, subtitulo: grupo, codigo, meta })
    .replace('colspan="3">FRAVA Canal v', 'colspan="3">FRAVA Zapata v');
  const firmas = cuadroFirmas(meta).replace('Cálculo: FRAVA Canal v', 'Cálculo: FRAVA Zapata v').replace('<h2>8.', '<h2>6.');
  const ejemplo = datosEntrada ? null : completar(inicial[tipo], tipo);
  const entradas = datosEntrada?.filas ?? Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    let origen = 'Usuario';
    if (['qadm', 'Df', 'gammaSuelo', 'Radm'].includes(k)) origen = 'Estudio geotécnico';
    else if (v === ejemplo[k]) origen = k === 'recubrimiento' ? 'NSR-10 C.7.7.1, pp. 108–109' : 'FRAVA Zapata · ejemplo';
    return [nombre, Number(num(v, 6)), unidad, origen];
  });
  return `<!doctype html><html lang="es-BO"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE} td,.eq{overflow-wrap:anywhere} h3{break-after:avoid} .eq{break-inside:avoid}</style></head><body>
    ${encabezado}
    <h2>1. Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}${datosEntrada?.extra ?? ''}
    <h2>2. Método y ecuaciones</h2>${metodo.map(t => '<p class="eq">' + esc(t) + '</p>').join('')}
    <h2>3. Resultados</h2>${croquis}${tablaVial(resultados)}
    <h2>4. Verificaciones</h2>${tablaVial(verificaciones, ['Comprobación', 'Límite', 'Estado'])}
    <p class="${r.cumple ? 'ok' : 'no'}">Veredicto global · ${estado(r.cumple)}</p>
    <h2>5. Observaciones</h2><ul>${[...r.avisos, ...r.notas].map(m => '<li>' + esc(m) + '</li>').join('')}</ul>
    ${firmas}${pie(codigo, meta).replace('</footer>', ' · FRAVA Zapata v' + expo.version + '</footer>')}</body></html>`;
}

const minimo = 'NSR-10 C.10.5.4 y C.7.12.2.1, pp. 155 y 116. Para fy < 420 MPa, ρmín = 0.0020. Para fy ≥ 420 MPa, ρmín = max(0.0014, 0.0018·420/fy). As = max(As requerido, ρmín·b·h), separación ≤ min(3h, 450 mm).';
const metodoArmado = [
  'ACI 318-08, según el texto de NSR-10 Título C. C.9.2.1, p. 133. Envolvente de 1.4D y 1.2D + 1.6L sin peso propio para el diseño estructural.',
  'Cortante a un canto útil de la cara, C.11-3, p. 180. φVc = 0.75·0.17·√f′c·b·d. Punzonamiento a d/2, C.11.11.2.1, pp. 215–217. φVc = 0.75·√f′c·bo·d·min[0.17(1 + 2/β), 0.083(αd/bo + 2), 0.33]. β es la relación entre lados mayor y menor. Resistencias en N con MPa y mm.',
  'Flexión, C.15.4, pp. 300–301 y C.10.2.7. Mu = 0.90·As·fy·(d − a/2), a = As·fy/(0.85·f′c·b).',
  minimo,
];

function filasCorte(nombre, c) {
  return [[nombre + ': Vu', num(c.Vu, 1), 'kN'], [nombre + ': φVc', num(c.phiVc, 1), 'kN']];
}

function filasArmado(nombre, f) {
  return [[nombre + ': momento de diseño', num(f.Mu, 1), 'kN·m'],
    [nombre + ': acero', num(f.As, 0), 'mm²'], [nombre + ': barras', num(f.barras, 0)],
    [nombre + ': separación', num(f.separacion, 0), 'mm']];
}

function comprobarArmado(cortes, flexiones) {
  return [
    ...cortes.map(([nombre, c]) => [nombre, 'Vu ≤ ' + num(c.phiVc, 1) + ' kN · C.11', estado(c.cumple)]),
    ...flexiones.map(([nombre, f]) => [nombre, 'Mu ≤ φMn · C.15.4', estado(f.cumple)]),
  ];
}

module.exports = { documentoZapata, estado, minimo, metodoArmado, filasCorte, filasArmado, comprobarArmado };
