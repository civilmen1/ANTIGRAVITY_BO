const { cara, escena, svgGrupo, TINTA, LINEA, AGUA, OBRA, AGUA_CLARA } = require('../../../frava-canal/src/draw/vista3d');
const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { base } = require('../calc/mezcla');
const { fasesMarshall } = require('./graficasAsfalto');
const { idsMapas, mapasMezclas } = require('./mapasMezclas');
const { texto, marcas } = require('./ejes');

const elegida = ({ entrada, resultado }) => resultado.dosificaciones[entrada.regla ?? base.regla];
const colores = [AGUA_CLARA, AGUA, TINTA, OBRA, LINEA];
const materiales = ['Aire', 'Agua', 'Cemento', 'Arena', 'Grava'];
function volumenes(d, r, q) {
  return [10 * r.aire, r.agua, 1000 * q.cemento / (d.pesoEspecificoCemento ?? base.pesoEspecificoCemento),
    1000 * q.volumenArena, 1000 * q.gravaSeca / d.grava.pesoEspecifico];
}

const rect = (x, y, w, h, color) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}" stroke="${TINTA}" stroke-width=".6"/>`;
const svg = (ancho, alto, contenido) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" font-family="sans-serif" font-size="13" fill="${TINTA}">${contenido}</svg>`;

function apiladas(casos) {
  const filas = casos.map(c => {
    const q = elegida(c);
    return q && [q.cemento, q.aguaCorregida, q.arenaHumeda, q.gravaHumeda];
  });
  const max = Math.max(1, ...filas.map(f => f?.reduce((s, v) => s + Math.max(0, v), 0) ?? 0));
  const escala = 294 / max;
  let s = '';
  ['Cemento', 'Agua', 'Arena', 'Grava'].forEach((n, i) => {
    const x = 8 + 89 * i;
    s += rect(x, 5, 12, 12, colores[i + 1]) + texto(x + 17, 16, n, 'start');
  });
  filas.forEach((fila, i) => {
    let x = 49;
    const y = 27 + 21 * i;
    s += texto(4, y + 12, 'H-' + casos[i].entrada.fc, 'start');
    if (!fila || fila[1] < 0) s += texto(x, y + 12, fila ? 'Exceso de agua' : 'Sin dosificación', 'start');
    else fila.forEach((v, j) => {
      s += rect(x, y, v * escala, 15, colores[j + 1]);
      x += v * escala;
    });
  });
  for (const v of marcas(0, max, 1).filter((_, i) => i % 2 === 0))
    s += texto(49 + v * escala, 230, num(v, 1));
  return svg(370, 256, s + texto(185, 249, 'Masa (kg/m³) · máx. ' + num(max, 1)));
}

// Caras exteriores de un sólido por estratos, sin tapas interiores que oculten las capas finas.
function solido(capas, circular, opciones) {
  const base = circular ? Array.from({ length: 40 }, (_, i) => {
    const a = i * Math.PI / 20;
    return [.5 * Math.cos(a), .5 * Math.sin(a)];
  }) : [[0, 0], [1, 0], [1, 1], [0, 1]];
  const caras = [];
  const nivel = z => base.map(([x, y]) => [x, y, z]);
  let cima = nivel(0);
  for (const { desde, hasta, color } of capas) {
    const fondo = nivel(-hasta);
    const material = { relleno: color, trazo: circular ? color : TINTA };
    if (!desde) caras.push({ ...cara(cima, material), orden: 1 });
    cima.forEach((p, i) => {
      const j = (i + 1) % cima.length;
      caras.push(cara([p, cima[j], fondo[j], fondo[i]], material));
    });
    cima = fondo;
  }
  return escena(caras, opciones);
}

