const { desarrolloCanal } = require('./desarrolloFlujo');
/* Memoria de cálculo A4 (HTML para expo-print). */
const { vista3dCanal, figuraIsometrica } = require('./vista3d');
const { REVESTIMIENTOS, SUELOS } = require('../calc/revestimientos');
const { svgSeccion, NOMBRES_SECCION, nombreCanal } = require('./seccion');

const {
  esc, num, fila, documentoHtml, control, codigoDocumento, tablaTrazabilidad, seccionValidacion,
} = require('./controlDocumento');

function memoriaHtml(r, meta = {}) {
  const e = r.entrada;
  const esTierra = e.revestimiento === 'tierra';
  const parabolica = r.seccion === 'parabolica';
  const circular = r.seccion === 'circular';
  const suelo = SUELOS[r.suelo];
  const codigo = meta.codigo || codigoDocumento('CAN', e);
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
      triangular: e.z === 1 ? 'z = 1' : `z = ${num(e.z, 2)} (talud de entrada, óptimo teórico z = 1)`,
    };
    relacion = `${relaciones[r.seccion]}. Fuente: geometría de máxima eficiencia hidráulica, Chow (1959).`;
  }
  const formulas = circular
    ? 'θ = 2 arccos(1 − 2y/D), A = D²(θ − sen θ)/8, P = Dθ/2'
    : parabolica
      ? 'x² = 2p·y, X = √(2p·y), T = 2X, A = (2/3)·T·y, P = X·√(1 + X²/p²) + p·asinh(X/p), Dₕ = A/T = (2/3)·y'
      : 'A = y(b + z·y), P = b + 2y√(1+z²)';
  const blTexto = e.criterioBL === 'practico'
    ? `Criterio práctico: BL = máx(0.15 m; y/3) = ${num(r.BLpractico)} m.`
    : `USBR (bordo de terraplén): BL = √(C·y) en pies, con C = ${num(r.C_usbr, 2)} interpolado entre 1.5 (Q ≤ 20 pie³/s) y 2.5 (Q ≥ 3000 pie³/s) → ${num(r.BLusbr)} m. Criterio conservador para canales revestidos.`;

  const rev = r.revestimiento;
  const referencia = suelo && rev !== REVESTIMIENTOS.tierra ? suelo : rev;
  const items = [
    { dato: 'n de Manning utilizado', valor: num(e.n),
      fuente: e.n === referencia.n ? referencia.fuente : 'Valor introducido por el usuario',
      estado: e.n === referencia.n ? (referencia.estadoN ?? referencia.estado) : 'SELECCIONADO' },
    { dato: 'Velocidad máxima vMax', valor: num(rev.vMax, 2), unidad: 'm/s',
      fuente: referencia.fuenteVMax ?? referencia.fuente, estado: referencia.estado },
    { dato: 'Velocidad mínima vMin', valor: num(rev.vMin, 2), unidad: 'm/s',
      fuente: 'Criterio de práctica usual (evita sedimentación)', estado: 'SELECCIONADO' },
    { dato: 'Bordo libre adoptado', valor: num(r.BL), unidad: 'm',
      fuente: circular ? 'BL = D − y' : blTexto, estado: 'DERIVADO' },
  ];
  if (!circular && !parabolica && r.seccion !== 'rectangular') {
    items.push({ dato: 'Talud z (H:V)', valor: num(e.z, 2),
      fuente: 'Dato de entrada', estado: 'SELECCIONADO' });
  }
  if (suelo) {
    items.push({ dato: 'Talud mínimo recomendado', valor: num(suelo.zMin, 2),
      fuente: suelo.fuenteTalud, estado: suelo.estadoTalud });
  }
  if (!circular && e.criterioBL !== 'practico') {
    items.push({ dato: 'Coeficiente C de bordo libre', valor: num(r.C_usbr, 2),
      fuente: 'USBR (Linings for Irrigation Canals)', estado: 'DERIVADO' });
  }
  for (const v of r.verificaciones.filter(({ id }) => id === 'fr' || id === 'llenado')) {
    items.push({ dato: 'Límite de verificación', valor: v.texto,
      fuente: 'Criterio de práctica usual', estado: 'SELECCIONADO' });
  }

  return documentoHtml({ titulo: 'Memoria de cálculo',
    subtitulo: `Canal de riego ${nombreCanal(r.seccion)} · flujo uniforme`, codigo, meta,
    css: `.fig{height:230px;border:1px solid #C5D1CF;margin-top:6px}`,
    avisos: r.avisos,
    resumen: [['Tirante', num(r.y), 'm'], ['Altura total', num(r.H), 'm'], ['Velocidad', num(r.V), 'm/s'], ['Bordo libre', num(r.BL), 'm']],
    controles: r.verificaciones.map(v => {
      const limites = { vmax: rev.vMax, vmin: rev.vMin, fr: 0.8, llenado: 0.75, talud: suelo?.zMin, espejo: r.Hdiseno };
      const [criterio, ...fuente] = v.texto.split(' (');
      const nombre = { vmax: 'Velocidad máxima', vmin: 'Velocidad mínima' }[v.id] || criterio.split(/ [≤≥<]/)[0];
      const cita = fuente.length ? ' · ' + fuente.join(' (').slice(0, -1) : '';
      return control(nombre + cita, v.valor ?? r.y + r.BL, limites[v.id],
        v.id.startsWith('v') ? 'm/s' : v.id === 'espejo' ? 'm' : '', v.ok, ['vmin', 'talud'].includes(v.id), 2,
        v.id === 'espejo' ? '≤ ' + num(r.Hdiseno) + ' m' : criterio.replace(/^.*?([≤≥<])/, '$1'));
    }),
    adicionales: `${tablaTrazabilidad(items)}
  ${seccionValidacion('CAN')}
  <h2>Alcance y limitaciones</h2>
  <div>Cálculo de flujo uniforme en tramo prismático. No incluye curvas de remanso, transiciones, caídas, obras de toma ni socavación, que requieren su propio análisis. Los valores de n, velocidades admisibles y bordo libre deben ajustarse al material real y a la norma o términos de referencia aplicables. Esta memoria es referencial y no reemplaza la revisión y firma de un ingeniero civil habilitado.</div>
  <div>Referencias: Chow, V. T. (1959) <i>Open-Channel Hydraulics</i>; U.S. Bureau of Reclamation (1963) <i>Linings for Irrigation Canals</i>.</div>`,
    secciones: `<div>Lámina: CR-01</div>

  <h2>Datos de entrada</h2>
  <table>
    ${fila('Sección', NOMBRES_SECCION[r.seccion])}
    ${fila('Criterio de diseño', r.criterio)}
    ${fila('Caudal de diseño Q', num(e.Q), 'm³/s')}
    ${fila('Pendiente longitudinal S', num(e.S, 4), 'm/m')}
    ${r.Tdiseno != null ? fila('Espejo de diseño', num(r.Tdiseno), 'm') : ''}
    ${r.Hdiseno != null ? fila('Altura de diseño', num(r.Hdiseno), 'm') : ''}
    ${fila('Material', r.revestimiento.nombre)}
    ${fila('n de Manning utilizado', num(e.n))}
    ${fila('Velocidad máxima adoptada', num(r.revestimiento.vMax, 2), 'm/s')}
    ${suelo ? fila('Tipo de suelo', suelo.nombre)
      + fila('n de referencia del suelo', num(suelo.n))
      + fila('Velocidad máxima de referencia del suelo', num(suelo.vMax, 2), 'm/s')
      + fila('Fuente de los valores de referencia del suelo', suelo.fuente)
      + fila(`Talud mínimo recomendado (${suelo.estadoTalud}) · ${suelo.fuenteTalud}`, num(suelo.zMin, 2)) : ''}
    ${fila('Talud z (H:V)', circular || parabolica || r.seccion === 'rectangular' ? '—' : num(e.z, 2))}
    ${circular ? fila('Diámetro D', num(r.diametro), 'm')
      : parabolica ? fila('Parámetro p', num(r.p), 'm')
        : fila('Ancho de fondo b', r.b > 0 ? num(r.b) : '—', r.b > 0 ? 'm' : '')}
    ${esTierra ? fila('Espesor de revestimiento e', 'sin revestimiento')
      : e.revestimiento === 'geomembrana' ? fila('Espesor de geomembrana', num(e.espesor * 1000, 1), 'mm')
        : fila('Espesor de revestimiento e', num(e.espesor * 100, 1), 'cm')}
    ${fila('Longitud del tramo (para cómputos)', num(e.longitud), 'm')}
  </table>

  <p>Valores de referencia del material (n = ${num(r.revestimiento.n)}, vMax = ${num(r.revestimiento.vMax, 2)} m/s).
  ${suelo && r.revestimiento.n === suelo.n && r.revestimiento.vMax === suelo.vMax
    ? esc(suelo.fuente) : esc(r.revestimiento.fuente)}
  ${r.revestimiento.estado === 'SELECCIONADO'
    ? 'Valor adoptado: verificar con ficha técnica del fabricante o especificación del proyecto.' : ''}</p>
  <h2>Método y ecuaciones</h2>
  <div>${esc(relacion)}</div>
  <div>Flujo uniforme con la ecuación de Manning; el tirante normal se obtiene por bisección:</div>
  <div class="eq">Q = (1/n) · A · R<sup>2/3</sup> · S<sup>1/2</sup> &nbsp;&nbsp; ${formulas} &nbsp;&nbsp; R = A/P</div>
  <div>Tirante crítico: Q²·T / (g·A³) = 1. Número de Froude: Fr = V / √(g·A/T).</div>
  <div>${circular ? 'Altura total H = D. Bordo libre BL = D − y.'
    : `Bordo libre: ${blTexto} Altura total H = y + BL redondeada hacia arriba a 5 cm.`}</div>

  ${desarrolloCanal(r)}
  <h2>Resultados</h2>
  <table>
    ${fila('Tirante normal y', num(r.y), 'm')}
    ${fila('Tirante crítico yc', r.yc == null ? '—' : num(r.yc), r.yc == null ? '' : 'm')}
    ${fila('Área hidráulica A', num(r.A), 'm²')}
    ${fila('Perímetro mojado P', num(r.P), 'm')}
    ${fila('Radio hidráulico R', num(r.R), 'm')}
    ${fila('Espejo de agua T', num(r.T), 'm')}
    ${fila('Velocidad media V', num(r.V), 'm/s')}
    ${fila('Número de Froude', num(r.Fr, 2), r.regimen)}
    ${fila('Energía específica E', num(r.E), 'm')}
    ${fila('Bordo libre adoptado BL', num(r.BL), 'm')}
    ${fila('Altura total del canal H', num(r.H), 'm')}
    ${circular ? '' : fila('Ancho en coronación', num(r.Tcorona), 'm')}
  </table>
  <div class="fig">${svgSeccion(r, { ancho: 520, alto: 230 })}</div>

  ${figuraIsometrica(vista3dCanal(r))}

  <h3>Cómputos aproximados</h3>
  ${parabolica ? '<div>Excavación aproximada por el área exterior (2/3)·T′·(H + e), con T′ = 2√(2(p + e)(H + e)). Para la geomembrana se toma e = 0 en la excavación.</div>' : ''}
  <table>
    ${esTierra ? '' : fila('Revestimiento por metro lineal', num(r.cantidadRevestimientoPorM), `${r.unidadRevestimiento}/m`)
      + fila(`Revestimiento en ${num(e.longitud, 1)} m`, num(r.cantidadRevestimiento, 2), r.unidadRevestimiento)}
    ${fila('Excavación por metro lineal (sección teórica)', num(r.excavacionPorM), 'm³/m')}
    ${fila(`Excavación en ${num(e.longitud, 1)} m`, num(r.excavacionTotal, 2), 'm³')}
  </table>
  <div style="margin-top:4px;font-size:9pt">Los límites de velocidad y de Froude son criterios de práctica usuales; contrástelos con los términos de referencia del proyecto.</div>`,
  });
}

module.exports = { memoriaHtml };
