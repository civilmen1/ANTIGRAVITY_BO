const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { inicial } = require('../ui/datos');
const { planillaMuro } = require('./acerosMuro');
const { armaduras } = require('./croquisArmado');

const { num } = require('../../../frava-canal/src/draw/numero');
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
      planta.texto(0, r.dentellon ? 47 : 55, 'Recubrimiento de zapata ' + recubrimientoZapata + ' mm');
      planta.texto(0, -61, nota);
      planta.texto(0, -67, cierre);
      corte.texto(0, -79, norma);
      if (r.dentellon) detalleU(corte, d, r);
    },
    filas: armaduras({ ...inicial.armado, ...d }, r).map(({ nombre, e, rotulo }) =>
      [nombre, e.barras || e.separacion > 0 ? rotulo + ' mm' : 'No cabe']),
    notas: ['Diámetros y separaciones en mm.'],
  };
}

function detalleU(v, d, r) {
  const { perfil, db } = armaduras(d, r).find(b => b.e === r.dentellon);
  const { anclaje: a, longitud } = r.dentellon;
  if (!perfil.length) return v.texto(0, -55, 'Dentellón · U sin anclaje viable');
  const ancho = d.dentellonAncho * 1000 - 2 * (d.recubrimientoZapata ?? 75);
  const h = a.disponibleArriba + a.disponibleAbajo;
  const escala = Math.min(30 / h, 38 / (ancho + (a.arriba === 'gancho' ? 34 * db : 0)));
  const centro = (d.dentellonX ?? d.puntera) + d.dentellonAncho / 2;
  const iz = -32 - ancho * escala / 2, base = -65;
  v.linea(perfil.map(([x, y]) => [-32 + (x - centro) * 1000 * escala,
    base + (1000 * y + a.disponibleAbajo) * escala]), ACERO);
  dimension(v, [iz, base - 4], [iz + ancho * escala, base - 4], num(ancho), false, -4);
  dimension(v, [base, -57], [base + h * escala, -57], num(h), true, -4);
  v.texto(21, -39, 'DETALLE U · mm · sin escala');
  v.texto(21, -46, 'Ø' + db + ' · L = ' + num(longitud));
  v.texto(21, -53, 'Arriba · ' + num(a.disponibleArriba) + ' · ' + a.arriba);
  v.texto(21, -60, 'Abajo · ' + num(a.disponibleAbajo));
  if (a.arriba === 'gancho') v.texto(21, -67, 'Dos patas de ' + num(12 * db));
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
    if ((!e.separacion && !e.barras) || perfil?.length === 0) continue;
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
  if (r.dentellon) {
    const u = barras.find(b => b.e === r.dentellon);
    const l = barras.find(b => b.e === r.dentellon.longitudinal);
    const centro = (d.dentellonX ?? puntera) + d.dentellonAncho / 2;
    const fondo = p([centro, -d.dentellonProfundidad])[1];
    const [a, b] = p([centro, -d.dentellonProfundidad + borde]);
    v.linea([[a, b], [a + 6, b + 2], [22, fondo - 1]], 'C-ANNO-DIMS');
    v.texto(39, fondo - 1, 'Dentellón · ' + (u.perfil.length ? u.rotulo : 'no cabe'));
    if (l.centros.length) {
      v.linea([p(l.centros[1]), [19, fondo - 7]], 'C-ANNO-DIMS');
      v.texto(39, fondo - 7, 'Longitudinal · ' + l.rotulo);
    }
    rotular(punta, 'Puntera', [(borde + puntera) / 2, abajo], x0 - 27, base + 10);
  } else rotular(punta, 'Puntera', [(borde + puntera) / 2, abajo], xPunta, y0 - 23, '',
    [[x0 - 4, y0 + 1], [x0 - 4, y0 - 19], [xPunta, y0 - 19]]);
  rotular(talon, 'Talón', [cara + r.talon * .4, yt], p([cara + r.talon * .4, 0])[0] + 24, Math.min(nivel(.52) - 12, base + 15),
    ' · cara ' + r.talonZapata.cara);
  rotular(temperatura, 'Temperatura', reparto.at(-2) ?? [B - mt, mt], p([B, 0])[0] + (r.hidraulica ? 7 : 15), base + 5);
}

function plantaArmada({ B, H, puntera, espesorBase, espesorZapata, dentellonAncho, dentellonX = puntera }, acero) {
  const largo = .75 * H;
  const escala = require('../../../frava-canal/src/draw/laminaA3').elegirEscala(1000 * Math.max(B / 102, largo / 96));
  const v = grupo([198, -24], escala / 1000, 'PLANTA DE ZAPATA', dentellonAncho ? 128 : 144);
  v.ancho = 116;
  v.texto(0, dentellonAncho ? 53 : 61, 'Escala 1:' + escala + ' · Tramo representativo');
  const punto = ([x, y]) => [(y - B / 2) / v.factor, (x - largo / 2) / v.factor - 6];
  v.linea([[0,0],[largo,0],[largo,B],[0,B],[0,0]].map(punto), 'C-ANNO-DIMS');
  for (const y of [puntera, puntera + espesorBase]) v.linea([[0,y],[largo,y]].map(punto), 'C-ANNO-DIMS');
  if (dentellonAncho) for (const y of [dentellonX, dentellonX + dentellonAncho]) {
    v.linea([[0,y],[largo,y]].map(punto), 'C-ANNO-DIMS', [2, 1]);
  }
  for (const barra of acero) if (barra.every(p => p[2] <= espesorZapata)) v.linea(barra.map(punto), ACERO);
  return v;
}

module.exports = { plantaArmada, ACERO, datosArmado, dibujarArmado };
