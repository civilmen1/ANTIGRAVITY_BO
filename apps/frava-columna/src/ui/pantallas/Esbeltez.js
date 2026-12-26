import React from 'react';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaEsbeltezHtml, filasEsbeltez } from '../../draw/memoriaEsbeltez';
import CalculoColumna from './CalculoColumna';

export default function Esbeltez(props) {
  return <CalculoColumna {...props} tipo="esbeltez" memoria={memoriaEsbeltezHtml} filas={filasEsbeltez}>
    {({ inputs, d, set }) => <>
      <Titulo>Pórtico sin desplazamiento lateral</Titulo>
      {inputs('lu', 'k', 'Pu', 'M1', 'M2', 'betaDns')}
      <Titulo>Carga transversal entre apoyos</Titulo>
      <Opciones opciones={[[false, 'No'], [true, 'Sí']]} valor={d.cargaTransversal}
        onChange={set('cargaTransversal')} acento={props.acento} />
    </>}
  </CalculoColumna>;
}
