const { enCm } = require('../../../frava-canal/src/draw/numero');
const { armadoSinVigas, vistasSinVigas, datosSinVigas } = require('./planoSinVigas');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { proyectarArmado, extruir, svgGrupo } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { circulosDxf } = require('../../../frava-muro/src/draw/planoArmado');
const { medidasEsquema } = require('./vistasLosa');
const { planoUnaDireccion } = require('./planoUnaDireccion');
const { planoVigueta } = require('./planoVigueta');
const { planoNervada } = require('./planoNervada');
const { cargasTramo, cortanteYEspesor } = require('./documentoLosa');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const rectangulo = (x, y) => [[-x, -y], [x, -y], [x, y], [-x, y]];

function barra(v, puntos, superior) {
  v.linea(puntos, ACERO, superior ? [3, 1.5] : undefined);
  v.trazos.at(-1).contorno = '#B52323';
}

// Coordenadas en metros desde el centro del panel, en los dos ejes de la planta.
function barrasEsquina({ d, r, refuerzo }, representativas, dibujar) {
  for (const { vertical, superior, longitud, cantidad, s } of refuerzo) {
    const n = cantidad / r.esquinas.cuales.length;
    for (const par of r.esquinas.cuales) {
      const sx = par.includes('E') ? 1 : -1, sy = par.includes('N') ? 1 : -1;
      for (let i = 0; i < (representativas ? 1 : n); i++) {
        const u = representativas ? longitud * (superior ? .22 : .39) : i * s / 1000;
        dibujar([0, longitud].map(t => [sx * (d.lb / 2 - (vertical ? u : t)),
          sy * (d.la / 2 - (vertical ? t : u))]), superior, vertical);
      }
    }
  }
}

function planta(modelo) {
  const { d: { la, lb }, barras, continuos, diametro, extension, r } = modelo;
  const escala = elegirEscala(Math.max(lb * 1000 / 120, la * 1000 / 98));
  const k = 1000 / escala, x = lb * k / 2, y = la * k / 2;
  const v = grupo([-44, 0], 1 / k, 'PLANTA', 178);
  v.ancho = 170;
  v.texto(0, 78, 'Escala 1:' + escala);
  v.linea(rectangulo(x, y), CONC);

  // Coordenadas locales: u recorre el borde de reparto y z sigue la barra.
  for (const [i, { posicion, vertical, bordes, longitud, s }] of barras.entries()) {
    const a = vertical ? x : y, b = vertical ? y : x;
    const punto = (u, z) => vertical ? [u, z] : [z, u];
    for (const lado of bordes) {
      const signo = lado === 'S' || lado === 'O' ? -1 : 1;
      const inicio = signo * b;
      const u = lado ? -signo * a * .42 : a * .16;
      const reparto = lado ? inicio - signo * longitud * k * .6 : -b * .17;
      if (continuos.includes(lado)) {
        v.linea([punto(-a, inicio + signo * 1.6), punto(a, inicio + signo * 1.6)], CONC);
      }
      barra(v, [punto(u, inicio), punto(u, inicio - signo * longitud * k)], !!lado);
      dimension(v, [-a, reparto], [a, reparto], '', !vertical);
      const margen = lado ? 8 : 16;
      const etiqueta = signo * (b + margen);
      // Dejar libre la franja del rótulo superior cuando pasa la guía de la barra inferior.
      v.linea([punto(u, inicio), punto(u, inicio + signo * 4.5)], COTA);
      if (!lado) v.linea([punto(u, inicio + 11), punto(u, etiqueta - 4)], COTA);
      v.texto(...punto(0, etiqueta), `P${i + 1} · ` + posicion + ': Ø' + diametro + ' c/' + enCm(s) + ' cm', 2.2, vertical ? 0 : 90);
    }
  }
  const cotaLarga = -y - (r.esquinas ? 22 : 14);
  for (const signo of [-1, 1]) {
    v.linea([[signo * x, -y - (x < 34 ? 11 : 2.5)], [signo * x, cotaLarga - 1]], COTA);
    v.linea([[-x - (y < 34 ? 12 : 2.5), signo * y], [-x - 16, signo * y]], COTA);
  }
  if (r.esquinas) {
    barrasEsquina(modelo, true, (pts, superior) => barra(v, pts.map(([a, b]) => [a * k, b * k]), superior));
    // SO siempre es exterior cuando hay refuerzo. Acotar junto al borde sur.
    const fin = -x + r.esquinas.lado * k;
    v.linea([[fin, -y - 11], [fin, -y - 15]], COTA);
    dimension(v, [-x, -y - 14], [fin, -y - 14], r.esquinas.lado.toFixed(2), false, -4);
  }
  dimension(v, [-x, y + 22], [-x + extension * k, y + 22], 'Extensión ' + extension.toFixed(2), false, 2.5);
  dimension(v, [-x, cotaLarga], [x, cotaLarga], lb.toFixed(2), false, -5);
  dimension(v, [-y, -x - 15], [y, -x - 15], la.toFixed(2), true, -3);
  if (continuos.length) v.texto(-38, -76, 'Borde continuo · trazo doble');
  if (continuos.length < 4) v.texto(38, -76, 'Borde discontinuo · trazo simple');
  v.texto(0, -84, 'Acero inferior · línea continua     /     Acero superior · línea discontinua');
  return v;
}

