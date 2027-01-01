import React from 'react';
import { Texto, Titulo, Opciones } from '../../../../frava-canal/src/ui/piezas';
import { baseMedianera } from '../datos';
import { Cimentacion } from './Combinada';
import { resumenMedianera, memoriaMedianeraHtml } from '../../draw/memoriaMedianera';

function formularioMedianera(inputs, datos, set) {
  return <>
    <Titulo>Lindero y zapata exterior</Titulo>
    <Texto>El eje X parte del lindero hacia la columna interior.</Texto>
    {inputs('B1', 'L1', 'h1', 'a1', 'c1x', 'c1y')}
    <Titulo>Zapata interior</Titulo>
    {inputs('s', 'B2', 'L2', 'h2', 'c2x', 'c2y')}
    <Titulo>Viga de enlace</Titulo>
    {inputs('bv', 'hv', 'recubrimientoViga', 'diametroViga', 'estribo')}
    <Texto>Disipación según NSR-10, elegida por el calculista</Texto>
    <Opciones opciones={['DES', 'DMO', 'DMI'].map(k => [k, k])} valor={datos.disipacion} onChange={set('disipacion')} />
    <Titulo>Cargas de servicio</Titulo>
    {inputs('PD1', 'PL1', 'PD2', 'PL2')}
    <Titulo>Suelo</Titulo>
    {inputs('qadm')}
    <Texto>Presión bruta del estudio geotécnico</Texto>
    {inputs('Df', 'gammaSuelo')}
  </>;
}

export default function Medianera(props) {
  return <Cimentacion {...props} tipo="medianera" base={baseMedianera} formulario={formularioMedianera}
    resumen={resumenMedianera} memoria={memoriaMedianeraHtml} />;
}
