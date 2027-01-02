import React from 'react';
import Planilla from '../../../../frava-canal/src/costos/Planilla';
import { leerBytes } from '../../../../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../../../../frava-agua/src/calc/xlsx';
import { filasTexto } from '../../../../frava-agua/src/calc/tablaPuntos';

export const archivos = { leerBytes, escribirXlsx, leerXlsx, filasTexto };
export default function PlanillaPavimento(props) {
  return <Planilla {...props} archivos={archivos} />;
}
