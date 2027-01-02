const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir, escenaDatos } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { dimensionesAxiales } = require('./croquisAxial');
const { controlesAxiales } = require('./memoriaAxial');
const { estado } = require('./documentoColumna');
const { despieceAxial, piezasAxiales, filasMateriales } = require('./materialesAxial');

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

function elevacion(caso, perfil, capa, cara, centro, ancho, previa = false) {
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

  if (previa) return [v];
  const { w, tramo, paso, largo, angulo } = cara;
  const escala = elegirEscala(Math.max(B/42, (w + 2*tramo)/23));
  const det = grupo([centro,-57], escala/1000, 'EXTREMO · CARA ' + cara.eje, 68);
  det.ancho = ancho;
  det.texto(0,24,'Escala 1:' + escala);
  const u = w/(2*escala), z = tramo/escala;
  const base = -9, nivel = base + w/escala;
  const mitad = B/(2*escala), ala = caso.datos.ala/escala;
  const fin = nivel + Math.min(2, Math.round((H - 2*w)/tramo))*z;
  for (const x of [-mitad, mitad-ala]) {
    const perfil = rect(x,base,ala,fin-base);
    det.linea([...perfil, perfil[0]], FINO);
  }
  const placa = rect(-u,base,2*u,2*u);
  det.linea([...placa, placa[0]], FINO, undefined, '#A5C8C4');
  for (const barra of cara.diagonales.slice(0, caso.datos.celosia === 'doble' ? 4 : 2)) {
    det.linea(barra.map(([x,y]) => [x/escala,base+y/escala]), FINO);
  }
  dimension(det, [-u,fin+2], [u,fin+2], String(w));
  dimension(det, [nivel,mitad+4], [nivel+z,mitad+4], tramo.toFixed(1), true, 4);
  det.texto(0,-13,`θ = ${angulo.toFixed(1)}° · Paso ${paso.toFixed(1)} mm`);
  det.texto(0,-19,`Longitud de barra ${largo.toFixed(1)} mm`);
  det.texto(0,-25,`Placa extrema ≥ ${w} mm`);
  det.texto(0,-31,`Barras ${caso.datos.anchoBarra} × ${caso.datos.espesorBarra} mm`);
  return [v,det];
}

function escenaAxial({ datos: d, altura }, { b, h, solidos }, { madera, caras }, opciones) {
  const material = { relleno: madera ? '#DAAC75' : '#B6CAD5' };
  const H = Math.min(altura*1000, caras.length ? Math.max(...caras.map(c => c.w + 3*c.tramo)) : 1.75*Math.max(b,h));
  const circular = d.seccion === 'circular';
  if (circular) solidos = [Array.from({ length: 40 }, (_,i) => {
    const a = i*Math.PI/20;
    return [b*(1+Math.cos(a))/2, h*(1+Math.sin(a))/2];
  })];
  const escena = solidos.flatMap(p => extruir(p, 0, H, material).map(f => ({
    ...f, puntos3d: f.puntos3d.map(([z,x,y]) => [x-b/2,y-h/2,z]),
  })));
  for (const { eje, placas, diagonales, largo } of caras) {
    const barras = diagonales.filter(p => p[0][1] < H - 1e-6).map(([[x,z],[u,v]]) => {
      if (v > H) { u = x + (u-x)*(H-z)/(v-z); v = H; }
      const dx = (v-z)*d.anchoBarra/(2*largo), dz = (x-u)*d.anchoBarra/(2*largo);
      return [[x+dx,z+dz],[u+dx,v+dz],[u-dx,v-dz],[x-dx,z-dz]];
    });
    for (const signo of [-1,1]) {
      const offset = signo * (eje === 'X' ? b : h)/2;
      // Las caras cercanas se pintan sobre los cordones en toda la altura.
      const orden = -signo;
      for (const p of [...placas.filter(p => p[2][1] <= H),...barras]) escena.push({ orden, relleno: '#489C92',
        puntos3d: p.map(([u,z]) => eje === 'X' ? [offset,u,z] : [u,offset,z]) });
    }
  }
  const lineas = [];
  const trazo = puntos3d => lineas.push({ puntos3d, orden: 5 });
  if (madera) {
    for (const r of [0.09,0.18,0.29,0.4]) {
      trazo(Array.from({length:49}, (_,i) => {
        const a = i*Math.PI/24;
        const radio = r*(1+0.04*Math.sin(5*a));
        return [b*radio*Math.cos(a),h*radio*Math.sin(a),H];
      }));
    }
    for (let i = 1; i < 12; i++) {
      trazo(Array.from({length:24}, (_,j) => {
        const t = j/23, u = i/12 + 0.016*Math.sin(8*t+i);
        const z = H*(0.04+0.92*t);
        if (circular) return [-b/2*Math.cos(u*1.45),-b/2*Math.sin(u*1.45),z];
        return i < 6 ? [-b/2,h*(0.5-2*u),z] : [b*(2*u-1.5),-h/2,z];
      }));
    }
  }
  const iso = grupo([198,-36], .01, 'VISTA ISOMÉTRICA', 122);
  iso.ancho = 114;
  iso.texto(0,49,'Tramo representativo · Sin escala');
  const { poligonos } = escenaDatos(escena, { ancho: 110, alto: 104, margen: 8, lineas, ...opciones });
  for (const { puntos, relleno } of poligonos) {
    const pts = puntos.map(([x,y]) => [x-55,45-y]);
    if (relleno) iso.linea(pts, 'C-ANNO-ISOM', undefined, relleno);
    iso.linea(relleno ? [...pts,pts[0]] : pts, 'C-ANNO-ISOM');
    if (!relleno) iso.trazos.at(-1).contorno = '#865128';
  }
  if (H < altura*1000) {
    const y = 45 - Math.min(...poligonos.flatMap(p => p.puntos.map(q => q[1]))) + 4;
    rotura(iso, 46, y);
  }
  return iso;
}

