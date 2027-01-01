const { numero } = require('../../../frava-agua/src/calc/tablaPuntos');
const { conTransferencia } = require('../../../frava-canal/src/costos/datosCostos');
const config = require('./configCostos');
const { num } = require('../../../frava-canal/src/draw/numero');
const { origenes } = config;
const { calcularVoladizo } = require('../calc/voladizo');
const { calcularArmado } = require('../calc/armado');
const { despieceMuro } = require('../draw/acerosMuro');
const { calcular, criterios } = require('./datos');

const partida = (clave, concepto, cantidad, unidad) => ({ clave, concepto, cantidad, unidad });

function transferir(origen, d, r) {
  const { B, corona, frente, gamma, phi, i, q, kh, qadm, hiladas } = d;
  const H = origen === 'gavion' ? hiladas.reduce((s, fila) => s + fila.alto, 0) : d.H;
  const condiciones = { H, gamma, phi, i, q, kh, qadm };
  let cumple = r.cumple, partidas;
  if (origen === 'armado') {
    const { espesorZapata: z, espesorBase: tb, espesorCorona: tc } = d;
    const h = H - z;
    if (d.nivelAgua) condiciones.nivelAgua = d.nivelAgua;
    const estabilidad = calcularVoladizo({ ...d, ...criterios, qadmSismo: qadm });
    cumple = cumple && estabilidad.ok && estabilidad.resultado.cumple;
    // Zapata, rectángulo y triángulo de la pantalla, como en el cálculo de estabilidad.
    const volumen = B * z + tc * h + (tb - tc) * h / 2 + (r.dentellon ? d.dentellonAncho * d.dentellonProfundidad : 0);
    partidas = [
      partida('hormigon', 'Hormigón f′c = ' + num(d.fc, 'dato') + ' MPa', volumen, 'm³'),
      partida('acero', 'Acero de refuerzo fy = ' + num(d.fy, 'dato') + ' MPa', despieceMuro(d, r)?.total ?? null, 'kg'),
      partida('encofrado', r.dentellon ? 'Encofrado · dentellón vaciado contra el suelo, sin encofrado adicional' : 'Encofrado', h + Math.hypot(h, tb - tc) + 2 * z, 'm²'),
    ];
  } else if (origen === 'gravedad') {
    partidas = [
      partida('muro', 'Hormigón ciclópeo o mampostería', (B + corona) / 2 * H, 'm³'),
      partida('encofrado', 'Encofrado', Math.hypot(H, frente) + Math.hypot(H, B - corona - frente), 'm²'),
    ];
  } else {
    partidas = [partida('gaviones', 'Gaviones', hiladas.reduce((s, f) => s + f.ancho * f.alto, 0), 'm³')];
  }
  return { cumple, partidas, condiciones };
}

function disenoMuro({ origen, datos }) {
  if (!Object.hasOwn(origenes, origen)) return { ok: false, errores: ['Origen desconocido.'], resultado: null };
  const caso = calcular(origen, datos, origen === 'armado' ? calcularArmado : undefined);
  if (!caso.ok) return caso;
  const alternativa = transferir(origen, caso.entrada, caso.resultado);
  return { ok: true, errores: [], resultado: { nombre: origenes[origen], origen, ...alternativa,
    aceroPlanilla: alternativa.partidas.find(p => p.clave === 'acero')?.cantidad ?? null } };
}

module.exports = { ...conTransferencia(config, transferir, numero), disenoMuro };
