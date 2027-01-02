const { desarrolloCaptacion } = require('./desarrolloObras');
const { memoriaTomaHtml } = require('../../../frava-canal/src/draw/memoriaToma');
const { ROTULO, AGUERO, ECUACION_REJA } = require('../calc/captacion');
const { formatoBO: fmt } = require('./perfilAduccion');
const { metadatos, documentoAgua, nombreDato, control, codigoDocumento, esc, fila, tablaTrazabilidad } = require('./documentoAgua');

const TITULO_CAPTACION = 'Memoria · Captación de agua';
const tabla = datos => `<table>${datos.map(([nombre, valor, unidad]) => {
  const cantidad = /^(Orificios|Barras|Espacios|Tr de)/.test(nombre);
  const decimales = cantidad ? 0 : unidad === 'mm' ? 2 : unidad === 'm²' ? 5 : 3;
  return fila(nombre, typeof valor === 'number' ? fmt(valor, decimales) : valor, unidad);
}).join('')}</table>`;
const lista = (notas) => `<ul>${notas.map((nota) => `<li>${esc(nota)}</li>`).join('')}</ul>`;

function memoriaRio(r, meta, codigo) {
  const { Qdis, Qmaxd, QminRio, TrCrecida } = r.requisitos;
  const { Af, m, n, W, As, At, k } = r.reja ?? {};
  const verificacion = `<h2>Reja gruesa y verificaciones del Reglamento</h2>
    <p>Af = c·Q/(k·va). m = ⌈Af/(s·l)⌉. n = m − 1. W = m·s + n·t. As = n·t·l. At = W·l.
    ${esc(ECUACION_REJA)}.</p>
    ${tabla([
      ['Q de diseño', Qdis, 'L/s'], ['Q captado', r.Qcaptado, 'L/s'], ['Q máximo diario', Qmaxd, 'L/s'],
      ['Q mínimo diario del río (Tr ≥ 5)', QminRio, 'L/s'], ['Límite ambiental', 0.20 * QminRio, 'L/s'],
      ['Tr de crecida', TrCrecida, 'años'], ['c', r.requisitos.c], ['k', k], ['va', r.requisitos.va, 'm/s'],
      ['Espaciamiento', r.requisitos.sGruesa, 'm'], ['Espesor de barra', r.requisitos.tBarra, 'm'],
      ['Longitud de barra', r.requisitos.lBarra, 'm'], ['Área efectiva requerida Af', Af, 'm²'],
      ['Espacios', m], ['Barras', n], ['Ancho', W, 'm'], ['Área de barras', As, 'm²'], ['Área total', At, 'm²'],
    ])}
    <p>Caudal de diseño según Reg. 2.4.1 (1): Qmáx.d con tanque o planta y Qmáx.h en alimentación directa.</p>
    ${lista(r.notas)}`;
  return memoriaTomaHtml(r, metadatos({ ...meta, codigo }), { app: 'Agua',
    extra: `<p>${esc(ROTULO)}</p>${verificacion}`,
    controles: [control('Límite ambiental · Reg. 2.4.1 (2); RMCH Ley 1333, art. 48',
      Qmaxd, 0.20 * QminRio, 'L/s', Qmaxd <= 0.20 * QminRio ? 'Cumple' : 'Aviso'),
      control('Crecida · Reg. 2.6.1 4', TrCrecida, 20, 'años', TrCrecida >= 20 ? 'Cumple' : 'Aviso', true, 0)] });
}

