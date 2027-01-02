const { formatoBO: fmt } = require('./perfilAduccion');
const { memoriaObraAgua } = require('./memoriaTanque');

function memoriaRompePresionHtml(r, meta = {}) {
  const c = r.citas;
  return memoriaObraAgua(r, meta, [
    ['Retención y geometría', [
      'V = (Q/1000)·(60·t); Superficie de retención Sr = V/H. L = máx(1.80; Sr/B). L₁ = 2L/3. L₂ = L/3.',
      'Con ancho automático B = L₂. Revancha de 0,20 m por analogía con tanques (NB 689, p. 68).',
    ], [
      ['Volumen', fmt(r.volumen, 3), 'm³', c.camara],
      ['Longitud total', fmt(r.L), 'm', c.camara],
      ['Primera cámara', fmt(r.L1), 'm', c.camara], ['Segunda cámara', fmt(r.L2), 'm', c.camara],
      ['Altura de muros', fmt(r.alturaTotal), 'm', 'NB 689, p. 68 (analogía con tanques)'],
    ]],
    ['Vertedero y desnivel', [
      'Francis: Q = 1,84·B·h^1,5 con Q en m³/s, B en m y cresta sin contracciones laterales.',
      'La ecuación da la carga de referencia sobre la cresta. Verificar sumersión y niveles en operación.',
    ], [
      ['Carga de Francis', fmt(r.cargaFrancis, 4), 'm', c.carga],
      ['Altura de la cresta sobre el fondo', fmt(r.cotaCresta, 4), 'm', c.carga],
    ]],
  ]);
}

module.exports = { memoriaRompePresionHtml };
