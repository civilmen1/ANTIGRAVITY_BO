const { empujeEfectivo, GW } = require('../calc/voladizo');
const { equilibrioBloque } = require('../calc/gravedad');
const { desarrollo, grupoPasos } = require('./desarrolloArmado');
const { RAD } = require('../calc/empujes');

const fuerza = 'kN/m', momento = 'kN·m/m';
const suma = a => a.reduce((x, y) => x + y, 0);
const fuente = 'MAN-4 p. 3–7', mo = 'MI-DER p. 7–8';

function cargasMuro(filas, d, r, grupo) {
  const { B = d.hiladas?.[0].ancho, H, gamma, q = 0, phi, i = 0, frente = 0, corona,
    espesorBase: tb, espesorCorona: tc, espesorZapata: z, puntera: p, gammaHormigon: gc = 24 } = d;
  const vol = r.talon != null, gav = !!d.hiladas;
  const α = gav ? (d.alfa ?? 6) * RAD : 0, β = (r.beta ?? 90) * RAD;
  const δ = (vol ? i : d.delta ?? phi) * RAD;
  const h = vol ? H - z : H, t = r.talon, subida = t * Math.tan(i * RAD);
  const v = { B, H, h, γ: gamma, q, φ: phi * RAD, i: i * RAD, α, β, δ, Ka: r.Ka, tb, tc, z, p, t, gc,
    frente, corona, atras: B - frente - corona, gm: d.gammaMuro ?? 23, gg: r.gammaGavion, subida };
  const paso = grupoPasos(filas, grupo, v);
  if (vol) {
    paso('Talón', 'Geometría', 't = B − p − tb', t, 'm');
    paso('Pantalla', 'Geometría', 'h = H − z', h, 'm');
    if (subida) paso('Ascenso del relleno', 'Geometría', 'subida = t·tan(i)', subida, 'm');
    v.He = paso('Altura de empuje', mo, 'He = H + t·tan(i)', r.Hv ?? H + subida, 'm');
    const ci = Math.cos(v.i);
    v.A = paso('Rankine · radical', mo, 'A = √(cos(i)² − cos(φ)²)', Math.sqrt(Math.max(0, ci ** 2 - Math.cos(v.φ) ** 2)));
    paso('Rankine inclinado', mo, 'Ka = cos(i)·(cos(i) − A)/(cos(i) + A)', r.Ka);
  } else {
    if (gav && d.gammaGavion == null) {
      Object.assign(v, { gp: d.gammaPiedra, n: d.porosidad ?? 0.3 });
      paso('Peso unitario del gavión', fuente, 'gg = gp·(1 − n)', r.gammaGavion, 'kN/m³');
    }
    const cima = d.hiladas?.at(-1);
    v.h = gav ? suma(d.hiladas.map(a => a.alto)) : H;
    v.x = gav ? cima.ancho + (cima.desfase ?? 0) : frente + corona;
    paso('Inclinación del trasdós', fuente, 'β = π/2 − atan((B − x)/h) + α', β, 'rad');
    v.He = paso('Altura de empuje', fuente, 'He = (h + (B − x)·tan(α))·cos(α)', r.H, 'm');
    v.J = paso('Coulomb · radical', fuente, 'J = √(sin(φ + δ)·sin(φ − i)/(sin(β − δ)·sin(β + i)))',
      Math.sqrt(Math.sin(v.φ + δ) * Math.sin(v.φ - v.i) / (Math.sin(β - δ) * Math.sin(β + v.i))));
    paso('Coulomb', fuente, 'Ka = sin(β + φ)²/(sin(β)²·sin(β − δ)·(1 + J)²)', r.Ka);
  }
  const { He, Ka } = v;
  v.Eg = paso('Tierra', fuente, 'Eg = γ·Ka·He²/2', gamma * Ka * He ** 2 / 2, fuerza);
  v.Eq = paso('Sobrecarga', fuente, 'Eq = Ka·q·He', Ka * q * He, fuerza);
  v.Ea = paso('Empuje activo', fuente, 'Ea = Eg + Eq', r.agua ? v.Eg + v.Eq : r.Ea ?? v.Eg + v.Eq, fuerza);
  v.zg = paso('Brazo de tierra', fuente, 'zg = He/3', He / 3, 'm');
  v.zq = paso('Brazo de sobrecarga', fuente, 'zq = He/2', He / 2, 'm');
  v.ang = vol ? v.i : Math.PI / 2 + δ - β;
  if (!vol) paso('Dirección del empuje', fuente, 'ang = π/2 + δ − β', v.ang, 'rad');
  const pesos = [];
  function bloque(nombre, fw, w, fx, x, fy, y) {
    if (!w) return;
    const k = pesos.length + 1;
    v['W' + k] = paso(nombre, 'Peso', 'W' + k + ' = ' + fw, w, fuerza);
    v['x' + k] = paso('Brazo horizontal ' + k, 'Centroide local', 'x' + k + ' = ' + fx, x, 'm');
    if (r.sismo || r.KAE || α) v['y' + k] = paso('Brazo vertical ' + k, 'Centroide local', 'y' + k + ' = ' + fy, y, 'm');
    pesos.push({ w, x, y, k, suelo: nombre.startsWith('Relleno') });
  }
  if (vol) {
    bloque('Zapata', 'gc·B·z', gc * B * z, 'B/2', B / 2, 'z/2', z / 2);
    bloque('Pantalla rectangular', 'gc·tc·h', gc * tc * h, 'p + tb − tc/2', p + tb - tc / 2, 'z + h/2', z + h / 2);
    bloque('Cartela', 'gc·(tb − tc)·h/2', gc * (tb - tc) * h / 2, 'p + 2·(tb − tc)/3', p + 2 * (tb - tc) / 3, 'z + h/3', z + h / 3);
    bloque('Relleno rectangular', 'γ·t·h', gamma * t * h, 'B − t/2', B - t / 2, 'z + h/2', z + h / 2);
    bloque('Relleno triangular', 'γ·t·subida/2', gamma * t * subida / 2, 'B − t/3', B - t / 3, 'H + subida/3', H + subida / 3);
  } else if (gav) {
    let base = 0;
    for (const [j, { ancho, alto, desfase = 0 }] of d.hiladas.entries()) {
      Object.assign(v, { ancho, alto, desfase, base });
      bloque('Hilada ' + (j + 1), 'gg·ancho·alto', r.gammaGavion * ancho * alto, 'desfase + ancho/2', desfase + ancho / 2, 'base + alto/2', base + alto / 2);
      base += alto;
    }
  } else {
    const { gm, atras } = v;
    if (atras) paso('Proyección posterior', 'Geometría', 'atras = B − frente − corona', atras, 'm');
    bloque('Triángulo frontal', 'gm·frente·H/2', gm * frente * H / 2, '2·frente/3', 2 * frente / 3, 'H/3', H / 3);
    bloque('Núcleo', 'gm·corona·H', gm * corona * H, 'frente + corona/2', frente + corona / 2, 'H/2', H / 2);
    bloque('Triángulo posterior', 'gm·atras·H/2', gm * atras * H / 2, 'frente + corona + atras/3', frente + corona + atras / 3, 'H/3', H / 3);
  }
  const ca = Math.cos(α), sa = Math.sin(α);
  if (pesos.length > 1) v.W = paso('Peso total', fuente, 'W = ' + pesos.map(a => 'W' + a.k).join(' + '), r.W ?? suma(pesos.map(a => a.w)), fuerza);
  else v.W = pesos[0].w;
  v.Mw = paso('Momento de los pesos', fuente, 'Mw = ' + pesos.map(({ k }) =>
    α ? `W${k}·(x${k}·cos(α) + y${k}·sin(α))` : `W${k}·x${k}`).join(' + '),
  suma(pesos.map(a => a.w * (a.x * ca + a.y * sa))), momento);
  return { v, pesos };
}

