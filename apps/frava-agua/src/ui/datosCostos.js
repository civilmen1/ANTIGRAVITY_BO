const { configurarPorCantidad, conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { valoresNumericos } = require('./datosPoblacion');
const { numero } = require('../calc/tablaPuntos');
const { positivo } = require('../calc/tanque');
const { MATERIALES } = require('../calc/tuberias');
const { VACIOS } = require('./ejemplos');
const { OBRAS } = require('./menu');

const tipoOrigen = origen => origen.split('-')[0];
const baseCostos = 'de la obra completa';
const config = configurarPorCantidad({
  valoresNumericos, baseCostos,
  origenes: ['Alternativa 1', 'Alternativa 2'],
  nombreDiseno: a => a.nombre,
  tituloOrigen: origen => OBRAS.find(o => o.id === tipoOrigen(origen))?.titulo,
  procedencia: () => 'Cantidades ' + baseCostos + '.',
  campos: { caudal: ['Caudal', 'l/s'], desnivel: ['Desnivel', 'm'], poblacion: ['Población', 'hab'],
    area: ['Área drenada', 'ha'], retorno: ['Período de retorno', 'años'] },
  recomendacion: 'Compara alternativas de la misma obra, con la misma demanda y el mismo nivel de servicio.',
  alcance: 'Las cantidades son de la obra completa. No incluyen accesorios, anclajes, cama de apoyo, relleno, reposición de pavimento ni pruebas. Agrégalos como partidas si cambian entre alternativas.',
  avisosExtra(alternativas) {
    const tipos = new Set(alternativas.map(a => tipoOrigen(a.origen)));
    const sin = alternativas.filter(a => !a.partidas.some(p => p.clave === 'excavacion' || p.concepto === 'Excavación'));
    const avisos = [];
    if (sin.length) avisos.push('La excavación no está incluida en ' + sin.map(a => '«' + a.nombre + '»').join(', ') + '.');
    if (sin.length < alternativas.length)
      avisos.push('La excavación usa un solo ancho de zanja y llega hasta el fondo interior del tubo. No incluye la excavación de las cámaras.');
    if (tipos.has('sanitario') || tipos.has('pluvial'))
      avisos.push('Los sumideros y las conexiones domiciliarias no están incluidos.');
    if (tipos.size > 1)
      avisos.push('Hay obras de distinto tipo. Compara aducción con aducción, red con red y colector con colector.');
    return avisos;
  },
});

function leerAncho(valor) {
  if (!String(valor ?? '').trim()) return {};
  const ancho = numero(valor);
  return positivo(ancho) ? { ancho } : { error: 'El ancho de zanja debe ser un número mayor que cero.' };
}

const mm = D => Number(num(D * 1000));
function identificar(tipo, datos, r) {
  if (tipo === 'aduccion') {
    const { material, presionTrabajo, recubrimiento, perfil, D, D2, L1, Q, inicial, llegada } = r.entrada;
    const largo = Math.round(perfil.at(-1)[0] - perfil[0][0]);
    const diametros = D ? [D, D2].filter(Boolean).map(mm).join(' / ') + ' mm' : 'automático';
    return {
      decisiones: [material, presionTrabajo, recubrimiento, D, D2, D2 ? L1 : null, largo],
      nombre: 'Aducción · ' + MATERIALES[material].nombre + ' · ' + num(presionTrabajo, 'dato') + ' m.c.a. · Ø ' + diametros,
      condiciones: { caudal: Q, desnivel: inicial - llegada },
    };
  }
  const elegidos = tipo === 'red' && datos.automatico !== false ? [] :
    Object.entries(datos.diametrosPorTramo ?? {}).sort();
  const sufijo = elegidos.length ? ' · Ø elegidos' : ' · Ø automático';
  if (tipo === 'red') {
    const material = datos.material ?? 'pvc';
    const cambios = r.tramos.filter(t => t.material !== material).map(t => [t.id, t.material]).sort();
    return { decisiones: [r.tipo, material, cambios, elegidos],
      nombre: 'Red ' + r.tipo + ' · ' + MATERIALES[material].nombre + sufijo, condiciones: { caudal: r.Qdemanda } };
  }
  if (tipo === 'sanitario') return { decisiones: [numero(datos.Dmin || VACIOS.sanitario.Dmin), elegidos],
    nombre: 'Colector sanitario' + sufijo, condiciones: { poblacion: r.caudales.P } };
  const rugosidades = Array.isArray(datos.tramos)
    ? datos.tramos.filter(t => t.n != null).map(t => [t.id, t.n]).sort() : [];
  return { decisiones: [r.entrada.yDmax, r.entrada.n, rugosidades, elegidos], nombre: 'Colector pluvial' + sufijo,
    condiciones: { area: r.tramos.reduce((s, t) => s + t.area_ha, 0), retorno: r.entrada.f } };
}

function partidasObra(tipo, r, ancho) {
  const partidas = [], tubos = new Map();
  const agregar = (clave, concepto, cantidad, unidad = 'ud') => {
    if (cantidad) partidas.push({ clave, concepto, cantidad, unidad });
  };
  function sumarTubo({ D, material }, longitud) {
    const clave = 'tubo-' + (material ?? '') + '-' + D;
    if (!tubos.has(clave)) tubos.set(clave, { clave, D, material, cantidad: 0 });
    tubos.get(clave).cantidad += longitud;
  }
  let corte = 0;
  const aduccion = tipo === 'aduccion';
  if (aduccion) {
    for (let i = 1; i < r.puntos.length; i++) {
      const a = r.puntos[i - 1], b = r.puntos[i];
      const medio = (a.x + b.x) / 2, dx = b.x - a.x;
      sumarTubo(r.tramos.find(t => t.desde <= medio && medio <= t.hasta), Math.hypot(dx, b.tubo - a.tubo));
      corte += dx * (a.terreno - a.tubo + b.terreno - b.tubo) / 2;
    }
  } else {
    for (const t of r.tramos) sumarTubo(tipo === 'red' ? t : { D: t.D }, t.Lincl);
  }
  const filas = [...tubos.values()];
  if (!aduccion) filas.sort((a, b) => b.D - a.D);
  for (const { clave, D, material, cantidad } of filas) {
    const clase = aduccion ? ' · ' + num(r.entrada.presionTrabajo, 'dato') + ' m.c.a.' : '';
    agregar(clave, 'Tubería' + (material ? ' ' + MATERIALES[material].nombre : '') + ' Ø ' + mm(D) + ' mm' + clase, cantidad, 'm');
  }
  if (aduccion) {
    agregar('rompe', 'Cámara rompe-presión', r.camaras.length);
    agregar('ventosa', 'Ventosa', r.valvulasAire.length);
    agregar('purga', 'Purga', r.purgas.length);
  } else if (tipo !== 'red') {
    const terrenos = new Map(), caidas = new Map();
    let cuerpo = 0;
    for (const c of r.camaras) {
      terrenos.set(c.id, c.terreno);
      cuerpo += c.profundidad;
      for (const { caida, tipoCaida } of c.caidas) {
        if (caida > 1e-6) caidas.set(tipoCaida, (caidas.get(tipoCaida) ?? 0) + 1);
      }
    }
    agregar('base', 'Cámara de inspección: base y tapa', r.camaras.length);
    agregar('cuerpo', 'Cuerpo de cámara', cuerpo, 'm');
    for (const [nombre, cuenta] of caidas) agregar('caida-' + nombre, 'Caída en cámara · ' + nombre, cuenta);
    for (const t of r.tramos)
      corte += t.L * (terrenos.get(t.a) - t.fondoA + terrenos.get(t.b) - t.fondoB) / 2;
  }
  if (ancho) agregar('excavacion', 'Excavación', ancho * corte, 'm³');
  return partidas;
}

function alternativaAgua(tipo, datos, r, ancho) {
  const { decisiones, nombre, condiciones } = identificar(tipo, datos, r);
  return { origen: tipo + '-' + JSON.stringify(decisiones), nombre, condiciones,
    cumple: r.ok && (tipo !== 'aduccion' || r.verificaciones.every(v => v.ok)),
    partidas: partidasObra(tipo, r, ancho) };
}

module.exports = { ...conTransferencia(config, (_, { condiciones, cumple, partidas }) =>
  ({ condiciones, cumple, partidas }), numero), alternativaAgua, leerAncho };
