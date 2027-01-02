const { enCm, num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { vigueta, fabricante, fechasFichas } = require('../calc/catalogoSobopret');
const { seccionNervada } = require('./planoNervada');

function planoVigueta({ d, r }, { seccion, barra, pieza }) {
  const { paso, h, ln } = d;
  const { bw, loseta, tipoVigueta, anchoComplemento, altoComplemento } = r;
  const { base, alma, altura } = vigueta;
  const b = base / 2, a = alma / 2;
  // Espesor gráfico del pie de la T. La ficha solo dimensiona base, alma y altura.
  const pie = 30;
  const centros = tipoVigueta === 'doble' ? [-b, b] : [0];
  const { perfil, corte, mm } = seccionNervada({ ...d, hf: 50, bw }, seccion, (v, eje, k, fondo) => {
    for (const centro of centros) {
      const puntos = [[-b, 0], [b, 0], [b, pie], [a, pie], [a, altura], [-a, altura], [-a, pie], [-b, pie]];
      pieza?.(puntos.map(([x, z]) => [(eje + centro + x) / 1000, (fondo + z) / 1000]), true);
      v.linea(puntos.map(([x, z]) => [(eje + centro + x) * k, (fondo + z) * k]), 'S-CONC');
    }
  }, { s: 'paso', hf: 'carpeta' });
  const x = 1.5 * paso, y = h / 2;
  const vuelo = (centros.length * base - bw) / 2;
  for (let i = 0; i <= 3; i++) {
    const centro = i * paso - x;
    const izq = Math.max(-x, centro - anchoComplemento / 2);
    const der = Math.min(x, centro + anchoComplemento / 2);
    const u = i === 0 ? izq : izq + vuelo, w = i === 3 ? der : der - vuelo;
    const contorno = [[izq, y - 50], [izq, pie - y], [u, pie - y], [u, -y], [w, -y],
      [w, pie - y], [der, pie - y], [der, y - 50], [izq, y - 50]];
    pieza?.(contorno.slice(0, -1).map(([x, z]) => [x / 1000, z / 1000]), false);
    corte.linea(contorno.map(([x, z]) => [x * mm, z * mm]), 'C-ANNO-DIMS');
  }
  barra(corte, [[-x * mm, (y - 25) * mm], [x * mm, (y - 25) * mm]], false);
  const rotulos = ['Vigueta ' + r.serie + ' · ' + tipoVigueta,
    'Complemento: ' + anchoComplemento + ' × ' + altoComplemento + ' mm',
    'Loseta: As ≥ ' + loseta.As.toFixed(0) + ' mm²/m, s ≤ ' + enCm(loseta.sMax) + ' cm',
    'Largo de vigueta: ' + r.largoVigueta.toFixed(2) + ' m'];
  if (r.macizado) rotulos.push('Macizado: ' + r.macizado.toFixed(2) + ' m desde cada apoyo');
  return { titulo: 'LOSA CON VIGUETA PRETENSADA', subtitulo: 'Sección transversal de tres módulos',
    corte, perfil, profundidad: ln, rotulos,
    notas: ['Corte esquemático. Ficha SOBOPRET de ' + fabricante + ', ' + fechasFichas.at(-1) + '.',
      'El fabricante confirma cortante, flecha, contraflecha y apuntalamiento.'] };
}

function materialesViguetaCsv({ d, r, ancho, nervios }) {
  const n = nervios * (r.tipoVigueta === 'doble' ? 2 : 1);
  const area = ancho * d.ln;
  const filas = [
    ['Posicion', 'Cantidad', 'Unidad', 'Longitud_m', 'Peso_kg'],
    // El contrato CSV representa la ausencia de serie con None.
    ['Vigueta ' + (r.serie ?? 'None'), n, 'ud', numeroVisible(r.largoVigueta), (n * r.largoVigueta * vigueta.pesoLineal).toFixed(2)],
    ['Complementos', Math.ceil(r.cantidades.complementos * area - 1e-9), 'ud', '', ''],
    ['Hormigón de carpeta y nervios', numeroVisible(r.cantidades.hormigon * area), 'm3', '', ''],
  ];
  if (r.macizado) {
    const volumen = 2 * r.macizado * ancho * r.altoComplemento / 1000 * r.anchoComplemento / d.paso;
    filas.push(['Hormigón de macizado', numeroVisible(volumen), 'm3', '', '']);
  }
  return filas.map(f => f.join(',')).join('\n') + '\n';
}

module.exports = { planoVigueta, materialesViguetaCsv };