function sismo(paso, v, r, d, pesos) {
  const { kh, kv = 0, puntoSismo = 0.6 } = d;
  Object.assign(v, { kh, kv, puntoSismo, KAE: r.KAE });
  const { φ, δ, β, i, He } = v;
  const b = v.b = paso('Ángulo desde la vertical', mo, 'b = π/2 − β', Math.PI / 2 - β, 'rad');
  const θ = v.θ = paso('Ángulo sísmico', mo, 'θ = atan(kh/(1 − kv))', Math.atan(kh / (1 - kv)), 'rad');
  v.D = paso('Proyección', mo, 'D = cos(δ + b + θ)', Math.cos(δ + b + θ));
  v.Ψ = paso('Factor sísmico', mo, 'Ψ = (1 + √(sin(φ + δ)·sin(φ − θ − i)/(D·cos(i − b))))²',
    (1 + Math.sqrt(Math.sin(φ + δ) * Math.sin(φ - θ - i) / (v.D * Math.cos(i - b)))) ** 2);
  paso('Mononobe-Okabe', mo, 'KAE = cos(φ − θ − b)²/(Ψ·cos(θ)·cos(b)²·D)', r.KAE);
  v.E = paso('Incremento sísmico', 'EST-017 p. 13', 'E = máx(0; γ·He²·((1 − kv)·KAE − Ka)/2) + máx(0; (KAE − Ka)·q·He)', r.dEae, fuerza);
  v.zs = paso('Brazo del incremento', 'COR-024 p. 8', 'zs = puntoSismo·He', puntoSismo * He, 'm');
  const masas = pesos.filter(a => !a.suelo || d.inerciaRelleno !== false);
  v.Fi = paso('Inercia horizontal', 'EST-017 p. 13', 'Fi = kh·(' + masas.map(a => 'W' + a.k).join(' + ') + ')',
    kh * suma(masas.map(a => a.w)), fuerza);
  v.Mi = paso('Momento de inercia sísmica', 'EST-017 p. 13', 'Mi = kh·(' + masas.map(({ k }) =>
    v.α ? `W${k}·(y${k}·cos(α) − x${k}·sin(α))` : `W${k}·y${k}`).join(' + ') + ')',
  kh * suma(masas.map(a => a.w * (a.y * Math.cos(v.α) - a.x * Math.sin(v.α)))), momento);
}

