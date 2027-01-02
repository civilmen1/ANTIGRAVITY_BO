const { revisarCuantias } = require('./cuantiasZapata');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { circulo } = require('../../../frava-agua/src/draw/vista3dAgua');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { svgGrupo, proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { armadoZapata, tieneArmado, perfilGancho } = require('./acerosZapata');
const { doblez } = require('../calc/union');
const { planoCombinada } = require('./planoCombinada');
const { planoPilote } = require('./planoPilote');
const { planoCabezal } = require('./planoCabezal');
const { estado } = require('./documentoZapata');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const gris = '#CED4D9', rojo = '#B52323';
const rect = (x, base, cima, c = 0) => [[c - x, base], [c + x, base], [c + x, cima], [c - x, cima]];

// Ejes de barra en mm de papel, simétricos respecto al centro de la zapata.
function posiciones({ cantidad, separacion }, escala) {
  return Array.from({ length: cantidad }, (_, i) => (i - (cantidad - 1) / 2) * separacion / escala);
}

// Las cuatro esquinas se conservan incluso con un número impar de pasadores.
// Cada pata sale hacia el exterior de la columna si hay sitio, o hacia el centro de la base.
function colocarPasadores({ pasadores = [], h, rec }, { columnas, ancho, fondo }) {
  return pasadores.flatMap(({ perfil, cantidad, db, d0, nx, ny }, i) => {
    const { x, cx, cy } = columnas[i];
    const retiro = (d0 ?? (rec + db / 2)) / 1000;
    const a = cx / 2 - (nx ? retiro : Math.min(retiro, cx / 4));
    const b = cy / 2 - (ny ? retiro : Math.min(retiro, cy / 4));
    const esquinas = [[-a, -b], [a, -b], [a, b], [-a, b]];
    const puntos = [];
    for (const [j, [u, v]] of esquinas.entries()) {
      const [finX, finY] = esquinas[(j + 1) % 4];
      const n = nx ? (j % 2 ? ny : nx) - 1 : Math.floor(cantidad / 4) + Number([0, 2, 1, 3][j] < cantidad % 4);
      for (let t = 0; t < n; t++) puntos.push([x + u + (finX - u) * t / n, v + (finY - v) * t / n]);
    }
    return puntos.map(([X, Y]) => {
      const alcance = (perfil.at(-1)[0] + rec + db / 2) / 1000;
      const sx = Math.sign(X - x) || 1, sy = Math.sign(Y) || 1;
      const dx = sx * X + alcance <= ancho / 2 ? sx : -sx;
      const dy = sy * Y + alcance <= fondo / 2 ? sy : -sy;
      return perfil.map(([u, z]) => [X + dx * u / Math.SQRT2 / 1000, Y + dy * u / Math.SQRT2 / 1000, h + z / 1000]);
    });
  });
}

function plantaZapata({ barras, db, pasadores = [] }, obra) {
  const { ancho: B, fondo: L, columnas } = obra;
  const escala = elegirEscala(Math.max(B * 1000 / 96, L * 1000 / (obra.franjas ? 58 : 96)));
  const k = 500 / escala, x = B * k, y = L * k;
  const v = grupo([x < 22 ? -68 : -61, obra.franjas ? -9 : 0], escala / 1000, 'PLANTA', 178);
  v.ancho = 136;
  v.texto(0, 78, 'Escala 1:' + escala);
  v.linea(rect(x, -y, y), CONC);
  obra.planta?.(v, 2 * k, y, posiciones);
  for (const [i, barra] of (obra.franjas ? [] : barras).entries()) {
    const a = barra.tramo * k;
    for (const p of posiciones(barra, escala)) {
      v.linea(i ? [[p, -a], [p, a]] : [[-a, p], [a, p]], ACERO);
    }
    const pos = posiciones(barra, escala)[0];
    if (i) {
      v.linea([[pos, a], [pos, a + 5]], COTA);
      v.texto(pos, a + 7, 'P2');
    } else {
      v.linea([[-a, pos], [-a - 6, pos]], COTA);
      v.texto(-a - 9, pos - 1, 'P1');
    }
    v.texto(0, -y - 18 - 6 * i, `P${i + 1} · Barras en ${barra.eje}: ${barra.cantidad} Ø${db} c/${enCm(barra.separacion, 1)} cm`, 2.7);
  }
  for (const col of columnas) v.linea(rect(col.cx * k, -col.cy * k, col.cy * k, col.x * 2 * k), CONC);
  for (const puntos of obra.patas) v.linea(puntos.slice(1).map(([u, w]) => [u * 2 * k, w * 2 * k]), ACERO);
  pasadores.forEach(({ cantidad, db, nx, ny, traslapo }, i) => {
    const pos = -y - (obra.franjas ? 48 : 30) - i * 6;
    if (nx) v.texto(0, pos - 6, `${nx} por cara X · ${ny} por cara Y · Traslapo ${traslapo.toFixed(1)} mm`);
    v.texto(-20, pos, 'P' + (barras.length + i + 1));
    v.texto(5, pos, 'Pasadores' + (obra.franjas ? ' C' + (i + 1) : '') + ' · ' + cantidad + ' Ø' + db);
  });
  v.linea([[-x - 6, 0], [x + 6, 0]], COTA, [5, 1, 1, 1]);
  v.trazos.at(-1).linetype = 'CENTER';
  for (const lado of [-1, 1]) {
    v.texto(lado * (x + 4), 2, 'A');
    v.linea([[lado * x, -y - 1], [lado * x, -y - 8]], COTA);
    v.linea([[x + 1, lado * y], [x + 10, lado * y]], COTA);
  }
  dimension(v, [-x, -y - 7], [x, -y - 7], B.toFixed(2), false, -5);
  dimension(v, [-y, x + 9], [y, x + 9], L.toFixed(2), true, 4);
  return v;
}

function corteZapata({ h, Df, rec, db, barras, pasadores }, obra) {
  const { ancho: B, arranque, columnas, profundidad = 0, empotramiento = 0 } = obra;
  const escala = elegirEscala(Math.max(B * 1000 / 128, (arranque + profundidad) * 1000 / 52));
  const k = 1000 / escala, x = B * k / 2;
  const base = -4 - (arranque - profundidad) * k / 2, cima = base + h * k;
  const v = grupo([171, obra.franjas ? -63 : -55], 1 / k, 'CORTE A-A', 88);
  v.ancho = 174;
  v.texto(0, 33, 'Escala 1:' + escala);
  const losa = rect(x, base, cima);
  v.linea(losa, 'C-CANL-HTCH', undefined, gris);
  v.linea(losa, CONC);
  for (const { x, cx } of columnas) v.linea(rect(cx * k / 2, cima, base + arranque * k, x * k), CONC);
  obra.corte?.(v, k, base, rect);
  if (!obra.planta) {
    const suelo = base + Df * k, c = columnas[0].cx * k / 2;
    for (const lado of [-1, 1]) v.linea([[lado * c, suelo], [lado * (x + 5), suelo]], 'C-TOPO-EXST');
    v.texto(0, 26, 'Nivel del terreno · Df = ' + Df.toFixed(2) + ' m');
  }
  if (!barras.length) {
    dimension(v, [base, -x - 7], [cima, -x - 7], h.toFixed(2), true, -3);
    return v;
  }
  const radio = db / (2 * escala), apoyo = base + empotramiento / escala;
  const y = apoyo + rec / escala + radio;
  const perfil = (barra, nivel, signo) => v.linea(barra.perfil.map(([u, w]) =>
    [u / escala, nivel + signo * w / escala]), ACERO);
  perfil(barras[0], y, 1);
  const franjas = obra.franjas ?? [{ barra: barras[1], centro: 0 }];
  if (obra.franjas) {
    const superior = cima - rec / escala - radio;
    perfil(barras[1], superior, -1);
  }
  for (const { barra, centro } of franjas) {
    for (const p of posiciones(barra, escala)) {
      const punto = Array.from({ length: 16 }, (_, i) => {
        const angulo = i * Math.PI / 8;
        return [centro * k + p + radio * Math.cos(angulo), y + 2 * radio + radio * Math.sin(angulo)];
      });
      v.linea(punto, ACERO, undefined, rojo);
    }
  }
  for (const puntos of obra.patas) v.linea(puntos.map(([u, , z]) => [u * k, base + z * k]), ACERO);
  const traslapo = pasadores[0].traslapo, fin = cima + traslapo / escala;
  const cota = x + 7, col = columnas.at(-1);
  v.linea([[(col.x + col.cx / 2) * k, fin], [cota + 1, fin]], COTA);
  v.linea([[x + 1, cima], [cota + 1, cima]], COTA);
  dimension(v, [cima, cota], [fin, cota], '', true);
  v.texto(cota + 4, (cima + fin) / 2, 'Traslapo ' + traslapo.toFixed(1) + ' mm', 2.5, 90);
  for (const z of [base, cima]) v.linea([[-x - 8, z], [-x - 1, z]], COTA);
  dimension(v, [base, -x - 7], [cima, -x - 7], h.toFixed(2), true, -3);
  for (const z of [apoyo, apoyo + rec / escala]) v.linea([[x + 1, z], [x + 8, z]], COTA);
  dimension(v, [apoyo, x + 7], [apoyo + rec / escala, x + 7], '', true);
  v.linea([[x + 7, apoyo], [x + 7, apoyo - 7], [profundidad ? x + 10 : x, apoyo - 7]], COTA);
  v.texto(profundidad ? x + 15 : x - 16, apoyo - (profundidad ? 11 : 8), 'Recubrimiento ' + rec + ' mm');
  return v;
}

// Vista local en el plano de doblado. El corte A-A solo muestra la proyección de la pata.
function detalleUnion({ barras, pasadores, cx, cy }, obra, u) {
  const pasador = pasadores[0], conGancho = barras.find(b => b.ganchos.some(Boolean));
  const seccion = !conGancho && u?.barras;
  const escala = elegirEscala(Math.max(Math.max(pasador.db, conGancho?.db ?? 0) * 17 / 20,
    seccion ? Math.max(cx, cy) * 1000 / 20 : 0));
  const v = grupo([45, -77], escala / 1000, 'DOBLECES DE 90°', 48);
  v.ancho = 74;
  v.texto(0, 14, 'Escala 1:' + escala + ' · Cotas en mm');
  const detalle = (x, nombre, db, puntos) => {
    const { radio, extension } = doblez(db);
    v.linea(puntos.map(([u, z]) => [x + u / escala, -9 + z / escala]), ACERO);
    v.texto(x + 9, -14, nombre + ' Ø' + db);
    v.texto(x + 9, -20, 'D int. ' + +(2 * radio - db).toFixed(1) + ' · Pata ' + +extension.toFixed(1));
  };
  const { radio } = doblez(pasador.db);
  const pie = pasador.perfil.at(-1)[1];
  if (u?.barras) {
    if (seccion) {
      v.texto(17, 9, u.barras + ' Ø' + u.diametro + ' · Gancho 90°');
      v.texto(17, 4, 'Traslapo ' + u.traslapo.toFixed(1));
    } else v.texto(0, 9, `${u.barras} Ø${u.diametro} · X: ${u.nx} · Y: ${u.ny} · Traslapo ${u.traslapo.toFixed(1)}`);
  }
  if (seccion) {
    const k = 1000 / escala, a = cx * k / 2, b = cy * k / 2, centro = -15;
    const retiro = (u.recubrimiento + u.estribo / 2) / escala;
    v.linea(rect(a, -b, b, centro), CONC);
    const estribo = rect(a - retiro, -b + retiro, b - retiro, centro);
    v.linea([...estribo, estribo[0]], ACERO);
    for (const [[x, y]] of obra.patas) {
      const barra = circulo(u.diametro / (2 * escala), (dx, dy) => [centro + x * k + dx, y * k + dy]);
      v.linea([...barra, barra[0]], ACERO, undefined, rojo);
    }
    dimension(v, [centro - a, -b - 3], [centro + a, -b - 3], String(+(cx * 1000).toFixed(2)), false, -4);
    dimension(v, [-b, centro - a - 3], [b, centro - a - 3], String(+(cy * 1000).toFixed(2)), true, -3);
    v.texto(centro, -21, 'Estribo Ø' + u.estribo);
  }
  detalle(conGancho ? -27 : seccion ? 9 : -9, 'Pasador', pasador.db, [[0, radio + 7 * pasador.db],
    ...pasador.perfil.slice(1).map(([u, z]) => [u, z - pie])]);
  if (conGancho) {
    const { db } = conGancho;
    detalle(8, 'Parrilla', db, [[0, 0], ...perfilGancho(db).map(([u, z]) => [7 * db + u, z])]);
  }
  return v;
}

function isometricaZapata({ h, rec, db, barras }, { ancho: B, fondo: L, columnas, arranque, patas, caras: pilotes = [], franjas, empotramiento = 0, marco }, opciones) {
  const v = marco ?? grupo([62, 17], .01, 'VISTA ISOMÉTRICA', 136);
  if (!marco) v.ancho = 116;
  v.texto(0, v.alto / 2 - 12, 'Sin escala');
  const caras = [
    ...extruir(rect(L / 2, 0, h), -B / 2, B / 2, { relleno: gris }),
    // La profundidad media de una losa larga puede ocultar la columna del fondo.
    ...columnas.flatMap(({ x, cx, cy }) => extruir(rect(cy / 2, h, arranque), x - cx / 2, x + cx / 2, { relleno: gris }))
      .map(cara => ({ ...cara, orden: 1 })),
    ...pilotes.map(cara => ({ ...cara, orden: -1 })),
  ];
  const acero = [];
  const inferior = (empotramiento + rec + db / 2) / 1000;
  barras.forEach((barra, i) => {
    const transversal = i >= (franjas ? 2 : 1);
    const centro = franjas?.[i - 2]?.centro ?? 0;
    const z = transversal ? inferior + db / 1000 : i ? h - inferior : inferior;
    for (const u of posiciones(barra, 1000)) {
      acero.push(barra.perfil.map(([x, y]) => transversal ? [centro + u, x / 1000, z + y / 1000] :
        [x / 1000, u, z + (i ? -y : y) / 1000]));
    }
  });
  return proyectarArmado(v, caras, acero.concat(patas), opciones);
}

function proyectar(v, caras, ancho, alto, cima, opciones) {
  return proyectarArmado(v, caras, [], { ancho, alto, cima, ...opciones });
}

function figuraZapata(v, P) {
  const otros = v.trazos.filter(t => t.capa !== COTA);
  return otros.map(({ puntos, capa, relleno, trazo, radio, grosor, contorno }) => {
    if (radio) {
      const [x, y] = P(...puntos[0]);
      return `<circle cx="${x}" cy="${y}" r="${radio}" fill="none" stroke="#0E1B26" stroke-width="${grosor ?? .35}"/>`;
    }
    const pts = puntos.map(p => P(...p).join(',')).join(' ');
    if (relleno) return `<polygon points="${pts}" fill="${relleno}"/>`;
    const macizo = [CONC, 'S-STEL', 'S-WOOD'].includes(capa);
    const tipo = macizo ? 'polygon' : 'polyline';
    const ancho = macizo ? .70 : capa === ACERO ? .35 : capa === ISO ? .13 : .18;
    const estilo = trazo ? ` stroke-dasharray="${trazo.join(' ')}"` : '';
    return `<${tipo}${estilo} points="${pts}" fill="none" stroke="${capa === ACERO ? rojo : contorno ?? '#0E1B26'}" stroke-width="${ancho}"/>`;
  }).join('') + render({ ...v, trazos: v.trazos.filter(t => t.capa === COTA) }, P);
}

function gruposZapata(caso, vista, opciones) {
  if (caso.resultado.fajas) return require('./planoLosa').planoLosa(caso, { rect, colocarPasadores, vista, opciones });
  const { entrada: d, resultado: r } = caso;
  if (r.brazo != null) return require('./planoCorrida').planoCorrida(caso, { rect, posiciones, isometricaZapata, vista, opciones });
  if (r.viga) return require('./planoMedianera').planoMedianera(caso, { rect, posiciones, colocarPasadores, vista, opciones });
  if (r.curva) return planoPilote(d, r, { rect, proyectar, vista, opciones });
  const armado = vista && !tieneArmado(r)
    ? { ...d, B: r.B ?? d.B, L: r.L ?? d.L, h: r.h ?? d.h, Df: Math.max(d.Df ?? 0, r.h ?? d.h), barras: [] }
    : armadoZapata(caso);
  const { B, L, cx, cy, Df } = armado;
  const obra = r.longitudinalInferior ? planoCombinada(d, r, armado)
    : r.pilotes ? planoCabezal(d, r, armado) : {
      titulo: 'ZAPATA AISLADA', lamina: 'ZA-01', ancho: B, fondo: L,
      columnas: [{ x: 0, cx, cy }], arranque: Df + cx / 2,
      filas: [
        ['Presión admisible qadm', d.qadm + ' kPa'], ['Carga muerta PD', d.PD + ' kN'],
        ['Carga viva PL', (d.PL ?? 0) + ' kN'], ['Presión máxima de servicio', r.qmax.toFixed(2) + ' kPa', true],
        ['Presión de diseño qu', r.qu.toFixed(2) + ' kPa'],
      ],
      notas: ['qadm según el estudio geotécnico.'],
    };
  obra.patas = colocarPasadores(armado, obra);
  if (armado.pasadores) {
    obra.arranque = Math.max(obra.arranque, armado.h + armado.pasadores[0].traslapo / 1000 + .05);
    const ganchos = armado.barras.flatMap(({ ganchos: [a, b] }, i) => {
      if (!a && !b) return [];
      return ['P' + (i + 1) + (a && b ? ' ambos extremos' : a ? ' izquierda' : ' derecha')];
    });
    if (ganchos.length) obra.notas.push('Ganchos de 90° · ' + ganchos.join(', ') + '. Extensión 12db (C.7.1.2).');
    if (!r.cumple) obra.notas.push('No cumple. Revise las verificaciones antes de construir.');
    const u = r.unionMomento;
    if (u && !u.barras) obra.notas.push('Solo se muestran mínimos de compresión. Aumente la columna o el diámetro del pasador para resistir la tracción.');
  }
  const vistas = {
    planta: () => plantaZapata(armado, obra),
    perfil: () => corteZapata(armado, obra),
    '3d': () => isometricaZapata(armado, obra, opciones),
  };
  if (vista) return vistas[vista]();
  const grupos = Object.values(vistas).map(generar => generar());
  grupos.push(detalleUnion(armado, obra, r.unionMomento));
  if (obra.planta) grupos[0].texto(0, 72, 'Veredicto global · ' + estado(r.cumple), 2.7);
  return { ...obra, csv: require('./acerosZapata').acerosZapataCsv(caso), grupos, subtitulo: 'Planta y corte de armado',
    filas: [
      ["Hormigón f'c", (d.fc ?? 21) + ' MPa'], ['Acero fy', (d.fy ?? 420) + ' MPa'],
      ...obra.filas,
      ['Recubrimiento', armado.rec + ' mm'],
      ['Norma', 'ACI 318-08, según NSR-10 Título C'],
    ],
  };
}

function vistaZapata(caso, vista, opciones) {
  if (!caso?.resultado) return '';
  return svgGrupo(gruposZapata(caso, vista, opciones), figuraZapata);
}

function datosPlanoZapata(caso, meta = {}) {
  return componer(gruposZapata(revisarCuantias(caso)), meta);
}

function componer(obra, meta) {
  const { titulo, subtitulo, grupos, filas } = obra;
  return componerLamina({
    titulo, subtitulo, grupos, filas, escala: 'S/E',
    notas: ['Cotas en metros. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
      ...obra.notas],
    cajetin: { proyecto: meta.proyecto || 'Cimentaciones', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: obra.lamina, ...datosRevision({ ...meta, version }) },
  }, figuraZapata, obra.csv);
}

function personalizar(texto) {
  return texto.replace('Longitudes rectas, sin ganchos, empalmes ni anclajes.', 'Las barras dobladas incluyen su gancho. Pasadores con traslapo.')
    .replaceAll('FRAVA Canal v', 'FRAVA Zapata v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoZapataHtml(...args) {
  return personalizar(laminaA3Html(datosPlanoZapata(...args)).html);
}

function planoZapataDxf(caso, meta) {
  // El escritor común emite polilíneas abiertas. Un único vértice indica el centro del pilote.
  const diametro = caso.entrada.dp ?? caso.entrada.d;
  return personalizar(dxfLaminaComun(datosPlanoZapata(caso, meta)).dxf)
    .replace(/^  0\nLWPOLYLINE\n[\s\S]*?(?=^  0\n)/gm, entidad => {
      if (!/  8\nS-(CONC|STEL|WOOD)\n/.test(entidad)) return entidad;
      const marca = '100\nAcDbPolyline\n 90\n1\n 70\n0\n';
      if (!entidad.includes(marca)) return entidad.replace(' 90\n4\n 70\n0\n', ' 90\n4\n 70\n1\n');
      return entidad.replace('LWPOLYLINE', 'CIRCLE').replace(marca, '100\nAcDbCircle\n')
        + ' 30\n0\n 40\n' + diametro / 2 + '\n';
    });
}

module.exports = { vistaZapata, datosPlanoZapata, planoZapataHtml, planoZapataDxf };
