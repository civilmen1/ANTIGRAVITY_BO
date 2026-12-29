const { grupo } = require('../../../frava-agua/src/draw/planosAgua');
const { inicial } = require('../ui/datos');
const { planillaMuro } = require('./acerosMuro');
const { armaduras } = require('./croquisArmado');

const ACERO = 'S-CONC-RBAR';

function datosArmado(d, r) {
  const { fc = 21, fy = 420, recubrimientoPantalla = 50, recubrimientoZapata = 75 } = d;
  const norma = 'ACI 318-08, según NSR-10 Título C';
  const nota = 'Las longitudes incluyen su gancho. Los traslapos no están contados.';
  const cierre = 'Pantalla · Traslapo clase B de ' + Math.ceil(r.pantalla.anclaje.traslapo) + ' mm';
  const materiales = [`f'c = ${fc} MPa`, `fy = ${fy} MPa`];
  return {
    armado: true, planilla: planillaMuro(d, r),
    anotar(corte, planta) {
      corte.texto(0, 70, materiales.join('   ·   '));
      corte.texto(0, 64, 'Recubrimiento de pantalla ' + recubrimientoPantalla + ' mm');
      planta.texto(0, 55, 'Recubrimiento de zapata ' + recubrimientoZapata + ' mm');
      planta.texto(0, -61, nota);
      planta.texto(0, -67, cierre);
      corte.texto(0, -79, norma);
    },
    filas: armaduras({ ...inicial.armado, ...d }, r).map(({ nombre, e, rotulo }) =>
      [nombre, e.separacion > 0 ? rotulo + ' mm' : 'No cabe']),
    notas: ['Diámetros y separaciones en mm.'],
  };
}

function dibujarArmado(v, p, entrada, r) {
  const d = { ...inicial.armado, ...entrada };
  const { H, B, puntera, espesorBase, espesorZapata: z, recubrimientoZapata: rz } = d;
  const barras = armaduras(d, r);
  const [vertical, horizontal, punta, talon, temperatura, frontal] =
    [r.pantalla, r.horizontal, r.puntera, r.talonZapata, r.temperatura, r.frente].map(e => barras.find(b => b.e === e));
  const cara = puntera + espesorBase;
  const xp = vertical.perfil[0][0], abajo = z - r.puntera.d / 1000;
  const yt = r.talonZapata.cara === 'superior' ? r.talonZapata.d / 1000 : abajo;
  const borde = rz / 1000, largo = .75 * H;
  v.acero = [];
  for (const { e, db, perfil, centros } of barras) {
    if (!e.separacion) continue;
    if (perfil) {
      v.linea(perfil.map(p), ACERO);
      const paso = e.separacion / 1000;
      const inicio = e === r.frente || e.cara === 'inferior' ? paso / 4 : paso / 2;
      for (let x = inicio; x < largo; x += paso) v.acero.push(perfil.map(([u, y]) => [x, u, y]));
    } else for (const centro of centros) {
      v.acero.push([[0, ...centro], [largo, ...centro]]);
      v.linea([p(centro)], ACERO);
      v.trazos.at(-1).radio = db / (2000 * v.factor);
    }
  }
  const horizontales = horizontal.centros, reparto = temperatura.centros;
  const mt = (rz + temperatura.db / 2) / 1000;
  function rotular({ e, db }, nombre, destino, x, y, detalle = '', guia) {
    const texto = e.separacion > 0 ? `${nombre} Ø${db} c/${e.separacion}` : nombre + ': no cabe';
    const lado = x < p(destino)[0] ? -1 : 1;
    const [u, w] = p(destino);
    const fin = Math.max(u - 14, Math.min(u + 14, x - lado * 16));
    v.linea([[u, w], ...(guia ?? [[fin, y - 1]])], 'C-ANNO-DIMS');
    v.texto(x, y, texto + detalle, 2.5);
  }
  const altura = t => z + (H - z) * t;
  const nivel = t => p([0, altura(t)])[1];
  rotular(vertical, 'Pantalla', [xp, altura(.78)], p([xp, 0])[0] + 24, Math.max(20, nivel(.78)));
  if (frontal) {
    const [u, y] = frontal.perfil[0], [x] = frontal.perfil[1];
    rotular(frontal, 'Cara frontal', [x + .65 * (u - x), z + .65 * (y - z)], p([xp, 0])[0] + 26, nivel(.65));
  }
  rotular(horizontal, 'Horizontal', horizontales[Math.floor(horizontales.length / 2)] ?? [xp, altura(.5)],
    p([xp, 0])[0] + 30, nivel(.52), r.horizontal.capas === 2 ? ' · dos capas' : ' · una capa');
  const base = p([0, z])[1];
  // Debajo de la cadena de cotas, a la izquierda de la cota total.
  const [x0, y0] = p([0, 0]);
  const xPunta = Math.max(-56, (x0 + p([B, 0])[0]) / 2 - 34);
  rotular(punta, 'Puntera', [(borde + puntera) / 2, abajo], xPunta, y0 - 23, '',
    [[x0 - 4, y0 + 1], [x0 - 4, y0 - 19], [xPunta, y0 - 19]]);
  rotular(talon, 'Talón', [cara + r.talon * .4, yt], p([cara + r.talon * .4, 0])[0] + 24, Math.min(nivel(.52) - 12, base + 15),
    ' · cara ' + r.talonZapata.cara);
  rotular(temperatura, 'Temperatura', reparto.at(-2) ?? [B - mt, mt], p([B, 0])[0] + 15, base + 5);
}

function plantaArmada({ B, H, puntera, espesorBase, espesorZapata }, acero) {
  const largo = .75 * H;
  const escala = require('../../../frava-canal/src/draw/laminaA3').elegirEscala(1000 * Math.max(B / 102, largo / 96));
  const v = grupo([198, -24], escala / 1000, 'PLANTA DE ZAPATA', 144);
  v.ancho = 116;
  v.texto(0, 61, 'Escala 1:' + escala + ' · Tramo representativo');
  const punto = ([x, y]) => [(y - B / 2) / v.factor, (x - largo / 2) / v.factor - 6];
  v.linea([[0,0],[largo,0],[largo,B],[0,B],[0,0]].map(punto), 'C-ANNO-DIMS');
  for (const y of [puntera, puntera + espesorBase]) v.linea([[0,y],[largo,y]].map(punto), 'C-ANNO-DIMS');
  for (const barra of acero) if (barra.every(p => p[2] <= espesorZapata)) v.linea(barra.map(punto), ACERO);
  return v;
}

module.exports = { plantaArmada, ACERO, datosArmado, dibujarArmado };
