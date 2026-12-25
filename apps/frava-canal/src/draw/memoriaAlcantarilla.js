const { DECISIONES_ALCANTARILLA, TIPOS_CRUCE } = require('../calc/alcantarilla');
const { vista3dAlcantarilla, figuraIsometrica } = require('./vista3d');
const { esc, num, fila, documentoHtml, control, deDetalle, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

function resultadosAlcantarilla(r) {
  return [
    ['Tirante normal y', r.y, 'm'], ['Velocidad del canal', r.vCanal, 'm/s'], ['Espejo T', r.T, 'm'],
    ['Bordo libre BL', r.BL, 'm'], ['Altura del canal H', r.H, 'm'],
    [`Diámetro D (${r.pulgadas}″)`, r.D, 'm'], ['Área del tubo', r.area, 'm²'],
    ['Velocidad del tubo v', r.v, 'm/s'], ['Carga de velocidad hv', r.hv, 'm'],
    ...['A', 'B', 'C', 'D', 'E', 'F'].map((letra) => [`Cota ${letra}`, r[`cota${letra}`], 'm']),
    ['NAEA', r.NAEA, 'm'], ['NASA', r.NASA, 'm'],
    ['L sin redondear', r.LsinRedondear, 'm'], ['Longitud L', r.L, 'm'], ['Caída ΔZ', r.deltaZ, 'm'],
    ['Pendiente de energía SE', r.SE, 'm/m'], ['Fricción hfE', r.hfE, 'm'],
    ['Pérdidas supuestas hT1', r.hT1, 'm'], ['Pérdidas reales hT2', r.hT2, 'm'],
    ['Transición de entrada L1', r.L1, 'm'], ['Transición de salida L2', r.L2, 'm'],
    ['Longitud de Hinds', r.LHinds, 'm'],
    ['Talud de entrada', r.taludTransicion.entrada, 'H:1V'], ['Talud de salida', r.taludTransicion.salida, 'H:1V'],
    ...r.muros.map(({ nombre, altura }) => [`Altura del muro · ${nombre}`, altura, 'm']),
    ['Espesor de corona', r.muros[0].espesor, 'm'],
    ['Profundidad del dentellón', r.muros[0].dentellon.profundidad, 'm'],
    ['Ancho del dentellón', r.muros[0].dentellon.ancho, 'm'],
  ].map(([nombre, valor, unidad]) => [nombre, valor == null ? 'Horizontal' : num(valor, 5), valor == null ? '' : unidad]);
}

function memoriaAlcantarillaHtml(r, meta = {}) {
  const titulo = 'Memoria de alcantarilla';
  const codigo = meta.codigo || codigoDocumento('AL', r.entrada ?? {});
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const e = r.entrada;
  return documentoHtml({ titulo, subtitulo: 'Cruce bajo camino · Villón, cap. 9 · criterios USBR', codigo, meta,
    css: `figure{text-align:center} svg{max-width:100%}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [5, 18, 7].map(i => resultadosAlcantarilla(r)[i]) : [],
    controles: r.ok ? [deDetalle(control('Cobertura · USBR p. 160', e.cobertura, e.tipoCruce === 'parcelario' ? 0.60 : 0.90,
      'm', e.cobertura >= (e.tipoCruce === 'parcelario' ? 0.60 : 0.90) ? 'Cumple' : 'Aviso', true)),
      control('Pérdidas · Villón p. 166', r.hT2, r.hT1, 'm', r.hT2 <= r.hT1 ? 'Cumple' : 'Aviso', false, 5)] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(r.coeficientes)}
    <h2>Validación</h2><p>Enunciado de la p. 167, con H = 1.00 m supuesto para el caso de referencia y resultados derivados de las ecuaciones.</p>
    <h2>Alcance</h2><p>Dimensionamiento hidráulico de un tubo circular. Muros y dentellones según fig. 9.2, sin cálculo estructural.</p>` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>${tabla([
      ['Caudal Q', num(e.Q), 'm³/s'], ['Solera b', num(e.b), 'm'], ['Talud zCanal', num(e.zCanal), 'H:1V'],
      ['Manning del canal', num(e.n, 5)], ['Pendiente S', num(e.S, 6), 'm/m'],
      ['Altura del canal H', num(e.H), 'm'], ['Cota A', num(e.cotaA), 'm'], ['Transición', e.transicion],
      ['Cruce', TIPOS_CRUCE.find(([tipo]) => tipo === e.tipoCruce)[1]], ['Ancho del camino', num(e.anchoCamino), 'm'],
    ])}
    <h2>Método y ecuaciones</h2>
    <p>Se calcula el tirante normal por Manning. Se elige D por la tabla 9.1, con área πD²/4, v = Q/A y hv = v²/(2g).</p>
    <p>NAEA = Cota A + y. B = NAEA − 1.5hv − D, F = B + D + cobertura y E = A + H.
    L se obtiene de 2·zCamino·(F − E) + ancho del camino y se redondea al múltiplo comercial superior. C = B − L·So.</p>
    <p>SE = (v·nTubo/(D/4)^(2/3))², hfE = L·SE y hT1 = 1.5hv + hfE (Ec. 9.1). NASA = NAEA − hT1 y Cota D = NASA − y.</p>
    <p>L1 = máx(3D, 1.524 m), L2 = máx(4D, 1.524 m) y longitud de Hinds = (T − D)/(2 tan 22.5°).
    Los taludes longitudinales se verifican respecto a 4H:1V.</p>
    <p>Ec. 9.2: hT2 = Q²·[0.0828·(1 + Ke)/D⁴ + 10.2907·nTubo²·L/D^(16/3)]. Se verifica hT2 ≤ hT1.</p>
    <h2>Resultados</h2>${tabla(resultadosAlcantarilla(r))}${figuraIsometrica(vista3dAlcantarilla(r))}
    <h2>Decisiones sobre la fuente</h2>${lista(DECISIONES_ALCANTARILLA)}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaAlcantarillaHtml, resultadosAlcantarilla };
