const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { dimensionesAxiales } = require('./croquisAxial');
const { controlesAxiales } = require('./memoriaAxial');
const { estado } = require('./documentoColumna');
const { despieceAxial } = require('./materialesAxial');

const FINO = 'C-ANNO-DIMS', BRAC = 'S-STEL-BRAC';
const rect = (x, y, b, h) => [[x,y], [x+b,y], [x+b,y+h], [x,y+h]];

// Contornos en mm. En el cajón se extruyen cuatro planchas para conservar el vacío.
function perfilAxial(d) {
  const { b, h, afuera } = dimensionesAxiales(d);
  const { ala: a, espesor: t, espesorAla: f, espesorAlma: u } = d;
  let perfiles = [], solidos;
  switch (d.forma) {
    case 'cuatro-angulares':
      for (const i of [0, 1]) for (const j of [0, 1]) {
        perfiles.push([[0,0], [a,0], [a,t], [t,t], [t,a], [0,a]]
          .map(([x,y]) => [i ? b-x : x, j ? h-y : y]));
      }
      break;
    case 'dos-canales':
      for (const i of [0, 1]) {
        perfiles.push([[0,0], [a,0], [a,f], [u,f], [u,h-f], [a,h-f], [a,h], [0,h]]
          .map(([x,y]) => {
            const u = afuera ? a-x : x;
            return [i ? b-u : u, y];
          }));
      }
      break;
    case 'i-soldada': {
      const s = (b-u)/2;
      perfiles = [[[0,0], [b,0], [b,f], [s+u,f], [s+u,h-f], [b,h-f], [b,h],
        [0,h], [0,h-f], [s,h-f], [s,f], [0,f]]];
      break;
    }
    case 'cajon':
      perfiles = [rect(0,0,b,h), rect(t,t,b-2*t,h-2*t)];
      solidos = [rect(0,0,b,t), rect(0,h-t,b,t), rect(0,t,t,h-2*t), rect(b-t,t,t,h-2*t)];
      break;
    default:
      perfiles = [rect(0,0,b,h)];
  }
  return { b, h, perfiles, solidos: solidos ?? perfiles };
}

function seccionAxial(d, { b, h, perfiles }, { nombre, cantidad }, capa) {
  const e = elegirEscala(Math.max(b / 70, h / 58));
  const v = grupo([-78, 38], e / 1000, 'SECCIÓN', 106);
  v.ancho = 100;
  v.texto(0, 43, 'Escala 1:' + e);
  const x = b / (2 * e), y = h / (2 * e);
  const circular = d.seccion === 'circular';
  if (circular) v.linea([[-x,0], [x,0]], capa);
  else {
    for (const p of perfiles) v.linea(p.map(([u,z]) => [u/e-x, z/e-y]), capa);
    dimension(v, [-y,x+5], [y,x+5], String(h), true, 4);
  }
  dimension(v, [-x,-y-5], [x,-y-5], (circular ? 'Ø ' : '') + b, false, -4);
  if (d.forma === 'dos-canales') {
    const s = d.ancho / (2 * e);
    dimension(v, [-s,y+5], [s,y+5], 'Dorsos ' + d.ancho);
  }
  v.texto(0, -44, `${cantidad} × ${nombre} mm`);
  if (d.espesorAla) v.texto(0, -50, `Alas ${d.espesorAla} mm · alma ${d.espesorAlma} mm`);
  if (d.forma === 'cuatro-angulares') v.texto(0, -50, `Entre caras exteriores ${b} × ${h} mm`);
  return v;
}

function elevacion(caso, perfil, capa, cara, centro, ancho) {
  const H = caso.altura * 1000;
  const B = cara?.eje === 'X' ? perfil.h : perfil.b;
  const e = elegirEscala(Math.max(H / (cara ? 93 : 152), B / (ancho - 30)));
  const v = grupo([centro, cara ? 35 : 0], e / 1000, 'ELEVACIÓN' + (cara ? ' · CARA ' + cara.eje : ''), cara ? 112 : 182);
  v.ancho = ancho;
  v.texto(0, v.alto/2-10, 'Escala 1:' + e);
  const y = H/(2*e), x = B/(2*e);
  const transformar = puntos => puntos.map(([u,z]) => [u/e, z/e-y-4]);
  const a = cara ? caso.datos.ala/e : 2*x;
  for (const u of cara ? [-x,x-a] : [-x]) {
    v.linea(rect(u,-y-4,a,2*y), capa);
  }
  dimension(v, [-y-4,x+5], [y-4,x+5], 'H = ' + caso.altura.toFixed(2) + ' m', true, 4);
  if (!cara) return [v];
  for (const p of [...cara.placas, ...cara.diagonales]) v.linea(transformar(p), BRAC);

  const { w, tramo, paso, largo, angulo } = cara;
  const escala = elegirEscala(Math.max(w/42, tramo/20));
  const det = grupo([centro,-57], escala/1000, 'DETALLE · CARA ' + cara.eje, 68);
  det.ancho = ancho;
  det.texto(0,25,'Escala 1:' + escala);
  const u = w/(2*escala), z = tramo/(2*escala);
  for (const lado of [-u,u]) det.linea([[lado,1-z],[lado,7+z]], FINO);
  det.linea([[-u,4-z],[u,4+z]], FINO);
  if (caso.datos.celosia === 'doble') det.linea([[u,4-z],[-u,4+z]], FINO);
  dimension(det, [-u,9+z], [u,9+z], String(w));
  dimension(det, [4-z,u+5], [4+z,u+5], tramo.toFixed(1), true, 4);
  det.texto(0,-13,`θ = ${angulo.toFixed(1)}° · Paso ${paso.toFixed(1)} mm`);
  det.texto(0,-19,`Longitud de barra ${largo.toFixed(1)} mm`);
  det.texto(0,-25,`Placa extrema ≥ ${w} mm`);
  det.texto(0,-31,`Barras ${caso.datos.anchoBarra} × ${caso.datos.espesorBarra} mm`);
  return [v,det];
}

