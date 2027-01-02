const { desarrollo } = require('./desarrolloArmado');
const { esfuerzoMedio } = require('../calc/esfuerzos');
const { deDetalle, control, esc, num } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { documentoZapata } = require('./documentoZapata');
const { perfilPilote, curvaPilote } = require('./graficosPilote');
const { etiquetas, columnas } = require('../ui/datosPilote');
const { defecto, leerPerfil } = require('../calc/pilote');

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
    'En arcilla excavada se limita la adherencia a 100 kPa. En arena se integra la tensión efectiva por trapecios, separando los tramos en el nivel freático y la profundidad crítica. Bajo zc el esfuerzo del fuste permanece constante.',
    'Alva Hurtado y NAVFAC según GEO5. En excavados se adopta α = 0,45 y K = 0,7 para d < 0,70 m. En hincados se interpola α en cu y se usa K = 1,0 o 0,5 en acero. Por defecto δ = 0,75φ o 20° en acero. Nq se interpola en φ según instalación.',
    'Se adopta la menor capacidad admisible global o parcial (Alva Hurtado). La fricción negativa aumenta la carga y se excluye de Qs. Si falta cu residual se toma cu. El límite del hormigón corresponde a NSR-10 C.15.11.3, pp. 306–309, C.15-2.',
  ];
  if (r.grupo) metodo.push(r.grupo.bloque ?
    'Bloque a filo exterior. Se compara su capacidad admisible con la suma de las capacidades individuales.' :
    'La eficiencia del grupo se estima por Converse-Labarre con el ángulo en grados.');
  const { filas, verificaciones, capas, perfil, curva } = resumenPilote(d, r);
  const dibujos = `<figure style="break-inside:avoid">${perfil.xml}<figcaption>${esc(perfil.leyenda)}</figcaption></figure>
    ${tablaVial(capas.slice(1), capas[0])}`;
  const grafico = `<figure style="break-inside:avoid"><h3>Qadm según la longitud</h3>${curva}
    <figcaption>Pilote aislado con diámetro y estratos fijos. El punto naranja indica la longitud elegida.</figcaption></figure>`;
  return documentoZapata(d, r, meta, metodo, filas, verificaciones, 'pilote', dibujos, { filas: datos, extra }, desarrolloPilote(leerPerfil(d), r), grafico);
}

module.exports = { criterioPilote, nombres, resumenPilote, memoriaPiloteHtml };

