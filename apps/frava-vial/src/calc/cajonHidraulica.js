const { G, tiranteNormal } = require('../../../frava-canal/src/calc/canal');
const { propiedades } = require('../../../frava-canal/src/calc/secciones');
const { bisecar } = require('../../../frava-agua/src/calc/colector');
const { positivo } = require('../../../frava-agua/src/calc/tanque');

const fuente = 'HDS-5, 3.ª ed., Tabla A.1 (forma, K, M, c, Y) y Tabla C.2 (ke)';
const ENTRADAS_CAJON = {
  '8-1': { nombre: 'Aleros de 30° a 75°', forma: 1, K: 0.026, M: 1, c: 0.0347, Y: 0.81, ke: 0.4, fuente },
  '8-2': { nombre: 'Muro de cabeza a 90° o aleros de 15°, bordes rectos', forma: 1, K: 0.061, M: 0.75, c: 0.0400, Y: 0.80, ke: 0.5, fuente },
  '8-3': { nombre: 'Aleros de 0° (prolongación de las paredes)', forma: 1, K: 0.061, M: 0.75, c: 0.0423, Y: 0.82, ke: 0.7, fuente },
  '9-1': { nombre: 'Aleros de 45°, bisel superior d = 0.043D', forma: 2, K: 0.510, M: 0.667, c: 0.0309, Y: 0.80, ke: 0.2, fuente },
  '10-2': { nombre: 'Muro de cabeza a 90°, biseles de 45°', forma: 2, K: 0.495, M: 0.667, c: 0.0314, Y: 0.82, ke: 0.2, fuente },
  '10-3': { nombre: 'Muro de cabeza a 90°, biseles de 33.7°', forma: 2, K: 0.486, M: 0.667, c: 0.0252, Y: 0.865, ke: 0.2, fuente },
};

// HDS-5 §3.3.4. Paso estándar aguas arriba en 200 tramos (tarea 089).
// El perfil puede empezar en el crítico y se limita al techo en cada paso.
function cargaRemanso(q, { B, D, S, L, n, TW }, ke, yc) {
  const pasos = 200;
  const dx = L / pasos;
  const estado = (y) => {
    const { A, R } = propiedades('rectangular', { b: B }, y);
    const V = q / A;
    return { E: y + V ** 2 / (2 * G), Sf: (n * V) ** 2 / R ** (4 / 3) };
  };
  let y = Math.min(D, Math.max(TW, yc));
  for (let i = 0; i < pasos; i++) {
    const abajo = estado(y);
    const balance = (tirante) => {
      const arriba = estado(tirante);
      return arriba.E - abajo.E + dx * (S - (arriba.Sf + abajo.Sf) / 2);
    };
    if (balance(yc) > 0) return null;
    y = yc >= D || balance(D) <= 0 ? D : bisecar(balance, 0, yc, D);
  }
  return y + (1 + ke) * (q / (B * y)) ** 2 / (2 * G);
}

function cargas(q, datos, tipo) {
  const { B, D, S, n, L, TW } = datos;
  const { forma, K, M, c, Y, ke } = tipo;
  const A = B * D;
  // HDS-5, Ap. A, Ec. A.1–A.3, Ku en SI y Ks para cajones.
  const Ku = 1.811;
  const Ks = -0.5;
  const x = Ku * q / (A * Math.sqrt(D));
  const yc = Math.cbrt((q / B) ** 2 / G);
  const dc = Math.min(yc, D);
  const Hc = 1.5 * yc;
  const libre = (u, energia) => K * u ** M + (forma === 1 ? energia / D + Ks * S : 0);
  const sumergida = (u) => c * u ** 2 + Y + Ks * S;
  let regimen, HWi;
  // Límites del intervalo de transición del Ap. A.
  if (x <= 3.5) {
    regimen = 'no sumergido';
    HWi = D * libre(x, Hc);
  } else if (x >= 4) {
    regimen = 'sumergido';
    HWi = D * sumergida(x);
  } else {
    regimen = 'transicion';
    const q35 = 3.5 * A * Math.sqrt(D) / Ku;
    const inicio = libre(3.5, 1.5 * Math.cbrt((q35 / B) ** 2 / G));
    HWi = D * (inicio + (sumergida(4) - inicio) * (x - 3.5) / (4 - 3.5));
  }

  // HDS-5, Ec. 3.5 y 3.6b en SI, perímetro cerrado.
  const R = A / (2 * (B + D));
  const H = (1 + ke + 19.63 * n ** 2 * L / R ** 1.33) * (q / A) ** 2 / (2 * G);
  const ho = Math.max(TW, (dc + D) / 2);
  let HWo = H + ho - L * S;
  let metodoSalida = 'aproximado';
  if (HWo < 0.75 * D) { // HDS-5, p. 3.24
    HWo = cargaRemanso(q, datos, ke, yc);
    metodoSalida = HWo === null ? 'supercritico' : 'remanso';
  }
  const control = HWo === null || HWi >= HWo ? 'entrada' : 'salida';
  const HW = control === 'entrada' ? HWi : HWo;
  return { x, regimen, dc, Hc, HWi, ke, H, ho, HWo, metodoSalida, control, HW };
}

function notasClima(fClima) {
  return fClima === 1 ? [] : [
    `Multiplicador climático fClima = ${fClima} aplicado al caudal (criterio del proyectista; no hay factor reglamentario). Referencia del método: HEC-17, 2.ª ed.`,
  ];
}

