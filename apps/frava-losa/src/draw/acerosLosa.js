const { areaBarra } = require('../../../frava-viga/src/calc/seccion');
const { esquemaBordes } = require('./memoriaPanel');

// La memoria solo exporta el esquema. Sus cuatro trazos siguen el orden N, E, S, O.
function bordesContinuos(caso) {
  const trazos = [...esquemaBordes(caso).matchAll(/<path\b[^>]*stroke-width="(6|1\.5)"/g)];
  if (trazos.length !== 4) throw new Error('No se reconocen los bordes del esquema de la memoria.');
  return [...'NESO'].filter((_, i) => trazos[i][1] === '6');
}

function errorPlano(calculo, extension) {
  if (!calculo.ok) return calculo.errores.join(' ');
  if (!Number.isFinite(extension) || extension <= 0 || extension > calculo.entrada.la / 2) {
    return 'Indique una extensión superior mayor que cero y no mayor que la mitad de la luz corta.';
  }
  if (Object.values(calculo.resultado.armado).some(f => f && !f.s)) {
    return 'No hay una separación viable para todas las barras del panel.';
  }
}

function armadoLosa(calculo, extension) {
  const error = errorPlano(calculo, extension);
  if (error) throw new Error(error);
  const { entrada: d, resultado: r } = calculo;
  const { la, lb, diametro = 10 } = d;
  const continuos = bordesContinuos(d.caso);
  const barras = [];
  function agregar(posicion, clave, bordes, longitud) {
    if (!bordes.length) return;
    const { s, M } = r.armado[clave];
    const vertical = clave.startsWith('a');
    const reparto = vertical ? lb : la;
    const cantidad = bordes.length * (Math.floor(reparto * 1000 / s + 1e-9) + 1);
    barras.push({ posicion, vertical, bordes, longitud, cantidad, s, M });
  }
  agregar('Inferior corta', 'aPos', [null], la);
  agregar('Inferior larga', 'bPos', [null], lb);
  for (const [nombre, eje, lados] of [['corta', 'a', ['N', 'S']], ['larga', 'b', ['E', 'O']]]) {
    agregar('Superior ' + nombre + ' continua', eje + 'Neg', lados.filter(b => continuos.includes(b)), extension);
    agregar('Superior ' + nombre + ' discontinua', eje + 'NegDiscontinuo', lados.filter(b => !continuos.includes(b)), extension);
  }
  return { d, r, diametro, extension, continuos, barras };
}

function acerosLosaCsv({ barras, diametro }) {
  const kgMetro = areaBarra(diametro) * 7850 / 1e6;
  const filas = ['Posicion,Diametro_mm,Cantidad,Longitud_m,Peso_kg'];
  let total = 0;
  for (const { posicion, cantidad, longitud } of barras) {
    const peso = cantidad * longitud * kgMetro;
    total += peso;
    filas.push([posicion, diametro, cantidad, longitud.toFixed(2), peso.toFixed(1)].join(','));
  }
  return [...filas, 'Total,,,,' + total.toFixed(1)].join('\n') + '\n';
}

module.exports = { errorPlano, armadoLosa, acerosLosaCsv };
