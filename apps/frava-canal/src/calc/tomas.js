const { num: numeroVisible } = require('../draw/numero');
// Obras de toma en unidades SI.
const { avisoAnchoMinimo } = require('./criterios');
const { resolverCarga } = require('./aforos');
const { G, alturaMuro, DATOS_MURO_USBR, tiranteNormal } = require('./canal');
const { calcularResalto } = require('./resalto');
const { propiedades } = require('./secciones');

const KROCHIN = 'Krochin, Diseño Hidráulico, 2.ª ed., EPN';
const CARGACHI = 'Planilla Bocatoma Cargachi, GTZ (1989) y Krochin';
const FRENCH = 'French, Hidráulica de canales abiertos, ec. 6.4.28 y Chow (1959)';
const USUARIO = 'Dato de entrada del usuario';
const RAD = Math.PI / 180;
const REFERENCIA_CLIMATICA = 'IPCC AR6 WGI, Regional Fact Sheet – Central and South America, 2021';
const AVISO_SIN_FCC = 'Cambio climático: no se consideró reducción del caudal disponible. Las proyecciones indican pérdida continua de glaciares en los Andes y menor disponibilidad de agua en estiaje (IPCC AR6 GT I, hoja regional de América Central y del Sur). Se recomienda verificar la toma con un caudal disponible reducido (dato fcc).';

function informarCambioClimatico(r, detalle, caudal, diseno) {
  const { fcc } = r.cambioClimatico;
  let resultado = `Con reducción de ${fcc} %: ${detalle}`;
  if (Number.isFinite(caudal)) {
    const cumple = diseno != null && caudal >= diseno * (1 - 1e-12);
    resultado += `. Caudal captado: ${numeroVisible(caudal)} m³/s. `;
    resultado += diseno == null ? 'Indique Qdis para verificar el caudal de diseño.'
      : cumple ? 'Cumple el caudal de diseño.' : 'No alcanza el caudal de diseño.';
    Object.assign(r.cambioClimatico, { caudal, cumple: diseno == null ? null : cumple });
  }
  r.cambioClimatico.resultado = resultado;
}

const KOMOV = [
  [0.40, 0.990], [0.45, 0.986], [0.50, 0.980], [0.55, 0.970],
  [0.60, 0.960], [0.62, 0.955], [0.63, 0.950], [0.65, 0.940],
  [0.66, 0.930], [0.68, 0.921], [0.70, 0.906], [0.72, 0.889],
  [0.74, 0.869], [0.75, 0.858], [0.76, 0.846], [0.78, 0.820],
  [0.80, 0.790], [0.82, 0.756], [0.84, 0.719], [0.85, 0.699],
  [0.86, 0.672], [0.88, 0.629], [0.90, 0.575], [0.92, 0.515],
  [0.94, 0.449], [0.95, 0.412], [0.96, 0.369], [0.97, 0.318],
  [0.98, 0.254], [0.99, 0.138], [1.00, 0.000],
];

const positivo = (v) => Number.isFinite(v) && v > 0;
const opcional = (v) => v == null || v === '' ? undefined : Number(v);

function sumergencia(r) {
  if (r < KOMOV[0][0]) return 1;
  const i = KOMOV.findIndex(([relacion]) => relacion >= r);
  const [x1, s1] = KOMOV[i];
  if (r === x1) return s1;
  const [x0, s0] = KOMOV[i - 1];
  return s0 + (s1 - s0) * (r - x0) / (x1 - x0);
}

function transicion(B, anchoCanal, angulo) {
  // Krochin, Ejemplo 5.3. Para un ensanche se invierte el sentido de los arcos.
  const diferencia = B - anchoCanal;
  const L = Math.abs(diferencia) / (2 * Math.tan(angulo));
  const radio = L / (2 * Math.sin(2 * angulo));
  const puntos = Array.from({ length: 5 }, (_, i) => {
    const x = L * i / 4;
    const distancia = Math.min(x, L - x);
    const flecha = radio - Math.sqrt(radio ** 2 - distancia ** 2);
    const ajuste = 2 * Math.sign(diferencia) * flecha;
    return { x, ancho: i <= 2 ? B - ajuste : anchoCanal + ajuste };
  });
  return { L, radio, puntos };
}

const K_CONTRAIDO = 0.95;
const KC = 1.15;

function calcularColchon({ L, Qcrecida, dn, T0 }) {
  const q = Qcrecida / L;
  // Iteración de Krochin, ec. 5.16, desde cero para obtener la raíz menor.
  let d1 = 0;
  for (let i = 0; i < 200; i++) {
    const siguiente = q / (K_CONTRAIDO * Math.sqrt(2 * G * (T0 - d1)));
    if (!positivo(siguiente) || siguiente >= T0) break;
    if (Math.abs(siguiente - d1) <= 1e-12 * siguiente) {
      const salto = calcularResalto({ seccion: 'rectangular', dims: { b: L }, Q: Qcrecida, y1: siguiente });
      if (!salto.ok) return { errores: salto.errores };
      return { T0, d1: siguiente, d2: salto.y2, Y: KC * salto.y2 - dn, longitud: salto.L, avisos: salto.avisos };
    }
    d1 = siguiente;
  }
  return { errores: ['El tirante contraído del colchón no converge.'] };
}

