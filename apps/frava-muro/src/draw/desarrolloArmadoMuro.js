const { cargasMuro, presiones } = require('./desarrolloMuro');
const { desarrollo, grupoPasos, pasosCorte, pasoMinimo, pasosReparto } = require('./desarrolloArmado');
const { pasosDemanda, pasosResistencia } = require('../../../frava-viga/src/draw/desarrolloViga');

const fuerza = 'kN/m', momento = 'kN·m/m', carga = 'C.9-2';
function pasosBase(filas, v, pesos, r) {
  const { B, t, p, tb, gc, z, q, Ea, i, Eg, Eq, zg, zq, W, Mw } = v;
  const cara = p + tb, dz = r.puntera.d;
  Object.assign(v, { cara, dz });
  const paso = grupoPasos(filas, 'Cargas mayoradas', v);
  v.Ev = paso('Empuje vertical', carga, 'Ev = 1.6·Ea·sin(i)', 1.6 * Ea * Math.sin(i), fuerza);
  v.Mv = paso('Vuelco', carga, 'Mv = 1.6·cos(i)·(Eg·zg + Eq·zq)', 1.6 * Math.cos(i) * (Eg * zg + Eq * zq), momento);
  v.pz = paso('Peso de cimentación', carga, 'pz = 1.2·gc·z', 1.2 * gc * z, 'kPa');
  v.xc = paso('Sección de cortante', 'Puntera', 'xc = máx(0; p − dz/1000)', Math.max(0, p - dz / 1000), 'm');
  paso('Cara del talón', 'Geometría', 'cara = p + tb', cara, 'm');
  const suelo = pesos.filter(a => a.suelo);
  const Wr = suelo.reduce((s, a) => s + a.w, 0);
  v.Ms = suelo.length ? paso('Relleno sobre talón', carga, 'Ms = 1.2·(' + suelo.map(a => `W${a.k}·(x${a.k} − cara)`).join(' + ') + ')',
    1.2 * suelo.reduce((s, a) => s + a.w * (a.x - cara), 0), momento) : 0;
  v.Wr = Wr;
  if (suelo.length > 1) paso('Peso del relleno', 'Talón', 'Wr = ' + suelo.map(a => 'W' + a.k).join(' + '), Wr, fuerza);
  const { Ev, Mv, pz, xc, Ms } = v;
  function estado(con) {
    const grupo = (con ? 'Con' : 'Sin') + ' peso de sobrecarga en el talón';
    const a = { ...v, wq: 0 };
    const paso = grupoPasos(filas, grupo, a);
    if (con) a.wq = paso('Sobrecarga vertical', carga, 'wq = 1.6·q', 1.6 * q, 'kPa');
    const { wq } = a;
    const m = con ? {} : r.mayorado;
    a.N = paso('Vertical mayorada', carga, 'Nu = 1.2·W + Ev + wq·t', m.Nu ?? 1.2 * W + Ev + wq * t, fuerza);
    a.Mr = paso('Momento estabilizante', carga, 'Mr = 1.2·Mw + Ev·B + wq·t·(B − t/2)', 1.2 * Mw + Ev * B + wq * t * (B - t / 2), momento);
    a.e = paso('Excentricidad mayorada', carga, 'eu = B/2 − (Mr − Mv)/N', m.eu ?? B / 2 - (a.Mr - Mv) / a.N, 'm');
    const e = Math.abs(a.e), L = e <= B / 6 ? B : 3 * (B / 2 - e);
    const max = e <= B / 6 ? a.N / B * (1 + 6 * e / B) : 2 * a.N / L;
    const min = e <= B / 6 ? a.N / B * (1 - 6 * e / B) : 0;
    presiones(paso, a, max, min, a.e >= 0 ? ['qp', 'qt'] : ['qt', 'qp']);
    const qp = m.quPuntera ?? (a.e >= 0 ? max : min), qt = m.quTalon ?? (a.e >= 0 ? min : max);
    const inicio = a.e < 0 ? B - L : 0;
    // Cada integral se limita a la intersección con la zona comprimida.
    function tramo(nombre, desde, hasta, cara, soloFuerza = false) {
      const x = Math.max(inicio, desde), y = Math.min(inicio + L, hasta), l = Math.max(0, y - x);
      const datos = { x, y, l, cara, qp, qt, inicio, L };
      const p = grupoPasos(filas, grupo, datos);
      p(nombre + ' · contacto', 'Zapata rígida', 'l = máx(0; y − x)', l, 'm');
      if (!l) return { F: 0, M: 0 };
      datos.qa = p(nombre + ' · inicio', 'Presión lineal', 'qa = qp + (qt − qp)·(x − inicio)/L', qp + (qt - qp) * (x - inicio) / L, 'kPa');
      datos.qb = p(nombre + ' · fin', 'Presión lineal', 'qb = qp + (qt − qp)·(y − inicio)/L', qp + (qt - qp) * (y - inicio) / L, 'kPa');
      datos.F = p(nombre + ' · reacción', 'Trapecio', 'F = l·(qa + qb)/2', l * (datos.qa + datos.qb) / 2, fuerza);
      const M = soloFuerza ? null : p(nombre + ' · momento', 'Respecto de la cara', 'M = (x − cara)·F + l²·(qa + 2·qb)/6',
        (x - cara) * datos.F + l ** 2 * (datos.qa + 2 * datos.qb) / 6, momento);
      return { F: datos.F, M };
    }
    a.Mp = tramo('Puntera', 0, p, p).M;
    a.Fp = tramo('Hasta xc', 0, xc, p, true).F;
    const apoyo = tramo('Talón', cara, B, cara);
    Object.assign(a, { Ft: apoyo.F, Mt: apoyo.M });
    return {
      Mp: paso('Puntera · flexión', carga, 'Mu = −Mp − pz·p²/2', -a.Mp - pz * p ** 2 / 2, momento),
      Vp: paso('Puntera · cortante', carga, 'Vu = Fp − pz·xc', a.Fp - pz * xc, fuerza),
      Mt: paso('Talón · flexión', carga, 'Mu = (pz + wq)·t²/2 + Ev·t − Mt + Ms', (pz + wq) * t ** 2 / 2 + Ev * t - a.Mt + Ms, momento),
      Vt: paso('Talón · cortante', carga, 'Vu = (pz + wq)·t + 1.2·Wr + Ev − Ft', (pz + wq) * t + 1.2 * Wr + Ev - a.Ft, fuerza),
    };
  }
  const sin = estado(false), con = q > 0 && t > 0 ? estado(true) : null;
  for (const [k, e, nombre] of [['p', r.puntera, 'Puntera'], ['t', r.talonZapata, 'Talón']]) {
    for (const [letra, unidad] of [['V', fuerza], ['M', momento]]) {
      const clave = letra + k;
      const p = grupoPasos(filas, 'Envolvente · ' + nombre, { sin: sin[clave], con: con?.[clave] });
      const expr = k === 'p' ? (con ? 'máx(0; sin; con)' : 'máx(0; sin)') : (con ? 'máx(|sin|; |con|)' : '|(sin)|');
      p(letra === 'M' ? 'Momento de diseño' : 'Cortante de diseño', carga, letra + 'u = ' + expr, e[letra + 'u'], unidad);
    }
  }
}