function seccion({ d: { la, h, recubrimiento = 20 }, extension, diametro, barras, r }) {
  const escala = elegirEscala(Math.max(la * 1000 / (r.esquinas ? 80 : 165), h / 26));
  const x = la * 500 / escala, y = h / (2 * escala);
  const eje = y - (recubrimiento + diametro / 2) / escala;
  const largo = extension * 1000 / escala;
  // Con la planilla ampliada, la sección queda bajo la isométrica.
  const centro = r.esquinas ? 87 : 148;
  const v = grupo([centro, -62], escala / 1000, 'SECCIÓN POR LA LUZ CORTA', 72);
  v.ancho = r.esquinas ? 94 : 206;
  const ajuste = r.esquinas ? 0 : -47;
  v.rotulos[0].p[0] += ajuste;
  v.texto(ajuste, 25, 'Escala 1:' + escala);
  v.linea(rectangulo(x, y), CONC);
  const hayBarra = borde => barras.some(b => b.vertical && b.bordes.includes(borde));
  if (hayBarra(null)) barra(v, [[-x, -eje], [x, -eje]], false);
  for (const lado of [-1, 1]) {
    if (hayBarra(lado < 0 ? 'S' : 'N')) barra(v, [[lado * x, eje], [lado * (x - largo), eje]], true);
  }
  for (const u of [-x, -x + largo]) v.linea([[u, y + 1], [u, y + 7]], COTA);
  dimension(v, [-x, y + 6], [-x + largo, y + 6], '');
  v.texto(Math.max(-29, -x + largo / 2), y + 10, extension.toFixed(2) + ' m');
  v.texto(0, -y - 8, 'h = ' + h + ' mm');
  v.texto(0, -y - 15, 'Recubrimiento ' + recubrimiento + ' mm');
  return v;
}