function calcularAzud(e, r, coeficiente) {
  const { avisos, errores, entrada } = r;
  const azud = { L: Number(e.L), P: opcional(e.P), Qcrecida: Number(e.Qcrecida), dn: opcional(e.dn) };
  entrada.azud = azud;
  if (!(Number.isFinite(azud.P) && azud.P >= 0)) {
    errores.push('La altura P del azud debe ser finita y no negativa.');
    return;
  }

  // L es el ancho neto del ejemplo de Krochin. resolverCarga llama a calcularAforo.
  const aforo = resolverCarga({ tipo: 'creager', L: azud.L, P: azud.P, Q: azud.Qcrecida, C: 2.2, Ka: 0 });
  if (!aforo.ok) {
    errores.push(...aforo.errores);
    return;
  }
  coeficiente('C del azud', 2.2, KROCHIN + ', Ejemplos 5.4 y 5.5', 'VERIFICADO');
  coeficiente('Ka (longitud neta)', 0, KROCHIN + ', Ejemplo 5.5', 'VERIFICADO');
  avisos.push(...aforo.avisos);
  const H0 = aforo.He;
  r.azud = { H0, h: aforo.h, Q: aforo.Q, L: azud.L, P: azud.P };
  r.muros.unshift({
    nombre: 'Muro de encauzamiento aguas arriba',
    ...alturaMuro(azud.Qcrecida, azud.P + H0),
    ...DATOS_MURO_USBR,
  });
  if (azud.dn === undefined) {
    avisos.push('Indique dn para calcular el colchón disipador.');
    return;
  }
  if (!(Number.isFinite(azud.dn) && azud.dn >= 0)) {
    errores.push('El tirante dn debe ser finito y no negativo.');
    return;
  }

  const primera = calcularColchon({ ...azud, T0: azud.P + H0 });
  const segunda = primera.errores ? primera : calcularColchon({ ...azud, T0: primera.T0 + primera.Y });
  if (segunda.errores) {
    errores.push(...segunda.errores);
    return;
  }
  r.azud.colchon = { primera, segunda };
  r.muros.push({ nombre: 'Muro del colchón', ...alturaMuro(azud.Qcrecida, segunda.d2), ...DATOS_MURO_USBR });
  avisos.push(...new Set([...primera.avisos, ...segunda.avisos]));
  if (segunda.Y < 0) avisos.push('Y calculada negativa: verificar la cota del colchón y el nivel aguas abajo.');
  coeficiente('k del tirante contraído', K_CONTRAIDO, KROCHIN + ', ec. 5.16, rango 0.85–1.0');
  coeficiente('Kc', KC, KROCHIN + ', Ejemplo 5.5, rango 1.10–1.20');
  coeficiente('Factor de longitud del colchón', 6.9, 'Rocha, Hidráulica de tuberías y canales, ec. 7-95', 'VERIFICADO');
}

function lateral(e, r, coeficiente) {
  const { errores, avisos } = r;
  const Q = Number(e.Q);
  const H = Number(e.H);
  const Z = opcional(e.Z);
  const M = Number(e.M);
  const K = Number(e.K ?? 0.85);
  const separacion = Number(e.separacion ?? 0.20);
  const barrote = Number(e.barrote ?? 0.10);
  const Vr = opcional(e.Vr);
  const Vc = opcional(e.Vc);
  const anchoCanal = opcional(e.anchoCanal);
  r.entrada = { Q, H, Z, M, K, separacion, barrote, Vr, Vc, anchoCanal };
  if (![Q, H, M, K, separacion, barrote, Z].every(positivo)) {
    errores.push('Q, H, Z, M, K, separación y barrote deben ser positivos y finitos.');
    return;
  }
  if ((Vr !== undefined && !(Number.isFinite(Vr) && Vr >= 0)) ||
      (Vc !== undefined && !positivo(Vc)) || (Vr !== undefined && Vc !== undefined && Vr > Vc)) {
    errores.push('Vr y Vc deben satisfacer 0 ≤ Vr ≤ Vc, con Vc positiva, cuando se calcula el ángulo.');
    return;
  }
  if (anchoCanal !== undefined && !positivo(anchoCanal)) {
    errores.push('El ancho del canal debe ser positivo y finito.');
    return;
  }

  const hsH = (H - Z) / H;
  const s = sumergencia(hsH);
  if (s === 1) avisos.push('descarga libre');
  const factorCaptacion = (carga, correccion) => K * correccion * M * carga ** 1.5;
  const b = Q / factorCaptacion(H, s);
  const n = Math.ceil(b / separacion);
  const barrotes = n - 1;
  const B = b + barrotes * barrote;
  if (!positivo(b) || !Number.isSafeInteger(n) || !positivo(B)) {
    errores.push('El ancho o el número de espacios queda fuera del rango de cálculo.');
    return;
  }
  Object.assign(r, { Q, hsH, s, b, n, barrotes, B });
  r.muros.push({ nombre: 'Muro del canal de toma', ...alturaMuro(Q, Math.max(0, H - Z)), ...DATOS_MURO_USBR });
  coeficiente('M', M, KROCHIN + ', ec. 12.7. ' + USUARIO);
  coeficiente('K por barrotes', K, e.K == null ? KROCHIN + ', Ejemplo 5.1' : USUARIO);
  coeficiente('s', s, KROCHIN + ', tabla 5.3 (Komov)');
  coeficiente('Separación (m)', separacion, e.separacion == null ? KROCHIN + ', Ejemplo 5.1' : USUARIO);
  coeficiente('Ancho del barrote (m)', barrote, e.barrote == null ? KROCHIN + ', Ejemplo 5.1' : USUARIO);
  if (Vr !== undefined && Vc !== undefined) r.alfa = Math.acos(Vr / Vc) / RAD;
  if (anchoCanal !== undefined) {
    const avisoAncho = avisoAnchoMinimo(anchoCanal, 'del canal lateral');
    if (avisoAncho) avisos.push(avisoAncho);
    r.transicion = transicion(B, anchoCanal, 12.5 * RAD);
    coeficiente('Ángulo de transición (°)', 12.5, KROCHIN + ', ec. 5.2, criterio USBR');
  }
  if (e.azud != null) calcularAzud(e.azud, r, coeficiente);
  const { fcc } = r.cambioClimatico;
  if (fcc != null) {
    const carga = H * (1 - fcc / 100);
    // La carga aguas abajo (H − Z) y el ancho libre de la obra se conservan.
    const cargaAbajo = H - Z;
    const capacidad = carga <= cargaAbajo ? 0 : b * factorCaptacion(carga, sumergencia(cargaAbajo / carga));
    informarCambioClimatico(r, `carga H disponible de ${numeroVisible(carga)} m`, capacidad, Q);
  }
}

