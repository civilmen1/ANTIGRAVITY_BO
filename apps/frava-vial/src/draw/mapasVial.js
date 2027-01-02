const { calcularCajonEstructura } = require('../calc/cajonEstructura');
const { calcularCajonHidraulica } = require('../calc/cajonHidraulica');
const { calcularCuneta } = require('../calc/cuneta');

const motores = { cajon: calcularCajonHidraulica, cuneta: calcularCuneta, estructura: calcularCajonEstructura };
const idsMapas = tipo => ({ cajon: ['carga', 'velocidad'], cuneta: ['tirante', 'velocidad'], estructura: ['corte'] })[tipo] ?? [];
const eje = (nombre, unidad, decimales = 2) => ({ nombre, unidad, decimales });
const uso = r => Math.max(...Object.values(r.elementos).filter(e => e.phiVc).map(e => e.Vu / e.phiVc));

// El centro es exactamente el dato ingresado. Para pendiente o relleno nulos se barre desde cero.
function rango(base, mitad, amplitud = .3) {
  return Array.from({ length: 2 * mitad + 1 }, (_, i) =>
    base === 0 ? i / (2 * mitad) : base * (1 + amplitud * (i - mitad) / mitad));
}

function mapa(tipo, { entrada: d, resultado: r }, id) {
  const corte = id === 'corte', carga = id === 'carga', tirante = id === 'tirante', cuneta = tipo === 'cuneta';
  const X = corte ? 'relleno' : carga ? 'B' : cuneta ? 'SL' : 'S';
  const Y = corte ? 'espesorLosaSuperior' : 'Q';
  const escala = { x: corte || carga ? 1 : .01, y: 1, valor: tirante ? .01 : 1 };
  const punto = { x: d[X] / escala.x, y: d[Y] ?? r.Qd / (d.fClima ?? 1), texto: 'Diseño' };
  const mitad = corte ? (d.celdas >= 4 ? 3 : 4) : 6;
  const xs = rango(punto.x, mitad, carga ? .5 : .3);
  const ys = rango(punto.y, mitad, corte ? .45 : .5);
  const leer = corte ? uso : s => s[carga ? 'HW' : tirante ? 'y' : cuneta ? 'V' : 'vSalida'];
  const valores = ys.map(y => xs.map(x => {
    const s = x === punto.x && y === punto.y ? r :
      motores[tipo]({ ...d, [X]: x * escala.x, [Y]: y }).resultado;
    const v = s && leer(s) / escala.valor;
    return Number.isFinite(v) ? v : null;
  }));
  const [titulo, magnitud, unidad, umbral, texto] = corte
    ? ['Uso máximo por cortante', 'Vu/φVc', '–', 1, 'Límite']
    : carga ? ['Carga aguas arriba', 'HW', 'm', d.HWadm, 'HWadm']
    : tirante ? ['Tirante de la cuneta', 'y', 'cm', d.h, 'h']
    : cuneta ? ['Velocidad en la cuneta', 'V', 'm/s']
    : ['Velocidad de salida', 'Vs', 'm/s', d.vAdm, 'vAdm'];
  const limite = umbral == null ? undefined : { valor: umbral / escala.valor, texto };
  const fijos = corte ? 'Luz, altura, muros, losa inferior y materiales fijos.' :
    (carga ? 'Altura, pendiente, longitud y entrada fijas.' : 'Sección y rugosidad fijas.') +
    ' Q se expresa antes del factor climático constante.';
  const lectura = corte ? ' La línea de uso 1.00 separa la demanda admisible de la que supera la resistencia.' :
    limite ? ' Por encima de ' + texto + ' = ' + limite.valor.toFixed(2) +
    ' ' + unidad + (tirante ? ' hay desborde.' : ' se supera el límite.') :
    ' Las zonas más oscuras indican valores mayores.';
  return { id, titulo, magnitud, unidad, escala, punto, limite, xs, ys, valores, decimales: 2,
    ejeX: corte ? eje('Relleno', 'm') : carga ? eje('Ancho B', 'm') : eje('Pendiente ' + X, '%'),
    ejeY: corte ? eje('Losa superior', 'm') : eje('Q', 'm³/s', 3), nota: fijos + lectura };
}

function mapasVial(tipo, caso, id) {
  if (!caso?.ok || !caso.entrada || !caso.resultado) return [];
  return idsMapas(tipo).filter(k => !id || k === id).map(k => mapa(tipo, caso, k));
}

module.exports = { mapasVial, idsMapas };
