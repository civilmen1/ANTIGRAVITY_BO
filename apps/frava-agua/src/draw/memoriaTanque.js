const { desarrolloObraAgua } = require('./desarrolloObras');
const { formatoBO: fmt } = require('./perfilAduccion');
const { TEXTOS, formatoAlturaSalida } = require('./planosAgua');
const { esc, fila, documentoAgua, nombreDato, control, deDetalle, metodoHtml, codigoDocumento, tablaTrazabilidad, tabla } =
  require('./documentoAgua');

function entradasObra(r) {
  const e = r.entrada, c = r.citas;
  const proyectista = 'Criterio del proyectista';
  const fuente = (campo, cita) => r.deAduccion?.includes(campo) ? `Aducción calculada · ${cita}` : cita;
  const capacidad = r.obra === 'tanque' ? [
    ['Qmáx.d', fmt(e.Qmaxd, r.deAduccion?.includes('Qmaxd') ? 2 : 'dato'), 'l/s', fuente('Qmaxd', c.regulacion)],
    ['Alimentación', nombreDato(e.alimentacion), '', c.regulacion],
    ['Coeficiente C', fmt(e.C), '%', c.regulacion],
    ['Período de regulación', fmt(e.t), 'd', c.regulacion],
    ['Considerar incendio', e.incendio ? 'Sí' : 'No', '', c.incendio],
    ...(e.incendio ? [
      ...(e.densidad == null ? [] : [['Densidad', fmt(e.densidad), 'hab/ha', c.incendio]]),
      ['Qi', fmt(e.Qi), 'l/s', c.incendio], ['Duración de incendio', fmt(e.duracionIncendio), 'h', c.incendio],
    ] : []),
    ['Horas de reserva', fmt(e.horasReserva), 'h', c.reserva],
    ['Forma', nombreDato(e.forma), '', proyectista],
    ...(e.forma === 'rectangular' ? [['Relación L/B', fmt(e.relacion), '', proyectista]] : []),
    ['Unidades', e.unidades, '', c.ubicacion], ['Revancha', fmt(e.revancha), 'm', c.revancha],
    ['Pendiente del fondo', fmt(e.pendienteFondo), '%', c.tuberias],
    ...(e.cotaFondo == null ? [] : [['Cota del fondo', fmt(e.cotaFondo), 'm', fuente('cotaFondo', c.ubicacion)]]),
    ...(e.nivelFreatico == null ? [] : [['Nivel freático', fmt(e.nivelFreatico), 'm', c.ubicacion]]),
  ] : [
    ['Caudal', fmt(e.Q, 3), 'l/s', fuente('Q', c.camara)], ['Retención', fmt(e.tiempo), 'min', c.camara],
    ['Ancho adoptado', fmt(e.B, 3), 'm', c.inspeccion],
    ['Desnivel piezométrico', e.desnivel == null ? 'Por definir en Aducción' : fmt(e.desnivel), 'm', fuente('desnivel', c.presion)],
  ];
  const diametro = d => d == null ? 'Por definir' : fmt(d * 1000);
  return tabla(['Dato', 'Valor', 'Unidad', 'Fuente'], [
    ...capacidad, ['Altura útil', fmt(e.H), 'm', proyectista],
    ['Diámetro de entrada', diametro(e.Dentrada), 'mm', fuente('Dentrada', c.tuberias)],
    ['Diámetro de salida', diametro(e.Dsalida), 'mm', fuente('Dsalida', c.tuberias)],
    ['Carga sobre el rebose', fmt(e.cargaRebose), 'm', c.tuberias],
    ['Tiempo de limpieza', fmt(e.tiempoLimpieza), 'h', c.tuberias],
  ]);
}

