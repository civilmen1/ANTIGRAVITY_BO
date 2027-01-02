const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { carasPilote, reticulaPilotes } = require('./planoCabezal');
const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { cara, extruir } = require('../../../frava-canal/src/draw/vista3d');
const { grupo, dimension } = require('../../../frava-agua/src/draw/planosAgua');
const { leerPerfil, defecto } = require('../calc/pilote');
const { estado } = require('./documentoZapata');
const { criterioPilote, nombres } = require('./memoriaPilote');

const GRAF = 'C-ANNO-GRAF', COTA = 'C-ANNO-DIMS';
const capas = { hormigon: 'S-CONC', acero: 'S-STEL', madera: 'S-WOOD' };
const metros = x => x.toFixed(2) + ' m';
const fuerza = q => q.toFixed(1) + ' kN';
const medida = c => c.seccion === 'circular' ? 'Ø' + metros(c.d) : c.d.toFixed(2) + ' × ' + metros(c.d);
const suelo = e => e.tipo === 'cohesivo' ? '#c3d2df' : '#f2d59b';

function materialesPiloteCsv({ entrada, resultado: r }) {
  const c = { ...defecto, ...entrada }, n = r.grupo?.pilotes ?? 1;
  const filas = [['Posicion', 'Cantidad', 'Unidad', 'Longitud_m'], ['Pilote ' + medida(c), n, 'ud', c.L]];
  if (c.material !== 'acero') filas.push([nombres[c.material] + ' de pilotes', numeroVisible(n * r.areaPunta * c.L), 'm3', '']);
  if (c.instalacion === 'excavado') filas.push(['Perforación desde la superficie', numeroVisible(n * (c.cabeza + c.L)), 'm', '']);
  return '\uFEFF' + filas.map(f => f.join(',')).join('\r\n') + '\r\n';
}

function perfil(c, r, rect) {
  const escala = elegirEscala(1000 * Math.max(c.total / 132, c.d / 12)), k = 1000 / escala;
  const v = grupo([-68, 0], 1 / k, 'PERFIL', 178);
  v.ancho = 124;
  const y = z => (c.total / 2 - z) * k - 2, x = -27, radio = c.d * k / 2;
  v.texto(0, 78, 'Escala 1:' + escala);
  v.texto(x, 71, 'Cabeza a ' + metros(c.cabeza));
  if (c.nf != null) v.texto(29, 71, 'N.F. ' + metros(c.nf));
  const limite = z => v.linea([[-47, y(z)], [-7, y(z)]], 'C-TOPO-EXST');
  limite(0);
  let anterior = 73;
  c.estratos.forEach((e, i) => {
    const bajo = y(e.z2), alto = y(e.z1), medio = (alto + bajo) / 2;
    const arcilla = e.tipo === 'cohesivo';
    v.linea(rect(20, bajo, alto, x), GRAF, undefined, suelo(e));
    for (let h = bajo + 2; h < alto - 1; h += 4) {
      for (let a = -45; a < -10; a += 5) {
        v.linea([[a, h], [a + 2, h + (arcilla ? 0 : 1)]], GRAF);
        v.trazos.at(-1).contorno = arcilla ? '#8096a6' : '#b39358';
      }
    }
    limite(e.z2);
    // Reserva espacio para los estratos delgados que quedan por rotular.
    const z = Math.max(-63 + 11 * (c.estratos.length - i - 1), Math.min(61, anterior - 11, medio));
    anterior = z;
    v.linea([[-7, medio], [0, z]], COTA);
    const nombre = e.nombre || (arcilla ? 'Arcilla' : 'Arena');
    v.texto(30, z + 2, nombre.length > 28 ? nombre.slice(0, 27) + '…' : nombre);
    const resistencia = arcilla ? 'cu ' + +e.cu.toFixed(2) + ' kPa' : 'φ ' + +e.phi.toFixed(2) + '°';
    v.texto(30, z - 3, '-' + metros(e.z2) + ' · γ ' + +e.gamma.toFixed(2) + ' kN/m³ · ' + resistencia, 2.1);
  });
  if (c.nf != null && c.nf <= c.total) v.linea([[-49, y(c.nf)], [-5, y(c.nf)]], 'C-CANL-AGUA');
  const cabeza = y(c.cabeza), punta = y(c.cabeza + c.L);
  const fuste = rect(radio, punta, cabeza, x);
  v.linea(fuste, GRAF, undefined, '#ffffff');
  v.linea(fuste, capas[c.material]);
  for (const nivel of [cabeza, punta]) v.linea([[-54, nivel], [x - radio, nivel]], COTA);
  dimension(v, [punta, -53], [cabeza, -53], 'L = ' + metros(c.L), true, -2);
  for (const e of r.capas.filter(a => a.negativa)) {
    const a = x + radio + 3, b = y(e.hasta), h = Math.min(1.5, (y(e.desde) - b) / 2);
    v.linea([[a, y(e.desde)], [a, b], [a - h, b + h], [a, b], [a + h, b + h]], GRAF);
    v.trazos.at(-1).contorno = '#b52323';
  }
  v.texto(0, -76, 'Arcilla · trazo horizontal     /     Arena · trazo inclinado');
  if (r.friccionNegativa) v.texto(0, -82, 'Flecha roja · fricción negativa');
  return v;
}

