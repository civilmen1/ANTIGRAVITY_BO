const { formularioBombeo } = require('../src/ui/datosBombeo');
const { apertura } = require('../src/ui/ejemplos');
const casoBombeo = formularioBombeo(apertura('bombeo'));
const { calcularVertiente } = require('../src/calc/captacion');
const { datosLaminaCaptacion, dxfCaptacion } = require('../src/draw/planosCaptacion');
const { calcularPluvial, leerPluvial } = require('../src/calc/pluvial');
const { calcularSumidero } = require('../src/calc/sumideros');
const { datosLaminaCamara, dxfCamara } = require('../src/draw/laminaCamara');
const { datosLaminaSumidero, dxfSumidero } = require('../src/draw/esquemasPluvial');
const { calcularSanitario, leerSanitario } = require('../src/calc/sanitario');
const { particionarColector, dxfColector, codigoColector } = require('../src/draw/laminaColector');
const { calcularRed, leerRed } = require('../src/calc/red');
const { datosPlantaRed, dxfRed } = require('../src/draw/plantaRed');
const { calcularAduccion } = require('../src/calc/aduccion');
const { particionar, dxfAduccion, codigoHoja } = require('../src/draw/laminaAduccion');

const { calcularTanque } = require('../src/calc/tanque');
const { calcularRompePresion } = require('../src/calc/rompePresion');
const { datosPlanoAgua, dxfAgua } = require('../src/draw/planosAgua');

const { BASE, EXTRAS, leerTablaPuntos, aRed, aSanitario, aPluvial, aPerfil, georreferenciarDxfRed } = require('../src/calc/tablaPuntos');

const ESTE = 590000.25, NORTE = 8175000.56;
const adaptar = (tipo, filas, adaptador) => adaptador(leerTablaPuntos(filas, { extras: EXTRAS[tipo] }));

const casos = {
  corto: { perfil: [[0, 100], [100, 96], [200, 97], [300, 94], [600, 90]], Q: 5, D: 0.1 },
  largo: {
    perfil: [[0, 300], [600, 250], [700, 255], [1400, 189], [1500, 193], [2300, 122], [2400, 126], [4000, 60]],
    Q: 4.5, D: 0.0762, clase: '9',
  },
  diametros: { perfil: [[0, 100], [210, 94], [350, 87], [700, 75]], Q: 5, D: 0.1016, D2: 0.0762, L1: 320 },
};

const casosAduccionTabla = Object.fromEntries(Object.entries(casos).map(([nombre, entrada]) => {
  const filas = entrada.perfil.map(([distancia, z], i) => [
    String(i + 1), NORTE, ESTE + distancia, z,
    i === 0 ? 'Captación' : i === entrada.perfil.length - 1 ? 'Tanque' : '', i ? String(i) : '',
  ]);
  return [nombre, { ...entrada, perfil: adaptar('aduccion', filas, aPerfil) }];
}));

const { calcularCamarasPurga } = require('../src/calc/camarasPurga');
const casosPurga = [
  ['purga_lodos', calcularCamarasPurga, { tipo: 'lodos', D: .1524, De: .16, recubrimiento: 1.12, presionEstatica: 35, L1: 500, dz1: 30, L2: 400, dz2: 24 }],
  ['purga_aire', calcularCamarasPurga, { tipo: 'aire', D: .1524, De: .16, recubrimiento: 1.12, presionEstatica: 35 }],
];

const casosObras = [
  ['tanque_circular', calcularTanque, { Qmaxd: 16.66186, Dentrada: 0.1524, Dsalida: 0.1524 }],
  ['tanque_rectangular', calcularTanque, { Qmaxd: 8, forma: 'rectangular', relacion: 1.5,
    incendio: true, Qi: 16, Dentrada: 0.1016, Dsalida: 0.1016 }],
  ['crp_automatica', calcularRompePresion, { Q: 2, Dentrada: 0.0508, Dsalida: 0.0508 }],
  ['crp_aduccion', calcularRompePresion, { aduccion: calcularAduccion(casosAduccionTabla.largo), tiempo: 8, B: 0.75 }],
];

