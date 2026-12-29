const { num } = require('../../../frava-canal/src/draw/controlDocumento');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { nombres, reglas } = require('../calc/resistenciaMedia');
const { durabilidad: T } = require('../calc/tablas');
const { valor } = require('../ui/datos');

const cabecera = ['Material', 'Unidad', ...Object.values(nombres)];
const materiales = [
  ['Cemento', 'cemento'], ['Agua por añadir', 'aguaCorregida'],
  ['Arena húmeda', 'arenaHumeda'], ['Grava húmeda', 'gravaHumeda'],
];
const indicadores = [
  ['Resistencia media requerida', 'MPa', 'media', 2],
  ['Relación a/c por resistencia', '', 'acResistencia', 3],
  ['Relación a/c adoptada', '', 'ac', 3], ['Rige', '', 'rige'],
  ...materiales.map(([t, k]) => [t, 'kg/m³', k]),
  ['Diferencia de cemento frente al ACI', 'kg/m³', 'diferencia', 2],
  ['Grava seca', 'kg/m³', 'gravaSeca'], ['Arena seca', 'kg/m³', 'arenaSeca'],
  ['Bolsas de 50 kg', 'bolsas/m³', 'bolsas', 2],
  ['Arena por bolsa', 'kg', 'porBolsa.arena'], ['Grava por bolsa', 'kg', 'porBolsa.grava'],
  ['Agua por bolsa', 'kg = L', 'porBolsa.agua'],
  ['Arena suelta por bolsa', 'L', 'porBolsa.arenaLitros'], ['Grava suelta por bolsa', 'L', 'porBolsa.gravaLitros'],
  ['Cemento total', 'kg', 'total.cemento'], ['Bolsas enteras', 'ud.', 'total.bolsas', 0],
  ['Agua total', 'L', 'total.agua'], ['Arena húmeda total', 'kg', 'total.arena'], ['Grava húmeda total', 'kg', 'total.grava'],
];

function comparacion(r) {
  return indicadores.map(([nombre, unidad, clave, dec = 1]) => [nombre, unidad, ...reglas.map(k => {
    const q = r.dosificaciones[k];
    if (clave === 'media') return num(r.resistenciaMedia[k], dec);
    if (clave === 'rige') return q?.rige ?? '—';
    if (clave === 'diferencia') return num(k === 'aci' && q ? 0 : r.diferenciaCemento[k], dec);
    return num(valor(q, clave), dec);
  })]);
}

function verificaciones({ entrada: d, resultado: r }) {
  const k = d.regla ?? 'aci';
  return [
    ['Resistencia', '≥ ' + r.fcMinimo + ' MPa', estado(r.cumpleResistencia)],
    ['Tamaño máximo', r.tmnMaximo == null ? 'Sin geometría' : '≤ ' + num(r.tmnMaximo, 2) + ' mm', r.tmnMaximo == null ? 'No verificado' : estado(r.cumpleTmn)],
    ...controlesDurabilidad({ entrada: d, resultado: r }).map(([t, v, l, e]) => [t, v + ' · ' + l, e]),
    [nombres[k], 'Dosificación disponible', estado(!!r.dosificaciones[k])],
    ['Veredicto global', nombres[k], estado(r.cumple)],
  ];
}

const columnas = ['Hormigón', 'Uso', 'Cemento', 'Agua por añadir', 'Arena húmeda', 'Grava húmeda', 'Estado'];
function catalogo(casos) {
  return casos.map(({ entrada: d, resultado: r }) => {
    const q = r.dosificaciones[d.regla ?? 'aci'];
    return ['H-' + d.fc, d.uso, ...materiales.map(([, k]) => num(q?.[k], 1)), estado(r.cumple)];
  });
}

