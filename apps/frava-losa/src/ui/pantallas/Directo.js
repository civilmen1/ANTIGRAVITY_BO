import React from 'react';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaDirectoHtml, resumenDirecto } from '../../draw/memoriaDirecto';
import { opciones } from '../datos';
import CalculoLosa from './CalculoLosa';

export default function Directo(props) {
  return <CalculoLosa {...props} tipo="directo" memoria={memoriaDirectoHtml} resumen={resumenDirecto}>
    {({ d, inputs, set }) => <>
      {inputs('qu', 'l1', 'l2', 'ln')}
      <Titulo>Tipo de vano</Titulo>
      <Opciones opciones={Object.entries(opciones.vano)} valor={d.vano} onChange={set('vano')} acento={props.acento} />
      <Titulo>Borde exterior · vano extremo</Titulo>
      <Opciones opciones={Object.entries(opciones.bordeExterior)} valor={d.bordeExterior}
        onChange={set('bordeExterior')} acento={props.acento} />
      {inputs('betaT')}
    </>}
  </CalculoLosa>;
}