function desarrolloArmadoMuro(d, r, barras) {
  const filas = [];
  const { v, pesos } = cargasMuro(filas, d, r, 'Acciones de servicio');
  pasosBase(filas, v, pesos, r);
  const { fc, fy } = d;
  for (const { nombre, e, db, resistencia } of barras) {
    const pantalla = e === r.pantalla, horizontal = e === r.horizontal, temperatura = e === r.temperatura;
    const h = pantalla ? v.tb : horizontal ? v.tc : v.z;
    const datos = { ...v, ...e, fc, fy, db, esp: h, rec: pantalla ? d.recubrimientoPantalla : d.recubrimientoZapata };
    const p = grupoPasos(filas, nombre, datos);
    let As = e.As;
    if (horizontal) {
      p('Acero horizontal total', 'C.14.3.3–5', 'As = cuantia·10^6·(tc + tb)/2', As, 'mm²/m');
      As = p('Por capa', 'C.14.3.3–5', 'Ac = As/capas', As / e.capas, 'mm²/m');
    } else if (temperatura) pasoMinimo(filas, nombre, h * 1000, fy, As);
    else {
      if (pantalla) {
        p('Cortante al pie', carga, 'Vu = 1.6·cos(i)·Ka·(γ·h²/2 + q·h)', e.Vu, fuerza);
        p('Momento al pie', carga, 'Mu = 1.6·cos(i)·Ka·(γ·h³/6 + q·h²/2)', e.Mu, momento);
      }
      p('Canto útil', 'Geometría', 'd = esp·1000 − rec − db/2', e.d, 'mm');
      pasosCorte(filas, nombre, e, 1, e.d, fc, { unidad: fuerza });
      pasosDemanda(filas, nombre, { ...datos, b: 1000, AsReq: e.AsRequerido }, 'mm²/m');
      if (pantalla) p('Acero mínimo', 'C.10.5.1', 'AsMin = máx(0.25·√fc; 1.4)·1000·d/fy', e.AsMinimo, 'mm²/m');
      else pasoMinimo(filas, nombre, h * 1000, fy, e.AsMinimo);
      if (As != null) p('Acero adoptado', 'C.10.5.3–4', pantalla ?
        'As = máx(AsRequerido; mín(AsMinimo; 4·AsRequerido/3))' : 'As = máx(AsRequerido; AsMinimo)', As, 'mm²/m');
    }
    pasosReparto(filas, nombre, { ...e, As, db, h: h * 1000, k: temperatura ? 5 : 3, s: e.separacion, libre: true });
    if (resistencia) pasosResistencia(filas, nombre, { ...e, ...resistencia }, { b: 1000, fc, fy }, momento);
  }
  return desarrollo(filas);
}

module.exports = { desarrolloArmadoMuro };
