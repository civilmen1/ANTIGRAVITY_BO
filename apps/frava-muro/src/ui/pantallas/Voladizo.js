import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaVoladizoHtml } from '../../draw/memoriaVoladizo';
import CalculoMuro from './CalculoMuro';

export default function Voladizo(props) {
  return <CalculoMuro {...props} tipo="voladizo" memoria={memoriaVoladizoHtml}>
    {({ inputs }) => <>
      <Titulo>Pantalla y zapata</Titulo>
      {inputs('H', 'B', 'puntera', 'espesorCorona', 'espesorBase', 'espesorZapata', 'gammaHormigon')}
    </>}
  </CalculoMuro>;
}
