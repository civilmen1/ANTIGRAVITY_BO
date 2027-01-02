const { svgGrupo } = require('../../../frava-canal/src/draw/vista3d');
const { dibujarMapa, casoAgua, mapasAgua, idsMapas } = require('./mapasAgua');
const { vistaPlantaRed, vista3dRed } = require('./plantaRed');
const { perfilRed, graficasAgua } = require('./graficasAgua');
const { vista3dCamara } = require('./vista3dCamara');
const { vistaPlantaSanitario, vistaPerfilSanitario } = require('./esquemasSanitario');
const { vistaPlantaPluvial, vistaPerfilPluvial, vista3dSumidero, datosLaminaSumidero } = require('./esquemasPluvial');
const { caminoColector } = require('./laminaColector');
const { vista3dAduccion } = require('./vista3dAduccion');
const { svgPerfilAduccion } = require('./perfilAduccion');
const { vista3dCaptacion } = require('./vista3dCaptacion');
const { vistaCaptacion } = require('./planosCaptacion');
const { vista3dAgua } = require('./vista3dAgua');
const { vistaOrtogonalAgua, grupo, render } = require('./planosAgua');

const nombres = { Hb: 'Altura Hb', presion: 'Presión', estatica: 'Estática', piezo: 'Cotas', velocidad: 'Velocidad',
  poblacion: 'Población', volumen: 'Volumen', vaciado: 'Vaciado', llenado: 'Llenado', intensidad: 'Intensidad',
  captacion: 'Captación', distancia: 'Distancia' };
const sinRed = 'El mapa requiere al menos tres nudos de consumo no alineados.';

function plantaAduccion(r, tabla) {
  const puntos = tabla?.puntos ?? r.entrada.perfil.map(([x], i) => ({ id: String(i + 1), x, y: 0 }));
  const tramos = tabla?.tramos ?? puntos.slice(1).map((p, i) => ({ a: puntos[i].id, b: p.id }));
  const xs = puntos.map(p => p.x), ys = puntos.map(p => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys);
  const dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
  const k = Math.min(100 / (dx || 1), 48 / (dy || 1));
  const v = grupo([0, 0], 1 / k, tabla ? 'PLANTA DE ADUCCIÓN' : 'TRAZADO DESARROLLADO · SIN COORDENADAS', 76);
  const posiciones = new Map(puntos.map(p => [p.id, [(p.x - x0 - dx / 2) * k, (p.y - y0 - dy / 2) * k]]));
  for (const t of tramos) {
    const a = posiciones.get(t.a), b = posiciones.get(t.b);
    v.linea([a, b], 'C-CANL-AGUA');
  }
  for (const [id, [x, y]] of posiciones) {
    v.linea([[x - .7, y], [x, y + .7], [x + .7, y], [x, y - .7], [x - .7, y]]);
    if (puntos.length <= 12 || !tramos.some(t => t.a === id) || !tramos.some(t => t.b === id)) v.texto(x, y + 2, id);
  }
  return svgGrupo(v, render);
}

function esquemasAgua(tipo, r, { tabla, inicio, elegida, impresa } = {}) {
  if (tipo === 'poblacion') return [];
  let iso, planta, perfil;
  if (tipo === 'red') {
    iso = o => vista3dRed(r, o);
    planta = () => vistaPlantaRed(r, impresa);
    perfil = () => perfilRed(r);
  } else if (tipo === 'sanitario' || tipo === 'pluvial') {
    if (!r.camaras.length || !r.tramos.length) return [];
    const lluvia = tipo === 'pluvial';
    iso = o => vista3dCamara(r, elegida, o, lluvia);
    planta = () => (lluvia ? vistaPlantaPluvial : vistaPlantaSanitario)(r);
    perfil = () => (lluvia ? vistaPerfilPluvial : vistaPerfilSanitario)({ ...r, tramos: caminoColector(r, inicio) });
  } else if (tipo === 'aduccion') {
    iso = o => vista3dAduccion(r, o);
    planta = () => plantaAduccion(r, tabla);
    perfil = () => svgPerfilAduccion(r);
  } else if (tipo === 'sumidero') {
    iso = o => vista3dSumidero(r, o);
    planta = () => svgGrupo(datosLaminaSumidero(r, {}, 'planta').grupos[0], render);
    perfil = () => svgGrupo(datosLaminaSumidero(r, {}, 'perfil').grupos[2], render);
  } else if (tipo === 'captacion') {
    iso = o => vista3dCaptacion(r, o);
    planta = () => vistaCaptacion(r, 'planta');
    perfil = () => vistaCaptacion(r, 'corte');
  } else {
    iso = o => vista3dAgua(r, o);
    planta = () => vistaOrtogonalAgua(r, 'planta');
    perfil = () => vistaOrtogonalAgua(r, 'corte');
  }
  const titulo3d = tipo === 'sanitario' ? '3D cámara' : tipo === 'sumidero' ? '3D sumidero' : '3D';
  return [{ id: '3d', etiqueta: titulo3d, generar: iso }, { id: 'planta', etiqueta: 'Planta', generar: planta },
    { id: 'perfil', etiqueta: 'Perfil', generar: perfil }];
}

function vistasAgua(tipo, r, opciones, extras = []) {
  const mapas = r.ok ? idsMapas(tipo, r).map(id => ({
    id, etiqueta: nombres[id], mapa: true, generar: () => {
      const [m] = mapasAgua(tipo, casoAgua(r), id);
      if (!m) return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 80"><text x="180" y="40" text-anchor="middle" font-size="11">' + sinRed + '</text></svg>';
      return { xml: dibujarMapa(m), nota: m.nota };
    },
  })) : [];
  const curvas = tipo === 'bombeo' && r.ok ? ['Operación', 'Ariete'].map((etiqueta, i) => ({
    id: 'curva' + i, etiqueta, generar: () => graficasAgua(tipo, r)[i],
  })) : [];
  return [...esquemasAgua(tipo, r, opciones), ...extras, ...mapas, ...curvas];
}

module.exports = { vistasAgua, esquemasAgua, sinRed };
