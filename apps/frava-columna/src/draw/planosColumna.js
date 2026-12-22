const { elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { escenaDatos, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { completar, inicial } = require('../ui/datos');
const { dimensionesColumna } = require('../calc/seccion');
const { calcularDiagrama } = require('../calc/diagrama');
const { verificarColumna } = require('../calc/verificar');
const { despiece, errorObra } = require('./acerosColumna');
const { esAxial } = require('./materialesAxial');
const { planoAxial } = require('./planosAxial');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM';
const GRAF = 'C-ANNO-GRAF', FINO = 'C-ANNO-DIMS';
const nominal = '#536679', diseno = '#076958', rojo = '#B42318';

function seccion(caso) {
  const { b, h, circular } = dimensionesColumna(caso.datos);
  const { barrasX, barrasY, recubrimiento, estribo, diametro, cantidad, espiral } = despiece(caso);
  const escala = elegirEscala(Math.max(b / 70, h / 60));
  const v = grupo([-78, 38], escala / 1000, 'SECCIÓN', 106);
  v.ancho = 100;
  v.texto(0, 43, 'Escala 1:' + escala);
  const x = b / (2 * escala), y = h / (2 * escala), rec = recubrimiento / escala;
  const radio = diametro / (2 * escala);
  const d = rec + estribo / escala + radio;
  // SVG y DXF comparten los extremos del diámetro de cada círculo.
  const barra = (px, py) => v.linea([[px - radio, py], [px + radio, py]], ACERO);
  if (circular) {
    v.linea([[-x, 0], [x, 0]], CONC);
    v.linea([[-x + rec, 0], [x - rec, 0]], ACERO);
    for (let i = 0; i < cantidad; i++) {
      const angulo = 2 * Math.PI * i / cantidad;
      barra((x - d) * Math.sin(angulo), (x - d) * Math.cos(angulo));
    }
    dimension(v, [-x, -y - 5], [x, -y - 5], 'D = ' + (b / 1000).toFixed(2), false, -4);
    if (espiral) v.texto(0, 37, 'Anclaje de la espiral: 1,5 vueltas adicionales en cada extremo (C.7.10.4.4)', 2);
    v.texto(0, y + 4, 'Recubrimiento ' + recubrimiento + ' mm');
  } else {
    for (const [a, z, capa] of [[x, y, CONC], [x - rec, y - rec, ACERO]]) {
      v.linea([[-a, -z], [a, -z], [a, z], [-a, z]], capa);
    }
    for (let i = 0; i < barrasY; i++) {
      const py = (y - d) * (1 - 2 * i / (barrasY - 1));
      const n = i === 0 || i === barrasY - 1 ? barrasX : 2;
      for (let j = 0; j < n; j++) {
        const px = (x - d) * (2 * j / (n - 1) - 1);
        barra(px, py);
      }
    }
    dimension(v, [-x, -y - 5], [x, -y - 5], (b / 1000).toFixed(2), false, -4);
    dimension(v, [-y, x + 5], [y, x + 5], (h / 1000).toFixed(2), true, 4);
    dimension(v, [-x, y + 4], [-x + rec, y + 4], '');
    v.texto(-x + rec + 10, y + 5, recubrimiento + ' mm');
  }
  v.texto(0, -45, cantidad + ' Ø' + diametro);
  const transversal = espiral ? `Espiral Ø${estribo} paso `
    : `Estribos${circular ? ' circulares' : ''} Ø${estribo} c/`;
  v.texto(0, -51, transversal + caso.separacionEstribos + ' mm');
  return v;
}

function isometrica({ datos, altura, tipo }, escena) {
  const { b, h, circular } = tipo === 'madera' ? { b: datos.diametro, circular: !!datos.diametro }
    : escena ? {} : dimensionesColumna(datos);
  const v = grupo([-78, -55], .01, 'VISTA ISOMÉTRICA', 72);
  v.ancho = 100;
  v.texto(0, 26, 'Sin escala');
  v.texto(27, -6, 'H = ' + altura.toFixed(2) + ' m');
  const material = { relleno: tipo === 'madera' ? '#DAAC75' : '#CED4D9' };
  let caras = escena;
  if (!caras && circular) {
    const radio = b / 2000;
    const base = Array.from({ length: 24 }, (_, i) => {
      const a = 2 * Math.PI * i / 24;
      return [radio * Math.cos(a), radio * Math.sin(a)];
    });
    // extruir avanza en X. Orientar el eje de la columna en Z.
    caras = extruir(base, 0, altura, material).map(cara => ({
      ...cara, puntos3d: cara.puntos3d.map(([z, x, y]) => [x, y, z]),
    }));
  } else if (!caras) {
    caras = extruir([[0, 0], [h / 1000, 0], [h / 1000, altura], [0, altura]], 0, b / 1000, material);
  }
  const { poligonos } = escenaDatos(caras, { ancho: 66, alto: 58, margen: 2 });
  for (const { puntos, relleno } of poligonos) {
    const vertices = puntos.map(([x, y]) => [x - 43, 23 - y]);
    v.linea(vertices, ISO, undefined, relleno);
    v.linea([...vertices, vertices[0]], ISO);
  }
  return v;
}

function interaccion(r, carga) {
  const v = grupo([52, 0], .01, 'DIAGRAMA DE INTERACCIÓN', 182);
  v.ancho = 154;
  v.texto(0, 80, 'Sin escala');
  const { curva, balanceado, traccionControlada, phiPnMax } = r;
  const mu = Math.abs(carga?.Mux ?? 0);
  const puntos = [...curva, balanceado, traccionControlada].sort((a, b) => b.c - a.c);
  const maxM = Math.max(mu, ...puntos.map(p => p.Mn));
  const maxP = Math.max(carga?.Pu ?? 0, phiPnMax, ...puntos.map(p => p.Pn));
  const minP = r.traccionPura.Pn;
  const X = m => -54 + 118 * m / maxM;
  const Y = p => -48 + 108 * (p - minP) / (maxP - minP);
  v.texto(-53, 66, 'φPn (kN)');
  v.texto(53, -61, 'φMn (kN·m)');
  v.linea([[X(0), -48], [X(0), 62]], FINO);
  v.linea([[X(0), Y(0)], [67, Y(0)]], FINO);
  for (let i = 0; i <= 4; i++) {
    const m = maxM * i / 4, p = maxP * i / 4;
    if (i) v.linea([[X(m), Y(0) - 1], [X(m), Y(0) + 1]], FINO);
    v.linea([[X(m), -48], [X(m), -50]], FINO);
    v.texto(X(m), -54, m.toFixed(1));
    v.linea([[-56, Y(p)], [-54, Y(p)]], FINO);
    v.texto(-65, Y(p) - 1, p.toFixed(0));
  }
  if (Y(0) > -42) v.texto(-65, -49, minP.toFixed(0));

  function trazar(vertices, color, capa = GRAF) {
    v.linea(vertices, capa);
    v.trazos.at(-1).contorno = color;
  }
  trazar(curva.map(p => [X(p.Mn), Y(p.Pn)]), nominal);
  const reducida = [[X(0), Y(phiPnMax)]];
  for (const [i, p] of puntos.entries()) {
    const previo = puntos[i - 1];
    if (previo?.phiPn > phiPnMax && p.phiPn < phiPnMax) {
      const t = (phiPnMax - p.phiPn) / (previo.phiPn - p.phiPn);
      reducida.push([X(p.phiMn + t * (previo.phiMn - p.phiMn)), Y(phiPnMax)]);
    }
    if (p.phiPn <= phiPnMax) reducida.push([X(p.phiMn), Y(p.phiPn)]);
  }
  reducida.push([X(0), Y(r.traccionPura.phiPn)]);
  trazar(reducida, diseno);
  for (const [x, color, nombre] of [[-30, nominal, 'Nominal'], [14, diseno, 'Diseño']]) {
    trazar([[x, 73], [x + 10, 73]], color, FINO);
    v.texto(x + 22, 72, nombre);
  }
  v.texto(0, -69, 'φPn,máx = ' + phiPnMax.toFixed(0) + ' kN');
  // Símbolos en la leyenda para que los textos no tapen puntos cercanos.
  const marcas = [
    [balanceado.phiMn, Math.min(balanceado.phiPn, phiPnMax), -60, 'Balanceado', [[-1.5,-1.5],[1.5,-1.5],[1.5,1.5],[-1.5,1.5]]],
    [traccionControlada.phiMn, Math.min(traccionControlada.phiPn, phiPnMax), -21, 'Tracción controlada', [[0,2],[2,-1.5],[-2,-1.5]]],
  ];
  if (carga) marcas.push([mu, carga.Pu, 32, 'Pu = ' + carga.Pu.toFixed(0) + ' kN', [[0,2],[2,0],[0,-2],[-2,0]]]);
  for (const [m, p, x, nombre, forma] of marcas) {
    for (const [a, z] of [[X(m), Y(p)], [x, -79]]) {
      trazar([...forma, forma[0]].map(([dx, dy]) => [a + dx, z + dy]), rojo, FINO);
    }
    v.texto(x + 20, -80, nombre);
  }
  if (carga?.Muy) v.texto(0, -87, 'Proyección sobre X · |Mux| y Pu');
  return v;
}

function figura(v, P) {
  const finos = v.trazos.filter(t => t.capa === FINO);
  const dibujo = v.trazos.filter(t => t.capa !== FINO).map(({ puntos, capa, relleno, contorno }) => {
    const pts = puntos.map(p => P(...p));
    const estructural = capa === 'S-STEL' || capa === 'S-WOOD';
    const ancho = capa === CONC || estructural ? .70 : capa === ISO ? .13 : .35;
    const color = contorno ?? (capa === ACERO ? 'red' : '#0E1B26');
    if ((capa === CONC || capa === ACERO || estructural) && pts.length === 2) {
      const [[x, y], [fin]] = pts;
      return `<circle cx="${(x + fin) / 2}" cy="${y}" r="${(fin - x) / 2}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
    }
    const tag = relleno || capa === CONC || capa === ACERO || estructural || (capa === 'S-STEL-BRAC' && pts.length === 4) ? 'polygon' : 'polyline';
    return `<${tag} points="${pts.join(' ')}" fill="${relleno ?? 'none'}" stroke="${color}" stroke-width="${ancho}"/>`;
  }).join('');
  return dibujo + render({ ...v, trazos: finos }, P);
}

function planoHormigon(caso) {
  const { datos: d, tipo, altura } = caso;
  if (!['diagrama', 'verificar'].includes(tipo)) throw new Error('Indique diagrama o verificar.');
  const error = errorObra(caso);
  if (error) throw new Error(error);
  const diag = calcularDiagrama(d);
  if (!diag.ok) throw new Error(diag.errores.join(' '));
  const r = diag.resultado;
  const carga = tipo === 'verificar' ? d : null;
  const filas = [
    ["f'c", (d.fc ?? 21) + ' MPa'], ['fy', (d.fy ?? 420) + ' MPa'],
    ['Cuantía', (100 * r.cuantia).toFixed(2) + ' %'], ['Po', r.Po.toFixed(0) + ' kN'],
    ['φPn,máx', r.phiPnMax.toFixed(0) + ' kN', true],
    ['Factor axial máx. (C.10.3.6)', String(completar({ ...inicial.diagrama, ...d }).factorPnMax)],
    ['Altura', altura.toFixed(2) + ' m'], ['Norma', 'ACI 318-08, según NSR-10 Título C'],
  ];
  if (carga) {
    const ver = verificarColumna(d);
    if (!ver.ok) throw new Error(ver.errores.join(' '));
    filas.push(['Pu', d.Pu + ' kN'], ['Mux', (d.Mux ?? 0) + ' kN·m'], ['Muy', (d.Muy ?? 0) + ' kN·m'],
      ['Pu/φPn', ver.resultado.relacion.toFixed(3), true]);
  }
  const grupos = [seccion(caso), interaccion(r, carga), isometrica(caso)];
  const subtitulo = 'Armado y diagrama de interacción';
  return {
    titulo: d.seccion === 'circular' ? 'COLUMNA CIRCULAR' : 'COLUMNA RECTANGULAR', subtitulo, grupos, filas,
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      d.seccion === 'circular' && d.refuerzoTransversal === 'espiral'
        ? 'El paso de la espiral es dato del calculista (NSR-10 C.7.10 y C.21).'
        : 'La separación de estribos es dato del calculista (NSR-10 C.7.10 y C.21).'],
  };
}

function datosPlanoColumna(caso, meta = {}) {
  const plano = esAxial(caso.tipo) ? planoAxial(caso, isometrica) : planoHormigon(caso);
  return {
    ...plano, escala: 'S/E', figura: P => plano.grupos.map(v => figura(v, P)).join(''),
    cajetin: { proyecto: meta.proyecto || caso.proyecto || 'Columnas', contenido: plano.subtitulo,
      elaborado: meta.usuario, fecha: meta.fecha, lamina: 'CO-01', ...datosRevision({ ...meta, version }) },
  };
}

function rotular(texto) {
  return texto.replace('FRAVA Canal v', 'FRAVA Columna v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoColumnaHtml(...args) {
  return rotular(laminaA3Html(datosPlanoColumna(...args)).html);
}

function planoColumnaDxf(...args) {
  // Conservar los handles y coordenadas del escritor al cerrar los contornos
  // y convertir cada diámetro de barra en un círculo nativo.
  const { dxf } = dxfLaminaComun(datosPlanoColumna(...args));
  return rotular(dxf).replace(/^  0\nLWPOLYLINE\n[\s\S]*?(?=^  0\n)/gm, registro => {
    if (!/  8\nS-(?:CONC(?:-RBAR)?|WOOD|STEL(?:-BRAC)?)\n/.test(registro)) return registro;
    if (!registro.includes(' 90\n2\n')) return registro.replace(' 70\n0\n', ' 70\n1\n');
    if (registro.includes('S-STEL-BRAC')) return registro;
    const [[, inicio, y], [, fin]] = registro.matchAll(/ 10\n([^\n]+)\n 20\n([^\n]+)\n/g);
    const cabecera = registro.split('100\nAcDbPolyline')[0].replace('LWPOLYLINE', 'CIRCLE');
    const centro = (Number(inicio) + Number(fin)) / 2;
    return cabecera + `100\nAcDbCircle\n 10\n${centro}\n 20\n${y}\n 30\n0\n 40\n${(fin - inicio) / 2}\n`;
  });
}

module.exports = { datosPlanoColumna, planoColumnaHtml, planoColumnaDxf };