function vista(tipo, caso, id, opciones) {
  const { entrada: d, resultado: r } = caso;
  const asfalto = tipo === 'asfalto';
  const filas = asfalto ? fasesMarshall(d, r.diseno) :
    volumenes(d, r, elegida(caso)).map((v, i) => [materiales[i], v]);
  const total = filas.reduce((s, f) => s + f[1], 0);
  const alto = asfalto ? .35 : total / 1000;
  let z = 0;
  const capas = filas.map(([nombre, v], i) => {
    const desde = z;
    z += alto * v / total;
    return { nombre, v, desde, hasta: z, color: asfalto ? [AGUA_CLARA, TINTA, OBRA, LINEA][i] : colores[i] };
  }).filter(c => c.v > 0);
  if (id === '3d') {
    const rotulos = capas.map(c => c.nombre + ' ' + num(c.v, asfalto ? 2 : 1) + (asfalto ? ' %' : ' L'));
    if (!asfalto) return solido(capas, false, { ...opciones, alto: 265, rotulos: [rotulos.slice(0, 3).join(' · '), rotulos.slice(3).join(' · ')] });
    const pieza = (cilindro, x) => {
      const xml = solido(capas, cilindro, { ...opciones, ancho: 178, alto: 144 });
      return `<g transform="translate(${x} 20)">${xml.slice(xml.indexOf('>') + 1, -6)}</g>`;
    };
    return svg(360, 240, texto(90, 16, 'Briqueta') + texto(270, 16, 'Carpeta') + pieza(true, 0) + pieza(false, 180) +
      rotulos.map((t, i) => texto(180, 179 + i * 15, t)).join(''));
  }
  const planta = id === 'planta';
  const ancho = asfalto ? 148 : 148 / Math.max(1, alto);
  const h = asfalto ? 72 : ancho * alto;
  const titulo = asfalto ? 'Carpeta · espesor ' + num(d.espesor, 2) + ' cm' : 'Base de 1.00 × 1.00 m · espesores equivalentes';
  return svgGrupo({ ancho: 360, alto: 204, centro: [0, 0] }, (_, proyectar) => {
    const [x, y] = proyectar(-96 - ancho / 2, h / 2);
    let s = texto(180, 18, titulo);
    if (planta) s += rect(10, 28, 148, 148, capas[0].color) + texto(84, 106, '1.00 m²');
    capas.forEach(({ desde, hasta, color, nombre, v }, i) => {
      if (!planta) s += rect(x, y + h * desde / alto, ancho, h * (hasta - desde) / alto, color);
      const t = 50 + i * 29;
      s += rect(172, t - 10, 11, 11, color) + texto(189, t, nombre, 'start') +
        texto(354, t, asfalto ? num(d.espesor * v / total, 2) + ' cm' : num(v, 1) + ' mm', 'end');
    });
    return '<g font-family="sans-serif" font-size="11" fill="' + TINTA + '">' + s + '</g>';
  });
}

function vistasMezclas(tipo, casos) {
  const caso = casos[0];
  if (!caso?.ok) return [];
  const pie = 'Esquema de proporciones.';
  if (tipo === 'catalogo') return [{ id: 'materiales', etiqueta: 'Materiales', generar: () =>
    ({ xml: apiladas(casos), nota: pie + ' Agua por añadir y áridos húmedos por grado.' }) }];
  const asfalto = tipo === 'asfalto';
  if (asfalto ? !caso.resultado.diseno : !elegida(caso)) return [];
  const ids = asfalto ? ['3d', ...(caso.entrada.espesor ? ['perfil'] : [])] : ['3d', 'planta', 'perfil'];
  const nombres = { '3d': '3D', planta: 'Planta', perfil: 'Perfil', va: 'Va', vma: 'VMA', vfa: 'VFA', cemento: 'Cemento', arena: 'Arena' };
  const nota = pie + (asfalto ? ' Fases por volumen, de arriba abajo.' :
    ' Capas de arriba abajo sobre 1.00 m².' + (caso.entrada.metodoArena === 'peso' ? ' Altura según rendimiento por peso.' : ''));
  return [
    ...ids.map(id => ({ id, etiqueta: nombres[id], generar: opciones => ({ xml: vista(tipo, caso, id, opciones), nota }) })),
    ...idsMapas(tipo).map(id => ({ id, etiqueta: nombres[id], mapa: true, generar: () => {
      const [m] = mapasMezclas(tipo, caso, id);
      return { xml: mapaIsovalores(m), nota: m.nota };
    } })),
  ];
}

module.exports = { vistasMezclas, volumenes, elegida, materiales, colores };
