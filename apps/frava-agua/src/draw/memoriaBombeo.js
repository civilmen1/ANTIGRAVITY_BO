const { documentoAgua, tabla, num: f, control, desarrolloHtml, cuentaGrupo, metodoHtml, nombreDato,
  seccionEntrada, codigoDocumento } = require('./documentoAgua');
const { etiquetas, camposBombeo } = require('../ui/datosBombeo');
const { PIEZAS, hidraulica, alturaBombas } = require('../calc/bombeo');
const { MATERIALES, viscosidad, C_ANCLAJE_CONTINUO } = require('../calc/tuberias');
const { G } = require('../../../frava-canal/src/calc/canal');

function resultadosBombeo(r) {
  return [
    ['Caudal Qb', r.Qb, 'L/s'], ['Altura Hb', r.Hb, 'm'], ['Potencia por unidad', r.potenciaUnidad.kW, 'kW'],
    ['Potencia en marcha', r.potenciaMarcha, 'kW'], ['Caudal por unidad', r.qUnidad, 'L/s'],
    ['En marcha', r.enMarcha, 'ud'], ['Instaladas con reserva', r.instaladas, 'ud'],
    ['Altura de succión', r.s ? r.hs : null, 'm'], ['Altura de impulsión', r.hi, 'm'],
    ['Pérdida por succión', r.s?.perdida, 'm'], ['Pérdida de impulsión', r.perdidaI, 'm'],
    ['Velocidad de succión', r.vs, 'm/s'], ['Máxima de succión', r.vsMax, 'm/s'], ['Sumergencia mínima', r.sumergenciaMin, 'm'],
    ['CNPS disponible', r.cnps, 'm'], ['Velocidad de impulsión', r.v, 'm/s'],
    ['Diámetro económico', r.Deconomico * 1000, 'mm'], ['Caudal de operación', r.Qop, 'L/s'],
    ['Altura de operación', r.Hop, 'm'], ['Grupo electrógeno', r.grupo, 'kW'],
    ['Energía diaria', r.energiaDia, 'kWh'], ['Consumo específico', r.energiaM3, 'kWh/m³'],
    ['Presión estática', r.estatica, 'm.c.a.'], ['Presión en régimen', r.regimen, 'm.c.a.'],
    ['Celeridad', r.a, 'm/s'], ['Tiempo crítico', r.Tr, 's'], ['Sobrepresión ΔH', r.dH, 'm'],
    ['Máxima sin protección', r.Hmax, 'm'], ['Mínima sin protección', r.Hmin, 'm'],
    ['Volumen útil', r.volumen, 'm³'], ['Altura útil', r.alturaUtil, 'm'],
    ['Cota de fondo', r.cotaFondo, 'm'], ['Cota máxima', r.cotaMaxima, 'm'],
  ].filter(([, x]) => x != null).map(([nombre, x, unidad]) => [nombre, f(x, unidad === 'ud' ? 0 : 2), unidad]);
}

function entradaBombeo(r) {
  const d = r.entrada, econ = d.economia;
  const generales = [...camposBombeo(d), ...(econ ? ['tarifa', 'tasa', 'anios', 'k1'] : [])].map(k => {
    const [nombre, unidad] = etiquetas[k];
    const factor = unidad === 'mm' ? 1000 : unidad === 'cm' ? 100 : 1;
    const valor = (d[k] ?? econ?.[k]) * factor;
    return [nombre, f(valor, k === 'Qmaxd' && d.dePoblacion ? 2 : 'dato'), unidad, k === 'Qmaxd' && d.dePoblacion ? 'Población y caudales' : 'Ingresado'];
  });
  for (const [nombre, valor] of [['Equipo', d.tipo], ['Material', nombreDato(d.material)], ['Método', nombreDato(d.metodo)],
    ['Protección con estudio', d.proteccion ? 'Sí' : 'No'], ['Almacenamiento', d.almacena ? 'Sí' : 'No']]) {
    generales.push([nombre, valor, '', 'Ingresado']);
  }
  if (MATERIALES[d.material].E) generales.push(['Módulo E', d.E, 'kgf/m²', 'Por defecto · Reg. A, Anexo E, p. 200']);
  const piezas = Object.entries(PIEZAS).map(([k, [nombre, K]]) =>
    [nombre, K, ...(r.s ? [d.accesoriosS[k] ?? 0] : []), d.accesoriosI[k] ?? 0]);
  generales.push(['Anclaje continuo', C_ANCLAJE_CONTINUO, '', 'Por defecto · Reg. A, Anexo E, p. 200']);
  d.curva?.forEach(([q, H], i) => {
    generales.push(['Caudal de catálogo ' + (i+1), q, 'L/s', 'Ingresado'], ['Altura de catálogo ' + (i+1), H, 'm', 'Ingresado']);
  });
  econ?.alternativas.forEach(([D, precio], i) => {
    generales.push(['Diámetro ' + (i+1), f(D*1000, 'dato'), 'mm', 'Ingresado'], ['Precio ' + (i+1), precio, 'Bs/m', 'Ingresado']);
  });
  return { generales, tabla: { encabezados: ['Accesorio · Reg. EB Tabla 6, p. 232', 'Ks',
    ...(r.s ? ['Succión por bomba'] : []), 'Impulsión'], filas: piezas } };
}

