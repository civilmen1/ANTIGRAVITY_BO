import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { flechaT } from '../../draw/memoriaFlechaT';
import { SeccionViga } from './FlexionT';

export default function FlechaT(props) {
  return <SeccionViga {...props} memoria={flechaT}>
    {inputs => <>
      <Titulo>Luz y cargas de servicio</Titulo>
      {inputs('L', 'wD', 'wL', 'n1', 'n2')}
      <Titulo>Flecha diferida</Titulo>
      {inputs('fraccionSostenida', 'xi')}
      <Titulo>Límites · tabla C.9.5(b), editable</Titulo>
      {inputs('limiteViva', 'limiteTotal')}
    </>}
  </SeccionViga>;
}