function rotura(v, x, y) {
  v.linea([[-x,y],[-3,y],[-1,y+2],[1,y-2],[3,y],[x,y]], FINO);
}

function planilla(caso, piezas) {
  const v = grupo([-77,-55], .01, 'PLANILLA DE MATERIALES · Sin escala', 72);
  v.ancho = 104;
  const filas = [['Pieza', 'Cant.', 'L un. (m)', 'L tot. (m)', 'kg']];
  for (const [nombre, n, unidad, largo, peso] of filasMateriales(caso, piezas).slice(1)) {
    if (unidad === 'm3') {
      v.texto(0,-19,'Volumen de madera · ' + numeroVisible(n) + ' m³');
      continue;
    }
    filas.push([nombre,n,largo ? numeroVisible(largo) : '',largo ? numeroVisible(n*largo) : '',peso]);
  }
  filas.forEach((fila,i) => {
    const y = 23 - 7*i;
    fila.forEach((valor,j) => {
      if (valor) v.texto([-30,-4,11,27,43][j], y, String(valor));
    });
    v.linea([[-50,y-2],[50,y-2]], FINO);
  });
  if (piezas.caras.length) v.texto(0,-32,'Peso sin placas · dos caras por dirección');
  if (!piezas.madera && !piezas.caras.length) {
    v.texto(0,-12,'Peso lineal de la sección · ' + piezas.r.peso.toFixed(2) + ' kg/m');
    v.texto(0,-20,'Acero · densidad 7850 kg/m³');
  }
  if (piezas.madera && piezas.r.peso == null) v.texto(0,-26,'Peso sin determinar por falta de densidad');
  return v;
}

function apoyo(caso, perfil, piezas) {
  const v = grupo([88,0], .01, piezas.madera ? 'DETALLE DEL APOYO' : 'DETALLE DE PLANCHAS', 182);
  v.ancho = 80;
  const { datos: d } = caso;
  if (!piezas.madera) {
    const { b, h } = perfil;
    const tf = d.espesorAla ?? d.espesor, tw = d.espesorAlma ?? d.espesor;
    const e = elegirEscala(Math.max(b/55, h/84));
    const x = b/(2*e), y = h/(2*e), f = tf/e, t = tw/e;
    v.factor = e/1000;
    v.texto(0,77,'Escala 1:' + e + ' · Despiece');
    const plancha = (x,y,b,h) => {
      const p = rect(x,y,b,h);
      v.linea([...p,p[0]], FINO, undefined, '#B6CAD5');
    };
    for (const z of [-y-13,y+13-f]) plancha(-x,z,2*x,f);
    for (const u of d.espesor ? [-x,x-t] : [-t/2]) plancha(u,-y+f,t,2*(y-f));
    dimension(v, [-x,y+19],[x,y+19],String(b));
    dimension(v, [-y+f,x+4],[y-f,x+4],String(h-2*tf),true,4);
    v.texto(0,-64,'2 alas de ' + b + ' × ' + tf + ' mm');
    v.texto(0,-71,(d.espesor ? '2 almas' : '1 alma') + ' de ' + (h-2*tf) + ' × ' + tw + ' mm');
    return v;
  }
  v.texto(0,77,'Compresión perpendicular · Sin escala');
  const base = rect(-34,-25,68,17);
  v.linea([...base,base[0]], FINO, undefined, '#ECD3AA');
  v.linea([[-18,37],[-18,-8],[18,-8],[18,37]], FINO);
  rotura(v,20,37);
  for (const x of [-12,0,12]) {
    v.linea([[x,22],[x,-4]], FINO);
    v.linea([[x-2,0],[x,-4],[x+2,0]], FINO);
  }
  for (let y=-22; y<-9; y+=3) v.linea([[-32,y],[-8,y+1],[8,y-1],[32,y]], FINO);
  v.texto(0,49,'N = ' + d.N + ' kN');
  v.texto(0,-36,'Fibra del apoyo horizontal');
  if (piezas.r.apoyo) {
    v.texto(0,-43,'Área de contacto ' + d.areaApoyo + ' mm²');
    v.texto(0,-50,'Esfuerzo ' + piezas.r.apoyo.esfuerzo.toFixed(2) + ' MPa');
  } else v.texto(0,-43,'Sin área de contacto indicada');
  return v;
}