function planta(c, r, centros, B, D, rect) {
  const escala = elegirEscala(1000 * Math.max(B / 42, D / 42)), k = 1000 / escala;
  const v = grupo([62, 45], 1 / k, c.grupo ? 'PLANTA DEL GRUPO' : 'SECCIÓN DEL PILOTE', 88);
  v.ancho = 68;
  v.texto(0, 33, 'Escala 1:' + escala);
  const X = B * k / 2, Y = D * k / 2, a = c.d * k / 2;
  for (const [x, y] of centros) {
    if (c.seccion === 'circular') {
      v.linea([[x * k, y * k]], capas[c.material]);
      Object.assign(v.trazos.at(-1), { radio: a, grosor: .70 });
    } else v.linea(rect(a, y * k - a, y * k + a, x * k), capas[c.material]);
  }
  if (r.grupo?.bloque) v.linea([...rect(X, -Y, Y), [-X, -Y]], COTA, [2, 1]);
  dimension(v, [-X, -Y - 4], [X, -Y - 4], B.toFixed(2), false, -4);
  if (c.grupo) {
    dimension(v, [-Y, X + 4], [Y, X + 4], D.toFixed(2), true, 4);
    const vertical = c.grupo.nx === 1, inicio = -(vertical ? Y : X) + a, lado = vertical ? -X - 4 : Y + 4;
    dimension(v, [inicio, lado], [inicio + c.grupo.s * k, lado], 's = ' + metros(c.grupo.s), vertical, vertical ? -2 : 2);
  }
  v.texto(0, -37, (r.grupo ? r.grupo.pilotes + ' pilotes · ' : '') + medida(c));
  return v;
}

function grafico(c, r) {
  const v = grupo([62, -45], .01, 'CAPACIDAD SEGÚN LA LONGITUD', 88);
  v.ancho = 134;
  v.texto(0, 33, 'Sin escala · Pilote aislado');
  const puntos = r.curva.filter(p => p.Qadm != null);
  const largo = Math.max(c.L, ...puntos.map(p => p.L)), max = Math.max(r.Qadm, ...puntos.map(p => p.Qadm));
  const x = l => -44 + 100 * l / largo, y = q => -26 + 47 * q / max;
  v.texto(-44, 26, 'Qadm (kN)');
  v.texto(54, -38, 'L (m)');
  for (let i = 0; i <= 4; i++) {
    const l = largo * i / 4, q = max * i / 4;
    v.linea([[x(0), y(q)], [x(largo), y(q)]], COTA);
    v.texto(-54, y(q) - 1, q.toFixed(1));
    v.texto(x(l), -31, String(+l.toFixed(2)));
  }
  v.linea([[x(0), y(0)], [x(0), y(max)]], COTA);
  if (puntos.length > 1) {
    v.linea(puntos.map(p => [x(p.L), y(p.Qadm)]), GRAF);
    v.trazos.at(-1).contorno = '#087cab';
  }
  if (puntos.length === 1) {
    const [p] = puntos;
    v.linea([[x(p.L) - 1, y(p.Qadm)], [x(p.L) + 1, y(p.Qadm)]], GRAF);
  }
  const a = x(c.L), b = y(r.Qadm);
  v.linea([[a - 1.6, b], [a, b + 1.6], [a + 1.6, b], [a, b - 1.6]], GRAF, undefined, '#bd5015');
  v.texto(0, -38, 'Punto elegido · ' + metros(c.L) + ' · ' + fuerza(r.Qadm));
  return v;
}

