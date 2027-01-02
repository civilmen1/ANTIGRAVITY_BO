const { num: numeroVisible } = require('../../../frava-canal/src/draw/numero');
const { cuentaGrupo } = require('../../../frava-canal/src/draw/controlDocumento');
const tablas = require('../calc/tablasPca');
const { KIP, P0 } = require('../calc/pca');
const { fatiga } = require('./desarrolloLosa');

// La matriz se lee en el mismo orden que la tabla impresa, sin extrapolar.
function interpolacion(pasos, v, titulo, cita, nombre, valor, unidad, x, y, xs, ys, matriz) {
  const p = cuentaGrupo(pasos, titulo, v, cita);
  function peso(simbolo, serie, letra) {
    const j = serie.findIndex((n, i) => i > 0 && v[simbolo] <= n + 1e-9);
    const a = serie[j - 1],
      b = serie[j];
    p('Fracción en ' + simbolo, letra + ' = (' + simbolo + ' − ' + a + ')/(' + b + ' − ' + a + ')', (v[simbolo] - a) / (b - a));
    return j - 1;
  }
  const u = 'u' + nombre,
    w = 'w' + nombre;
  const i = peso(x, xs, u),
    j = peso(y, ys, w);
  const filas = [];
  for (const [a, b] of [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ]) {
    const k = 'T' + a + b;
    v[k] = matriz[i + a][j + b];
    filas.push(k + ' = ' + v[k] + ' (' + xs[i + a] + ' / ' + ys[j + b] + ')');
  }
  p(
    'Filas / columnas · ' + filas.join(' · '),
    nombre + ' = ' + `T00·(1 − ${u})·(1 − ${w}) + T01·(1 − ${u})·${w} + T10·${u}·(1 − ${w}) + T11·${u}·${w}`,
    valor,
    unidad
  );
}

function pca(pasos, d, r) {
  const v = { LSF: 1.1, ...d, h: r.h, crecimiento: 0, anios: 20, direccion: 0.5, carril: 1, ...d.transito, camiones: r.camiones };
  const p = cuentaGrupo(pasos, 'Apoyo y tránsito', v, 'PCA 1984');
  p('Reacción de subrasante', 'ks = k/0.2713', d.k / 0.2713, 'pci');
  if (r.h != null) p('Espesor de losa', 'D = h/25.4', r.h / 25.4, 'in');
  if (d.subbase) {
    const t = tablas.subbase[d.subbase.tipo];
    v.espesor = d.subbase.espesor;
    p('Subbase', 'Ds = máx(4; espesor/25.4)', Math.max(4, v.espesor / 25.4), 'in', 'MUST');
    interpolacion(
      pasos,
      v,
      'Subbase ' + d.subbase.tipo + ' · ks (pci) / Ds (in)',
      'MUST',
      'kd',
      r.kDiseno / 0.2713,
      'pci',
      'ks',
      'Ds',
      t.k,
      t.espesores,
      t.valores
    );
    p('Reacción combinada', 'kSI = kd·0.2713', r.kDiseno, 'MN/m³');
  } else v.kd = v.ks;
  if (d.transito.camiones == null)
    p(
      'Camiones en el carril',
      'camiones = tpdc·(1 + crecimiento/100)^(anios/2)·direccion·carril·365·anios',
      r.camiones,
      '',
      'MUST · tabla 6.12'
    );
  if (!r.filas) return;
  const f = r.filas.reduce((a, b) => (a[r.rige] >= b[r.rige] ? a : b));
  const indice = r.filas.indexOf(f),
    tipo = f.tipo;
  const berma = d.berma ? 'conBerma' : 'sinBerma',
    junta = d.juntas ?? 'pasadores';
  Object.assign(v, { carga: f.carga, frecuencia: d.ejes[indice].por1000, P0: P0[tipo], kip: KIP, C2: d.berma ? 0.94 : 0.06 });
  const eje = 'Eje ' + (indice + 1) + ' · ' + tipo + ' de ' + numeroVisible(f.carga) + ' kN';
  const tabla = (d.berma ? 'b' : 'a') + ' · D (in) / kd (pci)';
  interpolacion(
    pasos,
    v,
    eje + ' · esfuerzo',
    'PCA 1984 · 6' + tabla,
    'σpsi',
    r.esfuerzo[tipo] / 0.00689476,
    'psi',
    'D',
    'kd',
    tablas.espesores,
    tablas.k.esfuerzo,
    tablas.esfuerzo[berma][tipo]
  );
  interpolacion(
    pasos,
    v,
    eje + ' · erosión',
    'PCA 1984 · ' + (d.berma ? 8 : 7) + (junta === 'pasadores' ? 'a' : 'b') + ' · D (in) / kd (pci)',
    'FE',
    r.factorErosion[tipo],
    '',
    'D',
    'kd',
    tablas.espesores,
    tablas.k.erosion,
    tablas.erosion[junta][berma][tipo]
  );
  const a = cuentaGrupo(pasos, eje + ' · daños', v, 'PCA · DAP-05');
  a('Esfuerzo equivalente', 'σeq = σpsi·6.89476/1000', r.esfuerzo[tipo], 'MPa');
  a('Repeticiones', 'n = frecuencia·camiones/1000', f.repeticiones, 'ejes');
  a('Carga relativa', 'R = carga·LSF/(kip·P0)', f.rel);
  a(f.Nfatiga == null ? 'SR ≤ 0.45 · Nf ilimitado' : 'Relación de esfuerzos', 'SR = σeq·R^0.94/MR', f.relacion);
  fatiga(a, f.relacion, f.Nfatiga);
  a(f.Nerosion == null ? 'x ≤ 0 · Ne ilimitado' : 'Parámetro de erosión', 'x = R²·10^FE/41.35 − 9', f.x);
  if (f.Nerosion != null) a('Repeticiones por erosión', 'Ne = 10^(14.524 − 6.777·x^0.103)/C2', f.Nerosion, 'ejes');
  for (const [k, N, s] of [
    ['fatiga', 'Nf', 'F'],
    ['erosion', 'Ne', 'E'],
  ]) {
    const texto = k === 'fatiga' ? 'fatiga' : 'erosión';
    // Si Nf es diminuto, sustituir su expresión para no amplificar el redondeo del divisor.
    const divisor = N === 'Nf' && v[N] > 0 && v[N] < 1e-9 && f.relacion >= 0.55
      ? '10^(11.737 − 12.077·SR)' : N;
    a('Daño por ' + texto, s + (indice + 1) + ' = ' + (v[N] == null ? 'n·0' : '100·n/' + divisor), f[k], '%');
    if (r.filas.length > 1) {
      const suma = r.filas.map((fila, i) => {
        v[s + (i + 1)] = fila[k];
        return s + (i + 1);
      });
      a('Total de la tabla · ' + texto, 'D' + s + ' = ' + suma.join(' + '), r[k], '%');
    }
  }
}
module.exports = { pca };