function isometrica(perfil, profundidad, modelo, corte, camara, piezas = []) {
  const panel = modelo.r.armado;
  const v = grupo(panel ? [87, 42] : [69, 42], .01, 'VISTA ISOMÉTRICA', 98);
  v.ancho = panel ? 94 : 126;
  v.texto(0, 38, 'Sin escala');
  const caras = extruir(perfil, 0, profundidad, { relleno: '#CED4D9' });
  // En el perfil cóncavo los nervios pueden ocultar la loseta al ordenar por profundidad media.
  if (perfil.length > 4) {
    const cima = Math.max(...perfil.map(([, z]) => z));
    for (const cara of caras) if (cara.puntos3d.every(([, , z]) => z === cima)) cara.orden = 1;
  }
  const { d, r, barras, diametro } = modelo;
  const acero = [];
  const eje = (d.h / 2 - (d.recubrimiento ?? 20) - diametro / 2) / 1000;
  if (camara && panel) {
    // Apoyos perimetrales esquemáticos, sin dimensionar las vigas.
    const z = -d.h / 2000, a = d.la / 2;
    for (const lado of [-1, 1]) {
      const borde = lado * a, interior = lado * (a - .12);
      caras.push(...extruir([[borde, z], [interior, z], [interior, z - .25], [borde, z - .25]],
        0, d.lb, { relleno: '#758994' }));
      const x = lado < 0 ? 0 : d.lb - .12;
      caras.push(...extruir(rectangulo(a, .125).map(([u, t]) => [u, t + z - .125]),
        x, x + .12, { relleno: '#758994' }));
    }
  }
  if (camara && r.tipoVigueta) {
    v.texto(0, 32, 'Viguetas · complementos · malla esquemática');
    for (const { perfil, vigueta } of piezas) {
      const retiro = vigueta ? -d.apoyo / 1000 : r.macizado;
      if (2 * retiro < profundidad) caras.push(...extruir(perfil, retiro, profundidad - retiro,
        { relleno: vigueta ? '#326887' : '#D49E63' }));
    }
  }
  if (r.nervio || (camara && r.tipoVigueta)) {
    if (r.nervio) v.texto(0, 32, 'Tres módulos · Malla esquemática');
    for (const { puntos: [[x, y]] } of corte.trazos.filter(t => t.radio)) {
      const u = (x - corte.centro[0]) * corte.factor, z = (y - corte.centro[1]) * corte.factor;
      acero.push([[0, u, z], [profundidad, u, z]]);
    }
    // Solo se conoce As y la separación máxima, sin diámetro adoptado.
    const z = (d.h - (d.hf ?? 50)) / 2000, a = 1.5 * d.s / 1000;
    const n = Math.ceil(profundidad * 1000 / r.loseta.sMax);
    for (let i = 0; i < n; i++) {
      const x = profundidad * (i + .5) / n;
      acero.push([[x, -a, z], [x, a, z]]);
    }
    if (camara) {
      const m = Math.ceil(2 * a * 1000 / r.loseta.sMax);
      for (let i = 0; i < m; i++) {
        const y = a * ((2 * i + 1) / m - 1);
        acero.push([[0, y, z], [profundidad, y, z]]);
      }
    }
  } else if (panel) {
    barrasEsquina(modelo, false, (pts, superior, vertical) => {
      const z = (superior ? 1 : -1) * (eje - (vertical ? 0 : diametro / 1000));
      acero.push(pts.map(([x, y]) => [d.lb / 2 + x, y, z]));
    });
    for (const { vertical, bordes, cantidad, s, longitud } of barras) {
      const n = cantidad / bordes.length;
      const fondo = eje - (vertical ? 0 : diametro / 1000);
      for (const lado of bordes) {
        const signo = lado === 'S' || lado === 'O' ? -1 : 1;
        const inicio = signo * (vertical ? d.la : d.lb) / 2;
        for (let i = 0; i < n; i++) {
          const u = (i - (n - 1) / 2) * s / 1000;
          acero.push([inicio, inicio - signo * longitud].map(t =>
            [d.lb / 2 + (vertical ? u : t), vertical ? t : u, lado ? fondo : -fondo]));
        }
      }
    }
  } else if (r.franjas) {
    for (const { trazos, cantidad, superior, s } of barras) {
      const n = cantidad / (trazos?.length ?? 1);
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * s / 1000;
        if (trazos) {
          for (const [a, b] of trazos) acero.push([a, b].map(y => [profundidad / 2 + u, y - d.ln / 2, superior ? eje : -eje]));
        } else {
          const z = (d.tramo === 'voladizo' ? 1 : -1) * (eje - diametro / 1000);
          acero.push([[0, u, z], [profundidad, u, z]]);
        }
      }
    }
  }
  if (r.esquinas) {
    modelo.refuerzo.forEach(({ posicion, s }, i) =>
      v.texto(0, -28 - 5 * i, posicion + ': Ø' + diametro + ' c/' + enCm(s) + ' cm'));
  }
  const { giro, elevacion } = camara ?? {};
  return proyectarArmado(v, caras, acero, { ...(r.esquinas ? { alto: 60 } : r.nervio || piezas.length ? { alto: 74, cima: 28 } : {}), giro, elevacion });
}

