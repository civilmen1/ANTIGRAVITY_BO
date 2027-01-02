const { cuantiasMuro } = require('./cuantiasMuro');
const { pasosDeSecciones } = require('./cuantiasArmado');
const { raizFc } = require('../../../frava-zapata/src/calc/armado');
const { cargasMuro, presiones, sismo, pasosAgua } = require('./desarrolloMuro');
const { desarrollo, grupoPasos, pasosCorte, pasoMinimo, pasosReparto } = require('./desarrolloArmado');
const { pasosDemanda, pasosResistencia } = require('../../../frava-viga/src/draw/desarrolloViga');

const { empujeEfectivo } = require('../calc/voladizo');
const { RAD } = require('../calc/empujes');
const fuerza = 'kN/m', momento = 'kN·m/m', carga = 'C.9.2.1, p. 134';
function pasosBase(filas, v, pesos, r, d) {
  const { B, t, p, tb, gc, z } = v;
  const cara = p + tb, dz = r.puntera.d;
  Object.assign(v, { cara, dz });
  const paso = grupoPasos(filas, 'Cargas mayoradas', v);
  if (d.kh) {
    sismo(paso, v, r, d, pesos);
    const fuste = pesos.filter(a => !a.suelo && a.k > 1);
    v.Ep = paso('Incremento en pantalla', 'Mononobe-Okabe',
      'Ep = máx(0; γ·h²·((1 − kv)·KAE − Ka)/2) + máx(0; (KAE − Ka)·q·h)', r.Ep, fuerza);
    v.Fpiso = paso('Inercia de pantalla', carga, 'Fpiso = kh·(' + fuste.map(a => 'W' + a.k).join(' + ') + ')', r.Fi, fuerza);
    v.Mpiso = paso('Inercia respecto al pie', carga, 'Mpiso = kh·(' +
      fuste.map(a => 'W' + a.k + '·(y' + a.k + ' − z)').join(' + ') + ')', r.Mi, momento);
  }
  v.xc = paso('Sección de cortante', 'Puntera', 'xc = máx(0; p − dz/1000)', Math.max(0, p - dz / 1000), 'm');
  paso('Cara del talón', 'Geometría', 'cara = p + tb', cara, 'm');
  const suelo = pesos.filter(a => a.suelo);
  const Wr = suelo.reduce((s, a) => s + a.w, 0);
  v.Ms = suelo.length ? paso('Relleno sobre talón', carga, 'Ms = (' + suelo.map(a => `W${a.k}·(x${a.k} − cara)`).join(' + ') + ')',
    suelo.reduce((s, a) => s + a.w * (a.x - cara), 0), momento) : 0;
  v.Wr = Wr;
  if (suelo.length > 1) paso('Peso del relleno', 'Talón', 'Wr = ' + suelo.map(a => 'W' + a.k).join(' + '), Wr, fuerza);
  const { xc } = v;
  const gobiernan = new Set([r.combinaciones[0].nombre]);
  for (const e of [r.pantalla, r.puntera, r.talonZapata]) {
    gobiernan.add(e.combinacionM);
    gobiernan.add(e.combinacionV);
  }
  const agua = { ...v };
  if (r.hidraulica) {
    const p = grupoPasos(filas, 'Cargas con agua', agua);
    pasosAgua(p, agua, d, r.hidraulica);
    const b = agua.b = p('Pantalla sumergida', 'Geometría', 'b = máx(0; hw − z)', Math.max(0, d.nivelAgua - z), 'm');
    const { Eg, P, Ew } = empujeEfectivo(d, r.Ka, d.H, z);
    agua.c = p('Pantalla seca', 'Geometría', 'c = h − b', v.h - b, 'm');
    agua.Fh = p('Tierra en pantalla', 'NHI-06-089 p. 10-14', 'Fh = Ka·(γ·c²/2 + γ·c·b + (gs − gw)·b²/2)', Eg, fuerza);
    agua.Ph = p('Momento en pantalla', 'NHI-06-089 p. 10-14', 'Ph = Ka·(γ·c²/2·(b + c / 3) + γ·c·b²/2 + (gs − gw)·b³/6)', P, momento);
    agua.Fw = p('Agua en pantalla', 'NHI-06-089 p. 10-40', 'Fw = gw·b²/2', Ew, fuerza);
    agua.Ms = p('Relleno saturado sobre talón', carga, 'Msat = Ms + Ws·t/2', v.Ms + agua.Ws * t / 2, momento);
    agua.Wr += agua.Ws;
    agua.g = p('Gradiente de subpresión', carga, 'g = 1.6·gw·hw/B', 1.6 * agua.gw * agua.hw / B, 'kPa/m');
  }
  for (const m of r.combinaciones) {
    const grupo = m.nombre;
    if (!m.conAgua && !gobiernan.has(grupo)) continue;
    const { fd, sis, wq, Ev } = m;
    const a = { ...(m.conAgua ? agua : v), ...m };
    const paso = grupoPasos(filas, grupo, a);
    if (m.conAgua) {
      paso('Cortante al pie', carga, 'Vu = 1.6·(cos(i)·(Fh + Ka·q·h) + Fw)', m.Vpantalla, fuerza);
      paso('Momento al pie', carga, 'Mu = 1.6·(cos(i)·(Ph + Ka·q·h²/2) + Fw·b/3)', m.Mpantalla, momento);
      paso('Empuje vertical', carga, 'Ev = 1.6·Ea·sin(i)', Ev, fuerza);
      paso('Vuelco', carga, 'Mv = 1.6·(cos(i)·P + Ew·hw/3 + U·2·B/3)', m.Mv, momento);
    } else {
      paso('Cortante al pie', carga, 'Vu = cos(i)·Ka·(1.6·γ·h²/2 + fl·q·h)' +
        (sis ? ' + cos(i)·Ep + Fpiso' : ''), m.Vpantalla, fuerza);
      paso('Momento al pie', carga, 'Mu = cos(i)·Ka·(1.6·γ·h³/6 + fl·q·h²/2)' +
        (sis ? ' + cos(i)·Ep·puntoSismo·h + Mpiso' : ''), m.Mpantalla, momento);
      paso('Empuje vertical', carga, 'Ev = (1.6·Eg + fl·Eq' + (sis ? ' + E' : '') + ')·sin(i)', Ev, fuerza);
      paso('Vuelco', carga, 'Mv = cos(i)·(1.6·Eg·zg + fl·Eq·zq' + (sis ? ' + E·zs) + Mi' : ')'), m.Mv, momento);
    }
    a.pz = paso('Peso de cimentación', carga, 'pz = fd·gc·z', fd * gc * z, 'kPa');
    if (wq) paso('Sobrecarga vertical', carga, 'wq = fl·q', wq, 'kPa');
    a.N = paso('Vertical mayorada', carga, m.conAgua ? 'Nu = fd·Wt + Ev + wq·t − 1.6·U' : 'Nu = fd·W + Ev + wq·t', m.Nu, fuerza);
    paso('Momento estabilizante', carga, m.conAgua ? 'Mr = fd·Mt + Ev·B + wq·t·(B − t/2)' : 'Mr = fd·Mw + Ev·B + wq·t·(B − t/2)', m.Mr, momento);
    a.e = paso('Excentricidad mayorada', carga, 'eu = B/2 − (Mr − Mv)/N', m.eu, 'm');
    const { quPuntera: qp, quTalon: qt } = m;
    presiones(paso, a, Math.max(qp, qt), Math.min(qp, qt), a.e >= 0 ? ['qp', 'qt'] : ['qt', 'qp']);
    const L = a.L ?? B;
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
    if (m.conAgua) {
      a.Mp = paso('Puntera con subpresión', carga, 'Mtotal = Mp − g·p³/6', a.Mp - a.g * p ** 3 / 6, momento);
      a.Fp = paso('Hasta xc con subpresión', carga, 'Ftotal = Fp + g·xc²/2', a.Fp + a.g * xc ** 2 / 2, fuerza);
      a.Mt = paso('Talón con subpresión', carga, 'Mtotal = Mt + g·(cara·t²/2 + t³/3)', a.Mt + a.g * (cara * t ** 2 / 2 + t ** 3 / 3), momento);
      a.Ft = paso('Reacción total del talón', carga, 'Ftotal = Ft + g·(B² − cara²)/2', a.Ft + a.g * (B ** 2 - cara ** 2) / 2, fuerza);
    }
    paso('Puntera · flexión', carga, 'Mu = −Mp − pz·p²/2', m.Mpuntera, momento);
    paso('Puntera · cortante', carga, 'Vu = Fp − pz·xc', m.Vpuntera, fuerza);
    paso('Talón · flexión', carga, 'Mu = (pz + wq)·t²/2 + Ev·t − Mt + fd·Ms', m.Mtalon, momento);
    paso('Talón · cortante', carga, 'Vu = (pz + wq)·t + fd·Wr + Ev − Ft', m.Vtalon, fuerza);
  }
  for (const [k, e] of [['pantalla', r.pantalla], ['puntera', r.puntera], ['talon', r.talonZapata]]) {
    for (const letra of ['M', 'V']) {
      const datos = {};
      const terminos = r.combinaciones.map((m, i) => {
        const clave = letra + (i + 1);
        datos[clave] = m[letra + k];
        return k === 'talon' ? '|' + clave + '|' : clave;
      });
      grupoPasos(filas, 'Envolvente · ' + k, datos)(letra + ' · ' + e['combinacion' + letra], carga,
        letra + 'u = máx(0; ' + terminos.join('; ') + ')', e[letra + 'u'], letra === 'M' ? momento : fuerza);
    }
  }
}

