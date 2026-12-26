import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { memoriaAforoHtml } from '../../draw/memoriaAforo';
import { svgPlantaAforo, laminaAforoHtml, dxfAforo, vista3dLateralVillon } from '../../draw/planos';
import { vista3dAforo } from '../../draw/vista3d';
import { BotonOptimizar } from '../optimizar';
import { VARIABLES_DISENO } from '../variablesDiseno';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularAforoUI, camposAforo, COEFICIENTES_M_VILLON, GARGANTAS, INICIAL_AFORO, INICIAL_POR_TIPO, TIPOS_AFORO } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { PanelDiseno, svgDeMemoria } from '../panelEsquema';
import { useTema, crearEstilos, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

const ETIQUETAS = {
  ...CAMPOS_CANAL,
  b: ['Ancho de compuerta b', 'm'],
  L: ['Longitud de cresta L', 'm'],
  N: ['Contracciones laterales N', undefined, { teclado: 'number-pad' }],
  h: ['Carga h', 'm'],
  Ha: ['Carga aguas arriba Ha', 'm'],
  Hb: ['Carga aguas abajo Hb (opcional)', 'm'],
  a: ['Abertura a', 'm'],
  diametro: ['Diámetro del orificio', 'm'],
  ancho: ['Ancho del orificio', 'm'],
  alto: ['Altura del orificio', 'm'],
  Cd: ['Coeficiente de descarga Cd'],
  Cc: ['Coeficiente de contracción Cc'],
  P: ['Altura del paramento P', 'm'],
  Hd: ['Carga de diseño Hd (m), opcional'],
  Kp: ['Coef. de pilas Kp, opcional'],
  Ka: ['Coef. de estribos Ka, opcional'],
  C: ['Coeficiente C, opcional'],
  Lc: ['Longitud de cresta Lc', 'm'],
  h2: ['Carga aguas abajo h2 (m), opcional'],
  B: ['Ancho del canal B', 'm'],
  Q1: ['Caudal de llegada Q1', 'm³/s'],
  y1: ['Tirante aguas arriba y1', 'm'],
  Cm: ['Coeficiente de De Marchi Cm, opcional'],
};
const ETIQUETAS_CRESTA_ANCHA = {
  ...ETIQUETAS,
  b: ['Ancho de cresta b', 'm'],
  Cd: ['Coeficiente de descarga Cd, opcional'],
};
const ETIQUETAS_LATERAL = {
  ...ETIQUETAS,
  L: ['Longitud del vertedero L', 'm'],
  Q: ['Caudal vertido Q', 'm³/s'],
};
const ETIQUETAS_LATERAL_VILLON = {
  ...ETIQUETAS_LATERAL,
  b: CAMPOS_CANAL.b,
  n: ['Rugosidad de Manning n'],
  S: ['Pendiente S', 'm/m'],
  a: ['Altura de cresta a (opcional)', 'm'],
  Qv: ['Caudal vertido Qv', 'm³/s'],
  Q0: ['Caudal aguas arriba Q0', 'm³/s'],
  y0: ['Tirante aguas arriba y0 (opcional)', 'm'],
  y1: ['Tirante aguas abajo y1 (opcional)', 'm'],
  Q1: ['Caudal aguas abajo Q1 (opcional)', 'm³/s'],
  mUsuario: ['Coeficiente m del usuario'],
  taludCresta: ['Talud de cresta (opcional)', 'H:1V'],
  dL: ['Paso de integración dL (opcional)', 'm'],
};
const ETIQUETAS_DISENO = {
  ...CAMPOS_CANAL,
  Q: ['Caudal máximo Q', 'm³/s'],
  Qmin: ['Caudal mínimo Qmin (opcional)', 'm³/s'],
  S: ['Pendiente S', 'm/m'],
  n: ['Rugosidad de Manning n'],
  H: ['Altura total del canal H', 'm'],
  St: ['Relación Hb/Ha (opcional)'],
  E1: ['Cota de fondo E1 (100 m por defecto)', 'm', { teclado: 'numbers-and-punctuation' }],
};

function TablaDiseno({ columnas, filas }) {
  const { s } = useTema(estilos);
  return (
    <ScrollView horizontal>
      <View>
        {[columnas, ...filas].map((fila, i) => (
          <View key={i} style={s.fila}>
            {fila.map((valor, j) => (
              <Text key={j} style={[s.celda, columnas[j] === 'Estado' && s.estado, !i && s.encabezado]}>{valor}</Text>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function DisenoParshall({ r }) {
  const { s } = useTema(estilos);
  return (
    <>
      <Resultados valores={[[ 'Tirante normal yn', formato(r.yn), 'm' ]]} />
      <Text style={s.etiqueta}>Gargantas candidatas</Text>
      <TablaDiseno columnas={['W (m)', 'Ha (m)', 'Hb (m)', 'X (m)', 'y_arriba (m)', 'p (m)', 'BL (m)', 'Estado']}
        filas={r.candidatas.map((c) => [
          ...[c.W, c.Ha, c.Hb, c.X, c.y_arriba, c.p, c.BL].map((valor) => formato(valor, 4)),
          c === r.recomendada ? 'Recomendada' : c.motivo ?? 'Admitida',
        ])} />
      {r.cotas && <>
        <Resultados valores={[
          ['Fondo E1', formato(r.cotas.E1), 'm'],
          ['Cresta E2', formato(r.cotas.E2), 'm'],
          ['Nivel de agua aguas arriba', formato(r.cotas.nivelAgua), 'm'],
        ]} />
        <Text style={s.etiqueta}>Regla Ha–Q</Text>
        <TablaDiseno columnas={['Q (m³/s)', 'Ha (m)']}
          filas={r.regla.map(({ Q, Ha }) => [formato(Q, 5), formato(Ha, 4)])} />
      </>}
    </>
  );
}

const MODOS_INVERSOS = {
  compuerta: ['inverso', 'Abertura a'],
  parshall: ['inverso', 'Carga Ha'],
  lateral: ['L', 'Longitud L'],
  lateralVillon: ['L', 'Longitud L'],
};
const RESULTADOS_AFORO = {
  lateralVillon: [['Q0', 'Caudal aguas arriba Q0', 'm³/s'], ['y0', 'Tirante aguas arriba y0', 'm'],
    ['Q1', 'Caudal aguas abajo Q1', 'm³/s'], ['y1', 'Tirante aguas abajo y1', 'm']],
  creager: [['He', 'Carga efectiva He', 'm'], ['Le', 'Longitud efectiva Le', 'm']],
  crestaAncha: [['H', 'Carga total H', 'm'], ['Cd', 'Coeficiente Cd'], ['relacionHL', 'H/Lc']],
  lateral: [['Q2', 'Caudal restante Q2', 'm³/s'], ['y2', 'Tirante aguas abajo y2', 'm'],
    ['E', 'Energía específica E', 'm'], ['F1', 'Número de Froude F1']],
};

export default function Caudales(props) {
  const { s } = useTema(estilos);
  const { acento, cabecera, meta } = props;
  const { d, r, set, setD } = useHerramienta(INICIAL_AFORO, calcularAforoUI);
  const diseno = d.tipo === 'parshall' && d.modo === 'diseno';
  const modoInverso = MODOS_INVERSOS[d.tipo] ?? ['inverso', 'Carga h'];
  const villon = d.tipo === 'lateralVillon';
  const caudal = villon ? 'Caudal vertido Qv' : d.tipo === 'lateral' ? 'Caudal vertido Q' : 'Caudal Q';
  const etiquetas = diseno ? ETIQUETAS_DISENO : d.tipo === 'crestaAncha' ? ETIQUETAS_CRESTA_ANCHA
    : villon ? ETIQUETAS_LATERAL_VILLON : d.tipo === 'lateral' ? ETIQUETAS_LATERAL : ETIQUETAS;
  const cambiarTipo = (tipo) => setD((prev) => {
    if (tipo === prev.tipo) return prev;
    const inicial = INICIAL_POR_TIPO[tipo];
    if (inicial) return inicial;
    const datos = INICIAL_POR_TIPO[prev.tipo] ? INICIAL_AFORO : prev;
    return { ...datos, tipo, modo: datos.modo === 'diseno' ? 'Q' : datos.modo };
  });
  const generar = (datos) => memoriaAforoHtml(r, datos);
  const vista3d = villon ? vista3dLateralVillon : vista3dAforo;
  const generar3d = (opciones) => vista3d(r, opciones);
  let dibujoPendiente = false;
  if (r.ok && INICIAL_POR_TIPO[d.tipo]) {
    try {
      dibujoPendiente = !generar3d();
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      dibujoPendiente = true;
    }
  }
  return (
    <PanelDiseno acento={acento} cabecera={cabecera} valido={r.ok} vistas={[
      ...(dibujoPendiente ? [] : [{ id: '3d', etiqueta: '3D', generar: generar3d }]),
      { id: 'planta', etiqueta: 'Planta', generar: () => svgPlantaAforo(r) },
      { id: 'seccion', etiqueta: 'Esquema', generar: () => svgDeMemoria(generar(meta)) },
    ]} datos={<>
      <Titulo n="01">Datos de aforo</Titulo>
      <Opciones acento={acento} valor={d.tipo} onChange={cambiarTipo} opciones={TIPOS_AFORO} />
      {d.tipo === 'parshall' && (
        <Opciones acento={acento} valor={diseno ? 'diseno' : 'Q'} onChange={set('modo')}
          opciones={[[ 'Q', 'Calcular Q o Ha' ], [ 'diseno', 'Diseñar en un canal' ]]} />
      )}
      {!diseno && <>
        <Text style={s.etiqueta}>Qué calcular</Text>
        <Opciones acento={acento} valor={d.modo} onChange={set('modo')}
          opciones={[[ 'Q', caudal ], modoInverso]} />
      </>}
      {camposAforo(d).map((clave) => {
        if (clave === 'forma') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Forma del orificio</Text>
            <Opciones acento={acento} valor={d.forma} onChange={set('forma')}
              opciones={[['circular', 'Circular'], ['rectangular', 'Rectangular']]} />
          </React.Fragment>
        );
        if (clave === 'regimen') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Régimen</Text>
            <Opciones acento={acento} valor={d.regimen ?? 'subcritico'} onChange={set('regimen')}
              opciones={[[ 'subcritico', 'Subcrítico' ], [ 'supercritico', 'Supercrítico' ]]} />
          </React.Fragment>
        );
        if (clave === 'coeficienteM') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Coeficiente de descarga m</Text>
            <Opciones acento={acento} valor={d.coeficienteM} onChange={set('coeficienteM')}
              opciones={COEFICIENTES_M_VILLON} />
          </React.Fragment>
        );
        if (clave === 'W') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Garganta Parshall</Text>
            <Opciones acento={acento} valor={d.W} onChange={set('W')}
              opciones={GARGANTAS.map((w) => [w, w])} />
          </React.Fragment>
        );
        return <DatosNumericos key={clave} campos={[clave]} etiquetas={etiquetas} d={d} set={set} />;
      })}

    </>}>
      <Titulo n="02">Resultados</Titulo>
      {diseno && r.candidatas && <DisenoParshall r={r} />}
      {r.ok ? (
        <>
          <Resultados valores={[
            [caudal, formato(r.Q, 5), 'm³/s'],
            ...(r.variableResuelta ? [[modoInverso[1], formato(r[r.variableResuelta]), 'm']] : []),
            ...(RESULTADOS_AFORO[d.tipo] ?? []).map(([clave, etiqueta, unidad]) =>
              [etiqueta, formato(r[clave], ['Q0', 'Q1', 'Q2'].includes(clave) ? 5 : undefined), unidad]),
          ]} />
          {r.coeficientes.map(({ nombre, valor, estado }) => (
            <Text key={nombre} style={s.coeficiente}>{nombre} = {valor} · {estado}</Text>
          ))}
          <Mensajes mensajes={r.avisos} />
          {dibujoPendiente && <Mensajes mensajes={['Vista 3D y plano pendientes para este vertedero.']} />}
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonOptimizar acento={acento} d={d} setD={setD} calcular={calcularAforoUI}
        resultadoActual={r} variables={VARIABLES_DISENO.caudales(d)} etiquetas={{ ...etiquetas, W: ["Ancho de garganta W"] }} />
      <BotonesMemoria {...props} accion="memoria-aforo" titulo="Memoria de aforo"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="aforo" titulo="Plano de aforo"
        deshabilitado={!r.ok || dibujoPendiente} generarHtml={(meta) => laminaAforoHtml(r, meta).html}
        generarDxf={(meta) => dxfAforo(r, meta)} nombreDxf={() => nombreDxf('aforo', 'AF-01', new Date())} />
    </PanelDiseno>
  );
}

const estilos = crearEstilos((C) => ({
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 },
  fila: { flexDirection: 'row' },
  celda: { width: 78, padding: 6, color: C.tinta, fontFamily: F.texto },
  estado: { width: 310 },
  encabezado: { fontFamily: F.textoB },
  coeficiente: { fontFamily: F.texto, color: C.tinta, marginTop: 8 },
}));