function seccionTramo(largo, h) {
  const escala = elegirEscala(Math.max(largo * 1000 / 226, h / 36));
  const v = grupo([0, -50], escala / 1000, 'SECCIÓN', 86);
  v.ancho = 266;
  v.texto(0, 33, 'Escala 1:' + escala);
  return { v, k: 1000 / escala };
}

function circulo(v, x, y, diametro) {
  v.linea([[x, y]], ACERO);
  v.trazos.at(-1).radio = diametro / (2000 * v.factor);
}

function plantaTramo({ d: { ln, s }, ancho, nervios, barras, r }, previa = false) {
  const escala = elegirEscala(Math.max(ln * 1000 / 105, ancho * 1000 / 60));
  const k = 1000 / escala, x = ln * k / 2, y = ancho * k / 2;
  const v = grupo([-64, 42], 1 / k, 'PLANTA', 98);
  v.ancho = 136;
  v.texto(0, 38, 'Escala 1:' + escala);
  v.linea(rectangulo(x, y), CONC);
  for (const lado of [-1, 1]) {
    v.linea([[lado * x, -y - 1], [lado * x, -y - 7]], COTA);
    v.linea([[x + 1, lado * y], [x + 8, lado * y]], COTA);
  }
  if (!nervios) {
    // Una barra representativa de cada familia y su dirección de reparto.
    for (const [i, { trazos, superior }] of barras.entries()) {
      if (!trazos) {
        barra(v, [[0, -y], [0, y]], false);
        v.texto(4, y - 5, 'P' + (i + 1));
        continue;
      }
      const z = (superior ? 1 : -1) * y / 3;
      for (const [a, b] of trazos) barra(v, [[a * k - x, z], [b * k - x, z]], superior);
      v.texto(trazos[0][0] * k - x + 4, z + 2, 'P' + (i + 1));
    }
  }
  for (let i = 0; i < nervios; i++) {
    const z = (i - (nervios - 1) / 2) * s / escala;
    v.linea([[-x, z], [x, z]], COTA, [3, 1.5]);
  }
  if (previa && nervios) {
    const tipo = r.tipoVigueta ? 'Vigueta ' + r.tipoVigueta : 'Nervio';
    v.texto(0, 36, tipo + ' · ejes cada ' + s.toFixed(0) + ' mm');
  }
  dimension(v, [-x, -y - 6], [x, -y - 6], 'Luz ' + ln.toFixed(2) + ' m', false, -5);
  dimension(v, [-y, x + 7], [y, x + 7], ancho.toFixed(2) + ' m', true, 5);
  return v;
}

function corteTramo(modelo, pieza) {
  const { r } = modelo;
  const dibujar = r.tipoVigueta ? planoVigueta : r.nervio ? planoNervada : planoUnaDireccion;
  return dibujar(modelo, { seccion: seccionTramo, circulo, rectangulo, barra, pieza });
}

function datosTramo(modelo) {
  const { d, r, nervios, extension } = modelo;
  const { titulo, subtitulo, perfil, profundidad, corte, rotulos, notas } = corteTramo(modelo);
  const detalle = grupo([198, -60], .01, 'ARMADO', 72);
  detalle.ancho = 114;
  detalle.tabla = true;
  detalle.texto(0, -32, r.cumple ? 'Cumple' : 'No cumple', 2.8);
  rotulos.forEach((t, i) => {
    const y = 23 - i * 8;
    detalle.texto(0, y, t);
    detalle.linea([[-52, y - 2], [52, y - 2]], COTA);
  });
  if (!r.tipoVigueta) detalle.texto(0, -25, 'Recubrimiento ' + (d.recubrimiento ?? 20) + ' mm');
  const filas = cargasTramo(r);
  if (r.tipoVigueta) filas.push(['Momento Mu', r.Mu.toFixed(2), 'kN·m/m'], ['Cortante Vu', r.Vu.toFixed(1), 'kN']);
  else cortanteYEspesor(r, filas, []);
  return {
    titulo, subtitulo, notas,
    grupos: [plantaTramo(modelo), corte, isometrica(perfil, profundidad, modelo, corte), detalle],
    filas: [['Tramo', d.tramo], ...(nervios ? [['Nervios', String(nervios)]] : []),
      ...(d.tramo === 'simple' ? [] : [['Extensión superior', extension.toFixed(2) + ' m']]),
      ...filas.map(([nombre, valor, unidad]) => [nombre, valor + ' ' + unidad])],
  };
}

