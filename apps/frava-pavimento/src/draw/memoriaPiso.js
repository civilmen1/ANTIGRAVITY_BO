const { cuantiaRetraccion } = require('./cuantiasPavimento');
const { enCm } = require('../../../frava-canal/src/draw/numero');
const { rotulos } = require('../opcionesPiso');
const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { dato, documentoPavimento } = require('./documentoPavimento');
const { unidades } = require('./cargasPiso');
const { plantaPiso, seccionPiso } = require('./graficosPiso');

const camposPiso = {
  h: ['Espesor h', 'mm'], fck: ['Resistencia cilíndrica fck', 'MPa'], k: ['Módulo de reacción k', 'MN/m³'],
  fR1: ['Resistencia residual fR1', 'MPa'], fR4: ['Resistencia residual fR4', 'MPa'],
  pasador: ['Diámetro del pasador', 'mm'], separacion: ['Separación de pasadores', 'cm'], e: ['Abertura e', 'mm'],
  L: ['Longitud del paño L', 'm'], fy: ['Fluencia fy', 'MPa'], f: ['Fricción f', '—'],
  lado: ['Lado de la placa', 'mm'], placa: ['Espesor de placa', 'mm'], x: ['Separación x', 'mm'], y: ['Separación y', 'mm'],
};
const n = (v, d = 1) => num(v, d).replace('.', ',');
const nombre = (c, i) => (i + 1) + (c.nombre ? ' · ' + c.nombre : '');
const tabla = ([titulos, ...filas]) => tablaVial(filas, titulos);

function filasPiso(r) {
  if (r.h == null) return [['Espesor', 'Sin solución entre 150 y 400 mm']];
  const c = r.cargas[r.indice];
  return [
    ['Espesor', r.h, 'mm'], ['Rige', 'Carga ' + (r.indice + 1) + ' · ' + c.rige],
    ['Relación máxima', n(r.relacionMaxima, 4)], ['Radio de rigidez l', n(r.l, 0), 'mm'],
    ['λ', n(r.lambda, 4), '1/m'], ['Momento Mn', n(r.Mn), 'kN·m/m'], ['Momento Mp', n(r.Mp), 'kN·m/m'],
    ...(r.aceroRetraccion == null ? [] : [['Acero equivalente de retracción (informativo)', n(r.aceroRetraccion), 'mm²/m'],
      ['Cuantía equivalente de retracción (informativa)', n(cuantiaRetraccion(r), 2), '%']]),
    ...(r.pasador ? Object.entries(r.pasador).map(([k, v]) => ['Pasador · ' + k, n(v, 2), 'kN']) : []),
  ];
}

function tablasPiso(r) {
  return [
    [['Carga', 'Ubicación', 'Unidad', 'γ', 'Demanda', 'Capacidad', 'Relación', 'Rige'],
      ...r.cargas.map((c, i) => [nombre(c, i), rotulos[c.ubicacion], unidades[c.tipo], n(c.gamma), n(c.solicitacion),
        n(c.capacidad), n(c.relacion, 4), c.rige])],
    [['Carga', 'P', 'Cap. cara', 'Reacción', 'P neta', 'Cap. a 2d*', 'Relación'],
      ...r.cargas.flatMap((c, i) => {
        const p = c.punzonamiento, P = c.valor * c.gamma;
        return !p ? [] : [[nombre(c, i), n(P), n(p.cara), n(p.reaccion), n(P - p.reaccion), n(p.perimetro), n(p.relacion, 4)]];
      })],
  ];
}

