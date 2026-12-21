const { esc } = require('../../../frava-canal/src/draw/controlDocumento');
const { version } = require('../../app.json').expo;

// El azimut crece desde el norte hacia el este. El desplazamiento positivo
// queda a la derecha de quien mira aguas abajo.
function ejeVial({ hidraulica: h, estructura: d, resistencia }, { este, norte, azimut } = {}) {
  if (![este, norte, azimut].every(Number.isFinite)) throw new Error('Indica Este, Norte y azimut válidos.');
  const a = azimut * Math.PI / 180;
  const s = Math.sin(a), c = Math.cos(a);
  const punto = (t, offset = 0) => [
    este + t * s + offset * c, norte + t * c - offset * s, h.cotaEntrada - t * h.S,
  ];
  const mitad = resistencia.cargas.Bc / 2;
  const celdas = Array.from({ length: d.celdas }, (_, i) => ({
    nombre: `Celda-${i + 1}`,
    offset: -mitad + d.espesorMuro + d.luz / 2 + i * (d.luz + d.espesorMuro),
  }));
  return { punto, mitad, celdas };
}

function landXmlVial(caso, georef, meta = {}) {
  const { hidraulica: h, estructura: d } = caso;
  const { punto, celdas } = ejeVial(caso, georef);
  const [fecha, hora] = new Date().toISOString().slice(0, 19).split('T');
  function boca(nombre, tipo, flujo, [e, n, z]) {
    const rim = z + d.altura + d.espesorLosaSuperior + d.relleno;
    const conexiones = celdas.map(c =>
      `<Invert elev="${z}" flowDir="${flujo}" refPipe="${c.nombre}"/>`).join('');
    return `<Struct name="${nombre}" elevRim="${rim}" elevSump="${z - d.espesorLosaInferior}">`
      + `<Center>${n.toFixed(3)} ${e.toFixed(3)}</Center><${tipo}/>${conexiones}</Struct>`;
  }
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<LandXML xmlns="http://www.landxml.org/schema/LandXML-1.2" version="1.2" date="${fecha}" time="${hora}">`,
    '<Units><Metric areaUnit="squareMeter" linearUnit="meter" volumeUnit="cubicMeter" temperatureUnit="celsius" pressureUnit="HPA" diameterUnit="millimeter"/></Units>',
    `<Project name="${esc(meta.proyecto || 'Drenaje vial')}"/><Application name="FRAVA Vial" version="${version}"/>`,
    '<PipeNetworks><PipeNetwork name="Cajón" pipeNetType="storm"><Structs>',
    boca('Entrada', 'InletStruct', 'out', punto(0)),
    boca('Salida', 'OutletStruct', 'in', punto(h.L)),
    '</Structs><Pipes>',
    ...celdas.map(c => `<Pipe name="${c.nombre}" refStart="Entrada" refEnd="Salida" length="${h.L}" slope="${h.S}">`
      + `<RectPipe width="${1000 * d.luz}" height="${1000 * d.altura}" thickness="${1000 * d.espesorMuro}" mannings="${h.n ?? 0.012}"/></Pipe>`),
    '</Pipes></PipeNetwork></PipeNetworks></LandXML>', '',
  ].join('\n');
}

// Variante del modelo R2010 de tuberiasDxf de Agua, con ejes de solera y huella en planta.
function dxfCivilVial(caso, georef) {
  const { punto, mitad, celdas } = ejeVial(caso, georef);
  const { L } = caso.hidraulica;
  const solera = 'C-STRM-INVT';
  let siguiente = 256;
  const handle = () => (siguiente++).toString(16).toUpperCase();
  const pares = [0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1024', 9, '$INSUNITS', 70, 6, 0, 'ENDSEC',
    0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 5, handle(), 100, 'AcDbSymbolTable', 70, 2];
  for (const [capa, color, grosor] of [[solera, 5, 35], ['S-CONC', 7, 70]]) {
    pares.push(0, 'LAYER', 5, handle(), 100, 'AcDbSymbolTableRecord', 100, 'AcDbLayerTableRecord',
      2, capa, 70, 0, 62, color, 370, grosor, 6, 'Continuous');
  }
  pares.push(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES');
  for (const { offset } of celdas) {
    const id = handle();
    pares.push(0, 'POLYLINE', 5, id, 100, 'AcDbEntity', 8, solera, 100, 'AcDb3dPolyline',
      66, 1, 10, 0, 20, 0, 30, 0, 70, 8);
    for (const t of [0, L]) {
      const [x, y, z] = punto(t, offset);
      pares.push(0, 'VERTEX', 5, handle(), 330, id, 100, 'AcDbEntity', 8, solera, 100, 'AcDbVertex',
        100, 'AcDb3dPolylineVertex', 10, x, 20, y, 30, z, 70, 32);
    }
    pares.push(0, 'SEQEND', 5, handle(), 330, id, 100, 'AcDbEntity', 8, solera);
  }
  pares.push(0, 'LWPOLYLINE', 5, handle(), 100, 'AcDbEntity', 8, 'S-CONC', 100, 'AcDbPolyline', 90, 4, 70, 1);
  for (const [x, y] of [punto(0, -mitad), punto(L, -mitad), punto(L, mitad), punto(0, mitad)]) {
    pares.push(10, x, 20, y);
  }
  return [...pares, 0, 'ENDSEC', 0, 'EOF', ''].join('\n');
}

module.exports = { landXmlVial, dxfCivilVial };
