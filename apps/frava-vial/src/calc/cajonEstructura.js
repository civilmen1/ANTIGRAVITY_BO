const { positivo, enRango } = require('../../../frava-agua/src/calc/tanque');

const recubrimientos = { losaSuperior: 50, muros: 50, losaInferiorInterior: 60, losaInferiorExterior: 90 };
const defecto = { celdas: 1, gammaConcreto: 24, gammaSuelo: 18.83, phiSuelo: 30, k: null,
  fc: 28, fy: 420, compactado: true, rellenoGranular: true, heq: 0.61, gammaE: 1, qadm: null };
const nombres = { losaSuperior: 'Losa superior', losaInferior: 'Losa inferior',
  muroExterior: 'Muro exterior', muroInterior: 'Muro interior' };
const conversion = 10.19716; // kg/cm² por MPa, R1 p. 79
const Ec = fc => 15300 * Math.sqrt(fc * conversion) / conversion;

function validar(d) {
  const errores = [];
  function rango(nombre, x, min, max) {
    if (!enRango(x, min, max)) errores.push(`${nombre} debe estar entre ${min} y ${max}.`);
  }
  for (const k of ['luz', 'altura', 'gammaConcreto', 'gammaSuelo', 'qadm']) {
    if (k === 'qadm' && d[k] == null) continue;
    if (!positivo(d[k])) errores.push(`Se requiere un valor positivo para ${k}.`);
  }
  for (const k of ['espesorLosaSuperior', 'espesorLosaInferior', 'espesorMuro']) rango(k, d[k], 0.1, 1);
  for (const k of ['relleno', 'heq']) {
    if (!Number.isFinite(d[k]) || d[k] < 0) errores.push(`${k} debe ser finito y no negativo.`);
  }
  if (!Number.isInteger(d.celdas) || d.celdas < 1 || d.celdas > 6) errores.push('Use de 1 a 6 celdas enteras.');
  rango('phiSuelo', d.phiSuelo, 0, 50);
  rango('fc', d.fc, 17, 52);
  rango('fy', d.fy, 280, 520);
  if (d.k != null && (!positivo(d.k) || d.k >= 1)) errores.push('Se requiere 0 < k < 1.');
  if (![1, 0.75].includes(d.gammaE)) errores.push('gammaE debe ser 1 o 0.75.');
  for (const k of ['compactado', 'rellenoGranular']) {
    if (typeof d[k] !== 'boolean') errores.push(`Indique sí o no para ${k}.`);
  }
  for (const k of Object.keys(recubrimientos)) rango('Recubrimiento de ' + k, d.recubrimientos[k], 25, 150);
  return errores;
}

function cargasCajon(d) {
  const { luz, altura, espesorMuro, espesorLosaSuperior: ts, relleno, gammaSuelo: gs } = d;
  const Lc = luz + espesorMuro, Hc = altura + (ts + d.espesorLosaInferior) / 2;
  const Ltot = d.celdas * Lc, Bc = Ltot + espesorMuro;
  const Fe = Math.min(1 + 0.2 * relleno / Bc, d.compactado ? 1.15 : 1.4);
  const k = d.k ?? Math.tan((45 - d.phiSuelo / 2) * Math.PI / 180) ** 2;
  const pEHsup = k * gs * (relleno + ts / 2);
  // R1 pp. 14–15, R2 Ap. A y R3 Ec. [1]–[2]. Una o dos ruedas por franja.
  const IM = Math.max(0, 0.33 * (1 - 0.41 * relleno));
  const LLDF = d.rellenoGranular ? 1.15 : 1;
  const Es = 0.254 + LLDF * relleno, wp = 0.508 + LLDF * relleno;
  const juntas = relleno > 0.6 && wp >= 1.8;
  const Eperp = relleno <= 0.6 ? 2.438 + 0.12 * luz : juntas ? wp + 1.8 : wp;
  const qLLmax = 14.52 * 9.80665 * (juntas ? 1 : 0.5) / Eperp / Es * (1 + IM) * 1.2;
  return { Lc, Hc, Ltot, Bc, Fe, k, EV: Fe * gs * relleno, DCsup: ts * d.gammaConcreto,
    pEHsup, pEHinf: pEHsup + k * gs * Hc, pLS: k * gs * d.heq, IM, LLDF, Es, Eperp, qLLmax };
}

