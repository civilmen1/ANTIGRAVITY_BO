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