function tirolesa(e, r, coeficiente) {
  const { errores, avisos } = r;
  const { Qdis, Qmax, Brio, a, t, b, L } = Object.fromEntries(
    ['Qdis', 'Qmax', 'Brio', 'a', 't', 'b', 'L'].map((campo) => [campo, Number(e[campo])]),
  );
  const alfa = Number(e.alfa ?? 20);
  const mu = Number(e.mu ?? 0.62);
  const obstruccion = Number(e.obstruccion ?? 0.20);
  const V0 = Number(e.V0 ?? 1);
  const V1 = Number(e.V1 ?? 2);
  const n = Number(e.n ?? 0.025);
  const cos = Math.cos(alfa * RAD);
  const anchoGaleria = Number(e.anchoGaleria ?? L * cos);
  r.entrada = { Qdis, Qmax, Brio, a, t, b, L, alfa, mu, obstruccion, V0, V1, n, anchoGaleria };
  if (![Qdis, Qmax, Brio, a, t, b, L, mu, V0, V1, n, anchoGaleria].every(positivo) ||
      !(alfa >= 0 && alfa < 90 && obstruccion >= 0 && obstruccion < 1)) {
    errores.push('Use datos positivos y finitos, 0 ≤ alfa < 90° y 0 ≤ obstrucción < 1.');
    return;
  }

  const epsilon = a / (a + t);
  const c = 0.6 * epsilon * cos ** 1.5;
  const k = 0.88 * cos;
  const tiranteCritico = (Q) => Math.cbrt((Q / b) ** 2 / G);
  const hcr = tiranteCritico(Qdis);
  const h = k * hcr;
  const factor = (2 / 3) * c * mu * b;
  const Lnec = Qdis / (factor * Math.sqrt(2 * G * h));
  const Ldiseno = Lnec / (1 - obstruccion);
  const Hcrecida = (Qmax / (1.7 * Brio)) ** (2 / 3);
  const hcrCrecida = (2 / 3) * Hcrecida;
  const hCrecida = k * hcrCrecida;
  const Qcap = factor * L * Math.sqrt(2 * G * hCrecida);
  if (L < Ldiseno) avisos.push('L adoptado menor que el necesario');
  if (Qcap < Qdis) avisos.push('La rejilla no capta Qdis con la crecida indicada');
  const { fcc } = r.cambioClimatico;
  if (fcc != null) {
    // Qdis es la base del escenario de disponibilidad; Qmax corresponde a la crecida.
    const disponible = Qdis * (1 - fcc / 100);
    const capacidad = factor * (L * (1 - obstruccion)) * Math.sqrt(2 * G * k * tiranteCritico(disponible));
    informarCambioClimatico(r, `Qdis reducido a ${numeroVisible(disponible)} m³/s como caudal disponible`,
      Math.min(disponible, capacidad), Qdis);
  }

  const talud = Math.tan(alfa * RAD);
  const CD = 0.497 + (0.435 - 0.497) * Math.min(talud / 0.2, 1);
  if (talud > 0.2) avisos.push('Contraste French: CD limitado al valor de 1:5. Verificar para la inclinación indicada.');
  const E = 1.5 * hcr;
  const L_FC = E / (epsilon * CD) * (hcr / E) * Math.sqrt(1 - hcr / E);

  const galeria = Array.from({ length: 6 }, (_, i) => {
    const fraccion = i / 5;
    const x = b * fraccion;
    const Q = Qdis * fraccion;
    const V = V0 + (V1 - V0) * fraccion;
    const d = Q / (V * anchoGaleria);
    const { R } = propiedades('rectangular', { b: anchoGaleria }, d);
    // En el origen la sección está seca y la pendiente de Manning es indeterminada.
    return { x, Q, V, d, R, ...(i > 0 && { S: (V * n / R ** (2 / 3)) ** 2 }) };
  });
  const Fr = V1 / Math.sqrt(G * galeria[5].d);
  const tiranteMaximo = Math.max(...galeria.map(({ d }) => d));
  r.muros.push({ nombre: 'Muro de la galería', ...alturaMuro(Qcap, tiranteMaximo), ...DATOS_MURO_USBR });

  Object.assign(r, { c, k, hcr, h, Lnec, Ldiseno, Hcrecida, hcrCrecida, hCrecida, Qcap, CD, L_FC, galeria, Fr });
  coeficiente('Factor de c', 0.6, CARGACHI, 'VERIFICADO');
  coeficiente('Factor de k', 0.88, CARGACHI, 'VERIFICADO');
  coeficiente('Factor de carga de crecida', 1.7, CARGACHI, 'VERIFICADO');
  coeficiente('Factor de captación y tirante crítico en crecida', 2 / 3, CARGACHI, 'VERIFICADO');
  coeficiente('c', c, CARGACHI, 'VERIFICADO');
  coeficiente('k', k, CARGACHI, 'VERIFICADO');
  coeficiente('μ', mu, e.mu == null ? CARGACHI + ', barrote rectangular' : USUARIO, mu === 0.62 ? 'VERIFICADO' : 'SELECCIONADO');
  coeficiente('Inclinación de la rejilla (°)', alfa, e.alfa == null ? CARGACHI : USUARIO);
  coeficiente('Obstrucción de diseño', obstruccion, e.obstruccion == null ? 'Criterio de diseño de la tarea 025' : USUARIO);
  coeficiente('CD', CD, FRENCH + ', intervalo 1:5 a horizontal');
  coeficiente('Relación E/hcr del contraste', 1.5, FRENCH);
  coeficiente('n de Manning', n, e.n == null ? CARGACHI + ', galería colectora' : USUARIO);
  coeficiente('V0 (m/s)', V0, e.V0 == null ? CARGACHI + ', galería colectora' : USUARIO);
  coeficiente('V1 (m/s)', V1, e.V1 == null ? CARGACHI + ', galería colectora' : USUARIO);
}