function desarrollo(r) {
  const pasos = [], d = r.entrada, mat = MATERIALES[d.material];
  const datos = { ...d, ...r, g: G, ...r.potenciaUnidad, c: C_ANCLAJE_CONTINUO };
  const grupo = (nombre, cita, extra) => cuentaGrupo(pasos, nombre, { ...datos, ...extra }, cita);
  const servicio = grupo('Servicio y reserva', 'NB 689, 7.7.2, pp. 56–57');
  servicio('Bombeo diario', 'Qb = Qmaxd·24/horas', r.Qb, 'L/s', 'NB 689, 7.5, p. 52');
  servicio('Simultáneas', 'n = mín(unidades; 2)', r.enMarcha, 'ud');
  servicio('Con reserva', 'ni = unidades + 1', r.instaladas, 'ud');
  servicio('Por bomba', 'q = Qb/n', r.qUnidad, 'L/s');
  const carga = grupo('Carga del sistema', 'NB 689, 7.7, p. 53 y Reg. EB 2.7.1, p. 221');
  if (r.s) carga('Succión', 'hs = cotaBomba − cotaMinima', r.hs, 'm');
  carga('Impulsión', r.s ? 'hi = cotaLlegada − cotaBomba' : 'hi = cotaLlegada − cotaMinima', r.hi, 'm');

  function perdidas(t, nombre, piezas) {
    const p = grupo(nombre, 'Reg. EB 2.7.1, p. 222 y 2.8.1, p. 231', {
      ...t, ...piezas, C: mat.C, k: mat.k_mm / 1000, nu: viscosidad(d.temperatura),
    });
    p('Velocidad', 'v = 4·caudal/(1000·π·D²)', t.v, 'm/s');
    if (d.metodo === 'dw') {
      p('Reynolds', 'Re = v·D/nu', t.Re);
      if (t.Re >= 2000) p('Colebrook · comprobación', 'F = (−2·log10(k/(3.7·D) + 2.51/(Re·√f)))^(−2)', t.f);
      else if (t.Re) p('Régimen laminar', 'f = 64/Re', t.f);
      p('Darcy–Weisbach', 'hf = f·L·v²/(2·g·D)', t.hf, 'm');
    } else p('Hazen–Williams', 'hf = L·(caudal/(1000·0.2785·C·D^2.63))^(1/0.54)', t.hf, 'm');
    const ks = Object.keys(piezas).filter(k => piezas[k]).map(k => k + '·' + PIEZAS[k][1]);
    if (ks.length) p('Suma de accesorios', 'K = ' + ks.join(' + '), t.K, '', 'Reg. EB Tabla 6, p. 232');
    p('Pérdida local', 'hl = K·v²/(2·g)', t.local, 'm');
    p('Pérdida total', 'ht = hf + hl', t.perdida, 'm');
  }
  if (r.s) perdidas(r.s, 'Succión por unidad', d.accesoriosS);
  perdidas(r.i, 'Impulsión común', d.accesoriosI);
  carga('Altura total', r.s ? 'Hb = hs + hi + perdidaS + perdidaI + residual' : 'Hb = hi + perdidaI + residual', r.Hb, 'm');
  if (r.s) {
    const p = grupo('Admisión', 'Reg. EB 2.7.5, p. 227', { tabla: r.filaSuccion[1], cm: d.holgura*100 });
    p('Velocidad máxima', 'vm = mín(0.90; tabla)', r.vsMax, 'm/s', 'Reg. A p. 156 y Reg. EB Tabla 4, p. 231');
    p('Holgura en metros', 'h = cm/100', d.holgura, 'm');
    p('Holgura mínima', 'hm = 0.5·Ds', .5*d.Ds, 'm');
    p('Holgura máxima', 'hM = 1.5·Ds', 1.5*d.Ds, 'm');
    p('Sumergencia mínima', 'S = máx(2.5·Ds + 0.10; 2.5·vs²/(2·g) + 0.20; 1.5·Ds; 0.50)', r.sumergenciaMin, 'm',
      'NB 689, 7.6.2, p. 53 y Reg. EB 2.7.5, p. 227');
  }
  carga('Diámetro económico', 'De = 1.30·(horas/24)^(1/4)·√(Qb/1000)', r.Deconomico, 'm', 'Reg. A 4.3.4, p. 157');
  if (r.Qop != null) {
    const [[x,A],[y,B],[z,C]] = d.curva, op = hidraulica(r,r.Qop);
    const p = grupo('Punto de operación por bisección', 'Curva ingresada y NB 689, 7.7, p. 53',
      { x,y,z,A,B,C, q: r.Qop/r.enMarcha, su: op.s?.perdida ?? 0, im: op.i.perdida });
    p('Caudal del cruce', 'Qop = enMarcha·q', r.Qop, 'L/s');
    p('Pendiente inicial', 'm = (B − A)/(y − x)', (B-A)/(y-x), 'm/(L/s)');
    p('Parábola de la bomba', 'H = A + (q − x)·(m + (q − y)·((C − B)/(z − y) − m)/(z − x))', alturaBombas(r,r.Qop), 'm');
    if (op.s) perdidas(op.s, 'Succión en operación', d.accesoriosS);
    perdidas(op.i, 'Impulsión en operación', d.accesoriosI);
    p('Comprobación del cruce', 'Hop = hs + hi + su + im + residual', r.Hop, 'm');
  }
  if (r.s) {
    for (const [nombre, t, x, cita] of [['Atmosférica', r.atm, d.altitud, 'Tabla 1, p. 219'], ['Vapor', r.vap, d.temperatura, 'Tabla 2, p. 220']]) {
      grupo('Interpolación de presiones', 'Reg. EB ' + cita, { ...t, x })(nombre,
        'H = inferior + (superior − inferior)·(x/paso − i)', t.valor, 'm');
    }
    const p = grupo('Cavitación', 'NB 689, 7.6.1, p. 52', { perdida: r.sCritica.perdida, operacion: r.Qop ?? 0 });
    p('Caudal crítico por bomba', r.Qop == null ? 'qc = Qb/enMarcha' : 'qc = máx(Qb; operacion)/enMarcha', r.sCritica.caudal, 'L/s');
    p('CNPS disponible', 'CNPS = Hatm − Hvap − hs − perdida', r.cnps, 'm');
    p('Con margen', 'necesaria = cnpsRequerida + 0.30', d.cnpsRequerida+.3, 'm', 'NB 689, 7.7.1.1, p. 54');
  }
  const potencia = grupo('Potencia y energía', 'Reg. EB 2.7.2, p. 222');
  potencia('Eficiencia de bomba', 'porcentaje = 100·etaBomba', d.etaBomba * 100, '%');
  potencia('Rendimiento conjunto', 'eta = etaBomba·etaMotor', r.eta);
  potencia('Potencia unitaria', 'CV = qUnidad·Hb/(75·eta)', r.potenciaUnidad.CV, 'CV');
  potencia('Conversión', 'kW = CV·735.49875/1000', r.potenciaUnidad.kW, 'kW');
  potencia('En marcha', 'Pm = kW·enMarcha', r.potenciaMarcha, 'kW');
  if (r.grupo != null) potencia('Grupo electrógeno', 'Pg = kW·instaladas/2', r.grupo, 'kW', 'NB 689, 7.7.2, pp. 56–57');
  potencia('Día máximo', 'Ed = Pm·horas', r.energiaDia, 'kWh');
  potencia('Consumo específico', 'Eu = Ed/(86.4·Qmaxd)', r.energiaM3, 'kWh/m³');
  const onda = grupo('Parada instantánea sin protección', 'Reg. A Anexo D, (12) y (15), p. 194');
  onda('Celeridad', 'a = √(210000000·9.80665/1000/(1 + 210000000·D·c/(E·e)))', r.a, 'm/s', 'Reg. A Anexo E, p. 200');
  onda('Tiempo crítico', 'Tr = 2·L/a', r.Tr, 's');
  onda('Velocidad de parada', 'va = 1.05·v', r.vAriete, 'm/s', 'Reg. A 4.4.5.1, p. 163');
  onda('Onda de presión', 'dH = a·va/g', r.dH, 'm');
  onda('Máxima', 'Hmax = hi + dH', r.Hmax, 'm');
  onda('Mínima', 'Hmin = hi − dH', r.Hmin, 'm');
  onda('Régimen', 'Pr = hi + perdidaI + residual', r.regimen, 'm', 'Reg. A 4.4.3, p. 162');
  onda('Estática admisible', 'Pe = 0.8·presionTrabajo', .8*d.presionTrabajo, 'm', 'NB 689, 6.4.8, p. 48');
  onda('Máxima admisible', 'Pa = 4·presionTrabajo/3', 4*d.presionTrabajo/3, 'm', 'Reg. A 4.4.3, p. 162');
  const estudio = grupo('Umbrales para estudio detallado', 'Reg. A 4.4.5.1, p. 163');
  estudio('Longitud de referencia', 'Lref = 20·Hb', 20*r.Hb, 'm');
  estudio('Presión de referencia', 'Pref = 2·presionTrabajo/3', 2*d.presionTrabajo/3, 'm');
  const camara = grupo('Cámara', 'Reg. EB 2.7.5, p. 227');
  if (d.almacena) camara('Almacenamiento', 'V = Qmaxd·descanso·3.6', r.volumen, 'm³');
  camara('Altura útil', 'h = volumen/(largo·ancho)', r.alturaUtil, 'm');
  camara('Fondo', 'zf = cotaMinima − sumergencia − holgura', r.cotaFondo, 'm');
  camara('Nivel máximo', 'zm = cotaMinima + h', r.cotaMaxima, 'm');
  if (r.economia) {
    const fuente = 'Reg. EB 2.8.3.2, p. 235 y datos del proyectista';
    const p = grupo('Valor presente', fuente, d.economia);
    p('Volumen anual', 'Va = Qmaxd/k1·86.4·365', r.economia.volumenAnual, 'm³');
    if (d.economia.tasa) p('Factor de anualidad', 'F = (1 − (1 + tasa)^(−anios))/tasa', r.economia.factor, 'años');
    r.economia.alternativas.forEach((a, j) => {
      const titulo = 'Alternativa ' + (j+1);
      const t = hidraulica(r, r.Qb, a.D).i;
      perdidas(t, titulo, d.accesoriosI);
      const q = grupo(titulo, fuente, { ...d.economia, ...r.economia, ...a, perdida: t.perdida });
      q('Presión en régimen', 'Pr = hi + perdida + residual', a.regimen, 'm');
      q('Altura', 'H = hs + perdidaS + Pr', a.Hb, 'm');
      q('Energía anual', 'Ea = volumenAnual·H·735.49875/(75·eta·3600)', a.energia, 'kWh');
      q('Inversión', 'I = precio·L', a.inversion, 'Bs');
      q('Energía actualizada', d.economia.tasa ? 'VP = Ea·tarifa·factor' : 'VP = Ea·tarifa·anios', a.energiaVP, 'Bs');
      q('Total', 'CT = I + VP', a.total, 'Bs');
    });
  }
  return desarrolloHtml(pasos, d);
}

