import React from 'react';
import { ScrollView, Text } from 'react-native';
import { Mensajes, Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { C, E, F } from '../../../../frava-canal/src/ui/tema';
import { BotonesMemoria } from '../../../../frava-canal/src/ui/documento';

export default function CalculoVial({ children, calculo, filas, memoria, ...props }) {
  const { ok, entrada, resultado, errores, avisos, notas } = calculo;
  return (
    <ScrollView contentContainerStyle={{ padding: E.grande, paddingBottom: E.amplio }} keyboardShouldPersistTaps="handled">
      {props.cabecera}
      <Titulo n="01">Datos de entrada</Titulo>
      {children}
      <Titulo n="02">Resultados</Titulo>
      <Mensajes mensajes={errores} error />
      {ok && <>
        <Text style={{ fontFamily: F.textoB, color: resultado.cumple ? C.ok : C.mal }}>
          {resultado.cumple ? 'Cumple' : 'No cumple'}
        </Text>
        <Mensajes mensajes={[...avisos, ...notas]} />
        <Resultados valores={filas} />
      </>}
      <BotonesMemoria {...props} deshabilitado={!ok} generar={meta => memoria(entrada, resultado, meta)} />
    </ScrollView>
  );
}
