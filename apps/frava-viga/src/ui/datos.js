const { diametroPielInicial } = require('../calc/detalle');
const { valoresNumericos } = require('../../../frava-agua/src/ui/datosPoblacion');
const { calcularFlexion } = require('../calc/flexion');
const { calcularCortante } = require('../calc/cortante');
const { calcularFlecha } = require('../calc/flecha');
const { resolverViga } = require('../calc/observaciones');
const { calcularFlexionT } = require('../calc/flexionT');
const { calcularFlechaT } = require('../calc/flechaT');
const { calcularAlternativas } = require('../calc/alternativas');

const { calcularSismica } = require('../calc/vigaSismica');
const { calcularTorsion } = require('../calc/torsion');
const motores = {
  torsion: calcularTorsion,
  sismica: calcularSismica,
  flexion: calcularFlexion, cortante: calcularCortante, flecha: calcularFlecha,
  flexionT: calcularFlexionT, flechaT: calcularFlechaT, alternativas: calcularAlternativas,
};
const base = { b: 300, h: 500, fc: 25, fy: 420, recubrimiento: 40, estribo: 10, diametro: 16 };
const inicial = {
  flexion: { ...base, Mu: 150 },
  cortante: { ...base, Vu: 180, fyt: 420, ramas: 2 },
  flecha: { ...base, diametro: 20, L: 6, wD: 15, wL: 10, barras: 4, fraccionSostenida: 0,
    xi: 2, AsCompresion: 0, limiteViva: 360, limiteTotal: 240 },
};

const materiales = { fy: 420, recubrimiento: 40, estribo: 10, separacionCapas: 25 };
const { fraccionSostenida, xi, limiteViva, limiteTotal } = inicial.flecha;
const servicio = { fraccionSostenida, xi, limiteViva, limiteTotal };
const t8 = { forma: 'T', bw: 300, h: 600, hf: 100, L: 8, alaLibre: 2700, fc: 21, ...materiales, diametro: 25 };
const resistencias = [10, 12.5, 15, 17.5, 20, 21, 25, 30, 35];
const hormigon = fc => ({ nombre: 'H-' + String(fc).replace('.', ','), fc });
const inicialV2 = {
  torsion: { ...base, fc: 21, fyt: 420, ramas: 2, diametro: 20, diametroTorsion: 12,
    caraTraccion: 'superior', Mu: 100, Vu: 90, Tu: 15, origen: 'equilibrio', ladosAla: 0, hf: 150 },
  sismica: { disipacion: 'moderada', b: 300, h: 500, ln: 5.4, c1: 400, c2: 400, excentricidad: 0,
    fc: 21, fy: 420, fyt: 420, recubrimiento: 40, estribo: 10, ramas: 2,
    diametroSup: 20, nSupApoyo: 3, nSupCentro: 2, diametroInf: 20, nInfApoyo: 2, nInfCentro: 2,
    wu: 25, VuAnalisis: 100 },
  flexionT: { ...t8, Mu: 400 },
  flechaT: { ...t8, apoyo: 'simple', wD: 25, wL: 15, ...servicio, fraccionSostenida: 0.3, barras: [4, 2] },
  alternativas: { L: 12, apoyo: 'simple', wD: 18, wL: 12, pesoUnitario: 24, ...materiales,
    diametros: [20, 25, 32], pasoAltura: 50, alturaMaxima: 1500, ...servicio, fraccionSostenida: 0.3,
    hormigones: resistencias.map(hormigon), secciones: [300, 400].map(b => ({ forma: 'rectangular', b })) },
};

const campos = {
  Tu: ['Torque mayorado Tu', 'kN·m'], origen: ['Origen del torque'], ladosAla: ['Lados con ala'],
  caraTraccion: ['Cara en tracción'], diametroTorsion: ['Diámetro opuesto y lateral', 'mm'],
  disipacion: ['Capacidad de disipación'], ln: ['Luz libre ln', 'm'], c1: ['Columna paralela c1', 'mm'],
  c2: ['Columna perpendicular c2', 'mm'], excentricidad: ['Excentricidad', 'mm'],
  diametroSup: ['Diámetro superior', 'mm'], nSupApoyo: ['Superiores en cada apoyo'], nSupCentro: ['Superiores continuas'],
  diametroInf: ['Diámetro inferior', 'mm'], nInfApoyo: ['Inferiores continuas'], nInfCentro: ['Inferiores en el centro'],
  wu: ['Carga gravitacional mayorada wu', 'kN/m'], VuAnalisis: ['Cortante máximo del análisis', 'kN'],
  diametroPiel: ['Diámetro del acero de piel', 'mm'],
  forma: ['Forma'], apoyo: ['Apoyo'], bw: ['Ancho del alma bw', 'mm'], hf: ['Espesor del ala hf', 'mm'],
  bf: ['Ancho del ala bf', 'mm'], alaLibre: ['Distancia libre al alma vecina', 'mm'],
  separacionCapas: ['Separación libre entre capas', 'cm'], n1: ['Barras en la capa inferior'],
  n2: ['Barras en la segunda capa'], alturaMaxima: ['Altura máxima', 'mm'], pasoAltura: ['Paso de altura', 'mm'],
  pesoUnitario: ['Peso unitario', 'kN/m³'], diametros: ['Diámetros', 'mm'], hormigones: ['Hormigones'],
  secciones: ['Secciones', 'mm'], wDSinPeso: ['Carga muerta wD sin peso propio', 'kN/m'],
  b: ['Ancho b', 'mm'], h: ['Altura h', 'mm'], fc: ['Resistencia del hormigón f’c', 'MPa'],
  fy: ['Fluencia del acero fy', 'MPa'], recubrimiento: ['Recubrimiento', 'mm'],
  estribo: ['Diámetro del estribo', 'mm'], diametro: ['Diámetro de barra db', 'mm'],
  Mu: ['Momento mayorado Mu', 'kN·m'], barras: ['Barras de tracción'],
  Vu: ['Cortante mayorado Vu', 'kN'], fyt: ['Fluencia del estribo fyt', 'MPa'], ramas: ['Ramas del estribo'],
  L: ['Luz L', 'm'], wD: ['Carga muerta wD', 'kN/m'], wL: ['Carga viva wL', 'kN/m'],
  fraccionSostenida: ['Fracción sostenida de carga viva', '0 a 1'], xi: ['Factor de duración ξ'],
  AsCompresion: ['Acero de compresión As′', 'mm²'],
  limiteViva: ['Divisor de L para carga viva'], limiteTotal: ['Divisor de L para flecha total'],
};

