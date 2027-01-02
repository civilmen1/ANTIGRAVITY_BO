const { enCm } = require('../../../frava-canal/src/draw/numero');
const { grupo, dimension, seccionRayada } = require('../../../frava-agua/src/draw/planosAgua');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { armadoZapata, acerosZapataCsv, tieneArmado } = require('./acerosZapata');
const { estado } = require('./documentoZapata');

const acero = 'S-CONC-RBAR', concreto = 'S-CONC', cota = 'C-ANNO-DIMS';
const fijo = n => n.toFixed(2);

function planoCorrida(caso, { rect, posiciones, isometricaZapata, vista, opciones }) {
  const { entrada: d, resultado: r } = caso;
  const { B, L, h, t, Df = h, recubrimiento: rec = 75, diametro: db = 16 } = d;
  const p = r.pasadores, armado = tieneArmado(r) ? armadoZapata(caso) : { barras: [], pasadores: [] };
  const [trans, longitudinal] = armado.barras;
  const muro = p ? 'Muro de hormigón' : 'Muro de albañilería';
  const tipo = r.secundario ? 'Hormigón armado' : 'Hormigón simple';
  const alto = Math.max(Df + .2, h + (p?.traslapo ?? 0) / 1000 + .1);
  const ejes = p?.capas === 2 ? [-t / 4, t / 4] : [0];
  const patas = [];
  if (p && armado.pasadores.length) {
    const perfil = armado.pasadores[0].perfil;
    const ys = posiciones({ cantidad: p.barras / p.capas, separacion: p.separacion }, 1000);
    for (const x of ejes) for (const [i, y] of ys.entries()) {
      const signo = Math.sign(x) || (i % 2 ? 1 : -1);
      const sentido = Math.abs(x) + perfil.at(-1)[0] / 1000 < B / 2 ? signo : -signo;
      patas.push(perfil.map(([u, z]) => [x + sentido * u / 1000, y, h + z / 1000]));
    }
  }
  function planta() {
    const escala = elegirEscala(B * 1000 / 72);
    const largo = Math.min(L, .112 * escala), corte = largo < L;
    const k = 1000 / escala, x = B * k / 2, y = largo * k / 2;
    const v = grupo([-68, 0], 1 / k, 'PLANTA', 180);
    v.ancho = 116;
    v.texto(0, 78, 'Escala 1:' + escala);
    v.texto(0, 70, muro);
    v.texto(0, 64, 'Veredicto global · ' + estado(r.cumple));
    const tramos = corte ? [[-y, -3], [3, y]] : [[-y, y]];
    for (const [a, b] of tramos) {
      for (const ancho of [x, t * k / 2]) v.linea(rect(ancho, a, b), concreto);
      if (longitudinal) for (const u of posiciones(longitudinal, escala))
        v.linea([[u, a + (a === -y ? rec / escala : 0)], [u, b - (b === y ? rec / escala : 0)]], acero);
      if (corte) {
        const z = a === -y ? b : a;
        v.linea([[-x - 2, z], [-2, z], [-1, z + 1.5], [1, z - 1.5], [2, z], [x + 2, z]], cota);
      }
    }
    const proyectar = u => (u - Math.sign(u) * (L - largo) / 2) * k;
    const visible = u => !corte || Math.abs(u) > (L - largo) / 2 + 3 / k;
    if (trans) for (const u of posiciones(trans, 1000).filter(visible)) {
      const a = trans.tramo * k / 2;
      v.linea([[-a, proyectar(u)], [a, proyectar(u)]], acero);
    }
    for (const linea of patas) if (visible(linea[0][1]))
      v.linea(linea.slice(1).map(([u, w]) => [u * k, proyectar(w)]), acero);
    const nivel = y * .55;
    v.linea([[-x - 5, nivel], [x + 5, nivel]], cota, [5, 1, 1, 1]);
    for (const lado of [-1, 1]) {
      v.texto(lado * (x + 4), nivel + 2, 'A');
      v.linea([[x + 1, lado * y], [x + 15, lado * y]], cota);
      v.linea([[lado * x, -y - 1], [lado * x, -y - 8]], cota);
    }
    dimension(v, [-y, x + 14], [y, x + 14], fijo(L), true, 4);
    dimension(v, [-x, -y - 7], [x, -y - 7], fijo(B), false, -5);
    v.texto(0, -76, tipo);
    if (corte) v.texto(0, -83, 'Tramo interrumpido · L real ' + fijo(L) + ' m');
    return v;
  }

  function perfil() {
    const escala = elegirEscala(Math.max(B * 1000 / 104, alto * 1000 / 44)), k = 1000 / escala;
    const v = grupo([50, -48], 1 / k, 'CORTE A-A', 100);
    v.ancho = 144;
    v.texto(0, 39, 'Escala 1:' + escala);
    const x = B * k / 2, c = t * k / 2, base = -21, cima = base + h * k, fin = base + alto * k;
    const suelo = base + Df * k;
    seccionRayada(v, rect(x, base, cima), concreto);
    const pared = rect(c, cima, fin);
    if (p) seccionRayada(v, pared, concreto);
    else {
      v.linea(pared, concreto);
      for (let z = cima + 3, i = 0; z < fin; z += 3, i++) {
        v.linea([[-c, z], [c, z]], cota);
        const u = i % 2 ? c / 2 : -c / 2;
        v.linea([[u, z - 3], [u, z]], cota);
      }
    }
    for (const lado of [-1, 1]) v.linea([[lado * c, suelo], [lado * (x + 6), suelo]], 'C-TOPO-EXST');
    v.texto(0, 32, 'Terreno ±0.00 m · Cara superior ' + fijo(h - Df) + ' m · Base −' + fijo(Df) + ' m');
    dimension(v, [-c, fin + 3], [c, fin + 3], fijo(t), false, 2);
    dimension(v, [base, -x - 8], [cima, -x - 8], fijo(h), true, -4);
    dimension(v, [-x, base - 4], [x, base - 4], fijo(B), false, -4);
    if (trans) {
      const radio = db / (2 * escala), z = base + rec / escala + radio;
      v.linea(trans.perfil.map(([u, w]) => [u / escala, z + w / escala]), acero);
      for (const u of posiciones(longitudinal, escala)) {
        v.linea(Array.from({ length: 17 }, (_, i) => [u + radio * Math.cos(i * Math.PI / 8),
          z + 2 * radio + radio * Math.sin(i * Math.PI / 8)]), acero, undefined, '#B52323');
      }
    }
    for (const linea of ejes.map(x => patas.find(a => a[0][0] === x)).filter(Boolean))
      v.linea(linea.map(([u, , z]) => [u * k, base + z * k]), acero);
    const rotulos = [...armado.barras, ...(p ? [{ eje: 'Pasadores', db: p.diametro, separacion: p.separacion }] : [])];
    rotulos.forEach((f, i) => v.texto(0, -35 - 5 * i,
      'P' + (i + 1) + ' · ' + f.eje + ' Ø' + f.db + ' c/' + enCm(f.separacion, 1) + ' cm'));
    return v;
  }

  function iso() {
    const largo = Math.min(L, Math.max(2 * B, 3 * alto, p ? 6 * p.separacion / 1000 + 2 * rec / 1000 : 0)), marco = grupo([55, 48], .01, 'VISTA ISOMÉTRICA', 96);
    marco.ancho = 140;
    const barras = trans ? [
      { ...trans, cantidad: Math.min(trans.cantidad, 1 + Math.floor((largo * 1000 - 2 * rec - db) / trans.separacion)) },
      { ...longitudinal, perfil: [[rec - largo * 500, 0], [largo * 500 - rec, 0]] },
    ] : [];
    return isometricaZapata({ h, rec, db, barras }, { marco, ancho: B, fondo: largo, arranque: alto,
      columnas: [{ x: 0, cx: t, cy: largo }], patas: patas.filter(a => Math.abs(a[0][1]) <= largo / 2 - rec / 1000) }, opciones);
  }
  function diagramaServicio() {
    const v = grupo([199, -65], .01, 'PRESIÓN DE SERVICIO', 68);
    v.ancho = 112;
    v.texto(0, 22, 'Sin escala · kPa');
    const signo = (d.MD ?? 0) + (d.ML ?? 0) < 0 ? -1 : 1;
    const x = 44 * signo, ancho = r.contactoTotal ? B : 3 * (B / 2 - r.e);
    const pie = x * (1 - 2 * ancho / B), z = 12 - 28 * r.qmin / r.qmax;
    v.linea([[-44, 12], [44, 12]], cota);
    v.linea([[pie, 12], [pie, z], [x, -16], [x, 12]], 'C-TOPO-EXST');
    for (let i = 1; i < 12; i++) {
      const u = pie + (x - pie) * i / 12;
      v.linea([[u, 12], [u, z - (16 + z) * i / 12]], cota);
    }
    v.texto(-x, -22, fijo(r.qmin));
    v.texto(x, -22, fijo(r.qmax));
    v.texto(0, -30, r.contactoTotal ? 'Contacto total' : 'Contacto parcial');
    return v;
  }
  if (vista) return { planta, perfil, '3d': iso }[vista]();
  return { titulo: 'ZAPATA CORRIDA BAJO MURO', subtitulo: tipo, lamina: 'ZC-01',
    grupos: [planta(), perfil(), iso(), diagramaServicio()], csv: tieneArmado(r) ? acerosZapataCsv(caso) : null,
    filas: [['Veredicto global', estado(r.cumple), true], ['Muro', muro], ['Zapata', tipo],
      ['Presión admisible', fijo(d.qadm) + ' kPa'], ['Presión máxima', fijo(r.qmax) + ' kPa'],
      ['Carga muerta', fijo(d.PD) + ' kN/m'], ['Carga viva', fijo(d.PL ?? 0) + ' kN/m'],
      ['Presión de diseño', fijo(r.qu) + ' kPa'], ['Momento', fijo(r.momento) + ' kN·m/m'],
      ['Cortante', fijo(r.cortante.Vu) + ' kN/m'],
      ['Hormigón f′c', (d.fc ?? 21) + ' MPa'], ['Norma', 'NSR-10 Título C']],
    notas: [...(trans ? ['Longitudinales sobre transversales. Recubrimiento ' + rec + ' mm. Anclaje ' + (r.anclaje.tipo ?? 'insuficiente') + '.',
      'Empalmes por línea longitudinal ' + r.empalme.cantidad + ' de ' + fijo(r.empalme.longitud) + ' mm incluidos en planilla.'] : []),
      ...(p ? ['Pasadores en ' + p.capas + ' capa(s). Traslapo ' + fijo(p.traslapo) + ' mm.'] : []),
      ...(!r.cumple ? ['No cumple. Revise la memoria antes de construir.'] : []),
      ...(r.traccionUnion ? ['Diseñar la unión a tracción por separado.'] : [])] };
}

module.exports = { planoCorrida };
