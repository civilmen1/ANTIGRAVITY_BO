const { desarrolloCanalHtml, grupoPasos, normal } = require('../../../frava-canal/src/draw/desarrolloHidraulico');
const { K2, NOMBRES_METODOS, indiceDesdeCensos, proyectar } = require('../calc/poblacion');
const { DIAMETROS_PVC } = require('../calc/tuberias');
const { G } = require('../../../frava-canal/src/calc/canal');

function desarrolloPoblacion(r) {
  const pasos = [], e = r.entrada, v = { ...e, ...e.censos, ...r, duracion: r.duracionIncendio };
  const p = grupoPasos(pasos, 'Proyección', v, r.citas.proyeccion);
  const indices = { aritmetico: '(P2/P1 − 1)·100/t1', geometrico: '((P2/P1)^(1/t1) − 1)·100',
    exponencial: 'ln(P2/P1)·100/t1' };
  if (Number.isFinite(e.i) && e.i === indiceDesdeCensos({ ...e.censos, n: v.t1, metodo: e.metodo })) {
    p('Índice censal', 'i = ' + indices[e.metodo], e.i, '%', r.citas.indice);
  }
  const formulas = { aritmetico: 'Po·(1 + i·t/100)', geometrico: 'Po·(1 + i/100)^t',
    exponencial: 'Po·exp(i·t/100)', logistica: 'L/(1 + m·exp(a·t))' };
  for (const [id, puntos] of Object.entries({ ...r.curva, [e.metodo]: r.curvaElegida ?? r.curva[e.metodo] })) {
    if (id === 'logistica') {
      const c = id === e.metodo ? r.proyeccion : proyectar({ ...e, metodo: id });
      p('Saturación', 'L = (2·Po·P1·P2 − P1²·(Po + P2))/(Po·P2 − P1²)', c.L, 'hab');
      p('Parámetro inicial', 'm = (L − Po)/Po', c.m);
      p('Tasa logística', 'a = ln(Po·(L − P1)/(P1·(L − Po)))/t1', c.a, 'año⁻¹');
    }
    p(NOMBRES_METODOS[id] + (id === e.metodo ? ' · elegido' : ''), 'Pf = ' + formulas[id], puntos.at(-1).Pf, 'hab');
  }
  v.Pf = r.Pf;
  const q = grupoPasos(pasos, 'Demanda con la población elegida sin redondear', v);
  q('Dotación futura', 'Df = Do·(1 + d/100)^t', r.Df, 'L/hab·d', r.citas.dotacionFutura);
  q('Media diaria', 'Qmd = Pf·Df/86400', r.Qmd, 'L/s', r.citas.Qmd);
  const j = K2.findIndex(k => r.Pf <= k.hasta);
  if (r.k2Interpolado && Number.isFinite(K2[j].hasta)) {
    Object.assign(v, { inferior: K2[j - 1]?.hasta ?? 0, superior: K2[j].hasta, ka: r.rangoK2[0], kb: r.rangoK2[1] });
    q('Interpolación', 'k2 = ka + (kb − ka)·(Pf − inferior)/(superior − inferior)', r.k2, '', r.citas.Qmaxh);
  }
  q('Máxima diaria', 'Qmaxd = k1·Qmd', r.Qmaxd, 'L/s', r.citas.Qmaxd);
  q('Máxima horaria', 'Qmaxh = k2·Qmaxd', r.Qmaxh, 'L/s', r.citas.Qmaxh);
  if (r.consideraIncendio) {
    q('Incendio según densidad', 'Vi = 3.6·Qi·duracion', r.Vi, 'm³', r.citas.volumenIncendio);
    q('Diseño de red', 'Qr = máx(Qmaxh; Qmaxd + Qi)', r.componentes[3].caudal, 'L/s', r.citas.red);
    q('Comprobación adicional', 'Qa = Qmaxh + Qi', r.componentes[4].caudal, 'L/s');
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloCaptacion(r) {
  const pasos = [], v = { ...r.entrada, ...r, Qf: r.entrada.QmaxFuente, dp: r.entrada.dPantalla, dc: r.entrada.dCriba,
    Cs: r.entrada.cSol, ts: r.entrada.tSol, ρs: r.entrada.rhoSol };
  const p = grupoPasos(pasos, 'Salida y canastilla', v);
  p('Diámetro', 'B = Dc/1000', r.B, 'm');
  p('Sección', 'Ac = π·B²/4', r.Ac, 'm²');
  p('Velocidad', 'v = Qdis/1000/Ac', r.v, 'm/s');
  p('Carga', 'H = máx(0.30; 1.56·v²/(2·9.81))', r.H, 'm');
  p('Altura necesaria', 'Ht = A + B + H + D + E', r.Ht, 'm');
  p('Altura adoptada', 'Ha = ⌈20·Ht⌉/20', r.alturaTotal, 'm');
  p('Longitud', 'Lc = ⌊6·B·20⌋/20', r.Lcan, 'm');
  p('Orificio de criba', 'Ao = π·dc²/4', Math.PI * v.dCriba ** 2 / 4, 'mm²');
  p('Orificios', 'N = ⌈2·π·Dc²/(4·Ao)⌉', r.orificios, '', undefined, f => Math.ceil(2 * Math.PI * f(v.Dc) ** 2 / (4 * f(v.Ao))));
  p('Área abierta', 'At = N·Ao/10^6', r.areaCriba, 'm²');
  if (r.pantalla) {
    const q = grupoPasos(pasos, 'Pantalla', v);
    q('Área necesaria', 'Af = Qf/1000/(0.8·0.60)', r.pantalla.A, 'm²');
    q('Orificios con reserva', 'n = ⌈Af/(π·(dp/1000)²/4)⌉ + 1', r.pantalla.n);
    q('Ancho', 'b = dp/1000·(12 + n + 3·(n − 1))', r.pantalla.b, 'm');
    q('Lado adoptado', 'l = ⌈20·máx(0.60; b)⌉/20', r.lado, 'm');
  }
  if (r.rebose) {
    const { p: q } = normal(pasos, { seccion: 'circular', D: r.Drebose / 1000, S: v.Srebose / 100, n: v.nRebose },
      r.rebose.y, 'Rebose para ' + v.QmaxFuente + ' L/s');
    q('Llenado', 'hD = y/D', r.rebose.yD);
  }
  if (r.Vs != null) grupoPasos(pasos, 'Sedimentos', v)('Sólidos', 'Vs = Cs·ts·86400·Qdis/1000/ρs', r.Vs, 'm³');
  return desarrolloCanalHtml(pasos, r.entrada);
}

function desarrolloObraAgua(r) {
  if (r.obra === 'camarasPurga') return require('./purga').desarrolloPurga(r);
  const pasos = [], e = r.entrada, tanque = r.obra === 'tanque';
  const v = { ...e, ...r, Q: e.Qmaxd ?? e.Q, g: G, Cd: r.tuberias.Cd, h: e.cargaRebose, T: e.tiempoLimpieza, ti: e.duracionIncendio, tr: e.horasReserva, Zf: e.cotaFondo, Zn: e.nivelFreatico };
  const p = grupoPasos(pasos, 'Capacidad y geometría', v);
  if (tanque) {
    if (r.deAduccion?.includes('cotaFondo')) {
      v.Zllegada = r.llegada;
      p('Cota del fondo', 'Zf = Zllegada − H', e.cotaFondo, 'm', r.citas.ubicacion);
    }
    p('Regulación', 'Vr = C/100·Qmaxd·86.4·t', r.Vr, 'm³');
    if (e.incendio) p('Incendio', 'Vi = 3.6·Qi·ti', r.Vi, 'm³');
    p('Reserva', 'Vre = 3.6·Qmaxd·tr', r.Vre, 'm³');
    p('Capacidad gobernante', 'V = máx(Vr; Vi; Vre)', r.volumen, 'm³');
    p('Por unidad', 'Vu = V/unidades', r.volumenUnidad, 'm³');
    p('Superficie', 'S = Vu/H', r.S, 'm²');
    if (r.D) p('Diámetro', 'D = √(4·S/π)', r.D, 'm');
    else {
      p('Ancho', 'B = √(S/relacion)', r.B, 'm');
      p('Longitud', 'L = B·relacion', r.L, 'm');
    }
    p('Muros', 'Ht = H + revancha', r.alturaTotal, 'm');
    if (e.Dsalida != null) {
      v.Ds = e.Dsalida;
      p('Salida mínima', 'hm = máx(0.10; Ds/3)', r.tuberias.salida.alturaMin, 'm');
      p('Salida máxima', 'hM = máx(0.10; Ds/2)', r.tuberias.salida.alturaMax, 'm');
    }
    p('Entrada por unidad', 'Qe = Qmaxd/máx(1; unidades − 1)', r.tuberias.entrada.Q, 'L/s');
    if (r.separacionFreatica != null) p('Separación freática', 'Δz = Zf − Zn', r.separacionFreatica, 'm');
  } else {
    p('Retención', 'Vr = Q/1000·tiempo·60', r.volumenRetencion, 'm³');
    p('Superficie requerida', 'Sr = Vr/H', r.volumenRetencion / r.H, 'm²');
    if (r.B === Math.max(0.60, Math.sqrt(v.Sr / 3))) p('Ancho con mínimo', 'B = máx(0.60; √(Sr/3))', r.B, 'm');
    p('Longitud mínima y útil', 'L = máx(3·0.60; Sr/B)', r.L, 'm');
    p('Primera cámara · mínimo 1.20 m', 'L1 = L − L/3', r.L1, 'm');
    p('Segunda cámara · mínimo 0.60 m', 'L2 = L/3', r.L2, 'm');
    p('Superficie útil', 'S = B·L', r.S, 'm²');
    p('Volumen útil', 'V = S·H', r.volumen, 'm³');
    p('Muros', 'Ht = H + 0.20', r.alturaTotal, 'm');
    p('Carga de Francis', 'hf = (Q/1000/(1.84·B))^(2/3)', r.cargaFrancis, 'm', r.citas.carga);
    p('Cresta', 'z = H − hf', r.cotaCresta, 'm');
  }
  for (const [nombre, tubo, minimo] of [
    ['Rebose', r.tuberias.rebose, e.Dentrada ?? 0],
    ['Limpieza', r.tuberias.limpieza, e.Dsalida == null ? 0 : DIAMETROS_PVC.find(([, mm]) => mm / 1000 > e.Dsalida)?.[1] / 1000],
  ]) {
    const q = grupoPasos(pasos, nombre, { ...v, limite: minimo, comercial: tubo.D }, r.citas.tuberias);
    q('Área de paso', nombre === 'Rebose' ? 'A = Q·1000/(Cd·√(2·g·h))' : 'A = 2·S·√(H)·10^6/(Cd·T·3600·√(2·g))', tubo.area * 1e6, 'mm²');
    q('Diámetro hidráulico', 'Dh = √(4·A/π)/1000', Math.sqrt(4 * tubo.area / Math.PI), 'm');
    if (Number.isFinite(tubo.Dmin)) q('Mínimo', 'Dmin = máx(Dh; limite)', tubo.Dmin, 'm');
    if (tubo.D) q('PVC ≥ mínimo · ' + tubo.nominal + '″', 'Dmm = comercial·1000', tubo.D * 1000, 'mm');
  }
  return desarrolloCanalHtml(pasos, r.entrada);
}

module.exports = { desarrolloPoblacion, desarrolloCaptacion, desarrolloObraAgua };
