const { enCm, num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { proyectarArmado, extruir, svgGrupo } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { completar, inicial } = require('../ui/datos');
const { dimensionesColumna } = require('../calc/seccion');
const { calcularDiagrama } = require('../calc/diagrama');
const { verificarColumna } = require('../calc/verificar');
const { despiece, errorObra, veredictoColumna, separacionInicial } = require('./acerosColumna');
const { esAxial } = require('./materialesAxial');
const { planoAxial, vistaAxial } = require('./planosAxial');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM';
const GRAF = 'C-ANNO-GRAF', FINO = 'C-ANNO-DIMS';
const nominal = '#536679', diseno = '#076958', rojo = '#B42318';

function refuerzo(caso) {
  if (caso.tipo !== 'transversal') return despiece(caso);
  const d = caso.datos;
  const { b, h } = dimensionesColumna(d);
  // Sin recubrimiento especificado, dejar un margen solo para distinguir los contornos.
  return { cantidad: 0, barrasY: 0, estribo: d.diametroTransversal, diametro: d.diametroLongitudinal,
    recubrimiento: d.recubrimiento ?? Math.min(b, h) / 10, espiral: d.refuerzoTransversal === 'espiral', piezas: 5 };
}

function seccion(caso) {
  const { b, h, circular } = dimensionesColumna(caso.datos);
  const { barrasX, barrasY, recubrimiento, estribo, diametro, cantidad, espiral, grapas = [], sismo, sc } = refuerzo(caso);
  const escala = elegirEscala(Math.max(b / 70, h / (sismo && !espiral ? 52 : 60)));
  const v = grupo([-78, 38], escala / 1000, 'SECCIÓN', 106);
  v.ancho = 100;
  const ilustrativo = caso.tipo === 'transversal' && caso.datos.recubrimiento == null;
  v.texto(0, 43, ilustrativo ? 'Posición ilustrativa del estribo' : 'Escala 1:' + escala);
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
    if (espiral) v.texto(0, 37, (caso.tipo === 'transversal' ? '1.5' : '1,5') + ' vueltas adicionales por extremo (C.7.10.4.4)', 2);
    if (!ilustrativo) v.texto(0, y + 4, 'Recubrimiento ' + recubrimiento + ' mm');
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
    for (const { trazos } of grapas) for (const puntos of trazos) {
      v.linea(puntos.map(p => p.map(u => u / v.factor)), ACERO);
      v.trazos.at(-1).contorno = '#B52323';
    }
    dimension(v, [-x, -y - 5], [x, -y - 5], (b / 1000).toFixed(2), false, -4);
    dimension(v, [-y, x + 5], [y, x + 5], (h / 1000).toFixed(2), true, 4);
    if (!ilustrativo) {
      dimension(v, [-x, y + 4], [-x + rec, y + 4], '');
      v.texto(-x + rec + 10, y + 5, recubrimiento + ' mm');
    }
  }
  if (caso.tipo === 'nudo') {
    v.texto(0, -y - 15, cantidad + ' Ø' + diametro + ' · Columna');
    v.texto(0, -y - 21, caso.resultado.cumplePaso ? 'P1 · Estribos Ø' + estribo + ' c/' + enCm(caso.separacionEstribos) + ' cm' +
      grapas.map((g, i) => ' · P' + (i + 2) + ' × ' + g.trazos.length + ' ' + g.eje).join('') : 'Sin paso admisible');
    return v;
  }
  if (cantidad) v.texto(0, -y - 15, 'P1 · ' + cantidad + ' Ø' + diametro);
  const transversal = espiral ? `Espiral Ø${estribo} paso `
    : `Estribos${circular ? ' circulares' : ''} Ø${estribo} c/`;
  const apoyo = grapas.map((g, i) => ' · P' + (i + 3) + ' ' + g.trazos.length + (g.trazos.length === 1 ? ' grapa ' : ' grapas ') + g.eje).join('');
  if (sismo && !espiral) {
    v.texto(0, -y - 20, 'P2 · Ø' + estribo + apoyo);
    v.texto(0, -y - 25, rotuloZonas(sc, caso.separacionEstribos));
  } else v.texto(0, -y - 21, 'P2 · ' + transversal + enCm(caso.separacionEstribos, 1) + ' cm' + apoyo);
  return v;
}

