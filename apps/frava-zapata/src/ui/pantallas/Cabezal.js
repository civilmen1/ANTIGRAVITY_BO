import React from 'react';
import { Text } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Opciones, Titulo } from '../../../../frava-canal/src/ui/piezas';
import { memoriaCabezalHtml, plantaCabezal, resumenCabezal } from '../../draw/memoriaCabezal';
import { campos } from '../datos';
import { Cimentacion } from './Combinada';

const cantidades = [[1, '1'], [2, '2'], [3, '3']];

function formularioCabezal(inputs, datos, set) {
  return <>
    <Titulo>Retícula de pilotes</Titulo>
    {['nx', 'ny'].map(k => <React.Fragment key={k}>
      <Text>{campos[k][0]}</Text>
      <Opciones opciones={cantidades} valor={datos[k]} onChange={set(k)} />
      {datos[k] > 1 && inputs(k === 'nx' ? 'sx' : 'sy')}
    </React.Fragment>)}
    {inputs('borde', 'dp', 'empotramiento', 'fcPilote', 'Radm')}
    <Titulo>Cabezal y columna centrada</Titulo>
    {inputs('h', 'cx', 'cy')}
    <Titulo>Cargas de servicio</Titulo>
    <Text>Mx desplaza la resultante en X y My en Y.</Text>
    {inputs('PD', 'PL', 'MxD', 'MxL', 'MyD', 'MyL')}
  </>;
}

function planta(d, r) {
  return <>
    <Titulo>Planta · B horizontal y L vertical</Titulo>
    <SvgXml xml={plantaCabezal(d, r)} width="100%" height={200} />
    <Text>Los círculos indican pilotes y el rectángulo central, la columna.</Text>
  </>;
}

export default function Cabezal(props) {
  return <Cimentacion {...props} tipo="cabezal" formulario={formularioCabezal}
    resumen={resumenCabezal} memoria={memoriaCabezalHtml} planta={planta} />;
}
