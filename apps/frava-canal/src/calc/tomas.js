// Obras de toma en unidades SI.
const { resolverCarga } = require('./aforos');
const { G, alturaMuro, DATOS_MURO_USBR } = require('./canal');
const { calcularResalto } = require('./resalto');
const { propiedades } = require('./secciones');

const KROCHIN = 'Krochin, Diseño Hidráulico, 2.ª ed., EPN';
const CARGACHI = 'Planilla Bocatoma Cargachi, GTZ (1989) y Krochin';
const FRENCH = 'French, Hidráulica de canales abiertos, ec. 6.4.28 y Chow (1959)';
const DUPUIT = 'Dupuit (1863), dren en acuífero libre con aporte bilateral';
const USUARIO = 'Dato de entrada del usuario';
const RAD = Math.PI / 180;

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
  const b = Q / (K * s * M * H ** 1.5);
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
    r.transicion = transicion(B, anchoCanal, 12.5 * RAD);
    coeficiente('Ángulo de transición (°)', 12.5, KROCHIN + ', ec. 5.2, criterio USBR');
  }
  if (e.azud != null) calcularAzud(e.azud, r, coeficiente);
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
  const hcr = Math.cbrt((Qdis / b) ** 2 / G);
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

function galeria(e, r, coeficiente) {
  const { errores, avisos } = r;
  const { K, H, h, R, Lgaleria } = Object.fromEntries(
    ['K', 'H', 'h', 'R', 'Lgaleria'].map((campo) => [campo, Number(e[campo])]),
  );
  const Qdis = opcional(e.Qdis);
  r.entrada = { K, H, h, R, Lgaleria, Qdis };
  if (![K, H, h, R, Lgaleria].every(positivo) || H <= h || (Qdis !== undefined && !positivo(Qdis))) {
    errores.push('Los datos deben ser positivos y finitos, con H > h.');
    return;
  }
  const q = K * (H - h) * (H + h) / R;
  Object.assign(r, { q, Q: q * Lgaleria, ...(Qdis !== undefined && { Lnecesaria: Qdis / q }) });
  coeficiente('K (m/s)', K, USUARIO + ', prueba de bombeo');
  coeficiente('R (m)', R, USUARIO + ', prueba de bombeo');
  coeficiente('Aportes laterales', 2, DUPUIT + ', verificar con el estudio hidrogeológico');
  avisos.push('K y R deben salir de una prueba de bombeo',
    'Dupuit supone acuífero libre homogéneo, dren que penetra hasta la base',
    'La galería filtrante no tiene muros: no aplica');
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
    MODELOS[tipo](e, r, coeficiente);
  } else {
    r.errores.push('Tipo de obra de toma desconocido.');
  }
  if (!r.errores.length && !resultadosFinitos(r)) {
    r.errores.push('Los datos quedan fuera del rango numérico de cálculo.');
  }
  r.ok = r.errores.length === 0;
  return r;
}

module.exports = { calcularToma, calcularColchon };