// Factorización de Cholesky de la rigidez restringida. Se reutiliza para todas las posiciones.
function factorizar(K) {
  const n = K.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let a = K[i][j];
      for (let k = 0; k < j; k++) a -= K[i][k] * K[j][k];
      K[i][j] = i === j ? Math.sqrt(a) : a / K[j][j];
    }
  }
  return u => {
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < i; j++) u[i] -= K[i][j] * u[j];
      u[i] /= K[i][i];
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let j = i + 1; j < n; j++) u[i] -= K[j][i] * u[j];
      u[i] /= K[i][i];
    }
  };
}

// Cargas nodales consistentes. Gauss de tres puntos integra exactamente q lineal × Hermite cúbico.
function nodales(L, tramos) {
  const f = [0, 0, 0, 0, 0, 0];
  for (const [a, b, qa, qb] of tramos) {
    for (const [z, peso] of [[-Math.sqrt(0.6), 5/9], [0, 8/9], [Math.sqrt(0.6), 5/9]]) {
      const t = (1 + z) / 2, r = (a + t * (b - a)) / L;
      const w = peso * (b - a) / 2 * (qa + t * (qb - qa));
      f[1] += w * (1 - r) ** 2 * (1 + 2 * r);
      f[2] += w * L * r * (1 - r) ** 2;
      f[4] += w * r ** 2 * (3 - 2 * r);
      f[5] -= w * L * r ** 2 * (1 - r);
    }
  }
  return f;
}

function marcoCajon(d, c) {
  const { Lc, Hc, Ltot } = c;
  const n = d.celdas + 1, E = Ec(d.fc) * 1000;
  const K = Array.from({ length: 6 * n }, () => new Float64Array(6 * n));
  const piezas = [];
  function agregar(grupo, i, j, t, columna, vertical) {
    const L = vertical ? Hc : Lc;
    const EI = E * t ** 3 / 12;
    const a = E * t / L, b = 12 * EI / L ** 3, p = 6 * EI / L ** 2, r = 2 * EI / L;
    const rigidez = [
      [a,0,0,-a,0,0], [0,b,p,0,-b,p], [0,p,2*r,0,-p,r],
      [-a,0,0,a,0,0], [0,-b,-p,0,b,-p], [0,p,r,0,-p,2*r],
    ];
    // En un muro, los ejes locales son +Y y −X. Los giros conservan el signo.
    const grados = [i, j].flatMap(m => vertical ? [3*m+1, 3*m, 3*m+2] : [3*m, 3*m+1, 3*m+2]);
    const signos = vertical ? [1,-1,1,1,-1,1] : [1,1,1,1,1,1];
    grados.forEach((u, l) => grados.forEach((v, k) => {
      K[u][v] += signos[l] * signos[k] * rigidez[l][k];
    }));
    piezas.push({ grupo, columna, L, t, vertical, grados, signos, rigidez });
  }
  for (let i = 0; i < n - 1; i++) {
    agregar('losaSuperior', n+i, n+i+1, d.espesorLosaSuperior, i, false);
    agregar('losaInferior', i, i+1, d.espesorLosaInferior, i, false);
  }
  for (let i = 0; i < n; i++) {
    agregar(i === 0 || i === n-1 ? 'muroExterior' : 'muroInterior', i, i+n, d.espesorMuro, i, true);
  }
  const apoyos = [0, 1, 3 * (n - 1) + 1];
  for (const i of apoyos) {
    K[i].fill(0);
    for (const fila of K) fila[i] = 0;
    K[i][i] = 1;
  }
  const resolver = factorizar(K);
  function caso(huellas, peso = 0, inferior = 0, superior = 0) {
    let V = n * peso, Mc = 0;
    for (const [a, b, w] of huellas) {
      V += (b - a) * w;
      Mc += (b - a) * w * (a + b - Ltot) / 2;
    }
    const suelo = x => V / Ltot + 12 * Mc * (x - Ltot / 2) / Ltot ** 3;
    const u = new Float64Array(6 * n);
    for (let i = 0; i < n; i++) u[3*i+1] = -peso;
    const efectos = piezas.map(({ grupo, L, columna, grados, signos }) => {
      const x = columna * Lc, tramos = [];
      if (grupo === 'losaSuperior') {
        for (const [a, b, w] of huellas) {
          const ini = Math.max(0, a - x), fin = Math.min(L, b - x);
          if (fin > ini) tramos.push([ini, fin, -w, -w]);
        }
      } else if (grupo === 'losaInferior') {
        tramos.push([0, L, suelo(x), suelo(x + L)]);
      } else if (grupo === 'muroExterior' && (inferior || superior)) {
        const s = columna ? 1 : -1;
        tramos.push([0, L, s * inferior, s * superior]);
      }
      const f = nodales(L, tramos);
      grados.forEach((g, k) => { u[g] += signos[k] * f[k]; });
      return { tramos, Vi: -f[1], Mi: -f[2] };
    });
    for (const i of apoyos) u[i] = 0;
    resolver(u);
    piezas.forEach(({ grados, signos, rigidez }, i) => {
      grados.forEach((g, k) => {
        efectos[i].Vi += rigidez[1][k] * signos[k] * u[g];
        efectos[i].Mi += rigidez[2][k] * signos[k] * u[g];
      });
    });
    return { V, Mc, efectos };
  }
  return { piezas, caso };
}