function calcularCajonHidraulica(datos) {
  // Valores iniciales de la tarea 089, n de DG 1.4 y Cr, kt de la Fig. 3.11.
  const { Q, B, D, L, S, TW, entrada, cotaEntrada, cotaCorona, longitudCorona, HWadm, vAdm,
    n = 0.012, nCeldas = 1, fClima = 1, Cr = 3, kt = 1 } = datos ?? {};
  const errores = [], avisos = [];
  for (const [campo, valor] of Object.entries({ Q, B, D, L, n })) {
    if (!positivo(valor)) errores.push(`${campo} debe ser positivo y finito.`);
  }
  if (![S, TW].every(v => Number.isFinite(v) && v >= 0)) errores.push('S y TW deben ser finitos y no negativos.');
  if (!Number.isFinite(cotaEntrada)) errores.push('Falta una cota de entrada válida.');
  if (!Number.isInteger(nCeldas) || nCeldas < 1 || nCeldas > 6) errores.push('Usa entre 1 y 6 celdas enteras.');
  if (!Number.isFinite(fClima) || fClima < 1) errores.push('fClima debe ser finito y ≥ 1.');
  if (typeof entrada !== 'string' || !Object.hasOwn(ENTRADAS_CAJON, entrada)) errores.push('Tipo de entrada desconocido.');
  if (cotaCorona != null && (!Number.isFinite(cotaCorona) || ![longitudCorona, Cr, kt].every(positivo) || kt > 1)) {
    errores.push('Revisa la cota de corona, longitud, Cr y factor de sumergencia (0 < kt ≤ 1).');
  }
  if (HWadm != null && !positivo(HWadm)) errores.push('HWadm debe ser positiva.');
  if (vAdm != null && !positivo(vAdm)) errores.push('vAdm debe ser positiva.');
  if (errores.length) return { ok: false, errores };

  const notas = notasClima(fClima);
  const Qd = Q * fClima;
  const qCelda = Qd / nCeldas;
  const barril = { B, D, L, S, TW, n };
  const evaluar = q => cargas(q, barril, ENTRADAS_CAJON[entrada]);
  const inicial = evaluar(qCelda);
  if (inicial.regimen === 'transicion') {
    notas.push('HDS-5, Ap. A. La interpolación lineal entre x = 3.5 y 4 aproxima la curva de transición trazada a mano.');
  }
  if (inicial.metodoSalida === 'aproximado' && inicial.HWo < 1.2 * D) {
    avisos.push('El barril puede ir parcialmente lleno. Conviene verificar con HY-8 (HDS-5, p. 3.24).');
  }

  // El contrato conserva los controles a Qd. HW y la descarga reflejan el reparto.
  let HW = inicial.HW;
  let sobrevertido = { hay: false, Qcajon: Qd, Qcorona: 0, HWr: 0 };
  if (cotaCorona != null) {
    notas.push('Confirme Cr en la Fig. 3.11 de HDS-5. El ejemplo DG 1.5 usa de 2.7 a 3.04 en grava.');
    if (cotaEntrada + HW > cotaCorona) {
      const Cd = 0.552 * kt * Cr; // HDS-5, Ec. 3.9 en SI
      const descarga = (qb) => Cd * longitudCorona *
        Math.max(0, cotaEntrada + evaluar(qb / nCeldas).HW - cotaCorona) ** 1.5;
      const Qcajon = bisecar(qb => qb + descarga(qb), Qd, 0, Qd);
      HW = evaluar(Qcajon / nCeldas).HW;
      const HWr = cotaEntrada + HW - cotaCorona;
      if (!(HWr > 0) || Math.abs(Qcajon + descarga(Qcajon) - Qd) > 1e-7 * Qd) {
        return { ok: false, errores: ['No hay un reparto consistente. Revise la corona y el nivel aguas abajo.'] };
      }
      sobrevertido = { hay: true, Qcajon, Qcorona: Qd - Qcajon, HWr };
      avisos.push('Hay sobrevertido por la corona.');
    }
  }

  // HDS-5, §3.1.6. Para pendiente nula se adopta la altura del barril.
  const qs = sobrevertido.Qcajon / nCeldas;
  const yn = S === 0 ? D : tiranteNormal({ Q: qs, S, n, b: B, seccion: 'rectangular', modo: 'fijo' });
  const ySalida = Math.min(D, inicial.control === 'entrada' ? yn : Math.max(TW, Math.cbrt((qs / B) ** 2 / G)));
  const vSalida = qs / (B * ySalida);
  const FrSalida = vSalida / Math.sqrt(G * ySalida);
  if (vAdm != null && vSalida > vAdm) avisos.push('Proteja la salida o instale un disipador según HEC-14 (FHWA-NHI-06-086).');
  if (HWadm != null && HW > HWadm) errores.push('La carga HW supera la máxima admisible HWadm.');
  const resultado = { Qd, qCelda, ...inicial, HW, cotaHW: cotaEntrada + HW, sobrevertido,
    yn, ySalida, vSalida, FrSalida, cumple: !errores.length, avisos, notas };
  if (Object.values(resultado).some(v => typeof v === 'number' && !Number.isFinite(v))) {
    return { ok: false, errores: ['Cálculo fuera del rango numérico.'] };
  }
  return { ok: true, errores, avisos, notas, resultado };
}

module.exports = { calcularCajonHidraulica, ENTRADAS_CAJON, notasClima };
