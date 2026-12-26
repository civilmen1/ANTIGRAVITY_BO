const { formatoBO, progresiva, marcas } = require('./perfilAduccion');
const { ESCALAS, ZONA, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { esc } = require('../../../frava-canal/src/draw/controlDocumento');

const IZQUIERDA = ZONA.x + 48;
const DERECHA = ZONA.x + ZONA.w - 6;
const ANCHO = DERECHA - IZQUIERDA;
const TECHO = 34;
const BASE = 194;
const ALTO_COTAS = BASE - TECHO - 2;

function particionarPerfil(desde, hasta, { escalaH, altoCotas = ALTO_COTAS }, datos, limitar = (_, fin) => fin) {
  const longitud = hasta - desde;
  if (!(longitud > 0)) return [];
  const horizontal = escalaH ?? elegirEscala(Math.max(1000, longitud * 1000 / (8 * ANCHO)));
  if (!ESCALAS.includes(horizontal) || horizontal < 1000) throw new RangeError('Escala horizontal inválida');
  const maximo = ANCHO * horizontal / 1000;

  const hojas = [];
  for (let a = desde; a < hasta;) {
    // Repartir el final entre las dos últimas hojas si queda una fracción corta.
    const resto = hasta - a;
    const limite = resto > maximo && resto < 1.7 * maximo ? a + resto / 2 : a + maximo;
    const b = limitar(a, Math.min(hasta, limite));
    hojas.push({ numero: hojas.length + 1, desde: a, hasta: b, longitud: b - a, ...datos(a, b) });
    a = b;
  }
  const necesaria = Math.max(...hojas.map(({ min, max }) => (max - min) * 1000 / altoCotas));
  const escalaV = elegirEscala(Math.max(necesaria, horizontal / 20));
  return hojas.map((h) => ({ ...h, escalaH: horizontal, escalaV, exageracion: horizontal / escalaV }));
}

function cuadriculaPerfil({ desde, hasta, x, z, centroCotas, rango, paso,
  progresivasArriba = false, techo = TECHO, base = BASE, pasoH = 100, decimales = 0 }, texto) {
  const inicio = x(desde), fin = DERECHA;
  const cuadricula = [];
  for (const cota of marcas(centroCotas - rango / 2, centroCotas + rango / 2, paso)) {
    cuadricula.push([[inicio, z(cota)], [fin, z(cota)]]);
    texto(inicio - 3, z(cota) + 0.7, formatoBO(cota, decimales), 2);
  }
  for (const prog of marcas(desde, hasta, pasoH)) {
    cuadricula.push([[x(prog), techo], [x(prog), base + 2]]);
    texto(x(prog), progresivasArriba ? techo - 3.5 : base + 6, progresiva(prog, 0), 1);
  }
  return cuadricula;
}

function trazarCuadricula(cuadricula, cajas, linea) {
  for (const [a, b] of cuadricula) {
    const vertical = a[0] === b[0];
    const fijo = a[vertical ? 0 : 1];
    const eje = vertical ? 1 : 0;
    const huecos = cajas.filter((c) => vertical
      ? fijo >= c.izq - 1 && fijo <= c.der + 1
      : fijo >= c.arriba - 1 && fijo <= c.abajo + 1)
      .map((c) => vertical ? [c.arriba - 1, c.abajo + 1] : [c.izq - 1, c.der + 1])
      .sort(([inicioA], [inicioB]) => inicioA - inicioB);
    const punto = (valor) => vertical ? [fijo, valor] : [valor, fijo];
    let inicioTramo = a[eje];
    for (const [izq, der] of huecos) {
      const finTramo = Math.min(izq, b[eje]);
      if (finTramo > inicioTramo) linea([punto(inicioTramo), punto(finTramo)]);
      inicioTramo = Math.max(inicioTramo, der);
    }
    if (b[eje] > inicioTramo) linea([punto(inicioTramo), b]);
  }
}

function figuraSvg({ trazos, rotulos }, P) {
  return trazos.map(({ puntos, capa, contorno, trazo }) => {
    const grosor = capa === 'C-CANL-SECT' ? 0.7 : capa === 'C-CANL-REVS' ? 0.35 : 0.18;
    return `<polyline points="${puntos.map((p) => P(...p).join(',')).join(' ')}" fill="none" stroke="${contorno}" stroke-width="${grosor}"${trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : ''}/>`;
  }).join('') + rotulos.map(({ p, valor, h, alineacion, giro }) => {
    const [x, y] = P(...p);
    return `<text x="${x}" y="${y}" font-size="${h}" text-anchor="${['start', 'middle', 'end'][alineacion]}"${giro ? ` transform="rotate(${-giro} ${x} ${y})"` : ''}>${esc(valor)}</text>`;
  }).join('');
}

// Detalle del primer conducto de la hoja. La longitud de la muestra es
// esquemática, el diámetro es el del tramo que cruza la progresiva inicial.
function componerPerfil(datos, D) {
  const { grupo, dimension, render, componerAgua } = require('./planosAgua');
  const { extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');
  const perfil = datos.grupos[0];
  perfil.sinTitulo = 'PERFIL LONGITUDINAL';
  const inicio = 40 + datos.filas.length * 6.2;
  const alto = (232 - inicio) / 2;
  const vista = (i, titulo) => {
    const v = grupo([199, 136 - inicio - (i + .5) * alto], perfil.factor, titulo, alto + (i ? 6 : -6));
    v.ancho = 114;
    v.texto(0, v.alto / 2 - 10, 'Primer tramo · Sin escala');
    return v;
  };
  const corte = vista(0, 'SECCIÓN DEL CONDUCTO');
  const iso = vista(1, 'VISTA ISOMÉTRICA');
  const radio = (alto - 25) / 2;
  const circulo = Array.from({ length: 32 }, (_, i) => [
    Math.cos(i * Math.PI / 16), Math.sin(i * Math.PI / 16),
  ]);
  corte.linea([...circulo, circulo[0]].map(([x,y]) => [radio*x, radio*y - 6]));
  dimension(corte, [-radio, -6], [radio, -6], 'Ø ' + (D * 1000).toFixed(2) + ' mm');
  proyectarArmado(iso, extruir(circulo, 0, 5, { relleno: '#B9D9EB' }), []);
  return componerAgua({ ...datos, grupos: [corte, iso, perfil] },
    (v, P) => v.sinTitulo ? figuraSvg(v, P) : render(v, P));
}

function paginasPerfil(hojas, datos) {
  const paginas = hojas.map((hoja) => laminaA3Html(datos(hoja)).html
    .match(/<body>([\s\S]+)<\/body>/)[1].replace('FRAVA Canal v', 'FRAVA Agua v'));
  return { hojas, html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><style>
    @page{size:A3 landscape;margin:0}html,body{margin:0}svg{display:block;width:420mm;height:297mm}
    section+section{break-before:page;page-break-before:always}
    </style></head><body>${paginas.map((p) => `<section>${p}</section>`).join('')}</body></html>` };
}

module.exports = { componerPerfil, IZQUIERDA, DERECHA, TECHO, BASE, ALTO_COTAS, particionarPerfil, figuraSvg, paginasPerfil, cuadriculaPerfil, trazarCuadricula };
