import React from 'react';
import { Campo, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { controlesTransversal, filasTransversal, memoriaTransversalHtml } from '../../draw/memoriaTransversal';
import { campos } from '../datos';
import CalculoColumna from './CalculoColumna';

export default function Transversal(props) {
  return <CalculoColumna {...props} tipo="transversal" memoria={memoriaTransversalHtml} filas={filasTransversal}
    detalle={(r, entrada) => <>
      <Titulo>Verificaciones</Titulo>
      <Cuadro filas={[['Comprobación', 'Valor y límite', 'Estado'], ...controlesTransversal(entrada, r)]} ancho={138} />
    </>}>
    {({ inputs, d, set }) => <>
      {inputs('diametroLongitudinal', 'diametroTransversal')}
      {d.refuerzoTransversal === 'espiral' ? <>
        <Campo etiqueta={campos.paso[0]} unidad="mm" valor={String(d.separacion)} onChange={set('separacion')} />
        {inputs('fc', 'fyt', 'recubrimiento')}
      </> : inputs('separacion')}
    </>}
  </CalculoColumna>;
}