function datosPanel(modelo) {
  const { d, r, barras } = modelo;
  return {
    titulo: 'LOSA EN DOS DIRECCIONES', subtitulo: 'Armado del panel sobre vigas o muros',
    grupos: [planta(modelo), seccion(modelo), isometrica(rectangulo(d.la / 2, d.h / 2000), d.lb, modelo)],
    filas: [['Caso de bordes', String(d.caso)], ['Carga mayorada qu', r.qu.toFixed(2) + ' kN/m²', true],
      ...barras.map(b => ['M · ' + b.posicion, b.M.toFixed(2) + ' kN·m/m']),
      ['Acero mínimo', r.AsMin.toFixed(2) + ' mm²/m'], ['Espesor mínimo', r.hMinimo.toFixed(2) + ' mm']],
    notas: ['Armado de la franja central por el método de coeficientes (NSR-10 C.13.9).',
      r.esquinas ? 'Esquinas ' + r.esquinas.cuales.join(', ') + ' con refuerzo de lado lb/5. La extensión indicada corresponde a las barras de borde.' :
        'La longitud de las barras superiores es un dato del proyectista.',
      'Anclajes, empalmes, ganchos y el armado de las franjas de borde los define el calculista.'],
  };
}

function figura(v, P) {
  // El render común conoce las cotas y los rótulos. Asignar los grosores estructurales en papel.
  const anchos = { [CONC]: .70, [ACERO]: .35, [ISO]: .13 };
  const dibujo = v.trazos.filter(t => t.capa !== COTA).map(({ puntos, capa, relleno, trazo, contorno, radio }) => {
    if (radio) {
      const [x, y] = P(...puntos[0]);
      return `<circle cx="${x}" cy="${y}" r="${radio}" fill="#B52323"/>`;
    }
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    if (relleno) return `<polygon points="${pts}" fill="${relleno}"/>`;
    const tipo = capa === CONC && [4, 8, 16].includes(puntos.length) ? 'polygon' : 'polyline';
    const patron = trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : '';
    return `<${tipo} points="${pts}" fill="none" stroke="${contorno ?? '#0E1B26'}" stroke-width="${capa === CONC && puntos.length === 8 ? .18 : anchos[capa]}"${patron}/>`;
  }).join('');
  return dibujo + render({ ...v, trazos: v.trazos.filter(t => t.capa === COTA) }, P);
}

