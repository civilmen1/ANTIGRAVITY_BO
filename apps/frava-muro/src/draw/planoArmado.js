const { grupo } = require('../../../frava-agua/src/draw/planosAgua');
const { inicial } = require('../ui/datos');
const { armaduras } = require('./croquisArmado');

const ACERO = 'S-CONC-RBAR';

function datosArmado(d, r) {
  const { fc = 21, fy = 420, recubrimientoPantalla = 50, recubrimientoZapata = 75 } = d;
  const cuadro = grupo([198, -45], .01, 'ESPECIFICACIONES DEL ARMADO', 70);
  cuadro.ancho = 104;
  const norma = 'ACI 318-08, según NSR-10 Título C';
  const nota = 'Anclajes y empalmes: no verificados por el programa;';
  const cierre = 'el proyectista los define según C.12.';
  const materiales = [`f'c = ${fc} MPa`, `fy = ${fy} MPa`];
  const recubrimientos = [`Recubrimiento de pantalla ${recubrimientoPantalla} mm`,
    `Recubrimiento de zapata ${recubrimientoZapata} mm`];
  cuadro.tabla = true;
  cuadro.texto(0, 16, materiales.join('     ·     '));
  cuadro.texto(0, 9, recubrimientos[0]);
  cuadro.texto(0, 2, recubrimientos[1]);
  cuadro.texto(0, -6, norma);
  cuadro.linea([[-47, -11], [47, -11]], 'C-ANNO-DIMS');
  cuadro.texto(0, -19, nota, 2.1);
  cuadro.texto(0, -25, cierre, 2.1);
  return {
    armado: true, cuadro,
    filas: [
      ['Hormigón', materiales[0]], ['Acero', materiales[1]],
      ['Recubrimiento de pantalla', recubrimientoPantalla + ' mm'],
      ['Recubrimiento de zapata', recubrimientoZapata + ' mm'],
      ['Norma', norma],
      ...armaduras({ ...inicial.armado, ...d }, r).map(({ nombre, e, rotulo }) =>
        [nombre, e.separacion > 0 ? rotulo + ' mm' : 'No cabe']),
    ],
    notas: ['Diámetros y separaciones en mm.', nota + ' ' + cierre],
  };
}