function presiones(paso, v, max, min, nombres = ['σmax', 'σmin']) {
  const parcial = Math.abs(v.e) > v.B / 6;
  if (parcial) {
    v.L = paso('Contacto parcial', fuente, 'L = 3·(B/2 − |e|)', 3 * (v.B / 2 - Math.abs(v.e)), 'm');
    paso('Presión máxima', fuente, nombres[0] + ' = 2·N/L', max, 'kPa');
    paso('Borde despegado', fuente, nombres[1] + ' = máx(0; N/B·(1 − 6·|e|/B))', min, 'kPa');
  } else {
    paso('Presión máxima', fuente, nombres[0] + ' = N/B·(1 + 6·|e|/B)', max, 'kPa');
    paso('Presión mínima', fuente, nombres[1] + ' = N/B·(1 − 6·|e|/B)', min, 'kPa');
  }
}

const hipotesis = 'Hipótesis de cálculo', efectivo = 'NHI-06-089 p. 10-14';
function pasosAgua(paso, v, d, r) {
  const { a, E1, E2, E3, P } = empujeEfectivo(d, r.Ka, r.Hv);
  const { nivelAgua: hw, gammaSat: gs = d.gamma } = d;
  Object.assign(v, { hw, gs, gw: GW, a, E1, E2, E3, ...r.agua });
  paso('Altura seca', 'Geometría', 'a = He − hw', a, 'm');
  paso('Tierra sobre el agua', efectivo, 'E1 = Ka·γ·a²/2', E1, fuerza);
  paso('Presión uniforme bajo el nivel', efectivo, 'E2 = Ka·γ·a·hw', E2, fuerza);
  paso('Suelo sumergido', efectivo, 'E3 = Ka·(gs − gw)·hw²/2', E3, fuerza);
  v.Ea = paso('Empuje efectivo total', efectivo, 'Ea = E1 + E2 + E3 + Eq', r.Ea, fuerza);
  v.P = paso('Primer momento efectivo', efectivo, 'P = E1·(hw + a/3) + E2·hw/2 + E3·hw/3 + Eq·zq', P + v.Eq * v.zq, momento);
  paso('Empuje del agua', 'NHI-06-089 p. 10-40', 'Ew = gw·hw²/2', v.Ew, fuerza);
  paso('Subpresión', hipotesis, 'U = gw·hw·B/2', v.U, fuerza);
  v.Ws = paso('Peso adicional', hipotesis, 'Ws = (gs − γ)·t·máx(0; hw − z)', (gs - v.γ) * v.t * Math.max(0, hw - v.z), fuerza);
  paso('Peso del relleno', hipotesis, 'Wr = γ·t·(h + subida/2) + Ws', r.Wrelleno, fuerza);
  v.Wt = paso('Peso con saturación', hipotesis, 'Wt = W + Ws', v.W + v.Ws, fuerza);
  v.Mt = paso('Momento con saturación', hipotesis, 'Mt = Mw + Ws·(B − t/2)', v.Mw + v.Ws * (v.B - v.t / 2), momento);
}

