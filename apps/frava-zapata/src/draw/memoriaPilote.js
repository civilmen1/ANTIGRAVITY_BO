const { deDetalle, control, esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoZapata } = require('./documentoZapata');
const { perfilPilote, curvaPilote } = require('./graficosPilote');
const { etiquetas, columnas } = require('../ui/datosPilote');
const { defecto } = require('../calc/pilote');

const criterioPilote = r => r.QadmGlobal === r.QadmParcial ? 'Ambos' : r.QadmGlobal < r.QadmParcial ? 'Global' : 'Parcial';
const nombres = { hormigon: 'Hormigón', madera: 'Madera', acero: 'Acero', excavado: 'Excavado', hincado: 'Hincado',
  circular: 'Circular', cuadrada: 'Cuadrada', cohesivo: 'Cohesivo', granular: 'Granular' };
const titulos = { nombre: 'Estrato', tipo: 'Tipo de suelo', gamma: 'Peso específico γ', gammaSat: 'Peso específico saturado γsat',
  cu: 'Cohesión no drenada cu', cuResidual: 'Cohesión residual', phi: 'Ángulo de fricción φ', negativa: 'Fricción negativa' };

const fmt = (x, dec = 1) => num(x, dec).replace('.', ',');
function resumenPilote(d, r) {
  const g = r.grupo, b = g?.bloque;
  const capas = [['Estrato', 'Desde–hasta (m)', 'α o K y δ', 'Fricción (kPa)', 'Aporte (kN)'],
    ...r.capas.map(e => [e.nombre || nombres[e.tipo], fmt(e.desde, 2) + '–' + fmt(e.hasta, 2),
      e.alfa != null ? 'α ' + fmt(e.alfa, 3) : 'K ' + fmt(e.K, 3) + ' · δ ' + fmt(e.delta, 2) + '°',
      e.negativa ? 'Negativa' : fmt(e.friccion), fmt(e.aporte)])];
  const filas = [
    ['Fuste Qs', fmt(r.Qs), 'kN'], ['Punta Qb', fmt(r.Qb), 'kN'], ['Capacidad última Qu', fmt(r.Qu), 'kN'],
    ['Estrato de punta', r.punta.nombre || nombres[r.punta.tipo]], [r.punta.tipo === 'granular' ? 'Nq' : 'Nc', fmt(r.punta.factor, 2)],
    ['Esfuerzo de punta antes del factor', fmt(r.punta.esfuerzo), 'kPa'],
    ['Qadm global', fmt(r.QadmGlobal), 'kN'], ['Qadm parcial', fmt(r.QadmParcial), 'kN'],
    ['Criterio que rige', criterioPilote(r)],
    ['Qadm aislado', fmt(r.Qadm), 'kN'], ['Peso propio', fmt(r.pesoPilote), 'kN'],
    ['Fricción negativa', fmt(r.friccionNegativa), 'kN'],
  ];
  if (g) {
    filas.push(['Grupo', g.pilotes, 'pilotes'], ['Separación s/d', fmt(g.separacionRelativa, 2)]);
    if (b) filas.push(['Bloque bx × by', fmt(b.bx, 2) + ' × ' + fmt(b.by, 2), 'm'],
      ['cu medio útil', fmt(b.cuFuste), 'kPa'], ['Ncg', fmt(b.Ncg, 3)], ['Resistencia del bloque Rg', fmt(b.Rg), 'kN']);
    else filas.push(['Eficiencia La Barré', fmt(g.eficiencia, 3)]);
    filas.push(['Qadm del grupo', fmt(g.Qadm), 'kN']);
  }
  filas.push(['Qadm por pilote', fmt(r.QadmPorPilote), 'kN'], ['Carga por pilote', fmt(r.cargaPorPilote), 'kN'],
    ['Carga / admisible', fmt(r.relacion, 3)]);
  const verificaciones = [control('Geotecnia · Alva / GEO5', r.cargaPorPilote, r.QadmPorPilote, 'kN', r.cumpleGeotecnia, false, 1, 'Carga ≤ ' + fmt(r.QadmPorPilote) + ' kN')];
  if (r.limiteEstructural != null) verificaciones.push(control('Hormigón · C.15.11.3', r.cargaPorPilote, r.limiteEstructural, 'kN', r.cumpleEstructura, false, 1, 'Carga ≤ ' + fmt(r.limiteEstructural) + ' kN'));
  if (g && d.instalacion === 'excavado') verificaciones.push(deDetalle(control('Separación s/d · Alva', g.separacionRelativa, 3, '', g.cumpleSeparacion, true, 2, '≥ 3')));
  return { filas, verificaciones, capas, perfil: perfilPilote(d), curva: curvaPilote(d, r) };
}

