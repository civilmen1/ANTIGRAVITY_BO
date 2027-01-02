const { laminaTorsion, cuadroAnclajes } = require('./armadoTorsion');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { vistaArmado, laminaSismica } = require('./planosSismica');
const { componerLamina, elegirEscala, laminaA3Html } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { dxfLaminaComun } = require('../../../frava-canal/src/draw/dxfLamina');
const { svgGrupo, proyectarArmado, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension, render } = require('../../../frava-agua/src/draw/planosAgua');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { version } = require('../../app.json').expo;

const CONC = 'S-CONC', ACERO = 'S-CONC-RBAR', ISO = 'C-ANNO-ISOM', COTA = 'C-ANNO-DIMS';
const mmAMetros = mm => (mm / 1000).toFixed(2);

// Semiancho y semialto en mm de papel, con el centro en el origen de la vista.
function contorno(v, x, y, capa) {
  v.linea([[-x, -y], [x, -y], [x, y], [-x, y], [-x, -y]], capa);
}

// Perfil en mm centrado en la caja de la sección, común al corte y a la extrusión.
function perfilViga({ forma, b, bf = b, h, hf }) {
  const x = bf / 2, y = h / 2, izq = forma === 'L' ? -x : -b / 2, der = izq + b;
  const puntos = [[izq, -y], [der, -y]];
  if (der < x) puntos.push([der, y - hf], [x, y - hf]);
  puntos.push([x, y], [-x, y]);
  if (izq > -x) puntos.push([-x, y - hf], [izq, y - hf]);
  return { puntos, izq, der, x, y };
}

// Desde el eje de la capa inferior hasta media altura, en mm.
function nivelesPiel({ d, f }) {
  const piel = f.detalle?.piel;
  return piel ? Array.from({ length: piel.n }, (_, i) => d.h / 2 - d.d + (i + 1) * piel.separacion) : [];
}

function seccion(armado, perfil) {
  const { d, rec, f, c, n1, n2, superior, diametroPiel } = armado;
  const ala = d.forma && d.forma !== 'rectangular';
  const escala = elegirEscala(Math.max((d.bf ?? d.b) / 86, d.h / 60));
  const v = grupo([-50, -35], escala / 1000, 'SECCIÓN', 114);
  v.texto(0, 46, 'Escala 1:' + escala);
  const x = perfil.x / escala, y = perfil.y / escala, r = rec / escala;
  const izq = perfil.izq / escala, der = perfil.der / escala;
  const borde = perfil.puntos.map(([a, b]) => [a / escala, b / escala]);
  v.linea([...borde, borde[0]], CONC);
  if (c.s) {
    const a = izq + r, b = der - r, z = y - r;
    v.linea([[a, -z], [b, -z], [b, z], [a, z], [a, -z]], ACERO);
  }
  const signo = superior ? -1 : 1;
  const columna = i => izq + (d.cc + d.diametro / 2 + i * f.separacion) / escala;
  for (let i = 0; i < n1; i++) v.linea([[columna(i), signo * (y - d.d / escala)]], ACERO);
  for (let i = 0; i < n2; i++) {
    // Alternar las esquinas hacia el centro, siempre sobre una barra inferior.
    const j = i % 2 ? n1 - 1 - Math.floor(i / 2) : i / 2;
    v.linea([[columna(j), signo * (y - d.d2 / escala)]], ACERO);
  }
  for (const nivel of nivelesPiel(armado)) {
    const margen = (d.cc + diametroPiel / 2) / escala;
    for (const a of [izq + margen, der - margen]) {
      v.linea([[a, nivel / escala]], ACERO);
      v.trazos.at(-1).radio = diametroPiel / 2000;
    }
  }
  for (const a of [izq, der]) v.linea([[a, -y - 1], [a, -y - 7]], COTA);
  for (const z of [-y, y]) v.linea([[(z < 0 ? der : x) + 1, z], [x + 7, z]], COTA);
  dimension(v, [izq, -y - 6], [der, -y - 6], (ala ? 'bw = ' : '') + mmAMetros(d.b), false, -4);
  dimension(v, [-y, x + 6], [y, x + 6], mmAMetros(d.h), true, 4);
  if (ala) {
    for (const a of [-x, x]) v.linea([[a, y + 1], [a, y + 7]], COTA);
    dimension(v, [-x, y + 6], [x, y + 6], 'bf = ' + mmAMetros(d.bf), false, 4);
    const base = y - d.hf / escala;
    for (const z of [base, y]) v.linea([[-x - 1, z], [-x - 7, z]], COTA);
    dimension(v, [base, -x - 6], [y, -x - 6], 'hf = ' + mmAMetros(d.hf), true, -4);
  } else {
    dimension(v, [-x, y + 5], [-x + r, y + 5], '');
    v.texto(-x + r / 2, y + 9, 'Rec. ' + rec + ' mm');
  }
  if (!n1) {
    v.texto(0, -y - 16, c.s ? `Estribos Ø${d.estribo} c/${enCm(c.s)} cm` : 'Sin armado longitudinal definido');
    return v;
  }
  const px = columna(0), py = signo * (y - d.d / escala);
  v.linea([[px, py], [izq - 6, py - 2]], COTA);
  v.texto(izq - 9, py - 3, 'P1');
  const [nivelP3] = nivelesPiel(armado);
  if (c.s) {
    // Con acero de piel la marca sube para no señalar una de sus barras.
    const py2 = nivelP3 === undefined ? 0 : y / 2;
    v.linea([[izq + r, py2], [izq - 6, py2 + 2]], COTA);
    v.texto(izq - 9, py2 + 1, 'P2');
  }
  if (nivelP3 !== undefined) {
    const px3 = izq + (d.cc + diametroPiel / 2) / escala, py3 = nivelP3 / escala;
    v.linea([[px3, py3], [izq - 6, py3 + 2]], COTA);
    v.texto(izq - 9, py3 + 1, c.s ? 'P3' : 'P2');
  }
  const capas = n2 ? ` · ${n1} + ${n2} en dos capas` : '';
  v.texto(0, -y - 16, 'P1 · ' + (n1 + n2) + ' Ø' + d.diametro + capas, 2.8);
  const estribos = c.s ? `Estribos Ø${d.estribo} c/${enCm(c.s)} cm` : c.s === null ? 'Sin estribos por cálculo' : 'Estribos sin dimensionar';
  v.texto(0, -y - 22, (c.s ? 'P2 · ' : '') + estribos + (ala ? ` · Rec. ${rec} mm` : ''));
  return v;
}