function pasosDentellon(paso, v, d, r, sis, agua) {
  const { phiFundacion = d.phi, gammaFundacion: gf = d.gamma, coberturaFrente: hc = 0,
    dentellonProfundidad: D, fraccionPasivo = 1, fraccionPasivoSismo = .67 } = d;
  Object.assign(v, { gf, hc, D, f: phiFundacion * RAD, Kp: r.dentellon.Kp, Kf: r.dentellon.Ka,
    fr: sis ? fraccionPasivoSismo : fraccionPasivo });
  paso('Rankine pasivo', 'NHI-06-089 p. 10-12', 'Kp = tan(π/4 + f/2)²', v.Kp);
  paso('Rankine activo de fundación', mo, 'Kf = tan(π/4 − f/2)²', v.Kf);
  v.g = agua ? paso('Peso efectivo de fundación', efectivo, 'g = gf − gw', gf - GW, 'kN/m³') : gf;
  v.sv = paso('Tensión vertical efectiva', efectivo, agua ? 'sv = q + γ·a + (gs − gw)·hw' : 'sv = q + γ·He',
    v.q + (agua ? v.γ * v.a + (v.gs - GW) * v.hw : v.γ * v.He), 'kPa');
  paso('Pasivo movilizado', sis ? hipotesis : 'NHI-06-089 p. 10-43', 'Pp = fr·Kp·g·(hc·D + D²/2)', v.Pp, fuerza);
  paso('Activo en el dentellón', hipotesis, 'Pad = Kf·(sv·D + g·D²/2)', v.Pad, fuerza);
}

function pasosEquilibrio(paso, v, caso, { sis, vol, junta, agua, activo }) {
  const { Ea, Eg, Eq, zg, zq, ang, W } = v;
  const E = Ea + (sis ? v.E : 0);
  const empuje = sis ? '(Ea + E)' : 'Ea';
  const sumar = activo && caso.Pad != null;
  v.V = paso('Suma vertical', agua ? hipotesis : fuente, agua ? 'V = Wt + Ea·sin(ang) − U' : `V = W + ${empuje}·sin(ang)`,
    (agua ? v.Wt : W) + E * Math.sin(ang) - (agua ? v.U : 0), fuerza);
  v.Hh = paso('Suma horizontal', caso.Pad != null && !sumar ? hipotesis : sumar ? 'NHI-11-032 p. 11-29' : agua ? efectivo : fuente,
    `Hh = ${empuje}·cos(ang)${sis ? ' + Fi' : ''}${agua ? ' + Ew' : ''}${sumar ? ' + Pad' : ''}`,
    E * Math.cos(ang) + (sis ? v.Fi : 0) + (agua ? v.Ew : 0) + (sumar ? caso.Pad : 0), fuerza);
  paso(junta ? 'Normal a la junta' : 'Normal a la base', fuente, 'N = V·cos(α) + Hh·sin(α)', caso.N, fuerza);
  if (junta) paso('Tangencial', fuente, 'T = Hh·cos(α) − V·sin(α)', caso.T, fuerza);
  const cargas = sis ? 'Eg·zg + Eq·zq + E·zs' : 'Eg·zg + Eq·zq';
  if (!agua) v.P = paso('Primer momento del empuje', fuente, 'P = ' + cargas, Eg * zg + Eq * zq + (sis ? v.E * v.zs : 0), momento);
  paso('Momento estabilizante', agua ? hipotesis : fuente, agua ? 'Mr = Mt + Ea·sin(ang)·B' : vol ? `Mr = Mw + ${empuje}·sin(ang)·B` :
    `Mr = Mw + sin(ang)·(${empuje}·B·cos(α) − P/tan(β))`, caso.Mr, momento);
  paso('Momento de vuelco', agua ? hipotesis : fuente, agua ? 'Mv = cos(ang)·P + Ew·hw/3 + U·2·B/3' : (vol ? 'Mv = cos(ang)·P' :
    `Mv = cos(ang)·(P − ${empuje}·B·sin(α))`) + (sis ? ' + Mi' : ''), caso.Mv, momento);
  paso('Excentricidad', caso.Pp != null ? 'NHI-06-089 p. 10-39' : fuente, 'e = B/2 − (Mr − Mv)/N', caso.e, 'm');
}

