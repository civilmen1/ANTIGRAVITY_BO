import React from 'react';
import { Titulo } from '../../../../frava-canal/src/ui/piezas';
import { Cuadro } from '../../../../frava-pavimento/src/ui/pantallas/CalculoPavimento';
import { diagramaSvg } from '../../draw/diagramaSvg';
import { memoriaDiagramaHtml, filasDiagrama, tablaNotables } from '../../draw/memoriaDiagrama';
import CalculoColumna from './CalculoColumna';

export default function Diagrama(props) {
  return <CalculoColumna {...props} tipo="diagrama" memoria={memoriaDiagramaHtml} filas={filasDiagrama}
    grafico={(_, r) => diagramaSvg(r)} detalle={r => <>
      <Titulo>Puntos notables</Titulo>
      <Cuadro filas={tablaNotables(r)} ancho={94} />
    </>} />;
}
