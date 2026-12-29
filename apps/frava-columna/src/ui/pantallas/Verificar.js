import React from 'react';
import { Texto, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { graficoVerificacion } from '../../draw/diagramaSvg';
import { memoriaVerificarHtml, filasVerificar } from '../../draw/memoriaVerificar';
import CalculoColumna from './CalculoColumna';

export default function Verificar(props) {
  return <CalculoColumna {...props} tipo="verificar" memoria={memoriaVerificarHtml} filas={filasVerificar} grafico={graficoVerificacion}>
    {({ inputs, d }) => <>
      <Titulo>Solicitaciones</Titulo>
      {d.seccion === 'circular'
        ? <Texto>Use Pu positivo. Mu = √(Mux² + Muy²) y Vu = √(Vux² + Vuy²).</Texto>
        : <Texto>Use Pu positivo y Muy = 0 para verificar solo en X. Con Muy distinto de cero se aplica Bresler.</Texto>}
      {inputs('Pu', 'Mux', 'Muy', 'Vux', 'Vuy', 'fyt')}
    </>}
  </CalculoColumna>;
}
