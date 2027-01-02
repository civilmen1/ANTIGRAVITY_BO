const { enCm } = require('../../../frava-canal/src/draw/numero');
const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { documentoColumna, metodoSeccion, filasSeccion } = require('./documentoColumna');

function filasVerificar(r) {
  const filas = filasSeccion(r);
  if (r.Mu !== undefined) filas.push(['Momento compuesto Mu', num(r.Mu, 1), 'kN·m']);
  if (r.biaxial) filas.push(['Resistencia axial φPnx', num(r.phiPnx, 0), 'kN'], ['Resistencia axial φPny', num(r.phiPny, 0), 'kN']);
  else filas.push(['Momento resistente de diseño φMn', num(r.phiMn, 1), 'kN·m']);
  if (r.cortante) {
    const { x, y, separacionMaxima } = r.cortante;
    for (const [eje, t] of [[r.Mu == null ? 'X' : 'resultante', x], ['Y', y]]) {
      if (!t) continue;
      filas.push(['Cortante Vu ' + eje, num(t.Vu, 2), 'kN'], ['Resistencia φVc ' + eje, num(t.phiVc, 2), 'kN'],
        ['Vs requerido ' + eje, num(t.Vs, 2), 'kN'], ['Vs máximo ' + eje, num(t.VsMax, 2), 'kN']);
    }
    if (separacionMaxima != null) filas.push([r.sismo ? 'Límite general por cortante y C.7' : 'Separación máxima transversal', enCm(separacionMaxima), 'cm']);
  }
  if (r.sismo) {
    const z = r.sismo;
    filas.push(['Longitud confinada Lo por extremo', num(z.longitudConfinada, 2), 'mm'],
      ['Separación máxima en Lo', enCm(z.separacionConfinada), 'cm'], ['Separación máxima central', enCm(z.separacionCentral), 'cm']);
    if (z.corteLo) {
      for (const [eje, t] of [[r.Mu == null ? 'X' : 'resultante', z.corteLo.x], ['Y', z.corteLo.y]]) {
        if (t) filas.push(['Vs requerido en Lo · ' + eje + ' (Vc = 0)', num(t.Vs, 2), 'kN'],
          ['Paso por cortante en Lo · ' + eje, enCm(t.s), 'cm']);
      }
    }
    if (z.hx != null) filas.push(['Distancia entre ramas hx', enCm(z.hx), 'cm']);
    if (z.separacionEmpalme != null) filas.push(['Separación máxima en el empalme', enCm(z.separacionEmpalme), 'cm']);
  }
  return [...filas, ['Resistencia axial de diseño φPn', num(r.phiPn, 0), 'kN'], ['Relación Pu/φPn', num(r.relacion)]];
}

function memoriaVerificarHtml(d, r, meta) {
  return documentoColumna('verificar', d, r, meta, [...metodoSeccion(d),
    r.Mu !== undefined && 'En la sección circular se componen los dos momentos en Mu = √(Mux² + Muy²).',
    'Solo compresión (Pu > 0). ' + (r.Mu !== undefined ? 'Se busca' : 'Por eje se busca') + ' Mn/Pn = |Mu|/Pu. Se compara Pu con φPn limitado a φPn,máx. Para carga centrada se usa directamente el máximo.',
    r.sismo ? 'Se empalman todas las barras a tracción clase B en la mitad central. ' +
      (r.sismo.espiral ? 'Se verifica el paso único de obra en toda la altura.' : 'En Lo se adopta el menor paso entre el de obra y el máximo confinado.') :
    'Se empalman todas las barras en la misma sección. Si c < dt en algún eje se usa tracción clase B, con ld = fy·db/(k·√fc), k = 2.1 hasta Ø20 y 1.7 para diámetros mayores (tabla C.12.2.2). Con carga centrada o sin barras traccionadas se usa compresión. La separación en el empalme se revisa en la dirección más ajustada.',
    r.cortante && 'C.11.2.1.2, p. 181. Pu en compresión aumenta Vc. Vux es paralelo a h y Vuy a b. En sección circular se usa el cortante resultante con d = 0.8D y dos ramas (C.11.2.3 y C.11.4.7.3).',
    r.biaxial && 'Bresler (comentario CR10.3.6–CR10.3.7, pp. 153–154), aplicado con resistencias de diseño. 1/φPni = 1/φPnx + 1/φPny − 1/φPo, con φPo = φc·Po. Se limita φPni a φPn,máx.',
  ], filasVerificar(r));
}

module.exports = { filasVerificar, memoriaVerificarHtml };