function textoViga(datos) {
  const valores = { barras: '', diametroPiel: diametroPielInicial, ...datos };
  return Object.fromEntries(Object.entries(valores).map(([k, v]) => [k, String(v)]));
}

function calcular(tipo, datos) {
  if (tipo === 'costos') return require('./configCostos').calcular(datos);
  if (tipo === 'flechaT') datos = { apoyo: 'simple', ...servicio, ...datos };
  if (tipo === 'flechaT' || tipo === 'flexionT') datos = { separacionCapas: materiales.separacionCapas, ...datos };
  const claves = Object.keys(datos);
  const especiales = claves.filter(k => ['origen', 'caraTraccion', 'disipacion', 'forma', 'apoyo', 'secciones', 'hormigones', 'diametros'].includes(k)
    || (k === 'barras' && Array.isArray(datos[k])));
  const entrada = valoresNumericos(datos, claves.filter(k => !especiales.includes(k)));
  if (tipo === 'torsion' && entrada.ladosAla === 0) delete entrada.hf;
  for (const k of especiales) entrada[k] = datos[k];
  if (entrada.h > 900 && (tipo === 'flexion' || tipo === 'flexionT')) {
    if (!('diametroPiel' in entrada)) entrada.diametroPiel = diametroPielInicial;
  } else delete entrada.diametroPiel;
  if (tipo === 'flexion' && entrada.barras === undefined) delete entrada.barras;
  // Una casilla borrada debe producir un error, incluso si el motor tiene un valor por defecto.
  for (const k of Object.keys(entrada)) if (entrada[k] === undefined) entrada[k] = NaN;
  const salida = motores[tipo](entrada);
  salida.errores = salida.errores.map(t => t.replace('25 mm libres entre capas', '2.5 cm libres entre capas')
    .replace('separación de estribos resulta menor que 10 mm', 'separación de estribos resulta menor que 1 cm'));
  salida.avisos = salida.avisos.map(t => {
    if (t.startsWith('Paso viable')) return 'Paso viable en cm enteros. Aumente la sección o las ramas para alcanzar 1 cm (C.11.4.5).';
    if (t.startsWith('El acero provisto no alcanza')) return t + ' Aumente el acero de tracción.';
    const control = salida.resultado?.controles?.find(c => c.clave === 'cumpleCuantia' && t.startsWith(c.nombre));
    if (!control) return t;
    const [cara, zona] = control.nombre.toLowerCase().split(' · ');
    const accion = control.minimo ? 'Aumente el acero' : 'Aumente la sección o reduzca el acero';
    const limite = control.minimo ? 'mínima' : 'máxima';
    return `Cuantía ${limite} · ${cara}, ${zona} · ${control.cita}. ${accion} en esa zona.`;
  });
  if (salida.ok) Object.assign(salida.resultado, { avisos: salida.avisos, notas: salida.notas });
  return { entrada, ...salida };
}

function camposForma(forma) {
  if (forma === 'rectangular') return ['b', 'h'];
  return ['bw', 'h', 'hf', ...(forma === 'aislada' ? ['bf'] : ['alaLibre', 'L'])];
}

function calcularSeccion(tipo, d) {
  const claves = ['forma', ...camposForma(d.forma), 'fc', 'fy', 'recubrimiento', 'estribo', 'diametro',
    'separacionCapas', ...(tipo === 'flexionT' ? ['Mu'] : ['apoyo', 'L', 'wD', 'wL', ...Object.keys(servicio)])];
  const datos = Object.fromEntries(claves.map(k => [k, d[k]]));
  if (tipo === 'flexionT' && 'diametroPiel' in d) datos.diametroPiel = d.diametroPiel;
  const { n1, n2 } = valoresNumericos(d, ['n1', 'n2']);
  if (tipo === 'flechaT' || n1 !== undefined || n2 !== undefined)
    datos.barras = [n1, tipo === 'flexionT' ? n2 ?? 0 : n2];
  return calcular(tipo, datos);
}

function compararSecciones(d) {
  const { anchos, conLosa, hf, alaLibre, hormigones, ...datos } = d;
  const secciones = anchos.map(b => ({ forma: 'rectangular', b }));
  if (conLosa) {
    const ala = valoresNumericos(d, ['hf', 'alaLibre']);
    secciones.push(...anchos.map(bw => ({ forma: 'T', bw, ...ala })));
    if (!(ala.alaLibre >= 0 && Number.isFinite(ala.alaLibre))) {
      return resolverViga('alternativas', d, () => {
        throw new RangeError('Revise la distancia libre al alma vecina.');
      });
    }
  }
  return calcular('alternativas', { ...datos, hormigones: hormigones.map(hormigon), secciones });
}

module.exports = { textoViga, motores, inicial, inicialV2, campos, calcular, camposForma, calcularSeccion, compararSecciones, resistencias, hormigon };
