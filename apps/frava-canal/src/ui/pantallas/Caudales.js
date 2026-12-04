import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { memoriaAforoHtml } from '../../draw/memoriaAforo';
import { laminaAforoHtml, dxfAforo } from '../../draw/planos';
import { vista3dAforo } from '../../draw/vista3d';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../documento';
import { calcularAforoUI, camposAforo, GARGANTAS, INICIAL_AFORO, INICIAL_POR_TIPO, TIPOS_AFORO } from '../herramientas';
import { Opciones, Titulo } from '../piezas';
import { C, F } from '../tema';
import { CAMPOS_CANAL, DatosNumericos, Esquema, formato, Mensajes, Resultados, useHerramienta } from './Resalto';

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
  Hd: ['Carga de diseño Hd (opcional)', 'm'],
  Kp: ['Coef. de pilas Kp, opcional'],
  Ka: ['Coef. de estribos Ka, opcional'],
  C: ['Coeficiente C, opcional'],
  Lc: ['Longitud de cresta Lc', 'm'],
  h2: ['Carga aguas abajo h2 (opcional)', 'm'],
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
const MODOS_INVERSOS = {
  compuerta: ['inverso', 'Abertura a'],
  parshall: ['inverso', 'Carga Ha'],
  lateral: ['L', 'Longitud L'],
};
const RESULTADOS_AFORO = {
  creager: [['He', 'Carga efectiva He', 'm'], ['Le', 'Longitud efectiva Le', 'm']],
  crestaAncha: [['H', 'Carga total H', 'm'], ['Cd', 'Coeficiente Cd'], ['relacionHL', 'H/Lc']],
  lateral: [['Q2', 'Caudal restante Q2', 'm³/s'], ['y2', 'Tirante aguas abajo y2', 'm'],
    ['E', 'Energía específica E', 'm'], ['F1', 'Número de Froude F1']],
};

export default function Caudales(props) {
  const { acento, meta } = props;
  const [vista, setVista] = useState('3d');
  const { d, r, set, setD } = useHerramienta(INICIAL_AFORO, calcularAforoUI);
  const modoInverso = MODOS_INVERSOS[d.tipo] ?? ['inverso', 'Carga h'];
  const caudal = d.tipo === 'lateral' ? 'Caudal vertido Q' : 'Caudal Q';
  const etiquetas = d.tipo === 'crestaAncha' ? ETIQUETAS_CRESTA_ANCHA
    : d.tipo === 'lateral' ? ETIQUETAS_LATERAL : ETIQUETAS;
  const cambiarTipo = (tipo) => setD((prev) => {
    if (tipo === prev.tipo) return prev;
    const inicial = INICIAL_POR_TIPO[tipo];
    if (inicial) return inicial;
    return { ...(INICIAL_POR_TIPO[prev.tipo] ? INICIAL_AFORO : prev), tipo };
  });
  const generar = (datos) => memoriaAforoHtml(r, datos);
  let isometrico;
  if (r.ok && (vista === '3d' || INICIAL_POR_TIPO[d.tipo])) {
    try {
      isometrico = vista3dAforo(r);
    } catch (error) {
      // La tarea 023 agrega estos tipos a la vista 3D y al plano.
      if (!INICIAL_POR_TIPO[d.tipo] || !(error instanceof TypeError)) throw error;
    }
  }
  const dibujoPendiente = r.ok && INICIAL_POR_TIPO[d.tipo] && !isometrico;
  // La memoria contiene el esquema de aforo, cuyo generador es privado.
  const esquema = r.ok && (vista === 'seccion' || dibujoPendiente)
    ? generar(meta).match(/<svg\b[\s\S]*?<\/svg>/)?.[0] : null;
  return (
    <>
      <Titulo n="01">Datos de aforo</Titulo>
      <Opciones acento={acento} valor={d.tipo} onChange={cambiarTipo} opciones={TIPOS_AFORO} />
      <Text style={s.etiqueta}>Qué calcular</Text>
      <Opciones acento={acento} valor={d.modo} onChange={set('modo')}
        opciones={[['Q', caudal], modoInverso]} />
      {camposAforo(d).map((clave) => {
        if (clave === 'forma') return (
          <React.Fragment key={clave}>
            <Text style={s.etiqueta}>Forma del orificio</Text>
            <Opciones acento={acento} valor={d.forma} onChange={set('forma')}
              opciones={[['circular', 'Circular'], ['rectangular', 'Rectangular']]} />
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

      <Titulo n="02">Resultados</Titulo>
      {r.ok ? (
        <>
          <Resultados valores={[
            [caudal, formato(r.Q, 5), 'm³/s'],
            ...(r.variableResuelta ? [[modoInverso[1], formato(r[r.variableResuelta]), 'm']] : []),
            ...(RESULTADOS_AFORO[d.tipo] ?? []).map(([clave, etiqueta, unidad]) =>
              [etiqueta, formato(r[clave], clave === 'Q2' ? 5 : undefined), unidad]),
          ]} />
          {r.coeficientes.map(({ nombre, valor, estado }) => (
            <Text key={nombre} style={s.coeficiente}>{nombre} = {valor} · {estado}</Text>
          ))}
          <Mensajes mensajes={r.avisos} />
          {dibujoPendiente && <Mensajes mensajes={['Vista 3D y plano pendientes para este vertedero.']} />}
          <Esquema acento={acento} etiqueta="Esquema" vista={dibujoPendiente ? 'seccion' : vista}
            setVista={setVista} xml={vista === '3d' && !dibujoPendiente ? isometrico : esquema} />
        </>
      ) : <Mensajes mensajes={r.errores} error />}
      <BotonesMemoria {...props} accion="memoria-aforo" titulo="Memoria de aforo"
        deshabilitado={!r.ok} generar={generar} />
      <BotonesPlano {...props} accion="aforo" titulo="Plano de aforo"
        deshabilitado={!r.ok || dibujoPendiente} generarHtml={(meta) => laminaAforoHtml(r, meta).html}
        generarDxf={(meta) => dxfAforo(r, meta)} nombreDxf={() => nombreDxf('aforo', 'AF-01', new Date())} />
    </>
  );
}

const s = StyleSheet.create({
  etiqueta: { fontFamily: F.textoB, fontSize: 12, color: C.tinta, marginBottom: 4 },
  coeficiente: { fontFamily: F.texto, color: C.tinta, marginTop: 8 },
});