function datosPlanoLosa(modelo, meta = {}) {
  const { d, r } = modelo;
  const { titulo, subtitulo, grupos, filas, notas } = r.direcciones ? datosSinVigas(modelo, { barra, rectangulo }) : r.armado ? datosPanel(modelo) : datosTramo(modelo);
  const plano = componerLamina({
    titulo, subtitulo, escala: 'S/E', grupos,
    filas: [["Hormigón f'c / acero fy", (d.fc ?? 21) + ' / ' + (d.fy ?? 420) + ' MPa'], ...filas,
      ['Verificación global', r.cumple ? 'Cumple' : 'No cumple'], ['Norma', 'ACI 318-08, según NSR-10 Título C']],
    notas: ['Cotas en metros salvo indicación. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).', ...notas],
    cajetin: { proyecto: meta.proyecto || 'Losas', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'LO-01', ...datosRevision({ ...meta, version }) },
  }, figura, r.tipoVigueta ? null : require('./acerosLosa').acerosLosaCsv(modelo, true));
  if (r.direcciones && modelo.refuerzo?.length) {
    // Reservar el cuadro de revisiones aun con tres tipos de apoyo y seis portaestribos.
    const { textos, lineas } = plano.complemento;
    const y = textos.find(t => t.valor === 'PLANILLA DE ACEROS').p[1];
    const nota = textos.find(t => t.valor.startsWith('Longitudes rectas'));
    nota.valor = 'Estribos y barras ext. incluyen su gancho. Sin empalmes.';
    const fondo = nota.p[1];
    const factor = Math.min(1, (221 - y) / (fondo - y));
    const ajustar = p => { p[1] = y + factor * (p[1] - y); };
    for (const t of textos) if (t.p[0] >= 292 && t.p[1] > y && t.p[1] <= fondo) {
      ajustar(t.p);
      // La letra no se reduce. Se baja para centrarla entre las dos líneas de su renglón.
      t.p[1] += 2.4 * (1 - factor);
    }
    for (const linea of lineas) if (linea[0][0] === 290 && linea[0][1] > y) linea.forEach(ajustar);
  }
  return plano;
}

