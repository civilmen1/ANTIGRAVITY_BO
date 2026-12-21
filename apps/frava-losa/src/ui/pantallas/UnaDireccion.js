import React from 'react';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaUnaDireccionHtml, resumenUnaDireccion } from '../../draw/memoriaUnaDireccion';
import { campos, opciones } from '../datos';
import CalculoLosa from './CalculoLosa';

export function CamposTramo({ d, inputs, set, acento, nervada = false }) {
  const selector = clave => <>
    <Titulo>{campos[clave][0]}</Titulo>
    <Opciones opciones={Object.entries(opciones[clave])} valor={d[clave]} onChange={set(clave)} acento={acento} />
  </>;
  return <>
    {selector('tramo')}
    {['extremo', 'interior'].includes(d.tramo) && inputs('vanos')}
    {d.tramo === 'extremo' && selector('apoyoExterior')}
    {inputs('ln', 'h')}
    {nervada && <>
      {inputs('hf', 'bw', 's')}
      {selector('aligeramiento')}
      {inputs('pesoAligeramiento')}
    </>}
    <Titulo>Cargas</Titulo>
    {inputs('cargaMuerta', 'cargaViva', 'pesoHormigon', 'factorMuerta', 'factorViva')}
    <Titulo>Materiales y armado</Titulo>
    {inputs('fc', 'fy', 'recubrimiento', 'diametro')}
  </>;
}

export default function UnaDireccion(props) {
  return <CalculoLosa {...props} tipo="unaDireccion" memoria={memoriaUnaDireccionHtml} resumen={resumenUnaDireccion}>
    {formulario => <CamposTramo {...formulario} acento={props.acento} />}
  </CalculoLosa>;
}
