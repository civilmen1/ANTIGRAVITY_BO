import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { cortante } from '../../draw/memoriaCortante';
import CalculoViga from './CalculoViga';

export default function Cortante(props) {
  return <CalculoViga {...props} memoria={cortante}>
    {inputs => <>
      <Titulo>Cortante y estribos</Titulo>
      {inputs('Vu', 'fyt', 'ramas')}
    </>}
  </CalculoViga>;
}