function entradaPiso(e) {
  const filas = [['Modo', rotulos[e.modo ?? 'verificar'], '', 'Ingresado']];
  function agregar(datos, clave, defecto) {
    const [titulo, unidad] = camposPiso[clave];
    filas.push([titulo, unidad === 'cm' ? enCm(datos[clave] ?? defecto) : dato(datos[clave] ?? defecto), unidad, datos[clave] == null
      ? 'Por defecto · ' + (clave === 'f' ? 'U. Nacional de Colombia' : 'FRAVA') : 'Ingresado']);
  }
  if (e.modo !== 'dimensionar') agregar(e, 'h');
  for (const k of ['fck', 'k', 'fR1', 'fR4']) agregar(e, k);
  filas.push(['Junta', rotulos[e.junta?.tipo ?? 'sin'], '', 'Ingresado']);
  if (e.junta?.pasador != null) {
    agregar(e.junta, 'pasador');
    agregar(e.junta, 'separacion', 300);
    agregar(e.junta, 'e', 5);
  }
  if (e.retraccion) {
    agregar(e.retraccion, 'L');
    agregar(e.retraccion, 'fy', 500);
    agregar(e.retraccion, 'f', 1.5);
  }
  return tablaVial(e.cargas.map((c, i) => [nombre(c, i), rotulos[c.tipo], dato(c.valor) + ' ' + unidades[c.tipo], rotulos[c.clase ?? 'otra'],
    rotulos[c.tipo === 'uniforme' ? 'interior' : c.ubicacion ?? 'interior'], c.tipo === 'puntual' ? c.apoyos ?? 1 : '—',
    c.tipo === 'puntual' ? [c.lado ?? 100, c.placa ?? 0, c.x ?? '—', c.y ?? '—'].map(dato).join(' / ') : '—']),
  ['Carga', 'Tipo', 'Valor unitario', 'Clase', 'Ubicación', 'Apoyos', 'Lado / placa / x / y (mm)'])
    + '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function memoriaPisoHtml(e, r, meta) {
  let detalle = '';
  if (r.h != null) {
    const [flexion, punzon] = tablasPiso(r);
    detalle = '<h3>Planta por carga y sección esquemática</h3>' + plantaPiso(r.cargas) + seccionPiso(e, r)
      + '<h3>Flexión por carga</h3>' + tabla(flexion)
      + (punzon.length > 1 ? '<h3>Punzonamiento por apoyo (kN)</h3>' + tabla(punzon) : '');
  }
  detalle += '<h3>Relación según el espesor</h3>'
    + tablaVial(r.curva.map(p => [p.h, p.relacion == null ? 'Geometría no válida' : n(p.relacion, 4)]), ['h (mm)', 'Relación máxima'], 'desempeno');
  return documentoPavimento('piso', e, r, meta, [
    'Se usan h en mm, k en N/mm³ y λ en m⁻¹. El parámetro λ se convierte de mm⁻¹ a m⁻¹ multiplicando por 1000.',
    'Los factores de carga son 1.2 para estantería definida, 1.6 para dinámica y 1.5 para otras cargas.',
    'Líneas de rotura. La capacidad se interpola hasta r = 0.2 y se limita por la suma de apoyos simples. Para cuatro apoyos se comprueba además el límite de dos pares con la separación menor.',
    'En las cargas lineales se usa 4λMn en el interior y 3λMn en borde o junta. Para carga uniforme se usa 5.95λ²Mn.',
    'El punzonamiento se comprueba por apoyo, sin aporte de fibra, en la cara y a dos cantos útiles. En junta se usa borde. Se omite la parte de reacción proporcional a b si b/(√π·l) ≥ 0.2.',
    r.pasador && 'Pasador con fyd = 500/1,15 MPa. Y es el mínimo entre corte, aplastamiento y estallido.',
    e.retraccion && 'Retracción informativa según fricción losa-soporte, U. Nacional de Colombia. As = f × 22,5 × h × L / (2 × 0,75 × fy) en mm²/m.',
    e.modo === 'dimensionar' && 'Se elige el primer espesor que cumple de 150 a 400 mm en pasos de 10 mm.',
  ], filasPiso(r), 'TR34 según BarChip exige relaciones de flexión y punzonamiento ≤ 1 en todas las cargas.', detalle,
  { entradaHtml: entradaPiso(e), subtitulo: 'Pisos industriales · Losa sobre suelo',
    metodo: 'TR34, 4.ª ed. (2013), según BarChip, Macro Synthetic Fibre Reinforced Ground Slabs, rev. 5, abril de 2022, ec. 4-1 a 4-27, pp. 17–34.' });
}

module.exports = { camposPiso, filasPiso, tablasPiso, memoriaPisoHtml };
