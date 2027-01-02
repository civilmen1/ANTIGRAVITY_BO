import React from 'react';
import { Opciones, Titulo, Texto } from '../../../../frava-canal/src/ui/piezas';
import { memoriaSinVigasHtml, resumenSinVigas } from '../../draw/memoriaSinVigas';
import { camposEstribo } from '../../calc/estribosSinVigas';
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
      {d.abaco !== 'si' && <>
        <Titulo>Estribos en las columnas</Titulo>
        <Opciones opciones={Object.entries(opciones.estribos)} valor={d.estribos} onChange={set('estribos')} acento={props.acento} />
        {d.estribos === 'si' && <>
          <Texto>El recubrimiento se mide sobre el estribo. La primera fila queda a una separación de la cara.</Texto>
          {inputs(...camposEstribo)}
        </>}
      </>}
      <Titulo>Cargas y factores</Titulo>
      {inputs('pesoHormigon', 'cargaMuerta', 'cargaViva', 'factorMuerta', 'factorViva')}
    </>}
  </CalculoLosa>;
}