function dibujarArmado(v, p, entrada, r) {
  const d = { ...inicial.armado, ...entrada };
  const { H, B, puntera, espesorBase, espesorCorona, espesorZapata: z,
    recubrimientoPantalla: rp, recubrimientoZapata: rz } = d;
  const [vertical, horizontal, punta, talon, temperatura] = armaduras(d, r);
  const cara = puntera + espesorBase;
  const xp = puntera + r.pantalla.d / 1000;
  const abajo = z - r.puntera.d / 1000;
  const superior = r.talonZapata.cara === 'superior';
  const yt = superior ? r.talonZapata.d / 1000 : abajo;
  const borde = rz / 1000;

  const largo = .75 * H;
  v.acero = [];
  function distribuir({ e }, inicio, fin) {
    if (!(e.separacion > 0)) return;
    const paso = e.separacion / 1000;
    for (let x = paso / 2; x < largo; x += paso) v.acero.push([[x, ...inicio], [x, ...fin]]);
  }
  distribuir(vertical, [xp, z], [xp, H - rp / 1000]);
  if (puntera > borde) distribuir(punta, [borde, abajo], [puntera, abajo]);
  if (B - borde > cara) distribuir(talon, [cara, yt], [B - borde, yt]);
  // La penetración en la zapata es esquemática, sin dimensionar el anclaje.
  v.linea([[xp, borde], [xp, H - rp / 1000]].map(p), ACERO);
  if (puntera > borde) v.linea([[borde, abajo], [puntera, abajo]].map(p), ACERO);
  if (B - borde > cara) v.linea([[cara, yt], [B - borde, yt]].map(p), ACERO);

  // Un punto por corte. El radio queda en mm de papel hasta la exportación.
  function cortes({ e, db }, inicio, fin, posiciones) {
    const puntos = [];
    if (!(e.separacion > 0)) return puntos;
    for (let a = inicio; a <= fin + 1e-9; a += e.separacion / 1000) {
      const fila = posiciones(a);
      puntos.push(fila[0]);
      for (const centro of fila) {
        v.acero.push([[0, ...centro], [largo, ...centro]]);
        v.linea([p(centro)], ACERO);
        v.trazos.at(-1).radio = db / (2000 * v.factor);
      }
    }
    return puntos;
  }
  const mh = (rp + horizontal.db / 2) / 1000;
  const horizontales = cortes(horizontal, z + mh, H - mh, y => {
    const frente = puntera + (espesorBase - espesorCorona) * (y - z) / (H - z);
    const fila = [[cara - mh, y]];
    if (r.horizontal.capas === 2) fila.push([frente + mh, y]);
    return fila;
  });
  const mt = (rz + temperatura.db / 2) / 1000;
  const reparto = cortes(temperatura, mt, B - mt, x => [[x, superior && x > cara ? z - mt : mt]]);

  function rotular({ e, db }, nombre, destino, x, y, detalle = '') {
    const texto = e.separacion > 0 ? `${nombre} Ø${db} c/${e.separacion}` : nombre + ': no cabe';
    const lado = x < p(destino)[0] ? -1 : 1;
    const [u, w] = p(destino);
    const fin = Math.max(u - 14, Math.min(u + 14, x - lado * 16));
    v.linea([[u, w], [fin, y - 1]], 'C-ANNO-DIMS');
    v.texto(x, y, texto + detalle, 2.5);
  }
  const altura = t => z + (H - z) * t;
  const nivel = t => p([0, altura(t)])[1];
  rotular(vertical, 'Pantalla', [xp, altura(.78)], p([xp, 0])[0] + 24, Math.max(20, nivel(.78)));
  rotular(horizontal, 'Horizontal', horizontales[Math.floor(horizontales.length / 2)] ?? [xp, altura(.5)],
    p([xp, 0])[0] + 30, nivel(.52), r.horizontal.capas === 2 ? ' · dos capas' : ' · una capa');
  const base = p([0, z])[1];
  rotular(punta, 'Puntera', [(borde + puntera) / 2, abajo], p([0, 0])[0] + 3, base + 10);
  rotular(talon, 'Talón', [cara + r.talon * .4, yt], p([cara + r.talon * .4, 0])[0] + 24, Math.min(nivel(.52) - 12, base + 15),
    ' · cara ' + r.talonZapata.cara);
  rotular(temperatura, 'Temperatura', reparto.at(-2) ?? [B - mt, mt], p([B, 0])[0] + 15, base + 5);
}

// El escritor común ya aplicó el origen y la escala al centro. Conservar su handle.
function circulosDxf(dxf, corte) {
  const radios = corte.trazos.filter(t => t.radio).map(t => t.radio * corte.factor);
  if (!radios.length) return dxf;
  let i = 0;
  return dxf.replace(/^LWPOLYLINE\n(  5\n[^\n]+\n330\n[^\n]+\n100\nAcDbEntity\n  8\nS-CONC-RBAR\n)100\nAcDbPolyline\n 90\n1\n 70\n0\n( 10\n[^\n]+\n 20\n[^\n]+\n)/gm,
    (_, cab, centro) => `CIRCLE\n${cab}100\nAcDbCircle\n${centro} 30\n0\n 40\n${radios[i++]}\n`);
}

function plantaArmada({ B, H, puntera, espesorBase, espesorZapata }, acero) {
  const largo = .75 * H;
  const escala = require('../../../frava-canal/src/draw/laminaA3').elegirEscala(1000 * Math.max(B / 92, largo / 48));
  const v = grupo([77, -54], escala / 1000, 'PLANTA DE ZAPATA', 70);
  v.ancho = 104;
  v.texto(0, 24, 'Escala 1:' + escala + ' · Tramo representativo');
  const punto = ([x, y]) => [(y - B / 2) / v.factor, (x - largo / 2) / v.factor - 6];
  v.linea([[0,0],[largo,0],[largo,B],[0,B],[0,0]].map(punto), 'C-ANNO-DIMS');
  for (const y of [puntera, puntera + espesorBase]) v.linea([[0,y],[largo,y]].map(punto), 'C-ANNO-DIMS');
  for (const barra of acero) if (barra.every(p => p[2] <= espesorZapata)) v.linea(barra.map(punto), ACERO);
  return v;
}

module.exports = { plantaArmada, ACERO, datosArmado, dibujarArmado, circulosDxf };
