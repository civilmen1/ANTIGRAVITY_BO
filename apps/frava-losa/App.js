import React from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import * as costos from './src/ui/datosCostos';
import PanelLosa from './src/ui/PanelLosa';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Panel from './src/ui/pantallas/Panel';
import Plano from './src/ui/pantallas/Plano';
import SinVigas from './src/ui/pantallas/SinVigas';
import Directo from './src/ui/pantallas/Directo';
import UnaDireccion from './src/ui/pantallas/UnaDireccion';
import Vigueta from './src/ui/pantallas/Vigueta';
import Nervada from './src/ui/pantallas/Nervada';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const configCostos = { ...costos, Panel: PanelLosa, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { costos: Costos, sinVigas: SinVigas, panel: Panel, directo: Directo, unaDireccion: UnaDireccion, nervada: Nervada, vigueta: Vigueta, plano: Plano };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  return <Armazon conectar={(_, abrirObra) => conectarCostos(abrirObra)} nombre="Losa" prefijo="losa-" version={APP_VERSION}
    descripcion="Losas en una y dos direcciones · momentos, armado y cortante." proyecto="Losas"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