function casosMarco(d, c) {
  const { piezas, caso } = marcoCajon(d, c);
  const { Ltot, Lc, Es, qLLmax } = c;
  const peso = d.gammaConcreto * d.espesorMuro * d.altura;
  const fijos = [caso([[0, Ltot, c.DCsup]], peso), caso([[0, Ltot, c.EV]]),
    caso([], 0, c.pEHinf, c.pEHsup), caso([], 0, c.pLS, c.pLS)];
  const moviles = [];
  for (const ejes of [[[0, 3.63], [4.27, 14.52], [8.54, 14.52]], [[0, 11.34], [1.2, 11.34]]]) {
    const largo = ejes[ejes.length - 1][0];
    for (let i = 0; i * Lc / 20 <= Ltot + largo + 1e-9; i++) {
      const x = i * Lc / 20 - largo, huellas = [];
      for (const [offset, toneladas] of ejes) {
        const a = Math.max(0, x + offset - Es / 2), b = Math.min(Ltot, x + offset + Es / 2);
        if (b > a) huellas.push([a, b, qLLmax * toneladas / 14.52]);
      }
      if (huellas.length) moviles.push(caso(huellas));
    }
  }
  return { piezas, fijos, moviles };
}

// Integral de la carga y su momento respecto al corte, solo a la izquierda de x.
function esfuerzo({ Vi, Mi, tramos }, x, corte) {
  let valor = corte ? Vi : Vi * x - Mi;
  for (const [a, b, qa, qb] of tramos) {
    if (x <= a) continue;
    const l = Math.min(x, b) - a, delta = (qb - qa) * l / (b - a);
    const fuerza = l * (qa + delta / 2);
    valor += corte ? fuerza : fuerza * (x - a) - l * l * (qa / 2 + delta / 3);
  }
  return valor;
}

