const todos = {
  A: { Q: 0.5, S: 0.001, z: 1, revestimiento: 'concreto', modo: 'eficiente' },
  B: { Q: 10, S: 0.0005, z: 2, revestimiento: 'tierra', modo: 'fijo', b: 3 },
  C: { Q: 0.05, S: 0.002, z: 1, revestimiento: 'concreto', modo: 'eficiente' },
  D: { seccion: 'rectangular', revestimiento: 'mamposteria', Q: 1, S: 0.001 },
  E: { seccion: 'triangular', revestimiento: 'geomembrana', Q: 0.2, S: 0.002, z: 1.5 },
  F: { seccion: 'circular', revestimiento: 'concreto', Q: 1, S: 0.001 },
  G: { seccion: 'trapezoidal', revestimiento: 'tierra', suelo: 'arena_fina', Q: 0.3, S: 0.0005, z: 3 },
  H: { seccion: 'trapezoidal', revestimiento: 'gaviones', Q: 5, S: 0.002, z: 1.5 },
  I: { seccion: 'parabolica', revestimiento: 'concreto', Q: 0.8, S: 0.001 },
};

const { A, B, C } = todos;
module.exports = { A, B, C };
// canal.test.js enumera las exportaciones y solo tiene referencias exactas para A, B y C.
Object.defineProperty(module.exports, 'todos', { value: todos, enumerable: false });

const { calcularAforo, resolverCarga, resolverAbertura } = require('../src/calc/aforos');
const { calcularToma } = require('../src/calc/tomas');
const { calcularEscalonada, calcularCaidaVertical } = require('../src/calc/rapidas');
const aforos = [
  [calcularAforo({ tipo: 'francis', L: 1, h: 0.2 }), 'VERTEDERO RECTANGULAR FRANCIS', 'L = 1.000 m'],
  [resolverCarga({ tipo: 'thomson', Q: 0.2 }), 'VERTEDERO TRIANGULAR THOMSON', '90°'],
  [resolverAbertura({ b: 2, y1: 1.5, Q: 1 }), 'COMPUERTA DE FONDO', 'Cc·a'],
  [calcularAforo({ tipo: 'orificio', diametro: 0.2, h: 0.4 }), 'ORIFICIO DE PARED DELGADA', 'h = 0.400 m'],
  [calcularAforo({ tipo: 'orificio', forma: 'rectangular', ancho: 0.3, alto: 0.15, h: 0.4 }),
    'ORIFICIO DE PARED DELGADA', '0.300 m'],
  [calcularAforo({ tipo: 'parshall', W: 0.3048, Ha: 0.2 }), 'AFORADOR PARSHALL', 'CORTE C–C · GARGANTA'],
  [calcularAforo({ tipo: 'creager', L: 10, h: 1, P: 4, Hd: 1 }), 'VERTEDERO DE CIMACIO CREAGER (PERFIL WES)', 'L′'],
  [calcularAforo({ tipo: 'crestaAncha', b: 2, Lc: 1, h: 0.30, P: 0.5 }), 'VERTEDERO DE CRESTA ANCHA', 'yc'],
  [calcularAforo({ tipo: 'lateral', B: 2, P: 0.5, Q1: 2, y1: 1, L: 1, Cm: 0.6 }), 'VERTEDERO LATERAL', 'Superficie esquemática'],
];
const tirolesa = calcularToma({ tipo: 'tirolesa', a: 0.02, t: 0.0254, alfa: 20,
  mu: 0.62, b: 5, L: 0.30, Qmax: 0.15, Brio: 5, Qdis: 0.20 });
const galeria = calcularToma({ tipo: 'galeria', K: 1e-3, H: 4, h: 1, R: 50, Lgaleria: 20 });
const galeriaCepis = calcularToma({ tipo: 'galeria', caso: 'superior', K: 0.0005,
  H: 15, s: 2, r: 0.1, i: 0.112, Lgaleria: 100, NEestiaje: 1.5 });
const escalonada = calcularEscalonada({ Q: 0.20583255, b: 0.6, h: 0.5, l: 0.6667, alturaTotal: 1 });
const caida = calcularCaidaVertical({ Q: 1, b: 1, dz: 2 });

Object.defineProperty(module.exports, 'obras', {
  value: { aforos, tirolesa, galeria, galeriaCepis, escalonada, caida },
});