const CASOS_GALERIA = {
  dosCaras: ['Dupuit, dos caras', 'q = K·(H² − h²)/R, con R medido por lado', 'M1 p. 22; M2 p. 6', ['H', 'h']],
  unaCara: ['Dupuit, una cara', 'q = K·(H² − h²)/(2R)', 'M1 p. 22; M2 p. 5', ['H', 'h']],
  maximo: ['Escurrimiento propio, caudal máximo', 'q = H·K·i', 'M1 p. 22', ['H', 'i']],
  ribera: ['Ribera, todo el espesor', 'q = K·(H² − h²)/(2D)', 'M1 p. 24; M2 p. 6', ['H', 'h', 'D']],
  superior: ['Parte superior, un dren', 'q = π·K·s/ln(R/r), R = √(q·s/(π·K))/i', 'M1 pp. 25–26, 65; M2 p. 7', ['H', 's', 'r', 'i']],
  superiorRibera: ['Ribera, parte superior', 'q = π·K·s/ln(D/r)', 'M1 p. 27; M2 p. 8', ['s', 'r', 'D']],
  hooghoudt: ['Hooghoudt, drenes paralelos',
    'Hd = mín(H − s, Dd/3,18); Fh = (Dd − Hd·√2)²/(8·Hd·Dd); Fr = ln(Hd/(√2·r))/π; d = Dd/[8·(Fh + Fr)]; q′ = (8·K·d·s + 4·K·s²)/Dd²; q = q′·Dd',
    'M1 p. 26; M2 p. 8', ['H', 's', 'r', 'Dd']],
  lecho: ['Bajo el lecho', 'q = 2π·K·(z + a)/[4·ln(1,1·f)]; q teórico = 2π·K·(z + a)/ln(2·f)',
    'M1 p. 28; M2 pp. 9–10', ['r', 'z', 'a']],
  moodyRibbens: ['Moody-Ribbens',
    'q = 2·K·pd/[√A·exp(−B) − (2/π)·ln(exp(C) − exp(−C))]; A = 4·K·t/(π·H·porosidad); B = r²·porosidad/(4·K·H·t); C = π·r/(2H)',
    'M1 pp. 29–30, 67–68; M2 p. 10', ['r', 'H']],
};

