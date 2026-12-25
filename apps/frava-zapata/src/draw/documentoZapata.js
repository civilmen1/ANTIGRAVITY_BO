const { materiales } = require('../calc/armado');
const { num, control, cuadroControles, documentoHtml, metodoHtml } = require('../../../frava-canal/src/draw/controlDocumento');
const { tablaVial } = require('../../../frava-vial/src/draw/documentoVial');
const { estado } = require('../../../frava-muro/src/draw/documentoMuro');
const { expo } = require('../../app.json');
const { campos, inicial, completar } = require('../ui/datos');
const { OBRAS } = require('../ui/menu');

function documentoZapata(d, r, datos, metodo, resultados, verificaciones,
  tipo = r.B == null ? 'verificar' : 'dimensionar', croquis = '', datosEntrada = null, desarrollo = '') {
  const { titulo, grupo } = OBRAS.find(o => o.id === tipo);
  const meta = { ...datos, proyecto: datos?.proyecto || grupo, version: expo.version };
  const ejemplo = datosEntrada ? null : completar(inicial[tipo], tipo);
  const entradas = datosEntrada?.filas ?? Object.entries(d).map(([k, v]) => {
    const [nombre, unidad] = campos[k];
    let origen = 'Usuario';
    if (['qadm', 'Df', 'gammaSuelo', 'Radm'].includes(k)) origen = 'Estudio geotécnico';
    else if (v === ejemplo[k]) origen = k === 'recubrimiento' ? 'NSR-10 C.7.7.1, pp. 108–109' : 'FRAVA Zapata · ejemplo';
    return [nombre, Number(num(v, 6)), unidad, origen];
  });
  const barras = (nombre, f) => [nombre, f.barras == null ? '—' : f.barras + ' Ø' + (d.diametro ?? 16), 'mm'];
  const resumen = tipo === 'pilote' ? [['Carga por pilote', num(r.cargaPorPilote, 1), 'kN'],
    ['Qadm por pilote', num(r.QadmPorPilote, 1), 'kN']] : [
    ['B × L', num(r.B ?? d.B) + ' × ' + num(r.L ?? d.L), 'm'], ['Altura h', num(r.h ?? d.h), 'm'],
    ...(tipo === 'combinada' ? [barras('Inferior', r.longitudinalInferior), barras('Superior', r.longitudinalSuperior),
      barras('Franja 1', r.transversal1), barras('Franja 2', r.transversal2)]
      : [barras('Barras X', r.flexionX), barras('Barras Y', r.flexionY)]),
  ];
  return documentoHtml({ app: 'Zapata', prefijo: 'FZ', titulo, meta, tipo, entrada: d, subtitulo: grupo,
    controles: verificaciones, resumen,
    avisos: r.avisos, notas: r.notas,
    secciones: `<h2>Datos de entrada</h2><h3>Datos generales</h3>${tablaVial(entradas, ['Dato', 'Valor', 'Unidad', 'Origen'])}${datosEntrada?.extra ?? ''}
    <h2>Método y ecuaciones</h2>${metodoHtml(metodo)}${desarrollo}
    <h2>Resultados</h2>${croquis}${tablaVial(resultados)}` });
}

const minimo = 'NSR-10 C.10.5.4 y C.7.12.2.1, pp. 155 y 116. Para fy < 420 MPa, ρmín = 0.0020. Para fy ≥ 420 MPa, ρmín = max(0.0014, 0.0018·420/fy). As = max(As requerido, ρmín·b·h), separación ≤ min(3h, 450 mm).';
const metodoArmado = [
  'ACI 318-08, según el texto de NSR-10 Título C. C.9.2.1, p. 133. Envolvente de 1.4D y 1.2D + 1.6L sin peso propio para el diseño estructural.',
  'Cortante a un canto útil de la cara, C.11-3, p. 180. φVc = 0.75·0.17·√f′c·b·d. Punzonamiento a d/2, C.11.11.2.1, pp. 215–217. φVc = 0.75·√f′c·bo·d·min[0.17(1 + 2/β), 0.083(αd/bo + 2), 0.33]. β es la relación entre lados mayor y menor. Resistencias en N con MPa y mm.',
  'Flexión, C.15.4, pp. 300–301 y C.10.2.7. Mu = 0.90·As·fy·(d − a/2), a = As·fy/(0.85·f′c·b).',
  minimo,
];

function filasCorte(nombre, c) {
  return [[nombre + ': Vu', num(c.Vu, 1), 'kN'], [nombre + ': φVc', num(c.phiVc, 1), 'kN']];
}

function filasArmado(nombre, f) {
  return [[nombre + ': momento de diseño', num(f.Mu, 1), 'kN·m'],
    [nombre + ': acero', num(f.As, 0), 'mm²'], [nombre + ': barras', num(f.barras, 0)],
    [nombre + ': separación', num(f.separacion, 0), 'mm']];
}

// En la pantalla estrecha, la referencia acompaña al límite.
function cuadroZapata(filas) {
  return cuadroControles(filas.map(([titulo, valor, limite, estado, uso]) => {
    const [nombre, ...fuentes] = titulo.split(' · ');
    const fuente = fuentes.join(' · ');
    return [nombre, valor, fuente ? limite + ' · ' + fuente : limite, estado, uso];
  }));
}

function comprobarArmado(cortes, flexiones, d, aislada = false) {
  const { db } = materiales(d);
  return [
    ...cortes.map(([nombre, c]) => control(nombre + ' · C.11', c.Vu, c.phiVc, 'kN', c.cumple, false, 1,
      'Vu ≤ ' + num(c.phiVc, 1) + ' kN')),
    ...flexiones.map(([nombre, f]) => {
      const provisto = f.barras == null ? null : f.barras * Math.PI * db ** 2 / 4;
      const criterio = aislada ? ' · discriminante ≥ 0' : '';
      const fila = control(nombre + ' · C.15.4' + criterio, provisto, f.As, 'mm²', f.cumple, true, 1,
        f.As == null ? 'Sin armado viable' : 'As ≥ ' + num(f.As, 1) + ' mm²');
      if (provisto != null) fila[1] = 'As provisto ' + fila[1];
      fila[5] = { criterioFlexion: aislada ? 'Mu ≤ φMn, discriminante ≥ 0' : 'Mu ≤ φMn · C.15.4' };
      return fila;
    }),
  ];
}

module.exports = { cuadroZapata, documentoZapata, estado, minimo, metodoArmado, filasCorte, filasArmado, comprobarArmado };