function envolvente(d, { piezas, fijos, moviles }, detalle) {
  const grupos = {};
  // R2 Ap. A, DC, EV, EH y LS, con η en el extremo superior.
  const factores = [[0.9, 1.25], [0.9, 1.365], [1, 1.4175], [0, 1.75]];
  const factorCaso = (j, v, servicio) => servicio
    ? (j === 3 && v < 0 ? 0 : 1) : factores[j][v >= 0 ? 1 : 0];
  piezas.forEach(({ grupo, columna, L, t, vertical }, i) => {
    const g = grupos[grupo] ??= { h: t, MuPos: 0, MuNeg: 0, MsPos: 0, MsNeg: 0, Vu: 0 };
    const inicio = (vertical ? d.espesorLosaInferior : d.espesorMuro) / 2;
    const fin = L - (vertical ? d.espesorLosaSuperior : d.espesorMuro) / 2;
    const interior = vertical ? columna !== d.celdas : grupo === 'losaSuperior';
    const vivos = moviles.map(m => m.efectos[i]);
    function evaluar(x, corte) {
      const base = fijos.map(f => esfuerzo(f.efectos[i], x, corte));
      let max = 0, min = 0;
      for (const carga of vivos) {
        const v = esfuerzo(carga, x, corte);
        max = Math.max(max, v);
        min = Math.min(min, v);
      }
      for (const signo of [1, -1]) {
        const ll = signo === 1 ? max : -min;
        let u = 1.75 * ll, s = ll;
        for (let j = 0; j < base.length; j++) {
          const v = signo * base[j];
          u += v * factorCaso(j, v, false);
          s += j === 3 ? Math.max(0, v) : v;
        }
        const cara = (signo === 1) === interior ? 'Pos' : 'Neg';
        function registrar(clave, valor, servicio) {
          if (detalle && valor > (detalle[grupo]?.[clave]?.suma ?? -Infinity)) {
            const casos = {};
            base.forEach((esf, j) => {
              const esfuerzo = signo * esf;
              const factor = factorCaso(j, esfuerzo, servicio);
              casos[['DC', 'EV', 'EH', 'LS'][j]] = { esfuerzo, factor };
            });
            casos.LL = { esfuerzo: ll, factor: servicio ? 1 : 1.75 };
            (detalle[grupo] ??= {})[clave] = { columna, x, signo, casos, suma: valor };
          }
          g[clave] = Math.max(g[clave], valor);
        }
        if (corte) registrar('Vu', u, false);
        else {
          registrar('Mu' + cara, u, false);
          registrar('Ms' + cara, s, true);
        }
      }
    }
    for (let j = 0; j <= 200; j++) evaluar(inicio + (fin - inicio) * j / 200, false);
    const dv = 0.72 * t;
    if (dv > fin - inicio) evaluar(L / 2, true);
    else {
      evaluar(inicio + dv, true);
      evaluar(fin - dv, true);
    }
  });
  return grupos;
}

// R1 pp. 75, 79, 88–92 y 116. Momentos en kN·m/m, dimensiones de la sección en mm.
function armarCara({ fc, fy, gammaE }, h, rec, Mu, Ms, AsTemp) {
  const n = (2.04e6 / conversion) / Ec(fc);
  const Mcr = 1.1 * 0.63 * Math.sqrt(fc) * 1000 * h ** 2 / 6e6;
  const bloque = 0.85 * fc * 1000;
  for (const diam of [10, 12, 16, 20, 25]) {
    const dc = rec + diam / 2, d = h - dc;
    if (d <= 0) continue;
    const area = M => {
      const disc = 1 - 2e6 * M / (0.9 * bloque * d ** 2);
      return disc < 0 ? Infinity : bloque * d / fy * (1 - Math.sqrt(disc));
    };
    const AsReq = area(Mu), AsMin = area(Math.min(1.33 * Mu, Mcr));
    const Ab = Math.PI * diam ** 2 / 4;
    const limite = Math.min(1.5 * h, 450, Ab * 1000 / Math.max(AsReq, AsMin, AsTemp));
    const beta = 1 + dc / (0.7 * d);
    for (let sep = 25 * Math.floor(limite / 25); sep >= 100; sep -= 25) {
      const As = Ab * 1000 / sep, rn = As * n / (1000 * d);
      const j = 1 - (Math.sqrt(2 * rn + rn ** 2) - rn) / 3;
      const fss = Ms * 1e6 / (As * j * d);
      const sFisura = fss > 0 ? 1250000 / conversion * gammaE / (beta * fss) - 2 * dc : null;
      if ((sFisura == null || sep <= sFisura) && fss <= 0.6 * fy) {
        return { d, AsReq, AsMin, AsTemp, barra: { diam, sep }, As, fss, sFisura, cumple: true };
      }
    }
  }
  return { cumple: false };
}

