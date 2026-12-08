const { formatoBO: fmt } = require('./perfilAduccion');
const { TEXTOS } = require('./planosAgua');
const { esc, fila, CSS_BASE, codigoDocumento, cabecera, tablaTrazabilidad, cuadroFirmas, pie } =
  require('../../../frava-canal/src/draw/controlDocumento');

function filasTuberias(r) {
  const { Cd, entrada, salida, rebose, limpieza } = r.tuberias;
  const diametro = (t) => t.D == null ? 'Por definir' : fmt(t.D * 1000);
  return [
    ['Caudal de entrada', fmt(entrada.Q), 'l/s'], ['Diámetro de entrada', diametro(entrada), 'mm'],
    ['Diámetro de salida', diametro(salida), 'mm'], ['Carga sobre el rebose', fmt(r.entrada.cargaRebose), 'm'],
    ['Tiempo de limpieza', fmt(r.entrada.tiempoLimpieza), 'h'], ['Coeficiente de descarga Cd', fmt(Cd)],
    ['Diámetro mínimo de rebose', fmt(rebose.Dmin * 1000), 'mm'], ['Rebose PVC', diametro(rebose), 'mm'],
    ['Diámetro mínimo de limpieza', fmt(limpieza.Dmin * 1000), 'mm'], ['Limpieza PVC', diametro(limpieza), 'mm'],
  ].map((datos) => [...datos.slice(0, 2), datos[2] ?? '', r.citas.tuberias]);
}

function memoriaObraAgua(r, datos, secciones) {
  const { titulo, codigo: lamina } = TEXTOS[r.obra];
  const meta = { ...datos, proyecto: datos.proyecto || 'Sistema de agua potable' };
  const codigo = meta.codigo || codigoDocumento(lamina.split('-')[0], r.entrada).replace(/^FC-/, 'FA-');
  const encabezado = cabecera({ titulo: `Memoria · ${titulo}`, subtitulo: 'NB 689 y su Reglamento · diciembre 2004', codigo, meta });
  const tuberias = [
    'Rebose: Q = Cd·A·√(2gh); diámetro ≥ al de entrada.',
    'Limpieza: A₀ = 2·S·√H/(Cd·T·√(2g)). S en m², Q en m³/s, H y h en m, T en s.',
    'Se selecciona el siguiente diámetro del catálogo PVC. Verificar el diámetro interior con el fabricante.',
  ];
  const bloques = [...secciones, ['Tuberías', tuberias, filasTuberias(r)]];
  const contenido = bloques.map(([seccion, ecuaciones, filas]) => `<h2>${esc(seccion)}</h2>
    ${ecuaciones.map((eq) => `<p class="eq">${esc(eq)}</p>`).join('')}
    <table>${filas.map(([a, b, c]) => fila(a, b, c)).join('')}</table>`).join('');
  const trazabilidad = tablaTrazabilidad(bloques.flatMap(([, , filas]) => filas)
    .map(([dato, valor, unidad, fuente]) => ({ dato, valor, unidad, fuente })));
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(titulo)}</title>
    <style>${CSS_BASE}</style></head><body>${encabezado}${contenido}${trazabilidad}
    <h2>Observaciones</h2><ul>${[...r.errores, ...r.avisos, ...r.notas].map((nota) => `<li>${esc(nota)}</li>`).join('')}</ul>
    ${cuadroFirmas(meta).replace('<h2>8. ', '<h2>')}${pie(codigo, meta)}</body></html>`
    .replaceAll('FRAVA Canal v', 'FRAVA Agua v');
}

function memoriaTanqueHtml(r, meta = {}) {
  const e = r.entrada, c = r.citas;
  return memoriaObraAgua(r, meta, [
    ['Capacidad', [
      'Debe ser igual al volumen que resulte mayor de las siguientes consideraciones: a) regulación, b) contra incendios, c) reserva. NB 689, 8.5, p. 62.',
      'Vr = (C/100)·(86,4·Qmáx.d)·t; Vi = 3,6·Qi·tᵢ; Vre = 3,6·Qmáx.d·tᵣ. Caudales de entrada en l/s, t en días, tᵢ y tᵣ en horas.',
    ], [
      ['Qmáx.d', fmt(e.Qmaxd, 5), 'l/s', c.regulacion], ['Alimentación', e.alimentacion, '', c.regulacion],
      ['Coeficiente C', fmt(e.C), '%', c.regulacion], ['Período de regulación', fmt(e.t), 'd', c.regulacion],
      ['Regulación Vr', fmt(r.Vr, 3), 'm³', c.regulacion],
      ...(e.incendio ? [['Qi', fmt(e.Qi), 'l/s', c.incendio], ['Duración de incendio', fmt(e.duracionIncendio), 'h', c.incendio]] : []),
      ['Incendio Vi', fmt(r.Vi, 3), 'm³', c.incendio], ['Horas de reserva', fmt(e.horasReserva), 'h', c.reserva],
      ['Reserva Vre', fmt(r.Vre, 3), 'm³', c.reserva], ['Capacidad adoptada', fmt(r.volumen, 3), 'm³', c.capacidad],
    ]],
    ['Geometría por unidad', [
      'S = Vunidad/H. Circular: D = √(4S/π). Rectangular: B = √(S/(L/B)); L = S/B.',
      'Altura de muros = H + revancha. Entrada para Qmáx.d/(n − 1) si n > 1, y para Qmáx.d si n = 1.',
      'Salida a 1/3–1/2 del diámetro de la tubería de salida sobre el fondo, mínimo 0,10 m.',
    ], [
      ['Unidades', r.unidades, '', c.ubicacion], ['Capacidad por unidad', fmt(r.volumenUnidad, 3), 'm³', c.capacidad],
      ['Área en planta', fmt(r.S), 'm²', 'Geometría de la unidad'], ['Altura útil', fmt(r.H), 'm', 'Criterio del proyectista'],
      ['Revancha', fmt(e.revancha), 'm', c.revancha], ['Altura de muros', fmt(r.alturaTotal), 'm', c.revancha],
      ...(r.D ? [['Diámetro del tanque', fmt(r.D, 3), 'm', 'Geometría circular']]
        : [['Largo × ancho', `${fmt(r.L)} × ${fmt(r.B)}`, 'm', 'Geometría rectangular']]),
      ['Pendiente del fondo', fmt(e.pendienteFondo), '%', c.tuberias],
      ['Altura de salida', r.tuberias.salida.alturaMax == null ? '≥ 0,10'
        : `${fmt(r.tuberias.salida.alturaMin)}–${fmt(r.tuberias.salida.alturaMax)}`, 'm', c.tuberias],
      ...(r.separacionFreatica == null ? [] : [['Fondo sobre nivel freático', fmt(r.separacionFreatica), 'm', c.ubicacion]]),
    ]],
  ]);
}

module.exports = { memoriaTanqueHtml, memoriaObraAgua };
