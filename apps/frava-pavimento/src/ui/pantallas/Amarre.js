import { Texto } from '../../../../frava-canal/src/ui/piezas';
import React from 'react';
import { filasAmarre, memoriaAmarreHtml } from '../../draw/memoriaAmarre';
import CalculoPavimento, { Campos, SelectorEditable, useLosa } from './CalculoPavimento';

export default function Amarre(props) {
  const datos = useLosa('amarre', props);
  return <CalculoPavimento {...props} {...datos} filas={filasAmarre} memoria={memoriaAmarreHtml}>
    <Texto>W es la distancia de la junta longitudinal al borde libre.</Texto>
    <Campos {...datos} lista={['h', 'W', 'gammaC', 'f']} />
    <SelectorEditable datos={datos} campo="diametro" titulo="Barra · FHWA · MAR p. 35"
      opciones={[[12.7, 'N.º 4 · 12,7 mm'], [15.9, 'N.º 5 · 15,9 mm']]} />
    <SelectorEditable datos={datos} campo="fy" titulo="Grado · FHWA · MAR p. 35"
      opciones={[[276, '40 · 276 MPa'], [414, '60 · 414 MPa']]} />
    <Campos {...datos} lista={['factorFr']} />
  </CalculoPavimento>;
}