// La nota común supone barras rectas. Con gancho de borde, la longitud ya lo incluye.
function personalizar(texto, modelo) {
  if (modelo?.barras?.some(f => f.gancho)) {
    texto = texto.replace('Longitudes rectas, sin ganchos, empalmes ni anclajes.', 'Las de borde (ext) incluyen su gancho. Sin empalmes.');
  }
  return texto.replaceAll('FRAVA Canal v', 'FRAVA Losa v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoLosaHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoLosa(...args)).html, args[0]);
}

function planoLosaDxf(...args) {
  const datos = datosPlanoLosa(...args);
  const { dxf } = dxfLaminaComun(datos);
  // Cerrar rectángulos, perfiles de tres nervios y T invertidas. Trazo fino para las T.
  return personalizar(circulosDxf(dxf, datos.grupos[1]), args[0])
    .replace(/(  8\nS-CONC\n100\nAcDbPolyline\n 90\n(?:4|8|16)\n 70\n)0\n/g, (_, cabecera) => cabecera + '1\n')
    .replace(/(  8\nS-CONC\n)(100\nAcDbPolyline\n 90\n8\n)/g, '$1370\n18\n$2');
}

function directo({ l1, l2, ln }, r, planta) {
  const k = Math.min(120 / l1, 90 / l2), x = l1 * k / 2, y = l2 * k / 2;
  const v = grupo([0, 0], 1 / k, planta ? 'FRANJAS DE DISEÑO' : 'CORTE ENTRE EJES', planta ? 128 : 62);
  v.ancho = 160;
  if (planta) {
    const a = r.anchoFranjaCentral * k / 2;
    v.linea(rectangulo(x, y), CONC);
    for (const signo of [-1, 1]) {
      v.linea([[-x, signo * a], [x, signo * a]], COTA, [3, 1]);
      v.texto(0, signo * (a + y) / 2 + 1, '½ franja de columna');
      for (const u of [-x, x]) v.linea(rectangulo(2, 2).map(([i, j]) => [u + i, signo * y + j]), CONC);
    }
    v.texto(0, 1, 'Central · ' + r.anchoFranjaCentral.toFixed(2) + ' m');
    dimension(v, [-y, x + 6], [y, x + 6], 'l2 = ' + l2.toFixed(2) + ' m', true, 5);
  } else {
    v.linea(rectangulo(x, 2), CONC);
    for (const u of [-x, x]) v.linea([[u - 2, -2], [u - 2, -12], [u + 2, -12], [u + 2, -2]], CONC);
    dimension(v, [-ln * k / 2, 10], [ln * k / 2, 10], 'ln = ' + ln.toFixed(2) + ' m', false, 5);
    v.texto(0, -9, 'Espesor esquemático');
  }
  const nivel = planta ? -y - 6 : -19;
  dimension(v, [-x, nivel], [x, nivel], 'l1 = ' + l1.toFixed(2) + ' m', false, -5);
  return v;
}

function transversalMaciza({ ancho, d, barras, diametro }) {
  const { v, k } = seccionTramo(ancho, d.h);
  const x = ancho * k / 2, y = d.h * k / 2000;
  const eje = y - ((d.recubrimiento ?? 20) + diametro / 2) * k / 1000;
  v.linea(rectangulo(x, y), CONC);
  for (const { trazos, superior, s, cantidad } of barras) {
    if (!trazos) {
      const z = (d.tramo === 'voladizo' ? 1 : -1) * (eje - diametro * k / 1000);
      barra(v, [[-x, z], [x, z]], false);
    } else if (trazos.some(([a, b]) => a <= d.ln / 2 && b >= d.ln / 2)) {
      const n = cantidad / trazos.length;
      for (let i = 0; i < n; i++) circulo(v, (i - (n - 1) / 2) * s * k / 1000, superior ? eje : -eje, diametro);
    }
  }
  dimension(v, [-x, -y - 9], [x, -y - 9], ancho.toFixed(2) + ' m', false, -5);
  v.texto(0, y + 9, 'Centro del tramo · h = ' + d.h + ' mm');
  return v;
}

function grupoLosa(calculo, id, opciones) {
  const { entrada: d, resultado: r } = calculo;
  const { armadoLosa, armadoTramo, trazosLongitudinales } = require('./acerosLosa');
  if (r.direcciones) return vistasSinVigas(armadoSinVigas(calculo), { barra, rectangulo }, id, opciones);
  if (r.Mo != null) return directo(d, r, id === 'planta');
  const tipo = r.armado ? 'panel' : r.nervio ? 'nervada' : r.tipoVigueta ? 'vigueta' : 'unaDireccion';
  const { ancho, extension } = medidasEsquema(tipo, d, opciones);
  if (r.armado) {
    const modelo = armadoLosa(calculo, extension, true);
    if (id === 'planta') return planta(modelo);
    if (id === 'perfil') return seccion(modelo);
    return isometrica(rectangulo(d.la / 2, d.h / 2000), d.lb, modelo, null, opciones);
  }
  const modelo = armadoTramo(calculo, ancho, extension, true);
  if (id === 'planta') return plantaTramo(modelo, true);
  if (id === 'transversal' && r.franjas) return transversalMaciza(modelo);
  if (id === 'perfil' && r.nervio) {
    // Corte longitudinal por el eje de un nervio.
    const barras = [];
    trazosLongitudinales(d, modelo.extension, r.nervio, (posicion, f, longitud, trazos, superior) => {
      if (superior ? f.As : f.barras) barras.push({ posicion, trazos, superior });
    });
    return planoUnaDireccion({ ...modelo, barras }, { seccion: seccionTramo, barra, circulo, rectangulo }).corte;
  }
  const piezas = [];
  const { corte, perfil, profundidad } = corteTramo(modelo,
    id === '3d' ? (perfil, vigueta) => piezas.push({ perfil, vigueta }) : undefined);
  if (id !== '3d') return corte;
  return isometrica(perfil, profundidad, modelo, corte, opciones, piezas);
}

function vistaLosa(caso, id, opciones = {}) {
  if (!caso?.ok) return null;
  const v = grupoLosa(caso, id, opciones);
  // La memoria imprime a 178 mm de ancho y no conserva la escala de la lámina.
  v.rotulos = v.rotulos.filter(t => !t.valor.startsWith('Escala 1:'));
  // En el panel cada barra lleva solo su marca; la nota de la vista dice qué es cada una.
  if (id === 'planta' && caso.resultado.armado) {
    v.rotulos = v.rotulos.map(t => ({ ...t, valor: t.valor.replace(/^(P\d) · .*/, '$1') }));
  }
  if (opciones.impresa) {
    for (const t of v.rotulos) t.h = Math.max(t.h, v.ancho * 1.9 / 178);
  }
  return svgGrupo(v, figura);
}

module.exports = { vistaLosa, datosPlanoLosa, planoLosaHtml, planoLosaDxf };
