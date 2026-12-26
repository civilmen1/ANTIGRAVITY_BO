import React from 'react';
import { Text } from 'react-native';
import { memoriaTomaHtml } from '../../draw/memoriaToma';
import { svgPlantaToma, laminaTomaHtml, dxfToma } from '../../draw/planos';
import { vista3dToma } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularTomaUI, camposGaleria, camposToma, DIAMETROS_MINIMOS_GALERIA,
  INICIAL_TOMA_POR_TIPO, TIPOS_CAPTACION, TIPOS_TOMA } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno, svgDeMemoria } from '../panelEsquema';
import { useTema, crearEstilos, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

const ETIQUETA_FCC = ['Reducción de caudal por cambio climático', '%', { ayuda: 'Opcional, de 0 a 80 %' }];
const ETIQUETAS = {
  lateral: {
    Q: CAMPOS_CANAL.Q,
    H: ['Carga H', 'm'],
    Z: ['Desnivel Z', 'm'],
    M: ['Coeficiente M'],
    K: ['Contracción K (opcional)'],
    Vr: ['Velocidad del río Vr (opcional)', 'm/s'],
    Vc: ['Velocidad de entrada Vc (opcional)', 'm/s'],
    anchoCanal: ['Ancho del canal (opcional)', 'm'],
    L: ['Longitud del azud L (opcional)', 'm'],
    P: ['Altura del azud P', 'm'],
    Qcrecida: ['Caudal de crecida del azud', 'm³/s'],
    dn: ['Tirante aguas abajo dn (opcional)', 'm'],
  },
  tirolesa: {
    a: ['Luz entre barrotes a', 'm'],
    t: ['Ancho de barrote t', 'm'],
    alfa: ['Inclinación α (opcional)', '°'],
    mu: ['Coeficiente μ (opcional)'],
    b: ['Ancho de rejilla b', 'm'],
    L: ['Longitud adoptada L', 'm'],
    Qmax: ['Caudal de crecida Qmax', 'm³/s'],
    Brio: ['Ancho del río', 'm'],
    Qdis: ['Caudal de diseño Qdis', 'm³/s'],
  },
  galeria: {
    K: ['Conductividad hidráulica K', 'm/s'],
    H: ['Espesor saturado H', 'm'],
    h: ['Tirante en la galería h', 'm'],
    R: ['Radio de influencia R', 'm'],
    Lgaleria: ['Longitud adoptada (o indique Qdis)', 'm'],
    Qdis: ['Caudal de diseño (o indique longitud)', 'm³/s'],
    S: ['Pendiente del conducto S (opcional)', 'm/m'],
    n: ['Coeficiente de Manning (opcional)'],
    Ve: ['Velocidad de entrada Ve (opcional)', 'm/s'],
    NEestiaje: ['Profundidad del nivel de estiaje (opcional)', 'm'],
    anchoZanja: ['Ancho de zanja (opcional)', 'm'],
    D85acuifero: ['D85 del acuífero (opcional)', 'mm'],
    s: ['Abatimiento s', 'm'],
    r: ['Radio del dren r', 'm'],
    i: ['Gradiente hidráulico i', 'm/m'],
    D: ['Distancia a la ribera D', 'm'],
    Dd: ['Separación entre drenes Dd', 'm'],
    z: ['Profundidad del dren bajo el lecho z', 'm'],
    a: ['Tirante sobre el lecho a', 'm'],
    b: ['Espesor del acuífero bajo el dren (opcional)', 'm'],
    pd: ['Altura piezométrica pd (opcional)', 'm'],
    t: ['Tiempo de bombeo (opcional)', 's'],
    tEquilibrio: ['Tiempo de equilibrio', 's'],
    porosidad: ['Porosidad efectiva'],
  },
};

function resultadosToma(r) {
  if (r.tipo === 'tirolesa') return [
    ['Coeficiente c', formato(r.c, 5)], ['Coeficiente k', formato(r.k, 5)],
    ['Tirante sobre rejilla h', formato(r.h), 'm'],
    ['Longitud necesaria Lnec', formato(r.Lnec), 'm'],
    ['Longitud de diseño', formato(r.Ldiseno), 'm'],
    ['Captación en crecida Qcap', formato(r.Qcap, 5), 'm³/s'],
    ['Longitud de contraste (French)', formato(r.L_FC), 'm'],
  ];
  if (r.tipo === 'galeria') {
    const { conducto, orificios, forro, zanja, camaras, pozo } = r;
    const profundidad = (valor) => valor == null ? 'Sin dato' : `${formato(valor)} m`;
    return [
      ['Tipo de captación', r.metodo.nombre],
      ['Caudal unitario q', formato(r.q, 6), 'm³/s/m'], ['Caudal Q', formato(r.Q, 6), 'm³/s'],
      ['Longitud adoptada Ldis', formato(r.Ldis), 'm'],
      ['Diámetro del conducto', formato(conducto.D), 'm'],
      ['Tirante y', formato(conducto.y), 'm'], ['Llenado y/D', formato(conducto.ySobreD)],
      ['Velocidad V', formato(conducto.V), 'm/s'], ['Velocidad de entrada Ve', formato(orificios.Ve), 'm/s'],
      ['Área abierta A', formato(orificios.A, 6), 'm²/m'], ['Superficie abierta', formato(orificios.porcentaje), '%'],
      ['Agujeros Ø 10 mm por metro', orificios.nPorMetro],
      ...forro.capas.map(({ nombre, minimo, maximo, espesorMin }) => [
        `Forro · ${nombre}`, `${formato(espesorMin)} m · ${minimo.join('–')} / ${maximo.join('–')} mm`,
      ]),
      ...(forro.D15exteriorMax == null ? [] : [['D15 máximo del forro exterior', formato(forro.D15exteriorMax), 'mm']]),
      ['Ancho de zanja', formato(zanja.anchoZanja), 'm'],
      ['Ancho mínimo de zanja', profundidad(zanja.anchoMin)],
      ['Profundidad inicial de zanja', profundidad(zanja.fondoInicio)],
      ['Profundidad final de zanja', profundidad(zanja.fondoFinal)],
      ['Ancho de geomembrana', formato(zanja.anchoGeomembranaMin), 'm'],
      ['Cámaras de inspección', camaras.inspeccion.length],
      ...camaras.inspeccion.map(({ progresiva, profundidad: h }, i) => [
        `Cámara ${i + 1} · ${formato(progresiva)} m`, profundidad(h),
      ]),
      ['Profundidad del pozo colector', profundidad(pozo.profundidad)],
    ];
  }
  const colchon = r.azud?.colchon?.segunda;
  return [
    ['Ancho libre b', formato(r.b), 'm'], ['Ancho total B', formato(r.B), 'm'],
    ['Número de barrotes', r.barrotes], ['Sumergencia s', formato(r.s)],
    ['Ángulo de entrada α', formato(r.alfa), '°'],
    ['Longitud de transición L', formato(r.transicion?.L), 'm'],
    ...(r.azud ? [['Carga del azud H₀', formato(r.azud.H0), 'm']] : []),
    ...(colchon ? [
      ['Tirante contraído d₁', formato(colchon.d1), 'm'],
      ['Tirante conjugado d₂', formato(colchon.d2), 'm'],
      ['Profundidad del colchón Y', formato(colchon.Y), 'm'],
      ['Longitud del colchón', formato(colchon.longitud), 'm'],
    ] : []),
  ];
}

export function ResultadosObra({ r, obtenerValores }) {
  const { s } = useTema(estilos);
  if (!r.ok) return <Mensajes mensajes={r.errores} error />;
  return (
    <>
      <Resultados valores={obtenerValores(r)} />
      {r.coeficientes.map(({ nombre, valor, estado }) => (
        <Text key={nombre} style={s.coeficiente}>{nombre} = {valor} · {estado}</Text>
      ))}
      <Mensajes mensajes={r.avisos} />
      {r.cambioClimatico && <Mensajes mensajes={[r.cambioClimatico.resultado]} />}
    </>
  );
}

export default function Tomas(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera, meta } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_TOMA_POR_TIPO.lateral, calcularTomaUI);
  const generar = (datos) => memoriaTomaHtml(r, datos);
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      { id: '3d', etiqueta: '3D', generar: (opciones) => vista3dToma(r, opciones) },
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaToma(r) },
      { id: 'seccion', etiqueta: 'Sección', generar: () => svgDeMemoria(generar(meta)) },
    ]} datos={<>
      <Titulo n="01">Datos de la toma</Titulo>
      <Opciones acento={acento} valor={d.tipo} opciones={TIPOS_TOMA}
        onChange={(tipo) => setD((prev) => tipo === prev.tipo ? prev : INICIAL_TOMA_POR_TIPO[tipo])} />
      {d.tipo === 'galeria' && <>
        <Text style={s.coeficiente}>Tipo de captación</Text>
        <Opciones acento={acento} valor={d.caso} opciones={TIPOS_CAPTACION} onChange={set('caso')} />
      </>}
      <DatosNumericos campos={d.tipo === 'galeria' ? camposGaleria(d).filter((campo) => campo !== 'Dmin') : camposToma(d)}
        etiquetas={{ ...ETIQUETAS[d.tipo], fcc: ETIQUETA_FCC }} d={d} set={set} />
      {d.tipo === 'galeria' && <>
        <Text style={s.coeficiente}>Diámetro mínimo (opcional)</Text>
        <Opciones acento={acento} valor={d.Dmin ?? ''} opciones={ [['', 'Por defecto'], ...DIAMETROS_MINIMOS_GALERIA] }
          onChange={set('Dmin')} />
      </>}

    </>}>
      <Titulo n="02">Resultados</Titulo>
      <ResultadosObra r={r} obtenerValores={resultadosToma} />
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularTomaUI}
        resultadoActual={r} variables={VARIABLES_DISENO.tomas(d)} etiquetas={{ ...ETIQUETAS[d.tipo], Dmin: ["Diámetro mínimo", null, DIAMETROS_MINIMOS_GALERIA] }} />
      <BotonesMemoria {...props} accion="memoria-toma" titulo="Memoria de obra de toma"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="toma" titulo="Plano de obra de toma"
        deshabilitado={!r.ok} generarHtml={(datos) => laminaTomaHtml(r, datos).html}
        generarDxf={(datos) => dxfToma(r, datos)} nombreDxf={() => nombreDxf('toma', 'TO-01', new Date())} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  coeficiente: { fontFamily: F.texto, color: C.tinta, marginTop: 8 },
}));
