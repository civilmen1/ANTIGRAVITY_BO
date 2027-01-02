import React from 'react';
import { memoriaNervadaHtml, resumenNervada } from '../../draw/memoriaNervada';
import { CamposTramo, PlanoTramo } from './UnaDireccion';
import CalculoLosa from './CalculoLosa';

export default function Nervada(props) {
  return <CalculoLosa {...props} tipo="nervada" PlanoTramo={PlanoTramo} memoria={memoriaNervadaHtml} resumen={resumenNervada}>
    {formulario => <CamposTramo {...formulario} acento={props.acento} nervada />}
  </CalculoLosa>;
}