function isometrica(c, centros, B, D, rect, proyectar, opciones) {
  const v = grupo([196, -46], .01, 'VISTA ISOMÉTRICA', 104);
  v.ancho = 116;
  v.texto(0, 41, 'Sin escala');
  v.texto(36, -5, 'L = ' + metros(c.L));
  v.linea([[23, -4], [12, -4]], COTA);
  // Corte abierto del suelo para que se vea el fuste completo.
  const margen = Math.max(c.d, c.L / 10);
  const X = B / 2 + margen, Y = D / 2 + margen;
  const caras = c.estratos.flatMap(e => {
    const color = { relleno: suelo(e) };
    const fondo = Math.max(e.z1, c.cabeza + c.L);
    return [
      ...extruir(rect(Y, -e.z2, -e.z1), B / 2, X, color),
      ...extruir(rect(margen / 2, -e.z2, -e.z1, Y - margen / 2), -X, B / 2, color),
      ...(fondo < e.z2 ? extruir(rect(Y - margen / 2, -e.z2, -fondo, -margen / 2), -X, B / 2, color) : []),
    ];
  }).map(f => ({ ...f, orden: -1 }));
  for (const [x, y] of centros) {
    const lados = carasPilote(x, y, c.d, c.L, c.cabeza, c.seccion === 'circular');
    caras.push(...lados, cara(lados.map(f => f.puntos3d[0])));
  }
  return proyectar(v, caras, 112, 88, 37, opciones);
}

function planoPilote(d, r, { rect, proyectar, vista, opciones }) {
  const c = leerPerfil(d), g = r.grupo;
  const { nx, ny, s } = c.grupo ?? { nx: 1, ny: 1, s: 0 };
  const B = (nx - 1) * s + c.d, D = (ny - 1) * s + c.d;
  const { pilotes: centros } = reticulaPilotes(nx, ny, s, s);
  if (vista === 'perfil') return perfil(c, r, rect);
  if (vista === '3d') return isometrica(c, centros, B, D, rect, proyectar, opciones);
  if (vista === 'planta') return planta(c, r, centros, B, D, rect);
  const filas = [['Instalación', nombres[c.instalacion]], ['Material', nombres[c.material]],
    ['Fuste', 'Qs = ' + fuerza(r.Qs)], ['Punta', 'Qb = ' + fuerza(r.Qb)],
    ['Criterio del pilote aislado', criterioPilote(r)], ['Qadm aislado', fuerza(r.Qadm)]];
  if (g) filas.push(['Grupo', g.bloque ? (g.Qadm < g.pilotes * r.Qadm ? 'Rige el bloque' : 'Rige la suma individual') : 'Converse-Labarre'],
    ['Qadm del grupo', fuerza(g.Qadm)]);
  if (r.friccionNegativa) filas.push(['Arrastre', 'Fricción negativa = ' + fuerza(r.friccionNegativa)]);
  filas.push(['Capacidad', 'Qadm por pilote = ' + fuerza(r.QadmPorPilote), true],
    ['Servicio', 'Carga por pilote = ' + fuerza(r.cargaPorPilote)]);
  if (r.limiteEstructural != null) filas.push(['Límite del hormigón',
    fuerza(r.limiteEstructural) + (r.limiteEstructural <= r.QadmPorPilote ? ' · Rige' : '')]);
  if (g && c.instalacion === 'excavado') filas.push(['Separación mínima de 3d', estado(g.cumpleSeparacion)]);
  filas.push(['Veredicto global', estado(r.cumple), true]);
  const notas = ['Capacidad según J. Alva Hurtado, Cimentaciones Profundas, y NAVFAC DM 7.2 (1984) según GEO5.',
    'Confirmar la capacidad con un ensayo de carga. No incluye asentamiento ni carga lateral.'];
  if (c.material === 'hormigon') notas.push('La armadura del pilote no está calculada. La define el proyectista.');
  return { titulo: 'CAPACIDAD DEL PILOTE', subtitulo: g ? 'Perfil, planta y capacidad del grupo' : 'Perfil, sección y capacidad axial', lamina: 'PI-01', filas, notas,
    grupos: [perfil(c, r, rect), planta(c, r, centros, B, D, rect), isometrica(c, centros, B, D, rect, proyectar), grafico(c, r)] };
}

module.exports = { planoPilote, materialesPiloteCsv };
