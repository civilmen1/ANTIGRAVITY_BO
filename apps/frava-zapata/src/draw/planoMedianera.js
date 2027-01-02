const { enCm } = require('../../../frava-canal/src/draw/numero');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { extruir, proyectarArmado } = require('../../../frava-canal/src/draw/vista3d');
const { armadoZapata, acerosZapataCsv, tieneArmado } = require('./acerosZapata');
const { estado } = require('./documentoZapata');
const { predeterminados } = require('../calc/medianera');

const acero = 'S-CONC-RBAR', concreto = 'S-CONC', cota = 'C-ANNO-DIMS';
const fijo = x => x.toFixed(2);

function planoMedianera(caso, { rect, posiciones, colocarPasadores, vista, opciones }) {
  const d = { ...predeterminados, Df: caso.entrada.hv, ...caso.entrada }, r = caso.resultado;
  const { B1, L1, h1, B2, L2, h2, a1, s, bv, hv, c1x, c1y, c2x, c2y, Df, recubrimientoViga: rv, estribo } = d;
  const x2 = a1 + s, fin = x2 + B2 / 2, luz = x2 + c2x / 2, inicio = x2 - B2 / 2;
  const largo = Math.max(L1, L2), armado = tieneArmado(r) ? armadoZapata(caso) : null;
  const alto = Math.max(Df + .25, hv + r.zapata1.pasadores.traslapo / 1000 + .05,
    h2 + r.interior.pasadores.traslapo / 1000 + .05);
  const columnas = [[a1, c1x, c1y], [x2, c2x, c2y]];
  const bases = [[B1 / 2, B1, L1, h1], [x2, B2, L2, h2]];
  const paso = r.viga.cortante.s, rotulo = 'Ø' + estribo + ' c/' + enCm(paso, 1) + ' cm';
  // Un único despiece espacial en metros alimenta las proyecciones y el corte.
  const barras = [], seccion = [];
  const retiro = (rv + estribo / 2) / 1000;
  const cerco = rect(bv / 2 - retiro, (d.recubrimiento + d.diametro + estribo / 2) / 1000, hv - retiro);
  cerco.push(cerco[0]);
  if (armado) {
    const { barras: familias, db, rec, pasadores } = armado;
    const inferior = (rec + db / 2) / 1000;
    for (const [i, f] of familias.entries()) {
      if (i === 2) {
        const margen = Math.max(retiro, (luz - (f.cantidad - 1) * paso / 1000) / 2);
        for (let j = 0; j < f.cantidad; j++) {
          const x = margen + j * (luz - 2 * margen) / Math.max(1, f.cantidad - 1);
          barras.push(cerco.map(([y, z]) => [x, y, z]));
        }
        continue;
      }
      const centro = i < 2 ? luz / 2 : i < 5 ? B1 / 2 : x2;
      const transversal = i === 3 || i === 6;
      const z = i === 0 ? r.viga.superior.d / 1000 : i === 1 ? hv - r.viga.inferior.d / 1000 :
        inferior + ([4, 6].includes(i) ? db / 1000 : 0);
      for (const p of posiciones(f, 1000)) {
        if (i < 2) seccion.push([p, z, f.db]);
        barras.push(f.perfil.map(([u, w]) => transversal ? [centro + p, u / 1000, z + w / 1000] :
          [centro + u / 1000, p, z + (i === 0 ? -w : w) / 1000]));
      }
    }
    bases.forEach(([centro, ancho, fondo], i) => {
      const [x, cx, cy] = columnas[i];
      const patas = colocarPasadores({ pasadores: [pasadores[i]], h: i ? h2 : hv, rec },
        { columnas: [{ x: x - centro, cx, cy }], ancho, fondo });
      for (const pata of patas) barras.push(pata.map(([u, y, z]) => [u + centro, y, z]));
    });
  }
  function marco(centro, ancho, alto, titulo, escala) {
    const v = grupo(centro, escala / 1000, titulo, alto);
    v.ancho = ancho;
    v.texto(0, alto / 2 - 11, escala ? 'Escala 1:' + escala : 'Sin escala');
    return v;
  }
  function planta() {
    const escala = elegirEscala(Math.max(fin * 1000 / 110, largo * 1000 / 51));
    const v = marco([-58, 46], 146, 96, 'PLANTA', escala), k = 1000 / escala;
    const X = x => (x - fin / 2) * k, y = largo * k / 2;
    for (const [x, b, l] of [...bases, [luz / 2, luz, bv], ...columnas])
      v.linea(rect(b * k / 2, -l * k / 2, l * k / 2, X(x)), concreto);
    for (const barra of barras) v.linea(barra.map(([x, y]) => [X(x), y * k]), acero);
    v.linea([[X(0), -y - 3], [X(0), y + 3]], 'C-TOPO-EXST', [4, 1]);
    v.texto(X(0) - 4, 0, 'LINDERO', 2.5, 90);
    v.linea([[X(0), 0], [X(fin) + 5, 0]], cota, [5, 1, 1, 1]);
    for (const x of [X(0) - 8, X(fin) + 4]) v.texto(x, 2, 'A');
    for (const [x, b, l] of bases) {
      dimension(v, [X(x - b / 2), -y - 5], [X(x + b / 2), -y - 5], fijo(b), false, -4);
      const u = x === x2 ? X(fin) + 8 : X(0) - 11;
      dimension(v, [-l * k / 2, u], [l * k / 2, u], fijo(l), true, x === x2 ? 4 : -3);
    }
    for (const x of [a1, x2]) v.linea([[X(x), y + 1], [X(x), y + 6]], cota);
    dimension(v, [X(a1), y + 5], [X(x2), y + 5], 's = ' + fijo(s));
    return v;
  }
  function perfil() {
    const escala = elegirEscala(Math.max(fin * 1000 / 116, alto * 1000 / 32));
    const v = marco([-58, -48], 146, 84, 'CORTE A-A', escala), k = 1000 / escala;
    const X = x => (x - fin / 2) * k, Z = z => -14 + z * k;
    for (const [x, b, , h] of bases) v.linea(rect(b * k / 2, Z(0), Z(h), X(x)), concreto);
    v.linea(rect(luz * k / 2, Z(0), Z(hv), X(luz / 2)), concreto);
    for (const [x, b] of columnas) v.linea(rect(b * k / 2, Z(hv), Z(alto), X(x)), concreto);
    for (const [a, b] of [[-5 / k, a1 - c1x / 2], [a1 + c1x / 2, x2 - c2x / 2], [luz, fin + 5 / k]])
      v.linea([[X(a), Z(Df)], [X(b), Z(Df)]], 'C-TOPO-EXST');
    v.texto(0, 23, 'Terreno ±0.00 m  ·  Base −' + fijo(Df) + ' m');
    for (const barra of barras) v.linea(barra.map(([x, , z]) => [X(x), Z(z)]), acero);
    const a = X(B1), b = X(inicio);
    v.linea([[a, -14], [a, -17], [b, -17], [b, -14]], 'C-TOPO-EXST');
    for (let x = a; x + 2 <= b; x += 2) v.linea([[x, -17], [x + 2, -14]], 'C-TOPO-EXST');
    v.linea([[(a + b) / 2, -17], [(a + b) / 2, -21], [0, -21]], cota);
    v.texto(0, -25, 'Material compresible · sin apoyo');
    v.texto(0, -39, 'Veredicto global · ' + estado(r.cumple));
    v.texto(0, -32, 'Estribos cerrados ' + rotulo + ' en toda la viga');
    v.texto(X(B1 / 2), -20, 'h1 = ' + fijo(h1));
    for (const [x, h, et] of [[X(0) - 6, hv, 'hv'], [X(fin) + 6, h2, 'h2']]) {
      dimension(v, [-14, x], [Z(h), x], et + ' = ' + fijo(h), true, x < 0 ? -3 : 4);
    }
    return v;
  }
  function detalle() {
    const escala = elegirEscala(Math.max(bv * 1000 / 52, hv * 1000 / 46)), k = 1000 / escala;
    const v = marco([72, -48], 106, 84, 'SECCIÓN DE VIGA', escala), y = hv * k / 2;
    v.linea(rect(bv * k / 2, -y, y), concreto);
    v.linea(cerco.map(([u, z]) => [u * k, z * k - y]), acero);
    for (const [u, z, db] of seccion) {
      v.linea(Array.from({length: 17}, (_, i) => [u * k + db / 2 / escala * Math.cos(i * Math.PI / 8),
        z * k - y + db / 2 / escala * Math.sin(i * Math.PI / 8)]), acero);
    }
    dimension(v, [-bv * k / 2, -y - 4], [bv * k / 2, -y - 4], fijo(bv), false, -4);
    dimension(v, [-y, bv * k / 2 + 5], [y, bv * k / 2 + 5], fijo(hv), true, 4);
    v.texto(-bv * k / 2 - 12, y - 2, 'P1 · ' + r.viga.superior.barras + ' Ø' + d.diametroViga);
    v.texto(-bv * k / 2 - 12, -y + 2, 'P2 · ' + r.viga.inferior.barras + ' Ø' + d.diametroViga);
    v.texto(0, -37, 'P3 · ' + rotulo);
    return v;
  }
  function iso() {
    const v = marco([72, 46], 106, 96, 'VISTA ISOMÉTRICA', 0);
    v.factor = .01;
    const caras = [];
    for (const [x, b, l, h, z = 0] of [
      ...bases, [B1 / 2, B1, bv, hv, h1], [(B1 + inicio) / 2, r.Lc, bv, hv],
      [(inicio + luz) / 2, luz - inicio, bv, hv, h2], ...columnas.map(c => [...c, alto, hv]),
    ].filter(([, , , h, z = 0]) => h > z))
      caras.push(...extruir(rect(l / 2, z, h), x - b / 2, x + b / 2, { relleno: '#CED4D9' }));
    return proyectarArmado(v, caras, barras, opciones);
  }
  if (vista) return { planta, perfil, '3d': iso }[vista]();
  return { titulo: 'ZAPATA MEDIANERA CON VIGA DE ENLACE', subtitulo: 'Cimentación y armado', lamina: 'ZM-01',
    csv: acerosZapataCsv(caso), grupos: [planta(), perfil(), iso(), detalle()],
    filas: [['Veredicto global', estado(r.cumple), true], ['Norma', 'ACI 318-08 · NSR-10 C'],
      ['Disipación', d.disipacion], ['Presión admisible', fijo(d.qadm) + ' kPa'],
      ['Reacción exterior R1', fijo(r.R1) + ' kN'], ['Reacción interior R2', fijo(r.R2) + ' kN'],
      ['Presión exterior', fijo(r.q1) + ' kPa'],
      ['Presión interior', fijo(r.interior.qmax) + ' kPa'], ['Tramo libre', fijo(r.Lc) + ' m'],
      ['Viga · momento superior', fijo(r.viga.superior.Mu) + ' kN·m'],
      ['Viga · cortante', fijo(r.viga.cortante.Vu) + ' kN'],
      ['Hormigón / acero', d.fc + ' / ' + d.fy + ' MPa'],
      ['Recubrimiento zapata / viga', d.recubrimiento + ' / ' + rv + ' mm']],
    notas: ['P1 y P2 continuas con gancho de 90° en ambos extremos. P4 paralela al lindero bajo P5.',
      'No apoyar la viga en el suelo entre zapatas. Verificar la fuerza axial sísmica por separado.',
      ...(r.cumple ? [] : ['No cumple. Revise las verificaciones antes de construir.'])] };
}

module.exports = { planoMedianera };
