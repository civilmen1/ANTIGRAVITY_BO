import React from 'react';
import { Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { memoriaSinVigasHtml, resumenSinVigas } from '../../draw/memoriaSinVigas';
import { opciones } from '../datos';
import CalculoLosa from './CalculoLosa';
import { PlanoTramo } from './UnaDireccion';

export default function SinVigas(props) {
  return <CalculoLosa {...props} tipo="sinVigas" PlanoTramo={PlanoTramo}
    memoria={memoriaSinVigasHtml} resumen={resumenSinVigas}>
    {({ d, inputs, set }) => <>
      <Texto>Luces entre ejes. El extremo exterior queda al inicio de cada dirección.</Texto>
      {[1, 2].map(i => <React.Fragment key={i}>
        <Titulo>Dirección {i}</Titulo>
        <Opciones opciones={Object.entries(opciones.vano)} valor={d['vano' + i]}
          onChange={set('vano' + i)} acento={props.acento} />
        {inputs('l' + i, 'c' + i, 'vanos' + i)}
      </React.Fragment>)}
      <Titulo>Sección y materiales</Titulo>
      {inputs('h', 'fc', 'fy', 'recubrimiento', 'diametro')}
      <Titulo>Ábaco</Titulo>
      <Opciones opciones={Object.entries(opciones.abaco)} valor={d.abaco} onChange={set('abaco')} acento={props.acento} />
      {d.abaco === 'si' && inputs('hAbaco', 'lAbaco1', 'lAbaco2')}
      <Titulo>Cargas y factores</Titulo>
      {inputs('pesoHormigon', 'cargaMuerta', 'cargaViva', 'factorMuerta', 'factorViva')}
    </>}
  </CalculoLosa>;
}