function alzado(armado, planta, deformada) {
  const { luz, d, n1, n2, c, rec, cantidad, superior } = armado;
  const alto = planta ? d.bf ?? d.b : d.h;
  const escala = elegirEscala(Math.max(luz * 1000 / 264, alto / 32));
  const v = grupo([0, 57], escala / 1000, planta ? 'PLANTA' : 'ALZADO', deformada ? 100 : 68);
  v.ancho = 272;
  v.texto(0, 23, 'Escala 1:' + escala);
  const x = luz * 500 / escala, y = alto / (2 * escala);
  contorno(v, x, y, CONC);
  if (planta) {
    // Proyectar sobre la planta las mismas barras de la isométrica.
    for (const barra of planta) {
      v.linea(barra.map(([u, a]) => [u * 1000 / escala - x, a * 1000 / escala]), ACERO);
    }
  } else {
    for (const profundidad of !n1 ? [] : n2 ? [d.d, d.d2] : [d.d]) {
      const eje = (superior ? -1 : 1) * (y - profundidad / escala);
      v.linea([[-x, eje], [x, eje]], ACERO);
    }
    for (const z of nivelesPiel(armado)) v.linea([[-x, z / escala], [x, z / escala]], ACERO);
    const extremo = y - rec / escala;
    for (let i = 0; i < cantidad; i++) {
      const a = (i - (cantidad - 1) / 2) * c.s / escala;
      v.linea([[a, -extremo], [a, extremo]], ACERO);
    }
  }
  if (deformada) {
    v.linea(deformada.map(([t, f]) => [x * (2 * t - 1), -y - 20 * f]), ACERO);
    return v;
  }
  for (const a of [-x, x]) v.linea([[a, -y - 1], [a, -y - 8]], COTA);
  dimension(v, [-x, -y - 7], [x, -y - 7], luz.toFixed(2), false, -5);
  return v;
}

