const { fabricante, fechasFichas } = require('./catalogoSobopret');
const norma = 'ACI 318-08, según el texto de NSR-10 Título C';
const franjas = {
  aNeg: 'negativo en la luz corta',
  aPos: 'positivo en la luz corta',
  aNegDiscontinuo: 'negativo de borde discontinuo en la luz corta',
  bNeg: 'negativo en la luz larga',
  bPos: 'positivo en la luz larga',
  bNegDiscontinuo: 'negativo de borde discontinuo en la luz larga',
};

function notasTramo(tramo) {
  const notas = [norma + '.', 'Se exige el espesor mínimo de la tabla C.9.5(a) porque no se calculan flechas.'];
  if (tramo === 'extremo' || tramo === 'interior') notas.push(
    'C.13.5.5.3 (b), (c) y (e). El calculista debe verificar que el vano mayor no exceda al adyacente menor en más del 20 %, que las cargas sean uniformemente distribuidas y que los elementos sean prismáticos.',
    'Para momentos negativos se supone que la luz ingresada representa el promedio de las luces libres adyacentes. No se redistribuyen los momentos aproximados.');
  return notas;
}

const notasNervada = [
  'Los límites dimensionales son los de NSR-10 C.8.13, que la propia norma declara distintos de los de ACI 318.',
  'Para el límite de cinco veces el ancho promedio se adopta la altura total de la losa por ser más exigente (C.8.13.2).',
  'Por integridad estructural se requiere al menos una barra inferior continua y anclada en los apoyos discontinuos (C.7.13.2.1).',
  'La vigueta de repartición se diseña aparte a flexión y cortante para transferir la carga total del nervio a los dos adyacentes (C.8.13.3.2).',
  'Si la geometría no cumple, se debe diseñar como losa y vigas (C.8.13.4).',
];

const notasVigueta = [
  `Fichas técnicas SOBOPRET de ${fabricante} de ${fechasFichas.join(' y ')}. Tramo simplemente apoyado.`,
  'La ficha no aclara si el momento de tabla es resistente o admisible. Por eso se compara con el momento mayorado.',
  'SOBOCE no publica el cortante por serie. Se estima sin contar el pretensado según NSR-10 C.11.2.1.1, con una altura útil del 80 % del espesor según C.11.3.1. El fabricante debe confirmar esta estimación.',
  'No se verifican la flecha, la contraflecha, los momentos negativos ni el apuntalamiento. El fabricante debe confirmar estos aspectos.',
];

module.exports = { norma, franjas, notasTramo, notasNervada, notasVigueta };