function caudalGaleria(caso, e, r, coeficiente) {
  const { K, H, h, s, i, D, Dd, z, a, b, porosidad, t, pd, r: radio } = e;
  const piK = Math.PI * K;
  switch (caso) {
    case 'dosCaras':
    case 'unaCara':
    case 'ribera': {
      let R = caso === 'ribera' ? D : e.R;
      if (R === undefined && positivo(e.tEquilibrio) && positivo(s) && positivo(porosidad) && porosidad <= 1) {
        R = 3 * Math.sqrt(K * e.tEquilibrio * s / porosidad);
        r.weber = true;
        coeficiente('Factor de Weber', 3, 'M1 p. 24');
        r.avisos.push('Weber solo es válido si se conoce el tiempo de equilibrio (M1 p. 24).');
      }
      if (H <= h || !positivo(R)) break;
      r.R = R;
      return K * (H - h) * (H + h) / (caso === 'dosCaras' ? R : 2 * R);
    }
    case 'maximo':
      return H * K * i;
    case 'superior': {
      if (H / s <= 10) r.avisos.push('M1 p. 25 pide relación > 10; el propio Ej. 3 no la cumple.');
      // R/r = 2 en la primera evaluación para empezar dentro del dominio del logaritmo.
      let q = piK * (2 * radio * i) ** 2 / s;
      for (let iteracion = 0; iteracion < 200; iteracion++) {
        const R = Math.sqrt(q * s / piK) / i;
        const siguiente = piK * s / Math.log(R / radio);
        if (!positivo(siguiente)) break;
        if (Math.abs(siguiente - q) <= 1e-10) {
          r.R = Math.sqrt(siguiente * s / piK) / i;
          return siguiente;
        }
        q = siguiente;
      }
      r.errores.push('El punto fijo del caso superior no converge (M1 pp. 25–26, 65).');
      return;
    }
    case 'superiorRibera':
      return piK * s / Math.log(D / radio);
    case 'hooghoudt': {
      const Hd = Math.min(H - s, Dd / 3.18);
      if (!positivo(Hd)) break;
      const Fh = (Dd - Hd * Math.SQRT2) ** 2 / (8 * Hd * Dd);
      const Fr = Math.log(Hd / (Math.SQRT2 * radio)) / Math.PI;
      const d = Dd / (8 * (Fh + Fr));
      if (!positivo(d)) break;
      const qPrima = (8 * K * d * s + 4 * K * s ** 2) / Dd ** 2;
      Object.assign(r, { Hd, Fh, Fr, d, qPrima });
      return qPrima * Dd;
    }
    case 'lecho': {
      r.bSobreZ = b === undefined ? null : b / z;
      const espesorLimitado = r.bSobreZ !== null && r.bSobreZ < 10;
      const factor = espesorLimitado ? z * (z + b) / (radio * b) : z / radio;
      if (1.1 * factor <= 1) break;
      r.qTeorico = 2 * piK * (z + a) / Math.log(2 * factor);
      return 2 * piK * (z + a) / (4 * Math.log(1.1 * factor));
    }
    case 'moodyRibbens': {
      const A = 4 * K * t / (Math.PI * H * porosidad);
      const B = radio ** 2 * porosidad / (4 * K * H * t);
      const C = Math.PI * radio / (2 * H);
      r.avisos.push('Moody-Ribbens: M1 pp. 29 y 69 discrepan sobre la relación límite pd/H (110 % y 10 %).');
      return 2 * K * pd / (Math.sqrt(A) * Math.exp(-B) - 2 / Math.PI * Math.log(2 * Math.sinh(C)));
    }
  }
}

const DIAMETROS = [0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.45, 0.50, 0.60, 0.70, 0.80];
const ANCHOS_ZANJA = [[0.15, 0.50], [0.20, 0.50], [0.30, 0.60], [0.40, 0.80],
  [0.50, 0.90], [0.70, 1.30], [0.80, 1.40]];

function conductoGaleria(Q, { S, n, Dmin }) {
  for (const D of DIAMETROS) {
    if (D < Dmin) continue;
    const y = tiranteNormal({ Q, S, n, seccion: 'circular', diametro: D });
    if (y != null && y / D <= 0.50) {
      const { A } = propiedades('circular', { D }, y);
      return { Q, D, y, ySobreD: y / D, V: Q / A, S, n, Dmin };
    }
  }
}

function obrasGaleria(e, r, D) {
  const anchoMin = D === 0.60 ? undefined : ANCHOS_ZANJA.find(([diametro]) => diametro >= D)[1];
  const anchoZanja = e.anchoZanja ?? anchoMin;
  if (anchoZanja === undefined || (anchoMin !== undefined && anchoZanja < anchoMin)) {
    r.errores.push(D === 0.60
      ? 'Indique anchoZanja para Ø 600 mm: M2 p. 12 imprime 120 mm.'
      : `El ancho de zanja debe ser al menos ${anchoMin} m (M2 p. 12).`);
    return;
  }
  if (D === 0.60) r.avisos.push('Verificar el ancho de zanja indicado para Ø 600 mm por la errata de M2 p. 12.');

  const { Ldis, avisos } = r;
  const { NEestiaje, S, Qdis } = e;
  const espesor = r.forro.espesorTotalMin;
  const cargaMinima = 0.30; // M1 §9.6, p. 51; M2 §5.3f, p. 13.
  const claveInicio = NEestiaje === undefined ? null : NEestiaje + cargaMinima;
  const fondoDrenInicio = claveInicio === null ? null : claveInicio + D;
  const fondoInicio = fondoDrenInicio === null ? null : fondoDrenInicio + espesor;
  const fondoFinal = fondoInicio === null ? null : fondoInicio + S * Ldis;
  r.zanja = { anchoZanja, anchoMin, claveInicio, fondoDrenInicio, fondoInicio, fondoFinal,
    rellenoHasta: 0.30, selloArcilla: 0.30, anchoGeomembranaMin: 2 * anchoZanja, camellonMin: 0.10 };
  if (fondoFinal === null) {
    avisos.push('No se calcula el muro de cámaras ni del pozo: falta NEestiaje (M2 §5.3f y §5.6).');
  }
  if (fondoFinal > 6) avisos.push('La profundidad de zanja supera 6 m (M1 §6.3.1b).');
  avisos.push('Mín. 15 m a la contaminación (M1 p. 39; M2 §5.1c).',
    'Dren perpendicular al flujo subterráneo (M1 p. 40).',
    'M2 §5.6: separación máxima de 100 m para Ø 200 mm y 150 m hasta Ø 600 mm.',
    'M1 no da dimensiones del pozo: verificar con el equipo de bombeo (M1 §9.4).');

  const separacion = D <= 0.20 ? 50 : 100; // M1 p. 51.
  const tapónInicial = Qdis !== undefined && Qdis < 0.003; // M2 §5.6, pp. 14–15.
  const fuste = 0.50;
  const bajoDren = 0.60;
  r.camaras = { separacion, tapónInicial, dimensionInterior: 1.20, abertura: 0.60, bajoDren, fuste, inspeccion: [] };
  r.pozo = { dimensionInterior: 1.20, bajoDren, fuste, cargaMinima,
    profundidad: fondoFinal === null ? null : fondoFinal - espesor + bajoDren };
  const cantidad = Math.ceil(Ldis / separacion);
  if (cantidad > 4294967295) {
    r.errores.push('La longitud excede el rango de progresivas de cámaras.');
    return;
  }
  for (let indice = Number(tapónInicial); indice < cantidad; indice++) {
    const progresiva = indice * separacion;
    const profundidad = fondoInicio === null ? null : fondoInicio + S * progresiva + bajoDren - espesor;
    const escalines = profundidad > 1.50 ? { material: 'Fierro galvanizado', diametro: 0.015, ancho: 0.25 } : null;
    r.camaras.inspeccion.push({ progresiva, profundidad, escalines });
  }
  const estructuras = [
    ...r.camaras.inspeccion.map(({ progresiva, profundidad }) => [`Cámara en progresiva ${progresiva} m`, profundidad]),
    ['Pozo colector', r.pozo.profundidad],
  ];
  r.muros = estructuras.filter(([, profundidad]) => profundidad !== null)
    .map(([nombre, profundidad]) => ({ nombre, altura: profundidad + fuste, fuente: 'M2 §5.6, pp. 14–15', estado: 'SELECCIONADO' }));
}