function memoriaBombeoHtml(r, meta = {}) {
  const d = r.entrada;
  const resultados = resultadosBombeo(r);
  const controles = r.controles.map(c => c.protegido
    ? ['Protección ante ' + c.nombre.toLowerCase() + ' · ' + c.cita, 'Dispositivo declarado', 'Estudio propio', 'Cumple', null]
    : control(c.nombre + ' · ' + c.cita, c.valor, c.limite, c.unidad, c.ok, c.minimo, 2, (c.limite === 0 ? '≥ presión atmosférica · ' : c.signo + ' ') + f(c.limite) + ' ' + c.unidad));
  let economia = '<h2>Comparación económica</h2>';
  if (!r.economia) economia += '<p>Comparación económica no realizada.</p>';
  else {
    const { alternativas, recomendada } = r.economia;
    economia += tabla(['D (mm)', 'v (m/s)', 'Hb (m)', 'Régimen (m)', 'kWh/año', 'Inversión (Bs)', 'Energía VP (Bs)', 'Total (Bs)', 'Admisible'],
      alternativas.map(a => [...[a.D*1000,a.v,a.Hb,a.regimen,a.energia,a.inversion,a.energiaVP,a.total].map(x => f(x)), a.valida ? 'Sí' : 'No']))
      + (alternativas.filter(a => a.valida).length === 1 ? '<p>Solo una alternativa satisface ambos límites.</p>' : '')
      + '<p>' + (recomendada == null ? 'Ninguna alternativa admisible.' : 'Menor valor presente admisible para velocidad y presión en régimen: alternativa '
        + (recomendada+1) + ', Ø ' + f(alternativas[recomendada].D*1000) + ' mm.') + '</p>';
  }
  return documentoAgua({ meta, codigo: meta.codigo || codigoDocumento('EB', d), titulo: 'Memoria · Estación de bombeo',
    subtitulo: 'NB 689:2004 · Reglamentos de estaciones de bombeo (Reg. EB) y aducciones (Reg. A)',
    diseno: ['bombeo', r], resumen: resultados.slice(0,4), controles, avisos: r.avisos, notas: r.notas,
    secciones: seccionEntrada(entradaBombeo(r)) + '<h2>Método y ecuaciones</h2>' + metodoHtml([
      ...[...(r.s ? [['Ds', d.Ds]] : []), ['D', d.D], ['e', d.e], ...(d.economia?.alternativas ?? []).map(([D], i) => ['D' + (i+1), D])]
        .map(([nombre, valor]) => nombre + ' = ' + f(valor * 1000, 'dato') + ' mm / 1000 = ' + f(valor, 'dato') + ' m.'),
      'Qb = Qmáx.d·24/N. Una reserva igual y hasta dos bombas simultáneas con impulsión común. NB 689, 7.5 y 7.7.2, pp. 52 y 56–57.',
      'Hb = hs + hi + Δhs + Δhi + residual. Pérdida por ' + nombreDato(d.metodo) + ' más ΣKs·v²/(2g). Reg. EB 2.7.1, pp. 221–222.',
      ...(d.curva ? ['Parábola por tres puntos del fabricante. Se busca el cruce sin extrapolar, con q = Q/n.'] : []),
      'Para 5000 a 20000 habitantes se requieren al menos dos unidades activas y para más de 20000, tres. Para menos de 5000 basta una. NB 689, 7.7.2, pp. 56–57.',
      'Parada instantánea sin inercia. ΔH = a·1.05·v/g. Reg. A 4.4.5.1, p. 163 y Anexo D, p. 194.',
    ]) + desarrollo(r) + '<h2>Resultados</h2>' + tabla(['Magnitud', 'Valor', 'Unidad'], resultados)
      + (d.curva && r.Qop == null ? '<p>La curva del fabricante no cruza la del sistema en el intervalo ingresado.</p>' : '')
      + '<p>' + (r.cumple ? 'Cumple' : 'No cumple') + '. ' + (r.necesitaProteccion ? 'Se necesita protección contra ariete con estudio propio.' : 'No se requiere protección según la envolvente calculada.') + '</p>' + economia });
}

module.exports = { entradaBombeo, memoriaBombeoHtml, resultadosBombeo };
