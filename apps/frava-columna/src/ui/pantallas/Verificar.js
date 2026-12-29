import React from 'react';
import { Texto, Titulo, Opciones } from '../../../../frava-canal/src/ui/piezas';
import { graficoVerificacion } from '../../draw/diagramaSvg';
import { memoriaVerificarHtml, filasVerificar } from '../../draw/memoriaVerificar';
import CalculoColumna from './CalculoColumna';

export default function Verificar(props) {
  return <CalculoColumna {...props} tipo="verificar" memoria={memoriaVerificarHtml} filas={filasVerificar} grafico={graficoVerificacion}>
    {({ inputs, d, set }) => <>
      <Titulo>Capacidad de disipación</Titulo>
      <Opciones opciones={[['minima', 'Mínima (DMI)'], ['moderada', 'Moderada (DMO)'], ['especial', 'Especial (DES)']]}
        valor={d.disipacion} onChange={set('disipacion')} acento={props.acento} />
      {d.disipacion !== 'minima' && inputs('lu')}
      <Titulo>Solicitaciones</Titulo>
      {d.seccion === 'circular'
        ? <Texto>Use Pu positivo. Mu = √(Mux² + Muy²) y Vu = √(Vux² + Vuy²).</Texto>
        : <Texto>Use Pu positivo y Muy = 0 para verificar solo en X. Con Muy distinto de cero se aplica Bresler.</Texto>}
      {inputs('Pu', 'Mux', 'Muy', 'Vux', 'Vuy', 'fyt')}
    </>}
  </CalculoColumna>;
}