function isometrica(armado, perfil, corte, camara) {
  const { luz } = armado;
  const v = grupo([119, -35], .01, 'VISTA ISOMÉTRICA', 114);
  // Reservar la esquina superior derecha para el total de la planilla.
  v.rotulos[0].p[0] -= 40;
  v.texto(-40, 46, 'Sin escala');
  const caras = extruir(perfil.puntos.map(([x, y]) => [x / 1000, y / 1000]), 0, luz, {});
  // En el perfil cóncavo el centro de una cara inferior puede quedar más
  // cerca que el del ala. La cara superior y el extremo visible la ocultan.
  for (const cara of caras) {
    if (cara.puntos3d.every(([, , z]) => z === perfil.y / 1000)) cara.orden = 1;
    if (cara.puntos3d.every(([x]) => x === 0)) cara.orden = 2;
  }
  v.ancho = 244;
  return proyectarArmado(v, caras, barrasViga(armado, corte), { alto: 84, cima: 29, ...camara });
}

function barrasViga({ luz, cantidad, c }, corte) {
  const barras = [];
  for (const t of corte.trazos.filter(t => t.capa === ACERO)) {
    const perfilBarra = t.puntos.map(p => p.map((u, j) => (u - corte.centro[j]) * corte.factor));
    if (perfilBarra.length === 1) barras.push([[0, ...perfilBarra[0]], [luz, ...perfilBarra[0]]]);
    else for (let i = 0; i < cantidad; i++) {
      const x = luz / 2 + (i - (cantidad - 1) / 2) * c.s / 1000;
      barras.push(perfilBarra.map(p => [x, ...p]));
    }
  }
  return barras;
}

function vistaViga(armado, id, camara, deformada) {
  if (armado.sismica || armado.torsion) {
    const v = vistaArmado(armado, id, camara);
    v.rotulos.splice(0, id === 'perfil' || id === 'planta' ? 1 : 2);
    return svgGrupo(v, figura);
  }
  const perfil = perfilViga(armado.d);
  const corte = seccion(armado, perfil);
  let v = corte;
  if (id === '3d') v = isometrica(armado, perfil, corte, camara);
  if (id === 'planta') v = alzado(armado, barrasViga(armado, corte));
  if (id === 'perfil') v = alzado(armado, null, deformada);
  // La escala de papel de la lámina no aplica al visor ni a la memoria.
  v.rotulos.splice(0, 2);
  if (deformada) v.texto(0, -43, 'Flecha máxima ' + armado.f.flechaTotal.toFixed(2) + ' mm · exagerada', 3.5);
  return svgGrupo(v, (g, P) => figura(g, P, armado.d.diametro / 2000));
}

