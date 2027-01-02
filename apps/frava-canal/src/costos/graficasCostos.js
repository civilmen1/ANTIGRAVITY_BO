const { esc } = require('../draw/controlDocumento');
const { escenario } = require('./motor');
const { serieSvg } = require('./serieSvg');

// La leyenda admite 20 caracteres: se omite el comienzo común de los nombres.
function nombresLeyenda(alts) {
  const partes = alts.map(a => a.nombre.split(' · '));
  while (alts.length > 1 && partes.every(p => p.length > 1 && p[0] === partes[0][0])) partes.forEach(p => p.shift());
  const nombres = partes.map(p => p.join(' · ').slice(0, 20));
  return new Set(nombres).size === nombres.length ? nombres : nombres.map((x, i) => (i + 1) + ' · ' + x.slice(0, 16));
}

function graficasCostos(d, r, solo) {
  const figuras = [], n = d.periodo, alts = r.alternativas;
  const series = nombresLeyenda(alts).map((nombre, i) => [i, esc(nombre)]);
  const unidad = ' (' + esc(d.precios.moneda) + ')';
  const fila = (etiqueta, valores, i) => ({ ...valores, x: i, etiqueta });
  if (!solo || solo === 'flujo') {
    const datos = Array.from({ length: n + 1 }, (_, k) => fila(String(k), alts.map(a => k ? a.flujo[1].costo : a.inversion), k));
    alts.forEach((a, i) => {
      for (const x of a.flujo.slice(2, -1)) datos[x.anio][i] += x.costo;
    });
    datos.push(fila('R', alts.map(a => -a.residual), n + 1));
    figuras.push({ id: 'flujo', titulo: 'Flujo de costos de la entidad', nota: 'Precios constantes sin descuento. R es el crédito residual en el año ' + n + '.',
      xml: serieSvg({ datos, series, barras: true, ejeX: 'Año', ejeY: 'Costo' + unidad }) });
  }
  if (!solo || solo === 'componentes') {
    const partes = alts.map(a => {
      const vp = a.flujo.map(x => x.factor * x.costo);
      return [a.inversion, vp[1], vp.slice(2, -1).reduce((s, v) => s + v, 0), vp.at(-1)];
    });
    const datos = ['Inversión', 'Mant.', 'Interv.', 'Residual'].map((s, j) => fila(s, partes.map(p => p[j]), j));
    figuras.push({ id: 'componentes', titulo: 'Valor presente por componente',
      nota: 'Tasa fija de ' + d.tasa.toFixed(2) + ' %. El residual se resta de la suma de las demás barras.',
      xml: serieSvg({ datos, series, barras: true, ejeX: 'Componente', ejeY: 'Valor presente' + unidad }) });
  }
  for (const [id, clave, cambios] of [['tasa', 'VP', r.cambios], ['total', 'VPtotal', r.cambiosTotal]]) {
    if (solo && solo !== id) continue;
    // Sin costos del usuario, la memoria no repite la misma curva.
    if (!solo && id === 'total' && !alts.some(a => a.VPusuario > 0)) continue;
    const marcas = [d.tasa, ...cambios.map(c => c.tasa)];
    const lo = r.sensibilidad[0].tasa, hi = r.sensibilidad.at(-1).tasa;
    const tasas = new Set([...marcas, ...Array.from({ length: 41 }, (_, j) => lo + (hi - lo) * j / 40)]);
    const datos = [...tasas].sort((a, b) => a - b).map(x => ({ x, ...escenario(alts, n, x)[clave] }));
    figuras.push({ id, titulo: id === 'tasa' ? 'Valor presente de la entidad' : 'Valor presente con costos del usuario',
      nota: 'Flujos fijos. Tasa adoptada ' + d.tasa.toFixed(2) + ' % en azul.' +
        (cambios.length ? ' Cambios en ocre al ' + cambios.map(c => c.tasa.toFixed(2) + ' %').join(' y ') + '.' : ' Sin cambios de elección.'),
      xml: serieSvg({ datos, series, diseno: d.tasa, marcas, ejeX: 'Tasa real (%)', ejeY: 'Valor presente' + unidad }) });
  }
  return figuras;
}
function vistasCostos(caso) {
  return [['flujo', 'Flujo'], ['componentes', 'Componentes'], ['tasa', 'Tasa'], ['total', 'Con usuario']]
    .map(([id, etiqueta]) => ({ id, etiqueta, generar: () => graficasCostos(caso.entrada, caso.resultado, id)[0] }));
}
module.exports = { graficasCostos, vistasCostos, nombresLeyenda };