function pasosDetalle(filas, d, r) {
  const { fc, fy, espesorBase: tb, espesorZapata: z, puntera: p, recubrimientoPantalla: rp,
    recubrimientoZapata: rz, diametroZapata: dz, diametroTemperatura: dt, diametroPantalla: db } = d;
  const a = r.pantalla.anclaje;
  const datos = { fc, fy, tb, z, p, rp, rz, dz, dt, db, ...a, ...r.pantalla, t: r.talon };
  const paso = grupoPasos(filas, 'Anclaje y junta', datos);
  datos.R = paso('Raíz limitada', 'C.11.1.2 y C.12.1.2, pp. 177 y 229', 'R = mín(√fc; 8.3)', raizFc(fc), '√MPa');
  const gancho = 'C.12.5, pp. 234–235';
  paso('Altura disponible', gancho, 'D = z·1000 − rz − dz − dt', a.disponible, 'mm');
  paso('Pata hacia puntera', gancho, 'Lp = (p + tb)·1000 − rp − rz', a.haciaPunta, 'mm');
  paso('Pata hacia talón', gancho, 'Lt = t·1000 + rp + db − rz', a.haciaTalon, 'mm');
  paso('Proyección del gancho', 'C.7.1.2, pp. 103–104', 'Lg = ' + a.alto / db + '·db', a.alto, 'mm');
  if (a.ldh != null) {
    paso('Gancho de pantalla', gancho, 'ldh = máx(150; 8·db; 0.24·fy·db·k·mín(1; AsRequerido/AsProvisto)/R)', a.ldh, 'mm');
    paso('Fricción en la junta', 'C.11.6, pp. 205–207',
      'φVn = 0.75·mín(0.6·AsProvisto·mín(fy; 420); mín(0.2·fc; 5.5)·tb·10^6)/1000', r.junta.phiVn, fuerza);
  }
  paso('Traslapo clase B', 'C.12.15, pp. 252–253', 'Lt = máx(300; 1.3·fy·db/(K·R))', a.traslapo, 'mm');
  paso('Hormigón simple', 'C.22.4.7 y C.22.5.1, pp. 423–424',
    z >= .2 ? 'Ms = 0.60·0.42·R·(z − 0.05)²·1000/6' : 'Ms = 0·z', r.momentoSimple, momento);
  for (const [nombre, e] of [['Puntera', r.puntera], ['Talón', r.talonZapata]]) {
    for (const [lado, b] of [['exterior', e.anclaje], ['interior', e.anclajeInterior]]) {
      const q = grupoPasos(filas, nombre + ' · ' + lado, { ...datos, ...b, db: dz });
      q('Longitud disponible', 'C.15.6, p. 302', 'La = vuelo·1000 − rz', b.disponible, 'mm');
      if (b.ld == null || b.tipo === 'sin acero') continue;
      q('Desarrollo recto', 'C.12.2, p. 230', 'ld = máx(300; psi·fy·db/(K·R))', b.ld, 'mm');
      if (b.tipo === 'recta') continue;
      q('Gancho de zapata', gancho, 'ldh = máx(150; 8·db; 0.24·fy·db·k·mín(1; AsReq/colocado)/R)', b.ldh, 'mm');
      q('Altura libre', gancho, 'D = z·1000 − rz − 50', b.libre, 'mm');
      q('Proyección', gancho, 'Lg = ' + b.alto / dz + '·db', b.alto, 'mm');
    }
  }
}

