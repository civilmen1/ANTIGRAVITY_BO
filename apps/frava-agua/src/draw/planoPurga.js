const { elegirEscala } = require('../../../frava-canal/src/draw/laminaA3');
const { datosRevision } = require('../../../frava-canal/src/draw/controlDocumento');
const { vistasEstructura, dibujarIsometria, dimension, render } = require('./planosAgua');
const { modeloPurga } = require('./modeloPurga');
const { formatoBO: f } = require('./perfilAduccion');

function planoPurga(r, meta) {
  const { entrada: e, Hint: H, ejePiso: z } = r;
  const aire = r.tipo === 'aire', s = r.exterior / 2, b = r.B / 2;
  const terreno = r.terreno - r.piso, inferior = Math.min(-e.eLosa-e.ePobre, aire ? 0 : z-e.bajada-e.D);
  const superior = Math.max(terreno+r.ventilacion, H+e.eTapa) + .05;
  const escala = elegirEscala(1000 * Math.max((superior-inferior)/66, (s+Math.max(.3,e.vuelo))/36, (s+1.45)/55));
  const k = 1000/escala, vistas = vistasEstructura(escala, 102);
  const [planta, iso, corte, cuadro] = vistas;
  const fino = 'C-ANNO-DIMS', tubo = 'C-CANL-AGUA';
  const Y = h => k*(h-(superior+inferior)/2);
  const caras = modeloPurga(r, (parte, p, c, material) => {
    const obra = ['Losa','Base','Muro lateral','Muro frontal','Cubierta','Tapa sanitaria'].includes(parte);
    function contorno(v, pts) {
      const capa = obra ? 'C-CANL-SECT' : tubo;
      v.linea([...pts, pts[0]], capa, undefined, material.opacidad ? undefined : material.relleno);
    }
    if (!['Base','Losa','Cubierta'].includes(parte)) contorno(planta,p.map(([x,y]) => [x*k,y*k]));
    if (parte !== 'Muro frontal') contorno(corte,c.map(([x,h]) => [x*k,Y(h)]));
  });
  // Corte de las dos paredes cercanas para leer los accesorios en la isometría impresa.
  dibujarIsometria(iso, caras.filter(({ parte, puntos3d }) => {
    if (parte === 'Muro lateral') return puntos3d[0][0] > 0;
    if (parte === 'Muro frontal') return puntos3d[0][1] > 0;
    return true;
  }));
  dimension(planta, [-b*k,-s*k-10],[b*k,-s*k-10], f(r.B)+' m');
  dimension(planta, [-b*k,-s*k-10],[b*k,-s*k-10], f(r.B)+' m',true,-3);
  for (const x of [-s*k-6, (s+(aire ? .25 : 1.42))*k+4]) planta.texto(x, 5,'A');
  planta.texto(0, s*k+10, 'Tapa sanitaria 0.60 × 0.60 m');
  dimension(corte, [Y(0),-s*k-9],[Y(H),-s*k-9], f(H)+' m',true,-3);
  corte.linea([[-s*k-6,Y(terreno)],[-s*k,Y(terreno)]],fino);
  corte.linea([[s*k,Y(terreno)],[s*k+6,Y(terreno)]],fino);
  corte.texto(0,-38, 'Terreno ' + f(r.terreno) + ' m     Eje ' + f(r.piso+z) + ' m     Piso ' + f(r.piso) + ' m');
  cuadro.rotulos[0].valor = 'CUADRO DE ACCESORIOS';
  cuadro.tabla = true;
  cuadro.rotulos[0].p[1] -= 10;
  cuadro.separacionRegla = 2;
  const mm = x => f(x*1000,1)+' mm';
  const filas = [
    [aire ? 'Collarín sobre clave' : 'Tee de aducción', mm(e.D)],
    aire ? ['Válvula de cierre', mm(r.d)] : ['Reducción excéntrica', mm(e.D)+' a '+mm(r.d)],
    [aire ? 'Ventosa de doble efecto' : 'Válvula de compuerta', mm(r.d)],
    ['Tapa sanitaria', '0.60 × 0.60 m'], ['Drenaje', mm(e.drenaje)],
    ['Ventilación sobre terreno', f(r.ventilacion)+' m'],
    ...(H > 1.2 ? [['Peldaños', 'Cada 0.30 m']] : []),
    ...(!aire ? [['Descarga al cabezal', f(e.longitudDescarga)+' m'], ['Protección contra erosión', '1 conjunto']] : []),
  ];
  filas.forEach(([nombre, valor],i) => {
    const y = 24-i*6;
    cuadro.texto(-28,y,nombre);
    cuadro.texto(29,y,valor);
    cuadro.linea([[-56,y-2],[56,y-2]],fino);
  });
  const titulo = 'Cámara de purga de ' + r.tipo;
  return { titulo: titulo.toUpperCase(), subtitulo: r.etiqueta + ' · Niveles y dimensiones en m', escala, grupos: vistas,
    figura: P => vistas.map(v => render(v,P)).join(''),
    filas: [['CUADRO DE CANTIDADES', r.etiqueta,true], ['Hormigón', f(r.hormigon,3)+' m³'],
      ['Hormigón pobre', f(r.hormigonPobre,3)+' m³'], ['Ancho interior', f(r.B)+' m'],
      ['Altura interior', f(H)+' m'], ['Muros', f(e.eMuro)+' m'], ['Losa', f(e.eLosa)+' m'],
      ['Cubierta', f(e.eTapa)+' m'], ['Eje sobre piso', f(z)+' m'], ['Válvula', mm(r.d)],
      ...(aire ? [] : [['Cota de salida', f(e.cotaSalida)+' m'], ['Vaciado', f(r.vaciado.tiempo/60)+' min']])],
    notas: ['NB 689, 6.5.2, p. 49. ' + r.citas[r.tipo] + '.',
      aire ? 'Interponer cierre entre la aducción y la ventosa.' : 'Reducción a ras de solera. Descarga exterior acortada en las vistas. Respetar la longitud indicada.',
      'Mantener ventilación y acceso para herramientas. Accesorios esquemáticos. Diseño estructural no incluido.',
      'Grosores de línea según serie ISO 128 (0.18 / 0.35 / 0.70 mm).'],
    cajetin: { proyecto: meta.proyecto || 'Sistema de agua potable', contenido: titulo, lamina: r.etiqueta,
      elaborado: meta.usuario, fecha: meta.fecha, ...datosRevision({ ...meta, hoja: 1, hojas: 1 }) } };
}
module.exports = { planoPurga };