function desarrolloMuro(d, r) {
  const filas = [];
  const { v: base, pesos } = cargasMuro(filas, d, r, r.agua ? 'Drenado' : 'Estático');
  const { B } = base;
  const vol = r.talon != null;
  for (const caso of [r.drenado, r.estatico, r.sismo]) {
    if (!caso) continue;
    const sis = caso === r.sismo;
    const v = { ...base }, agua = r.agua && caso === r.estatico;
    const paso = grupoPasos(filas, sis ? 'Sismo' : caso === r.drenado ? 'Drenado' : 'Estático', v);
    if (agua) pasosAgua(paso, v, d, r);
    if (sis) sismo(paso, v, r, d, pesos);
    Object.assign(v, caso, { mu: d.mu });
    if (r.dentellon) pasosDentellon(paso, v, d, r, sis, agua);
    pasosEquilibrio(paso, v, caso, { sis, vol, agua, activo: d.activoDentellon !== false });
    paso('Vuelco', fuente, 'FSv = Mr/Mv', caso.FSv);
    paso('Deslizamiento', r.dentellon ? 'NHI-06-089 p. 10-43' : fuente, r.dentellon ? 'FSd = (mu·N + Pp)/Hh' : vol ? 'FSd = mu·N/Hh' : 'FSd = (mu·N + V·sin(α))/(Hh·cos(α))', caso.FSd);
    paso('Excentricidad relativa', 'Proyecto', 'er = |e|/B', Math.abs(caso.e) / B);
    presiones(paso, v, caso.sigmaMax, caso.sigmaMin);
  }
  for (const j of r.juntas ?? []) {
    const superiores = d.hiladas.slice(j.hilada - 1);
    const { ancho: B, desfase = 0 } = superiores[0];
    const hiladas = superiores.map(a => ({ ...a, desfase: (a.desfase ?? 0) - desfase }));
    const bloque = pesos.slice(j.hilada - 1);
    const W = suma(bloque.map(a => a.w));
    const base = suma(d.hiladas.slice(0, j.hilada - 1).map(a => a.alto));
    const local = { ...d, hiladas, kh: 0, B };
    const eq = equilibrioBloque(local, { B, W, h: suma(hiladas.map(a => a.alto)),
      xTop: hiladas.at(-1).ancho + hiladas.at(-1).desfase,
      Xg: suma(bloque.map(a => a.w * (a.x - desfase))) / W,
      Yg: suma(bloque.map(a => a.w * (a.y - base))) / W }, d.alfa ?? 6);
    const grupo = 'Junta bajo la hilada ' + j.hilada + ' · estático · numeración local desde la junta';
    const { v: datos } = cargasMuro(filas, local, { ...eq, gammaGavion: r.gammaGavion }, grupo);
    Object.assign(datos, eq.estatico, { Pu: d.Pu ?? 8.6 });
    const paso = grupoPasos(filas, grupo, datos);
    pasosEquilibrio(paso, datos, { ...eq.estatico, ...j }, { junta: true });
    const cita = 'MAN-4 p. 7–10 y 24';
    datos.X = paso('Longitud de reparto', cita, 'X = (B/2 − e)/0.4', (B / 2 - j.e) / 0.4, 'm');
    paso('Presión normal', cita, 'σmax = N/(0.8·X)', j.sigmaMax, 'kPa');
    paso('Normal admisible', cita, 'σadm = (50·gg/9.80665 − 30)·9.80665', j.sigmaAdm, 'kPa');
    paso('Cortante', cita, 'τmax = T/B', j.tauMax, 'kPa');
    paso('Cortante admisible', cita, 'τadm = N/B·tan((25·gg/9.80665 − 10)·π/180) + 10·(0.03·Pu − 0.05)·9.80665', j.tauAdm, 'kPa');
  }
  return desarrollo(filas, d);
}

module.exports = { pasosAgua, sismo, cargasMuro, presiones, desarrolloMuro };