function calcularCajonEstructura(datos) {
  const d = { ...defecto, ...datos, recubrimientos: { ...recubrimientos, ...datos?.recubrimientos } };
  const errores = validar(d);
  const rec = datos?.recubrimientos;
  if (rec !== undefined && (!rec || typeof rec !== 'object' || Array.isArray(rec))) {
    errores.push('Indique los recubrimientos por cara.');
  }
  if (errores.length) return { ok: false, errores };
  const cargas = cargasCajon(d);
  const fuera = { ok: false, errores: ['Cálculo fuera del rango numérico.'] };
  if (!Object.values(cargas).every(Number.isFinite)) return fuera;
  const marco = casosMarco(d, cargas);
  const elementos = envolvente(d, marco);
  const avisos = [], cub = d.recubrimientos;
  for (const [grupo, g] of Object.entries(elementos)) {
    if (!Object.values(g).every(Number.isFinite)) return fuera;
    const h = g.h * 1000;
    g.phiVc = 0.9 * 0.166 * Math.sqrt(d.fc) * 0.72 * h;
    g.cumpleCorte = g.Vu <= g.phiVc;
    if (!g.cumpleCorte) avisos.push(`${nombres[grupo]}: Vu = ${g.Vu.toFixed(1)} kN/m > φVc = ${g.phiVc.toFixed(1)} kN/m. Aumentar el espesor.`);
    const comun = grupo === 'losaSuperior' ? cub.losaSuperior : grupo === 'losaInferior' ? null : cub.muros;
    g.AsTemp = Math.min(1270, Math.max(233, 750 * h / (2 * d.fy)));
    g.caras = {
      interior: armarCara(d, h, comun ?? cub.losaInferiorInterior, g.MuPos, g.MsPos, g.AsTemp),
      exterior: armarCara(d, h, comun ?? cub.losaInferiorExterior, g.MuNeg, g.MsNeg, g.AsTemp),
    };
    for (const [cara, armadura] of Object.entries(g.caras)) {
      if (!armadura.cumple) avisos.push(`${nombres[grupo]}, cara ${cara}. Ninguna barra cumple. Aumentar el espesor.`);
    }
  }
  const { W, qmax } = presionMarco(d, cargas, marco);
  if (!Number.isFinite(qmax)) return fuera;
  const presionSuelo = { W, qmax, cumple: d.qadm == null ? null : qmax <= d.qadm };
  if (presionSuelo.cumple === false) avisos.push(`La presión máxima de ${qmax.toFixed(2)} kPa supera los ${d.qadm} kPa admisibles.`);
  const notas = [
    'Tránsito paralelo a la luz en un carril. Se omiten la carga de carril, el segundo carril y el agua dentro del cajón.',
    'Marco rígido por metro con reacción lineal del suelo. El peso de los muros actúa en los nudos inferiores y el de la losa inferior solo en la presión del suelo.',
    'El cortante usa Vc general sin estribos (R1, p. 98). Es conservador frente a la expresión propia de losas de cajón (Art. 5.14.5.3), que no se aplica por no estar verificada en las fuentes disponibles.',
    'Diseño a flexión sin el aporte de la fuerza axial.',
  ];
  if (d.qadm == null) notas.push('Sin presión admisible indicada, el veredicto excluye la capacidad del suelo.');
  const resultado = { cargas, elementos, presionSuelo, cumple: !avisos.length, avisos, notas };
  return { ok: true, errores, avisos, notas, resultado };
}

function presionMarco(d, cargas, marco) {
  const { Bc } = cargas;
  const W = marco.fijos[0].V + marco.fijos[1].V + d.gammaConcreto * d.espesorLosaInferior * Bc;
  let qmax = W / Bc;
  let V = 0, Mc = 0;
  for (const carga of marco.moviles) {
    const q = (W + carga.V) / Bc + 6 * Math.abs(carga.Mc) / Bc ** 2;
    if (q > qmax) ({ V, Mc } = carga);
    qmax = Math.max(qmax, q);
  }
  return { W, qmax, V, Mc };
}

// Esfuerzos orientados hacia el máximo buscado. Si no hay tracción en una
// cara, se conserva el máximo algebraico antes de limitarlo a cero.
function detalleEnvolvente(datos) {
  const d = { ...defecto, ...datos };
  const cargas = cargasCajon(d);
  const marco = casosMarco(d, cargas);
  const elementos = {};
  envolvente(d, marco, elementos);
  return { elementos, presionSuelo: presionMarco(d, cargas, marco) };
}

module.exports = { detalleEnvolvente, calcularCajonEstructura, defecto, recubrimientos, nombres, cargasCajon, casosMarco };