function desarrolloPilote(c, r) {
  const { d, L, fsGlobal, fc } = c;
  const { perimetro: u, areaPunta: A, capas, punta, Qs, Qb, grupo: g } = r;
  const filas = [];
  let grupo = 'Geometría';
  const paso = (nombre, formula, cuenta, valor, unidad = 'kN', cita = 'Alva / GEO5') =>
    filas.push([grupo, nombre, cita, formula, cuenta, valor, unidad]);
  const k = c.seccion === 'circular' ? 'π' : '4';
  paso('Perímetro', `u = ${k}·d`, `${k}·${d}`, u, 'm');
  paso('Área de punta', 'Ab = u·d/4', `${u}·${d}/4`, A, 'm²');
  const positivas = [], negativas = [];
  for (const e of capas) {
    const i = c.estratos.findIndex(t => t.z2 > e.desde + 1e-9);
    const t = c.estratos[i], h = e.hasta - e.desde;
    grupo = 'Fuste · estrato ' + (i + 1) + (e.nombre ? ' · ' + e.nombre : '');
    paso('Longitud en contacto', 'h = zfin − zinicio', `${e.hasta} − ${e.desde}`, h, 'm');
    if (e.negativa) {
      paso('Fricción negativa', 'Fn = 0.45·h·(cu + cr)·u', `0.45·${h}·(${t.cu} + ${t.coef.cuResidual})·${u}`, -e.aporte);
      negativas.push(-e.aporte);
      continue;
    }
    if (e.tipo === 'granular') {
      const media = esfuerzoMedio(c, e.desde, e.hasta, e.zCritica);
      paso('Fricción con σ′ media integrada por trapecios', 'f = K·σ′media·tan(δ·π/180)',
        `${e.K}·${media}·tan(${e.delta}·π/180)`, e.friccion, 'kPa');
    } else {
      const excavado = c.instalacion === 'excavado';
      paso('Adherencia', excavado ? 'f = mín(α·cu; 100)' : 'f = α·cu',
        excavado ? `mín(${e.alfa}·${e.cu}; 100)` : `${e.alfa}·${e.cu}`, e.friccion, 'kPa');
    }
    paso('Aporte resistente', 'Qi = f·h·u', `${e.friccion}·${h}·${u}`, e.aporte);
    positivas.push(e);
  }
  grupo = 'Resistencia y factores de seguridad';
  if (positivas.length !== 1) paso('Fuste resistente', 'Qs = ΣQi', positivas.length ? positivas.map(e => e.aporte).join(' + ') : `0·${u}`, Qs);
  if (negativas.length > 1) paso('Arrastre total', 'Fn = ΣFn,i', negativas.join(' + '), r.friccionNegativa);
  paso('Resistencia de punta', punta.tipo === 'granular' ? 'Qb = Nq·σ′v·Ab' : 'Qb = 9·cu·Ab',
    `${punta.factor}·${punta.esfuerzo}·${A}`, Qb);
  paso('Capacidad última', 'Qu = Qs + Qb', `${Qs} + ${Qb}`, r.Qu);
  paso('Global', 'Qg = Qu/FS', `${r.Qu}/${fsGlobal}`, r.QadmGlobal);
  paso('Parcial', 'Qp = Qs/1.5 + Qb/3', `${Qs}/1.5 + ${Qb}/3`, r.QadmParcial);
  paso('Capacidad admisible', 'Qadm = mín(Qg; Qp)', `mín(${r.QadmGlobal}; ${r.QadmParcial})`, r.Qadm);
  if (g) {
    grupo = 'Grupo de pilotes';
    const { nx, ny, s } = c.grupo, n = g.pilotes;
    paso('Pilotes', 'n = nx·ny', `${nx}·${ny}`, n, '');
    paso('Separación relativa', 'srel = s/d', `${s}/${d}`, g.separacionRelativa, '');
    if (g.bloque) {
      const { bx, by, Ncg, cuPunta, cuFuste, Rg } = g.bloque;
      const lu = positivas.reduce((a, e) => a + (e.hasta - e.desde), 0);
      paso('Factor del bloque', 'Ncg = (1 + 0.2·bx/by)·mín(5·(1 + 0.2·L/bx); 7.5)',
        `(1 + 0.2·${bx}/${by})·mín(5·(1 + 0.2·${L}/${bx}); 7.5)`, Ncg, '');
      paso('Resistencia del bloque', 'Rg = 2·Lu·(bx + by)·cu,m + Ncg·cu,p·bx·by',
        `2·${lu}·(${bx} + ${by})·${cuFuste} + ${Ncg}·${cuPunta}·${bx}·${by}`, Rg);
      paso('Admisible del grupo', 'Qgrupo = mín(n·Qadm; Rg/FS)', `mín(${n}·${r.Qadm}; ${Rg}/${fsGlobal})`, g.Qadm);
    } else {
      paso('Eficiencia', 'η = 1 − atan(d/s)·180/π·[(nx − 1)·ny + (ny − 1)·nx]/(90·n)',
        `1 − atan(${d}/${s})·180/π·[(${nx} − 1)·${ny} + (${ny} − 1)·${nx}]/(90·${n})`, g.eficiencia, '', 'Converse-Labarre');
      paso('Admisible del grupo', 'Qgrupo = η·n·Qadm', `${g.eficiencia}·${n}·${r.Qadm}`, g.Qadm);
    }
    paso('Admisible por pilote', 'Qa = Qgrupo/n', `${g.Qadm}/${n}`, r.QadmPorPilote);
  }
  grupo = 'Servicio';
  paso('Carga por pilote', 'P = N/n + Fn', `${c.N}/${g?.pilotes ?? 1} + ${r.friccionNegativa}`, r.cargaPorPilote);
  if (r.limiteEstructural != null) paso('Capacidad del hormigón', 'Plim = 0.25·f′c·Ab·10^6/1000',
    `0.25·${fc}·${A}·10^6/1000`, r.limiteEstructural, 'kN', 'C.15.11.3');
  return desarrollo(filas, c);
}
