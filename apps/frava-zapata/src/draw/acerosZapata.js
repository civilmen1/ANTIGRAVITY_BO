const { doblez } = require('../calc/union');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');

function tieneArmado(r) {
  return r?.longitudinalInferior
    ? [r.longitudinalInferior, r.longitudinalSuperior, r.transversal1, r.transversal2].every(f => f.cumple)
    : Boolean(r?.flexionX?.cumple && r.flexionY.cumple);
}

// Un perfil por familia. Las longitudes se miden sobre el eje, con el arco exacto.
function familia(eje, f, luz, rec, db, inicio, fin = inicio) {
  const { exterior, extension, arco } = doblez(db);
  const tramo = luz * 1000 - 2 * rec;
  const ganchos = [inicio, fin].map(a => a.tipo === 'gancho');
  const longitud = (tramo + ganchos.filter(Boolean).length * (extension + arco - exterior)) / 1000;
  const extremos = ganchos.map((gancho, i) => {
    const signo = i ? 1 : -1;
    if (!gancho) return [[signo * tramo / 2, 0]];
    const x = tramo / 2 - exterior;
    return perfilGancho(db).map(([u, v]) => [signo * (x + u), v]);
  });
  return { eje, db, cantidad: f.barras, separacion: f.separacion, ancho: f.ancho, tramo: tramo / 1000,
    longitud, ganchos, perfil: [...extremos[0].reverse(), ...extremos[1]] };
}

function perfilGancho(db) {
  const { radio, extension } = doblez(db);
  const curva = Array.from({ length: 13 }, (_, i) => {
    const a = i * Math.PI / 24;
    return [radio * Math.sin(a), radio * (1 - Math.cos(a))];
  });
  return [...curva, [radio, radio + extension]];
}

function arranques(p, eje) {
  const { diametro: db, barras: cantidad, disponible, traslapo, longitud } = p;
  const perfil = [[0, traslapo], ...perfilGancho(db).map(([u, v]) => [v, -disponible - u])];
  return { eje, db, cantidad, longitud: longitud / 1000, perfil, traslapo };
}

function armadoZapata({ entrada: d, resultado: r }) {
  if (!tieneArmado(r)) throw new Error('La sección no cumple a flexión.');
  const B = r.B ?? d.B, L = r.L ?? d.L, h = r.h ?? d.h;
  const rec = d.recubrimiento ?? 75, db = d.diametro ?? 16;
  const barras = r.longitudinalInferior ? [
    familia('Longitudinal inferior', r.longitudinalInferior, L, rec, db, r.anclajeInferior1, r.anclajeInferior2),
    familia('Longitudinal superior', r.longitudinalSuperior, L, rec, db, r.anclajeSuperior1, r.anclajeSuperior2),
    ...[1, 2].map(n => familia('Transversal columna ' + n, r['transversal' + n], B, rec, db, r['anclajeTransversal' + n])),
  ] : [familia('X', r.flexionX, B, rec, db, r.anclajeX), familia('Y', r.flexionY, L, rec, db, r.anclajeY)];
  const pasadores = r.pasadores ? [arranques(r.pasadores, 'Pasadores')] :
    [1, 2].map(n => arranques(r['pasadores' + n], 'Pasadores C' + n));
  return { B, L, h, rec, db, barras, pasadores, Df: Math.max(d.Df ?? h, h), cx: d.cx, cy: d.cy };
}

function despieceZapata(caso) {
  const { barras, pasadores } = armadoZapata(caso);
  const filas = [];
  let total = 0;
  for (const { eje, db, cantidad, longitud } of [...barras, ...pasadores]) {
    const peso = cantidad * longitud * areaBarra(db / 1000) * 7850;
    total += peso;
    filas.push({ eje, db, cantidad, longitud, peso });
  }
  return { filas, total };
}

function acerosZapataCsv(caso) {
  const { filas, total } = despieceZapata(caso);
  return ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg',
    ...filas.map(({ eje, db, cantidad, longitud, peso }) =>
      [eje, db, cantidad, longitud.toFixed(2), peso.toFixed(1)].join(',')),
    'Total,,,,' + total.toFixed(1), ''].join('\n');
}

module.exports = { familia, perfilGancho, tieneArmado, armadoZapata, despieceZapata, acerosZapataCsv };
