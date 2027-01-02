const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { mapasColumna } = require('./mapasColumna');
const { diagramaSvg, graficoVerificacion, curvasInteraccion } = require('./diagramaSvg');
const { calcularDiagrama } = require('../calc/diagrama');
const { calcularMadera } = require('../calc/madera');
const { calcularAcero } = require('../calc/compresionAcero');
const { calcularEsbeltez } = require('../calc/esbeltez');

const figura = (titulo, svg, nota) =>
  `<figure><h3>${esc(titulo)}</h3>${svg}<figcaption>${esc(nota)}</figcaption></figure>`;

function curva({ puntos, ejeX, ejeY, punto, marcas = [], fin, barras, bloque, dec = 2 }) {
  const maxX = fin ?? Math.max(...puntos.map(p => p[0]));
  const valores = puntos.map(p => p[1]);
  const max = Math.max(...valores, bloque?.[1] ?? -Infinity);
  const minY = Math.min(0, ...valores), maxY = Math.max(0, max);
  const X = x => 73 + 410 * x / maxX;
  const Y = y => 217 - 172 * (y - minY) / (maxY - minY || 1);
  const texto = (x, y, s, ancla = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${ancla}" font-size="12" fill="#182731">${esc(s)}</text>`;
  const linea = (d, color = '#c5d1cf', ancho = 1) =>
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
  let svg = texto(8, 19, ejeY, 'start') + texto(522, 19, 'Máx. ' + num(max, dec), 'end');
  for (let i = 0; i <= 4; i++) {
    const x = maxX * i / 4, y = minY + (maxY - minY) * i / 4;
    svg += linea(`M73 ${Y(y)}H483 M${X(x)} 45V217`) + texto(65, Y(y) + 4, num(y, dec), 'end')
      + texto(X(x), 235, num(x, 2));
  }
  svg += linea(`M73 45V217 M73 ${Y(0)}H483`, '#182731') + texto(278, 256, ejeX);
  if (bloque) {
    const [a, esfuerzo] = bloque;
    svg += `<rect x="73" y="${Y(esfuerzo)}" width="${X(a)-73}" height="${Y(0)-Y(esfuerzo)}" fill="#b8caca" stroke="#182731"/>`;
  }
  if (barras) {
    for (const [x, y] of puntos) svg += linea(`M${X(x)} ${Y(0)}V${Y(y)}`, '#182731', 4);
  } else {
    svg += linea('M' + puntos.map(([x, y]) => [X(x), Y(y)]).join('L'), '#076958', 2.5);
  }
  for (const [x, y] of marcas) svg += `<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="#B42318" stroke="white"/>`;
  if (punto) {
    const [x, y] = punto;
    svg += `<circle cx="${X(x)}" cy="${Y(y)}" r="5" fill="#182731" stroke="white"/>`
      + texto(270, 281, `● Diseño (${num(x, 2)}, ${num(y, dec)})`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 ${punto ? 295 : 268}">${svg}</svg>`;
}

function resistencia(tipo, d, r) {
  const madera = tipo === 'madera';
  if (!madera && r.Fcr == null) return '<p>Sin curva de resistencia por pared esbelta.</p>';
  const par = s => madera ? [Math.max(s.esbeltezX, s.esbeltezY), s.fcAdmisible]
    : [Math.max(s.esbeltezModificadaX, s.esbeltezModificadaY), s.Fcr];
  const puntos = [par(r)];
  for (let i = 0; i <= 80; i++) {
    const L = madera ? 200 + 11800 * i / 80 : 500 + 19500 * i / 80;
    const k = madera ? L / Math.max(d.Lx, d.Ly) : 1;
    const caso = madera ? calcularMadera({ ...d, Lx: Math.max(200, k * d.Lx), Ly: Math.max(200, k * d.Ly) })
      : calcularAcero({ ...d, L });
    if (caso.ok) puntos.push(par(caso.resultado));
  }
  puntos.sort((a, b) => a[0] - b[0]);
  return figura(madera ? 'Compresión admisible' : 'Pandeo del miembro', curva({ puntos, punto: par(r),
    ejeX: madera ? 'Esbeltez máxima (–)' : 'Esbeltez modificada máxima (–)', ejeY: madera ? 'fc admisible (MPa)' : 'Fcr (MPa)' }),
    'Se mantienen la sección, el material y los apoyos. Lea el esfuerzo en la esbeltez de diseño al variar la longitud.');
}

function amplificacion(d, r) {
  const fin = r.esbelta ? .75 * r.Pc : 1.3 * d.Pu;
  const puntos = [[d.Pu, r.delta]];
  for (let i = 1; i <= (r.esbelta ? 49 : 50); i++) {
    const Pu = fin * i / 50;
    const caso = calcularEsbeltez({ ...d, Pu });
    if (caso.ok) puntos.push([Pu, caso.resultado.delta]);
  }
  puntos.sort((a, b) => a[0] - b[0]);
  return figura('Amplificación frente a carga axial', curva({ puntos, fin, punto: [d.Pu, r.delta],
    ejeX: 'Pu (kN)', ejeY: 'δ (–)', dec: 2 }), 'Geometría, apoyos y momentos fijos. ' +
    (r.esbelta ? 'δ crece sin límite al aproximarse a 0.75·Pc = ' + num(fin, 1) + ' kN. El máximo indicado es el muestreado.'
      : 'En la columna corta no se amplifican los momentos.'));
}

function distribuciones({ grupo, h, c, a, compresion, acero }) {
  const ejeX = 'Profundidad desde la cara comprimida (mm)';
  return figura(grupo + ' · Deformación', curva({ ejeX, ejeY: 'ε (‰)', puntos: [[0, 3], [h, 3 * (c - h) / c]] }),
    'Sección y excentricidad fijas. Compresión positiva y deformación nula en c = ' + num(c, 2) + ' mm.') +
    figura(grupo + ' · Esfuerzos', curva({ ejeX, ejeY: 'Esfuerzo (MPa)', fin: h, puntos: acero, barras: true, bloque: [a, compresion] }),
      'Para el mismo eje neutro, las barras indican el esfuerzo del acero por capa y el sombreado el bloque de hormigón de ' +
      num(compresion, 2) + ' MPa hasta ' + num(a, 2) + ' mm.');
}

function graficasNudo(d, r) {
  const diagrama = calcularDiagrama(d).resultado;
  const { nominal } = curvasInteraccion({ ...diagrama, curva: [...diagrama.curva, ...r.cargas] });
  const marcas = r.cargas.map(p => [p.Mn, p.Pn]);
  const grafico = curva({ puntos: nominal, marcas, ejeX: 'Mn (kN·m)', ejeY: 'Pn (kN)', dec: 1 });
  const flecha = (x,y,dir,nombre,valor) =>
    `<g transform="translate(${x} ${y})"><path d="M0 0h${dir*94}l${-dir*9} -5m${dir*9} 5l${-dir*9} 5" stroke="#076958" stroke-width="3" fill="none"/><text x="${dir*47}" y="-12">${nombre} ${num(valor)}</text></g>`;
  const fuerzas = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 245" font-size="14" text-anchor="middle" fill="#182731">
    <path d="M200 225V194H44V72H200${d.columnaSuperior ? 'V12H340V72' : 'H340'}${d.nVigas === 2 ? 'H496V194H340' : 'V194'}V225Z" fill="#e3eceb" stroke="#536679"/>
    ${flecha(190,104,-1,'Tneg',r.Tneg)}${d.nVigas === 2 ? flecha(450,104,-1,'C = Tpos',r.Tpos) : flecha(190,181,-1,'Tpos',r.Tpos)}
    ${flecha(222,51,1,'Vcol',r.Vcol)}${flecha(317,141,-1,'Vj',r.Vj)}</svg>`;
  return figura('Interacción nominal Mn–Pn', grafico, 'Sección y armado fijos. Los puntos rojos corresponden a los extremos de Pu. ' +
    r.cargas.map(p => p.tramo + ' ('+num(p.Mn)+' / '+num(p.Pu)+')').join(' · ')) +
    figura('Fuerzas del nudo (kN)', fuerzas, 'Vcol se opone a la tracción de la viga. ' +
      (d.nVigas === 1 ? 'Las tracciones son alternativas. Rige el sentido ' + r.sentido + '.' : 'La viga opuesta empuja arriba con una compresión igual a su tracción inferior Tpos.'));
}

function graficasColumna(tipo, caso, perfiles) {
  const { vistaColumna } = require('./planosColumna');
  const { entrada: d, resultado: r } = caso;
  // Los datos de entrada ya incluyen la sección circular armada y los perfiles axiales.
  const conSeccion = (d.armado && d.seccion === 'circular') || d.forma || r.clase;
  const vistas = tipo === 'nudo' ? ['planta', 'seccion', 'perfil', '3d'] : tipo === 'esbeltez' || conSeccion ? ['perfil', '3d'] : ['planta', 'perfil', '3d'];
  const esquema = vistas.map(id => vistaColumna(tipo, caso, id)).filter(Boolean)
    .map(svg => '<figure>' + svg + '</figure>').join('') || '<p>Revise las dimensiones de la obra para generar las vistas.</p>';
  let graficas = '';
  if (tipo === 'nudo') graficas += graficasNudo(d, r);
  else if (d.armado) {
    graficas += figura('Interacción nominal y de diseño', r.curva ? diagramaSvg(r) : graficoVerificacion(d, r),
      'Sección y armado fijos. La curva gruesa incluye el tope axial discontinuo.' +
      (r.biaxial ? ' El rombo es la proyección sobre X. Para ambos momentos use el mapa biaxial.' : ''));
    graficas += perfiles.map(distribuciones).join('');
  } else if (tipo === 'esbeltez') graficas += amplificacion(d, r);
  else if (tipo !== 'transversal') graficas += resistencia(tipo, d, r);
  for (const m of mapasColumna(tipo, caso)) graficas += figura(m.titulo, mapaIsovalores(m), m.nota);
  return '<section class="esquema"><h3>Esquema de diseño</h3>' + esquema +
    '</section><section><h3>Gráficas de diseño</h3>' + graficas + '</section>';
}

module.exports = { graficasColumna };
