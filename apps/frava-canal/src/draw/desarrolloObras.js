const { num: numeroVisible } = require('./numero');
const {grupoPasos, desarrolloCanalHtml, normal, geometriaPasos, energia, bordo} = require('./desarrolloHidraulico');
const {G} = require('../calc/canal');
const {TIPOS_PERDIDA} = require('../calc/transiciones');

function desarrolloTomaCanal(r) {
  const pasos = [], e = r.entrada;
  for (const [canal, y, nombre] of [[e.principal, r.y1, 'Principal'], [e.lateral, r.y2, 'Lateral']]) {
    normal(pasos, canal, y, nombre);
    bordo(pasos, canal.Q, y, nombre + ' · bordo libre');
  }
  const v = {...r, ...e, Q: e.lateral.Q, fondo: e.principal.fondo, g: G};
  let p = grupoPasos(pasos, 'Selección del tubo', v);
  p('Área mínima', 'Am = Q/1.07', r.areaRequerida, 'm²');
  p('Diámetro mínimo', 'Dm = √(4·Am/π)', r.Dcalc, 'm');
  for (const c of r.candidatos) {
    v.Di = c.D;
    p(c.pulgadas + (c.cumple ? '″ · adoptado' : '″ · supera 1.07 m/s'), 'vi = 4·Q/(π·Di²)', c.v, 'm/s');
  }
  p('Diámetro comercial y Sme según 10.9', 'D = pulgadas·0.0254', r.D, 'm');
  p('Área comercial', 'A = π·D²/4', r.area, 'm²');
  p('Velocidad', 'v = Q/A', r.v, 'm/s');
  p('Carga cinética', 'hv = v²/(2·g)', r.hv, 'm');
  p('Pérdida total', 'dh = (1 + Ke + 124.579·nTubo²·L/D^1.333)·hv', r.dh, 'm');
  if (r.dhEc10_6 != null) p('Villón 10.6', 'dh6 = (1.5 + 0.028·L/D^1.333)·hv', r.dhEc10_6, 'm');
  p('Sme según 10.10 · velocidad', 'S10 = 1.78·hv + 0.0762', r.sumergencias.ec10_10, 'm');
  p = grupoPasos(pasos, 'Caja y cotas · Sme según ' + (e.criterioSme === 'ec10_9' ? '10.9' : '10.10'), v);
  p('Ancho', 'B = D + 0.305', r.B, 'm');
  p('Carga', 'h = (Q/(1.84·B))^(2/3)', r.h, 'm');
  for (const [k, f] of Object.entries({
         SLAC: 'fondo + y1',
         cotaA: 'SLAC − h',
         cotaB: 'SLAC − Sme − D',
         cotaB2: 'cotaB + D',
         cotaC: 'cotaB − 0.1016',
         SLAL: 'SLAC − dh',
         cotaD: 'SLAL − Sms − D',
         cotaE: 'SLAL − y2',
         LHinds: '(T2 − D)/(2·tan(22.5·π/180))',
         Lsalida: 'máx(LHinds; 1.525)'
       })) {
    p(({LHinds: 'Longitud de Hinds', Lsalida: 'Longitud de salida', cotaB2: 'Cota B′'})[k] ?? k.replace('cota', 'Cota '),
      k + ' = ' + f, r[k], 'm');
  }
  p('Pendiente de salida', 'S = |y2 − Sms − D|/Lsalida', r.pendiente, 'm/m');
  p('Muro de caja', 'H1 = Sme + D + 0.1016 + BL1', r.muros[0].altura, 'm');
  p('Muro de salida', 'H2 = y2 + BL2', r.muros[1].altura, 'm');
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloPuenteCanal(r) {
  const pasos = [], e = r.entrada;
  const canal = {...e, b: e.b_canal, z: e.Z};
  const {K_contraccion: Ke, K_expansion: Ks} = TIPOS_PERDIDA[e.tipoPerdida];
  const v = {...e, ...r, g: G, Ke, Ks, L: e.L_conducto, nc: e.n_conducto};
  for (const s of [...r.secciones].reverse()) {
    const i = s.numero;
    const titulo = 'Sección ' + i + ' · y = ' + numeroVisible(s.y) + ' m';
    const estado = i === 4 ? normal(pasos, canal, s.y, 'Sección 4') :
                             geometriaPasos(pasos, titulo, i === 1 ? canal : {Q: e.Q, b: r.b, z: 0}, s.y);
    energia(estado, {...s, V: s.v});
    Object.assign(v, {['V' + i]: s.v, ['R' + i]: s.R, ['E' + i]: s.E, x: s.x});
    if (i === 4) {
      const p = grupoPasos(pasos, 'Conducto y transiciones', v);
      p('Ancho crítico', 'bc = √(27·Q²/(8·g·E4³))', r.bCritico, 'm');
      if (e.b == null) p('Ancho adoptado', 'b = (⌈bc·20⌉ + 2)/20', r.b, 'm');
      p('Longitud por transición', 'Lt = (T1 − b)/(2·tan(22.5·π/180))', r.Lt, 'm');
    }
    const p = grupoPasos(pasos, 'Balance · sección ' + i, v);
    if (i > 2) p('Abscisa', i === 3 ? 'x = Lt + L' : 'x = 2·Lt + L', s.x, 'm');
    p('Cota de fondo', 'Z' + i + ' = cota1 − S·x', s.fondo, 'm');
    p('Nivel de agua', 'NA' + i + ' = Z' + i + ' + y' + i, s.fondo + s.y, 'm');
    if (i === 3) p('Comprobación de y3', 'Ec3 = E4 + Ks·(V3² − V4²)/(2·g) − S·Lt', s.E, 'm');
    if (i === 2) p('Comprobación de y2', 'Ec2 = E3 + L·((nc·(V2 + V3)/2/((R2 + R3)/2)^(2/3))² − S)', s.E, 'm');
    if (i === 1) p('Comprobación de y1', 'Ec1 = E2 + Ke·(V2² − V1²)/(2·g) − S·Lt', s.E, 'm');
  }
  bordo(pasos, e.Q, r.yn, 'Canal · bordo libre');
  if (e.BL == null) bordo(pasos, e.Q, r.muros[0].tirante);
  const p = grupoPasos(pasos, 'Muros y remanso', v);
  p('Pared del conducto', 'Hc = máx(y2; y3) + BL', r.muros[0].altura, 'm');
  p('Muros de transición', 'Ht = y1 + BL', r.muros[1].altura, 'm');
  p('Remanso', 'dy = y1 − yn', r.remanso, 'm');
  p('Límite', 'lim = 0.1·BLcanal', 0.1 * r.BLcanal, 'm');
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloDesarenador(r, metodo) {
  const pasos = [], e = r.entrada, c = r.caidas;
  const v = {
    ...e,
    ...r,
    ...r.vertedero,
    g: G,
    wa: c.arkhangelski * 100,
    k: r.coeficientes.find(x => x.nombre === 'k de Owens')?.valor
  };
  let p = grupoPasos(pasos, 'Sedimentación · d en mm', v);
  if (e.v == null) p('Camp · a para d = ' + e.d, 'v = a·√d/100', r.v, 'm/s');
  p('Diámetro en metros', 'dm = d/1000', e.d / 1000, 'm');
  p('Tabla 6.3 de Arkhangelski · d = ' + e.d + ' mm', 'wA = wa/100', c.arkhangelski, 'm/s');
  if (c.owens != null)
    p('Owens · tabla 6.4 · ' + e.grano + ', d = ' + e.d + ' mm', 'wO = k·√(dm·(rhoS − 1))', c.owens, 'm/s');
  p('Scotti–Foglieni', 'wS = 3.8·√dm + 8.3·dm', c.scottiFoglieni, 'm/s');
  if (r.caida !== 'arkhangelski')
    p('Promedio disponible', c.owens == null ? 'w = (wA + wS)/2' : 'w = (wA + wO + wS)/3', r.w, 'm/s');
  p = grupoPasos(pasos, 'Cámara · Villón', v);
  p('Ancho', 'b = Q/(h·v)', r.b, 'm');
  p('Tiempo', 't = h/w', r.t, 's');
  p('Volumen', 'V = Q·t', r.V, 'm³');
  p('Bestelli', 'α = 0.132/√h', r.alfaBestelli);
  p('Turbulencia · Levin', 'wl = α·v', r.wLevin, 'm/s');
  p('Turbulencia · Eghiazaroff', 'we = v/(5.7 + 2.3·h)', r.wEghiazaroff, 'm/s');
  p('Simple', 'Ls = h·v/w', r.longitudes.simple, 'm');
  p('Levin', 'Ll = h·v/(w − wl)', r.longitudes.levin, 'm');
  p('Eghiazaroff', 'Le = h·v/(w − we)', r.longitudes.eghiazaroff, 'm');
  p('Tabla K · v = ' + numeroVisible(r.v) + ' m/s (límites 0.20 y 0.50)', 'Lk = K·Ls', r.longitudes.K, 'm');
  p((e.metodo ? 'Seleccionada' : 'Máxima') + ' · ' + metodo,
    'L = ⌈' + ({simple: 'Ls', levin: 'Ll', eghiazaroff: 'Le', K: 'Lk'})[r.adoptado] + '·10⌉/10', r.L, 'm', undefined,
    f => Math.ceil(f(r.longitudes[r.adoptado]) * 10) / 10);
  p('Capacidad', 'Vc = b·h·L', r.capacidad, 'm³');
  normal(pasos, e.llegada, r.yLlegada);
  p = grupoPasos(pasos, 'Transición y vertedero', v);
  p('Hinds', 'Lt = |b − T2|/(2·tan(22.5·π/180))', r.Lt, 'm');
  p('Arco', 'Lv = Q/(C·carga^1.5)', v.Lv, 'm');
  p('Ángulo hallado', 'x = alfa·π/180', v.alfa * Math.PI / 180, 'rad');
  p('Relación arco/ancho', 'u = Lv/b', v.Lv / r.b);
  p('Comprobación de α · Lv/b', 'f = x/(2·sin(x/2)²)', v.Lv / r.b);
  p('Radio', 'R = Lv/x', v.R, 'm');
  p('Proyección longitudinal', 'L1 = R·sin(x)', v.L1, 'm');
  p('Longitud media', 'Lm = (Lv + L1)/2', v.Lmedia, 'm');
  p('Longitud total', 'LT = Lt + L + Lm', r.LT, 'm');
  p('Caída del fondo', 'ΔZ = S·(LT − Lt)', r.deltaZ, 'm');
  p('Profundidad frente a compuerta', 'H = h + ΔZ', r.H, 'm');
  p('Altura de cresta', 'hc = H − carga', r.hc, 'm');
  p = grupoPasos(pasos, 'Lavado y compuerta', v);
  p('Caudal de lavado', 'Ql = Q + V/tLavado', r.Qlavado, 'm³/s');
  p('Comprobación del lado necesario', 'Qo = 0.60·ladoNecesario²·√(2·g·(H − ladoNecesario/2))', r.Qlavado, 'm³/s');
  p('Lado comercial', 'l = ⌈ladoNecesario·20⌉/20', r.l, 'm', undefined, f => Math.ceil(f(r.ladoNecesario) * 20) / 20);
  p('Carga al centro', 'hl = H − l/2', r.cargaLavado, 'm');
  p('Velocidad', 'vs = Ql/l²', r.vs, 'm/s');
  bordo(pasos, r.Q, r.H);
  grupoPasos(pasos, 'Muro de la cámara', v)('Altura de muro', 'Hm = H + BL', r.alturaMuro, 'm');
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = {
  desarrolloTomaCanal,
  desarrolloPuenteCanal,
  desarrolloDesarenador
};