function desarrolloArmadoMuro(d, r, barras) {
  const filas = [];
  const { v, pesos } = cargasMuro(filas, d, r, 'Acciones de servicio');
  pasosBase(filas, v, pesos, r, d);
  const { fc, fy } = d;
  if (r.dentellon) {
    const e = r.dentellon, a = e.anclaje, l = e.longitudinal;
    const u = { ...v, ...e, ...a, barras: l.barras, fy, D: d.dentellonProfundidad, w: d.dentellonAncho, hc: d.coberturaFrente ?? 0,
      gf: d.gammaFundacion ?? d.gamma, f: (d.phiFundacion ?? d.phi) * RAD, db: d.diametroDentellon ?? 12,
      rz: d.recubrimientoZapata, dz: d.diametroZapata, dt: d.diametroTemperatura, R: raizFc(fc) };
    const p = grupoPasos(filas, 'Dentellón · acciones drenadas', u);
    p('Coeficiente pasivo', 'NHI-06-089 p. 10-12', 'Kp = tan(π/4 + f/2)²', e.Kp);
    p('Coeficiente activo', 'NHI-06-089 p. 10-12', 'Ka = tan(π/4 − f/2)²', e.Ka);
    p('Tensión efectiva', 'NHI-06-089 p. 10-14', 'sv = q + γ·He', e.sv, 'kPa');
    p('Momento pasivo', 'Integración del trapecio', 'Mp = Kp·gf·(hc·D²/2 + D³/3)', e.Mp, momento);
    p('Momento activo', 'Integración del trapecio', 'Ma = Ka·(sv·D²/2 + gf·D³/3)', e.Ma, momento);
    p('Pasivo completo', 'NHI-06-089 p. 10-43', 'Vp = Kp·gf·(hc·D + D²/2)', e.Vp, fuerza);
    p('Activo', 'NHI-11-032 p. 11-29', 'Va = Ka·(sv·D + gf·D²/2)', e.Va, fuerza);
    p('Momento de diseño', carga, 'Mu = 1.6·máx(Mp; Ma)', e.Mu, momento);
    p('Cortante de diseño', carga, 'Vu = 1.6·máx(Vp; Va)', e.Vu, fuerza);
    const q = grupoPasos(filas, 'Dentellón · barras en U', u);
    q('Disponible arriba', 'Geometría', 'La = z·1000 − rz − dz − dt', a.disponibleArriba, 'mm');
    q('Disponible abajo', 'Geometría', 'Lb = D·1000 − rz', a.disponibleAbajo, 'mm');
    q('Ancho disponible', 'Geometría', 'Au = w·1000 − 2·rz', a.ancho, 'mm');
    q('Dos dobleces', 'C.7.1.2', 'Amin = 2·' + (u.db > 25 ? 5 : 4) + '·db', a.minimoDoblez, 'mm');
    q('Desarrollo recto', 'C.12.2', 'ld = máx(300; fy·db/(K·R))', a.ld, 'mm');
    if (a.ldh != null) q('Gancho', 'C.12.5', 'ldh = máx(150; 8·db; 0.24·fy·db·k·mín(1; AsRequerido/AsProvisto)/R)', a.ldh, 'mm');
    q('Longitud de la U', 'Despiece', 'L = 2·(disponibleArriba + disponibleAbajo) + w·1000 − 2·rz' +
      (a.arriba === 'gancho' ? ' + 24·db' : ''), e.longitud, 'mm');
    u.Al = q('Acero longitudinal', 'C.7.12.2.1', 'Al = ' + (fy < 420 ? '0.002' : 'máx(0.0014; 0.0018·420/fy)') + '·w·D·10^6', l.As, 'mm²');
    q('Barras longitudinales', 'Dos caras', 'n = 2·máx(2; ⌈2·Al/(π·dt²)⌉; 1 + ⌈disponibleAbajo/450⌉)', l.barras, 'barras');
    q('Acero longitudinal provisto', 'Dos caras', 'Ap = barras·π·dt²/4', l.AsProvisto, 'mm²');
  }
  for (const { nombre, e, db, resistencia } of barras) {
    if (e === r.dentellon?.longitudinal) continue;
    const pantalla = e === r.pantalla, horizontal = e === r.horizontal, temperatura = e === r.temperatura;
    const h = e === r.dentellon ? d.dentellonAncho : pantalla ? v.tb : horizontal || e === r.frente ? v.tc : v.z;
    const datos = { ...v, ...e, fc, fy, db, esp: h, rec: pantalla ? d.recubrimientoPantalla : d.recubrimientoZapata };
    const p = grupoPasos(filas, nombre, datos);
    let As = e.As;
    if (pantalla || e === r.frente) {
      datos.rho = db <= 16 && fy >= 420 ? 0.0012 : 0.0015;
      datos.capas = r.horizontal.capas;
      p('Mínimo vertical por cara', 'C.14.3.2–4, p. 292 y C.15.8.2.2, p. 304',
        'AsJunta = rho·tb·10^6/capas', e.AsJunta ?? As, 'mm²/m');
    }
    if (horizontal) {
      p('Acero horizontal total', 'C.14.3.3–5', 'As = cuantia·10^6·(tc + tb)/2', As, 'mm²/m');
      As = p('Por capa', 'C.14.3.3–5', 'Ac = As/capas', As / e.capas, 'mm²/m');
    } else if (temperatura) {
      pasoMinimo(filas, nombre, h * 1000, fy, As);
      As = p('Por capa', 'C.7.12.2.1, p. 117', 'Ac = As/capas', As / e.capas, 'mm²/m');
    } else if (e !== r.frente) {
      if (pantalla || r.sFisuracionZapata) {
        datos.fs = p('Esfuerzo de servicio', 'C.10.6.4, p. 157', 'fs = 2·fy/3', 2 * fy / 3, 'MPa');
        p('Separación por fisuración', 'C.10.6.4, p. 157', 'sf = mín(380·280/fs − 2.5·rec; 300·280/fs)', e.sFisuracion ?? r.sFisuracionZapata, 'mm→cm');
      }
      p('Canto útil', 'Geometría', 'd = esp·1000 − rec − db/2', e.d, 'mm');
      pasosCorte(filas, nombre, e, 1, e.d, fc, { unidad: fuerza, limite: true });
      pasosDemanda(filas, nombre, { ...datos, b: 1000, AsReq: e.AsRequerido }, 'mm²/m');
      if (pantalla) p('Acero mínimo', 'C.10.5.1', 'AsMin = máx(0.25·√fc; 1.4)·1000·d/fy', e.AsMinimo, 'mm²/m');
      else pasoMinimo(filas, nombre, h * 1000, fy, e.AsMinimo);
      if (As != null) p('Acero adoptado', 'C.10.5.3–4', pantalla ?
        'As = máx(AsJunta; AsRequerido; mín(AsMinimo; 4·AsRequerido/3))' : 'As = máx(AsRequerido; AsMinimo)', As, 'mm²/m');
    }
    pasosReparto(filas, nombre, { ...e, sFisuracion: e.Vu != null ? e.sFisuracion ?? r.sFisuracionZapata : undefined, As, db, h: h * 1000, k: temperatura ? 5 : 3, s: e.separacion, libre: true });
    if (resistencia) pasosResistencia(filas, nombre, { ...e, ...resistencia }, { b: 1000, fc, fy }, momento);
  }
  pasosDeSecciones(filas, cuantiasMuro(d, r));
  pasosDetalle(filas, d, r);
  return desarrollo(filas, d);
}

module.exports = { desarrolloArmadoMuro };
