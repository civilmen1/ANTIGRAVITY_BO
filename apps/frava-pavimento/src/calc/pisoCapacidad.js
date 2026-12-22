const { radioRigidez } = require('./losa');
const { PI, sqrt, min, max } = Math;

// TR34 según BarChip, rev. 5, ec. 4-1 a 4-27. mm, MPa y kN.
function propiedades({ fck, k, fR1, fR4 }, h) {
  const fctm = 0.3 * fck ** (2 / 3);
  const Ecm = 22000 * ((fck + 8) / 10) ** 0.3;
  const fctdfl = fctm * (1.6 - h / 1000) / 1.5;
  const l = 1000 * radioRigidez({ h: h / 1000, E: Ecm / 1000, nu: 0.2, k }, []);
  const lambda = 1000 * (3 * k / 1000 / (Ecm * h ** 3)) ** 0.25;
  const Mn = fctdfl * h ** 2 / 6000;
  const Mp = h ** 2 * (0.29 * 0.37 * fR4 + 0.16 * 0.45 * fR1) / 1500;
  return { h, fctm, Ecm, fctdfl, l, lambda, Mn, Mp };
}

const cortante = (fck, d) => 0.035 * min(2, 1 + sqrt(200 / d)) ** 1.5 * sqrt(fck);

function capacidadPasador({ junta, fck }, h) {
  if (junta?.pasador == null) return null;
  const { pasador: d, e = 5 } = junta;
  const fcd = fck / 1.5, fyd = 500 / 1.15;
  const alpha = 3 * e * sqrt(fcd / fyd) / d;
  const corte = 0.6 * fyd * 0.9 * PI * d ** 2 / 4000;
  const aplastamiento = d ** 2 * sqrt(fcd * fyd) * (sqrt(1 + alpha ** 2) - alpha) / 1000;
  const estallido = cortante(fck, h / 2) * (8 * d + PI * h / 2) * h / 2000;
  return { corte, aplastamiento, estallido, capacidad: min(corte, aplastamiento, estallido) };
}

function flexion({ h, l, Mn, Mp, pasador }, { b, x, y, apoyos, ubicacion }, junta) {
  const agrupada = apoyos === 2 && x <= 2 * h;
  if (apoyos === 4 && min(x, y) <= 2 * h) throw new RangeError('Los cuatro apoyos requieren separaciones mayores que 2h.');
  const a = b / sqrt(PI);
  const radio = agrupada ? sqrt((b ** 2 + 2 * a * x) / PI) : a;
  if (radio >= l) throw new RangeError('El radio del área cargada debe ser menor que l.');
  const r = radio / l, M = Mp + Mn;
  const interpolar = (p0, p2) => p0 + (p2 - p0) * min(r / 0.2, 1);
  const grupo = distancia => interpolar((2 * PI + 1.8 * distancia / l) * M,
    (4 * PI / (1 - r / 3) + 1.8 * distancia / (l - radio / 2)) * M);
  const simple = grupo(0);
  const doble = distancia => min(grupo(distancia), 2 * simple);
  let interior = simple;
  if (apoyos === 2 && !agrupada) interior = doble(x);
  if (apoyos === 4) interior = min(grupo(x + y), 4 * simple, 2 * doble(min(x, y)));
  const libre = interpolar(PI * M / 2 + 2 * Mn, (PI * M + 4 * Mn) / (1 - 2 * r / 3));
  const borde = apoyos === 2 && !agrupada ? interior * min(1, libre / simple) : libre;
  let capacidad = interior;
  if (ubicacion === 'borde') capacidad = borde;
  if (ubicacion === 'esquina') capacidad = interpolar(2 * Mn, 4 * Mn / (1 - r));
  if (ubicacion === 'junta') {
    const Y = pasador?.capacidad ?? 0;
    const transferida = junta.tipo === 'serrada' ? borde / 0.85 + Y : borde + Y * 1.8 * l / (junta.separacion ?? 300);
    capacidad = min(transferida, interior, 2 * borde);
  }
  return { radio, agrupada, capacidad, interior, borde };
}

// Por apoyo, aun cuando se unifican las áreas para flexión.
function punzon(fck, { h, l }, { b, ubicacion }, P) {
  const d = 0.75 * h;
  const [m, t, k1, k2] = ubicacion === 'interior' ? [4, 4, 1.4, 0.47 * 2]
    : ubicacion === 'esquina' ? [2, 1, 0, 0] : [3, 2, 2.4, 0.8 * 3];
  const cara = 0.3 * fck / 1.5 * (1 - fck / 250) * m * b * d / 1000;
  const perimetro = cortante(fck, d) * (m * b + t * PI * d) * d / 1000;
  const reaccion = P * (k1 * (d / l) ** 2 + (b / sqrt(PI) / l < 0.2 ? k2 * b * d / l ** 2 : 0));
  return { cara, perimetro, reaccion, relacion: max(P / cara, (P - reaccion) / perimetro) };
}

module.exports = { propiedades, capacidadPasador, flexion, punzon };
