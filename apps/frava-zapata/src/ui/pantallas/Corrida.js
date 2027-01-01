import React from 'react';
import { Texto, Titulo, Opciones } from '../../../../frava-canal/src/ui/piezas';
import { baseCorrida, camposCorrida, materialesCorrida } from '../datos';
import { Cimentacion } from './Combinada';
import { resumenCorrida, memoriaCorridaHtml } from '../../draw/memoriaCorrida';

function formularioCorrida(inputs, datos, set) {
  return <>
    <Titulo>Muro</Titulo>
    <Opciones opciones={[['hormigon', 'Hormigón'], ['albanileria', 'Albañilería']]} valor={datos.muro} onChange={set('muro')} />
    {inputs('t', 'L')}
    <Titulo>Zapata</Titulo>
    <Opciones opciones={[['armada', 'Armada'], ['simple', 'Hormigón simple']]} valor={datos.tipo} onChange={set('tipo')} />
    {inputs('B', 'h')}
    <Titulo>Cargas por metro</Titulo>
    {inputs('PD', 'PL', 'MD', 'ML')}
    <Titulo>Suelo</Titulo>
    {inputs('qadm')}
    <Texto>Presión bruta del estudio geotécnico</Texto>
    {inputs('Df', 'gammaSuelo')}
    <Titulo>Materiales</Titulo>
    {inputs(...materialesCorrida(datos))}
  </>;
}

export default function Corrida(props) {
  return <Cimentacion {...props} tipo="corrida" base={baseCorrida} etiquetas={camposCorrida}
    formulario={formularioCorrida} resumen={resumenCorrida} memoria={memoriaCorridaHtml} />;
}
