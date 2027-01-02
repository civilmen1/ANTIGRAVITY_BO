const { documentoCanal } = require('./disenoCanal');
const { desarrolloAlcantarilla } = require('./desarrolloCruces');
const { DECISIONES_ALCANTARILLA, TIPOS_CRUCE } = require('../calc/alcantarilla');
const { esc, num, fila, control, deDetalle, codigoDocumento, tablaTrazabilidad } = require('./controlDocumento');

function resultadosAlcantarilla(r, memoria = false) {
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
  ].map(([nombre, valor, unidad]) => [nombre, valor == null ? 'Horizontal' : num(valor, memoria ? (unidad === 'm' ? 3 : unidad === 'H:1V' ? 2 : 4) : 5), valor == null ? '' : unidad]);
}

function memoriaAlcantarillaHtml(r, meta = {}) {
  const titulo = 'Memoria de alcantarilla';
  const codigo = meta.codigo || codigoDocumento('AL', r.entrada ?? {});
  const tabla = (filas) => `<table>${filas.map((datos) => fila(...datos)).join('')}</table>`;
  const lista = (items) => `<ul>${items.map((texto) => `<li>${esc(texto)}</li>`).join('')}</ul>`;
  const e = r.entrada;
  const perdidas = r.ok && control('Pérdidas · Villón p. 166', r.hT2, r.hT1, 'm',
    r.hT2 <= r.hT1 ? 'Cumple' : 'Aviso', false, 3);
  if (r.ok && num(r.hT1) === num(r.hT2) && r.hT1 !== r.hT2) {
    perdidas[1] += ' (' + num(1000 * r.hT2, 2) + ' mm)';
    perdidas[2] += ' (' + num(1000 * r.hT1, 2) + ' mm)';
  }
  return documentoCanal('alcantarilla', r, { titulo, subtitulo: 'Cruce bajo camino · Villón, cap. 9 · criterios USBR', codigo, meta,
    css: `figure{text-align:center} svg{max-width:100%}`,
    avisos: r.avisos,
    valido: r.ok,
    resumen: r.ok ? [5, 18, 7].map(i => resultadosAlcantarilla(r, true)[i]) : [],
    controles: r.ok ? [
      ...Object.entries(r.taludTransicion).filter(([, t]) => t != null).map(([extremo, t]) =>
        deDetalle(control('Talud de ' + extremo + ' · Villón p. 165', t, 4, 'H:1V', t >= 4 ? 'Cumple' : 'Aviso', true))),
      deDetalle(control('Cobertura · USBR p. 160', e.cobertura, e.tipoCruce === 'parcelario' ? 0.60 : 0.90,
      'm', e.cobertura >= (e.tipoCruce === 'parcelario' ? 0.60 : 0.90) ? 'Cumple' : 'Aviso', true)),
      perdidas] : [],
    adicionales: r.ok ? `${tablaTrazabilidad(r.coeficientes.map(c => typeof c.valor === 'number' ? { ...c, valor: Number(c.valor.toFixed(4)) } : c))}
    <h2>Validación</h2><p>Enunciado de la p. 167, con H = 1.00 m supuesto para el caso de referencia y resultados derivados de las ecuaciones.</p>
    <h2>Alcance</h2><p>Dimensionamiento hidráulico de un tubo circular. Muros y dentellones según fig. 9.2, sin cálculo estructural.</p>` : '',
    secciones: r.ok ? `<h2>Datos de entrada</h2>${tabla([
      ['Caudal Q', num(e.Q, 'dato'), 'm³/s'], ['Solera b', num(e.b, 'dato'), 'm'], ['Talud zCanal', num(e.zCanal, 'dato'), 'H:1V'],
      ['Manning del canal', num(e.n, 'dato')], ['Pendiente S', num(e.S, 'dato'), 'm/m'],
      ['Cobertura', num(e.cobertura, 'dato'), 'm'], ['Altura del canal H', num(e.H, 'dato'), 'm'], ['Cota A', num(e.cotaA, 'dato'), 'm'], ['Transición', e.transicion],
      ['Cruce', TIPOS_CRUCE.find(([tipo]) => tipo === e.tipoCruce)[1]], ['Ancho del camino', num(e.anchoCamino, 'dato'), 'm'],
    ])}
    <h2>Método y ecuaciones</h2>
    <p>Se calcula el tirante normal por Manning. Se elige D por la tabla 9.1, con área πD²/4, v = Q/A y hv = v²/(2g).</p>
    <p>La longitud se redondea al múltiplo comercial superior. Se comparan las pérdidas reales de la ec. 9.2 con las supuestas de la ec. 9.1.
    El desarrollo también las expresa en milímetros para distinguir diferencias menores de 0.001 m. El talud longitudinal mínimo es 4H:1V.</p>
    ${desarrolloAlcantarilla(r)}
    <h2>Resultados</h2>${tabla(resultadosAlcantarilla(r, true))}
    <h2>Decisiones sobre la fuente</h2>${lista(DECISIONES_ALCANTARILLA.map(t => t.replace(/(da )(\d+\.\d+)/, (_, prefijo, valor) => prefijo + num(valor))))}` : `<h2>Errores</h2><ul>${r.errores.map(m => '<li>' + esc(m) + '</li>').join('')}</ul>`,
  });
}

module.exports = { memoriaAlcantarillaHtml, resultadosAlcantarilla };
