const { positivo } = require('../../../frava-agua/src/calc/tanque');
const { exigir } = require('../../../frava-muro/src/calc/empujes');
const { resolverViga } = require('./observaciones');
const { seccionT, validarForma } = require('./seccionT');
const { candidatosFlexion } = require('./flexionT');
const { parametrosServicio, flechaSeccion } = require('./flechaT');

function primeraSolucion(datos, sec, fc, servicio) {
  const { pasoAltura: paso = 50, alturaMaxima, diametros, pesoUnitario, apoyo, fy,
    recubrimiento, estribo, separacionCapas } = datos;
  const { L, km, hMinimo, wL, limiteViva, limiteTotal } = servicio;
  const bw = sec.forma === 'rectangular' ? sec.b : sec.bw;
  const hf = sec.forma === 'rectangular' ? 0 : sec.hf;
  const inicio = Math.max(Math.ceil(hMinimo / paso - 1e-9), Math.floor(hf / paso) + 1);
  const fin = Math.floor((alturaMaxima + 1e-9) / paso);
  exigir(Number.isSafeInteger(fin), 'Revise el paso y la altura máxima.');
  for (let i = inicio; i <= fin; i++) {
    const h = i * paso;
    const volumen = bw * h / 1e6;
    const pesoPropio = pesoUnitario * volumen;
    const wD = servicio.wD + pesoPropio;
    const wu = Math.max(1.4 * wD, 1.2 * wD + 1.6 * wL);
    const Mu = km * wu * L ** 2;
    const Vu = wu * L / (apoyo === 'simple' ? 2 : 1);
    for (const diametro of diametros) {
      let s;
      try {
        s = seccionT({ ...sec, L, h, fc, fy, recubrimiento, estribo, separacionCapas, diametro });
      } catch (error) {
        if (error instanceof RangeError) continue;
        throw error;
      }
      for (const fx of candidatosFlexion(s, Mu)) {
        if (!fx.cumple) continue;
        // C.11-3 y C.11.4.7.9 con Vu en el apoyo y d del centroide de las capas.
        const factor = Math.min(Math.sqrt(fc), 8.3) * bw * fx.d / 1000;
        if (Math.max(0, Vu / 0.75 - 0.17 * factor) > 0.66 * factor) continue;
        const fl = flechaSeccion(s, fx, { ...servicio, wD });
        if (!fl.cumple) continue;
        const { barras, AsProvisto, phiMn, et } = fx;
        return { estado: 'cumple', bw, bf: s.bf, h, pesoPropio, wu, Mu, Vu, diametro, barras,
          AsProvisto, phiMn, et, flechaViva: fl.flechaViva, flechaTotal: fl.flechaTotal,
          limiteViva, limiteTotal, volumen, acero: AsProvisto * 7850 / 1e6 };
      }
    }
  }
  return { estado: 'sin solución' };
}

function resolverAlternativas(datos) {
  const { L, apoyo, wL, pesoUnitario, alturaMaxima, pasoAltura = 50, hormigones, secciones, diametros } = datos;
  exigir(positivo(L) && L <= 15, 'La luz debe ser positiva y no superar 15 m.');
  exigir(apoyo !== undefined && wL !== undefined, 'Indique el apoyo y la carga viva.');
  exigir([pesoUnitario, alturaMaxima, pasoAltura].every(positivo), 'Se requieren peso unitario, altura máxima y paso positivos.');
  exigir([hormigones, secciones, diametros].every(lista => Array.isArray(lista) && lista.length),
    'Indique al menos un hormigón, una sección y un diámetro.');
  for (const sec of secciones) {
    validarForma(sec?.forma, apoyo);
    exigir(positivo(sec.forma === 'rectangular' ? sec.b : sec.bw) &&
      (sec.forma === 'rectangular' || positivo(sec.hf)), 'Revise el ancho y el espesor del ala.');
  }
  const servicio = parametrosServicio(datos);
  const filas = [];
  for (const hg of hormigones) {
    exigir(typeof hg?.nombre === 'string' && Number.isFinite(hg.fc), 'Indique el nombre y la resistencia del hormigón.');
    for (const [seccion, sec] of secciones.entries()) {
      const solucion = hg.fc < 17 ? { estado: 'no admisible' } : primeraSolucion(datos, sec, hg.fc, servicio);
      filas.push({ hormigon: hg.nombre, fc: hg.fc, seccion, forma: sec.forma, ...solucion });
    }
  }
  return { filas };
}

const calcularAlternativas = datos => resolverViga('alternativas', datos, resolverAlternativas);
module.exports = { calcularAlternativas };
