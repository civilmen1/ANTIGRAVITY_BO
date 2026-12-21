import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { DatosNumericos, Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { norma } from '../../calc/observaciones';
import { estado } from '../../draw/documentoColumna';
import { inicial, campos, completar, calcular } from '../datos';
import { OBRAS } from '../menu';

export default function CalculoColumna({ tipo, memoria, filas, grafico, children, ...props }) {
  const [d, cambiar] = useState(inicial[tipo]);
  const { entrada, resultado: r, ok, errores, avisos, notas } = useMemo(() => calcular(tipo, d), [tipo, d]);
  const texto = Object.fromEntries(Object.entries(completar(d)).map(([k, v]) => [k, String(v)]));
  const set = k => v => cambiar(prev => ({ ...prev, [k]: v }));
  const inputs = (...lista) => <DatosNumericos campos={lista} etiquetas={campos} d={texto} set={set} />;
  const cumple = r?.cumple ?? r?.cumpleCuantia;
  return <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
    <Text>{norma}</Text>
    {props.cabecera}
    <Titulo n="01">Datos de entrada</Titulo>
    <Text>Los valores iniciales son un ejemplo. Sustitúyalos por los datos del proyecto.</Text>
    {inputs('b', 'h', 'fc')}
    {tipo !== 'esbeltez' && <>
      {inputs('fy')}
      <Titulo>Refuerzo transversal</Titulo>
      <Opciones opciones={[['estribos', 'Estribos'], ['espiral', 'Espiral']]} valor={d.refuerzoTransversal}
        onChange={set('refuerzoTransversal')} acento={props.acento} />
      <Titulo>Armado perimetral</Titulo>
      <Text>Incluya las esquinas en cada cara. La flexión principal corresponde a h.</Text>
      {inputs('barrasX', 'barrasY', 'diametro', 'recubrimiento', 'estribo')}
      <Titulo>Parámetros de norma</Titulo>
      {inputs('factorPnMax', 'cuantiaMax')}
    </>}
    {children?.({ inputs, d, set })}
    <Titulo n="02">Resultados</Titulo>
    <Mensajes mensajes={errores} error />
    {ok && <>
      <Text style={{ fontFamily: F.textoB, color: cumple ? C.ok : C.mal }}>Veredicto global · {estado(cumple)}</Text>
      <Resultados valores={filas(r)} />
      {grafico && <>
        <Titulo>{r.biaxial ? 'Proyección sobre X · |Mux| y Pu' : 'Diagrama de interacción'}</Titulo>
        <View style={{ width: '100%', maxWidth: 600, aspectRatio: 540 / 454, backgroundColor: C.blanco }}>
          <SvgXml xml={grafico(entrada, r)} width="100%" height="100%" />
        </View>
      </>}
      {props.detalle?.(r)}
    </>}
    <Mensajes mensajes={avisos} />
    <Mensajes mensajes={notas} />
    <BotonesMemoria {...props} accion={'memoria-' + tipo} titulo={OBRAS.find(o => o.id === tipo).titulo}
      deshabilitado={!ok} generar={meta => memoria(entrada, r, meta)} />
  </ScrollView>;
}