function memoriaCaptacionHtml(r, meta = {}) {
  const d = r.entrada;
  const codigo = codigoDocumento(r.requisitos ? 'TR' : 'CV', r.requisitos ?? d);
  if (r.requisitos) return memoriaRio(r, meta, codigo);
  return documentoAgua({ diseno: ['captacion', r], titulo: TITULO_CAPTACION, subtitulo: ROTULO, codigo, meta,
    avisos: [...r.errores, ...r.avisos],
    resumen: [['Altura adoptada', fmt(r.alturaTotal), 'm'], ['Lado interior', fmt(r.lado), 'm'], ['Rebose', r.Drebose, 'mm']],
    controles: [control('Estiaje · Reg. 3.4', d.Qdis, d.QminFuente, 'L/s', d.Qdis <= d.QminFuente),
      control('Velocidad · ' + AGUERO, r.v, 0.60, 'm/s', r.v <= 0.60 ? 'Cumple' : 'Aviso')],
    secciones: `<h2>Datos de entrada</h2>
    ${tabla([['Tipo', nombreDato(r.tipo)], ['Q de diseño', d.Qdis, 'L/s'], ['Aforo de estiaje', d.QminFuente, 'L/s'],
      ['Q máximo de la fuente', d.QmaxFuente, 'L/s'], ['Diámetro de salida', d.Dc, 'mm'], ['Orificio de criba', d.dCriba, 'mm'],
      ['Borde libre', d.E, 'm'], ['Pendiente de rebose', d.Srebose, '%'], ['Manning del rebose', d.nRebose],
      ...(r.pantalla ? [['Diámetro de orificio de pantalla', d.dPantalla, 'mm']] : []),
      ...(d.cSol != null ? [['Concentración de sólidos', d.cSol, 'kg/m³']] : []),
      ...(d.tSol != null ? [['Tiempo de acumulación', d.tSol, 'd'], ['Densidad de sólidos', d.rhoSol, 'kg/m³']] : []),
    ])}
    <h2>Método y ecuaciones</h2>
    <p>Ac = π·Dc²/4. v = Qdis/Ac y velocidad de referencia ≤ 0,60 m/s (${AGUERO}).</p>
    <p>H = máx(0,30; 1,56·v²/(2g)). Ht = A + B + H + D + E, con B = Dc y D = 0,03 m (${AGUERO}).
    A = 0,10 m (Reg. 3.5.2 5b). Se redondea Ht hacia arriba a 0,05 m.</p>
    <p>Canastilla Ø ≥ 2·Dc y longitud próxima a 6·Dc (${AGUERO}). Número de orificios = ⌈2·Ac/Aorificio⌉,
    por analogía con el filtro del Reg. 2.5.2 (2). Se verifica que el área abierta sea ≤ 50 % del área lateral.</p>
    ${r.pantalla ? `<p>Pantalla: Af = Qmáx/(0,8·0,60), n = ⌈Af/Aorificio⌉ + 1,
    b = dp·[12+n+3·(n−1)] (${AGUERO}).</p>` : ''}
    <p>Manning Q = A·RH^(2/3)·S^½/n para el rebose. Para sólidos Vs = c·t·Q/ρ (Reg. 2.5.5), con tiempo en
    segundos y caudal en m³/s.</p>
    ${desarrolloCaptacion(r)}
    <h2>Resultados</h2>
    ${tabla([
      ['Velocidad de salida', r.v, 'm/s'], ['Altura de agua H', r.H, 'm'], ['Ht calculada', r.Ht, 'm'],
      ['Ht adoptada', r.alturaTotal, 'm'], ['Lado interior', r.lado, 'm'], ['Canastilla · diámetro', r.Dcan, 'mm'],
      ['Canastilla · longitud', r.Lcan, 'm'], ['Orificios de criba', r.orificios], ['Área de criba', r.areaCriba, 'm²'],
      ...(r.pantalla ? [['Área de pantalla', r.pantalla.A, 'm²'], ['Orificios de pantalla', r.pantalla.n],
        ['Ancho de pantalla', r.pantalla.b, 'm']] : []),
      ['Rebose', r.Drebose, 'mm'], ['y/D en rebose', r.rebose?.yD], ['Limpieza', r.Dlimpieza, 'mm'],
      ...(r.Vs == null ? [] : [['Sedimentos', r.Vs, 'm³'], ['Reserva para sedimentos', r.A * r.lado ** 2, 'm³']]),
    ])}`,
    detalle: `<p>Caudal de diseño ≤ aforo de estiaje (Reg. 3.4). Rebose dimensionado para el caudal máximo de la fuente
    (Reg. 3.5.2 5c). Piso al 1,50 % y limpieza de diámetro comercial superior a la salida (Reg. 3.5.2 5e).</p>
    ${lista(r.notas)}`, adicionales: tablaTrazabilidad(r.coeficientes.map(({ nombre, ...dato }) => ({ dato: nombre, ...dato }))),
  });
}

module.exports = { TITULO_CAPTACION, memoriaCaptacionHtml };
