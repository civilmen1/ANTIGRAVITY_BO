const { enCm } = require('../../../frava-canal/src/draw/numero');
const { cuantiaLoseta, filasCuantia } = require('./cuantiasLosa');
const { deDetalle, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { notasNervada } = require('../calc/notas');
const { controlLosa, documentoLosa, estado, zonas, cargasTramo, controlFlexion, cortanteYEspesor, metodoTramo } = require('./documentoLosa');

function resumenNervada(d, r, imprimir = false) {
  const g = r.geometria;
  const limites = [
    ['Ancho mínimo del nervio', 'bw ≥ ', num(g.anchoMinimo, 0), g.cumpleAncho],
    ['Altura total máxima', 'h ≤ ', num(g.alturaMaxima, 0), g.cumpleAltura],
    ['Separación máxima entre nervios', 's ≤ ', num(g.separacionMaxima, 0), g.cumpleSeparacion],
    ['Espesor mínimo de la loseta', 'hf ≥ ', num(g.losetaMinima, 1), g.cumpleLoseta],
  ];
  const controles = limites.map(([nombre, signo, valor, ok], i) => deDetalle(controlLosa(nombre + ' · C.8.13',
    [d.bw, d.h, d.s, d.hf][i], [g.anchoMinimo, g.alturaMaxima, g.separacionMaxima, g.losetaMinima][i], 'mm', ok, signo.includes('≥'), 1, signo + valor + ' mm')));
  const filas = limites.map(([nombre, signo, valor, ok]) => imprimir ? [nombre, valor, 'mm'] :
    [nombre + ' · C.8.13', signo + valor + ' mm · ' + estado(ok)]);
  filas.push(['Separación máxima de viguetas de repartición', num(r.separacionRiostras, 0), 'mm'],
    ['Viguetas de repartición en la luz', num(r.riostras, 0), 'ud'], ...cargasTramo(r),
    ['Carga por nervio wu', num(r.wu, 2), 'kN/m'], ['Ancho efectivo del ala bf', num(r.bf, 0), 'mm']);
  for (const [clave, nombre] of Object.entries(zonas)) {
    const f = r.nervio[clave];
    if (!imprimir && !f) continue;
    filas.push(['Momento ' + nombre + ' por nervio', num(f?.M, 2), 'kN·m']);
    if (clave === 'positivo') {
      filas.push(['Acero requerido positivo', num(f?.AsReq, 0), 'mm²'],
        ['Barras inferiores por nervio', num(f?.barras, 0), 'ud'],
        ['Momento resistente positivo', num(f?.phiMn, 2), 'kN·m']);
    } else {
      const apoyo = clave === 'negativoInterior' ? 'interior' : 'exterior';
      filas.push(['Acero superior en el apoyo ' + apoyo, num(f?.As, 0), 'mm²']);
    }
    if (f) controles.push(controlFlexion(nombre, f, 'kN·m'), ...filasCuantia(nombre, d, r, f));
  }
  cortanteYEspesor(r, filas, controles, d);
  filas.push(['Acero de la loseta', num(r.loseta.As, 0), 'mm²/m'],
    ['Cuantía mínima de la loseta', num(cuantiaLoseta(d, r)), '%'],
    ['Separación máxima del acero de la loseta', enCm(r.loseta.sMax), 'cm']);
  return { filas, controles };
}

function memoriaNervadaHtml(d, r, meta) {
  return documentoLosa('nervada', d, r, meta, resumenNervada(d, r, true), [
    notasNervada[0],
    'C.8.13.2–6, pp. 130–132. Nervio rectangular con bw ≥ 100 mm, h ≤ 5bw y s ≤ min(2.5h, 1200 mm). La separación libre de viguetas transversales no supera min(10h, 4000 mm).',
    d.aligeramiento === 'permanente' ?
      'C.8.13.5.2. Se supone aplicable la reducción a 40 mm. hf ≥ max(40 mm, (s − bw)/20).' :
      'C.8.13.6. hf ≥ max(50 mm, (s − bw)/12). Se informa el mínimo de la loseta. Revisar por separado la flexión transversal y las cargas concentradas.',
    'Peso propio = γ·[hf + bw·(h − hf)/s]/1000 + peso del aligeramiento. Por nervio, wu = qu·s/1000.',
    ...metodoTramo(d),
    'C.8.12.2. Para momento positivo, bf = min(s, 1000·ln/4, bw + 16hf). Si a > hf se suman las contribuciones del alma y las alas. En los apoyos se usa el alma rectangular.',
    'C.10.5. As mínimo = max(0.25√f’c, 1.4)·b·d/fy, limitado a 4As requerido/3. Se toma b = bw, salvo en el acero superior del voladizo, con b = min(2bw, bf).',
    'C.7.13.2.1, p. 119. Mantener al menos una barra inferior continua y anclada. C.8.13.8. Se aumenta Vc del alma en 10 %.',
    'K = 16, 18.5, 21 u 8 para tramo simple, extremo, interior o voladizo, respectivamente. Para el acero transversal de la loseta se usa hf en C.7.12.',
  ]);
}

module.exports = { resumenNervada, memoriaNervadaHtml };