function memoriaPiloteHtml(d, r, meta) {
  const c = { ...defecto, ...d };
  const datos = [['instalacion', 'Instalación'], ['material', 'Material'], ['seccion', 'Sección'],
    ['limitarPunta', 'Limitar punta']].map(([k, nombre]) =>
    [nombre, k === 'limitarPunta' ? (c[k] ? 'Sí' : 'No') : nombres[c[k]], '', d[k] == null ? 'Por defecto · FRAVA Zapata' : 'Ingresado']);
  for (const k of ['d', 'L', 'cabeza', 'nf', 'N', ...(c.material === 'hormigon' ? ['fc'] : []), 'fsGlobal', 'kdc', ...(d.grupo ? ['nx', 'ny', 's'] : [])]) {
    const [nombre, unidad] = etiquetas[k];
    datos.push([nombre, c[k] ?? c.grupo?.[k] ?? (k === 'nf' ? 'Sin indicar' : 'Según φ'), unidad || '',
      (d[k] ?? d.grupo?.[k]) != null ? 'Ingresado' : k === 'fsGlobal' || k === 'kdc' ? 'Por defecto · Alva / GEO5' : 'Por defecto · FRAVA Zapata']);
  }
  const visibles = columnas.slice(1).filter(k => d.estratos.some(e => e[k] != null && e[k] !== ''));
  let extra = '<h3>Estratos desde la superficie</h3>';
  for (let i = 0; i < visibles.length; i += 5) {
    const claves = ['nombre', ...visibles.slice(i, i + 5)];
    const cabecera = claves.map(k => {
      const [etiqueta, unidad] = etiquetas[k] ?? [];
      return (titulos[k] ?? etiqueta) + (unidad ? ' (' + unidad + ')' : '');
    });
    extra += tablaVial(d.estratos.map((e, j) => claves.map(k => {
      if (k === 'nombre') return e.nombre || 'Estrato ' + (j + 1);
      if (k === 'tipo') return nombres[e.tipo];
      if (e[k] == null || e[k] === '') return 'por defecto';
      return k === 'negativa' ? (e[k] ? 'Sí' : 'No') : e[k];
    })), cabecera);
  }
  const metodo = [
    'σ′v = Σγ·h sobre el agua más Σ(γsat − 9,81)·h bajo el agua. Si falta γsat se toma γ. Profundidad crítica zc = kdc·d. Por defecto kdc = 10, 15 o 20 para φ < 30°, 30° a 36° o φ > 36°.',
    'Qs = Σ f·perímetro·h. En arcilla f = α·cu (excavado, máximo 100 kPa). En arena f = K·σ′v media·tan δ, con esfuerzo constante bajo zc. Qb = Ab·(9·cu o Nq·σ′v).',
    'Alva Hurtado y NAVFAC según GEO5. En excavados se adopta α = 0,45 y K = 0,7 para d < 0,70 m. En hincados se interpola α en cu y se usa K = 1,0 o 0,5 en acero. Por defecto δ = 0,75φ o 20° en acero. Nq se interpola en φ según instalación.',
    'Carga por pilote = N/n + Σ0,45·h·(cu + cu residual)·perímetro. Si falta cu residual se toma cu. Los tramos de fricción negativa se excluyen de Qs. NSR-10 C.15.11.3, pp. 306–309, C.15-2. Límite de servicio del hormigón = 0,25·f′c·Ag.',
    `Global · (Qs + Qb)/FS = (${fmt(r.Qs)} + ${fmt(r.Qb)})/${fmt(c.fsGlobal, 2)} = ${fmt(r.QadmGlobal)} kN.`,
    `Parcial · Qs/1,5 + Qb/3 = ${fmt(r.Qs)}/1,5 + ${fmt(r.Qb)}/3 = ${fmt(r.QadmParcial)} kN. Se toma el menor admisible (Alva Hurtado).`,
  ];
  if (r.grupo) metodo.push(r.grupo.bloque ?
    'Bloque a filo exterior. Rg = 2·Lútil·(bx + by)·cu medio + Ncg·cu punta·bx·by. Ncg = 5·(1 + 0,2·bx/by)·min(1 + 0,2·L/bx, 1,5). Qadm grupo = min(n·Qadm, Rg/FS).' :
    'Converse-Labarre. Qadm grupo = η·n·Qadm. η = 1 − arctan(d/s)·[(nx−1)ny + (ny−1)nx]/(90·n), con ángulo en grados.');
  const { filas, verificaciones, capas, perfil, curva } = resumenPilote(d, r);
  const dibujos = `<figure style="break-inside:avoid">${perfil.xml}<figcaption>${esc(perfil.leyenda)}</figcaption></figure>
    ${tablaVial(capas.slice(1), capas[0])}<figure style="break-inside:avoid"><h3>Qadm según la longitud</h3>${curva}
    <figcaption>Pilote aislado. El punto naranja indica la longitud elegida.</figcaption></figure>`;
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'pilote', dibujos, { filas: datos, extra });
}

module.exports = { criterioPilote, nombres, resumenPilote, memoriaPiloteHtml };
