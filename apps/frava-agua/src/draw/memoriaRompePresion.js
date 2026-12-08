const { formatoBO: fmt } = require('./perfilAduccion');
const { memoriaObraAgua } = require('./memoriaTanque');

function memoriaRompePresionHtml(r, meta = {}) {
  const e = r.entrada, c = r.citas;
  return memoriaObraAgua(r, meta, [
    ['Retención y geometría', [
      'V = (Q/1000)·(60·t); S = V/H; L = S/B; L₁ = 2L/3; L₂ = L/3.',
      'Con ancho automático B = L₂. Revancha de 0,20 m por analogía con tanques (NB 689, p. 68).',
    ], [
      ['Caudal', fmt(e.Q), 'l/s', c.camara], ['Retención', fmt(e.tiempo), 'min', c.camara],
      ['Volumen', fmt(r.volumen, 3), 'm³', c.camara], ['Altura útil', fmt(r.H), 'm', 'Criterio del proyectista'],
      ['Ancho', fmt(r.B), 'm', 'Geometría'], ['Longitud total', fmt(r.L), 'm', c.camara],
      ['Primera cámara', fmt(r.L1), 'm', c.camara], ['Segunda cámara', fmt(r.L2), 'm', c.camara],
      ['Altura de muros', fmt(r.alturaTotal), 'm', 'NB 689, p. 68 (analogía con tanques)'],
    ]],
    ['Vertedero y desnivel', [
      'Francis: Q = 1,84·B·h^1,5 con Q en m³/s, B en m y cresta sin contracciones laterales.',
      'La ecuación da la carga de referencia sobre la cresta. Verificar sumersión y niveles en operación.',
    ], [
      ['Carga de Francis', fmt(r.cargaFrancis, 4), 'm', c.carga],
      ['Altura de la cresta sobre el fondo', fmt(r.cotaCresta, 4), 'm', c.carga],
      ['Desnivel piezométrico', r.desnivel == null ? 'Por definir en Aducción' : fmt(r.desnivel), 'm', c.presion],
    ]],
  ]);
}

module.exports = { memoriaRompePresionHtml };
