import React from 'react';
import { Text } from 'react-native';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { graficoVerificacion } from '../../draw/diagramaSvg';
import { memoriaVerificarHtml, filasVerificar } from '../../draw/memoriaVerificar';
import CalculoColumna from './CalculoColumna';

export default function Verificar(props) {
  return <CalculoColumna {...props} tipo="verificar" memoria={memoriaVerificarHtml} filas={filasVerificar} grafico={graficoVerificacion}>
    {({ inputs }) => <>
      <Titulo>Solicitaciones</Titulo>
      <Text>Use Pu positivo y Muy = 0 para verificar solo en X. Con Muy distinto de cero se aplica Bresler.</Text>
      {inputs('Pu', 'Mux', 'Muy')}
    </>}
  </CalculoColumna>;
}