function memoriaObraAgua(r, meta, secciones) {
  const { titulo, codigo: lamina } = TEXTOS[r.obra];
  const codigo = meta.codigo || codigoDocumento(lamina.split('-')[0], r.entrada);
  if (r.obra === 'camarasPurga') return documentoAgua({ diseno: [r.obra, r], titulo: 'Memoria · ' + titulo, codigo, meta,
    subtitulo: 'NB 689 y Reglamento Técnico de Diseño de Aducciones · diciembre 2004',
    avisos: r.avisos, notas: r.notas, ...secciones, secciones: secciones.inicio + desarrolloObraAgua(r) + secciones.resultados });
  const tuberias = [
    ...['Dentrada', 'Dsalida'].filter(k => r.entrada[k] != null)
      .map(k => k + ' = ' + fmt(r.entrada[k] * 1000) + ' mm / 1000 = ' + fmt(r.entrada[k], 'dato') + ' m.'),
    'Rebose: Q = Cd·A·√(2gh); diámetro ≥ al de entrada.',
    'Limpieza: A₀ = 2·S·√H/(Cd·T·√(2g)). S en m², Q en m³/s, H y h en m, T en s.',
    'Se selecciona el siguiente diámetro del catálogo PVC. Verificar el diámetro interior con el fabricante.',
  ];
  const { entrada, rebose, limpieza, Cd } = r.tuberias;
  const bloques = [...secciones, ['Tuberías', tuberias, [
    ...(r.obra === 'tanque' ? [['Caudal de entrada por unidad', fmt(entrada.Q, 3), 'l/s']] : []),
    ['Diámetro mínimo de rebose', fmt(rebose.Dmin * 1000), 'mm'], ['Rebose PVC', fmt(rebose.D * 1000), 'mm'],
    ['Diámetro mínimo de limpieza', fmt(limpieza.Dmin * 1000), 'mm'], ['Limpieza PVC', fmt(limpieza.D * 1000), 'mm'],
  ]]];
  const contenido = bloques.map(([seccion, , filas]) => `<h3>${esc(seccion)}</h3>
    <table>${filas.map(([a, b, c]) => fila(a, b, c)).join('')}</table>`).join('');
  const tuberia = r.tuberias;
  const trazabilidad = tablaTrazabilidad([
    { dato: 'Coeficiente de descarga Cd', valor: fmt(Cd), fuente: r.citas.tuberias },
    { dato: 'Selección de diámetros', valor: 'Siguiente diámetro del catálogo PVC', fuente: r.citas.tuberias },
    ...(r.obra === 'tanque'
      ? [{ dato: 'Capacidad', valor: 'Mayor de regulación, incendio y reserva', fuente: r.citas.capacidad }]
      : [{ dato: 'Revancha', valor: '0.20', unidad: 'm', fuente: 'NB 689, p. 68 (analogía con tanques)' }]),
  ]);
  return documentoAgua({ diseno: [r.obra, r], titulo: `Memoria · ${titulo}`, subtitulo: 'NB 689 y su Reglamento · diciembre 2004', codigo, meta,
    avisos: [...r.errores, ...r.avisos],
    secciones: `<h2>Datos de entrada</h2>${entradasObra(r)}
      <h2>Método y ecuaciones</h2>${metodoHtml(bloques.flatMap(b => b[1]))}
      ${desarrolloObraAgua(r)}
    <h2>Resultados</h2>${contenido}`, adicionales: trazabilidad,
    resumen: [['Volumen', fmt(r.volumen, 3), 'm³'], ['Altura de muros', fmt(r.alturaTotal), 'm']],
    controles: ['rebose', 'limpieza'].map(k => {
      const { D, Dmin } = tuberia[k];
      return deDetalle(control('Diámetro de ' + k + ' · ' + r.citas.tuberias, D == null ? null : D * 1000, Dmin * 1000, 'mm', D == null ? null : D >= Dmin, true));
    }), notas: r.notas,
  });
}

function memoriaTanqueHtml(r, meta = {}) {
  const e = r.entrada, c = r.citas;
  return memoriaObraAgua(r, meta, [
    ['Capacidad', [
      'Debe ser igual al volumen que resulte mayor de las siguientes consideraciones: a) regulación, b) contra incendios, c) reserva. NB 689, 8.5, p. 62.',
      'Vr = (C/100)·(86,4·Qmáx.d)·t; Vi = 3,6·Qi·tᵢ; Vre = 3,6·Qmáx.d·tᵣ. Caudales de entrada en l/s, t en días, tᵢ y tᵣ en horas.',
    ], [
      ['Regulación Vr', fmt(r.Vr, 3), 'm³', c.regulacion],
      ['Incendio Vi', fmt(r.Vi, 3), 'm³', c.incendio],
      ['Reserva Vre', fmt(r.Vre, 3), 'm³', c.reserva], ['Capacidad adoptada', fmt(r.volumen, 3), 'm³', c.capacidad],
    ]],
    ['Geometría por unidad', [
      'S = Vunidad/H. Circular: D = √(4S/π). Rectangular: B = √(S/(L/B)); L = S/B.',
      'Altura de muros = H + revancha. Entrada para Qmáx.d/(n − 1) si n > 1, y para Qmáx.d si n = 1.',
      'Salida a 1/3–1/2 del diámetro de la tubería de salida sobre el fondo, mínimo 0,10 m.',
    ], [
      ['Capacidad por unidad', fmt(r.volumenUnidad, 3), 'm³', c.capacidad],
      ['Área en planta', fmt(r.S), 'm²', 'Geometría de la unidad'],
      ['Altura de muros', fmt(r.alturaTotal), 'm', c.revancha],
      ...(r.D ? [['Diámetro del tanque', fmt(r.D, 3), 'm', 'Geometría circular']]
        : [['Largo × ancho', `${fmt(r.L)} × ${fmt(r.B)}`, 'm', 'Geometría rectangular']]),
      ['Altura de salida', formatoAlturaSalida(r.tuberias.salida), 'm', c.tuberias],
      ...(r.separacionFreatica == null ? [] : [['Fondo sobre nivel freático', fmt(r.separacionFreatica), 'm', c.ubicacion]]),
    ]],
  ]);
}

module.exports = { memoriaTanqueHtml, memoriaObraAgua };
