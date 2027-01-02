import React from 'react';
import Costos, { useCostos } from '../frava-canal/src/costos/Costos';
import * as costos from './src/ui/datosCostos';
import PanelViga from './src/ui/PanelViga';
import { memoriaCostosHtml } from './src/draw/memoriaCostos';
import { leerBytes } from '../frava-agua/src/data/archivos';
import { escribirXlsx, leerXlsx } from '../frava-agua/src/calc/xlsx';
import { filasTexto } from '../frava-agua/src/calc/tablaPuntos';
import Armazon from '../frava-canal/src/ui/Armazon';
import { configurarLeads } from '../frava-canal/src/data/leads';
import { APP_ID, APP_VERSION } from './src/config';
import { MENU, TRAZOS } from './src/ui/menu';
import Flexion from './src/ui/pantallas/Flexion';
import Cortante from './src/ui/pantallas/Cortante';
import Flecha from './src/ui/pantallas/Flecha';
import FlexionT from './src/ui/pantallas/FlexionT';
import FlechaT from './src/ui/pantallas/FlechaT';
import Alternativas from './src/ui/pantallas/Alternativas';
import Torsion from './src/ui/pantallas/Torsion';
import Sismica from './src/ui/pantallas/Sismica';
import Plano from './src/ui/pantallas/Plano';

configurarLeads({ app: APP_ID, version: APP_VERSION });

const configCostos = { ...costos, Panel: PanelViga, memoriaCostosHtml,
  archivos: { leerBytes, escribirXlsx, leerXlsx, filasTexto, numFmt: [null, '0', null, '0.00', '0.00', '0'] } };
const PANTALLAS = { costos: Costos, flexion: Flexion, cortante: Cortante, flecha: Flecha,
  flexionT: FlexionT, flechaT: FlechaT, alternativas: Alternativas, plano: Plano, sismica: Sismica, torsion: Torsion };

export default function App() {
  const conectarCostos = useCostos(configCostos);
  return <Armazon conectar={(_, abrirObra) => conectarCostos(abrirObra)} nombre="Viga" prefijo="viga-" version={APP_VERSION}
    descripcion="Vigas de hormigón armado · flexión, cortante y flecha." proyecto="Vigas"
    obras={MENU} trazos={TRAZOS} pantallas={PANTALLAS} />;
}
