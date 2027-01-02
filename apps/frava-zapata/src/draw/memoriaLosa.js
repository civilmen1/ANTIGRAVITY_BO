const { enCm } = require('../../../frava-canal/src/draw/numero');
const { filasCuantia } = require('./cuantiasZapata');
const { control, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { grupoPasos, pasosReparto } = require('../../../frava-muro/src/draw/desarrolloArmado');
const { desarrollo, pasosCorte, pasosFlexion, pasosPunzon } = require('./desarrolloArmado');
const { pasosDesarrolloPasador } = require('./memoriaUnion');
const { documentoZapata, controlSeparacion, estado } = require('./documentoZapata');
const { campos } = require('../ui/datos');
const { completarLosa, sensibilidadBalasto } = require('../calc/losaCimentacion');
const { raizFc } = require('../calc/armado');
const { doblez } = require('../calc/union');
const { desarrolloBase } = require('../../../frava-viga/src/calc/detalle');

function fajasLosa(r) {
  return Object.entries(r.armado).flatMap(([cara, g]) =>
    Object.entries(g).flatMap(([eje, tipos]) =>
      Object.entries(tipos).map(([tipo, f]) => ({ ...f, nombre: cara + ' ' + eje + ' · ' + tipo }))
    )
  );
}

function resumenLosa(d, r) {
  const p = r.pasadores;
  const filas = [
    ['A × B', num(r.A) + ' × ' + num(r.B), 'm'],
    ['Malla', r.nodosX + ' × ' + r.nodosY, 'nodos'],
    ['Carga de columnas', num(r.carga), 'kN'],
    ['Peso y sobrecarga', num(r.peso), 'kN'],
    ['Presión mínima', num(r.qmin), 'kPa'],
    ['Presión máxima', num(r.qmax), 'kPa'],
    ['Asiento mínimo', num(r.asientoMin), 'mm'],
    ['Asiento máximo', num(r.asientoMax), 'mm'],
    ['Pasadores por columna', p.barras + ' Ø' + p.diametro, 'mm'],
    ['Traslapo', num(p.traslapo), 'mm'],
  ];
  const verificaciones = [
    control('Presión · C.15.2.2', r.qmax, d.qadm, 'kPa', r.cumplePresion),
    control('Contacto total', r.qmin, 0, 'kPa', r.contactoTotal, true, 2, 'q mín ≥ 0 kPa'),
    control('Altura · C.15.7', r.armado.inferior.Y.central.d, 150, 'mm', r.cumpleAltura, true),
    control('Pasadores · C.12.3', p.disponible, p.ldc, 'mm', p.cumple, true),
  ];
  for (const [e, c] of Object.entries(r.cortante))
    verificaciones.push(control('Cortante ' + e + ' · C.11.2.1.1', c.Vu, c.phiVc, 'kN', c.cumple));
  for (const f of fajasLosa(r)) {
    filas.push([
      f.nombre,
      num(f.Mu) + ' kN·m/m · ' + (f.separacion ? 'Ø' + f.db + ' c/' + enCm(f.separacion) + ' cm' : 'Aumente h'),
      '',
    ]);
    verificaciones.push(controlSeparacion('Paso ' + f.nombre, f.separacion, f.db + Math.max(25, f.db), f.cumple, true));
  }
  for (const c of r.columnas)
    verificaciones.push(
      control('Punzonamiento ' + c.columna + ' · ' + c.tipo, c.vu, c.phivc, 'MPa', c.cumple),
      control('Aplastamiento ' + c.columna, c.Pu, c.ap.resistencia, 'kN', c.cumpleAplastamiento)
    );
  for (const fila of verificaciones) {
    if (fila[3] !== 'No cumple') continue;
    const nombre = fila[0];
    const accion = nombre.startsWith('Presión')
      ? 'Aumente los voladizos'
      : nombre.startsWith('Aplastamiento')
        ? 'Aumente cx o cy'
        : nombre.startsWith('Pasadores')
          ? 'Aumente h o reduzca el diámetro del pasador'
          : nombre.startsWith('Paso')
            ? 'Aumente h o el diámetro de barra'
            : 'Aumente h';
    fila[0] = nombre + ' · ' + accion;
  }
  verificaciones.push(...filasCuantia(d, r));
  return { filas, verificaciones };
}

function desarrolloLosa(d, r) {
  const pasos = [],
    p = r.pasadores;
  const paso = grupoPasos(pasos, 'Placa sobre resortes', { ...d, ...r, gc: d.gammaHormigon, sob: d.sobrecarga });
  paso('Módulo elástico', 'C.8.5.1', 'E = 4700000·√fc', r.E, 'kN/m²');
  paso('Rigidez bruta', 'Placa delgada', 'D = E·h³/(12·(1 − 0.2²))', r.D, 'kN·m');
  paso('Longitud característica', 'Winkler', 'l = (D/k)^(1/4)', r.l, 'm');
  paso('Peso y sobrecarga', 'Servicio', 'W = (gc·h + sob)·A·B', r.peso, 'kN');
  paso('Carga aplicada', 'Equilibrio', 'P = carga + peso', r.carga + r.peso, 'kN');
  for (const ext of ['max', 'min']) {
    paso('Presión ' + ext, 'C.15.2.2', 'q' + ext + ' = k·w' + ext + '/1000 + gc·h + sob', r['q' + ext], 'kPa');
    paso('Asiento ' + ext, 'Winkler', 's = 1000·q' + ext + '/k', ext === 'max' ? r.asientoMax : r.asientoMin, 'mm');
  }
  paso('Canto inferior Y', 'C.15.7', 'dy = 1000·h − recubrimiento − 1.5·diametro', r.armado.inferior.Y.central.d, 'mm');
  const fajas = fajasLosa(r);
  const mayor = fajas.reduce((a, b) => (a.Mu >= b.Mu ? a : b));
  for (const f of [mayor, ...fajas.filter(f => f !== mayor)]) {
    const grupo = (f === mayor ? 'Faja crítica · ' : 'Faja · ') + f.nombre + ' · ' + f.combinacion;
    const flex = grupoPasos(pasos, grupo, { ...f, integral: f.Mu * (f.fin - f.inicio) });
    flex('Momento medio a ' + num(f.seccion) + ' m', 'Integración lineal', 'Mu = integral/(fin − inicio)', f.Mu, 'kN·m/m');
  }
  pasosFlexion(pasos, 'Flexión que rige · ' + mayor.nombre, mayor, 1, mayor.d, d.h / 2, d);
  for (const f of fajas) pasosReparto(pasos, f.nombre, { ...f, s: f.separacion, h: 1000 * d.h, k: 3 });
  for (const [e, c] of Object.entries(r.cortante)) {
    const grupo = 'Cortante ' + e;
    grupoPasos(pasos, grupo, c)('Demanda', 'A d de la cara', 'Vu = |suelo − cargas|', c.Vu, 'kN');
    pasosCorte(pasos, grupo, c, e === 'X' ? r.B : r.A, c.d, d.fc, { limite: true });
  }
  const peor = r.columnas.reduce((a, b) => (a.vu / a.phivc >= b.vu / b.phivc ? a : b));
  for (const c of r.columnas) {
    const grupo = 'Punzonamiento ' + c.columna + ' · ' + c.tipo + ' · ' + c.nombre;
    const [x, y] = c.ejes;
    const q = grupoPasos(pasos, grupo, {
      ...c,
      a: x.a,
      b: y.a,
      tx: (x.gv * x.M * (c.vertice[0] - x.g)) / x.J,
      ty: (y.gv * y.M * (c.vertice[1] - y.g)) / y.J,
    });
    q('Axial máximo', 'C.9.2.1', 'Pu = máx(1.4·D; 1.2·D + 1.6·L)', c.Pu, 'kN');
    if (c === peor) {
      q('Reacción encerrada', 'Winkler', 'R = q·a·b', c.R, 'kN');
      q('Cortante neto', 'C.11.11.7', 'Vu = máx(0; P − R)', c.Vu, 'kN');
      for (const [i, e] of c.ejes.entries()) {
        const z = grupoPasos(pasos, grupo + ' · ' + 'XY'[i], { ...c, ...e, t: c.dp / 1000, v: c.vertice[i] });
        z('Centroide', 'CR11.11.7', 'g = (n·a²/2 + a·b)/(n·a + m·b)', e.g, 'm');
        z(
          'Inercia crítica',
          'CR11.11.7',
          'J = t·(n·a·((a² + t²)/12 + (a/2 − g)²) + b·((a − g)² + (m − 1)·g²))',
          e.J,
          'm⁴'
        );
        z('Fracción por cortante', 'C.13.5.3.2', 'gv = 1 − 1/(1 + 2/3·√(a/b))', e.gv);
        z('Momento ' + 'XY'[i], 'C.11.11.7', 'M = P·(xc − g) − R·(a/2 − g)', e.M, 'kN·m');
        z(
          'Aporte ' + 'XY'[i],
          'C.13.5.3.2',
          'aporte = gv·M·(v − g)/J',
          (e.gv * e.M * (c.vertice[i] - e.g)) / e.J,
          'kPa'
        );
      }
      pasosPunzon(
        pasos,
        grupo,
        { bo: c.bo, phiVc: (c.phivc * c.bo * c.dp) / 1000 },
        d.cx,
        d.cy,
        c.dp,
        d.fc,
        { interior: 40, borde: 30, esquina: 20 }[c.tipo]
      );
    }
    q('Tensión en vértice', 'C.11.11.7', 'vu = |1000·Vu/(bo·dp) + (tx + ty)/1000|', c.vu, 'MPa');
  }
  const { exterior, radio } = doblez(p.diametro);
  const q = grupoPasos(pasos, 'Pasadores por columna', {
    ...d,
    N: p.barras,
    dp: p.diametro,
    db: d.diametro,
    emp: 0,
    rec: d.recubrimiento,
    R: raizFc(d.fc),
    D: exterior,
    radio,
    disp: p.disponible,
    tras: p.traslapo,
  });
  q('Área mínima', 'C.15.8.2.1', 'As = 0.005·cx·cy·10^6', peor.ap.AsPasadores, 'mm²');
  pasosDesarrolloPasador(q, p, d.fy, d.fcColumna, exterior, radio);
  for (const [cara, grupo] of Object.entries(r.barras))
    for (const [e, b] of Object.entries(grupo)) {
      const { K, raiz } = desarrolloBase({ ...d, diametro: b.db });
      const psi = cara === 'superior' && 1000 * d.h - b.rec - b.db > 300 ? 1.3 : 1;
      const z = grupoPasos(pasos, 'Empalme ' + cara + ' ' + e, {
        ...b,
        K,
        raiz,
        psi,
        fy: d.fy,
        luz: e === 'X' ? r.A : r.B,
      });
      z('Clase B', 'C.12.15.1', 'Le = máx(300; 1.3·psi·fy·db/(K·raiz))', b.empalme, 'mm');
      z('Largo con empalmes', 'Despiece', 'L = luz + (cantidad·empalme − 2·rec)/1000', b.largo, 'm');
    }
  return desarrollo(pasos, d, r);
}

function memoriaLosaHtml(entrada, r, meta, sensibilidad) {
  const d = completarLosa(entrada),
    { filas, verificaciones } = resumenLosa(d, r);
  const datos = Object.entries(d)
    .filter(([k]) => !['PD', 'PL'].includes(k))
    .map(([k, v]) => {
      const [nombre, unidad] = k === 'sx' || k === 'sy' ? ['Luces ' + k[1].toUpperCase(), 'm'] : campos[k];
      return [
        nombre,
        Array.isArray(v) ? v.join(' / ') : v,
        unidad,
        ['k', 'qadm'].includes(k) ? 'Estudio geotécnico' : 'Proyecto',
      ];
    });
  const extra =
    '<h3>Cargas por columna</h3>' +
    tablaVial(
      r.columnas.map((c) => [c.columna, num(c.x), num(c.y), c.D, c.L]),
      ['Columna', 'X (m)', 'Y (m)', 'PD (kN)', 'PL (kN)']
    );
  const metodo = [
    'C.15.10.1, C.15.10.2 y C.15.10.3. Placa elástica de 12 grados de libertad por elemento sobre resortes k por área tributaria. Integración de Gauss 3 × 3, ν = 0.20 y módulo de C.8.5.1. Se excluye el método directo.',
    'C.15.2.2. Cargas repartidas en nueve nodos con pesos ¼, ½ y ¼ por eje. Peso propio y sobrecarga pasan al suelo sin flexión. La hipótesis rígida usa la resultante de las columnas.',
    'C.9.2.1. Se envuelven 1.4D y 1.2D + 1.6L. Fuera de las columnas se promedia máx(0, ±M + |Mxy|) por faja. La faja de columnas cubre un cuarto de luz a cada lado y todo el voladizo.',
    'C.15.10.4. La mitad del mínimo por cara se calcula con h/2. Separación máxima de 3h o 45 cm, redondeada hacia abajo a 1 cm.',
    'C.11.2.1.1 y C.11.11.2.1. Cortante a d de la cara y punzonamiento a d/2. Se elige el perímetro de mayor uso.',
    'C.11.11.7 y C.13.5.3.2. Respecto al centroide g del perímetro, γv = 1 − 1/(1 + 2/3·√(a/b)). Se suma el aporte de ambos momentos en cada vértice con J de CR11.11.7.',
    'C.15.8.2.1. Pasadores para el 0.005 del área de columna. C.12.15.1 y C.12.2.4. Empalmes clase B con factor superior 1.3 si hay más de 300 mm debajo.',
  ];
  const rig = r.rigida;
  const tablas =
    '<h3>Equilibrio y comparación con la hipótesis rígida</h3>' +
    tablaVial([
      ['Carga aplicada', num(r.carga + r.peso), 'kN'],
      ['Suma de reacciones', num(r.reaccion), 'kN'],
      ['Excentricidades X / Y', num(rig.ex) + ' / ' + num(rig.ey), 'm'],
    ]) +
    tablaVial(
      [
        ['Placa', r],
        ['Rígida', rig],
      ].map(([n, a]) => [n, num(a.qmin), num(a.qmax), num((a.qmin * 1000) / d.k), num((a.qmax * 1000) / d.k)]),
      ['Modelo', 'q mín (kPa)', 'q máx (kPa)', 's mín (mm)', 's máx (mm)']
    ) +
    '<h3>Sensibilidad al balasto · momentos en kN·m/m</h3>' +
    tablaVial(
      (sensibilidad ?? sensibilidadBalasto(d, r)).map((a) =>
        [a.k, a.qmin, a.qmax, a.asientoMax, a.MuInferior, a.MuSuperior].map((x) => num(x))
      ),
      ['k (kN/m³)', 'q mín (kPa)', 'q máx (kPa)', 's máx (mm)', 'Mu inf.', 'Mu sup.']
    ) +
    '<h3>Armado por faja · momentos en kN·m/m y áreas en mm²/m</h3>' +
    tablaVial(
      fajasLosa(r).map((f) => [
        f.nombre,
        ...[f.Mu, f.d, f.AsReq, f.AsMin, f.As, f.AsProvisto].map((x) => num(x)),
        f.separacion ? 'Ø' + f.db + ' c/' + enCm(f.separacion) + ' cm' : 'Aumente h',
      ]),
      ['Faja', 'Mu', 'd (mm)', 'As req.', 'Mín.', 'As', 'Provisto', 'Barras (Ø en mm)']
    ) +
    '<h3>Secciones críticas de flexión</h3>' +
    tablaVial(
      fajasLosa(r).map((f) => [f.nombre, f.combinacion, num(f.seccion), num(f.inicio), num(f.fin)]),
      ['Faja', 'Combinación', 'Sección (m)', 'Desde (m)', 'Hasta (m)']
    ) +
    '<h3>Empalmes por línea de barra</h3>' +
    tablaVial(
      Object.entries(r.barras).flatMap(([cara, g]) =>
        Object.entries(g).map(([e, b]) => [cara + ' ' + e, b.cantidad, num(b.empalme), num(b.largo)])
      ),
      ['Cara y dirección', 'Cantidad', 'Empalme (mm)', 'Largo total (m)']
    ) +
    '<h3>Punzonamiento · fuerzas en kN, momentos en kN·m y tensiones en MPa</h3>' +
    tablaVial(
      r.columnas.map((c) => [
        c.columna,
        c.tipo,
        ...[c.bo, c.Pu, c.Vu, c.Mx, c.My, c.vu, c.phivc].map((x) => num(x)),
        estado(c.cumple),
      ]),
      ['Eje', 'Tipo', 'bo (mm)', 'Pu máx', 'Vu', 'Mx', 'My', 'vu', 'φvc', 'Control']
    );
  return documentoZapata(
    d,
    r,
    meta,
    metodo,
    filas,
    verificaciones,
    'losaCimentacion',
    tablas,
    { filas: datos, extra },
    desarrolloLosa(d, r)
  );
}
module.exports = { memoriaLosaHtml, resumenLosa };
