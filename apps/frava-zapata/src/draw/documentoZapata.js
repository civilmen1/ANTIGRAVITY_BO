const { enCm } = require('../../../frava-canal/src/draw/numero');
const { avisosCuantia } = require('./cuantiasZapata');
const { esc, num, control, cuadroControles, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, completar, baseMedianera } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

function documentoZapata(d, r, datos, metodo, resultados, verificaciones,
  tipo = r.B == null ? 'verificar' : 'dimensionar', croquis = '', datosEntrada = null, desarrollo = '', curvas = '') {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const ejemplo = datosEntrada ? null : completar(tipo === 'medianera' ? baseMedianera : inicial[tipo], tipo);
  const entradas = datosEntrada?.filas ?? Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    let origen = 'Usuario';
    if (['qadm', 'Df', 'gammaSuelo', 'Radm'].includes(k)) origen = 'Estudio geotécnico';
    else if (v === ejemplo[k]) origen = k === 'recubrimiento' ? 'NSR-10 C.7.7.1, pp. 108–109' : 'FRAVA Zapata · ejemplo';
    return [nombre, v, unidad, origen];
  });
  const barras = (nombre, f) => [nombre, f.barras == null ? '—' : f.barras + ' Ø' + (d.diametro ?? 16), 'mm'];
  const resumen = tipo === 'losaCimentacion' ? [
    ['A × B', num(r.A) + ' × ' + num(r.B), 'm'], ['Altura', num(d.h), 'm'],
    ['Presión máxima', num(r.qmax), 'kPa'], ['Asiento máximo', num(r.asientoMax), 'mm'],
  ] : tipo === 'medianera' ? [
    ['Exterior B × L', num(d.B1) + ' × ' + num(d.L1), 'm'],
    ['Interior B × L', num(d.B2) + ' × ' + num(d.L2), 'm'],
    ['Viga b × h', num(d.bv) + ' × ' + num(d.hv), 'm'],
    ['Presión exterior', num(r.q1), 'kPa'], ['Presión interior', num(r.interior.qmax), 'kPa'],
  ] : tipo === 'pilote' ? [['Carga por pilote', num(r.cargaPorPilote, 1), 'kN'],
    ['Qadm por pilote', num(r.QadmPorPilote, 1), 'kN']] : [
    ['B × L', num(r.B ?? d.B) + ' × ' + num(r.L ?? d.L), 'm'], ['Altura h', num(r.h ?? d.h), 'm'],
    ...(tipo === 'corrida' ? [['Presión máxima', num(r.qmax), 'kPa'], ['Momento por metro', num(r.momento), 'kN·m/m']]
      : tipo === 'combinada' ? [barras('Inferior', r.longitudinalInferior), barras('Superior', r.longitudinalSuperior),
      barras('Franja 1', r.transversal1), barras('Franja 2', r.transversal2)]
      : [barras('Barras X', r.flexionX), barras('Barras Y', r.flexionY)]),
  ];
  if (tipo !== 'losaCimentacion' && tipo !== 'pilote' && tipo !== 'corrida') {
    metodo.push(
      'NSR-10 C.11.1.2 y C.12.1.2, pp. 177 y 229. Se limita la raíz de f′c a 8.3 en cortante, punzonamiento y desarrollo.',
      'C.10.14.1 y C.15.8.1.1, pp. 174 y 303. Rige la menor resistencia al aplastamiento. El aumento en el apoyo se limita por el tronco 1V a 2H y los bordes de la base (A2, p. 26).',
      'C.15.8.2.1, p. 304. Se adoptan al menos cuatro pasadores. En compresión se excluye el doblez (C.12.1.1, p. 229). El traslapo aumenta un tercio con f′c de columna menor de 21 MPa (C.12.16.1, p. 255).',
      'C.15.6.2–3, p. 302. Se verifica la longitud recta completa desde la cara. Para barras superiores con más de 300 mm de hormigón debajo, ψt = 1.3 (C.12.2.4, p. 232).',
      'C.12.5, pp. 234–235. Si falta longitud se comprueba el gancho de 90° con el acero excedente y k = 0.7 desde 65 mm de recubrimiento, o 1 en otro caso. La extensión es 12 diámetros (C.7.1.2, p. 103).');
    if (r.pasadores1) metodo.push('C.22.5.1 y C.9.3.5, pp. 424 y 139. Con h ≥ 0.20 m se compara la envolvente de cada cara longitudinal con la resistencia del hormigón simple.');
    if (r.pilotes) metodo.push('C.22.7.3, p. 427. Solo se omite el anclaje donde el momento es nulo.');
  }
  if (r.conMomentos) {
    metodo.push('C.11.11.7.2 y C.13.5.3.2. Se suman las tensiones en la esquina más solicitada del perímetro interior. ' +
      (r.pilotes ? 'Cada fuerza exterior es la reacción por la fracción de C.15.5.4.' :
        'Se descuenta la reacción interior solo en contacto total. Con despegue se conservan V y M íntegros.'));
  }
  if (r.unionMomento) {
    metodo.push('C.15.8.1.3, C.7.6.3–4 y C.10.9.1. Con tracción se busca el menor número de barras entre 0.005 y 0.04 del área bruta, con dos diámetros por empalme. Para igual número se minimiza el aprovechamiento biaxial por suma lineal, criterio de proyecto.',
      'C.10.2 y C.9.3.2. Se busca c por bisección hasta φPn = Pu en cada dirección. Las distancias se miden desde la cara comprimida y los momentos respecto del centro. No se descuenta el hormigón desplazado. β1 vale 0.85 hasta 28 MPa y baja 0.05 por cada 7 MPa adicionales hasta 0.65.',
      'C.12.17.2 y C.12.15.1. Todas las barras se empalman en clase B. El gancho de la unión se desarrolla sin reducción por acero sobrante. C.12.5 permite k = 0.7 con 65 mm laterales y 50 mm en la pata.');
  }
  if (verificaciones.some(f => f[0].startsWith('Cuantía máxima'))) {
    metodo.push('C.10.3.5. La cuantía máxima de flexión se calcula sobre b·d de cada capa con εt = 0.004. El bloque comprimido tiene profundidad β1·3·d/7.');
  }
  const html = documentoHtml({ app: 'Zapata', prefijo: 'FZ', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles: verificaciones, resumen,
    css: 'figure{break-inside:avoid-page}figure figcaption{break-after:auto}figure svg{vertical-align:middle}',
    avisos: [...new Set([...(r.avisos ?? []), ...avisosCuantia(verificaciones)])], notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}${datosEntrada?.extra ?? ''}
    <h2>Método y ecuaciones</h2>${metodoHtml(metodo)}${desarrollo}
    <h2>Resultados</h2>${croquis}${tablaVial(resultados)}` });
  // Conservar la numeración de Observaciones y Control y colocar las figuras tras el veredicto.
  const caso = { ok: true, entrada: d, resultado: r };
  return html.replace(/<h2>\d+\. Observaciones<\/h2>/, encabezado => graficas(tipo, caso, curvas) + encabezado);
}

function graficas(tipo, caso, curvas) {
  const { mapasZapata } = require('./mapasZapata');
  const { mapaIsovalores } = require('../../../frava-canal/src/draw/isovalores');
  const { vistaZapata } = require('./planosZapata');
  const vistas = tipo === 'pilote' ? ['3d'] : tipo === 'cabezal' ? ['perfil','3d'] : ['planta','perfil','3d'];
  const esquema = vistas.map(id => `<figure>${vistaZapata(caso,id).replace('<svg ', '<svg width="440" height="310" ')}</figure>`).join('');
  const figuras = mapasZapata(tipo,caso).map(m =>
    `<figure><h3>${esc(m.titulo)}</h3>${mapaIsovalores(m).replace('<svg ', '<svg width="470" ')}
    <figcaption>${esc(m.nota)}</figcaption></figure>`).join('');
  return `<section><h3>Esquema de diseño</h3>${esquema}
    <h3>Gráficas de diseño</h3>${figuras}${curvas}</section>`;
}

const minimo = 'NSR-10 C.10.5.4 y C.7.12.2.1, pp. 156 y 117. Para fy < 420 MPa, ρmín = 0.0020. Para fy ≥ 420 MPa, ρmín = max(0.0014, 0.0018·420/fy). As = max(As requerido, ρmín·b·h), separación ≤ min(3h, 45 cm).';
const metodoArmado = [
  'ACI 318-08, según el texto de NSR-10 Título C. C.9.2.1, p. 134. Envolvente de 1.4D y 1.2D + 1.6L sin peso propio para el diseño estructural.',
  'Cortante a un canto útil de la cara, C.11-3, p. 180. Punzonamiento a d/2, C.11.11.2.1, pp. 215–217. β es la relación entre lados mayor y menor. Resistencias en N con MPa y mm.',
  'Flexión, C.15.4, pp. 300–301 y C.10.2.7. Se adopta φ = 0.90 y la raíz menor de la ecuación de equilibrio.',
  minimo,
];

function filasCorte(nombre, c) {
  return [[nombre + ': Vu', num(c.Vu, 1), 'kN'], [nombre + ': φVc', num(c.phiVc, 1), 'kN']];
}

function filasArmado(nombre, f) {
  return [[nombre + ': momento de diseño', num(f.Mu, 1), 'kN·m'],
    [nombre + ': acero', num(f.As, 0), 'mm²'], [nombre + ': barras', num(f.barras, 0)],
    [nombre + ': separación', enCm(f.separacion), 'cm']];
}

// En la pantalla estrecha, la referencia acompaña al límite.
function cuadroZapata(filas) {
  return cuadroControles(filas.map(([titulo, valor, limite, estado, uso]) => {
    if (titulo.startsWith('Cuantía ')) return [titulo, valor, limite, estado, uso];
    const [nombre, ...fuentes] = titulo.split(' · ');
    const fuente = fuentes.join(' · ');
    return [nombre, valor, fuente ? limite + ' · ' + fuente : limite, estado, uso];
  }));
}

function controlSeparacion(nombre, paso, limite, cumple, minimo = false) {
  const cm = paso == null ? null : paso / 10;
  const fila = control(nombre, cm, limite / 10, 'cm', cumple, minimo);
  // Conservar el redondeo hacia el lado que falla cuando las cifras coinciden.
  if (cm != null) fila[1] = Number(num(cm, 2, cumple ? undefined : limite / 10)) + ' cm';
  fila[2] = (minimo ? '≥ ' : '≤ ') + enCm(limite) + ' cm';
  return fila;
}

function comprobarArmado(cortes, flexiones) {
  return [
    ...cortes.map(([nombre, c]) => control(nombre + ' · C.11', c.Vu, c.phiVc, 'kN', c.cumple, false, 1,
      'Vu ≤ ' + num(c.phiVc, 1) + ' kN')),
    ...flexiones.filter(([, f]) => !f.cumple).map(([nombre, f]) =>
      control(nombre + ' · C.15.4', f.Mu, null, 'kN·m', false, false, 2, 'Sin armado viable')),
  ];
}

module.exports = { cuadroZapata, documentoZapata, estado, minimo, metodoArmado, filasCorte, filasArmado, comprobarArmado, controlSeparacion };
