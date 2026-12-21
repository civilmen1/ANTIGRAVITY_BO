import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { flecha } from '../../draw/memoriaFlecha';
import CalculoViga from './CalculoViga';

export default function Flecha(props) {
  return <CalculoViga {...props} memoria={flecha}>
    {inputs => <>
      <Titulo>Luz y cargas de servicio</Titulo>
      {inputs('L', 'wD', 'wL', 'barras')}
      <Titulo>Flecha diferida</Titulo>
      {inputs('fraccionSostenida', 'xi', 'AsCompresion')}
      <Titulo>Límites · tabla C.9.5(b), editable</Titulo>
      {inputs('limiteViva', 'limiteTotal')}
    </>}
  </CalculoViga>;
}
