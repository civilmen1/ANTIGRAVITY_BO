import React from 'react';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { flexion } from '../../draw/memoriaFlexion';
import CalculoViga from './CalculoViga';

export default function Flexion(props) {
  return <CalculoViga {...props} memoria={flexion}>
    {inputs => <>
      <Titulo>Flexión</Titulo>
      {inputs('Mu')}
      <Texto>Indique las barras a revisar o deje el campo vacío para calcular la cantidad.</Texto>
      {inputs('barras')}
    </>}
  </CalculoViga>;
}
