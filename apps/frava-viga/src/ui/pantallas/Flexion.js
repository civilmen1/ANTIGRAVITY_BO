import React from 'react';
import { Text } from 'react-native';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { flexion } from '../../draw/memoriaFlexion';
import CalculoViga from './CalculoViga';

export default function Flexion(props) {
  return <CalculoViga {...props} memoria={flexion}>
    {inputs => <>
      <Titulo>Flexión</Titulo>
      {inputs('Mu')}
      <Text>Indique las barras a revisar o deje el campo vacío para calcular la cantidad.</Text>
      {inputs('barras')}
    </>}
  </CalculoViga>;
}
