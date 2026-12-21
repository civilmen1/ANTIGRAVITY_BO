import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaTaludHtml } from '../../draw/memoriaTalud';
import CalculoMuro from './CalculoMuro';

export default function Talud(props) {
  return <CalculoMuro {...props} tipo="talud" memoria={memoriaTaludHtml}>
    {({ inputs }) => <>
      <Titulo>Geometría del talud</Titulo>
      {inputs('H', 'beta')}
    </>}
  </CalculoMuro>;
}
