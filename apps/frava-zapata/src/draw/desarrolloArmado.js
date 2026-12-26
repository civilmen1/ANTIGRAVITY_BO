const { desarrolloHtml } = require('../../../frava-canal/src/draw/controlDocumento');

function desarrollo(filas) {
  const pasos = filas.map(([grupo, concepto, cita, formula, sustitucion, valor, unidad, entero]) =>
    ({ grupo, concepto, cita, formula, sustitucion, valor, unidad, entero }));
  return desarrolloHtml(pasos);
}

function pasosCantos(filas, h, rec, db, dx, dy, canto, emp = 0, nombres = ['dx', 'dy']) {
  const base = h * 1000 - emp - rec;
  if (emp) filas.push(['Cantos útiles', 'Altura sobre el refuerzo', 'C.15.7', 'H = h·1000 − emp − rec',
    `${h}·1000 − ${emp} − ${rec}`, base, 'mm']);
  for (const [nombre, termino, valor] of [[nombres[0], 'db/2', dx], [nombres[1], '1.5·db', dy], ['d', 'db', canto]]) {
    filas.push(['Cantos útiles', nombre, 'Geometría', `${nombre} = ${emp ? 'H' : 'h·1000 − rec'} − ${termino}`,
      `${emp ? base : h + '·1000 − ' + rec} − ${termino.replace('db', db)}`, valor, 'mm']);
  }
}

function pasosCorte(filas, grupo, corte, ancho, di, fc) {
  filas.push(
    [grupo, 'Resistencia', 'C.11-3', 'φVc = 0.75·0.17·√f′c·(b·1000)·di/1000',
      `0.75·0.17·√${fc}·(${ancho}·1000)·${di}/1000`, corte.phiVc, 'kN']);
}

function pasosPunzon(filas, punzon, { bo, phiVc }, cx, cy, canto, fc, alfa = 40) {
  const beta = Math.max(cx, cy) / Math.min(cx, cy);
  const base = 0.75 * Math.sqrt(fc) * bo * canto / 1000;
  const limites = [0.17 * (1 + 2 / beta) * base, 0.083 * (alfa * canto / bo + 2) * base, 0.33 * base];
  filas.push(
    [punzon, 'Relación de lados', 'C.11-31', 'β = máx(cx; cy)/mín(cx; cy)',
      `máx(${cx}; ${cy})/mín(${cx}; ${cy})`, beta, ''],
    [punzon, 'Producto común', 'C.11.11.2.1', 'F = 0.75·√f′c·bo·d/1000',
      `0.75·√${fc}·${bo}·${canto}/1000`, base, 'kN'],
    [punzon, 'Por forma', 'C.11-31', 'V1 = 0.17·(1 + 2/β)·F',
      `0.17·(1 + 2/${beta})·${base}`, limites[0], 'kN'],
    [punzon, 'Por perímetro', 'C.11-32', 'V2 = 0.083·(α·d/bo + 2)·F',
      `0.083·(${alfa}·${canto}/${bo} + 2)·${base}`, limites[1], 'kN'],
    [punzon, 'Límite superior', 'C.11-33', 'V3 = 0.33·F', `0.33·${base}`, limites[2], 'kN'],
    [punzon, 'Resistencia', 'C.11.11.2.1', 'φVc = mín(V1; V2; V3)',
      `mín(${limites.join('; ')})`, phiVc, 'kN']);

}

function pasosFlexion(filas, grupo, f, ancho, di, h, { fc, fy, rec, db }) {
  const b = ancho * 1000;
  if (f.AsReq != null) {
    const D = f.Mu * 1e6 / (0.90 * fy);
    const disc = di ** 2 - 4 * fy * D / (1.7 * fc * b);
    filas.push(
      [grupo, 'Demanda nominal', 'C.10.2.7', 'D = Mu·10^6/(0.90·fy)', `${f.Mu}·10^6/(0.90·${fy})`, D, 'mm³'],
      [grupo, 'Discriminante', 'C.10.2.7', 'Δ = di² − 4·fy·D/(1.7·f′c·b)',
        `${di}² − 4·${fy}·${D}/(1.7·${fc}·${b})`, disc, 'mm²'],
      [grupo, 'Acero requerido', 'C.10.2.7', 'As,req = 2·D/(di + √Δ)',
        `2·${D}/(${di} + √(${disc}))`, f.AsReq, 'mm²']);
  }
  const rho = fy < 420 ? '0.0020' : `máx(0.0014; 0.0018·420/${fy})`;
  filas.push([grupo, 'Acero mínimo', 'C.7.12.2.1', 'As,mín = ρmín·h·1000·b·1000',
    `${rho}·${h}·1000·${ancho}·1000`, f.AsMin, 'mm²']);
  if (f.barras == null) return;
  filas.push(
    [grupo, 'Acero adoptado', 'C.10.5.4', 'As = máx(As,req; As,mín)', `máx(${f.AsReq}; ${f.AsMin})`, f.As, 'mm²'],
    [grupo, 'Número de barras', 'Una capa por eje', 'n = máx(2; ⌈As/(π·db²/4)⌉; ⌈(b·1000 − 2·rec − db)/mín(3·h·1000; 450)⌉ + 1)',
      `máx(2; ⌈${f.As}/(π·${db}²/4)⌉; ⌈(${ancho}·1000 − 2·${rec} − ${db})/mín(3·${h}·1000; 450)⌉ + 1)`, f.barras, '',
      red => Math.max(2, Math.ceil(red(f.As) / (Math.PI * red(db) ** 2 / 4)),
        Math.ceil((red(ancho) * 1000 - 2 * red(rec) - red(db)) / Math.min(3 * red(h) * 1000, 450)) + 1)],
    [grupo, 'Acero provisto', 'C.15.4', 'As,p = n·π·db²/4',
      `${f.barras}·π·${db}²/4`, f.barras * Math.PI * db ** 2 / 4, 'mm²'],
    [grupo, 'Separación', 'Geometría', 's = (b·1000 − 2·rec − db)/(n − 1)',
      `(${ancho}·1000 − 2·${rec} − ${db})/(${f.barras} − 1)`, f.separacion, 'mm']);
}

module.exports = { desarrollo, pasosCantos, pasosCorte, pasosPunzon, pasosFlexion };