const casosRed = {
  abierta: { Pf: 2500, nudos: 'R 0 0 100 R\nA 100 0 80 1\nB 200 0 80 1\nC 300 0 80 1',
    tramos: 'T1 R A\nT2 A B\nT3 B C', diametrosPorTramo: { T1: 0.0762, T2: 0.0762, T3: 0.0762 } },
  cerrada: { Pf: 2500, nudos: 'R -100 0 100 R\nA 0 0 80 0,5\nB 100 0 80 0,75\nC 100 100 80 1\nD 0 100 80 0,5',
    tramos: 'T1 R A\nT2 A B\nT3 B C\nT4 C D\nT5 D A' },
  dosMallas: { Pf: 2500, nudos: 'R -100 0 100 R\nA 0 0 80 0,5\nB 100 0 80 0,75\nC 100 100 80 1\nD 0 100 80 0,5\nE 200 0 80 0,5\nF 200 100 80 0,5',
    tramos: 'T1 R A\nT2 A B\nT3 B C\nT4 C D\nT5 D A\nT6 B E\nT7 E F\nT8 F C' },
};

function colectorLineal(cantidad, L, pendiente, P) {
  return { P, Dot: 122.019,
    camaras: Array.from({ length: cantidad }, (_, i) => `C${i + 1} ${L * i} 0 ${100 - pendiente * L * i}`).join('\n'),
    tramos: Array.from({ length: cantidad - 1 }, (_, i) => `T${i + 1} C${i + 1} C${i + 2}`).join('\n'),
  };
}

const casosColector = {
  colector_largo: colectorLineal(30, 50, 0.01, 8193),
  colector_caidas: colectorLineal(5, 45, 0.15, 100000),
};

const casoPluvial = {
  camaras: 'A 0 0 100\nB 50 0 99\nC 100 0 98\nD 150 0 97',
  tramos: 'T1 A B 0,3 0,6\nT2 B C 0,3 0,6\nT3 C D 0,3 0,6',
};

function filasRed(puntos, tramos, valores) {
  const anteriores = new Map(puntos.map(({ id }) => [id, []]));
  const salientes = new Map();
  for (const tramo of tramos) {
    anteriores.get(tramo.b).push(tramo.a);
    salientes.set(tramo.a, tramo);
  }
  return puntos.map((punto) => {
    const fila = [punto.id, NORTE + punto.y, ESTE + punto.x, punto.cota ?? punto.terreno,
      punto.reservorio ? 'Reservorio' : '', ...anteriores.get(punto.id)];
    return [...fila, ...Array(BASE.length - fila.length).fill(''), ...valores(punto, salientes.get(punto.id))];
  });
}

const cerradaAnterior = casosRed.cerrada;
const cerradaLeida = leerRed(cerradaAnterior.nudos, cerradaAnterior.tramos);
const casoRedTabla = { Pf: cerradaAnterior.Pf, ...adaptar('red',
  filasRed(cerradaLeida.nudos, cerradaLeida.tramos, (p) => [p.demanda]), aRed) };

const casosColectorTabla = Object.fromEntries(Object.entries(casosColector).map(([nombre, entrada]) => {
  const { P, Dot, camaras, tramos } = entrada;
  const red = leerSanitario(camaras, tramos);
  return [nombre, { P, Dot, ...adaptar('sanitario',
    filasRed(red.camaras, red.tramos, (p, t) => [p.descarga, t?.via]), aSanitario) }];
}));

const pluvialLeido = leerPluvial(casoPluvial.camaras, casoPluvial.tramos);
const casoPluvialTabla = adaptar('pluvial', filasRed(pluvialLeido.camaras, pluvialLeido.tramos,
  (_, t) => [t?.area_ha, t?.C, t?.Qsanitario, t?.via]), aPluvial);

const casoVertiente = { Qdis: 1.5, QminFuente: 2, QmaxFuente: 3, Dc: 50.8, dCriba: 5, E: 0.30 };

