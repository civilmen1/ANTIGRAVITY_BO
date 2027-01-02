import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaGravedadHtml } from '../../draw/memoriaGravedad';
import CalculoMuro from './CalculoMuro';

export default function Gravedad(props) {
  return <CalculoMuro {...props} tipo="gravedad" memoria={memoriaGravedadHtml}>
    {({ inputs }) => <>
      <Titulo>Sección trapecial</Titulo>
      {inputs('H', 'B', 'corona', 'frente', 'gammaMuro', 'delta')}
    </>}
  </CalculoMuro>;
}