function escenaAxial({ datos: d, altura }, { b, h, solidos }, { madera, caras }) {
  const material = { relleno: madera ? '#DAAC75' : '#B6CAD5' };
  const escena = solidos.flatMap(p => extruir(p, 0, altura*1000, material).map(f => ({
    ...f, puntos3d: f.puntos3d.map(([z,x,y]) => [x-b/2,y-h/2,z]),
  })));
  for (const { eje, placas, diagonales, largo } of caras) {
    const barras = diagonales.map(([[x,z],[u,v]]) => {
      const dx = (v-z)*d.anchoBarra/(2*largo), dz = (x-u)*d.anchoBarra/(2*largo);
      return [[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]];
    });
    for (const signo of [-1,1]) {
      const offset = signo * (eje === 'X' ? b : h)/2;
      // Las caras cercanas se pintan sobre los cordones en toda la altura.
      const orden = -signo;
      for (const p of [...placas,...barras]) escena.push({ orden, relleno: '#489C92',
        puntos3d: p.map(([u,z]) => eje === 'X' ? [offset,u,z] : [u,offset,z]) });
    }
  }
  return escena;
}

function planoAxial(caso, isometrica) {
  const { datos: d } = caso;
  const piezas = despieceAxial(caso);
  const { madera, caras, r } = piezas;
  const perfil = perfilAxial(d);
  const capa = madera ? 'S-WOOD' : 'S-STEL';
  const grupos = [seccionAxial(d, perfil, piezas, capa)];
  const vistas = caras.length ? caras : [null];
  const ancho = 156 / vistas.length;
  vistas.forEach((c,i) => grupos.push(...elevacion(caso, perfil, capa, c, -26 + (i+.5)*ancho, ancho)));
  grupos.push(isometrica(caso, d.seccion === 'circular' ? null : escenaAxial(caso, perfil, piezas)));
  const filas = [
    ['Material', madera ? 'Grupo ' + d.grupo : `Fy = ${d.Fy ?? 250} MPa`],
    ['Carga axial', madera ? `N = ${d.N} kN` : `Pu = ${d.Pu} kN`],
    [madera ? 'Nadm' : 'φPn', (madera ? r.Nadm : r.phiPn).toFixed(1) + ' kN', true],
    [madera ? 'N/Nadm' : 'Pu/φPn', r.relacion.toFixed(3)],
    ['Área', r.area.toFixed(1) + ' mm²'],
    ['Esbeltez X / Y', r.esbeltezX.toFixed(1) + ' / ' + r.esbeltezY.toFixed(1)],
    ['Veredicto', estado(r.cumple), true],
  ];
  for (const [nombre,,veredicto] of controlesAxiales(d,r)) {
    if (veredicto === estado(false)) filas.push([nombre, veredicto]);
  }
  const notas = ['Cotas en mm salvo indicación. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'];
  if (madera) notas.push('ONUDI, tabla 2. Solo compresión axial centrada con cargas de servicio. Definir el grupo de la especie por ensayo.');
  else {
    notas.push('APNB 1225004-1 (anteproyecto), B4.1 y capítulo E. Solo compresión axial centrada.',
      'El proyectista define el espesor de las placas, las soldaduras, los pernos y la placa base.');
    if (caras.length) notas.push('E.6.2. Diagonales entre líneas de unión, sin extremos para soldar. El peso total excluye las placas.');
  }
  return { titulo: madera ? 'COLUMNA DE MADERA' : 'COLUMNA DE ACERO ARMADA',
    subtitulo: 'Sección y elevación · Compresión axial centrada', grupos, filas, notas };
}

module.exports = { planoAxial };
