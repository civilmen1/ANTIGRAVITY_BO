import { Resultados } from '../../../../frava-canal/src/ui/pantallas/Resalto';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import React from 'react';
import { cuantiaAmarre, filasAmarre, memoriaAmarreHtml } from '../../draw/memoriaAmarre';
import CalculoPavimento, { Campos, SelectorEditable, useLosa } from './CalculoPavimento';

export default function Amarre(props) {
  const datos = useLosa('amarre', props);
  return <CalculoPavimento {...props} {...datos} filas={filasAmarre} memoria={memoriaAmarreHtml}
    detalle={r => {
      const { fila: [nombre, valor, limite, estado] } = cuantiaAmarre(datos.calculo.entrada, r);
      return <><Titulo>Cuantías de acero</Titulo><Resultados valores={[[nombre, valor + ' · Criterio ' + limite, estado]]} /></>;
    }}>
    <Texto>W es la distancia de la junta longitudinal al borde libre.</Texto>
    <Campos {...datos} lista={['h', 'W', 'gammaC', 'f']} />
    <SelectorEditable datos={datos} campo="diametro" titulo="Barra · FHWA · MAR p. 35"
      opciones={[[12.7, 'N.º 4 · 12,7 mm'], [15.9, 'N.º 5 · 15,9 mm']]} />
    <SelectorEditable datos={datos} campo="fy" titulo="Grado · FHWA · MAR p. 35"
      opciones={[[276, '40 · 276 MPa'], [414, '60 · 414 MPa']]} />
    <Campos {...datos} lista={['factorFr']} />
  </CalculoPavimento>;
}
