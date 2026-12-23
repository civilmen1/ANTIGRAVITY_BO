const { rotulos } = require('../opcionesPiso');
const { esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoPavimento } = require('./documentoPavimento');
const { unidades } = require('./cargasPiso');
const { plantaPiso, seccionPiso, curvaPiso } = require('./graficosPiso');

const camposPiso = {
  h: ['Espesor h', 'mm'], fck: ['Resistencia cilíndrica fck', 'MPa'], k: ['Módulo de reacción k', 'MN/m³'],
  fR1: ['Resistencia residual fR1', 'MPa'], fR4: ['Resistencia residual fR4', 'MPa'],
  pasador: ['Diámetro del pasador', 'mm'], separacion: ['Separación de pasadores', 'mm'], e: ['Abertura e', 'mm'],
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
    ...(r.aceroRetraccion == null ? [] : [['Acero equivalente de retracción (informativo)', n(r.aceroRetraccion), 'mm²/m']]),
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
    filas.push([titulo, datos[clave] ?? defecto, unidad, datos[clave] == null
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
  return tablaVial(e.cargas.map((c, i) => [nombre(c, i), rotulos[c.tipo], c.valor + ' ' + unidades[c.tipo], rotulos[c.clase ?? 'otra'],
    rotulos[c.tipo === 'uniforme' ? 'interior' : c.ubicacion ?? 'interior'], c.tipo === 'puntual' ? c.apoyos ?? 1 : '—',
    c.tipo === 'puntual' ? [c.lado ?? 100, c.placa ?? 0, c.x ?? '—', c.y ?? '—'].join(' / ') : '—']),
  ['Carga', 'Tipo', 'Valor unitario', 'Clase', 'Ubicación', 'Apoyos', 'Lado / placa / x / y (mm)'])
    + '<h3>Datos generales</h3>' + tablaVial(filas, ['Dato', 'Valor', 'Unidad', 'Origen']);
}

function desarrollo(e, r) {
  const c = r.cargas[r.indice], p = c.punzonamiento;
  const P = c.valor * c.gamma, unidad = unidades[c.tipo];
  const pasos = [
    `P = γ × valor = ${n(c.gamma)} × ${c.valor} = ${n(P, 3)} ${unidad}.`,
    `Con h = ${r.h} mm y k = ${e.k / 1000} N/mm³, Ecm = ${n(r.Ecm)} MPa, l = ${n(r.l, 2)} mm y λ = ${n(r.lambda, 5)} m⁻¹.`,
    `fctd,fl = ${n(r.fctm, 3)} × (1,6 − ${r.h}/1000) / 1,5 = ${n(r.fctdfl, 3)} MPa. M = Mn + Mp = ${n(r.Mn + r.Mp, 3)} kN·m/m.`,
  ];
  if (p) {
    pasos.push(`b = lado + 4 × espesor de placa = ${c.b} mm. a = b/√π${c.agrupada ? ', sustituido por √[(b² + 2ax)/π] para el par' : ''} = ${n(c.radio, 2)} mm. r = a/l = ${n(c.radio / r.l, 4)}.`,
      `Se interpola con t = mín(r/0,2, 1) = ${n(Math.min(1, c.radio / r.l / 0.2), 4)}. Capacidad interior = ${n(c.interior, 3)} kN.`);
    if (c.ubicacion === 'esquina') pasos.push(`Esquina libre. C = 2Mn + t × [4Mn/(1 − r) − 2Mn] = ${n(c.capacidad, 3)} kN.`);
    if (c.ubicacion === 'borde') pasos.push(`Borde libre. Capacidad del apoyo simple ajustada al grupo = ${n(c.borde, 3)} kN.`);
    if (c.ubicacion === 'junta') pasos.push(`X = ${n(c.borde, 3)} kN, Y = ${n(r.pasador?.capacidad ?? 0, 3)} kN. Se limita ${e.junta.tipo === 'serrada' ? 'X/0,85 + Y' : 'X + 1,8·l·Y/s'} al menor entre 2X y la capacidad interior.`);
    pasos.push(`Demanda del grupo = ${c.apoyos} × ${n(P, 3)} = ${n(c.solicitacion, 3)} kN.`,
      `Por apoyo, d* = 0,75h = ${n(0.75 * r.h)} mm. Punzonamiento = máx(${n(P, 3)}/${n(p.cara, 3)}, (${n(P, 3)} − ${n(p.reaccion, 3)})/${n(p.perimetro, 3)}) = ${n(p.relacion, 4)}.`);
  } else {
    const factor = c.tipo === 'uniforme' ? '5,95 × λ²' : (c.ubicacion === 'interior' ? '4' : '3') + ' × λ';
    pasos.push(`Capacidad = ${factor} × Mn = ${factor.replace('λ', n(r.lambda, 5))} × ${n(r.Mn, 3)} = ${n(c.capacidad, 3)} ${unidad}.`);
  }
  pasos.push(`Flexión = ${n(c.solicitacion, 3)} / ${n(c.capacidad, 3)} = ${n(c.relacion, 4)}. Rige ${c.rige.toLowerCase()} con ${n(c.maxima, 4)}.`);
  return '<h3>Carga que rige · ' + esc(nombre(c, r.indice)) + '</h3><ol>' + pasos.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>';
}

function memoriaPisoHtml(e, r, meta) {
  let detalle = '';
  if (r.h != null) {
    const [flexion, punzon] = tablasPiso(r);
    detalle = '<h3>Planta por carga y sección esquemática</h3>' + plantaPiso(r.cargas) + seccionPiso(e, r)
      + '<h3>Flexión por carga</h3>' + tabla(flexion)
      + (punzon.length > 1 ? '<h3>Punzonamiento por apoyo (kN)</h3>' + tabla(punzon) : '') + desarrollo(e, r);
  }
  detalle += '<h3>Relación según el espesor</h3>' + curvaPiso(r)
    + tablaVial(r.curva.map(p => [p.h, p.relacion == null ? 'Geometría no válida' : n(p.relacion, 4)]), ['h (mm)', 'Relación máxima'], 'desempeno');
  return documentoPavimento('piso', e, r, meta, [
    'Ecm = 22 000 [(fck + 8)/10]^0,3. l = [Ecm h³/(12 × 0,96 k)]^0,25. λ = [3k/(Ecm h³)]^0,25. Usar k en N/mm³.',
    'fctm = 0,3 fck^(2/3). fctd,fl = fctm (1,6 − h/1000)/1,5. Mn = fctd,fl h²/6000. Mp = h² (0,29 × 0,37 fR4 + 0,16 × 0,45 fR1)/1500 en kN·m/m.',
    'P = γ × carga por apoyo o por unidad. γ = 1,2 para estantería definida, 1,6 para dinámica y 1,5 para otras cargas.',
    'Líneas de rotura, M = Mn + Mp. Interpolar de 0 a 0,2 en r = a/l. Interior de 2πM a 4πM/(1 − r/3), borde de πM/2 + 2Mn a (πM + 4Mn)/(1 − 2r/3), esquina de 2Mn a 4Mn/(1 − r).',
    'Para grupos se añade 1,8 M D/l al primer extremo y 1,8 M D/(l − a/2) al segundo. D = x o x + y. Se limita a la suma de apoyos simples y, para cuatro, a dos pares de separación menor.',
    'Carga lineal. Capacidad interior 4λMn y en borde o junta 3λMn. Carga uniforme 5,95λ²Mn, con λ en m⁻¹.',
    'Punzonamiento sin aporte de fibra. d* = 0,75h. Para interior, borde y esquina, u₀ = (4, 3, 2) × b y u₁ = u₀ + (4, 2, 1) × πd*. En junta se usa borde.',
    'En la cara se compara P con 0,3 (fck/1,5) (1 − fck/250) u₀ d*/1000. A 2d* se compara P − R con 0,035 ks^1,5 √fck u₁ d*/1000. ks = mín(2, 1 + √(200/d*)).',
    'R/P = [1,4d*² + 0,94bd*]/l² en interior, [2,4d*² + 2,4bd*]/l² en borde y cero en esquina. Se omite el término con b cuando b/(√π l) ≥ 0,2.',
    r.pasador && 'Pasador con fyd = 500/1,15 MPa. Y es el mínimo entre corte, aplastamiento y estallido.',
    e.retraccion && 'Retracción informativa según fricción losa-soporte, U. Nacional de Colombia. As = f × 22,5 × h × L / (2 × 0,75 × fy) en mm²/m.',
    e.modo === 'dimensionar' && 'Se elige el primer espesor que cumple de 150 a 400 mm en pasos de 10 mm.',
  ], filasPiso(r), 'TR34 según BarChip exige relaciones de flexión y punzonamiento ≤ 1 en todas las cargas.', detalle,
  { entradaHtml: entradaPiso(e), subtitulo: 'Pisos industriales · Losa sobre suelo',
    metodo: 'TR34, 4.ª ed. (2013), según BarChip, Macro Synthetic Fibre Reinforced Ground Slabs, rev. 5, abril de 2022, ec. 4-1 a 4-27, pp. 17–34.' });
}

module.exports = { camposPiso, filasPiso, tablasPiso, memoriaPisoHtml };
