import Distribucion from '../../../../frava-canal/src/ui/Distribucion';
import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Texto, Boton, Campo, Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria, BotonesPlano, nombreDxf } from '../../../../frava-canal/src/ui/documento';
import { useTema, papelDibujo, F } from '../../../../frava-canal/src/ui/tema';
import { norma } from '../../calc/observaciones';
import { croquisCircular } from '../../draw/diagramaSvg';
import { estado } from '../../draw/documentoColumna';
import { inicial, campos, completar, calcular } from '../datos';
import { OBRAS } from '../menu';

import { escribirTexto } from '../../../../frava-canal/src/data/almacen';
import { compartir } from '../../../../frava-canal/src/data/compartir';
import { valoresNumericos } from '../../../../frava-agua/src/ui/datosPoblacion';
import { acerosCsv, errorObra } from '../../draw/acerosColumna';
import { planoColumnaDxf, planoColumnaHtml } from '../../draw/planosColumna';

import { esAxial, errorAxial, materialesCsv } from '../../draw/materialesAxial';

export function PlanoColumna({ tipo, entrada, ok, resultado, ...props }) {
  const axial = esAxial(tipo);
  const inicialAltura = axial ? String((entrada.L ?? Math.max(entrada.Lx, entrada.Ly)) / 1000) : '3.00';
  const [obra, cambiar] = useState(axial ? { altura: inicialAltura } : { altura: inicialAltura, separacionEstribos: '150' });
  const caso = { tipo, datos: entrada, ...valoresNumericos(obra, Object.keys(obra)) };
  const espiral = entrada?.seccion === 'circular' && entrada.refuerzoTransversal === 'espiral';
  const error = axial ? errorAxial(caso.altura, resultado) : errorObra(caso);
  const planilla = axial ? 'materiales' : 'aceros';
  const titulo = 'Planilla de ' + planilla;
  const csv = () => {
    const nombre = tipo + '-' + planilla + '.csv';
    return compartir(escribirTexto(nombre, axial ? materialesCsv(caso) : acerosCsv(caso)), { nombre, mimeType: 'text/csv', titulo });
  };
  return <>
    <Titulo>Datos de la obra</Titulo>
    <Campo etiqueta="Altura de la columna" unidad="m" valor={obra.altura}
      onChange={altura => cambiar({ ...obra, altura })} />
    {!axial && <Campo etiqueta={(espiral ? campos.paso[0] : campos.separacion[0]) + ' · dato del calculista'} unidad="mm" valor={obra.separacionEstribos}
      onChange={separacionEstribos => cambiar({ ...obra, separacionEstribos })} />}
    {error && <Texto>{error}</Texto>}
    {ok && <>
      <BotonesPlano {...props} accion={tipo} titulo={axial ? 'Columna · Compresión axial' : 'Armado de columna'} deshabilitado={!!error}
        generarHtml={meta => planoColumnaHtml(caso, meta)} generarDxf={meta => planoColumnaDxf(caso, meta)}
        nombreDxf={() => nombreDxf('Columna', tipo, new Date())} />
      <Boton texto={titulo + ' (CSV)'} acento={props.acento} deshabilitado={props.ocupado || !!error}
        onPress={() => props.pedirDescarga(csv, planilla + '-' + tipo)} />
      {!axial && <Texto>La planilla no incluye empalmes ni ganchos. Los agrega el calculista.</Texto>}
      {!!resultado?.caras?.length && <Texto>El peso excluye las placas y los extremos para soldar.</Texto>}
    </>}
  </>;
}

export default function CalculoColumna({ tipo, memoria, filas, grafico, children, ...props }) {
  const { C } = useTema();
  const [d, cambiar] = useState(inicial[tipo]);
  const { entrada, resultado: r, ok, errores, avisos, notas } = useMemo(() => calcular(tipo, d), [tipo, d]);
  const texto = Object.fromEntries(Object.entries(completar(d)).map(([k, v]) => [k, String(v)]));
  const set = k => v => cambiar(prev => ({ ...prev, [k]: v }));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const circular = d.seccion === 'circular';
  const armado = tipo === 'diagrama' || tipo === 'verificar';
  const cambiarSeccion = seccion => cambiar(prev => ({
    ...prev, seccion,
    ...(tipo === 'transversal' && seccion === 'rectangular' ? { refuerzoTransversal: 'estribos' } : {}),
  }));
  const cumple = r?.cumple ?? r?.cumpleCuantia;
  return <Distribucion datos={<>
    <Texto>{norma}</Texto>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Texto>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Texto>
    <Titulo>Sección</Titulo>
    <Opciones opciones={[['rectangular', 'Rectangular'], ['circular', 'Circular']]} valor={d.seccion}
      onChange={cambiarSeccion} acento={props.acento} />
    {circular ? inputs('D') : inputs('b', 'h')}
    {tipo !== 'transversal' && inputs('fc')}
    {armado && inputs('fy')}
    {tipo !== 'esbeltez' && <>
      <Titulo>Refuerzo transversal</Titulo>
      <Opciones opciones={armado || circular ? [['estribos', 'Estribos'], ['espiral', 'Espiral']] : [['estribos', 'Estribos']]}
        valor={d.refuerzoTransversal} onChange={set('refuerzoTransversal')} acento={props.acento} />
    </>}
    {armado && <>
      <Titulo>Armado perimetral</Titulo>
      {circular ? inputs('barras') : <>
        <Texto>Incluya las esquinas en cada cara. La flexión principal corresponde a h.</Texto>
        {inputs('barrasX', 'barrasY')}
      </>}
      {inputs('diametro', 'recubrimiento', 'estribo')}
      {ok && circular && <View style={{ alignSelf: 'center' }}>
        <SvgXml style={papelDibujo} xml={croquisCircular(entrada)} width={160} height={160} />
      </View>}
      <Titulo>Parámetros de norma</Titulo>
      {inputs('factorPnMax', 'cuantiaMax')}
    </>}
    {children?.({ inputs, d, set })}
  </>}>
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text style={{ fontFamily: F.textoB, color: cumple ? C.ok : C.mal }}>Veredicto global · {estado(cumple)}</Text>
      <Resultados valores={filas(r)} />
      {grafico && <>
        <Titulo>{r.biaxial ? 'Proyección sobre X · |Mux| y Pu' : 'Diagrama de interacción'}</Titulo>
        <View style={{ width: '100%', maxWidth: 600, aspectRatio: 540 / 454 }}>
          <SvgXml style={papelDibujo} xml={grafico(entrada, r)} width="100%" height="100%" />
        </View>
      </>}
      {props.detalle?.(r, entrada)}
    </>}
    <Mensajes mensajes={avisos} />
    <Mensajes mensajes={notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!ok} generar={meta => memoria(entrada, r, meta)} />
    {armado && <PlanoColumna {...props} tipo={tipo} entrada={entrada} ok={ok} />}
  </Distribucion>;
}