function rotuloZonas(sc, s) {
  return sc ? `c/${enCm(sc, 1)} cm en Lo · c/${enCm(s, 1)} cm en el centro` : 'Sin separación admisible en Lo';
}

function isometrica(caso, escena, corte, opciones) {
  const { datos, altura, tipo } = caso;
  const { b, h, circular } = tipo === 'madera' ? { b: datos.diametro, circular: !!datos.diametro }
    : escena ? {} : dimensionesColumna(datos);
  const v = grupo(corte ? [193, -60] : [-78, -55], .01, 'VISTA ISOMÉTRICA', corte ? 78 : 72);
  v.ancho = 100;
  v.texto(0, v.alto / 2 - 11, 'Sin escala');
  if (!corte) v.texto(33, -6, 'H = ' + altura.toFixed(2) + ' m');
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
    const x = b / 2000, y = h / 2000;
    caras = extruir([[-y, 0], [y, 0], [y, altura], [-y, altura]], -x, x, material);
  }
  if (!corte) return proyectarArmado(v, caras, [], opciones);
  const { estribo, recubrimiento, espiral, piezas, nivel, grapas = [] } = refuerzo(caso);
  const e = (recubrimiento + estribo / 2) / 1000;
  const x = b / 2000 - e, y = h / 2000 - e;
  const barras = corte.trazos.filter(t => t.capa === ACERO && !t.contorno).slice(1).map(({ puntos: [a, b] }) => {
    const centro = a.map((u, i) => ((u + b[i]) / 2 - corte.centro[i]) * corte.factor);
    return [[...centro, 0], [...centro, altura]];
  });
  const paso = caso.separacionEstribos / 1000;
  const anillo = (i, z) => [x * Math.cos(i * Math.PI / 12), x * Math.sin(i * Math.PI / 12), z];
  if (espiral) {
    const n = Math.ceil(24 * altura / paso);
    for (let i = 0; i < n; i += 24) {
      barras.push(Array.from({ length: Math.min(24, n - i) + 1 }, (_, j) => {
        const z = Math.min(altura, (i + j) * paso / 24);
        return anillo(z * 24 / paso, z);
      }));
    }
  } else for (let i = 0; i < piezas; i++) {
    const z = nivel ? nivel(i) / 1000 : altura / 2 + (i - (piezas - 1) / 2) * paso;
    barras.push(circular ? Array.from({ length: 25 }, (_, j) => anillo(j, z))
      : [[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z],[-x,-y,z]]);
    for (const { trazos } of grapas) for (const [a, b] of trazos) {
      // El vértice central distingue las grapas de las longitudinales al rotular P1 y P2.
      const centro = a.map((u, j) => (u + b[j]) / 2);
      barras.push([a, centro, b].map(p => [...p, z]));
    }
  }
  proyectarArmado(v, caras, barras, opciones);
  const local = p => p.map((u, i) => u - v.centro[i]);
  const limites = v.trazos.filter(t => t.relleno).flatMap(t => t.puntos.map(local));
  const extremos = limites.map(p => p[1]);
  const derecha = Math.max(...limites.map(p => p[0]));
  const cota = Math.min(43, Math.max(39, derecha + 6));
  const pie = Math.min(...extremos), cima = Math.max(...extremos);
  for (const nivel of [pie, cima]) {
    const borde = Math.max(...limites.filter(p => p[1] === nivel).map(p => p[0]));
    v.linea([[borde + 1, nivel], [cota + 1, nivel]], FINO);
  }
  dimension(v, [pie, cota], [cima, cota], 'H = ' + altura.toFixed(2) + ' m', true, 4);
  const acero = v.trazos.filter(t => t.capa === ACERO);
  for (const [id, nivel] of [['P1', 9], ['P2', -13]]) {
    const candidatos = acero.filter(t => id === 'P1' ? t.puntos.length === 2 : t.puntos.length > 3);
    const puntos = candidatos.flatMap(t => {
      const [a, b] = t.puntos.map(local);
      if (id === 'P2') return t.puntos.map(local);
      return [[a[0], Math.max(Math.min(a[1], b[1]), Math.min(nivel, Math.max(a[1], b[1])))]];
    });
    if (!puntos.length) continue;
    const distancia = ([x, y]) => Math.hypot(x + 30, y - nivel);
    const destino = puntos.reduce((a, b) => distancia(a) < distancia(b) ? a : b);
    const x = Math.max(-45, destino[0] - 23);
    v.linea([[x + 3, destino[1]], destino], FINO);
    v.texto(x, destino[1] - 1, id);
  }
  return v;
}