function componentesGaleria(e, r, coeficiente) {
  const { avisos, Qu, Q } = r;
  const { S, n, Dmin, Ve, D85acuifero } = e;
  const conducto = conductoGaleria(Q, e);
  if (!conducto) {
    r.errores.push('Ningún diámetro comercial cumple el límite y/D ≤ 0,50 (M1 p. 41; M2 p. 12).');
    return;
  }
  r.conducto = conducto;
  const { D, V } = conducto;
  coeficiente('Llenado máximo y/D', 0.50, 'M1 p. 41; M2 p. 12');
  coeficiente('Dmin (m)', Dmin, 'M1 p. 41 (0,20 m); M2 p. 12 (0,15 m)');
  coeficiente('S del conducto (m/m)', S, 'M1 p. 43 (0,001–0,005 m/m)');
  coeficiente('n de Manning', n, 'M2 p. 13 (0,010 para PVC)');
  if (S < 0.001 || S > 0.005) avisos.push('Pendiente fuera de 0,001–0,005 m/m (M1 p. 43).');
  if (Dmin === 0.15) avisos.push('M2 p. 12 admite Ø 150 mm; M1 p. 41 pide al menos Ø 200 mm.');
  if (V < 0.60) avisos.push('V < 0,60 m/s (M1 p. 43; M2 p. 12).');
  if (V > 0.90) avisos.push(`Velocidad mayor a 0,90 m/s (M1 p. 43); ${V > 3 ? 'supera' : 'cumple'} el máximo de 3,0 m/s (M2 p. 12).`);

  const Cc = 0.55;
  const A = Qu / (Ve * Cc);
  const porcentaje = 100 * A / (Math.PI * D);
  const diametroAgujero = 0.010;
  const anchoRanura = 0.005;
  const largoRanura = 0.040;
  r.orificios = { A, Ve, Cc, porcentaje, diametroAgujero, anchoRanura, largoRanura,
    nPorMetro: Math.ceil(A / (Math.PI * diametroAgujero ** 2 / 4)),
    nRanurasPorMetro: Math.ceil(A / (anchoRanura * largoRanura)),
    D85gravaMin: 2 * diametroAgujero, D85gravaMinRanuras: 2 * anchoRanura };
  coeficiente('Cc', Cc, 'M1 p. 43; M2 p. 13');
  coeficiente('Ve (m/s)', Ve, 'M1 p. 43 (recomienda 0,03 m/s); M2 p. 13');
  coeficiente('D85 de la grava / abertura', 2, 'USBR, citado en M1 p. 44; M2 p. 14');
  if (Ve < 0.025 || Ve > 0.05) avisos.push('Verificar Ve: M1 p. 43 indica 0,025–0,10 m/s; M2 p. 13 indica 0,025–0,05 m/s.');
  if (porcentaje > 3) avisos.push('M1 p. 44: normalmente basta ≈ 3 %; verificar la resistencia del tubo (−20 % con 3,2 % abierto).');

  r.forro = {
    capas: [
      { nombre: 'Exterior', minimo: [0.5, 2], maximo: [1.5, 4], espesorMin: 0.05 },
      { nombre: 'Media', minimo: [2, 2.5], maximo: [4, 15], espesorMin: 0.05 },
      { nombre: 'Interior', minimo: [5, 20], maximo: [10, 40], espesorMin: 0.10 },
    ],
    espesorTotalMin: 0.20,
    fuente: 'M1 p. 46, Cuadro 9.1; M2 p. 13, §5.4a',
  };
  avisos.push('Fig. 9.3: 0,15 m por capa. Cuadro 9.1: espesores mínimos (M1 pp. 46–47).');
  if (D85acuifero !== undefined) {
    r.forro.D15exteriorMax = 5 * D85acuifero;
    coeficiente('Máximo D15 del filtro / D85 del acuífero', 5, 'USBR, Design of Small Dams; texto de M1 p. 44');
    avisos.push('La fórmula impresa en M1 p. 44, M2 p. 14 y G3 p. 4 dice ≥ 5; se adopta ≤ 5 según el texto y USBR.');
  }
  obrasGaleria(e, r, D);
}