function planilla(casos) {
  const filas = casos.length === 1 ? [
    cabecera, ...comparacion(casos[0].resultado),
    ['Origen de la a/c', '', ...reglas.map(() => casos[0].resultado.origenAc)],
    ['Motivo sin dosificación', '', ...reglas.map(k => casos[0].resultado.motivo[k] ?? '')],
    ...verificaciones(casos[0]).map(([t, limite, veredicto]) =>
      [t + ' · ' + limite, '', ...reglas.map(k => k === (casos[0].entrada.regla ?? 'aci') ? veredicto : '')]),
  ] :
    [[...columnas.map((t, i) => i >= 2 && i <= 5 ? t + ' (kg/m3)' : t), 'Regla', 'Motivo', 'Origen de la a/c',
      ...controlesDurabilidad(casos[0]).map(f => f[0])],
      ...catalogo(casos).map((fila, i) => {
        const { entrada, resultado } = casos[i], k = entrada.regla ?? 'aci';
        return [...fila, nombres[k], resultado.motivo[k] ?? '', resultado.origenAc, ...controlesDurabilidad(casos[i]).map(f => f[3])];
      })];
  return '\uFEFF' + filas.map(fila => fila.map(v => {
    const texto = v === '—' ? '' : v.replace('³', '3');
    return /[",\r\n]/.test(texto) ? '"' + texto.replace(/"/g, '""') + '"' : texto;
  }).join(',')).join('\r\n') + '\r\n';
}

function controlesDurabilidad({ entrada: d, resultado: r }) {
  const c = d.cementante ?? {}, { S = 'S0', F } = d.exposicion ?? {};
  const { limite, valor, origen } = r.cloruros;
  const dictamen = ok => ok == null ? 'No verificado' : estado(ok);
  const ensayos = Object.entries(T.expansion[S] ?? {});
  const cemento = [c.tipo, c.c3a != null && c.c3a + ' % de C3A',
    ...ensayos.map(([k]) => c[k] != null && c[k] + ' % a ' + k.slice(9) + ' meses'),
    c.cloruroCalcio && 'Con CaCl₂', S === 'S3' && (c.adicionEnObra ? 'Con adición' : 'Sin adición acreditada'),
    c.aguaMarina && 'Mar · a/c ' + num(r.dosificaciones[d.regla ?? 'aci']?.ac, 3)].filter(Boolean);
  const requisitos = {
    S1: 'II, V, MS o HS, o pórtland con C3A < 8 % (en mar ≤ 10 % con a/c ≤ 0.40)',
    S2: 'V, HS o pórtland con C3A < 5 %',
    S3: 'V o HS con puzolana o escoria',
  };
  const expansion = ensayos.map(([k, tope]) => k.slice(9) + ' meses ≤ ' + num(tope, 2) + ' %').join(' o ');
  const sin = 'Sin exigencia', t = T.adiciones;
  const p = c.puzolana ?? 0, e = c.escoria ?? 0, h = c.humo ?? 0;
  return [
    ['Aire incorporado · C.4.4.1', (d.aireIncorporado || 'Sin incorporar') + ' · ' + num(r.aire, 2) +
      (d.ensayo?.aire == null ? ' % de tabla' : ' % medido'),
      r.aireLimites ? r.aireMinimo + ' o superior · ' + r.aireRequerido + ' % (' + r.aireLimites.join('–') + ' %)' : sin,
      estado(r.cumpleAire)],
    ['Cemento y sulfatos · C.4.3.1', cemento.join(' · ') || (S === 'S0' ? 'No aplica' : 'Sin datos'), S === 'S0' ? sin :
      S + ' · ' + requisitos[S] + ' o expansión a ' + expansion + (S === 'S1' ? '' : '. Sin CaCl₂'), dictamen(r.cumpleCementante)],
    ['Adiciones · C.4.4.2', F !== 'F3' ? 'No aplica' : r.cumpleAdiciones == null ? 'Sin porcentajes' :
      'Puzolana, escoria y humo · ' + [p, e, h].join(' / ') + ' %. Total ' + num(p + e + h, 2) + ' %. Puzolana + humo ' + num(p + h, 2) + ' %',
      F === 'F3' ? 'Máximos ' + [t.puzolana, t.escoria, t.humo].join(' / ') + ' %. Total ≤ ' + t.total +
        ' %. Puzolana + humo ≤ ' + t.puzolanaHumo + ' %' : sin, dictamen(r.cumpleAdiciones)],
    ['Cloruros · C.4.3.1', origen ? num(valor, 4) + ' % · ' + origen : limite == null ? 'No aplica' : 'Sin resultado',
      limite == null ? sin : '≤ ' + num(limite, 2) + ' % del cemento', dictamen(r.cumpleCloruros)],
  ];
}

module.exports = { controlesDurabilidad, cabecera, comparacion, columnas, catalogo, verificaciones, planilla, estado };