function figura(v, P, radio) {
  const cotas = v.trazos.filter(t => t.capa === COTA);
  const dibujo = v.trazos.filter(t => t.capa !== COTA).map(({ puntos, capa, relleno, radio: radioBarra }) => {
    const pts = puntos.map(p => P(...p));
    if (puntos.length === 1) {
      const [[x, y]] = pts;
      return `<circle cx="${x}" cy="${y}" r="${(radioBarra ?? radio) / v.factor}" fill="#B52323"/>`;
    }
    const serie = pts.map(p => p.join(',')).join(' ');
    if (relleno) return `<polygon points="${serie}" fill="${relleno}"/>`;
    const ancho = capa === CONC ? .70 : capa === ACERO ? .35 : .13;
    const color = capa === ACERO ? '#B52323' : '#0E1B26';
    return `<polyline points="${serie}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
  }).join('');
  return dibujo + render({ ...v, trazos: cotas }, P);
}

function datosPlanoViga(armado, meta = {}) {
  if (armado.sismica || armado.torsion) {
    const datos = armado.torsion ? laminaTorsion(armado, vistaArmado) : laminaSismica(armado);
    datos.cajetin = { proyecto: meta.proyecto, contenido: datos.subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'V-01', ...datosRevision({ ...meta, version }) };
    const lamina = componerLamina(datos, figura, require('./acerosViga').acerosVigaCsv(armado));
    if (armado.torsion) cuadroAnclajes(lamina.complemento, armado);
    return lamina;
  }
  const { d, f, c, Mu, Vu } = armado;
  const { ld, ldh, empalme, piel } = f.detalle;
  const perfil = perfilViga(d);
  const corte = seccion(armado, perfil);
  const grupos = [corte, alzado(armado), isometrica(armado, perfil, corte)];
  const subtitulo = 'Sección, alzado y vista isométrica';
  return componerLamina({
    titulo: 'ARMADO DE VIGA', subtitulo, escala: 'S/E', grupos,
    filas: [
      ["f'c", d.fc + ' MPa'], ['fy', d.fy + ' MPa'],
      ['Mu', Mu + ' kN·m'], ['φMn', f.phiMn.toFixed(2) + ' kN·m'],
      ['Vu', Vu + ' kN'], ['φVn', c.phiVn.toFixed(2) + ' kN'],
      ['Acero provisto', f.AsProvisto.toFixed(1) + ' mm²'],
      f.ld == null ? ['Canto útil d', f.d.toFixed(1) + ' mm'] : ['Longitud de desarrollo', f.ld.toFixed(1) + ' mm'],
      ['Flexión', estado(f.cumple)], ['Cortante', estado(c.cumple)],
      ['Norma', 'ACI 318-08, según NSR-10 Título C'],
    ],
    notas: [
      'Armado de la sección de momento y cortante máximos; el despiece a lo largo de la viga lo define el calculista.',
      `Barras inferiores (mm) · ld ${ld.toFixed(1)} · Gancho estándar ${ldh.toFixed(1)} · Empalme clase B ${empalme.toFixed(1)}.`,
      ...(!f.cumpleCabida ? [`No cumple C.7.6.1. Las barras no caben. Máximo ${f.nMaxCapa} por capa.`] : []),
      ...(piel ? [`Piel por cara · ${piel.n} Ø${armado.diametroPiel} c/${enCm(piel.separacion)} cm. Diámetro no fijado por C.10.6.7, sin aporte a resistencia.`] : []),
      'El acero superior y los portaestribos no se calculan.',
      ...(d.forma && d.forma !== 'rectangular' ? ['Ancho de ala efectivo según C.8.12.'] : []),
      'Cotas en metros salvo indicación. Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).',
    ],
    cajetin: { proyecto: (meta.proyecto?.trim() === 'Vigas' ? '' : meta.proyecto?.trim()) || 'Sin nombre de proyecto', contenido: subtitulo, elaborado: meta.usuario,
      fecha: meta.fecha, lamina: 'V-01', ...datosRevision({ ...meta, version }) },
  }, (v, P) => figura(v, P, d.diametro / 2000), require('./acerosViga').acerosVigaCsv(armado));
}

function personalizar(texto) {
  return texto.replace('FRAVA Canal v', 'FRAVA Viga v')
    .replace('CUADRO DE DATOS HIDRÁULICOS', 'CUADRO DE DATOS DE DISEÑO')
    .replace('>S/E<', '>Indicadas<').replace('\nS/E\n', '\nIndicadas\n');
}

function planoVigaHtml(armado, meta) {
  return personalizar(laminaA3Html(datosPlanoViga(armado, meta)).html);
}

function planoVigaDxf(armado, meta) {
  const datos = datosPlanoViga(armado, meta);
  const { dxf } = dxfLaminaComun(datos);
  // El exportador recorre los centros en el mismo orden que los trazos de sección.
  const centros = datos.grupos.flatMap(g => g.trazos).filter(t => t.capa === ACERO && t.puntos.length === 1);
  let indice = 0;
  // Conservar los identificadores y la transformación de la plantilla. Los trazos
  // de un punto marcan centros de barras y los contornos repiten el primer vértice.
  return personalizar(dxf).replace(/^  0\nLWPOLYLINE\n[\s\S]*?(?=^  0\n)/gm, entidad => {
    if (!/  8\nS-CONC(-RBAR)?\n/.test(entidad)) return entidad;
    if (entidad.includes(' 90\n1\n')) {
      return entidad.replace('LWPOLYLINE', 'CIRCLE')
        .replace('AcDbPolyline\n 90\n1\n 70\n0', 'AcDbCircle') + ' 30\n0\n 40\n' + (centros[indice++].radio ?? armado.d.diametro / 2000) + '\n';
    }
    return entidad.replace(/ 90\n(5|7|9)\n 70\n0\n/, (_, n) => ' 90\n' + (n - 1) + '\n 70\n1\n')
      .replace(/( 70\n1\n[\s\S]*) 10\n[^\n]+\n 20\n[^\n]+\n$/, '$1');
  });
}

module.exports = { perfilViga, vistaViga, datosPlanoViga, planoVigaHtml, planoVigaDxf };