function galeria(e, r, coeficiente) {
  const caso = e.caso ?? 'dosCaras';
  if (!Object.hasOwn(CASOS_GALERIA, caso)) {
    r.errores.push('Tipo de captación desconocido.');
    return;
  }
  const [nombre, formula, fuente, campos] = CASOS_GALERIA[caso];
  const usaWeber = ['dosCaras', 'unaCara'].includes(caso) && opcional(e.R) === undefined;
  const usaPorosidad = usaWeber || caso === 'moodyRibbens';
  // S se usa en M1 para la porosidad y en el conducto para la pendiente.
  const ScomoPorosidad = usaPorosidad && opcional(e.porosidad) === undefined;
  const necesarios = ['K', ...campos];
  const adicionales = [
    ...(['dosCaras', 'unaCara'].includes(caso) ? ['R'] : []),
    ...(usaWeber ? ['s', 'tEquilibrio'] : []),
    ...(caso === 'lecho' ? ['b'] : []),
    ...(caso === 'moodyRibbens' ? ['z', 'a', 'pd', 't'] : []),
    'Lgaleria', 'Qdis', 'n', 'Dmin', 'Ve', 'NEestiaje', 'anchoZanja', 'D85acuifero',
  ];
  const datos = Object.fromEntries([...necesarios, ...adicionales].map((clave) => [clave, opcional(e[clave])]));
  datos.S = (ScomoPorosidad ? opcional(e.pendienteConducto) : opcional(e.S)) ?? 0.002;
  datos.n ??= 0.010;
  datos.Dmin ??= 0.20;
  datos.Ve ??= 0.03;
  if (usaPorosidad) datos.porosidad = opcional(e.porosidad) ?? opcional(e.S);
  if (caso === 'moodyRibbens') {
    datos.t ??= 1;
    if (datos.pd === undefined && positivo(datos.z) && datos.a >= 0) datos.pd = datos.z + datos.a;
    necesarios.push('pd', 'porosidad');
  }
  const admitirCero = (campo) => ['a', 'h', 'NEestiaje'].includes(campo);
  const valido = (campo, valor) => admitirCero(campo) ? Number.isFinite(valor) && valor >= 0 : positivo(valor);
  if (necesarios.some((campo) => !valido(campo, datos[campo]))
      || Object.entries(datos).some(([campo, valor]) => valor !== undefined && !valido(campo, valor))
      || datos.porosidad > 1 || ![0.15, 0.20].includes(datos.Dmin)
      || (datos.Lgaleria === undefined && datos.Qdis === undefined)) {
    r.errores.push('Revise los datos de la captación, la porosidad (0 < valor ≤ 1) y el diámetro mínimo. Indique Lgaleria o Qdis.');
    return;
  }
  const q = caudalGaleria(caso, datos, r, coeficiente);
  if (!positivo(q)) {
    if (!r.errores.length) r.errores.push(`Los datos quedan fuera del dominio del método ${nombre} (${fuente}).`);
    return;
  }
  const Lnecesaria = datos.Qdis === undefined ? undefined : datos.Qdis / q;
  const Ldis = datos.Lgaleria ?? Lnecesaria;
  const Q = q * Ldis;
  if (![Ldis, Q, Lnecesaria ?? Ldis].every(positivo)) {
    r.errores.push('La longitud o caudal queda fuera del rango numérico.');
    return;
  }
  r.entrada = { ...datos, caso, R: r.R ?? datos.R, Lgaleria: Ldis };
  Object.assign(r, { caso, metodo: { nombre, formula, fuente }, q, Q, Lnecesaria, Ldis, Qu: Q / Ldis });
  coeficiente('K (m/s)', datos.K, 'Dato de entrada; métodos de determinación en M1 pp. 30–38');
  if (r.R !== undefined) coeficiente('R (m)', r.R, r.weber ? 'M1 p. 24, Weber' : fuente);
  if (caso === 'moodyRibbens') coeficiente('t (s)', datos.t, 'M1 pp. 67–68 (1 s en el Ej. 5)');
  r.avisos.push('El caudal extraído por metro debe ser menor que el que suministra el acuífero (M1 p. 22).');
  componentesGaleria(datos, r, coeficiente);
  const { fcc } = r.cambioClimatico;
  if (fcc != null) {
    if (datos.h === undefined) {
      informarCambioClimatico(r, 'este método no dispone de la carga H − h para verificar el escenario.');
    } else {
      // Reducción de H − h como criterio de escenario, sujeto a verificación.
      const carga = (datos.H - datos.h) * (1 - fcc / 100);
      const escenario = { avisos: [], errores: [] };
      const qReducido = caudalGaleria(caso, { ...datos, H: datos.h + carga }, escenario, () => {});
      if (positivo(qReducido * Ldis)) {
        informarCambioClimatico(r, `carga H − h disponible de ${numeroVisible(carga)} m (criterio a verificar)`,
          qReducido * Ldis, datos.Qdis);
      } else {
        informarCambioClimatico(r, 'la carga reducida queda fuera del dominio del método.');
      }
    }
  }
}