function tramoCanales(d, cara, perfil) {
  const { w, tramo, diagonales } = cara;
  const cantidad = Math.min(5, diagonales.length / (d.celosia === 'doble' ? 2 : 1));
  const e = elegirEscala(Math.max(perfil.b/50, cantidad*tramo/120));
  const v = grupo([89,0], e/1000, 'CELOSÍA · TRAMO CENTRAL', 182);
  v.ancho = 78;
  v.texto(0,77,'Escala 1:' + e);
  const x = perfil.b/(2*e), y = cantidad*tramo/(2*e);
  for (const u of [-x,x-d.ala/e]) {
    const perfil = rect(u,-y-3,d.ala/e,2*y+6);
    v.linea([...perfil,perfil[0]],FINO,undefined,'#B6CAD5');
  }
  for (const barra of diagonales.filter(p => p[0][1] < w + cantidad*tramo - 1e-6)) {
    v.linea(barra.map(([u,z]) => [u/e,(z-w)/e-y]), FINO);
  }
  for (const z of [-y-3,y+3]) rotura(v,x+3,z);
  dimension(v, [-w/(2*e),y+10],[w/(2*e),y+10],String(w));
  v.texto(0,-76,'Entre líneas de unión · ' + w + ' mm');
  return v;
}

function planoAxial(caso) {
  const { datos: d } = caso;
  const piezas = despieceAxial(caso);
  const { madera, caras, r } = piezas;
  const perfil = perfilAxial(d);
  const capa = madera ? 'S-WOOD' : 'S-STEL';
  const grupos = [seccionAxial(d, perfil, piezas, capa)];
  const vistas = caras.length ? caras : [null];
  const ancho = 78;
  vistas.forEach((c,i) => grupos.push(...elevacion(caso, perfil, capa, c, -26 + (i+.5)*ancho, ancho)));
  if (!caras.length) grupos.push(apoyo(caso, perfil, piezas));
  if (caras.length === 1) grupos.push(tramoCanales(d, caras[0], perfil));
  grupos.push(planilla(caso, piezas), escenaAxial(caso, perfil, piezas));
  const filas = [
    ['Material', madera ? 'Grupo ' + d.grupo : `Fy = ${d.Fy ?? 250} MPa`],
    ['Carga axial', madera ? `N = ${d.N} kN` : `Pu = ${d.Pu} kN`],
    [madera ? 'Nadm' : 'φPn', (madera ? r.Nadm : r.phiPn).toFixed(1) + ' kN', true],
    [madera ? 'N/Nadm' : 'Pu/φPn', numeroVisible(r.relacion)],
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
    if (caras.length) notas.push('E.6.2. Diagonales entre líneas de unión, sin extremos para soldar. El peso total excluye las placas.',
      'La memoria usa el paso teórico del ángulo ingresado. La lámina ajusta paso y ángulo para completar tramos enteros entre placas.');
  }
  return { titulo: madera ? 'COLUMNA DE MADERA' : 'COLUMNA DE ACERO ARMADA',
    subtitulo: 'Sección y elevación · Compresión axial centrada', grupos, filas, notas };
}

function vistaAxial(caso, vista, opciones) {
  const perfil = perfilAxial(caso.datos);
  const piezas = piezasAxiales(caso, caso.resultado, vista === 'planta');
  const capa = piezas.madera ? 'S-WOOD' : 'S-STEL';
  if (vista === 'planta') return seccionAxial(caso.datos, perfil, piezas, capa);
  if (vista === 'perfil') return elevacion(caso, perfil, capa, piezas.caras[0], 0, 78, true)[0];
  return escenaAxial(caso, perfil, piezas, opciones);
}

module.exports = { planoAxial, vistaAxial };
