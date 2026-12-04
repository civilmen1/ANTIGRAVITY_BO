/* Memoria de cálculo A4 (HTML para expo-print). */
const { SUELOS } = require('../calc/revestimientos');
const { svgSeccion, NOMBRES_SECCION, nombreCanal } = require('./seccion');

const f = (x, d = 3) => Number(x).toFixed(d);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function memoriaHtml(r, meta = {}) {
  const e = r.entrada;
  const esTierra = e.revestimiento === 'tierra';
  const parabolica = r.seccion === 'parabolica';
  const circular = r.seccion === 'circular';
  const suelo = SUELOS[r.suelo];
  const fecha = meta.fecha || new Date().toLocaleDateString('es-BO');
  const codigo = meta.codigo || `FC-${Date.now().toString(36).toUpperCase()}`;
  const fila = (a, b, c = '') => `<tr><td>${a}</td><td class="n">${b}</td><td class="u">${c}</td></tr>`;
  const ver = r.verificaciones.map((v) => `<tr><td>${esc(v.texto)}</td><td class="n">${f(v.valor, 2)}</td><td class="${v.ok ? 'ok' : 'no'}">${v.ok ? 'CUMPLE' : 'NO CUMPLE'}</td></tr>`).join('');
  let relacion = 'Dimensiones de entrada fijadas por el usuario.';
  if (circular) {
    relacion = 'y/D ≤ 0.75 (criterio adoptado de llenado).';
  } else if (e.modo === 'infiltracion') {
    relacion = r.seccion === 'triangular'
      ? 'Talud z de entrada. Para la sección trapezoidal de mínima infiltración, b = 4y(√(1+z²) − z), según Villón Béjar, Hidráulica de canales.'
      : 'b = 4y(√(1+z²) − z), según Villón Béjar, Hidráulica de canales.';
  } else if (parabolica && e.modo === 'eficiente') {
    relacion = 'SELECCIONADO · p = y antes de redondear p hacia arriba a 0.05 m. Chow (1959), tabla 7-2, deriva esta proporción con un perímetro aproximado. Se recalcula y por Manning con el perímetro exacto.';
  } else if (e.modo === 'eficiente') {
    const relaciones = {
      trapezoidal: 'b = 2y(√(1+z²) − z)',
      rectangular: 'b = 2y',
      triangular: e.z === 1 ? 'z = 1' : `z = ${f(e.z, 2)} (talud de entrada, óptimo teórico z = 1)`,
    };
    relacion = `${relaciones[r.seccion]}. Fuente: geometría de máxima eficiencia hidráulica, Chow (1959).`;
  }
  const formulas = circular
    ? 'θ = 2 arccos(1 − 2y/D), A = D²(θ − sen θ)/8, P = Dθ/2'
    : parabolica
      ? 'x² = 2p·y, X = √(2p·y), T = 2X, A = (2/3)·T·y, P = X·√(1 + X²/p²) + p·asinh(X/p), Dₕ = A/T = (2/3)·y'
      : 'A = y(b + z·y), P = b + 2y√(1+z²)';
  const blTexto = e.criterioBL === 'practico'
    ? `Criterio práctico: BL = máx(0.15 m; y/3) = ${f(r.BLpractico)} m.`
    : `USBR (bordo de terraplén): BL = √(C·y) en pies, con C = ${f(r.C_usbr, 2)} interpolado entre 1.5 (Q ≤ 20 pie³/s) y 2.5 (Q ≥ 3000 pie³/s) → ${f(r.BLusbr)} m. Criterio conservador para canales revestidos.`;

  return `<!doctype html><html><head><meta charset="utf-8"><style>
  @page{size:A4;margin:16mm 15mm}
  body{font-family:'Helvetica Neue',Arial,sans-serif;color:#14130F;font-size:10.5pt;line-height:1.38}
  h1{font-family:'Archivo Black',Arial Black,sans-serif;font-size:20pt;letter-spacing:-.5px;margin:0}
  h2{font-size:11pt;text-transform:uppercase;letter-spacing:.6px;border-bottom:2px solid #14130F;padding-bottom:2px;margin:18px 0 6px}
  .top{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:6px solid #14130F;padding-bottom:6px}
  .marca{background:#14130F;color:#F4F1E8;padding:6px 10px;font-weight:900;font-size:14pt;letter-spacing:1px}
  table{width:100%;border-collapse:collapse}
  td{padding:3px 4px;border-bottom:1px solid #D9D4C7}
  td.n{text-align:right;font-family:'Courier New',monospace;font-weight:700;width:28%}
  td.u{width:14%;color:#555}
  .ok{color:#0B6B3A;font-weight:700}.no{color:#B3261E;font-weight:700}
  .eq{font-family:'Courier New',monospace;background:#F4F1E8;padding:6px 8px;margin:4px 0;border-left:3px solid #14130F}
  .fig{height:230px;border:1px solid #D9D4C7;margin-top:6px}
  .meta td{border:none;padding:1px 4px}
  .pie{margin-top:18px;font-size:8.5pt;color:#555;border-top:1px solid #D9D4C7;padding-top:6px}
  </style></head><body>
  <div class="top"><div><h1>Memoria de cálculo</h1><div>Canal de riego ${nombreCanal(r.seccion)} · flujo uniforme</div></div><div class="marca">FRAVA</div></div>
  <table class="meta" style="margin-top:8px">
    <tr><td>Proyecto:</td><td><b>${esc(meta.proyecto || 'Canal de riego')}</b></td><td>Código:</td><td>${esc(codigo)}</td></tr>
    <tr><td>Solicitante:</td><td>${esc(meta.usuario || '')}</td><td>Fecha:</td><td>${esc(fecha)}</td></tr>
    <tr><td>Ubicación:</td><td>${esc(meta.ubicacion || '')}</td><td>Lámina:</td><td>CR-01</td></tr>
  </table>

  <h2>1. Datos de diseño</h2>
  <table>
    ${fila('Sección', NOMBRES_SECCION[r.seccion])}
    ${fila('Criterio de diseño', esc(r.criterio))}
    ${fila('Caudal de diseño Q', f(e.Q), 'm³/s')}
    ${fila('Pendiente longitudinal S', f(e.S, 5), 'm/m')}
    ${fila('Material', esc(r.revestimiento.nombre))}
    ${fila('n de Manning utilizado', f(e.n))}
    ${fila('Velocidad máxima adoptada', f(r.revestimiento.vMax, 2), 'm/s')}
    ${suelo ? fila('Tipo de suelo', esc(suelo.nombre))
      + fila('n de referencia del suelo', f(suelo.n))
      + fila('Velocidad máxima de referencia del suelo', f(suelo.vMax, 2), 'm/s')
      + fila('Fuente de los valores de referencia del suelo', esc(suelo.fuente))
      + fila(`Talud mínimo recomendado (${suelo.estadoTalud}) · ${esc(suelo.fuenteTalud)}`, f(suelo.zMin, 2)) : ''}
    ${fila('Talud z (H:V)', circular || parabolica || r.seccion === 'rectangular' ? '—' : f(e.z, 2))}
    ${circular ? fila('Diámetro D', f(r.diametro, 2), 'm')
      : parabolica ? fila('Parámetro p', f(r.p, 2), 'm')
        : fila('Ancho de fondo b', r.b > 0 ? f(r.b, 2) : '—', r.b > 0 ? 'm' : '')}
    ${esTierra ? fila('Espesor de revestimiento e', 'sin revestimiento')
      : e.revestimiento === 'geomembrana' ? fila('Espesor de geomembrana', f(e.espesor * 1000, 1), 'mm')
        : fila('Espesor de revestimiento e', f(e.espesor * 100, 1), 'cm')}
    ${fila('Longitud del tramo (para cómputos)', f(e.longitud, 1), 'm')}
  </table>

  <p>Valores de referencia del material (n = ${f(r.revestimiento.n)}, vMax = ${f(r.revestimiento.vMax, 2)} m/s).
  ${suelo && r.revestimiento.n === suelo.n && r.revestimiento.vMax === suelo.vMax
    ? esc(suelo.fuente) : esc(r.revestimiento.fuente)}
  ${r.revestimiento.estado === 'SELECCIONADO'
    ? 'Valor adoptado: verificar con ficha técnica del fabricante o especificación del proyecto.' : ''}</p>
  <h2>2. Método</h2>
  <div>${esc(relacion)}</div>
  <div>Flujo uniforme con la ecuación de Manning; el tirante normal se obtiene por bisección:</div>
  <div class="eq">Q = (1/n) · A · R<sup>2/3</sup> · S<sup>1/2</sup> &nbsp;&nbsp; ${formulas} &nbsp;&nbsp; R = A/P</div>
  <div>Tirante crítico: Q²·T / (g·A³) = 1. Número de Froude: Fr = V / √(g·A/T).</div>
  <div>${circular ? 'Altura total H = D. Bordo libre BL = D − y.'
    : `Bordo libre: ${blTexto} Altura total H = y + BL redondeada hacia arriba a 5 cm.`}</div>

  <h2>3. Resultados</h2>
  <table>
    ${fila('Tirante normal y', f(r.y), 'm')}
    ${fila('Tirante crítico yc', r.yc == null ? '—' : f(r.yc), r.yc == null ? '' : 'm')}
    ${fila('Área hidráulica A', f(r.A), 'm²')}
    ${fila('Perímetro mojado P', f(r.P), 'm')}
    ${fila('Radio hidráulico R', f(r.R), 'm')}
    ${fila('Espejo de agua T', f(r.T), 'm')}
    ${fila('Velocidad media V', f(r.V), 'm/s')}
    ${fila('Número de Froude', f(r.Fr, 2), r.regimen)}
    ${fila('Energía específica E', f(r.E), 'm')}
    ${fila('Bordo libre adoptado BL', f(r.BL, 2), 'm')}
    ${fila('Altura total del canal H', f(r.H, 2), 'm')}
    ${circular ? '' : fila('Ancho en coronación', f(r.Tcorona, 2), 'm')}
  </table>
  <div class="fig">${svgSeccion(r, { ancho: 520, alto: 230 })}</div>

  <h2>4. Verificaciones</h2>
  <table>${ver}</table>
  <div style="margin-top:4px;font-size:9pt">Los límites de velocidad y de Froude son criterios de práctica usuales; contrástelos con los términos de referencia del proyecto.</div>

  <h2>5. Cómputos aproximados</h2>
  ${parabolica ? '<div>Excavación aproximada por el área exterior (2/3)·T′·(H + e), con T′ = 2√(2(p + e)(H + e)). Para la geomembrana se toma e = 0 en la excavación.</div>' : ''}
  <table>
    ${esTierra ? '' : fila('Revestimiento por metro lineal', f(r.cantidadRevestimientoPorM), `${r.unidadRevestimiento}/m`)
      + fila(`Revestimiento en ${f(e.longitud, 0)} m`, f(r.cantidadRevestimiento, 2), r.unidadRevestimiento)}
    ${fila('Excavación por metro lineal (sección teórica)', f(r.excavacionPorM), 'm³/m')}
    ${fila(`Excavación en ${f(e.longitud, 0)} m`, f(r.excavacionTotal, 2), 'm³')}
  </table>

  <h2>6. Alcance y limitaciones</h2>
  <div>Cálculo de flujo uniforme en tramo prismático. No incluye curvas de remanso, transiciones, caídas, obras de toma ni socavación, que requieren su propio análisis. Los valores de n, velocidades admisibles y bordo libre deben ajustarse al material real y a la norma o términos de referencia aplicables. Esta memoria es referencial y no reemplaza la revisión y firma de un ingeniero civil habilitado.</div>
  <div class="pie">Referencias: Chow, V. T. (1959) <i>Open-Channel Hydraulics</i>; U.S. Bureau of Reclamation (1963) <i>Linings for Irrigation Canals</i>. Generado con FRAVA Canal · app 01 de 10 · ${esc(codigo)}</div>
  </body></html>`;
}

module.exports = { memoriaHtml };