function conductividadGaleria(e = {}) {
  const { metodo } = e;
  const avisos = [];
  const { Q, R, r, H, H_lejano, H_cercano, rImagen, Ha, ho, h1, h2, dt, t1, t2, X, L, ha, hd } =
    Object.fromEntries(Object.entries(e).filter(([campo]) => campo !== 'metodo')
      .map(([campo, valor]) => [campo, opcional(valor)]));
  let kf, fuente, A;
  switch (metodo) {
    case 'thiem':
      fuente = 'M1 p. 33 y Anexo III, pp. 72–73';
      if ([Q, R, r, H_lejano, H_cercano].every(positivo) && R > r && H_lejano > H_cercano) {
        kf = Q * Math.log(R / r) / (Math.PI * (H_lejano ** 2 - H_cercano ** 2));
      }
      break;
    case 'imagenes':
      fuente = 'M1 pp. 34–35';
      if ([Q, rImagen, r, H, Ha].every(positivo) && rImagen > r && H > Ha) {
        kf = Q * Math.log(rImagen / r) / (2 * Math.PI * H * (H - Ha));
      }
      break;
    case 'tuboAbierto':
      fuente = 'M1 p. 36';
      if ([r, ho, dt].every(positivo) && h1 >= 0 && ho > h1) {
        kf = r * Math.log((ho + r / 2) / (h1 + r / 2)) / (2 * dt);
      }
      break;
    case 'kirkham': {
      fuente = 'M1 p. 38 y Anexo III, pp. 76–77';
      A = opcional(e.A);
      if (A === undefined && positivo(r) && positivo(H)) {
        const radioCm = 100 * r;
        const cavidadCm = 100 * H;
        if (radioCm >= 1.5 && radioCm <= 6 && cavidadCm >= 5 && cavidadCm <= 100) {
          A = -(0.0005 * radioCm + 0.003) * cavidadCm ** 2
            + (0.15 * radioCm + 1.6) * cavidadCm + 6.5 * radioCm + 5.4;
        } else {
          A = Math.PI * (2 * Math.SQRT2 * radioCm + cavidadCm / Math.SQRT2 - 1);
          avisos.push('Se usa la aproximación 1 del factor A (M1 p. 38; rango: r de 1,25 a 5 cm y H de 2,5 a 10 cm).');
        }
      }
      if ([r, h1, h2, A].every(positivo) && h1 > h2 && t1 >= 0 && t2 > t1) {
        kf = Math.PI * (100 * r) ** 2 * Math.log(h1 / h2) / (A * (t2 - t1)) / 100;
      }
      break;
    }
    case 'piloto':
      fuente = 'M1 p. 78';
      if ([Q, X, L, ha].every(positivo) && hd >= 0 && ha > hd) {
        kf = 2 * Q * X / (L * (ha ** 2 - hd ** 2));
      }
      break;
    default:
      return { ok: false, errores: ['Método de conductividad desconocido.'], avisos };
  }
  const kfMd = kf * 86400;
  if (!positivo(kfMd)) return { ok: false, metodo, fuente, errores: ['Datos fuera del dominio del ensayo.'], avisos };
  const clases = [[1e-4, 'Acuícludo'], [1e-2, 'Acuitardo'], [1, 'Acuífero pobre'],
    [10 ** 2.5, 'Acuífero de regular a bueno'], [1e5, 'Acuífero excelente']];
  const calificacion = kfMd < 1e-6 || kfMd > 1e5
    ? null : clases.find(([limite], indice) => kfMd < limite || indice === clases.length - 1)[1];
  if (!calificacion) avisos.push('Conductividad fuera del rango del Cuadro 7.1 (M1 p. 31).');
  return { ok: true, metodo, kf, kfMd, calificacion, fuente, fuenteCalificacion: 'M1 p. 31', A, errores: [], avisos };
}

const MODELOS = { lateral, tirolesa, galeria };

function resultadosFinitos(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor);
  return valor == null || typeof valor !== 'object' || Object.values(valor).every(resultadosFinitos);
}

function calcularToma(e = {}) {
  const tipo = e?.tipo;
  const r = { ok: false, tipo, errores: [], avisos: [], coeficientes: [], entrada: {}, muros: [] };
  function coeficiente(nombre, valor, fuente, estado = 'SELECCIONADO') {
    r.coeficientes.push({ nombre, valor, fuente, estado });
  }
  if (Object.hasOwn(MODELOS, tipo)) {
    const fcc = opcional(e.fcc);
    if (fcc !== undefined && !(Number.isFinite(fcc) && fcc >= 0 && fcc <= 80)) {
      r.errores.push('La reducción de caudal por cambio climático debe estar entre 0 y 80 %.');
      return r;
    }
    r.cambioClimatico = { fcc, referencia: REFERENCIA_CLIMATICA };
    if (fcc === undefined) {
      r.cambioClimatico.resultado = AVISO_SIN_FCC;
    }
    MODELOS[tipo](e, r, coeficiente);
    if (fcc !== undefined) r.entrada.fcc = fcc;
  } else {
    r.errores.push('Tipo de obra de toma desconocido.');
  }
  if (!r.errores.length && !resultadosFinitos(r)) {
    r.errores.push('Los datos quedan fuera del rango numérico de cálculo.');
  }
  r.ok = r.errores.length === 0;
  return r;
}

module.exports = { calcularToma, calcularColchon, conductividadGaleria, CASOS_GALERIA };
