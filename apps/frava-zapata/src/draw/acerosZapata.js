const { doblez } = require('../calc/union');
const { areaBarra } = require('../../../frava-viga/src/calc/seccion');

function tieneArmado(r) {
  if (r?.fajas) return Object.values(r.armado).every(c => Object.values(c).every(g =>
    Object.values(g).every(f => f.separacion > 0)));
  if (r?.brazo != null) return r.secundario ? !!r.flexion.barras : !!r.pasadores;
  if (r?.viga) return Boolean(r.viga.superior.barras && r.viga.inferior.barras &&
    r.zapata1.flexion.barras && tieneArmado(r.interior));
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
  return { eje, db, cantidad, longitud: longitud / 1000, perfil, traslapo, nx: p.nx, ny: p.ny, d0: p.d0 };
}

function armadoMedianera(d, r) {
  const { cantidadEstribos } = require('../../../frava-viga/src/draw/acerosViga');
  const { viga: v, zapata1: z } = r;
  // Usar las entradas resueltas evita cargar el motor de Zapata desde el despiece compartido con Muro.
  const { recubrimiento: rec, diametro: db } = r.entradaInterior;
  const { recubrimiento: rv, estribo, diametro: diametroViga } = v.superior.entrada;
  const luz = d.a1 + d.s + d.c2x / 2, cc = rv + estribo;
  const interior = armadoZapata({ entrada: r.entradaInterior, resultado: r.interior });
  const barras = ['superior', 'inferior'].map(k =>
    familia('Viga ' + k, v[k], luz, cc, diametroViga, { tipo: 'gancho' }));
  const cantidad = cantidadEstribos(luz, v.cortante.s);
  // El estribo apoya sobre las barras transversales de la zapata exterior.
  const ancho = d.bv - 2 * rv / 1000, alto = d.hv - (rv + rec + db) / 1000;
  barras.push({ eje: 'Estribos', db: estribo, cantidad, longitud: 2 * (ancho + alto), separacion: v.cortante.s },
    familia('Zapata 1 · transversal', z.flexion, d.L1, rec, db, z.anclaje),
    familia('Zapata 1 · longitudinal', z.secundario, d.B1, rec, db, {}),
    ...interior.barras.map(b => ({ ...b, eje: 'Zapata 2 · ' + b.eje })));
  return { barras, luz, rec, db, pasadores: [arranques(z.pasadores, 'Pasadores C1'),
    arranques(r.interior.pasadores, 'Pasadores C2')] };
}

function armadoZapata({ entrada: d, resultado: r }) {
  if (!r.sinAcero && !tieneArmado(r)) throw new Error('La sección no cumple a flexión.');
  if (r.fajas) {
    const barras = [];
    for (const [cara, titulo] of [['inferior', 'Inferior'], ['superior', 'Superior']]) {
      for (const eje of ['X', 'Y']) {
        const { db, rec, largo } = r.barras[cara][eje];
        const tramos = r.fajas[eje].map(({ a, b, tipo }) => {
          const s = r.armado[cara][eje][tipo].separacion;
          return { a, b, n: Math.ceil(1000 * (b - a) / s - 1e-9) };
        });
        barras.push({ eje: titulo + ' · ' + eje, db, rec, cara, direccion: eje, tramos,
          cantidad: tramos.reduce((s, t) => s + t.n, 1), longitud: largo });
      }
    }
    const p = arranques(r.pasadores, 'Pasadores');
    return { barras, pasadores: [{ ...p, cantidad: p.cantidad * r.columnas.length }] };
  }
  if (r.viga) return armadoMedianera(d, r);
  const B = r.B ?? d.B, L = r.L ?? d.L, h = r.h ?? d.h;
  const rec = d.recubrimiento ?? 75, db = d.diametro ?? 16;
  if (r.brazo != null) {
    const barras = r.secundario ? [
      familia('Transversal', r.flexion, B, rec, db, r.anclaje),
      { ...familia('Longitudinal', r.secundario, L, rec, db, {}), longitud: r.empalme.largo },
    ] : [];
    return { B, L, h, rec, db, barras, pasadores: r.pasadores ? [arranques(r.pasadores, 'Pasadores')] : [] };
  }
  const barras = r.longitudinalInferior ? [
    familia('Longitudinal inferior', r.longitudinalInferior, L, rec, db, r.anclajeInferior1, r.anclajeInferior2),
    familia('Longitudinal superior', r.longitudinalSuperior, L, rec, db, r.anclajeSuperior1, r.anclajeSuperior2),
    ...[1, 2].map(n => familia('Transversal columna ' + n, r['transversal' + n], B, rec, db, r['anclajeTransversal' + n])),
  ] : [familia('X', r.flexionX, B, rec, db, r.anclajeX), familia('Y', r.flexionY, L, rec, db, r.anclajeY)];
  const union = r.unionMomento?.barras ? r.unionMomento : r.pasadores;
  const pasadores = r.pasadores ? [arranques(union, 'Pasadores')] :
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