function elevacionArmada(caso, corte) {
  const { b } = dimensionesColumna(caso.datos);
  const { recubrimiento, espiral, piezas, nivel, sismo, sc } = refuerzo(caso);
  const zonas = sismo && !espiral;
  const paso = caso.separacionEstribos;
  const largo = zonas ? caso.altura * 1000 : Math.min(caso.altura * 1000, 4 * paso);
  const escala = elegirEscala(Math.max(b / 60, largo / (zonas ? 40 : 48)));
  const v = grupo([-78, -55], escala / 1000, 'DETALLE TRANSVERSAL', 72);
  v.ancho = 104;
  v.texto(0, 25, 'Escala 1:' + escala + (zonas ? ' · Altura completa' : ' · Tramo representativo'));
  const x = b / (2 * escala), y = largo / (2 * escala), a = x - recubrimiento / escala;
  v.linea([[-x,-y-5],[x,-y-5],[x,y-5],[-x,y-5]], CONC);
  const linea = pts => {
    v.linea(pts, ACERO);
    v.trazos.at(-1).contorno = '#B52323';
  };

  const ejes = corte.trazos.filter(t => t.capa === ACERO && !t.contorno).slice(1).map(({ puntos: [a, b] }) =>
    ((a[0] + b[0]) / 2 - corte.centro[0]) * corte.factor * 1000 / escala);
  for (const lado of new Set(ejes)) linea([[lado, -y - 5], [lado, y - 5]]);
  if (zonas) {
    const Lo = sismo.longitudConfinada;
    v.texto(0, 19, rotuloZonas(sc, paso));
    const pie = -y - 5, cota = x + 10;
    const fin = pie + Math.min(Lo, largo) / escala;
    for (const z of [pie, fin]) v.linea([[x + 1, z], [cota + 1, z]], FINO);
    dimension(v, [pie, cota], [fin, cota], 'Lo', true, 4);
    v.texto(0, -32, 'Lo = ' + Number(Lo.toFixed(2)) + ' mm por extremo');
    for (let i = 0; i < piezas; i++) {
      const z = pie + nivel(i) / escala;
      linea([[-a, z], [a, z]]);
    }
  }
  const n = zonas ? 0 : espiral ? Math.floor(largo / paso) : Math.min(piezas, 5);
  for (let i = 0; i < n; i++) {
    const z = (i - (n - (espiral ? 0 : 1)) / 2) * paso / escala - 5;
    linea([[-a, z], [a, z + (espiral ? paso / (2 * escala) : 0)]]);
  }
  if (sismo && espiral) v.texto(0, -34, 'Lo = ' + Number(sismo.longitudConfinada.toFixed(2)) + ' mm · Paso único');
  if (ejes.length) v.texto(-a - 6, -6, 'P1');
  v.texto(zonas ? -a - 6 : a + 5, -3, 'P2');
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
  v.texto(54, -61, 'φMn (kN·m)');
  v.linea([[X(0), -48], [X(0), 62]], FINO);
  v.linea([[X(0), Y(0)], [67, Y(0)]], FINO);
  for (let i = 0; i <= 4; i++) {
    const m = maxM * i / 4, p = maxP * i / 4;
    if (i) v.linea([[X(m), Y(0) - 1], [X(m), Y(0) + 1]], FINO);

    v.texto(X(m), -55, m.toFixed(1));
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
    const color = contorno ?? (capa === ACERO ? '#B52323' : '#0E1B26');
    if (!contorno && (capa === CONC || capa === ACERO || estructural) && pts.length === 2) {
      const [[x, y], [fin]] = pts;
      return `<circle cx="${(x + fin) / 2}" cy="${y}" r="${(fin - x) / 2}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
    }
    const tag = relleno || capa === CONC || (capa === ACERO && !contorno) || estructural || (capa === 'S-STEL-BRAC' && pts.length === 4) ? 'polygon' : 'polyline';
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
    ["f'c / fy", (d.fc ?? 21) + ' / ' + (d.fy ?? 420) + ' MPa'],
    ['Cuantía', (100 * r.cuantia).toFixed(2) + ' %'], ['Po', r.Po.toFixed(0) + ' kN'],
    ['φPn,máx', r.phiPnMax.toFixed(0) + ' kN', true],
    ['Factor axial máx. (C.10.3.6)', String(completar({ ...inicial.diagrama, ...d }).factorPnMax)],
    ['Altura', altura.toFixed(2) + ' m'], ['Norma', 'ACI 318-08, según NSR-10 Título C'],
  ];
  const notasEmpalme = [];
  if (carga) {
    const ver = verificarColumna(d);
    if (!ver.ok) throw new Error(ver.errores.join(' '));
    filas.push(['Pu', d.Pu + ' kN'], ['Mux / Muy', (d.Mux ?? 0) + ' / ' + (d.Muy ?? 0) + ' kN·m'],
      ['Pu/φPn', numeroVisible(ver.resultado.relacion), true]);
    caso = { ...caso, resultado: ver.resultado };
    const { sismo, cortante } = ver.resultado;
    if (sismo) {
      const maximo = sismo.separacionEmpalme;
      notasEmpalme.push((sismo.des ? 'DES' : 'DMO') + ' · Empalme en la mitad central.' +
        (maximo == null ? '' : ' Separación máxima en el empalme de ' + enCm(maximo, 1) + ' cm.'));
      if (!sismo.cumple) notasEmpalme.push('No cumple el confinamiento sísmico (C.21). Revise el armado.');
    }
    if (ver.resultado.cortante) {
      const ejes = ['Vux', 'Vuy'].filter(k => d[k]);
      filas.push([ejes.join(' / '), ejes.map(k => d[k]).join(' / ') + ' kN']);
      if ([cortante.x, cortante.y, sismo?.corteLo?.x, sismo?.corteLo?.y].some(t => t && !t.cumple)) {
        notasEmpalme.push('No cumple a cortante. Revise la sección y el armado (C.11.4.7.9).');
      }
    }
    const { traccion, longitud } = ver.resultado.detalle.empalme;
    notasEmpalme.push(`Empalme a ${traccion ? 'tracción clase B' : 'compresión'} de ${Math.ceil(longitud)} mm en todas las barras.`);
  }
  const { cumple, aviso } = veredictoColumna(d, carga ? caso.resultado : r, caso.separacionEstribos, 1);
  filas.push(['Veredicto', cumple ? 'Cumple' : 'No cumple', true]);
  if (aviso) notasEmpalme.unshift(aviso);
  const corte = seccion(caso);
  const grupos = [corte, interaccion(r, carga), isometrica(caso, null, corte), elevacionArmada(caso, corte)];
  const subtitulo = 'Armado y diagrama de interacción';
  return {
    titulo: d.seccion === 'circular' ? 'COLUMNA CIRCULAR' : 'COLUMNA RECTANGULAR', subtitulo, grupos, filas,
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      d.seccion === 'circular' && d.refuerzoTransversal === 'espiral'
        ? 'El paso de la espiral es dato del calculista (NSR-10 C.7.10 y C.21).'
        : caso.resultado?.sismo ? 'El paso central es dato de obra. En ambos extremos rige el confinamiento de C.21.'
        : 'La separación de estribos es dato del calculista (NSR-10 C.7.10 y C.21).',
      ...(d.refuerzoTransversal === 'espiral' ? [] : ['Primer estribo a no más de s/2 de la zapata o losa (C.7.10.5.4).']),
      ...notasEmpalme],
  };
}

function datosPlanoColumna(caso, meta = {}) {
  const nudo = caso.tipo === 'nudo';
  const plano = nudo ? require('./planosNudo').laminaNudo(caso, seccion(caso)) : esAxial(caso.tipo) ? planoAxial(caso) : planoHormigon(caso);
  return componerLamina({
    ...plano, escala: 'S/E',
    cajetin: { proyecto: meta.proyecto || caso.proyecto || 'Columnas', contenido: plano.subtitulo,
      elaborado: meta.usuario, fecha: meta.fecha, lamina: nudo ? 'NU-01' : 'CO-01', ...datosRevision({ ...meta, version }) },
  }, figura, esAxial(caso.tipo) || (nudo && !caso.resultado.cumplePaso) ? null : require('./acerosColumna').acerosCsv(caso));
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
    if (registro.includes('S-CONC-RBAR\n420\n')) return registro;
    if (!registro.includes(' 90\n2\n')) return registro.replace(' 70\n0\n', ' 70\n1\n');
    if (registro.includes('S-STEL-BRAC')) return registro;
    const [[, inicio, y], [, fin]] = registro.matchAll(/ 10\n([^\n]+)\n 20\n([^\n]+)\n/g);
    const cabecera = registro.split('100\nAcDbPolyline')[0].replace('LWPOLYLINE', 'CIRCLE');
    const centro = (Number(inicio) + Number(fin)) / 2;
    return cabecera + `100\nAcDbCircle\n 10\n${centro}\n 20\n${y}\n 30\n0\n 40\n${(fin - inicio) / 2}\n`;
  });
}

function perfilEsbeltez(d) {
  const v = grupo([0, 0], 1, 'DEFORMADA ESQUEMÁTICA', 110);
  v.ancho = 100;
  const { b } = dimensionesColumna(d);
  const x = Math.min(16, 36 * b / d.lu);
  v.linea([[-x,-36],[x,-36],[x,36],[-x,36]], CONC);
  v.linea([[0,-36],[0,36]], FINO, [2, 1]);
  v.linea(Array.from({ length: 49 }, (_, i) => {
    const t = i / 48;
    return [24 * Math.sin(Math.PI * t * (d.M1 < 0 ? 2 : 1)), 72 * t - 36];
  }), GRAF);
  dimension(v, [-36, 33], [36, 33], 'lu = ' + (d.lu / 1000).toFixed(2) + ' m', true, 4);
  v.texto(0, 40, 'M2 = ' + d.M2.toFixed(1) + ' kN·m', 3);
  v.texto(0, -43, 'M1 = ' + d.M1.toFixed(1) + ' kN·m', 3);
  return v;
}

function vistaColumna(tipo, caso, vista, opciones = {}) {
  if (!caso?.ok) return '';
  const d = caso.entrada;
  const obra = { ...caso, tipo, datos: d };
  if (tipo === 'nudo') {
    const { obraNudo, plantaNudo, alzado, conjunto } = require('./planosNudo');
    const modelo = obraNudo(caso);
    return svgGrupo(vista === 'perfil' ? alzado(modelo) : vista === 'planta' ? plantaNudo(modelo) :
      vista === 'seccion' ? seccion(modelo) : conjunto(modelo, opciones), figura);
  }
  if (tipo !== 'esbeltez' && tipo !== 'transversal' && Object.hasOwn(caso, 'altura') && !(Number.isFinite(caso.altura) && caso.altura > 0)) return '';
  if (d.armado && Object.hasOwn(caso, 'separacionEstribos') && errorObra(caso)) return '';
  if (esAxial(tipo)) {
    obra.altura ??= (d.L ?? d.longitudFisica ?? Math.max(d.Lx, d.Ly)) / 1000;
    return svgGrupo(vistaAxial(obra, vista, opciones), figura);
  }
  if (tipo === 'esbeltez') {
    if (vista === 'planta') return '';
    obra.altura = d.lu / 1000;
    return svgGrupo(vista === 'perfil' ? perfilEsbeltez(d) : isometrica(obra, null, null, opciones), figura);
  }
  if (tipo === 'transversal') {
    // Tramo de cuatro pasos. No se conoce el número de longitudinales.
    obra.altura = 4 * d.separacion / 1000;
    obra.separacionEstribos = d.separacion;
  }
  obra.altura ??= 3;
  obra.separacionEstribos ??= separacionInicial;
  const corte = seccion(obra);
  if (vista === 'planta') return svgGrupo(corte, figura);
  if (vista === '3d') {
    // Acotar el detalle de jaulas muy densas durante la edición del paso.
    const tramo = !obra.resultado?.sismo && obra.altura * 1000 / obra.separacionEstribos > 200;
    if (tramo) obra.altura = 200 * obra.separacionEstribos / 1000;
    const iso = isometrica(obra, null, corte, opciones);
    if (tramo) iso.rotulos[1].valor = 'Tramo representativo · Sin escala';
    return svgGrupo(iso, figura);
  }
  const perfil = elevacionArmada(obra, corte);
  if (!obra.resultado?.sismo) perfil.texto(0, -34, 'P2 · ' + enCm(obra.separacionEstribos, 1) + ' cm');
  return svgGrupo(perfil, figura);
}

module.exports = { vistaColumna, datosPlanoColumna, planoColumnaHtml, planoColumnaDxf };
