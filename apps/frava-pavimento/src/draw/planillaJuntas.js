const { calcularPasadores } = require('../calc/pasadores');
const { calcularAmarre } = require('../calc/amarre');
const { errorVia } = require('./civil3dPavimento');
const { ESCALAS } = require('../../../frava-canal/src/draw/laminaA3');

const RETIRO = 0.40;

// Una única distribución para la planta y el cómputo por kilómetro.
function calcularJuntasPlano({ via, L, pasadores, amarre }) {
  const errores = [];
  const error = errorVia({ carriles: via?.carriles, anchoCarril: via?.anchoCarril, bombeo: 0, berma: 0 });
  if (error) errores.push(error);
  if (!Number.isFinite(L) || L < 2 * RETIRO) errores.push('La longitud de losa debe ser de al menos 0,80 m.');
  if (pasadores?.h !== amarre?.h) errores.push('Los espesores de losa h deben coincidir.');
  if (pasadores?.ancho !== undefined && pasadores.ancho !== via?.anchoCarril) {
    errores.push('El ancho de pasadores debe coincidir con el ancho de carril.');
  }
  const p = calcularPasadores({ ancho: via?.anchoCarril, ...pasadores });
  const a = calcularAmarre(amarre);
  errores.push(...p.errores, ...a.errores);
  const escalaMinima = Math.max(3 * L / 228, via?.carriles * via?.anchoCarril / 88) * 1000;
  if (escalaMinima > ESCALAS.at(-1)) errores.push('La planta excede la escala disponible para A3.');
  if (errores.length) return { ok: false, errores: [...new Set(errores)] };

  const { pasadores: n, diametroTabla, longitudTabla } = p.resultado;
  const { longitud, separacion } = a.resultado;
  const nt = Math.floor((L - 2 * RETIRO) / separacion + 1e-9) + 1;
  return { ok: true, errores, resultado: {
    ...via, L, escalaMinima, pasadores, amarre, rp: p.resultado, ra: a.resultado,
    pasador: { diametro: pasadores.diametro ?? diametroTabla, separacion: pasadores.separacion ?? 0.30,
      longitud: longitudTabla, cantidad: n },
    barra: { diametro: amarre.diametro ?? 12.7, separacion, longitud, cantidad: nt },
  } };
}

function planillaJuntas({ L, carriles, pasador, barra }) {
  const losas = Math.ceil(1000 / L - 1e-9);
  const filas = ['Elemento,Diametro_mm,Separacion_m,Longitud_m,Cantidad_por_km,Peso_kg_por_km'];
  let total = 0;
  function agregar(nombre, { diametro, separacion, longitud, cantidad }, multiplicador) {
    const n = losas * multiplicador * cantidad;
    const peso = n * longitud * Math.PI * (diametro / 1000) ** 2 / 4 * 7850;
    total += peso;
    filas.push([nombre, diametro, +separacion.toFixed(6), longitud, n, peso.toFixed(2)].join(','));
  }
  agregar('Pasadores', pasador, carriles);
  if (carriles > 1) agregar('Barras de amarre', barra, carriles - 1);
  filas.push('Total,,,,,' + total.toFixed(2));
  return filas.join('\r\n') + '\r\n';
}

module.exports = { calcularJuntasPlano, planillaJuntas, RETIRO };
