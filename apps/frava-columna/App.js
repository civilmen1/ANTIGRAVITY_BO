import React from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import * as costos from './src/ui/datosCostos';
import PanelColumna from './src/ui/PanelColumna';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { MENU, TRAZOS } from './src/ui/menu';
import { AceroArmada, Madera } from './src/ui/pantallas/Axial';
import Diagrama from './src/ui/pantallas/Diagrama';
import Nudo from './src/ui/pantallas/Nudo';
import Verificar from './src/ui/pantallas/Verificar';
import Esbeltez from './src/ui/pantallas/Esbeltez';
import Transversal from './src/ui/pantallas/Transversal';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const configCostos = { ...costos, Panel: PanelColumna, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { costos: Costos, 'acero-armada': AceroArmada, madera: Madera, diagrama: Diagrama, verificar: Verificar, nudo: Nudo, esbeltez: Esbeltez, transversal: Transversal };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  return <Armazon conectar={(_, abrirObra) => conectarCostos(abrirObra)} nombre="Columna" prefijo="columna-" version={APP_VERSION}
    descripcion="Columnas de hormigón, acero y madera." proyecto="Columnas"
    obras={MENU} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