if (require.main === module) {
  const meta = { fecha: '08/12/2026', version: '1.0.0' };
  const salidas = Object.entries(casosAduccionTabla).flatMap(([caso, entrada]) => {
    const r = calcularAduccion(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    return particionar(r).map(({ numero, escalaH, escalaV }) => ({
      tipo: 'aduccion', caso, codigo: codigoHoja(numero), escalaH, escalaV, dxf: dxfAduccion(r, meta, numero),
    }));
  });
  for (const [caso, calcular, entrada] of [...casosObras, ...casosPurga, ['bombeo', () => casoBombeo]]) {
    const r = calcular(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    const { escala, cajetin } = datosPlanoAgua(r, meta);
    salidas.push({ tipo: 'obra', caso, obra: r.obra, codigo: cajetin.lamina, escala, dxf: dxfAgua(r, meta) });
  }
  const red = calcularRed(casoRedTabla);
  if (!red.ok) throw new Error(red.errores.join('\n'));
  const { escala, cajetin } = datosPlantaRed(red, meta);
  salidas.push({ tipo: 'obra', caso: 'red_cerrada', obra: 'red', codigo: cajetin.lamina, escala,
    dxf: georreferenciarDxfRed(dxfRed(red, meta), red.nudos) });
  for (const [caso, entrada] of Object.entries(casosColectorTabla)) {
    const r = calcularSanitario(entrada);
    if (!r.ok) throw new Error(r.errores.join('\n'));
    for (const { numero, escalaH, escalaV } of particionarColector(r)) {
      // El validador aplica el contrato de hojas de perfil con escala H/V y guitarra.
      salidas.push({ tipo: 'aduccion', caso, codigo: codigoColector(numero), escalaH, escalaV,
        dxf: dxfColector(r, meta, numero) });
    }
  }
  for (const [caso, entrada] of [['camara_con_caida', casosColectorTabla.colector_caidas],
    ['camara_sin_caida', casosColectorTabla.colector_largo]]) {
    const r = calcularSanitario(entrada);
    const { escala, cajetin } = datosLaminaCamara(r, meta);
    salidas.push({ tipo: 'obra', obra: 'camara', caso, escala, codigo: cajetin.lamina, dxf: dxfCamara(r, meta) });
  }
  for (const tipo of ['ladera', 'fondo']) {
    const r = calcularVertiente({ ...casoVertiente, tipo });
    if (!r.ok) throw new Error(r.errores.join(' '));
    const { escala, cajetin } = datosLaminaCaptacion(r, meta);
    salidas.push({ tipo: 'obra', obra: 'vertiente', caso: `vertiente_${tipo}`,
      escala, codigo: cajetin.lamina, dxf: dxfCaptacion(r, meta) });
  }
  for (const [caso, entrada] of [['sumidero_ventana', {}], ['sumidero_combinado', { I: 0.07 }],
    ['sumidero_reja', { I: 0.10, puntoBajo: true, tipoBajo: 'reja' }]]) {
    const r = calcularSumidero(entrada);
    const { escala, cajetin } = datosLaminaSumidero(r, meta);
    salidas.push({ tipo: 'obra', obra: 'sumidero', caso, escala, codigo: cajetin.lamina, dxf: dxfSumidero(r, meta) });
  }
  const pluvial = calcularPluvial(casoPluvialTabla);
  if (!pluvial.ok) throw new Error(pluvial.errores.join('\n'));
  const metaPluvial = { ...meta, titulo: 'PERFIL LONGITUDINAL DEL COLECTOR PLUVIAL',
    rotulo: require('../src/calc/pluvial').ROTULO, fuente: 'NB 688:2007, 4.4–4.6 y Reglamento de Drenaje 2010.',
    codigo: (n) => `DP-${String(n).padStart(2, '0')}` };
  for (const { numero, escalaH, escalaV } of particionarColector(pluvial)) {
    salidas.push({ tipo: 'aduccion', caso: 'colector_pluvial', codigo: metaPluvial.codigo(numero), escalaH, escalaV,
      dxf: dxfColector(pluvial, metaPluvial, numero) });
  }
  process.stdout.write(JSON.stringify(salidas));
}

module.exports = { casoBombeo, casosPurga, casos, casosObras, casosRed, casosColector, casoPluvial, casoVertiente,
  casosAduccionTabla, casoRedTabla, casosColectorTabla, casoPluvialTabla, ESTE, NORTE };
