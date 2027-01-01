import React from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import { vistasCostos } from '../frava-canal/src/costos/graficasCostos';
import { PanelDiseno } from '../frava-canal/src/ui/panelEsquema';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import * as costos from './src/ui/datosCostos';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { OBRAS, TRAZOS } from './src/ui/menu';
import Estructura from './src/ui/pantallas/Estructura';
import Cajon from './src/ui/pantallas/Cajon';
import Cuneta from './src/ui/pantallas/Cuneta';

configurarLeads({ app: APP_ID, version: APP_VERSION });

function PanelCostos({ caso, ...props }) {
  return <PanelDiseno {...props} valido={caso.ok} vistas={vistasCostos(caso)} />;
}

const configCostos = { ...costos, Panel: PanelCostos, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { costos: Costos, cajon: Cajon, estructura: Estructura, cuneta: Cuneta };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  return <Armazon conectar={(_, abrirObra) => conectarCostos(abrirObra)} nombre="Vial" prefijo="vial-" version={APP_VERSION}
    descripcion="Alcantarillas cajón y cunetas." proyecto="Drenaje vial"
    obras={OBRAS} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
